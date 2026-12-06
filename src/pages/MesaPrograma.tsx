import React, { useState, useEffect, useCallback } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'

import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useAuth } from '@/hooks/use-auth'
import { useToast } from '@/hooks/use-toast'
import { getMesaProgramData, type MesaProgramData } from '@/services/mesa-programa'
import { formatCompositeCohortName, formatCompositeSessionName } from '@/lib/educational-naming'
import { CreateCohortDialog } from '@/components/mesa/CreateCohortDialog'
import { CreateSessionDialog } from '@/components/mesa/CreateSessionDialog'
import { PrepareSessionInteractionDialog } from '@/components/mesa/PrepareSessionInteractionDialog'
import { ManageAttendanceDialog } from '@/components/mesa/ManageAttendanceDialog'
import {
  ArrowLeft,
  Building2,
  Calendar,
  Compass,
  Layers,
  Sparkles,
  Users,
  Plus,
  Loader2,
  CheckCircle2,
  RotateCcw,
  BookOpen,
  MapPin,
  Clock,
  UserCheck,
  FileText,
  ChevronRight,
} from 'lucide-react'
import type { SessionRecord } from '@/services/educator-workplace'

export function MesaPrograma() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { user } = useAuth()
  const { toast } = useToast()

  const [data, setData] = useState<MesaProgramData | null>(null)
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState<
    'turmas' | 'encontros' | 'participantes' | 'empresas' | 'planejamentos'
  >('turmas')

  // Modais de Ação
  const [cohortModalOpen, setCohortModalOpen] = useState(false)
  const [sessionModalOpen, setSessionModalOpen] = useState(false)
  const [selectedCohortForSession, setSelectedCohortForSession] = useState<string | undefined>(
    undefined,
  )
  const [prepareModalOpen, setPrepareModalOpen] = useState(false)
  const [selectedSessionForPlan, setSelectedSessionForPlan] = useState<SessionRecord | null>(null)
  const [attendanceModalOpen, setAttendanceModalOpen] = useState(false)
  const [selectedSessionForAttendance, setSelectedSessionForAttendance] =
    useState<SessionRecord | null>(null)

  const loadProgram = useCallback(async () => {
    if (!id) return
    setLoading(true)
    try {
      const result = await getMesaProgramData(id)
      setData(result)
    } catch (err: any) {
      console.error('Erro ao carregar Mesa do Programa:', err)
      toast({
        title: 'Programa não encontrado',
        description: err?.message || 'Não foi possível carregar os dados do programa.',
        variant: 'destructive',
      })
    } finally {
      setLoading(false)
    }
  }, [id, toast])

  useEffect(() => {
    loadProgram()
  }, [loadProgram])

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-16 flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
        <p className="text-sm text-muted-foreground font-serif">
          Carregando Mesa de Trabalho do Programa...
        </p>
      </div>
    )
  }

  if (!data) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-12 text-center space-y-4">
        <p className="text-lg text-foreground font-medium">Programa não encontrado</p>
        <Button variant="outline" onClick={() => navigate('/acompanhamento?tab=programas')}>
          <ArrowLeft className="w-4 h-4 mr-2" />
          Voltar ao Hub de Acompanhamento
        </Button>
      </div>
    )
  }

  const { program, cohorts, sessions, participants, companies, educators, plans } = data

  return (
    <div className="max-w-6xl mx-auto px-4 py-6 space-y-6">
      {/* Navegação de Topo e Migalhas Contextuais */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/60 pb-3">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <button
            onClick={() => navigate('/acompanhamento?tab=programas')}
            className="hover:text-foreground transition-colors flex items-center gap-1"
          >
            <Compass className="w-3.5 h-3.5 text-primary" />
            <span>Acompanhamento</span>
          </button>
          <span>/</span>
          <span className="text-foreground font-medium">Mesa do Programa</span>
          <span>•</span>
          <span className="font-semibold text-primary">{program.name}</span>
        </div>

        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              setSelectedCohortForSession(undefined)
              setSessionModalOpen(true)
            }}
            className="text-xs h-8"
          >
            <Plus className="w-3.5 h-3.5 mr-1" />
            Novo Encontro
          </Button>
          <Button
            size="sm"
            onClick={() => setCohortModalOpen(true)}
            className="bg-primary hover:bg-primary/90 text-primary-foreground text-xs shadow-xs h-8"
          >
            <Plus className="w-3.5 h-3.5 mr-1" />
            Nova Turma / Ciclo
          </Button>
        </div>
      </div>

      {/* ÁREA 1: IDENTIDADE E CONTEXTO COLETIVO DO PROGRAMA */}
      <section className="bg-gradient-to-br from-card via-card to-muted/20 border border-border rounded-xl p-5 shadow-xs space-y-4">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-lg bg-primary/10 text-primary border border-primary/20 flex items-center justify-center font-serif text-lg font-bold">
                <Layers className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-2xl font-serif font-bold text-foreground tracking-tight">
                  {program.name}
                </h1>
                <p className="text-xs text-muted-foreground">
                  Perspectiva Coletiva Metanoia • Turmas, Encontros, Presenças e Reposições
                </p>
              </div>
            </div>

            {program.description && (
              <p className="text-xs text-muted-foreground max-w-2xl mt-1">{program.description}</p>
            )}

            {/* Educadores Vinculados */}
            {educators.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 text-xs pt-1">
                <span className="text-muted-foreground">Educadores vinculados:</span>
                {educators.map((ed) => (
                  <Badge key={ed.id} variant="secondary" className="text-xs">
                    {ed.name}
                  </Badge>
                ))}
              </div>
            )}
          </div>

          {/* Ação rápida de planejamento do programa */}
          <div className="flex flex-col gap-2 shrink-0">
            <Button
              size="sm"
              onClick={() => {
                setSelectedSessionForPlan(null)
                setPrepareModalOpen(true)
              }}
              className="text-xs bg-muted/80 hover:bg-muted text-foreground border border-border"
            >
              <Sparkles className="w-3.5 h-3.5 mr-1 text-primary" />
              Preparar Encontro Geral
            </Button>
          </div>
        </div>

        {/* Cards Indicadores Coletivos */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-border/60">
          <div className="p-3 rounded-lg bg-background/80 border border-border/60">
            <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
              Turmas Ativas
            </p>
            <p className="text-xl font-bold text-foreground mt-0.5">
              {program.activeCohortsCount}{' '}
              <span className="text-xs font-normal text-muted-foreground">
                de {program.totalCohorts}
              </span>
            </p>
          </div>
          <div className="p-3 rounded-lg bg-background/80 border border-border/60">
            <p className="text-[11px] uppercase tracking-wider text-muted-foreground">Encontros</p>
            <p className="text-xl font-bold text-foreground mt-0.5">{program.totalSessions}</p>
          </div>
          <div className="p-3 rounded-lg bg-background/80 border border-border/60">
            <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
              Participantes
            </p>
            <p className="text-xl font-bold text-foreground mt-0.5">{program.totalParticipants}</p>
          </div>
          <div className="p-3 rounded-lg bg-background/80 border border-border/60">
            <p className="text-[11px] uppercase tracking-wider text-muted-foreground">Obras</p>
            <p className="text-xl font-bold text-foreground mt-0.5">{program.totalCompanies}</p>
          </div>
        </div>
      </section>

      {/* ÁREA 2: TURMAS, ENCONTROS E PARTICIPANTES (Abas Coletivas) */}
      <section className="bg-card border border-border rounded-xl p-5 shadow-xs space-y-4">
        <Tabs value={activeTab} onValueChange={(v: any) => setActiveTab(v)}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/60 pb-3">
            <TabsList className="bg-muted/60 p-1">
              <TabsTrigger value="turmas" className="text-xs">
                Turmas & Ciclos ({cohorts.length})
              </TabsTrigger>
              <TabsTrigger value="encontros" className="text-xs">
                Encontros ({sessions.length})
              </TabsTrigger>
              <TabsTrigger value="participantes" className="text-xs">
                Líderes Inscritos ({participants.length})
              </TabsTrigger>
              <TabsTrigger value="empresas" className="text-xs">
                Obras ({companies.length})
              </TabsTrigger>
              <TabsTrigger value="planejamentos" className="text-xs">
                Planejamentos ({plans.length})
              </TabsTrigger>
            </TabsList>
          </div>

          {/* ABA 1: TURMAS & CICLOS (Programa → Turma → Encontro) */}
          <TabsContent value="turmas" className="pt-4 space-y-4">
            {cohorts.length === 0 ? (
              <div className="py-12 text-center space-y-3 border border-dashed rounded-lg">
                <Layers className="w-8 h-8 text-muted-foreground mx-auto" />
                <p className="text-sm font-medium text-foreground">
                  Nenhuma turma cadastrada neste programa ainda.
                </p>
                <p className="text-xs text-muted-foreground max-w-sm mx-auto">
                  Crie a primeira turma ou ciclo para organizar encontros, presenças e reposições.
                </p>
                <Button size="sm" onClick={() => setCohortModalOpen(true)} className="text-xs mt-1">
                  <Plus className="w-3.5 h-3.5 mr-1" />
                  Criar Primeira Turma
                </Button>
              </div>
            ) : (
              <div className="space-y-4">
                {cohorts.map((cohort) => (
                  <div
                    key={cohort.id}
                    className="p-4 rounded-xl border border-border/80 bg-background hover:border-primary/40 transition-colors space-y-3"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-sm font-bold text-foreground">
                            {formatCompositeCohortName(data.program.name, cohort.name)}
                          </h3>
                          {cohort.name !==
                            formatCompositeCohortName(data.program.name, cohort.name) && (
                            <span className="text-[11px] text-muted-foreground font-normal">
                              ({cohort.name})
                            </span>
                          )}
                          <Badge
                            variant={cohort.status === 'ativa' ? 'default' : 'outline'}
                            className="text-[10px] capitalize"
                          >
                            {cohort.status}
                          </Badge>
                        </div>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          {cohort.start_date && (
                            <span>Início: {cohort.start_date.substring(0, 10)} </span>
                          )}
                          {cohort.end_date && (
                            <span>• Término: {cohort.end_date.substring(0, 10)}</span>
                          )}
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          className="text-xs h-7"
                          onClick={() => {
                            setSelectedCohortForSession(cohort.id)
                            setSessionModalOpen(true)
                          }}
                        >
                          <Plus className="w-3 h-3 mr-1" />
                          Agendar Encontro
                        </Button>
                      </div>
                    </div>

                    {cohort.notes && (
                      <p className="text-xs text-muted-foreground bg-muted/40 p-2 rounded">
                        {cohort.notes}
                      </p>
                    )}

                    {/* Encontros desta Turma */}
                    <div className="pt-2 border-t border-border/50 space-y-2">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        Encontros da Turma ({cohort.sessions.length})
                      </p>

                      {cohort.sessions.length === 0 ? (
                        <p className="text-xs text-muted-foreground italic">
                          Nenhum encontro agendado nesta turma ainda.
                        </p>
                      ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                          {cohort.sessions.map((sess, sIdx) => {
                            const compositeSessName = formatCompositeSessionName({
                              programName: data.program.name,
                              cohortName: cohort.name,
                              sessionIndex: sIdx,
                              sessionTitle: sess.title,
                            })
                            return (
                              <div
                                key={sess.id}
                                className="p-2.5 rounded-lg border border-border/60 bg-card hover:bg-muted/30 transition-colors flex items-center justify-between gap-2 text-xs"
                              >
                                <div className="min-w-0">
                                  <p className="font-medium text-foreground truncate">
                                    <span className="font-semibold text-primary mr-1.5">
                                      {compositeSessName}
                                    </span>
                                    {sess.title && sess.title !== compositeSessName && (
                                      <span className="text-muted-foreground font-normal">
                                        • {sess.title}
                                      </span>
                                    )}
                                  </p>
                                  <div className="flex items-center gap-2 text-[10px] text-muted-foreground mt-0.5">
                                    <span>
                                      {sess.date ? sess.date.substring(0, 10) : 'Data a definir'}
                                    </span>
                                    <span>•</span>
                                    <span className="capitalize">{sess.modality}</span>
                                    <span>•</span>
                                    <span className="capitalize">{sess.status}</span>
                                  </div>
                                </div>

                                <div className="flex items-center gap-1 shrink-0">
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    className="h-7 px-2 text-[11px]"
                                    onClick={() => {
                                      setSelectedSessionForAttendance(sess)
                                      setAttendanceModalOpen(true)
                                    }}
                                  >
                                    <UserCheck className="w-3 h-3 mr-1 text-emerald-600" />
                                    Presenças
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    className="h-7 px-2 text-[11px]"
                                    onClick={() => {
                                      setSelectedSessionForPlan(sess)
                                      setPrepareModalOpen(true)
                                    }}
                                  >
                                    <Sparkles className="w-3 h-3 mr-1 text-primary" />
                                    Planejar
                                  </Button>
                                </div>
                              </div>
                            )
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </TabsContent>

          {/* ABA 2: ENCONTROS (Lista Geral de Encontros e Presenças) */}
          <TabsContent value="encontros" className="pt-4 space-y-3">
            {sessions.length === 0 ? (
              <div className="py-12 text-center space-y-3 border border-dashed rounded-lg">
                <Calendar className="w-8 h-8 text-muted-foreground mx-auto" />
                <p className="text-sm font-medium text-foreground">
                  Nenhum encontro cadastrado neste programa.
                </p>
                <Button
                  size="sm"
                  onClick={() => {
                    setSelectedCohortForSession(undefined)
                    setSessionModalOpen(true)
                  }}
                  className="text-xs"
                >
                  <Plus className="w-3.5 h-3.5 mr-1" />
                  Novo Encontro
                </Button>
              </div>
            ) : (
              <div className="space-y-3">
                {sessions.map((sess) => {
                  const cohortOfSession = cohorts.find((c) => c.id === sess.cohort_id)
                  const sessionIdxInCohort = cohortOfSession
                    ? cohortOfSession.sessions.findIndex((s) => s.id === sess.id)
                    : -1
                  const compSessName = formatCompositeSessionName({
                    programName: data.program.name,
                    cohortName: cohortOfSession?.name,
                    sessionIndex: sessionIdxInCohort >= 0 ? sessionIdxInCohort : undefined,
                    sessionTitle: sess.title,
                  })
                  return (
                    <div
                      key={sess.id}
                      className="p-3.5 rounded-lg border border-border/80 bg-background hover:border-primary/40 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-foreground text-sm">
                            <span className="text-primary font-bold mr-1.5">{compSessName}</span>
                            {sess.title && sess.title !== compSessName && (
                              <span className="text-muted-foreground font-normal">
                                • {sess.title}
                              </span>
                            )}
                          </span>
                          {cohortOfSession && (
                            <Badge variant="secondary" className="text-[10px]">
                              {formatCompositeCohortName(data.program.name, cohortOfSession.name)}
                            </Badge>
                          )}
                          <Badge variant="outline" className="text-[10px] capitalize">
                            {sess.modality}
                          </Badge>
                          <Badge
                            variant={sess.status === 'realizado' ? 'default' : 'secondary'}
                            className="text-[10px] capitalize"
                          >
                            {sess.status}
                          </Badge>
                        </div>

                        {sess.theme && <p className="text-muted-foreground">Tema: {sess.theme}</p>}

                        <div className="flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground">
                          {sess.date && (
                            <span className="flex items-center gap-1">
                              <Calendar className="w-3 h-3" />
                              {sess.date.substring(0, 10)}
                            </span>
                          )}
                          {sess.location && (
                            <span className="flex items-center gap-1">
                              <MapPin className="w-3 h-3" />
                              {sess.location}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <Button
                          size="sm"
                          variant="outline"
                          className="text-xs h-8"
                          onClick={() => {
                            setSelectedSessionForAttendance(sess)
                            setAttendanceModalOpen(true)
                          }}
                        >
                          <UserCheck className="w-3.5 h-3.5 mr-1 text-emerald-600" />
                          Presença & Reposição
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="text-xs h-8"
                          onClick={() => {
                            setSelectedSessionForPlan(sess)
                            setPrepareModalOpen(true)
                          }}
                        >
                          <Sparkles className="w-3.5 h-3.5 mr-1 text-primary" />
                          Planejar Encontro
                        </Button>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </TabsContent>

          {/* ABA 3: PARTICIPANTES / LÍDERES INSCRITOS */}
          <TabsContent value="participantes" className="pt-4 space-y-3">
            {participants.length === 0 ? (
              <div className="py-10 text-center text-sm text-muted-foreground border border-dashed rounded-lg">
                Nenhum líder inscrito neste programa.
              </div>
            ) : (
              <div className="divide-y divide-border/60 border rounded-lg overflow-hidden bg-background">
                {participants.map((p) => (
                  <div
                    key={p.participantId}
                    onClick={() => navigate(`/universo-de-pessoas/${p.participantId}`)}
                    className="p-3.5 flex items-center justify-between gap-3 hover:bg-muted/30 transition-colors text-xs cursor-pointer group"
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        navigate(`/universo-de-pessoas/${p.participantId}`)
                      }
                    }}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <div
                          className="font-semibold text-foreground group-hover:text-primary transition-colors text-sm flex items-center gap-1"
                          title="Abrir Mesa da Pessoa"
                        >
                          <span>{p.name}</span>
                          <ChevronRight className="h-4 w-4 text-muted-foreground group-hover:text-primary group-hover:translate-x-0.5 transition-all" />
                        </div>
                        {p.status && (
                          <Badge variant="outline" className="text-[10px] capitalize">
                            {p.status}
                          </Badge>
                        )}
                        {p.reposicaoCount > 0 && (
                          <Badge className="bg-amber-600 text-white text-[10px] py-0 px-1.5 hover:bg-amber-700">
                            {p.reposicaoCount} reposição(ões)
                          </Badge>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 text-muted-foreground mt-0.5 text-[11px]">
                        <span>{p.role || 'Líder'}</span>
                        {p.companyName && (
                          <>
                            <span>•</span>
                            {p.companyId ? (
                              <Link
                                to={`/mesa/empresa/${p.companyId}`}
                                className="hover:underline text-primary"
                                onClick={(e) => e.stopPropagation()}
                              >
                                {p.companyName}
                              </Link>
                            ) : (
                              <span>{p.companyName}</span>
                            )}
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-[11px] text-muted-foreground">
                        {p.attendanceCount} presença(s)
                      </span>
                      <Link
                        to={`/participants/${p.participantId}`}
                        onClick={(e) => e.stopPropagation()}
                        className="text-[11px] text-muted-foreground hover:text-foreground hover:underline px-1"
                        title="Editar cadastro do participante"
                      >
                        Editar cadastro
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </TabsContent>

          {/* ABA 4: EMPRESAS REPRESENTADAS */}
          <TabsContent value="empresas" className="pt-4 space-y-3">
            {companies.length === 0 ? (
              <div className="py-10 text-center text-sm text-muted-foreground border border-dashed rounded-lg">
                Nenhuma obra representada neste programa.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {companies.map((comp, idx) => (
                  <div
                    key={comp.id || idx}
                    className="p-3.5 rounded-lg border border-border/80 bg-background hover:border-primary/40 transition-colors space-y-2 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Building2 className="w-4 h-4 text-primary" />
                        {comp.id ? (
                          <Link
                            to={`/mesa/empresa/${comp.id}`}
                            className="font-bold text-foreground text-sm hover:underline hover:text-primary transition-colors"
                            title="Abrir Mesa da Obra"
                          >
                            {comp.name}
                          </Link>
                        ) : (
                          <span className="font-bold text-foreground text-sm">{comp.name}</span>
                        )}
                      </div>
                      <Badge variant="secondary" className="text-[10px]">
                        {comp.participantsCount} participante(s)
                      </Badge>
                    </div>

                    <div className="flex flex-wrap gap-1 pt-1">
                      {comp.participants.map((pt) => (
                        <Link
                          key={pt.id}
                          to={`/universo-de-pessoas/${pt.id}`}
                          className="px-2 py-0.5 rounded bg-muted/60 hover:bg-muted text-[11px] text-foreground hover:text-primary transition-colors"
                        >
                          {pt.name}
                        </Link>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </TabsContent>

          {/* ABA 5: PLANEJAMENTOS DE INTERAÇÕES COLETIVAS */}
          <TabsContent value="planejamentos" className="pt-4 space-y-3">
            {plans.length === 0 ? (
              <div className="py-10 text-center text-sm text-muted-foreground border border-dashed rounded-lg">
                Nenhum planejamento registrado para este programa.
              </div>
            ) : (
              <div className="space-y-2 text-xs">
                {plans.map((pl) => (
                  <div
                    key={pl.id}
                    className="p-3.5 rounded-lg border border-border/80 bg-background space-y-1.5"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-foreground text-sm">{pl.title}</span>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-6 px-2 text-[11px] text-amber-900 bg-amber-50 hover:bg-amber-100 gap-1"
                          onClick={() => navigate(`/caderno/${pl.id}`)}
                        >
                          <BookOpen className="w-3 h-3" /> Abrir no Caderno
                        </Button>
                      </div>
                      <span className="text-[11px] text-muted-foreground">
                        {pl.planned_date ? pl.planned_date.substring(0, 10) : ''}
                      </span>
                    </div>
                    <p className="text-muted-foreground">{pl.educational_intention}</p>
                    {pl.planned_questions_experiences && (
                      <p className="text-foreground/80 bg-muted/40 p-2 rounded">
                        {pl.planned_questions_experiences}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </section>

      {/* MODAIS DE AÇÃO */}
      <CreateCohortDialog
        open={cohortModalOpen}
        onOpenChange={setCohortModalOpen}
        programId={program.id}
        programName={program.name}
        companies={companies}
        onSuccess={loadProgram}
      />

      <CreateSessionDialog
        open={sessionModalOpen}
        onOpenChange={setSessionModalOpen}
        programId={program.id}
        programName={program.name}
        cohorts={cohorts}
        defaultCohortId={selectedCohortForSession}
        onSuccess={loadProgram}
      />

      <PrepareSessionInteractionDialog
        open={prepareModalOpen}
        onOpenChange={setPrepareModalOpen}
        programId={program.id}
        programName={program.name}
        session={selectedSessionForPlan}
        currentEducatorId={user?.id}
        onSuccess={loadProgram}
      />

      {selectedSessionForAttendance && (
        <ManageAttendanceDialog
          open={attendanceModalOpen}
          onOpenChange={setAttendanceModalOpen}
          session={selectedSessionForAttendance}
          programName={program.name}
          cohorts={cohorts}
          participants={participants}
          onSuccess={loadProgram}
        />
      )}
    </div>
  )
}
export default MesaPrograma
