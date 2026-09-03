import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import pb from '@/lib/pocketbase/client'
import { useAuth } from '@/hooks/use-auth'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { UserCog, ChevronRight, Plus, Pencil, Search } from 'lucide-react'
import { ParticipantAvatar } from '@/components/ParticipantAvatar'
import { ProgramName } from '@/components/ProgramName'
import { DeleteConfirmationDialog } from '@/components/DeleteConfirmationDialog'
import { canDeleteParticipant } from '@/lib/delete-permissions'
import { deleteParticipant } from '@/services/participants'
import { deleteUser } from '@/services/users'

type ListUser = {
  id: string
  email: string
  name: string
  role: string
  active?: boolean
  avatar?: string
  created?: string
}

type ListParticipant = {
  id: string
  user_id?: string
  email?: string
  name: string
  role?: string
  company?: string
  program_id?: string
  team?: string
  status?: string
  goals?: string
  stage?: string
  avatar?: string
  created?: string
  expand?: {
    program_id?: { id: string; name: string }
  }
}

type Person = {
  key: string
  /** Id de navegação: user.id quando há conta de login, senão participant.id */
  navId: string
  hasUserAccount: boolean
  userId?: string
  participantId?: string
  name: string
  email: string
  /** Papel da conta de login ('admin' | 'educador' | 'participante') ou 'participante' para fichas sem conta */
  accountRole: string
  /** Cargo exibido (role da ficha do cliente) */
  participantRole?: string
  company?: string
  team?: string
  status?: string
  goals?: string
  avatarUrl: string | null
  programName?: string
}

function normalizeEmail(email?: string): string {
  return (email || '').trim().toLowerCase()
}

function buildUnion(users: ListUser[], participants: ListParticipant[]): Person[] {
  const peopleByKey = new Map<string, Person>()
  const userIdByKey = new Map<string, string>() // user.id -> match key
  const emailToKey = new Map<string, string>() // email normalizado -> match key

  // 1) Cria uma pessoa para cada conta de login (users)
  for (const user of users) {
    const matchKey = user.id
    userIdByKey.set(user.id, matchKey)
    const emailKey = normalizeEmail(user.email)
    if (emailKey) emailToKey.set(emailKey, matchKey)
    peopleByKey.set(matchKey, {
      key: matchKey,
      navId: user.id,
      hasUserAccount: true,
      userId: user.id,
      name: user.name || user.email,
      email: user.email,
      accountRole: user.role || 'participante',
      avatarUrl: user.avatar ? pb.files.getUrl(user, user.avatar) : null,
    })
  }

  // 2) Junta os participants: por user_id OU por e-mail normalizado
  for (const participant of participants) {
    let matchKey: string | undefined
    if (participant.user_id) {
      matchKey = userIdByKey.get(participant.user_id)
    }
    if (!matchKey) {
      const emailKey = normalizeEmail(participant.email)
      if (emailKey) matchKey = emailToKey.get(emailKey)
    }

    if (matchKey) {
      // Mesma pessoa em ambas as coleções: prioriza os dados da ficha do
      // cliente, mantendo o e-mail/papel/active da conta de login.
      const existing = peopleByKey.get(matchKey)!
      existing.participantId = participant.id
      existing.name = participant.name || existing.name
      existing.participantRole = participant.role || existing.participantRole
      existing.company = participant.company || existing.company
      existing.team = participant.team || existing.team
      existing.status = participant.status || existing.status
      existing.goals = participant.goals || existing.goals
      existing.programName = participant.expand?.program_id?.name || existing.programName
      existing.avatarUrl =
        participant.avatar && participant.avatar !== existing.avatarUrl
          ? pb.files.getUrl(participant, participant.avatar)
          : existing.avatarUrl
    } else {
      // Participant sem vínculo com conta de login: item novo a partir da ficha
      const newKey = `participant:${participant.id}`
      peopleByKey.set(newKey, {
        key: newKey,
        navId: participant.id,
        hasUserAccount: false,
        participantId: participant.id,
        name: participant.name,
        email: participant.email || '',
        accountRole: 'participante',
        participantRole: participant.role,
        company: participant.company,
        team: participant.team,
        status: participant.status,
        goals: participant.goals,
        avatarUrl: participant.avatar ? pb.files.getUrl(participant, participant.avatar) : null,
        programName: participant.expand?.program_id?.name,
      })
    }
  }

  return Array.from(peopleByKey.values()).sort((a, b) =>
    (a.name || '').localeCompare(b.name || '', 'pt-BR'),
  )
}

function roleBadge(person: Person) {
  if (person.accountRole === 'admin') {
    return <Badge className="bg-purple-100 text-purple-700 hover:bg-purple-100">Admin</Badge>
  }
  if (person.accountRole === 'educador') {
    return <Badge className="bg-blue-100 text-blue-700 hover:bg-blue-100">Educador</Badge>
  }
  return <Badge className="bg-stone-100 text-stone-700 hover:bg-stone-100">Cliente</Badge>
}

function canDeletePerson(user: any, person: Person): boolean {
  if (!user) return false
  if (user.role === 'admin') return true
  if (user.role === 'educador') {
    // Educador exclui apenas clientes (fichas ou contas de participante),
    // nunca outros educadores/admins.
    return person.accountRole === 'participante'
  }
  return false
}

export default function UsersList() {
  const { user } = useAuth()
  const [people, setPeople] = useState<Person[]>([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false

    async function load() {
      try {
        const [usersResult, participantsResult] = await Promise.all([
          pb.collection('users').getFullList<ListUser>({ sort: '-created' }),
          pb.collection('participants').getFullList<ListParticipant>({
            sort: '-created',
            expand: 'program_id,educador_id',
          }),
        ])

        if (cancelled) return
        setPeople(buildUnion(usersResult, participantsResult))
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Erro ao carregar pessoas')
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    load()

    return () => {
      cancelled = true
    }
  }, [])

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase()
    if (!query) return people
    return people.filter(
      (p) => p.name.toLowerCase().includes(query) || p.email.toLowerCase().includes(query),
    )
  }, [people, search])

  if (error) {
    return (
      <div className="max-w-5xl mx-auto">
        <p role="alert" className="text-red-600">
          {error}
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-serif font-bold text-primary">Nossas pessoas</h1>
          <p className="text-muted-foreground">
            {loading
              ? 'Carregando...'
              : `${filtered.length} ${filtered.length === 1 ? 'pessoa' : 'pessoas'} no sistema`}
          </p>
        </div>
        <Button asChild>
          <Link to="/usuarios/new">
            <Plus className="w-4 h-4 mr-2" /> Novo Cliente
          </Link>
        </Button>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar por nome ou e-mail..."
          className="pl-9"
        />
      </div>

      {loading ? (
        <div className="grid gap-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-20 w-full rounded-lg" />
          ))}
        </div>
      ) : (
        <div className="grid gap-3">
          {filtered.map((person) => {
            // Unificar para que TODOS os clientes/usuários abram no formulário completo /usuarios/:id
            const detailPath = `/usuarios/${person.navId}`
            return (
              <div key={person.key} className="flex items-center gap-2">
                <Link to={detailPath} className="flex-1 min-w-0">
                  <Card className="p-4 hover:border-primary/50 transition-colors group flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      <ParticipantAvatar
                        name={person.name}
                        avatarUrl={person.avatarUrl}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="font-semibold text-lg group-hover:text-primary transition-colors truncate">
                            {person.name}
                          </h3>
                          {roleBadge(person)}
                        </div>
                        <div className="flex items-center gap-2 text-sm text-muted-foreground mt-1 flex-wrap">
                          {person.email && <span className="truncate">{person.email}</span>}
                          {person.email && (person.company || person.programName) && <span>•</span>}
                          {person.participantRole && <span>{person.participantRole}</span>}
                          {person.participantRole && person.company && <span>•</span>}
                          {person.company && <span>{person.company}</span>}
                          {(person.company || person.participantRole) && person.programName && (
                            <span>•</span>
                          )}
                          {person.programName && (
                            <ProgramName
                              name={person.programName}
                              display={false}
                              className="text-primary"
                            />
                          )}
                        </div>
                      </div>
                    </div>
                    <ChevronRight className="w-5 h-5 text-muted-foreground group-hover:text-primary shrink-0" />
                  </Card>
                </Link>
                <Button asChild variant="ghost" size="icon" className="shrink-0">
                  <Link to={detailPath} aria-label={`Editar ${person.name}`}>
                    <Pencil className="w-4 h-4" />
                  </Link>
                </Button>
                {canDeletePerson(user, person) && (
                  <DeleteConfirmationDialog
                    title={person.hasUserAccount ? 'Excluir conta' : 'Excluir Cliente'}
                    description={
                      person.hasUserAccount ? (
                        <>
                          Tem certeza que deseja excluir a conta de <strong>{person.name}</strong>?
                          Esta ação não pode ser desfeita.
                        </>
                      ) : (
                        <>
                          Tem certeza que deseja excluir <strong>{person.name}</strong>? Todas as
                          conversas e compromissos vinculados também serão removidos. Esta ação não
                          pode ser desfeita.
                        </>
                      )
                    }
                    onConfirm={() =>
                      person.hasUserAccount
                        ? deleteUser(person.userId!)
                        : deleteParticipant(person.participantId!)
                    }
                    onSuccessMessage={
                      person.hasUserAccount
                        ? 'Conta excluída com sucesso.'
                        : 'Cliente excluído com sucesso.'
                    }
                  />
                )}
              </div>
            )
          })}
          {filtered.length === 0 && (
            <div className="text-center py-12 text-muted-foreground bg-white rounded-lg border flex flex-col items-center gap-2">
              <UserCog className="w-8 h-8 text-muted-foreground/50" />
              Nenhuma pessoa encontrada.
            </div>
          )}
        </div>
      )}
    </div>
  )
}
// Release v0.0.62
