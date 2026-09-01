import { useEffect, useState, useMemo } from 'react'
import { Link } from 'react-router-dom'
import pb from '@/lib/pocketbase/client'
import { useRealtime } from '@/hooks/use-realtime'
import { useAuth } from '@/hooks/use-auth'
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
import { Plus, Mail, Phone, Loader2, KeyRound, Trash2, Pencil, Power } from 'lucide-react'
import { ChangePasswordDialog } from '@/components/ChangePasswordDialog'
import { displayProgramName, isMetanoiaProgram } from '@/lib/program-utils'
import { ProgramName } from '@/components/ProgramName'
import { ListFilters } from '@/components/ListFilters'

function dateOnly(value?: string): string | null {
  if (!value) return null
  return value.split(' ')[0].split('T')[0]
}

export default function EducatorsList() {
  const { user: currentUser } = useAuth()
  const [users, setUsers] = useState<any[]>([])
  const [programs, setPrograms] = useState<any[]>([])
  const [eduProgsMap, setEduProgsMap] = useState<Record<string, { id: string; name: string }[]>>({})
  const [loading, setLoading] = useState(true)
  const [passwordTarget, setPasswordTarget] = useState<{ id: string; name: string } | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [toggleTarget, setToggleTarget] = useState<{
    id: string
    name: string
    active: boolean
  } | null>(null)
  const [toggling, setToggling] = useState(false)
  const [search, setSearch] = useState('')
  const [selectedProgram, setSelectedProgram] = useState('all')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')

  const loadData = async () => {
    try {
      const [records, eduPrograms, allPrograms] = await Promise.all([
        pb.collection('users').getFullList({ filter: 'role = "educador"', sort: 'name' }),
        pb.collection('educator_programs').getFullList({ expand: 'program_id' }),
        pb.collection('programs').getFullList({ sort: 'name' }),
      ])
      setUsers(records)
      setPrograms(allPrograms.filter((p: any) => isMetanoiaProgram(p.name)))
      const map: Record<string, { id: string; name: string }[]> = {}
      for (const ep of eduPrograms) {
        const eduId = ep.educador_id
        if (!eduId) continue
        if (!map[eduId]) map[eduId] = []
        const progName = ep.expand?.program_id?.name
        if (progName && !map[eduId].some((p) => p.id === ep.program_id)) {
          map[eduId].push({ id: ep.program_id, name: displayProgramName(progName) })
        }
      }
      setEduProgsMap(map)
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

  const filtered = useMemo(() => {
    return users.filter((u) => {
      if (search && !u.name?.toLowerCase().includes(search.toLowerCase())) return false
      if (selectedProgram !== 'all') {
        const progs = eduProgsMap[u.id] || []
        if (!progs.some((p) => p.id === selectedProgram)) return false
      }
      if (dateFrom || dateTo) {
        const created = dateOnly(u.created)
        if (!created) return false
        if (dateFrom && created < dateFrom) return false
        if (dateTo && created > dateTo) return false
      }
      return true
    })
  }, [users, search, selectedProgram, dateFrom, dateTo, eduProgsMap])

  const handleClear = () => {
    setSearch('')
    setSelectedProgram('all')
    setDateFrom('')
    setDateTo('')
  }

  const handleDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await pb.collection('users').delete(deleteTarget.id)
      setDeleteTarget(null)
    } catch (e) {
      console.error(e)
    } finally {
      setDeleting(false)
    }
  }

  const handleToggleActive = async () => {
    if (!toggleTarget) return
    setToggling(true)
    try {
      await pb.collection('users').update(toggleTarget.id, { active: !toggleTarget.active })
      setToggleTarget(null)
      loadData()
    } catch (e) {
      console.error(e)
    } finally {
      setToggling(false)
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (currentUser?.role !== 'admin') {
    return (
      <div className="text-center py-12 text-muted-foreground">
        Acesso restrito a administradores.
      </div>
    )
  }

  const programOptions = programs.map((p) => ({ id: p.id, name: displayProgramName(p.name) }))

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-serif font-bold text-primary">Educadores</h1>
          <p className="text-muted-foreground">Gerencie a equipe de educadores-guia</p>
        </div>
        <Button asChild>
          <Link to="/educadores/new">
            <Plus className="w-4 h-4 mr-2" /> Adicionar Educador
          </Link>
        </Button>
      </div>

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
        onClear={handleClear}
        searchPlaceholder="Buscar por educador..."
        dateLabel="Cadastro"
      />

      <div className="grid gap-3">
        {filtered.map((u) => {
          const progs = eduProgsMap[u.id] || []
          const isSelf = u.id === currentUser?.id
          return (
            <Card
              key={u.id}
              className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:border-primary/50 transition-colors"
            >
              <div className="flex items-center gap-4 flex-1 min-w-0">
                <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold text-lg overflow-hidden shrink-0">
                  {u.avatar ? (
                    <img
                      src={pb.files.getUrl(u, u.avatar)}
                      alt=""
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    u.name?.charAt(0) || 'U'
                  )}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="font-semibold text-lg truncate">{u.name || 'Sem nome'}</h3>
                    <Badge
                      variant="secondary"
                      className={
                        u.active
                          ? 'bg-metanoia-green-100 text-metanoia-green-800'
                          : 'bg-stone-100 text-stone-500'
                      }
                    >
                      {u.active ? 'Ativo' : 'Inativo'}
                    </Badge>
                  </div>
                  <div className="flex flex-col gap-1 mt-1">
                    <p className="text-sm text-muted-foreground flex items-center gap-1">
                      <Mail className="w-3 h-3 shrink-0" />
                      <span className="truncate">{u.email}</span>
                    </p>
                    {u.celular && (
                      <p className="text-sm text-muted-foreground flex items-center gap-1">
                        <Phone className="w-3 h-3 shrink-0" />
                        {u.celular}
                      </p>
                    )}
                  </div>
                </div>
              </div>
              <div className="flex flex-col sm:items-end gap-2">
                <div className="flex flex-wrap gap-1 sm:justify-end">
                  {progs.length > 0 ? (
                    progs.map((prog) => (
                      <Badge
                        key={prog.id}
                        variant="secondary"
                        className="bg-metanoia-green-50 text-metanoia-green-800"
                      >
                        <ProgramName name={prog.name} display={false} />
                      </Badge>
                    ))
                  ) : (
                    <span className="text-sm text-muted-foreground">Nenhum programa</span>
                  )}
                </div>
                <div className="flex items-center gap-1 flex-wrap">
                  <Button variant="ghost" size="sm" asChild>
                    <Link to={`/educadores/${u.id}/edit`}>
                      <Pencil className="w-3.5 h-3.5 mr-1" /> Editar
                    </Link>
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setPasswordTarget({ id: u.id, name: u.name || 'Usuário' })}
                  >
                    <KeyRound className="w-3.5 h-3.5 mr-1" /> Senha
                  </Button>
                  {!isSelf && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className={
                        u.active
                          ? 'text-metanoia-orange-600 hover:text-metanoia-orange-700'
                          : 'text-metanoia-green-600 hover:text-metanoia-green-700'
                      }
                      onClick={() =>
                        setToggleTarget({ id: u.id, name: u.name || 'Usuário', active: u.active })
                      }
                    >
                      <Power className="w-3.5 h-3.5 mr-1" /> {u.active ? 'Desativar' : 'Ativar'}
                    </Button>
                  )}
                  {!isSelf && (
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
              </div>
            </Card>
          )
        })}
        {filtered.length === 0 && (
          <div className="text-center py-12 text-muted-foreground bg-stone-50 border rounded-lg border-dashed">
            Nenhum educador encontrado.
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

      {toggleTarget && (
        <AlertDialog
          open={!!toggleTarget}
          onOpenChange={(open) => {
            if (!open) setToggleTarget(null)
          }}
        >
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>
                {toggleTarget.active ? 'Desativar Educador' : 'Ativar Educador'}
              </AlertDialogTitle>
              <AlertDialogDescription>
                Tem certeza que deseja {toggleTarget.active ? 'desativar' : 'ativar'}{' '}
                {toggleTarget.name}?
                {toggleTarget.active ? ' O educador não poderá mais fazer login no sistema.' : ''}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancelar</AlertDialogCancel>
              <AlertDialogAction onClick={handleToggleActive} disabled={toggling}>
                {toggling && <Loader2 className="w-4 h-4 mr-2 animate-spin" />} Confirmar
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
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
                {deleting && <Loader2 className="w-4 h-4 mr-2 animate-spin" />} Confirmar
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </div>
  )
}
