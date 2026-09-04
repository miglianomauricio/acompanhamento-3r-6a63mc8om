import { useEffect, useState, useMemo } from 'react'
import { Link } from 'react-router-dom'
import pb from '@/lib/pocketbase/client'
import { useAuth } from '@/hooks/use-auth'
import { useRealtime } from '@/hooks/use-realtime'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Loader2,
  BookOpen,
  GraduationCap,
  Calendar,
  Clock,
  Briefcase,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  User,
  Search,
  ArrowUpRight,
  ArrowRightCircle,
  Sparkles,
  Heart,
  Target,
  Building2,
  Pencil,
  Paperclip,
  FileText,
  ArrowLeft,
  Compass,
} from 'lucide-react'
import { getPrograms } from '@/services/programs'
import { isMetanoiaProgram, isAltaPotenciaProgram } from '@/lib/program-utils'
import { ParticipantAvatar } from '@/components/ParticipantAvatar'
import { ProgramName, ProgramBadge } from '@/components/ProgramName'
import { AltaPotenciaSpeedometer } from '@/components/AltaPotenciaSpeedometer'
import { Monthly3RSection } from '@/components/Monthly3RSection'
import {
  getMonthly3RHistory,
  type Monthly3RSummary,
  type Participant3RMonthly,
} from '@/services/history-3r'
import { format } from 'date-fns'

interface ConversationItem {
  type: 'conversation'
  id: string
  date: string | null
  created: string
  duration?: number
  format?: string
  synthesis?: string
  realizacoes?: string
  resultados?: string
  self_perception_index?: number | null
  realizacao?: string
  continuidade?: string
  programName?: string
  expand?: any
}

interface DiscoveryItem {
  type: 'discovery'
  id: string
  date: string | null
  created: string
  personal_history?: string
  company_name?: string
  company_business?: string
  company_challenge?: string
  personal_challenge?: string
  indispensable?: string
  desires?: string
  health_restrictions?: string
  attachment?: string
  attachmentUrl?: string | null
  programName?: string
  expand?: any
}

type TimelineItem = ConversationItem | DiscoveryItem

interface ParticipantHistory {
  id: string
  name: string
  company: string
  role: string
  educador: string
  avatarUrl: string | null
  status: string
  conversations: ConversationItem[]
  discoveries: DiscoveryItem[]
  timeline: TimelineItem[]
  totalConversations: number
  totalDiscoveries: number
  latestScore: number | null
  avgScore: number | null
}

const FORMAT_LABELS: Record<string, string> = {
  presencial: 'Presencial',
  video: 'Vídeo',
  telefone: 'Telefone',
}

export default function History() {
  const { user } = useAuth()
  const isClient = user?.role === 'participante'

  const [programs, setPrograms] = useState<any[]>([])
  const [selectedProgram, setSelectedProgram] = useState('')
  const [participants, setParticipants] = useState<ParticipantHistory[]>([])
  const [loading, setLoading] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')
  const [expandedParticipants, setExpandedParticipants] = useState<Record<string, boolean>>({})
  const [monthly3R, setMonthly3R] = useState<Monthly3RSummary[]>([])
  const [monthly3RParticipants, setMonthly3RParticipants] = useState<Participant3RMonthly[]>([])
  const [loading3R, setLoading3R] = useState(false)
  const [currentClientParticipant, setCurrentClientParticipant] = useState<any>(null)

  // 1. Carregar programas e dados iniciais de acordo com o papel (educador/admin vs participante)
  useEffect(() => {
    if (isClient && user) {
      // Cliente logado: buscar seu registro de participante
      pb.collection('participants')
        .getList(1, 1, {
          filter: `user_id = "${user.id}" || (email != "" && email = "${user.email}")`,
          expand: 'program_id,educador_id',
        })
        .then((res) => {
          if (res.items.length > 0) {
            const p = res.items[0]
            setCurrentClientParticipant(p)
            if (p.program_id) {
              setSelectedProgram(p.program_id)
            }
          }
        })
        .catch((err) => {
          console.error('Error fetching client participant:', err)
        })
    } else {
      // Educador / Admin: Carregar todos os programas Metanoia sem restrição
      getPrograms()
        .then((progs) => {
          const filtered = progs.filter((p) => isMetanoiaProgram(p.name))
          setPrograms(filtered)
          if (filtered.length > 0 && !selectedProgram) {
            setSelectedProgram(filtered[0].id)
          }
        })
        .catch((err) => {
          console.error('Error fetching programs for history:', err)
        })
    }
  }, [isClient, user?.id])

  // 5. Fonte de Dados: Buscar participantes do programa e suas conversas diretamente da collection 'conversations'
  const loadData = async () => {
    // Para educador precisa do selectedProgram; para cliente, se tiver currentClientParticipant já pode rodar
    if (!isClient && !selectedProgram) return
    setLoading(true)
    setLoading3R(true)
    // Limpar imediatamente o estado de 3R anterior para não exibir dados de outro programa enquanto carrega
    setMonthly3R([])
    setMonthly3RParticipants([])
    try {
      // Buscar em paralelo a consolidação dos 3Rs
      const threeRParams: { program_id?: string; participant_id?: string } = {}
      if (isClient && currentClientParticipant?.id) {
        threeRParams.participant_id = currentClientParticipant.id
      } else if (selectedProgram) {
        threeRParams.program_id = selectedProgram
      }

      getMonthly3RHistory(threeRParams)
        .then((res) => {
          setMonthly3R(res?.months || [])
          setMonthly3RParticipants(res?.participants || [])
        })
        .catch((err) => {
          console.error('Error fetching monthly 3R history:', err)
          setMonthly3R([])
          setMonthly3RParticipants([])
        })
        .finally(() => {
          setLoading3R(false)
        })

      let parts: any[] = []

      if (isClient) {
        if (currentClientParticipant) {
          parts = [currentClientParticipant]
        } else if (user) {
          const res = await pb.collection('participants').getList(1, 1, {
            filter: `user_id = "${user.id}" || (email != "" && email = "${user.email}")`,
            expand: 'program_id,educador_id',
          })
          if (res.items.length > 0) {
            parts = res.items
            setCurrentClientParticipant(res.items[0])
          }
        }
      } else {
        // Educador / Admin: Buscar todos os participantes vinculados ao programa
        const [ppMatches, legacyParts] = await Promise.all([
          pb
            .collection('participant_programs')
            .getFullList({
              filter: `program_id = "${selectedProgram}"`,
            })
            .catch(() => []),
          pb.collection('participants').getFullList({
            filter: `program_id = "${selectedProgram}"`,
            expand: 'educador_id,program_id',
            sort: 'name',
          }),
        ])

        const participantIds = new Set<string>()
        legacyParts.forEach((p) => participantIds.add(p.id))
        ppMatches.forEach((pp) => {
          if (pp.participant_id) participantIds.add(pp.participant_id)
        })

        if (participantIds.size > 0) {
          const idFilter = Array.from(participantIds)
            .map((id) => `id = "${id}"`)
            .join(' || ')
          parts = await pb.collection('participants').getFullList({
            filter: idFilter,
            expand: 'educador_id,program_id',
            sort: 'name',
          })
        }
      }

      // Buscar conversas e descobertas de todos os participantes do programa
      const enriched: ParticipantHistory[] = await Promise.all(
        parts.map(async (p) => {
          const [convs, discList] = await Promise.all([
            pb.collection('conversations').getFullList({
              filter: `participant_id = "${p.id}"`,
              expand: 'program_id',
              sort: '-date,-created',
            }),
            pb
              .collection('discoveries')
              .getFullList({
                filter: `participant_id = "${p.id}"`,
                expand: 'program_id',
                sort: '-discovery_date,-created',
              })
              .catch(() => []),
          ])

          const validScores = convs
            .map((c) => c.self_perception_index)
            .filter((s): s is number => typeof s === 'number' && !isNaN(s) && s >= 0)

          const avgScore =
            validScores.length > 0
              ? validScores.reduce((acc, curr) => acc + curr, 0) / validScores.length
              : null

          const latestScore = convs[0]?.self_perception_index ?? null

          const mappedConvs: ConversationItem[] = convs.map((c) => ({
            type: 'conversation' as const,
            id: c.id,
            date: c.date || null,
            created: c.created,
            duration: c.duration,
            format: c.format,
            synthesis: c.synthesis || '',
            realizacoes: c.realizacoes || '',
            resultados: c.resultados || '',
            self_perception_index: c.self_perception_index ?? null,
            realizacao: c.realizacao || '',
            continuidade: c.continuidade || '',
            programName: c.expand?.program_id?.name || p.expand?.program_id?.name,
            expand: c.expand,
          }))

          const mappedDiscoveries: DiscoveryItem[] = discList.map((d: any) => ({
            type: 'discovery' as const,
            id: d.id,
            date: (d.discovery_date || d.created || '').split(' ')[0] || null,
            created: d.created,
            personal_history: d.personal_history || '',
            company_name: d.company_name || '',
            company_business: d.company_business || '',
            company_challenge: d.company_challenge || '',
            personal_challenge: d.personal_challenge || '',
            indispensable: d.indispensable || '',
            desires: d.desires || '',
            health_restrictions: d.health_restrictions || '',
            attachment: d.attachment || '',
            attachmentUrl: d.attachment ? pb.files.getUrl(d, d.attachment) : null,
            programName: d.expand?.program_id?.name || p.expand?.program_id?.name,
            expand: d.expand,
          }))

          // Unificar timeline ordenada pela data do evento (mais recente primeiro)
          const unifiedTimeline: TimelineItem[] = [...mappedConvs, ...mappedDiscoveries].sort(
            (a, b) => {
              const dateA = a.date || a.created || ''
              const dateB = b.date || b.created || ''
              return new Date(dateB).getTime() - new Date(dateA).getTime()
            },
          )

          return {
            id: p.id,
            name: p.name,
            company: p.company || '',
            role: p.role || '',
            status: p.status || 'ativo',
            educador: p.expand?.educador_id?.name || 'Sem educador',
            avatarUrl: p.avatar ? pb.files.getUrl(p, p.avatar) : null,
            conversations: mappedConvs,
            discoveries: mappedDiscoveries,
            timeline: unifiedTimeline,
            totalConversations: mappedConvs.length,
            totalDiscoveries: mappedDiscoveries.length,
            latestScore,
            avgScore,
          }
        }),
      )

      setParticipants(enriched)
      // Expand all by default to show complete chronological diary
      const initialExpanded: Record<string, boolean> = {}
      enriched.forEach((p) => {
        initialExpanded[p.id] = true
      })
      setExpandedParticipants(initialExpanded)
    } catch (e) {
      console.error('Error loading history data:', e)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [selectedProgram, currentClientParticipant?.id])

  useRealtime('conversations', () => loadData(), !!selectedProgram)
  useRealtime('discoveries', () => loadData(), !!selectedProgram)
  useRealtime('participants', () => loadData(), !!selectedProgram)

  const currentProgramObj = programs.find((p) => p.id === selectedProgram)
  const isAltaPotenciaSelected = isAltaPotenciaProgram(currentProgramObj?.name)

  const toggleParticipantExpanded = (id: string) => {
    setExpandedParticipants((prev) => ({
      ...prev,
      [id]: !prev[id],
    }))
  }

  const expandAll = () => {
    const next: Record<string, boolean> = {}
    participants.forEach((p) => {
      next[p.id] = true
    })
    setExpandedParticipants(next)
  }

  const collapseAll = () => {
    const next: Record<string, boolean> = {}
    participants.forEach((p) => {
      next[p.id] = false
    })
    setExpandedParticipants(next)
  }

  const filteredParticipants = useMemo(() => {
    if (!searchTerm.trim()) return participants
    const q = searchTerm.toLowerCase().trim()
    return participants.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.company.toLowerCase().includes(q) ||
        p.educador.toLowerCase().includes(q) ||
        p.role.toLowerCase().includes(q),
    )
  }, [participants, searchTerm])

  const totalConversationsInProgram = useMemo(() => {
    return participants.reduce((acc, p) => acc + p.totalConversations, 0)
  }, [participants])

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-16">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-3xl font-serif font-bold text-primary mb-1">Indicador 3R</h1>
            {isClient && (
              <Badge variant="outline" className="text-xs bg-stone-100 text-stone-700">
                Meu Indicador 3R
              </Badge>
            )}
          </div>
          <p className="text-muted-foreground text-sm sm:text-base">
            {isClient
              ? 'Sua evolução cronológica detalhada, 3Rs consolidados por mês e diário de conversas.'
              : 'Evolução cronológica detalhada por participante e diário de conversas do programa.'}
          </p>
        </div>

        {isClient && (
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" asChild>
              <Link to="/jornada" className="text-xs">
                <Compass className="w-3.5 h-3.5 mr-1" /> Minha Jornada
              </Link>
            </Button>
          </div>
        )}
      </div>

      {/* Program Selector Card (para educadores/admin) ou Banner de contexto (para cliente) */}
      {!isClient ? (
        <Card className="border-stone-200 shadow-sm bg-white">
          <CardContent className="pt-6">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div className="space-y-2 w-full md:max-w-md">
                <label className="text-sm font-semibold text-stone-800 flex items-center gap-1.5">
                  <span>Selecionar Programa</span>
                  <span className="text-xs font-normal text-muted-foreground">
                    (Acesso global a todos os programas)
                  </span>
                </label>
                <Select value={selectedProgram} onValueChange={setSelectedProgram}>
                  <SelectTrigger className="w-full bg-white font-medium">
                    <SelectValue placeholder="Escolha um programa..." />
                  </SelectTrigger>
                  <SelectContent>
                    {programs.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        <ProgramName name={p.name} />
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {selectedProgram && participants.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 w-full md:w-auto justify-between md:justify-end">
                  <div className="relative flex-1 md:w-56">
                    <Search className="w-4 h-4 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
                    <input
                      type="text"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      placeholder="Filtrar participante..."
                      className="w-full pl-8 pr-3 py-1.5 text-xs bg-stone-50 border border-stone-200 rounded-md focus:outline-none focus:ring-1 focus:ring-primary focus:bg-white"
                    />
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={expandAll}
                      className="text-xs h-8 px-2.5"
                    >
                      Expandir Todos
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={collapseAll}
                      className="text-xs h-8 px-2.5 text-stone-600"
                    >
                      Recolher
                    </Button>
                  </div>
                </div>
              )}
            </div>

            {/* Program Quick Summary Bar */}
            {selectedProgram && currentProgramObj && (
              <div className="mt-4 pt-4 border-t border-stone-100 flex flex-wrap items-center justify-between gap-3 text-xs text-stone-600">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-stone-700">Programa atual:</span>
                  <ProgramName name={currentProgramObj.name} className="text-sm" />
                  {isAltaPotenciaSelected && (
                    <Badge
                      variant="outline"
                      className="text-[10px] bg-metanoia-green-50 text-metanoia-green-800 border-metanoia-green-300"
                    >
                      Velocímetro Ativo
                    </Badge>
                  )}
                </div>
                <div className="flex items-center gap-4">
                  <span>
                    <strong>{participants.length}</strong>{' '}
                    {participants.length === 1 ? 'participante' : 'participantes'}
                  </span>
                  <span>•</span>
                  <span>
                    <strong>{totalConversationsInProgram}</strong>{' '}
                    {totalConversationsInProgram === 1
                      ? 'conversa registrada'
                      : 'conversas registradas'}
                  </span>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      ) : (
        currentClientParticipant && (
          <Card className="border-stone-200 shadow-sm bg-white">
            <CardContent className="p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm">
              <div className="flex items-center gap-3">
                <ParticipantAvatar
                  name={currentClientParticipant.name}
                  avatarUrl={
                    currentClientParticipant.avatar
                      ? pb.files.getUrl(currentClientParticipant, currentClientParticipant.avatar)
                      : null
                  }
                  size="sm"
                />
                <div>
                  <h3 className="font-serif font-bold text-stone-900 text-base">
                    {currentClientParticipant.name}
                  </h3>
                  <div className="flex items-center gap-2 text-stone-500 text-xs">
                    {currentClientParticipant.role && <span>{currentClientParticipant.role}</span>}
                    {currentClientParticipant.company && (
                      <>
                        <span>•</span>
                        <span>{currentClientParticipant.company}</span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {currentClientParticipant.expand?.program_id?.name && (
                  <ProgramBadge name={currentClientParticipant.expand.program_id.name} />
                )}
                <div className="flex items-center gap-1.5 ml-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={expandAll}
                    className="text-xs h-8 px-2.5"
                  >
                    Expandir
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={collapseAll}
                    className="text-xs h-8 px-2.5 text-stone-600"
                  >
                    Recolher
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        )
      )}

      {!isClient && !selectedProgram && (
        <div className="text-center py-16 text-muted-foreground bg-stone-50 border rounded-lg border-dashed">
          <BookOpen className="w-12 h-12 mx-auto mb-3 opacity-20" />
          <p>Selecione um programa para visualizar o histórico detalhado dos participantes.</p>
        </div>
      )}

      {loading && (
        <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
          <Loader2 className="w-8 h-8 animate-spin text-primary mb-2" />
          <p className="text-sm">Carregando histórico e conversas...</p>
        </div>
      )}

      {!loading && (selectedProgram || isClient) && participants.length === 0 && (
        <div className="text-center py-16 text-muted-foreground bg-stone-50 border rounded-lg border-dashed">
          <User className="w-10 h-10 mx-auto mb-2 text-stone-300" />
          <p className="font-medium text-stone-700">
            {isClient
              ? 'Nenhum registro de conversa encontrado para o seu perfil.'
              : 'Nenhum participante encontrado neste programa.'}
          </p>
          <p className="text-xs text-muted-foreground mt-1">
            {isClient
              ? 'Assim que os encontros forem registrados pelo educador, eles aparecerão aqui com a consolidação mensal dos 3Rs.'
              : 'Os participantes vinculados a este programa aparecerão aqui com sua linha do tempo completa.'}
          </p>
        </div>
      )}

      {/* Seção 3Rs consolidados por mês - Posicionada ACIMA da linha do tempo detalhada existente */}
      {(selectedProgram || isClient) && (
        <Monthly3RSection
          participants={monthly3RParticipants}
          months={monthly3R}
          loading={loading3R}
        />
      )}

      {!loading &&
        selectedProgram &&
        participants.length > 0 &&
        filteredParticipants.length === 0 && (
          <div className="text-center py-12 text-muted-foreground bg-stone-50 border rounded-lg border-dashed">
            <p>Nenhum participante corresponde à busca "{searchTerm}".</p>
            <Button variant="link" size="sm" onClick={() => setSearchTerm('')} className="mt-1">
              Limpar filtro
            </Button>
          </div>
        )}

      {/* 2. Estrutura de Diário: Lista de Participantes e Timeline de Conversas (mais recente para mais antiga) */}
      {!loading && filteredParticipants.length > 0 && (
        <div className="space-y-6">
          {filteredParticipants.map((p) => {
            const isExpanded = expandedParticipants[p.id] ?? true
            const hasConversations = p.conversations.length > 0

            return (
              <Card
                key={p.id}
                className="overflow-hidden border-stone-200 shadow-sm transition-all hover:shadow-md"
              >
                {/* Participant Header (Collapsible) */}
                <div
                  onClick={() => toggleParticipantExpanded(p.id)}
                  className="p-5 sm:p-6 bg-white hover:bg-stone-50/70 transition-colors cursor-pointer border-b border-stone-100 flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="flex items-start sm:items-center gap-4">
                    <ParticipantAvatar name={p.name} avatarUrl={p.avatarUrl} size="md" />
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <Link
                          to={`/participants/${p.id}`}
                          onClick={(e) => e.stopPropagation()}
                          className="font-serif font-bold text-lg sm:text-xl text-stone-900 hover:text-primary transition-colors inline-flex items-center gap-1 group"
                        >
                          <span>{p.name}</span>
                          <ArrowUpRight className="w-4 h-4 opacity-0 group-hover:opacity-100 text-primary transition-opacity" />
                        </Link>
                        <Badge
                          variant="outline"
                          className={
                            p.status === 'ativo'
                              ? 'border-metanoia-green-300 bg-metanoia-green-50 text-metanoia-green-800 text-xs'
                              : p.status === 'concluido'
                                ? 'border-blue-300 bg-blue-50 text-blue-700 text-xs'
                                : 'border-stone-300 bg-stone-50 text-stone-700 text-xs'
                          }
                        >
                          {p.status === 'ativo'
                            ? 'Ativo'
                            : p.status === 'concluido'
                              ? 'Concluído'
                              : 'Pausado'}
                        </Badge>
                      </div>

                      <div className="flex flex-wrap items-center gap-y-1 gap-x-3 text-xs sm:text-sm text-muted-foreground mt-1">
                        {p.role && <span className="text-stone-700">{p.role}</span>}
                        {p.company && (
                          <>
                            <span>•</span>
                            <span className="text-stone-700 font-medium">{p.company}</span>
                          </>
                        )}
                        <span>•</span>
                        <span className="flex items-center gap-1 text-stone-600">
                          <GraduationCap className="w-3.5 h-3.5 text-primary shrink-0" />
                          {p.educador}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Summary Indicators & Expand Toggle */}
                  <div className="flex items-center justify-between md:justify-end gap-4 shrink-0 pt-2 md:pt-0 border-t md:border-t-0 border-stone-100">
                    <div className="flex items-center gap-2 text-xs flex-wrap">
                      <div className="px-2.5 py-1 rounded-md bg-stone-100 text-stone-700 font-medium">
                        {p.totalConversations}{' '}
                        {p.totalConversations === 1 ? 'conversa' : 'conversas'}
                      </div>
                      {p.totalDiscoveries > 0 && (
                        <div className="px-2.5 py-1 rounded-md bg-metanoia-orange-50 text-metanoia-orange-800 border border-metanoia-orange-200 font-medium flex items-center gap-1">
                          <Sparkles className="w-3 h-3 text-metanoia-orange-500" />
                          <span>
                            {p.totalDiscoveries}{' '}
                            {p.totalDiscoveries === 1 ? 'descoberta' : 'descobertas'}
                          </span>
                        </div>
                      )}
                      {p.avgScore != null && (
                        <div className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-metanoia-green-50 text-metanoia-green-800 border border-metanoia-green-200 font-medium">
                          <span>Média:</span>
                          <span className="font-bold font-mono">{p.avgScore.toFixed(1)}/10</span>
                        </div>
                      )}
                    </div>

                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-8 w-8 p-0 text-stone-500 hover:text-stone-900"
                      aria-label={isExpanded ? 'Recolher diário' : 'Expandir diário'}
                    >
                      {isExpanded ? (
                        <ChevronUp className="w-5 h-5" />
                      ) : (
                        <ChevronDown className="w-5 h-5" />
                      )}
                    </Button>
                  </div>
                </div>

                {/* Timeline Body (Organized from newest to oldest: Conversations + Discoveries) */}
                {isExpanded && (
                  <CardContent className="p-5 sm:p-6 bg-stone-50/40">
                    {p.timeline.length === 0 ? (
                      <div className="text-center py-8 text-muted-foreground bg-white border rounded-lg border-dashed">
                        <BookOpen className="w-8 h-8 mx-auto text-stone-300 mb-2" />
                        <p className="text-sm font-medium text-stone-600">
                          Nenhum registro encontrado para {p.name}.
                        </p>
                        <p className="text-xs text-stone-400 mt-0.5">
                          As conversas e descobertas adicionadas aparecerão aqui em ordem
                          cronológica.
                        </p>
                      </div>
                    ) : (
                      <div className="relative pl-4 sm:pl-6 space-y-6 before:absolute before:left-2 sm:before:left-3 before:top-3 before:bottom-3 before:w-0.5 before:bg-stone-300">
                        {p.timeline.map((item, index) => {
                          const itemDateFormatted = item.date
                            ? format(new Date(item.date), 'dd/MM/yyyy')
                            : item.created
                              ? format(new Date(item.created), 'dd/MM/yyyy')
                              : 'Data não definida'

                          if (item.type === 'discovery') {
                            const disc = item as DiscoveryItem
                            return (
                              <div key={`disc-${disc.id}`} className="relative group">
                                {/* Timeline bullet dot */}
                                <div
                                  className={`absolute -left-4 sm:-left-6 top-4 w-3.5 h-3.5 rounded-full border-2 border-white shadow-xs bg-metanoia-orange-500 ${
                                    index === 0 ? 'ring-2 ring-metanoia-orange-300' : ''
                                  }`}
                                />

                                <Card className="bg-white border-metanoia-orange-200/90 shadow-2xs hover:shadow-sm transition-all overflow-hidden">
                                  {/* Header: Date, Badge Descobertas */}
                                  <CardHeader className="bg-metanoia-orange-50/70 border-b border-metanoia-orange-100 py-3 px-4 sm:px-5">
                                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
                                      <div className="flex items-center gap-2.5 flex-wrap">
                                        <div className="flex items-center gap-1.5 font-serif font-bold text-stone-900 text-base">
                                          <Calendar className="w-4 h-4 text-metanoia-orange-600" />
                                          <span>{itemDateFormatted}</span>
                                        </div>
                                        {index === 0 && (
                                          <Badge
                                            variant="outline"
                                            className="text-[10px] font-semibold bg-metanoia-orange-100 text-metanoia-orange-800 border-metanoia-orange-300 px-1.5 py-0"
                                          >
                                            Mais recente
                                          </Badge>
                                        )}
                                        <Badge
                                          variant="secondary"
                                          className="text-xs bg-metanoia-orange-100 text-metanoia-orange-800 border border-metanoia-orange-200 flex items-center gap-1 font-semibold"
                                        >
                                          <Sparkles className="w-3 h-3 text-metanoia-orange-600" />
                                          Descobertas
                                        </Badge>
                                        {/* Selinho colorido com o nome do programa */}
                                        {disc.programName && (
                                          <ProgramBadge name={disc.programName} size="sm" />
                                        )}
                                      </div>

                                      <Link
                                        to={`/conversations/discoveries/${disc.id}/edit`}
                                        className="flex items-center gap-1 text-xs text-muted-foreground hover:text-primary transition-colors"
                                      >
                                        <Pencil className="w-3.5 h-3.5" /> Editar
                                      </Link>
                                    </div>
                                  </CardHeader>
                                  <CardContent className="p-4 sm:p-5 space-y-4">
                                    {/* Histórico Pessoal */}
                                    {disc.personal_history && (
                                      <div className="p-3.5 bg-stone-50/80 rounded-lg border border-stone-200/80 space-y-1">
                                        <div className="flex items-center gap-1.5 text-stone-900 font-semibold text-xs sm:text-sm">
                                          <User className="w-4 h-4 text-primary shrink-0" />
                                          <span>Histórico Pessoal</span>
                                        </div>
                                        <p className="text-xs sm:text-sm text-stone-700 whitespace-pre-wrap leading-relaxed">
                                          {disc.personal_history}
                                        </p>
                                      </div>
                                    )}

                                    {/* Empresa & Negócio */}
                                    {(disc.company_name ||
                                      disc.company_business ||
                                      disc.company_challenge) && (
                                      <div className="p-3.5 bg-stone-50/80 rounded-lg border border-stone-200/80 space-y-2">
                                        <div className="flex items-center gap-1.5 text-stone-900 font-semibold text-xs sm:text-sm">
                                          <Building2 className="w-4 h-4 text-primary shrink-0" />
                                          <span>Contexto da Empresa</span>
                                        </div>
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs sm:text-sm">
                                          {disc.company_name && (
                                            <div>
                                              <span className="font-semibold text-stone-700 block">
                                                Empresa:
                                              </span>
                                              <span className="text-stone-600">
                                                {disc.company_name}
                                              </span>
                                            </div>
                                          )}
                                          {disc.company_business && (
                                            <div>
                                              <span className="font-semibold text-stone-700 block">
                                                Negócio da empresa:
                                              </span>
                                              <span className="text-stone-600">
                                                {disc.company_business}
                                              </span>
                                            </div>
                                          )}
                                        </div>
                                        {disc.company_challenge && (
                                          <div className="pt-1 text-xs sm:text-sm">
                                            <span className="font-semibold text-stone-700 block">
                                              Desafio da empresa:
                                            </span>
                                            <p className="text-stone-600 whitespace-pre-wrap leading-relaxed">
                                              {disc.company_challenge}
                                            </p>
                                          </div>
                                        )}
                                      </div>
                                    )}

                                    {/* Desafio Pessoal, Indispensável e Desejos */}
                                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                                      {disc.personal_challenge && (
                                        <div className="p-3 bg-metanoia-orange-50/40 rounded-lg border border-metanoia-orange-200/80 space-y-1">
                                          <div className="flex items-center gap-1 text-metanoia-orange-950 font-semibold text-xs sm:text-sm">
                                            <Target className="w-3.5 h-3.5 text-metanoia-orange-600 shrink-0" />
                                            <span>Desafio Pessoal</span>
                                          </div>
                                          <p className="text-xs sm:text-sm text-stone-700 whitespace-pre-wrap leading-relaxed">
                                            {disc.personal_challenge}
                                          </p>
                                        </div>
                                      )}

                                      {disc.indispensable && (
                                        <div className="p-3 bg-stone-50/80 rounded-lg border border-stone-200/80 space-y-1">
                                          <div className="flex items-center gap-1 text-stone-900 font-semibold text-xs sm:text-sm">
                                            <Sparkles className="w-3.5 h-3.5 text-primary shrink-0" />
                                            <span>Indispensável</span>
                                          </div>
                                          <p className="text-xs sm:text-sm text-stone-700 whitespace-pre-wrap leading-relaxed">
                                            {disc.indispensable}
                                          </p>
                                        </div>
                                      )}

                                      {disc.desires && (
                                        <div className="p-3 bg-metanoia-green-50/40 rounded-lg border border-metanoia-green-200/80 space-y-1">
                                          <div className="flex items-center gap-1 text-metanoia-green-950 font-semibold text-xs sm:text-sm">
                                            <Heart className="w-3.5 h-3.5 text-metanoia-green-600 shrink-0" />
                                            <span>Desejos</span>
                                          </div>
                                          <p className="text-xs sm:text-sm text-stone-700 whitespace-pre-wrap leading-relaxed">
                                            {disc.desires}
                                          </p>
                                        </div>
                                      )}
                                    </div>

                                    {/* Anexo (Imagem ou PDF) */}
                                    {disc.attachmentUrl && (
                                      <div className="p-3 bg-stone-50/80 rounded-lg border border-stone-200/80 space-y-2">
                                        <div className="flex items-center gap-1.5 text-stone-900 font-semibold text-xs sm:text-sm">
                                          <Paperclip className="w-4 h-4 text-primary shrink-0" />
                                          <span>Anexo</span>
                                        </div>
                                        {disc.attachment && !disc.attachment.endsWith('.pdf') ? (
                                          <img
                                            src={disc.attachmentUrl}
                                            alt="Anexo da descoberta"
                                            className="max-h-96 w-auto rounded-md border border-stone-100 object-contain"
                                          />
                                        ) : (
                                          <a
                                            href={disc.attachmentUrl}
                                            target="_blank"
                                            rel="noreferrer"
                                            className="inline-flex items-center gap-2 text-xs sm:text-sm text-primary underline"
                                          >
                                            <FileText className="w-4 h-4 text-red-500" />
                                            Abrir PDF anexado
                                          </a>
                                        )}
                                      </div>
                                    )}

                                    {/* Restrições de Saúde */}
                                    {disc.health_restrictions && (
                                      <div className="p-3 bg-red-50/40 rounded-lg border border-red-200/80 space-y-1">
                                        <div className="flex items-center gap-1.5 text-red-950 font-semibold text-xs sm:text-sm">
                                          <Heart className="w-3.5 h-3.5 text-red-600 shrink-0" />
                                          <span>Restrições de Saúde / Cuidados</span>
                                        </div>
                                        <p className="text-xs sm:text-sm text-stone-700 whitespace-pre-wrap leading-relaxed">
                                          {disc.health_restrictions}
                                        </p>
                                      </div>
                                    )}
                                  </CardContent>
                                </Card>
                              </div>
                            )
                          }

                          // Render Conversation item
                          const conv = item as ConversationItem
                          return (
                            <div key={`conv-${conv.id}`} className="relative group">
                              {/* Timeline bullet dot */}
                              <div
                                className={`absolute -left-4 sm:-left-6 top-4 w-3.5 h-3.5 rounded-full border-2 border-white shadow-xs transition-colors ${
                                  index === 0
                                    ? isAltaPotenciaSelected
                                      ? 'bg-metanoia-green-500 ring-2 ring-metanoia-green-200'
                                      : 'bg-primary ring-2 ring-primary/20'
                                    : 'bg-stone-400'
                                }`}
                              />

                              <Card className="bg-white border-stone-200/90 shadow-2xs hover:shadow-sm transition-all overflow-hidden">
                                {/* Header: Date, Format, Duration */}
                                <CardHeader className="bg-stone-50/70 border-b border-stone-100 py-3 px-4 sm:px-5">
                                  <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
                                    <div className="flex items-center gap-2.5 flex-wrap">
                                      <div className="flex items-center gap-1.5 font-serif font-bold text-stone-900 text-base">
                                        <Calendar className="w-4 h-4 text-primary" />
                                        <span>{itemDateFormatted}</span>
                                      </div>
                                      {index === 0 && (
                                        <Badge
                                          variant="outline"
                                          className="text-[10px] font-semibold bg-primary/10 text-primary border-primary/20 px-1.5 py-0"
                                        >
                                          Mais recente
                                        </Badge>
                                      )}
                                      <Badge variant="secondary" className="text-xs">
                                        {FORMAT_LABELS[conv.format || ''] ||
                                          conv.format ||
                                          'Conversa'}
                                      </Badge>
                                      {/* Selinho colorido com o nome do programa */}
                                      {conv.programName && (
                                        <ProgramBadge name={conv.programName} size="sm" />
                                      )}
                                      {conv.duration ? (
                                        <span className="text-xs text-muted-foreground flex items-center gap-1">
                                          <Clock className="w-3 h-3" /> {conv.duration} min
                                        </span>
                                      ) : null}
                                    </div>

                                    <div className="flex items-center gap-2 text-xs">
                                      <Link
                                        to={`/conversations/${conv.id}/edit`}
                                        className="text-muted-foreground hover:text-primary transition-colors"
                                      >
                                        Editar
                                      </Link>
                                    </div>
                                  </div>
                                </CardHeader>

                                <CardContent className="p-4 sm:p-5 space-y-4">
                                  {/* Síntese (se houver) */}
                                  {conv.synthesis && (
                                    <div className="p-3 bg-metanoia-orange-50/40 rounded-lg text-stone-800 border-l-4 border-metanoia-orange-400 text-sm">
                                      <span className="text-[10px] font-bold uppercase tracking-wider text-metanoia-orange-800 block mb-0.5">
                                        Síntese da Conversa
                                      </span>
                                      <p className="italic leading-relaxed">"{conv.synthesis}"</p>
                                    </div>
                                  )}

                                  {/* 3. Conteúdo por Registro: Exibir OBRIGATORIAMENTE 'Realizações', 'Resultados' e 'Índice de Percepção do Progresso' */}
                                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                                    {/* Campo Obrigatório 1: Realizações */}
                                    <div className="p-3.5 rounded-lg bg-metanoia-green-50/30 border border-metanoia-green-100 space-y-1">
                                      <div className="flex items-center gap-1.5 text-metanoia-green-950 font-semibold text-xs sm:text-sm">
                                        <CheckCircle2 className="w-4 h-4 text-metanoia-green-600 shrink-0" />
                                        <span>Realizações</span>
                                      </div>
                                      <p className="text-xs sm:text-sm text-stone-700 whitespace-pre-wrap leading-relaxed">
                                        {conv.realizacoes || conv.realizacao || (
                                          <span className="text-stone-400 italic">
                                            Não informado
                                          </span>
                                        )}
                                      </p>
                                    </div>

                                    {/* Campo Obrigatório 2: Resultados */}
                                    <div className="p-3.5 rounded-lg bg-metanoia-green-50/30 border border-metanoia-green-100 space-y-1">
                                      <div className="flex items-center gap-1.5 text-metanoia-green-950 font-semibold text-xs sm:text-sm">
                                        <Briefcase className="w-4 h-4 text-metanoia-green-600 shrink-0" />
                                        <span>Resultados</span>
                                      </div>
                                      <p className="text-xs sm:text-sm text-stone-700 whitespace-pre-wrap leading-relaxed">
                                        {conv.resultados || (
                                          <span className="text-stone-400 italic">
                                            Não informado
                                          </span>
                                        )}
                                      </p>
                                    </div>
                                  </div>

                                  {/* Campo Obrigatório 3: Índice de Percepção do Progresso */}
                                  {/* 4. Identidade Visual: Se METANOIA ALTA POTÊNCIA, usar o gauge (velocímetro) */}
                                  <div className="pt-1">
                                    {isAltaPotenciaSelected ? (
                                      /* METANOIA ALTA POTÊNCIA: Componente Velocímetro */
                                      <div className="p-4 bg-metanoia-green-50/40 rounded-lg border border-metanoia-green-200/80 flex flex-col sm:flex-row items-center justify-between gap-4">
                                        <div className="text-center sm:text-left">
                                          <span className="text-xs font-bold text-metanoia-green-950 uppercase tracking-wide block">
                                            Índice de Percepção do Progresso
                                          </span>
                                          <span className="text-[11px] font-semibold text-metanoia-green-800">
                                            Programa Alta Potência
                                          </span>
                                          <p className="text-xs text-stone-500 mt-0.5">
                                            Avaliação na escala de 0 a 10
                                          </p>
                                        </div>

                                        {conv.self_perception_index != null ? (
                                          <div className="flex items-center gap-4">
                                            <AltaPotenciaSpeedometer
                                              value={conv.self_perception_index}
                                              max={10}
                                              size="sm"
                                              showNeedle
                                              showScaleLabels
                                              showValueText
                                              className="w-32"
                                            />
                                            <div className="text-right font-mono">
                                              <span className="text-lg font-bold text-metanoia-green-950">
                                                {conv.self_perception_index}
                                              </span>
                                              <span className="text-xs text-muted-foreground">
                                                /10
                                              </span>
                                            </div>
                                          </div>
                                        ) : (
                                          <span className="text-xs text-stone-400 italic">
                                            Não avaliado nesta conversa
                                          </span>
                                        )}
                                      </div>
                                    ) : (
                                      /* Outros Programas (RIQUEZAS, DEVIR, MAESTRIA, Sing.): Barra com identidade visual */
                                      <div className="p-3.5 bg-stone-50/70 rounded-lg border border-stone-200/80 space-y-2">
                                        <div className="flex items-center justify-between text-xs">
                                          <span className="font-semibold text-stone-800">
                                            Índice de Percepção do Progresso
                                          </span>
                                          {conv.self_perception_index != null ? (
                                            <span className="font-bold text-primary font-mono text-sm">
                                              {conv.self_perception_index}
                                              <span className="text-xs text-muted-foreground font-normal">
                                                /10
                                              </span>
                                            </span>
                                          ) : (
                                            <span className="text-stone-400 italic">
                                              Não informado
                                            </span>
                                          )}
                                        </div>

                                        {conv.self_perception_index != null && (
                                          <>
                                            <div className="relative w-full h-2.5 bg-stone-200 rounded-full overflow-hidden">
                                              <div
                                                className="h-full bg-primary rounded-full transition-all duration-300"
                                                style={{
                                                  width: `${Math.min(100, Math.max(0, (conv.self_perception_index / 10) * 100))}%`,
                                                }}
                                              />
                                            </div>
                                            <div className="flex justify-between text-[10px] text-muted-foreground">
                                              <span>0</span>
                                              <span>5 (Moderado)</span>
                                              <span>10</span>
                                            </div>
                                          </>
                                        )}
                                      </div>
                                    )}
                                  </div>

                                  {/* Continuidade & Próximos Passos (se houver) */}
                                  {conv.continuidade && (
                                    <div className="p-3.5 rounded-lg bg-stone-50/90 border border-stone-200/80 space-y-1">
                                      <div className="flex items-center gap-1.5 text-stone-800 font-semibold text-xs sm:text-sm">
                                        <ArrowRightCircle className="w-4 h-4 text-stone-600 shrink-0" />
                                        <span>Continuidade & Próximos Passos</span>
                                      </div>
                                      <p className="text-xs sm:text-sm text-stone-700 whitespace-pre-wrap leading-relaxed">
                                        {conv.continuidade}
                                      </p>
                                    </div>
                                  )}
                                </CardContent>
                              </Card>
                            </div>
                          )
                        })}
                      </div>
                    )}
                  </CardContent>
                )}
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
