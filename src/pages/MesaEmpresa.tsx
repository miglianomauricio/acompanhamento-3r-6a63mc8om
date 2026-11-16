import React, { useState, useEffect } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import {
  Building2,
  Users,
  Compass,
  ScrollText,
  Calendar,
  Sparkles,
  ChevronRight,
  ArrowLeft,
  Plus,
  Clock,
  MessageSquare,
  Search,
  CheckCircle2,
  Layers,
  FileText,
  History,
  AlertCircle,
  HelpCircle,
  Loader2,
  ExternalLink,
  BookOpen,
  Scale,
  ClipboardList,
  UserPlus,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { getAvatarColorClass, getInitials } from '@/components/ParticipantAvatar'
import { formatDateBR } from '@/lib/fiscal-utils'
import { useAuth } from '@/hooks/use-auth'
import {
  getMesaCompanyData,
  type MesaCompanyData,
  type MesaPersonItem,
  type MesaHistoryTimelineItem,
} from '@/services/mesa-empresa'
import { type EducationalArtifactRecord } from '@/services/educator-workplace'
import {
  listApplicationsByCompany,
  APPLICATION_STATUS_LABELS,
  type StructuredApplicationRecord,
} from '@/services/structured-applications'
import { PrepareInteractionDialog } from '@/components/mesa/PrepareInteractionDialog'
import { CreateArtifactDialog } from '@/components/mesa/CreateArtifactDialog'
import { ArtifactHistoryDialog } from '@/components/mesa/ArtifactHistoryDialog'
import { ManageCompanyChallengeDialog } from '@/components/mesa/ManageCompanyChallengeDialog'

export default function MesaEmpresa() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { user } = useAuth()

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [data, setData] = useState<MesaCompanyData | null>(null)

  // Diálogos modais
  const [interactionDialogOpen, setInteractionDialogOpen] = useState(false)
  const [createArtifactDialogOpen, setCreateArtifactDialogOpen] = useState(false)
  const [historyArtifact, setHistoryArtifact] = useState<EducationalArtifactRecord | null>(null)
  const [applications, setApplications] = useState<StructuredApplicationRecord[]>([])
  const [editingArtifact, setEditingArtifact] = useState<EducationalArtifactRecord | null>(null)
  const [isChallengeOpen, setIsChallengeOpen] = useState(false)

  // Filtro de timeline
  const [timelineFilter, setTimelineFilter] = useState<string>('todos')

  const loadData = async () => {
    if (!id) return
    setLoading(true)
    setError(null)
    try {
      const res = await getMesaCompanyData(id)
      setData(res)
      // Aplicações de pesquisas estruturadas desta Obra (Bloco 2)
      try {
        const apps = await listApplicationsByCompany(id)
        setApplications(apps)
      } catch (e) {
        console.error('Erro ao carregar pesquisas da obra:', e)
      }
    } catch (err: any) {
      console.error('Erro ao carregar Mesa da Obra:', err)
      setError(err?.message || 'Não foi possível carregar os dados desta obra.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [id])

  if (loading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center p-6 space-y-4">
        <Loader2 className="h-8 w-8 animate-spin text-metanoia-primary" />
        <p className="text-sm text-muted-foreground font-medium">
          Carregando Mesa de Trabalho da Obra...
        </p>
      </div>
    )
  }

  if (error || !data) {
    return (
      <div className="max-w-4xl mx-auto p-6 space-y-4">
        <Button variant="ghost" onClick={() => navigate('/obras')} className="gap-2">
          <ArrowLeft className="h-4 w-4" /> Voltar para Nossas Obras
        </Button>
        <Card className="border-destructive/30 bg-destructive/5 p-6 text-center space-y-3">
          <AlertCircle className="h-10 w-10 text-destructive mx-auto" />
          <h2 className="text-lg font-semibold text-destructive">
            Não foi possível carregar a mesa
          </h2>
          <p className="text-sm text-muted-foreground">{error || 'Obra não encontrada.'}</p>
          <Button onClick={loadData} variant="outline" className="mt-2">
            Tentar novamente
          </Button>
        </Card>
      </div>
    )
  }

  const { company, people, artifacts, timeline, openCommitments, plans, balancos } = data

  const filteredTimeline = timeline.filter((item) => {
    if (timelineFilter === 'todos') return true
    return item.kind === timelineFilter
  })

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      {/* NAVEGAÇÃO E BREADCRUMBS */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground">
        <div className="flex items-center gap-2">
          <Link to="/" className="hover:text-foreground">
            Início
          </Link>
          <ChevronRight className="h-3.5 w-3.5" />
          <Link to="/acompanhamento" className="hover:text-foreground">
            Acompanhamento
          </Link>
          <ChevronRight className="h-3.5 w-3.5" />
          <Link to="/obras" className="hover:text-foreground">
            Obras
          </Link>
          <ChevronRight className="h-3.5 w-3.5" />
          <span className="font-semibold text-foreground">{company.name}</span>
        </div>

        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            className="gap-2"
            onClick={() => navigate(`/obras?id=${company.id}`)}
          >
            <Building2 className="h-4 w-4" />
            Ver Cadastro / Nossas Obras
          </Button>
          <Button
            size="sm"
            className="gap-2 bg-metanoia-primary hover:bg-metanoia-primary/90 text-white"
            onClick={() => setInteractionDialogOpen(true)}
          >
            <Sparkles className="h-4 w-4" />
            Preparar Interação
          </Button>
        </div>
      </div>

      {/* ÁREA A: IDENTIDADE E CONTEXTO EDUCATIVO */}
      <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm p-6 space-y-6">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-metanoia-primary/20 to-metanoia-primary/5 border border-metanoia-primary/30 flex items-center justify-center text-metanoia-primary shadow-xs">
                <Building2 className="h-6 w-6" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-2xl font-serif font-bold text-slate-900 tracking-tight">
                    {company.name}
                  </h1>
                  <Badge variant="outline" className="text-xs">
                    Mesa da Obra
                  </Badge>
                </div>
                {company.razao_social && company.razao_social !== company.name && (
                  <p className="text-xs text-muted-foreground">{company.razao_social}</p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-y-1 gap-x-4 text-xs text-slate-600 pt-1">
              {company.responsibleEducator && (
                <span>
                  <strong>Educador Responsável:</strong> {company.responsibleEducator.name}
                </span>
              )}
              {company.contact && (
                <span>
                  <strong>Contato:</strong> {company.contact}
                </span>
              )}
              <span>
                <strong>Pessoas Ativas:</strong> {people.length}
              </span>
              <span>
                <strong>Programas em Curso:</strong> {company.activePrograms.length}
              </span>
            </div>
          </div>

          {/* Programas da Obra */}
          <div className="flex flex-wrap md:justify-end gap-1.5 self-start">
            {company.activePrograms.length > 0 ? (
              company.activePrograms.map((prog) => (
                <Badge
                  key={prog.id}
                  variant="secondary"
                  className="bg-metanoia-primary/10 text-metanoia-primary hover:bg-metanoia-primary/20 font-medium"
                >
                  {prog.name}
                </Badge>
              ))
            ) : (
              <Badge variant="outline" className="text-slate-400">
                Nenhum programa ativo vinculado
              </Badge>
            )}
          </div>
        </div>

        {/* BARRA DE AÇÕES RÁPIDAS DA OBRA */}
        <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground font-medium">
            <Sparkles className="h-3.5 w-3.5 text-metanoia-primary" />
            <span>Ações rápidas da Obra:</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              className="h-8 text-xs gap-1.5 border-slate-200 hover:border-amber-300 hover:bg-amber-50/60 text-slate-700 hover:text-amber-950 transition-colors shadow-2xs"
              onClick={() => navigate(`/admin/balancos?company_id=${company.id}&new=true`)}
              title="Criar novo ciclo do Balanço do Desafio para esta Obra"
            >
              <Scale className="h-3.5 w-3.5 text-amber-600" />
              <span>Criar balanço</span>
            </Button>

            <Button
              variant="outline"
              size="sm"
              className="h-8 text-xs gap-1.5 border-slate-200 hover:border-blue-300 hover:bg-blue-50/60 text-slate-700 hover:text-blue-950 transition-colors shadow-2xs"
              onClick={() => navigate(`/admin/surveys?company_id=${company.id}`)}
              title="Abrir pesquisas no contexto desta Obra para selecionar e enviar"
            >
              <ClipboardList className="h-3.5 w-3.5 text-blue-600" />
              <span>Disparar pesquisa</span>
            </Button>

            <Button
              variant="outline"
              size="sm"
              className="h-8 text-xs gap-1.5 border-slate-200 hover:border-emerald-300 hover:bg-emerald-50/60 text-slate-700 hover:text-emerald-950 transition-colors shadow-2xs"
              onClick={() => navigate(`/participants/new?company_id=${company.id}`)}
              title="Cadastrar colaborador já vinculado a esta Obra (programa opcional)"
            >
              <UserPlus className="h-3.5 w-3.5 text-emerald-600" />
              <span>Adicionar colaborador</span>
            </Button>

            <Button
              variant="outline"
              size="sm"
              className="h-8 text-xs gap-1.5 border-slate-200 hover:border-metanoia-primary/40 hover:bg-metanoia-primary/5 text-slate-700 hover:text-metanoia-primary transition-colors shadow-2xs"
              onClick={() => setInteractionDialogOpen(true)}
              title="Abrir o Caderno no fluxo de preparação usando esta Obra como referência"
            >
              <Sparkles className="h-3.5 w-3.5 text-metanoia-primary" />
              <span>Preparar interação</span>
            </Button>
          </div>
        </div>

        {/* Bloco de Desafio Oficial da Obra (Frente A) */}
        <div className="p-4 rounded-lg bg-gradient-to-r from-amber-500/10 via-amber-500/5 to-transparent border border-amber-200/60">
          <div className="flex items-start gap-3">
            <Compass className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="space-y-1.5 w-full">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-amber-900 uppercase tracking-wider">
                    Desafio Oficial da Obra
                  </span>
                  {company.currentChallenge ? (
                    <Badge
                      variant="outline"
                      className="text-[10px] bg-emerald-50 text-emerald-800 border-emerald-300 font-normal"
                    >
                      Validado • {company.currentChallenge.ciclo || 'Ciclo Vigente'} (v
                      {company.currentChallenge.version || 1})
                    </Badge>
                  ) : null}
                </div>

                <div className="flex items-center gap-2">
                  {company.currentChallenge ? (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setIsChallengeOpen(true)}
                      className="h-7 text-xs border-amber-300 bg-white/90 text-amber-900 hover:bg-amber-100"
                    >
                      Revisar desafio
                    </Button>
                  ) : (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setIsChallengeOpen(true)}
                      className="h-7 text-xs border-amber-300 bg-white/90 text-amber-900 hover:bg-amber-100"
                    >
                      Registrar desafio
                    </Button>
                  )}
                  {balancos && balancos.length > 0 ? (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => navigate(`/admin/balancos/${balancos[0].id}`)}
                      className="h-7 text-xs gap-1 border-amber-400 bg-amber-100 text-amber-950 hover:bg-amber-200"
                    >
                      <Scale className="h-3.5 w-3.5" />
                      Ver Balanços da Obra ({balancos.length})
                    </Button>
                  ) : (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => navigate(`/admin/balancos?company_id=${company.id}&new=true`)}
                      className="h-7 text-xs gap-1 border-amber-400 bg-amber-100 text-amber-950 hover:bg-amber-200"
                    >
                      <Scale className="h-3.5 w-3.5" />
                      Iniciar Balanço do Desafio
                    </Button>
                  )}
                  {/* Pesquisas Estruturadas — disparo manual da Obra (sem automação) */}
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => navigate(`/pesquisas?obra=${company.id}`)}
                    className="h-7 text-xs gap-1 border-blue-300 bg-blue-50 text-blue-900 hover:bg-blue-100"
                  >
                    <ClipboardList className="h-3.5 w-3.5" />
                    Disparar pesquisa
                  </Button>
                </div>
              </div>

              {company.currentChallenge ? (
                <div className="space-y-1">
                  <p className="text-sm text-slate-800 font-medium leading-relaxed">
                    "{company.currentChallenge.text}"
                  </p>
                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground pt-0.5">
                    {company.currentChallenge.validatedAt && (
                      <span>Validado em {formatDateBR(company.currentChallenge.validatedAt)}</span>
                    )}
                    {company.currentChallenge.validatorName && (
                      <span>por {company.currentChallenge.validatorName}</span>
                    )}
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-between pt-0.5">
                  <p className="text-xs text-muted-foreground italic">
                    Desafio da obra ainda não registrado.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Pesquisas Estruturadas da Obra (Bloco 2 — aplicações por Obra) */}
      {applications.length > 0 && (
        <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ClipboardList className="h-5 w-5 text-blue-700" />
              <h2 className="text-base font-serif font-bold text-slate-900">Pesquisas da Obra</h2>
            </div>
            <Button
              variant="outline"
              size="sm"
              className="h-8 text-xs gap-1.5 border-blue-300 text-blue-900 hover:bg-blue-50"
              onClick={() => navigate(`/pesquisas?obra=${company.id}`)}
            >
              <Plus className="h-3.5 w-3.5" />
              Disparar pesquisa
            </Button>
          </div>
          <div className="divide-y divide-slate-100">
            {applications.map((app) => {
              const st = APPLICATION_STATUS_LABELS[app.status] || app.status
              return (
                <div
                  key={app.id}
                  className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2.5 text-sm"
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-slate-800 line-clamp-1">{app.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {app.instrumentTitle}
                      {app.ciclo ? ` · ${app.ciclo}` : ''}
                      {app.periodStart ? ` · ${formatDateBR(app.periodStart)}` : ''}
                      {app.periodEnd ? ` a ${formatDateBR(app.periodEnd)}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <Badge
                      variant="outline"
                      className={
                        app.status === 'coletando'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-slate-100 text-slate-600 border-slate-200'
                      }
                    >
                      {st}
                    </Badge>
                    <span className="text-xs text-muted-foreground flex items-center gap-1">
                      <Users className="h-3 w-3" />
                      {app.participationsCount} resposta
                      {app.participationsCount === 1 ? '' : 's'}
                    </span>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* ÁREA PRINCIPAL — NAVEGAÇÃO DE TRABALHO EM ABAS */}
      <Tabs defaultValue="pessoas" className="space-y-4">
        <TabsList className="bg-slate-100/90 p-1 rounded-lg border border-slate-200/80">
          <TabsTrigger value="pessoas" className="gap-2 text-xs sm:text-sm">
            <Users className="h-4 w-4" />
            Pessoas e Programas ({people.length})
          </TabsTrigger>
          <TabsTrigger value="construcoes" className="gap-2 text-xs sm:text-sm">
            <ScrollText className="h-4 w-4" />
            Construções Educativas ({artifacts.length})
          </TabsTrigger>
          <TabsTrigger value="historico" className="gap-2 text-xs sm:text-sm">
            <Clock className="h-4 w-4" />
            Histórico de Acompanhamento ({timeline.length})
          </TabsTrigger>
          <TabsTrigger value="proximos" className="gap-2 text-xs sm:text-sm">
            <Sparkles className="h-4 w-4" />
            Próximos Movimentos ({openCommitments.length + plans.length})
          </TabsTrigger>
        </TabsList>

        {/* ÁREA B: PESSOAS E PROGRAMAS */}
        <TabsContent value="pessoas" className="space-y-4 focus:outline-none">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-serif font-bold text-slate-900">
                Líderes e Colaboradores Vinculados
              </h2>
              <p className="text-xs text-muted-foreground">
                Acompanhe o desenvolvimento individual e em equipe nesta obra.
              </p>
            </div>
          </div>

          {people.length === 0 ? (
            <Card className="p-8 text-center border-dashed">
              <Users className="h-10 w-10 text-muted-foreground/40 mx-auto mb-2" />
              <p className="text-sm font-medium text-slate-700">
                Nenhuma pessoa vinculada a esta obra no momento.
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                Cadastre ou vincule participantes através da tela de Nossas Obras.
              </p>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {people.map((person) => (
                <div
                  key={person.participantId}
                  onClick={() => navigate(`/mesa/pessoa/${person.participantId}`)}
                  className="bg-white rounded-xl border border-slate-200/80 hover:border-metanoia-primary/60 hover:shadow-md transition-all p-4 shadow-2xs space-y-3 flex flex-col justify-between cursor-pointer group"
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      navigate(`/mesa/pessoa/${person.participantId}`)
                    }
                  }}
                >
                  <div className="space-y-3">
                    <div className="flex items-start gap-3">
                      <Avatar className="h-10 w-10 shrink-0">
                        {person.avatar ? (
                          <AvatarImage src={person.avatar} alt={person.name} />
                        ) : null}
                        <AvatarFallback className={getAvatarColorClass(person.name)}>
                          {getInitials(person.name)}
                        </AvatarFallback>
                      </Avatar>

                      <div className="min-w-0 flex-1">
                        {/* Clique no nome ou área principal abre Mesa do Líder com seta '>' */}
                        <div
                          className="font-medium text-sm text-slate-900 group-hover:text-metanoia-primary line-clamp-1 flex items-center gap-1"
                          title="Abrir Mesa do Líder"
                        >
                          <span className="truncate">{person.name}</span>
                          <ChevronRight className="h-4 w-4 text-slate-400 group-hover:text-metanoia-primary group-hover:translate-x-0.5 transition-all shrink-0 ml-auto" />
                        </div>
                        {person.role && (
                          <p className="text-xs text-muted-foreground line-clamp-1">
                            {person.role}
                          </p>
                        )}
                        {person.email && (
                          <p className="text-[11px] text-slate-400 truncate">{person.email}</p>
                        )}
                      </div>
                    </div>

                    {/* Programas da Pessoa */}
                    <div className="space-y-1" onClick={(e) => e.stopPropagation()}>
                      <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                        Programas
                      </span>
                      <div className="flex flex-wrap gap-1">
                        {person.programs.length > 0 ? (
                          person.programs.map((pr) => (
                            <Link
                              key={pr.id}
                              to={`/mesa/programa/${pr.id}`}
                              className="text-[11px] py-0.5 px-2 font-normal rounded-md bg-slate-100 hover:bg-primary/10 hover:text-primary transition-colors border border-slate-200"
                              title={`Abrir Mesa do Programa ${pr.name}`}
                              onClick={(e) => e.stopPropagation()}
                            >
                              {pr.name}
                            </Link>
                          ))
                        ) : (
                          <span className="text-xs text-muted-foreground italic">Sem programa</span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-muted-foreground">
                    <div className="flex items-center gap-3">
                      <span title="Conversas">{person.conversationsCount} conversas</span>
                      <span title="Descobertas">{person.discoveriesCount} descobertas</span>
                    </div>

                    <div className="flex items-center gap-3">
                      <Link
                        to={`/participants/${person.participantId}`}
                        onClick={(e) => e.stopPropagation()}
                        className="text-[11px] text-slate-500 hover:text-slate-800 hover:underline"
                        title="Editar cadastro"
                      >
                        Editar cadastro
                      </Link>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </TabsContent>

        {/* ÁREA C: CONSTRUÇÕES EDUCATIVAS */}
        <TabsContent value="construcoes" className="space-y-4 focus:outline-none">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-serif font-bold text-slate-900">
                Construções Educativas
              </h2>
              <p className="text-xs text-muted-foreground">
                Trama, Código de Nobreza, Acordos Coletivos e artefatos versionados em modo
                append-only.
              </p>
            </div>

            <Button
              size="sm"
              className="gap-2 bg-metanoia-primary hover:bg-metanoia-primary/90 text-white"
              onClick={() => {
                setEditingArtifact(null)
                setCreateArtifactDialogOpen(true)
              }}
            >
              <Plus className="h-4 w-4" />
              Nova Construção
            </Button>
          </div>

          {artifacts.length === 0 ? (
            <Card className="p-8 text-center border-dashed">
              <ScrollText className="h-10 w-10 text-muted-foreground/40 mx-auto mb-2" />
              <p className="text-sm font-medium text-slate-700">
                Nenhuma construção educativa registrada para {company.name}.
              </p>
              <p className="text-xs text-muted-foreground mt-1 max-w-md mx-auto">
                Registre o Código de Nobreza, a Trama da obra ou acordos coletivos construídos
                durante os encontros.
              </p>
              <Button
                variant="outline"
                size="sm"
                className="mt-4 gap-2"
                onClick={() => {
                  setEditingArtifact(null)
                  setCreateArtifactDialogOpen(true)
                }}
              >
                <Plus className="h-4 w-4" />
                Registrar Primeira Construção
              </Button>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {artifacts.map((artifact) => (
                <div
                  key={artifact.id}
                  className="bg-white rounded-xl border border-slate-200/80 p-5 shadow-2xs space-y-3 flex flex-col justify-between"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="space-y-0.5">
                        <Badge variant="outline" className="text-[10px] capitalize bg-slate-50">
                          {artifact.type.replace(/_/g, ' ')}
                        </Badge>
                        <h3 className="font-semibold text-base text-slate-900 leading-snug">
                          {artifact.title}
                        </h3>
                      </div>
                      <Badge variant="secondary" className="text-xs font-mono shrink-0">
                        v{artifact.version}
                      </Badge>
                    </div>

                    {artifact.changelog && (
                      <p className="text-xs text-slate-500 italic">
                        <strong>Nota:</strong> {artifact.changelog}
                      </p>
                    )}

                    {artifact.content && (
                      <div className="text-xs text-slate-700 bg-slate-50 p-3 rounded-md line-clamp-4 whitespace-pre-wrap font-sans">
                        {artifact.content}
                      </div>
                    )}
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <Calendar className="h-3 w-3" />
                      {formatDateBR(artifact.created)}
                      {artifact.expand?.author_id?.name && ` • ${artifact.expand.author_id.name}`}
                    </span>

                    <div className="flex items-center gap-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 text-xs px-2 gap-1 text-slate-600 hover:text-foreground"
                        onClick={() => setHistoryArtifact(artifact)}
                      >
                        <History className="h-3.5 w-3.5" />
                        Histórico
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-7 text-xs px-2 gap-1 text-metanoia-primary border-metanoia-primary/30"
                        onClick={() => {
                          setEditingArtifact(artifact)
                          setCreateArtifactDialogOpen(true)
                        }}
                      >
                        Nova Versão
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </TabsContent>

        {/* ÁREA D: HISTÓRICO DE ACOMPANHAMENTO UNIFICADO */}
        <TabsContent value="historico" className="space-y-4 focus:outline-none">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-serif font-bold text-slate-900">
                Histórico Sistêmico de Acompanhamento
              </h2>
              <p className="text-xs text-muted-foreground">
                Cronologia integrada de conversas, descobertas, balanços, construções e interações.
              </p>
            </div>

            {/* Filtros da Timeline */}
            <div className="flex flex-wrap gap-1">
              {[
                { key: 'todos', label: 'Todos' },
                { key: 'conversa', label: 'Conversas' },
                { key: 'descoberta', label: 'Descobertas' },
                { key: 'balanco', label: 'Balanços' },
                { key: 'construcao', label: 'Construções' },
                { key: 'interacao', label: 'Interações' },
              ].map((f) => (
                <Button
                  key={f.key}
                  variant={timelineFilter === f.key ? 'default' : 'outline'}
                  size="sm"
                  className="h-7 text-xs"
                  onClick={() => setTimelineFilter(f.key)}
                >
                  {f.label}
                </Button>
              ))}
            </div>
          </div>

          {filteredTimeline.length === 0 ? (
            <Card className="p-8 text-center border-dashed">
              <Clock className="h-10 w-10 text-muted-foreground/40 mx-auto mb-2" />
              <p className="text-sm font-medium text-slate-700">
                Nenhum registro encontrado para este filtro.
              </p>
            </Card>
          ) : (
            <div className="space-y-3">
              {filteredTimeline.map((item) => {
                let icon = <MessageSquare className="h-4 w-4" />
                let tagColor = 'bg-blue-50 text-blue-700 border-blue-200'

                if (item.kind === 'descoberta') {
                  icon = <Search className="h-4 w-4" />
                  tagColor = 'bg-emerald-50 text-emerald-700 border-emerald-200'
                } else if (item.kind === 'balanco') {
                  icon = <Compass className="h-4 w-4" />
                  tagColor = 'bg-amber-50 text-amber-700 border-amber-200'
                } else if (item.kind === 'construcao') {
                  icon = <ScrollText className="h-4 w-4" />
                  tagColor = 'bg-purple-50 text-purple-700 border-purple-200'
                } else if (item.kind === 'interacao') {
                  icon = <Sparkles className="h-4 w-4" />
                  tagColor =
                    'bg-metanoia-primary/10 text-metanoia-primary border-metanoia-primary/20'
                }

                return (
                  <div
                    key={`${item.kind}-${item.id}`}
                    className="bg-white rounded-lg border border-slate-200/80 p-4 hover:border-slate-300 transition-colors shadow-2xs space-y-2"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                      <div className="flex items-center gap-2">
                        <Badge
                          variant="outline"
                          className={`gap-1.5 capitalize text-xs ${tagColor}`}
                        >
                          {icon}
                          {item.kind}
                        </Badge>
                        <h4 className="font-semibold text-sm text-slate-900">{item.title}</h4>
                      </div>

                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        {item.authorOrPerson && <span>{item.authorOrPerson}</span>}
                        <span>•</span>
                        <span>{formatDateBR(item.date)}</span>
                        {item.programName && (
                          <Badge variant="secondary" className="text-[10px] py-0 px-1.5">
                            {item.programName}
                          </Badge>
                        )}
                      </div>
                    </div>

                    {item.subtitle && (
                      <p className="text-xs text-slate-600 font-medium">{item.subtitle}</p>
                    )}

                    {item.contentPreview && (
                      <p className="text-xs text-slate-600 line-clamp-2 bg-slate-50/70 p-2 rounded">
                        {item.contentPreview}
                      </p>
                    )}

                    {item.kind === 'balanco' && (
                      <div className="pt-1 flex items-center justify-end">
                        <Link
                          to={`/admin/balancos/${item.id}`}
                          className="text-xs text-metanoia-primary hover:underline font-medium inline-flex items-center gap-1"
                        >
                          Ver detalhes do balanço <ExternalLink className="h-3 w-3" />
                        </Link>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </TabsContent>

        {/* ÁREA E: PRÓXIMOS MOVIMENTOS E PLANEJAMENTOS */}
        <TabsContent value="proximos" className="space-y-6 focus:outline-none">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-serif font-bold text-slate-900">Próximos Movimentos</h2>
              <p className="text-xs text-muted-foreground">
                Compromissos vigentes e planejamentos educativos preparados para esta obra.
              </p>
            </div>

            <Button
              size="sm"
              className="gap-2 bg-metanoia-primary hover:bg-metanoia-primary/90 text-white"
              onClick={() => setInteractionDialogOpen(true)}
            >
              <Sparkles className="h-4 w-4" />
              Preparar Interação
            </Button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Planejamentos (interaction_plans) */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-sm text-slate-800 flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-metanoia-primary" />
                  Planejamentos de Interação ({plans.length})
                </h3>
              </div>

              {plans.length === 0 ? (
                <Card className="p-6 text-center border-dashed">
                  <p className="text-xs text-muted-foreground">
                    Nenhum planejamento registrado para {company.name}.
                  </p>
                  <Button
                    variant="outline"
                    size="sm"
                    className="mt-3 text-xs gap-1"
                    onClick={() => setInteractionDialogOpen(true)}
                  >
                    <Plus className="h-3.5 w-3.5" /> Preparar Primeiro Planejamento
                  </Button>
                </Card>
              ) : (
                <div className="space-y-2">
                  {plans.map((plan) => (
                    <div
                      key={plan.id}
                      className="bg-white rounded-lg border border-slate-200/80 p-3.5 shadow-2xs space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-2">
                            <h4 className="font-semibold text-sm text-slate-900">{plan.title}</h4>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-6 px-2 text-[11px] text-amber-900 bg-amber-50 hover:bg-amber-100 gap-1"
                              onClick={() => navigate(`/caderno/${plan.id}`)}
                            >
                              <BookOpen className="h-3 w-3" /> Abrir no Caderno
                            </Button>
                          </div>
                          {plan.planned_date && (
                            <p className="text-[11px] text-muted-foreground flex items-center gap-1">
                              <Calendar className="h-3 w-3" />
                              Data prevista: {formatDateBR(plan.planned_date)}
                            </p>
                          )}
                        </div>
                        <Badge
                          variant="secondary"
                          className="capitalize text-[10px] bg-metanoia-primary/10 text-metanoia-primary font-medium"
                        >
                          {plan.status.replace(/_/g, ' ')}
                        </Badge>
                      </div>

                      {plan.educational_intention && (
                        <div className="text-xs text-slate-700 bg-slate-50 p-2 rounded">
                          <strong>Intenção:</strong> {plan.educational_intention}
                        </div>
                      )}

                      {plan.free_notes && (
                        <p className="text-xs text-slate-600 line-clamp-2">
                          <strong>Obs:</strong> {plan.free_notes}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Compromissos em Aberto */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-sm text-slate-800 flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  Compromissos em Aberto ({openCommitments.length})
                </h3>
              </div>

              {openCommitments.length === 0 ? (
                <Card className="p-6 text-center border-dashed">
                  <p className="text-xs text-muted-foreground">
                    Nenhum compromisso pendente para líderes desta obra.
                  </p>
                </Card>
              ) : (
                <div className="space-y-2">
                  {openCommitments.map((c) => (
                    <div
                      key={c.id}
                      className="bg-white rounded-lg border border-slate-200/80 p-3 shadow-2xs space-y-1.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-xs font-medium text-slate-800 leading-snug">
                          {c.description}
                        </p>
                        <Badge variant="outline" className="text-[10px] capitalize shrink-0">
                          {c.status.replace(/_/g, ' ')}
                        </Badge>
                      </div>

                      <div className="flex items-center justify-between text-[11px] text-muted-foreground pt-1 border-t border-slate-100">
                        <span>{c.participantName || 'Participante'}</span>
                        {c.deadline && <span>Prazo: {formatDateBR(c.deadline)}</span>}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </TabsContent>
      </Tabs>

      {/* DIÁLOGOS MODAIS */}
      <PrepareInteractionDialog
        open={interactionDialogOpen}
        onOpenChange={setInteractionDialogOpen}
        companyId={company.id}
        companyName={company.name}
        people={people}
        currentEducatorId={user?.id}
        onSuccess={loadData}
      />

      <CreateArtifactDialog
        open={createArtifactDialogOpen}
        onOpenChange={setCreateArtifactDialogOpen}
        companyId={company.id}
        companyName={company.name}
        currentEducatorId={user?.id}
        existingArtifact={editingArtifact}
        onSuccess={loadData}
      />

      <ArtifactHistoryDialog
        open={Boolean(historyArtifact)}
        onOpenChange={(open) => !open && setHistoryArtifact(null)}
        artifact={historyArtifact}
      />

      {/* Modal: Registrar / Validar Desafio Oficial da Obra (Frente A) */}
      <ManageCompanyChallengeDialog
        open={isChallengeOpen}
        onOpenChange={setIsChallengeOpen}
        companyId={company.id}
        companyName={company.name}
        currentEducatorId={user?.id}
        currentEducatorName={user?.name || user?.email}
        existingArtifact={
          artifacts.find((a) => a.type === 'desafio_empresa' && a.is_current) || null
        }
        balancos={balancos}
        onSuccess={loadData}
      />
    </div>
  )
}
