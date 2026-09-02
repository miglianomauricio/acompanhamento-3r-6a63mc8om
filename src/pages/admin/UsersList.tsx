import { useEffect, useState, useMemo } from 'react'
import { Link } from 'react-router-dom'
import pb from '@/lib/pocketbase/client'
import { useRealtime } from '@/hooks/use-realtime'
import { useAuth } from '@/hooks/use-auth'
import { useEducatorPrograms } from '@/hooks/use-educator-programs'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import {
  Plus,
  Mail,
  Loader2,
  KeyRound,
  Trash2,
  Shield,
  GraduationCap,
  Sparkles,
  ChevronRight,
  Pencil,
  Eye,
} from 'lucide-react'
import { ChangePasswordDialog } from '@/components/ChangePasswordDialog'
import { displayProgramName, isMetanoiaProgram } from '@/lib/program-utils'
import { ProgramName } from '@/components/ProgramName'
import { ParticipantAvatar } from '@/components/ParticipantAvatar'
import { ListFilters } from '@/components/ListFilters'

const roleConfig: Record<string, { label: string; className: string; icon: typeof GraduationCap }> =
  {
    admin: { label: 'Admin', className: 'bg-red-100 text-red-700 border-red-200', icon: Shield },
    educador: {
      label: 'Educador',
      className: 'bg-metanoia-orange-100 text-metanoia-orange-800 border-metanoia-orange-200',
      icon: GraduationCap,
    },
    participante: {
      label: 'Cliente',
      className: 'bg-sky-100 text-sky-800 border-sky-200',
      icon: Shield,
    },
  }

interface UserProgramInfo {
  id: string
  name: string
}

export default function UsersList() {
  const { user: currentUser } = useAuth()
  const educatorProgramIds = useEducatorPrograms()

  const [users, setUsers] = useState<any[]>([])
  const [participantsList, setParticipantsList] = useState<any[]>([])
  const [programsList, setProgramsList] = useState<any[]>([])
  const [userProgramsMap, setUserProgramsMap] = useState<Record<string, UserProgramInfo[]>>({})
  const [userToParticipantMap, setUserToParticipantMap] = useState<Record<string, any>>({})
  const [loading, setLoading] = useState(true)

  // Filters
  const [search, setSearch] = useState('')
  const [selectedProgram, setSelectedProgram] = useState('all')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')

  const [passwordTarget, setPasswordTarget] = useState<{ id: string; name: string } | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null)
  const [deleting, setDeleting] = useState(false)

  const isAdmin = currentUser?.role === 'admin'
  const isEducator = currentUser?.role === 'educador'
  const canCreateUser = isAdmin || isEducator

  const loadData = async () => {
    try {
      const [records, eduPrograms, participants, progs] = await Promise.all([
        pb.collection('users').getFullList({ sort: 'name' }),
        pb.collection('educator_programs').getFullList({ expand: 'program_id' }),
        pb.collection('participants').getFullList({ expand: 'program_id' }),
        pb.collection('programs').getFullList({ sort: 'name' }),
      ])
      setUsers(records)
      setParticipantsList(participants)
      setProgramsList(progs.filter((p: any) => isMetanoiaProgram(p.name)))

      const map: Record<string, UserProgramInfo[]> = {}
      const pMap: Record<string, any> = {}

      // Mapear programas de educadores
      for (const ep of eduPrograms) {
        const eduId = ep.educador_id
        if (!eduId) continue
        if (!map[eduId]) map[eduId] = []
        const progName = ep.expand?.program_id?.name
        if (progName && !map[eduId].some((p) => p.id === ep.program_id)) {
          map[eduId].push({ id: ep.program_id, name: displayProgramName(progName) })
        }
      }

      // Mapear programas e registro de participantes (clientes) por user_id ou email
      for (const part of participants) {
        const progName = part.expand?.program_id?.name
        const item: UserProgramInfo | null =
          progName && part.program_id
            ? {
                id: part.program_id,
                name: displayProgramName(progName),
              }
            : null

        // Vincular pelo user_id
        if (part.user_id) {
          pMap[part.user_id] = part
          if (item) {
            if (!map[part.user_id]) map[part.user_id] = []
            if (!map[part.user_id].some((p) => p.id === item.id)) {
              map[part.user_id].push(item)
            }
          }
        }

        // Vincular também pelos usuários correspondentes por e-mail (caso user_id ainda não esteja preenchido)
        if (part.email) {
          const matchedUser = records.find(
            (u) => u.email && u.email.toLowerCase() === part.email.toLowerCase(),
          )
          if (matchedUser) {
            if (!pMap[matchedUser.id]) pMap[matchedUser.id] = part
            if (item) {
              if (!map[matchedUser.id]) map[matchedUser.id] = []
              if (!map[matchedUser.id].some((p) => p.id === item.id)) {
                map[matchedUser.id].push(item)
              }
            }
          }
        }
      }

      setUserProgramsMap(map)
      setUserToParticipantMap(pMap)
    } catch (e) {
      console.error(e)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [])

  useRealtime('users', () => loadData())
  useRealtime('educator_programs', () => loadData())
  useRealtime('participants', () => loadData())

  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      if (search) {
        const q = search.toLowerCase()
        const matchName = u.name?.toLowerCase().includes(q)
        const matchEmail = u.email?.toLowerCase().includes(q)
        const participantInfo = userToParticipantMap[u.id]
        const matchCompany = participantInfo?.company?.toLowerCase().includes(q)
        if (!matchName && !matchEmail && !matchCompany) return false
      }

      if (selectedProgram !== 'all') {
        const progs = userProgramsMap[u.id] || []
        if (!progs.some((p) => p.id === selectedProgram)) return false
      }

      if (dateFrom || dateTo) {
        const createdDate = u.created ? u.created.split('T')[0] : ''
        if (dateFrom && createdDate < dateFrom) return false
        if (dateTo && createdDate > dateTo) return false
      }

      return true
    })
  }, [users, search, selectedProgram, dateFrom, dateTo, userProgramsMap, userToParticipantMap])

  const handleDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      // 1. Tentar deletar da coleção 'users'
      try {
        await pb.collection('users').delete(deleteTarget.id)
      } catch (err) {
        console.warn('Could not delete from users directly, attempting participant cleanup:', err)
      }

      // 2. Tentar deletar da coleção 'participants' se existir participante associado
      const associatedParticipant = userToParticipantMap[deleteTarget.id]
      if (associatedParticipant?.id) {
        try {
          await pb.collection('participants').delete(associatedParticipant.id)
        } catch {
          /* intentionally ignored */
        }
      } else {
        // Se o id alvo for o id do participante diretamente
        try {
          await pb.collection('participants').delete(deleteTarget.id)
        } catch {
          /* intentionally ignored */
        }
      }

      setDeleteTarget(null)
      loadData()
    } catch (e) {
      console.error(e)
    } finally {
      setDeleting(false)
    }
  }

  const handleClearFilters = () => {
    setSearch('')
    setSelectedProgram('all')
    setDateFrom('')
    setDateTo('')
  }

  const programOptions = programsList.map((p) => ({
    id: p.id,
    name: displayProgramName(p.name),
  }))

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    )
  }

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-serif font-bold text-primary">Nossas pessoas</h1>
          <p className="text-muted-foreground">
            {isAdmin
              ? 'Gerencie todos os clientes, educadores e administradores do sistema'
              : 'Lista completa de pessoas registradas na Metanoia'}
          </p>
        </div>
        {canCreateUser && (
          <Button asChild>
            <Link to="/usuarios/new">
              <Plus className="w-4 h-4 mr-2" /> {isAdmin ? 'Novo Usuário' : 'Novo Cliente'}
            </Link>
          </Button>
        )}
      </div>

      {/* Filtros de busca e programa */}
      <ListFilters
        search={search}
        onSearchChange={setSearch}
        programs={programOptions}
        selectedProgram={selectedProgram}
        onProgramChange={setSelectedProgram}
        dateFrom={dateFrom}
        dateTo={dateTo}
        onDateFromChange={setDateFrom}
        onDateToChange={setDateTo}
        onClear={handleClearFilters}
        searchPlaceholder="Buscar por nome, e-mail ou empresa..."
        dateLabel="Cadastro"
      />

      <div className="grid gap-3">
        {filteredUsers.map((u) => {
          const role = roleConfig[u.role] || roleConfig.educador
          const RoleIcon = role.icon
          const isSelf = u.id === currentUser?.id
          const participantRecord = userToParticipantMap[u.id]

          // Determinar se o educador logado pode editar este usuário
          // Admin pode editar tudo;
          // Educador pode editar a si mesmo ou a qualquer cliente (participante)
          let canEdit = false
          if (isAdmin || isSelf) {
            canEdit = true
          } else if (currentUser?.role === 'educador' && u.role === 'participante') {
            canEdit = true
          }

          // Determinar se pode excluir
          // Admin pode excluir qualquer usuário (exceto a si mesmo)
          // Educador pode excluir clientes (participante)
          let canDelete = false
          if (isAdmin && !isSelf) {
            canDelete = true
          } else if (currentUser?.role === 'educador' && u.role === 'participante' && !isSelf) {
            canDelete = true
          }

          // URL do avatar: priorizar avatar do user, depois do participant vinculado
          const avatarUrl = u.avatar
            ? pb.files.getUrl(u, u.avatar)
            : participantRecord?.avatar
              ? pb.files.getUrl(participantRecord, participantRecord.avatar)
              : null

          return (
            <Card
              key={u.id}
              className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:border-primary/50 transition-colors group"
            >
              <Link to={`/usuarios/${u.id}`} className="flex items-center gap-4 flex-1 min-w-0">
                <ParticipantAvatar name={u.name || 'Usuário'} avatarUrl={avatarUrl} size="sm" />
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="font-semibold text-lg truncate group-hover:text-primary transition-colors">
                      {u.name || 'Sem nome'}
                    </h3>
                    {!u.active && u.active !== undefined && (
                      <Badge variant="outline" className="text-stone-500 bg-stone-50 text-[10px]">
                        Inativo
                      </Badge>
                    )}
                  </div>
                  <div className="flex items-center gap-2 text-sm text-muted-foreground mt-0.5 flex-wrap">
                    <span className="flex items-center gap-1 truncate">
                      <Mail className="w-3 h-3 shrink-0" />
                      <span className="truncate">{u.email}</span>
                    </span>
                    {participantRecord?.company && (
                      <>
                        <span>•</span>
                        <span className="truncate">{participantRecord.company}</span>
                      </>
                    )}
                    {participantRecord?.role && (
                      <>
                        <span>•</span>
                        <span className="truncate">{participantRecord.role}</span>
                      </>
                    )}
                  </div>

                  {/* Program Badges */}
                  {(u.role === 'participante' || u.role === 'educador') && (
                    <div className="flex flex-wrap items-center gap-1.5 mt-2">
                      {userProgramsMap[u.id] && userProgramsMap[u.id].length > 0 ? (
                        userProgramsMap[u.id].map((prog) => (
                          <Badge
                            key={prog.id}
                            variant="secondary"
                            className={
                              u.role === 'participante'
                                ? 'bg-sky-50 text-sky-800 border border-sky-200 text-xs font-normal'
                                : 'bg-metanoia-orange-50 text-metanoia-orange-800 border border-metanoia-orange-200 text-xs font-normal'
                            }
                          >
                            <ProgramName name={prog.name} display={false} />
                          </Badge>
                        ))
                      ) : (
                        <span className="text-xs text-muted-foreground italic flex items-center gap-1">
                          <Sparkles className="w-3 h-3 text-muted-foreground/60" /> Nenhum programa
                          vinculado
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </Link>

              <div className="flex items-center gap-2 shrink-0 sm:justify-end flex-wrap">
                <Badge variant="secondary" className={role.className}>
                  <RoleIcon className="w-3 h-3 mr-1" /> {role.label}
                </Badge>

                {canEdit ? (
                  <Button variant="ghost" size="sm" asChild>
                    <Link to={`/usuarios/${u.id}`}>
                      <Pencil className="w-3.5 h-3.5 mr-1" /> Editar
                    </Link>
                  </Button>
                ) : (
                  <Button variant="ghost" size="sm" asChild>
                    <Link to={`/usuarios/${u.id}`}>
                      <Eye className="w-3.5 h-3.5 mr-1" /> Ver detalhes
                    </Link>
                  </Button>
                )}

                {isAdmin && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setPasswordTarget({ id: u.id, name: u.name || 'Usuário' })}
                  >
                    <KeyRound className="w-3.5 h-3.5 mr-1" /> Senha
                  </Button>
                )}

                {canDelete && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-red-600 hover:text-red-700"
                    onClick={() => setDeleteTarget({ id: u.id, name: u.name || 'Usuário' })}
                  >
                    <Trash2 className="w-3.5 h-3.5 mr-1" /> Excluir
                  </Button>
                )}
              </div>
            </Card>
          )
        })}
        {filteredUsers.length === 0 && (
          <div className="text-center py-12 text-muted-foreground bg-stone-50 border rounded-lg border-dashed">
            Nenhuma pessoa encontrada com os filtros aplicados.
          </div>
        )}
      </div>

      {passwordTarget && (
        <ChangePasswordDialog
          educatorId={passwordTarget.id}
          educatorName={passwordTarget.name}
          open={!!passwordTarget}
          onOpenChange={(open) => {
            if (!open) setPasswordTarget(null)
          }}
        />
      )}

      {deleteTarget && (
        <AlertDialog
          open={!!deleteTarget}
          onOpenChange={(open) => {
            if (!open) setDeleteTarget(null)
          }}
        >
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Excluir Usuário</AlertDialogTitle>
              <AlertDialogDescription>
                Tem certeza que deseja excluir {deleteTarget.name}? Esta ação não pode ser desfeita.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancelar</AlertDialogCancel>
              <AlertDialogAction
                onClick={handleDelete}
                disabled={deleting}
                className="bg-red-600 hover:bg-red-700"
              >
                {deleting && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                Excluir
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </div>
  )
}
