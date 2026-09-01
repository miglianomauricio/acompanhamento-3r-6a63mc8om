import {
  Cake,
  Calendar,
  Sparkles,
  User,
  GraduationCap,
  Phone,
  Mail,
  ChevronRight,
} from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { ProgramName } from '@/components/ProgramName'
import { ParticipantAvatar } from '@/components/ParticipantAvatar'
import { Skeleton } from '@/components/ui/skeleton'
import { Link } from 'react-router-dom'
import pb from '@/lib/pocketbase/client'
import { useMemo, useState } from 'react'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

export interface BirthdayPerson {
  id: string
  name: string
  type: 'participant' | 'educator'
  role?: string
  company?: string
  programName?: string
  birthDate: string // original ISO string or YYYY-MM-DD
  avatar?: string | null
  record?: any
  celular?: string
  email?: string
}

export interface UpcomingBirthdayPerson extends BirthdayPerson {
  day: number
  month: number // 1-12
  nextBirthdayDate: Date
  daysUntil: number
  ageTurning?: number
  isToday: boolean
}

const MONTH_NAMES = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
]

/**
 * Calculates birthday metadata relative to today.
 */
export function calculateUpcomingBirthday(
  person: BirthdayPerson,
  today = new Date(),
): UpcomingBirthdayPerson | null {
  if (!person.birthDate) return null

  // Support YYYY-MM-DD or ISO string
  const raw = person.birthDate.split('T')[0].split(' ')[0]
  const parts = raw.split('-')
  if (parts.length < 3) return null

  const birthYear = parseInt(parts[0], 10)
  const birthMonth = parseInt(parts[1], 10) // 1-12
  const birthDay = parseInt(parts[2], 10)

  if (
    isNaN(birthMonth) ||
    isNaN(birthDay) ||
    birthMonth < 1 ||
    birthMonth > 12 ||
    birthDay < 1 ||
    birthDay > 31
  ) {
    return null
  }

  const currentYear = today.getFullYear()
  const todayNormalized = new Date(currentYear, today.getMonth(), today.getDate())

  // Check birthday for this year
  let nextDate = new Date(currentYear, birthMonth - 1, birthDay)

  // If already passed today, birthday is next year
  if (nextDate.getTime() < todayNormalized.getTime()) {
    nextDate = new Date(currentYear + 1, birthMonth - 1, birthDay)
  }

  const diffMs = nextDate.getTime() - todayNormalized.getTime()
  const daysUntil = Math.round(diffMs / (1000 * 60 * 60 * 24))
  const isToday = daysUntil === 0

  const ageTurning =
    !isNaN(birthYear) && birthYear > 1900 ? nextDate.getFullYear() - birthYear : undefined

  return {
    ...person,
    day: birthDay,
    month: birthMonth,
    nextBirthdayDate: nextDate,
    daysUntil,
    ageTurning,
    isToday,
  }
}

interface UpcomingBirthdaysProps {
  participants: any[]
  users: any[]
  loading?: boolean
}

export function UpcomingBirthdays({ participants, users, loading }: UpcomingBirthdaysProps) {
  const [filterType, setFilterType] = useState<'all' | 'participant' | 'educator'>('all')
  const [windowDays, setWindowDays] = useState<'30' | '60' | '90' | 'all'>('60')

  const birthdayList = useMemo(() => {
    const today = new Date()
    const people: BirthdayPerson[] = []

    // Conjunto para mapear e-mails e user_ids de participantes cadastrados
    // para evitar que apareça como usuário e como participante ao mesmo tempo
    const registeredClientEmails = new Set<string>()
    const registeredClientUserIds = new Set<string>()

    // 1. Process participants (prioridade máxima para dados de programa e empresa)
    participants.forEach((p) => {
      if (p.email) {
        registeredClientEmails.add(p.email.trim().toLowerCase())
      }
      if (p.user_id) {
        registeredClientUserIds.add(p.user_id)
      }

      if (p.birth_date) {
        people.push({
          id: p.id,
          name: p.name || 'Participante',
          type: 'participant',
          role: p.role,
          company: p.company,
          programName: p.expand?.program_id?.name,
          birthDate: p.birth_date,
          avatar: p.avatar,
          record: p,
          celular: p.celular,
          email: p.email,
        })
      }
    })

    // 2. Process users (educadores, admin, outros usuários que não sejam duplicatas de participantes)
    users.forEach((u) => {
      const uEmail = u.email ? u.email.trim().toLowerCase() : ''
      const isAlreadyClient =
        (uEmail && registeredClientEmails.has(uEmail)) ||
        registeredClientUserIds.has(u.id) ||
        (u.role === 'participante' &&
          participants.some(
            (p) => p.user_id === u.id || (p.email && p.email.trim().toLowerCase() === uEmail),
          ))

      // Se já existir como participante/cliente, priorizamos o registro de participante
      if (isAlreadyClient) {
        return
      }

      if (u.birth_date) {
        people.push({
          id: u.id,
          name: u.name || 'Usuário',
          type: 'educator',
          role:
            u.role === 'admin'
              ? 'Administrador'
              : u.role === 'participante'
                ? 'Cliente'
                : 'Educador',
          birthDate: u.birth_date,
          avatar: u.avatar,
          record: u,
          celular: u.celular,
          email: u.email,
        })
      }
    })

    const computed: UpcomingBirthdayPerson[] = []
    people.forEach((p) => {
      const bday = calculateUpcomingBirthday(p, today)
      if (bday) computed.push(bday)
    })

    // Sort by proximity (days until next birthday)
    computed.sort((a, b) => a.daysUntil - b.daysUntil)

    return computed
  }, [participants, users])

  const filteredBirthdays = useMemo(() => {
    return birthdayList.filter((p) => {
      if (filterType !== 'all' && p.type !== filterType) return false
      if (windowDays !== 'all') {
        const maxDays = parseInt(windowDays, 10)
        if (p.daysUntil > maxDays) return false
      }
      return true
    })
  }, [birthdayList, filterType, windowDays])

  const todaysBirthdays = useMemo(() => {
    return birthdayList.filter((p) => p.isToday)
  }, [birthdayList])

  const totalRegisteredWithBirthDate = birthdayList.length

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <Skeleton className="h-6 w-48 mb-2" />
          <Skeleton className="h-4 w-72" />
        </CardHeader>
        <CardContent className="space-y-3">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className="border shadow-sm overflow-hidden">
      <CardHeader className="bg-stone-50/70 border-b pb-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-lg bg-pink-100 text-pink-700">
                <Cake className="w-5 h-5" />
              </div>
              <CardTitle className="text-xl font-serif">Próximos Aniversariantes</CardTitle>
            </div>
            <CardDescription>
              Acompanhe as datas de aniversário de todos os cadastrados no sistema (participantes e
              educadores)
            </CardDescription>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <Select value={filterType} onValueChange={(val: any) => setFilterType(val)}>
              <SelectTrigger className="h-9 w-[150px] bg-white">
                <SelectValue placeholder="Tipo" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos os tipos</SelectItem>
                <SelectItem value="participant">Participantes</SelectItem>
                <SelectItem value="educator">Educadores / Equipe</SelectItem>
              </SelectContent>
            </Select>

            <Select value={windowDays} onValueChange={(val: any) => setWindowDays(val)}>
              <SelectTrigger className="h-9 w-[160px] bg-white">
                <SelectValue placeholder="Período" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="30">Próximos 30 dias</SelectItem>
                <SelectItem value="60">Próximos 60 dias</SelectItem>
                <SelectItem value="90">Próximos 90 dias</SelectItem>
                <SelectItem value="all">Ver ano todo</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {todaysBirthdays.length > 0 && (
          <div className="mt-4 p-3 rounded-lg bg-metanoia-orange-50 border border-metanoia-orange-200 flex items-center gap-3 text-metanoia-orange-950">
            <Sparkles className="w-5 h-5 text-metanoia-orange-500 shrink-0 animate-pulse" />
            <div className="text-sm">
              <span className="font-semibold">Hoje é dia de comemorar!</span> Aniversariante(s) de
              hoje:{' '}
              <span className="font-medium">{todaysBirthdays.map((p) => p.name).join(', ')}</span>.
              Não esqueça de parabenizar! 🎉
            </div>
          </div>
        )}
      </CardHeader>

      <CardContent className="p-0">
        {totalRegisteredWithBirthDate === 0 ? (
          <div className="p-8 text-center space-y-3">
            <div className="w-12 h-12 rounded-full bg-stone-100 flex items-center justify-center mx-auto text-stone-400">
              <Cake className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <p className="font-medium text-stone-800">Nenhum aniversariante cadastrado ainda</p>
              <p className="text-sm text-muted-foreground max-w-md mx-auto">
                Preencha o campo de "Data de Nascimento" nos detalhes dos participantes ou
                educadores para visualizar a lista aqui.
              </p>
            </div>
          </div>
        ) : filteredBirthdays.length === 0 ? (
          <div className="p-8 text-center space-y-2">
            <p className="text-sm font-medium text-stone-700">
              Nenhum aniversário nos critérios selecionados
            </p>
            <p className="text-xs text-muted-foreground">
              Tente alterar o filtro de período para visualizar mais datas.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-stone-50/40">
                  <TableHead className="w-[300px]">Nome</TableHead>
                  <TableHead>Tipo</TableHead>
                  <TableHead>Programa / Empresa</TableHead>
                  <TableHead>Data de Aniversário</TableHead>
                  <TableHead className="text-right">Proximidade</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredBirthdays.map((person) => {
                  const avatarUrl =
                    person.avatar && person.record
                      ? pb.files.getUrl(person.record, person.avatar)
                      : null
                  const formattedDayMonth = `${String(person.day).padStart(2, '0')}/${String(person.month).padStart(2, '0')}`

                  return (
                    <TableRow
                      key={`${person.type}-${person.id}`}
                      className={
                        person.isToday ? 'bg-metanoia-orange-50/50 hover:bg-metanoia-orange-50' : ''
                      }
                    >
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <ParticipantAvatar name={person.name} avatarUrl={avatarUrl} size="sm" />
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              {person.type === 'participant' ? (
                                <Link
                                  to={`/participants/${person.id}`}
                                  className="font-medium text-foreground hover:text-primary hover:underline truncate"
                                >
                                  {person.name}
                                </Link>
                              ) : (
                                <span className="font-medium text-foreground truncate">
                                  {person.name}
                                </span>
                              )}
                              {person.isToday && (
                                <Badge className="bg-metanoia-orange-500 hover:bg-metanoia-orange-600 text-white text-[10px] px-1.5 py-0 h-4">
                                  Hoje! 🎂
                                </Badge>
                              )}
                            </div>
                            {(person.celular || person.email) && (
                              <div className="flex items-center gap-2 text-xs text-muted-foreground mt-0.5 truncate">
                                {person.celular && (
                                  <span className="flex items-center gap-1">
                                    <Phone className="w-3 h-3" /> {person.celular}
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      </TableCell>

                      <TableCell>
                        {person.type === 'participant' ? (
                          <Badge
                            variant="secondary"
                            className="bg-stone-100 text-stone-700 font-normal"
                          >
                            <User className="w-3 h-3 mr-1 text-stone-500" /> Participante
                          </Badge>
                        ) : (
                          <Badge
                            variant="secondary"
                            className="bg-metanoia-green-50 text-metanoia-green-800 font-normal"
                          >
                            <GraduationCap className="w-3 h-3 mr-1 text-metanoia-green-600" />{' '}
                            {person.role || 'Educador'}
                          </Badge>
                        )}
                      </TableCell>

                      <TableCell>
                        {person.type === 'participant' ? (
                          <div className="space-y-0.5">
                            {person.programName ? (
                              <div className="font-medium text-sm text-foreground">
                                <ProgramName name={person.programName} />
                              </div>
                            ) : (
                              <span className="text-xs text-muted-foreground">-</span>
                            )}
                            {person.company && (
                              <p className="text-xs text-muted-foreground truncate">
                                {person.company}
                              </p>
                            )}
                          </div>
                        ) : (
                          <span className="text-sm text-muted-foreground">Equipe Metanoia</span>
                        )}
                      </TableCell>

                      <TableCell>
                        <div className="flex items-center gap-1.5 text-sm">
                          <Calendar className="w-3.5 h-3.5 text-pink-600 shrink-0" />
                          <span className="font-semibold text-stone-800">{formattedDayMonth}</span>
                          <span className="text-xs text-muted-foreground">
                            ({person.day} de {MONTH_NAMES[person.month - 1]})
                          </span>
                        </div>
                      </TableCell>

                      <TableCell className="text-right">
                        {person.isToday ? (
                          <span className="font-bold text-metanoia-orange-500 text-sm flex items-center justify-end gap-1">
                            <Sparkles className="w-4 h-4 text-metanoia-orange-500 animate-spin" /> É
                            hoje!
                          </span>
                        ) : person.daysUntil === 1 ? (
                          <span className="font-semibold text-metanoia-orange-600 text-sm">
                            Amanhã
                          </span>
                        ) : (
                          <span className="text-sm font-medium text-stone-600">
                            Em <strong className="text-stone-900">{person.daysUntil}</strong> dias
                          </span>
                        )}
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
