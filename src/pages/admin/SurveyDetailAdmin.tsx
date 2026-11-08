import { useEffect, useState, useMemo } from 'react'
import { useParams, Link, useSearchParams } from 'react-router-dom'
import { useAuth } from '@/hooks/use-auth'
import { getCompany, CompanyRecord } from '@/services/companies'
import {
  getSurvey,
  getSurveyItems,
  getSurveyAssignments,
  getSurveyResponses,
  assignSurveyToParticipant,
  removeSurveyAssignment,
  SurveyRecord,
  SurveyItemRecord,
  SurveyAssignmentRecord,
  SurveyResponseRecord,
} from '@/services/surveys'
import { getParticipants } from '@/services/participants'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useToast } from '@/hooks/use-toast'
import {
  ArrowLeft,
  Users,
  UserPlus,
  Trash2,
  CheckCircle2,
  Clock,
  Eye,
  Search,
  ClipboardList,
  Sparkles,
  AlertCircle,
  FileText,
  Calendar,
  Building2,
  X,
} from 'lucide-react'

export default function SurveyDetailAdmin() {
  const { id } = useParams<{ id: string }>()
  const { user } = useAuth()
  const { toast } = useToast()
  const [searchParams, setSearchParams] = useSearchParams()
  const companyId = searchParams.get('company_id') || ''

  const [company, setCompany] = useState<CompanyRecord | null>(null)
  const [loading, setLoading] = useState(true)
  const [survey, setSurvey] = useState<SurveyRecord | null>(null)
  const [items, setItems] = useState<SurveyItemRecord[]>([])
  const [assignments, setAssignments] = useState<SurveyAssignmentRecord[]>([])
  const [responses, setResponses] = useState<SurveyResponseRecord[]>([])
  const [allParticipants, setAllParticipants] = useState<any[]>([])

  // Filtros de busca
  const [searchTerm, setSearchTerm] = useState('')

  // Modal de atribuição
  const [assignDialogOpen, setAssignDialogOpen] = useState(false)
  const [selectedParticipantId, setSelectedParticipantId] = useState('')
  const [isAssigning, setIsAssigning] = useState(false)

  // Modal de visualização de resposta
  const [viewingResponse, setViewingResponse] = useState<SurveyResponseRecord | null>(null)

  // Carregamento de dados
  const loadData = async () => {
    if (!id) return
    try {
      const [s, loadedItems, loadedAssignments, loadedResponses, loadedParticipants] =
        await Promise.all([
          getSurvey(id),
          getSurveyItems(id),
          getSurveyAssignments(id),
          getSurveyResponses(id),
          getParticipants(),
        ])

      setSurvey(s)
      setItems(loadedItems)
      setAssignments(loadedAssignments)
      setResponses(loadedResponses)
      setAllParticipants(loadedParticipants.filter((p: any) => p.status === 'ativo'))
    } catch (err) {
      console.error('Erro ao carregar detalhes da pesquisa:', err)
      toast({
        title: 'Erro ao carregar pesquisa',
        description: 'Não foi possível buscar as informações.',
        variant: 'destructive',
      })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (companyId) {
      getCompany(companyId)
        .then(setCompany)
        .catch(() => setCompany(null))
    } else {
      setCompany(null)
    }
  }, [companyId])

  useEffect(() => {
    loadData()
  }, [id])

  // Mapa de itens por stable_id
  const itemsMap = useMemo(() => new Map(items.map((i) => [i.stable_id, i])), [items])

  // Participantes disponíveis para atribuição (que ainda não possuem)
  const assignedParticipantIds = useMemo(
    () => new Set(assignments.map((a) => a.participant)),
    [assignments],
  )

  const availableParticipants = useMemo(() => {
    const unassigned = allParticipants.filter((p) => !assignedParticipantIds.has(p.id))
    if (!companyId && !company?.name) return unassigned
    // Se há contexto de empresa, priorizar/filtrar participantes da obra
    return unassigned.filter((p) => {
      if (companyId && p.company_id === companyId) return true
      if (company?.name && p.company?.toLowerCase() === company.name.toLowerCase()) return true
      return false
    })
  }, [allParticipants, assignedParticipantIds, companyId, company])

  // Lista secundária com os demais participantes caso o educador queira atribuir fora da obra
  const otherAvailableParticipants = useMemo(() => {
    if (!companyId && !company?.name) return []
    const unassigned = allParticipants.filter((p) => !assignedParticipantIds.has(p.id))
    return unassigned.filter((p) => {
      const matchCompany =
        (companyId && p.company_id === companyId) ||
        (company?.name && p.company?.toLowerCase() === company.name.toLowerCase())
      return !matchCompany
    })
  }, [allParticipants, assignedParticipantIds, companyId, company])

  // Handlers de atribuição
  const handleAssign = async () => {
    if (!survey?.id || !selectedParticipantId) return
    setIsAssigning(true)
    try {
      await assignSurveyToParticipant(survey.id, selectedParticipantId, user?.id)
      toast({
        title: 'Pesquisa atribuída com sucesso!',
        description: 'O participante agora visualiza esta pesquisa em sua Jornada.',
      })
      setAssignDialogOpen(false)
      setSelectedParticipantId('')
      await loadData()
    } catch (err) {
      console.error('Erro ao atribuir pesquisa:', err)
      toast({
        title: 'Erro ao atribuir pesquisa',
        description: 'Verifique se o participante já possui a atribuição ou tente novamente.',
        variant: 'destructive',
      })
    } finally {
      setIsAssigning(false)
    }
  }

  const handleRemoveAssignment = async (assignmentId: string, participantName: string) => {
    if (!confirm(`Deseja realmente remover a atribuição para ${participantName}?`)) return
    try {
      await removeSurveyAssignment(assignmentId)
      toast({
        title: 'Atribuição removida',
        description: `A pesquisa não aparecerá mais para ${participantName}.`,
      })
      await loadData()
    } catch (err) {
      console.error('Erro ao remover atribuição:', err)
      toast({
        title: 'Erro ao remover atribuição',
        description: 'Não foi possível remover a atribuição.',
        variant: 'destructive',
      })
    }
  }

  // Filtragem de atribuições e respostas
  const filteredAssignments = useMemo(() => {
    if (!searchTerm.trim()) return assignments
    const term = searchTerm.toLowerCase()
    return assignments.filter((a) => {
      const name = a.expand?.participant?.name?.toLowerCase() || ''
      const email = a.expand?.participant?.email?.toLowerCase() || ''
      const company = a.expand?.participant?.company?.toLowerCase() || ''
      return name.includes(term) || email.includes(term) || company.includes(term)
    })
  }, [assignments, searchTerm])

  const filteredResponses = useMemo(() => {
    if (!searchTerm.trim()) return responses
    const term = searchTerm.toLowerCase()
    return responses.filter((r) => {
      const name = r.expand?.participant?.name?.toLowerCase() || ''
      const email = r.expand?.participant?.email?.toLowerCase() || ''
      const company = r.expand?.participant?.company?.toLowerCase() || ''
      return name.includes(term) || email.includes(term) || company.includes(term)
    })
  }, [responses, searchTerm])

  if (loading) {
    return (
      <div className="space-y-6 max-w-6xl mx-auto">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    )
  }

  if (!survey) {
    return (
      <div className="max-w-md mx-auto text-center py-12">
        <h2 className="text-xl font-serif font-bold text-stone-800">Pesquisa não encontrada</h2>
        <Button asChild variant="outline" className="mt-4">
          <Link to="/admin/pesquisas">Voltar para Biblioteca</Link>
        </Button>
      </div>
    )
  }

  return (
    <div className="space-y-6 max-w-6xl mx-auto animate-in fade-in duration-300">
      {/* Top Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-stone-200 pb-4">
        <div>
          <Link
            to={companyId ? `/admin/pesquisas?company_id=${companyId}` : '/admin/pesquisas'}
            className="inline-flex items-center text-xs font-medium text-stone-500 hover:text-stone-900 transition-colors mb-2"
          >
            <ArrowLeft className="w-3.5 h-3.5 mr-1" />
            <span>Voltar para Biblioteca de Pesquisas</span>
          </Link>
          {company && (
            <div className="mb-2 inline-flex items-center gap-1.5 px-2.5 py-0.5 bg-amber-50 border border-amber-200/80 rounded-md text-xs text-amber-900">
              <Building2 className="w-3 h-3 text-amber-700" />
              <span>
                Obra em foco: <strong>{company.name}</strong>
              </span>
            </div>
          )}
          <div className="flex items-center gap-3">
            <h1 className="text-2xl sm:text-3xl font-serif font-bold text-stone-900 tracking-tight">
              {survey.titulo}
            </h1>
            <Badge
              variant="outline"
              className={
                survey.status === 'ativo'
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-stone-100 text-stone-600'
              }
            >
              {survey.status}
            </Badge>
          </div>
          <p className="text-xs text-stone-500 mt-0.5 font-mono">
            Identificador no piloto: slug{' '}
            <span className="font-semibold text-stone-700">/{survey.slug}</span>
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            onClick={() => setAssignDialogOpen(true)}
            className="bg-primary hover:bg-primary/90 text-white gap-2 shadow-xs"
          >
            <UserPlus className="w-4 h-4" />
            <span>Atribuir a Participante</span>
          </Button>
        </div>
      </div>

      {/* Regra do Piloto — Aviso Institucional */}
      <div className="p-4 rounded-xl bg-amber-50/70 border border-amber-200/80 flex items-start gap-3 text-xs text-amber-900">
        <AlertCircle className="w-4 h-4 shrink-0 text-amber-600 mt-0.5" />
        <div>
          <p className="font-semibold">Decisão do Piloto Metanoia (Atribuição Manual):</p>
          <p className="mt-0.5 text-amber-800">
            Apenas os participantes com atribuição manual ativa nesta lista conseguem visualizar e
            responder a esta pesquisa em suas Jornadas. Não há publicação automática para todos.
          </p>
        </div>
      </div>

      {/* Tabs de Atribuições, Respostas e Afirmações */}
      <Tabs defaultValue="responses" className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <TabsList className="bg-stone-100/80 p-1">
            <TabsTrigger value="responses" className="gap-2 text-xs sm:text-sm">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              <span>Respostas Coletadas</span>
              <Badge variant="secondary" className="ml-1 text-[11px] px-1.5 py-0 h-4">
                {responses.length}
              </Badge>
            </TabsTrigger>
            <TabsTrigger value="assignments" className="gap-2 text-xs sm:text-sm">
              <Users className="w-3.5 h-3.5 text-stone-500" />
              <span>Participantes Atribuídos</span>
              <Badge variant="secondary" className="ml-1 text-[11px] px-1.5 py-0 h-4">
                {assignments.length}
              </Badge>
            </TabsTrigger>
            <TabsTrigger value="statements" className="gap-2 text-xs sm:text-sm">
              <ClipboardList className="w-3.5 h-3.5 text-stone-500" />
              <span>12 Afirmações</span>
            </TabsTrigger>
          </TabsList>

          {/* Campo de Busca Rápida */}
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <Input
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar participante..."
              className="pl-9 text-xs h-9 bg-white"
            />
          </div>
        </div>

        {/* ======================================================== */}
        {/* ABA 1: RESPOSTAS COLETADAS (COM VISUALIZAÇÃO 1..12) */}
        {/* ======================================================== */}
        <TabsContent value="responses" className="space-y-4">
          {filteredResponses.length === 0 ? (
            <Card className="border-dashed border-stone-300 bg-stone-50/50">
              <CardContent className="flex flex-col items-center justify-center py-12 text-center">
                <FileText className="w-10 h-10 text-stone-400 mb-3" />
                <h3 className="font-serif text-lg font-semibold text-stone-800">
                  Nenhuma resposta registrada ainda
                </h3>
                <p className="text-sm text-stone-500 max-w-md mt-1">
                  Assim que os participantes atribuídos começarem a organizar suas prioridades, as
                  respostas aparecerão aqui em tempo real.
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-3">
              {filteredResponses.map((resp) => {
                const part = resp.expand?.participant
                const isConcluded = resp.status === 'concluida'
                const orderArray = Array.isArray(resp.ordenacao) ? resp.ordenacao : []

                return (
                  <Card
                    key={resp.id}
                    className="border-stone-200/90 shadow-2xs hover:shadow-xs transition-all bg-white"
                  >
                    <CardContent className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <h4 className="font-serif font-bold text-base text-stone-900">
                            {part?.name || 'Participante'}
                          </h4>
                          {isConcluded ? (
                            <Badge
                              variant="secondary"
                              className="bg-emerald-50 text-emerald-700 border-emerald-200 gap-1 text-[11px]"
                            >
                              <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                              Concluída
                            </Badge>
                          ) : (
                            <Badge
                              variant="secondary"
                              className="bg-amber-50 text-amber-700 border-amber-200 gap-1 text-[11px]"
                            >
                              <Clock className="w-3 h-3 text-amber-600" />
                              Em andamento
                            </Badge>
                          )}
                        </div>

                        <p className="text-xs text-stone-500">
                          {part?.role || 'Líder'} {part?.company ? `• ${part.company}` : ''}{' '}
                          {part?.email ? `• ${part.email}` : ''}
                        </p>

                        <div className="flex items-center gap-3 text-[11px] text-stone-400 pt-1">
                          {resp.concluded_at && (
                            <span className="flex items-center gap-1">
                              <Calendar className="w-3 h-3" />
                              Concluída em {new Date(resp.concluded_at).toLocaleDateString(
                                'pt-BR',
                              )}{' '}
                              às{' '}
                              {new Date(resp.concluded_at).toLocaleTimeString('pt-BR', {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                          )}
                          <span>{orderArray.length} posições salvas</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 self-end sm:self-center">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setViewingResponse(resp)}
                          className="gap-1.5 text-xs border-stone-300"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Ver Ordenação 1 a 12</span>
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                )
              })}
            </div>
          )}
        </TabsContent>

        {/* ======================================================== */}
        {/* ABA 2: PARTICIPANTES ATRIBUÍDOS */}
        {/* ======================================================== */}
        <TabsContent value="assignments" className="space-y-4">
          {filteredAssignments.length === 0 ? (
            <Card className="border-dashed border-stone-300 bg-stone-50/50">
              <CardContent className="flex flex-col items-center justify-center py-12 text-center">
                <Users className="w-10 h-10 text-stone-400 mb-3" />
                <h3 className="font-serif text-lg font-semibold text-stone-800">
                  Nenhum participante atribuído
                </h3>
                <p className="text-sm text-stone-500 max-w-md mt-1 mb-4">
                  Clique no botão acima para atribuir manualmente esta pesquisa a um participante do
                  piloto.
                </p>
                <Button
                  onClick={() => setAssignDialogOpen(true)}
                  size="sm"
                  className="bg-primary hover:bg-primary/90 text-white gap-1.5"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>Atribuir Primeiro Participante</span>
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className="border border-stone-200/90 rounded-xl overflow-hidden bg-white shadow-2xs">
              <table className="w-full text-xs text-left">
                <thead className="bg-stone-50 border-b border-stone-200 text-stone-600 uppercase font-semibold">
                  <tr>
                    <th className="py-3 px-4">Participante</th>
                    <th className="py-3 px-4 hidden md:table-cell">Obra / Cargo</th>
                    <th className="py-3 px-4 hidden sm:table-cell">Atribuído em</th>
                    <th className="py-3 px-4">Status Resposta</th>
                    <th className="py-3 px-4 text-right">Ação</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {filteredAssignments.map((a) => {
                    const part = a.expand?.participant
                    const resp = responses.find((r) => r.participant === a.participant)
                    const isConcluded = resp?.status === 'concluida'
                    const isInProgress = resp?.status === 'em_andamento'

                    return (
                      <tr key={a.id} className="hover:bg-stone-50/50 transition-colors">
                        <td className="py-3 px-4">
                          <p className="font-semibold text-stone-900">{part?.name || '—'}</p>
                          <p className="text-[11px] text-stone-500">{part?.email || ''}</p>
                        </td>
                        <td className="py-3 px-4 hidden md:table-cell text-stone-600">
                          <p>{part?.company || '—'}</p>
                          <p className="text-[11px] text-stone-400">{part?.role || ''}</p>
                        </td>
                        <td className="py-3 px-4 hidden sm:table-cell text-stone-500">
                          {new Date(a.created).toLocaleDateString('pt-BR')}
                        </td>
                        <td className="py-3 px-4">
                          {isConcluded ? (
                            <Badge
                              variant="secondary"
                              className="bg-emerald-50 text-emerald-700 border-emerald-200 text-[10px]"
                            >
                              Concluída
                            </Badge>
                          ) : isInProgress ? (
                            <Badge
                              variant="secondary"
                              className="bg-amber-50 text-amber-700 border-amber-200 text-[10px]"
                            >
                              Em andamento
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="text-stone-400 text-[10px]">
                              Não iniciada
                            </Badge>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() =>
                              handleRemoveAssignment(a.id, part?.name || 'o participante')
                            }
                            title="Remover atribuição"
                            className="h-8 w-8 text-stone-400 hover:text-red-600 hover:bg-red-50 rounded-md"
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </TabsContent>

        {/* ======================================================== */}
        {/* ABA 3: AS 12 AFIRMAÇÕES ORIGINAIS */}
        {/* ======================================================== */}
        <TabsContent value="statements" className="space-y-4">
          <Card className="border-stone-200 bg-white shadow-2xs">
            <CardHeader className="pb-3 border-b border-stone-100">
              <CardTitle className="font-serif text-lg text-stone-900">
                12 Situações do Instrumento (Texto Verbatim)
              </CardTitle>
              <CardDescription className="text-xs text-stone-500">
                Conteúdo oficial do piloto "Motivações no Trabalho" apresentado ao participante.
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-4 divide-y divide-stone-100">
              {items.map((item) => (
                <div key={item.id} className="py-3 flex items-start gap-3">
                  <span className="w-6 h-6 rounded-full bg-stone-100 font-serif font-bold text-xs text-stone-700 flex items-center justify-center shrink-0">
                    {item.ordem_original}
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-stone-800">{item.texto}</p>
                    <span className="text-[10px] text-stone-400 font-mono">
                      id: {item.stable_id}
                    </span>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* ======================================================== */}
      {/* MODAL: ATRIBUIR PESQUISA A PARTICIPANTE */}
      {/* ======================================================== */}
      <Dialog open={assignDialogOpen} onOpenChange={setAssignDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-serif text-lg">
              Atribuir Pesquisa a Participante
            </DialogTitle>
            <DialogDescription className="text-xs text-stone-500">
              Selecione um participante ativo da plataforma. A pesquisa ficará visível em
              "Pesquisas" na sua Jornada.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-3">
            <div className="space-y-2">
              <label className="text-xs font-semibold text-stone-700">
                Selecione o Participante:
              </label>
              <Select value={selectedParticipantId} onValueChange={setSelectedParticipantId}>
                <SelectTrigger className="w-full bg-white text-xs">
                  <SelectValue placeholder="Escolha um participante..." />
                </SelectTrigger>
                <SelectContent className="max-h-64">
                  {availableParticipants.length === 0 && otherAvailableParticipants.length === 0 ? (
                    <div className="p-3 text-xs text-stone-400 text-center">
                      Todos os participantes ativos já possuem esta atribuição.
                    </div>
                  ) : (
                    <>
                      {company && availableParticipants.length > 0 && (
                        <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-amber-800 bg-amber-50/80">
                          Colaboradores da Obra ({company.name})
                        </div>
                      )}
                      {availableParticipants.map((p) => (
                        <SelectItem key={p.id} value={p.id} className="text-xs">
                          {p.name} {p.role ? `• ${p.role}` : ''} {p.company ? `(${p.company})` : ''}
                        </SelectItem>
                      ))}
                      {otherAvailableParticipants.length > 0 && (
                        <>
                          <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-stone-500 bg-stone-100">
                            Outras Obras / Participantes
                          </div>
                          {otherAvailableParticipants.map((p) => (
                            <SelectItem key={p.id} value={p.id} className="text-xs">
                              {p.name} {p.company ? `(${p.company})` : ''}
                            </SelectItem>
                          ))}
                        </>
                      )}
                    </>
                  )}
                </SelectContent>
              </Select>
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setAssignDialogOpen(false)}
              disabled={isAssigning}
              size="sm"
            >
              Cancelar
            </Button>
            <Button
              type="button"
              onClick={handleAssign}
              disabled={!selectedParticipantId || isAssigning}
              size="sm"
              className="bg-primary hover:bg-primary/90 text-white"
            >
              {isAssigning ? 'Atribuindo...' : 'Confirmar Atribuição'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ======================================================== */}
      {/* MODAL: VISUALIZAR RESPOSTA ORDENADA (1 A 12) PELO EDUCADOR */}
      {/* ======================================================== */}
      <Dialog
        open={Boolean(viewingResponse)}
        onOpenChange={(open) => !open && setViewingResponse(null)}
      >
        <DialogContent className="sm:max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader className="border-b border-stone-100 pb-3">
            <DialogTitle className="font-serif text-xl text-stone-900">
              Ordenação do Participante
            </DialogTitle>
            <DialogDescription className="text-xs text-stone-500">
              Classificação das 12 situações da mais valorizada (1) para a menos valorizada (12).
              Sem interpretação psicológica ou rótulos automáticos.
            </DialogDescription>
          </DialogHeader>

          {viewingResponse && (
            <div className="space-y-4 py-2">
              {/* Identificação do Participante */}
              <div className="bg-stone-50 p-3 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-2 border border-stone-200/70 text-xs">
                <div>
                  <p className="font-bold text-stone-800 text-sm">
                    {viewingResponse.expand?.participant?.name}
                  </p>
                  <p className="text-stone-500">
                    {viewingResponse.expand?.participant?.company} •{' '}
                    {viewingResponse.expand?.participant?.role}
                  </p>
                </div>
                <div className="text-right sm:text-right">
                  <Badge
                    variant="outline"
                    className={
                      viewingResponse.status === 'concluida'
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-amber-50 text-amber-700 border-amber-200'
                    }
                  >
                    {viewingResponse.status === 'concluida' ? 'Concluída' : 'Rascunho em andamento'}
                  </Badge>
                  {viewingResponse.concluded_at && (
                    <p className="text-[11px] text-stone-400 mt-1">
                      Concluída em{' '}
                      {new Date(viewingResponse.concluded_at).toLocaleDateString('pt-BR')}
                    </p>
                  )}
                </div>
              </div>

              {/* Lista 1 a 12 */}
              <div className="space-y-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-primary">
                  Eu mais valorizo...
                </span>

                <div className="divide-y divide-stone-100 border border-stone-200 rounded-xl overflow-hidden bg-white">
                  {Array.isArray(viewingResponse.ordenacao) &&
                  viewingResponse.ordenacao.length > 0 ? (
                    viewingResponse.ordenacao.map((sid: string, index: number) => {
                      const item = itemsMap.get(sid)
                      const pos = index + 1
                      return (
                        <div key={sid} className="p-3 flex items-start gap-3">
                          <span
                            className={`w-6 h-6 shrink-0 rounded-full flex items-center justify-center font-serif font-bold text-xs ${
                              pos <= 3
                                ? 'bg-primary text-primary-foreground'
                                : pos >= 10
                                  ? 'bg-stone-100 text-stone-500'
                                  : 'bg-stone-50 text-stone-700 border border-stone-200'
                            }`}
                          >
                            {pos}
                          </span>
                          <div className="flex-1 min-w-0">
                            <p className="text-xs sm:text-sm font-medium text-stone-800">
                              {item?.texto || sid}
                            </p>
                            <div className="flex items-center gap-2 mt-0.5 text-[10px]">
                              {pos === 1 && (
                                <span className="text-primary font-semibold">
                                  ★ Mais valorizada pelo participante
                                </span>
                              )}
                              {pos === 12 && (
                                <span className="text-stone-400">
                                  Menos valorizada pelo participante
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      )
                    })
                  ) : (
                    <div className="p-4 text-xs text-stone-400 text-center">
                      Nenhuma ordenação salva ainda.
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setViewingResponse(null)}
            >
              Fechar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
