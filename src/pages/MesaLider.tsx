import React, { useState, useEffect, useCallback } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { Layout } from '@/components/Layout'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useAuth } from '@/hooks/use-auth'
import { useToast } from '@/hooks/use-toast'
import { getMesaLeaderData, type MesaLeaderData } from '@/services/mesa-lider'
import { PrepareLeaderInteractionDialog } from '@/components/mesa/PrepareLeaderInteractionDialog'
import {
  ArrowLeft,
  Building2,
  Calendar,
  Compass,
  FileText,
  Lightbulb,
  MessageSquare,
  Sparkles,
  Target,
  User,
  Plus,
  ExternalLink,
  Loader2,
  CheckCircle2,
  Award,
  Layers,
  Clock,
  ShieldCheck,
} from 'lucide-react'

export function MesaLider() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { user } = useAuth()
  const { toast } = useToast()

  const [data, setData] = useState<MesaLeaderData | null>(null)
  const [loading, setLoading] = useState(true)
  const [prepareOpen, setPrepareOpen] = useState(false)
  const [activeTab, setActiveTab] = useState<
    'trajetoria' | 'conversas' | 'descobertas' | 'compromissos' | 'raiox'
  >('trajetoria')

  const loadLeader = useCallback(async () => {
    if (!id) return
    setLoading(true)
    try {
      const result = await getMesaLeaderData(id)
      setData(result)
    } catch (err: any) {
      console.error('Erro ao carregar Mesa do Líder:', err)
      toast({
        title: 'Líder não encontrado',
        description: err?.message || 'Não foi possível carregar os dados do participante.',
        variant: 'destructive',
      })
    } finally {
      setLoading(false)
    }
  }, [id, toast])

  useEffect(() => {
    loadLeader()
  }, [loadLeader])

  if (loading) {
    return (
      <Layout>
        <div className="max-w-6xl mx-auto px-4 py-16 flex flex-col items-center justify-center gap-3">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
          <p className="text-sm text-muted-foreground font-serif">
            Carregando Mesa de Trabalho do Líder...
          </p>
        </div>
      </Layout>
    )
  }

  if (!data) {
    return (
      <Layout>
        <div className="max-w-4xl mx-auto px-4 py-12 text-center space-y-4">
          <p className="text-lg text-foreground font-medium">Líder não encontrado</p>
          <Button variant="outline" onClick={() => navigate('/acompanhamento?tab=lideres')}>
            <ArrowLeft className="w-4 h-4 mr-2" />
            Voltar ao Hub de Acompanhamento
          </Button>
        </div>
      </Layout>
    )
  }

  const {
    leader,
    raiox,
    timeline,
    conversations,
    discoveries,
    commitments,
    openCommitments,
    plans,
    balancoParticipations,
  } = data

  return (
    <Layout>
      <div className="max-w-6xl mx-auto px-4 py-6 space-y-6">
        {/* Navegação de Topo e Migalhas Contextuais */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/60 pb-3">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <button
              onClick={() => navigate('/acompanhamento?tab=lideres')}
              className="hover:text-foreground transition-colors flex items-center gap-1"
            >
              <Compass className="w-3.5 h-3.5 text-primary" />
              <span>Acompanhamento</span>
            </button>
            <span>/</span>
            <span className="text-foreground font-medium">Mesa do Líder</span>
            {leader.companies.length > 0 && leader.companies[0].id && (
              <>
                <span>•</span>
                <Link
                  to={`/mesa/empresa/${leader.companies[0].id}`}
                  className="hover:underline flex items-center gap-1 text-primary"
                >
                  <Building2 className="w-3 h-3" />
                  <span>{leader.companies[0].name}</span>
                </Link>
              </>
            )}
          </div>

          <div className="flex items-center gap-2">
            <Link
              to={`/participants/${leader.id}`}
              className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1 border rounded px-2.5 py-1 hover:bg-muted/50 transition-colors"
            >
              <span>Ficha cadastral completa</span>
              <ExternalLink className="w-3 h-3" />
            </Link>
            <Button
              size="sm"
              onClick={() => setPrepareOpen(true)}
              className="bg-primary hover:bg-primary/90 text-primary-foreground text-xs shadow-xs"
            >
              <Plus className="w-3.5 h-3.5 mr-1" />
              Preparar Interação
            </Button>
          </div>
        </div>

        {/* ÁREA 1: IDENTIDADE E CONTEXTO DO LÍDER */}
        <section className="bg-gradient-to-br from-card via-card to-muted/20 border border-border rounded-xl p-5 shadow-xs">
          <div className="flex flex-col md:flex-row md:items-start justify-between gap-5">
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center gap-2.5">
                <div className="w-11 h-11 rounded-full bg-primary/10 text-primary border border-primary/20 flex items-center justify-center font-serif text-lg font-bold">
                  {leader.name.charAt(0).toUpperCase()}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h1 className="text-2xl font-serif font-bold text-foreground tracking-tight">
                      {leader.name}
                    </h1>
                    {leader.status && (
                      <Badge variant="outline" className="text-xs capitalize">
                        {leader.status}
                      </Badge>
                    )}
                  </div>
                  <p className="text-sm text-muted-foreground flex items-center gap-2 mt-0.5">
                    <span>{leader.role || 'Líder Metanoia'}</span>
                    {leader.email && <span>• {leader.email}</span>}
                    {leader.phone && <span>• {leader.phone}</span>}
                  </p>
                </div>
              </div>

              {/* Vínculos Institucionais: Empresa e Educador */}
              <div className="flex flex-wrap items-center gap-3 text-xs pt-1">
                {leader.companies.map((c, idx) => (
                  <div
                    key={idx}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-muted/60 border border-border"
                  >
                    <Building2 className="w-3.5 h-3.5 text-muted-foreground" />
                    <span className="text-muted-foreground">Empresa:</span>
                    {c.id ? (
                      <Link
                        to={`/mesa/empresa/${c.id}`}
                        className="font-medium text-primary hover:underline"
                      >
                        {c.name}
                      </Link>
                    ) : (
                      <span className="font-medium text-foreground">{c.name}</span>
                    )}
                  </div>
                ))}

                {leader.responsibleEducator && (
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-muted/60 border border-border">
                    <User className="w-3.5 h-3.5 text-muted-foreground" />
                    <span className="text-muted-foreground">Educador:</span>
                    <span className="font-medium text-foreground">
                      {leader.responsibleEducator.name}
                    </span>
                  </div>
                )}

                {leader.etapa3R && (
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-primary/10 border border-primary/20 text-primary">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span className="font-medium">Etapa 3R: {leader.etapa3R}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Programas Vinculados ao Líder (Com conexão à Mesa do Programa) */}
            <div className="md:min-w-[260px] p-3 rounded-lg bg-background/80 border border-border/80 space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-primary" />
                Programas Vinculados
              </p>
              {leader.programs.length === 0 ? (
                <p className="text-xs text-muted-foreground">Nenhum programa vinculado.</p>
              ) : (
                <div className="space-y-1.5">
                  {leader.programs.map((prog) => (
                    <Link
                      key={prog.id}
                      to={`/mesa/programa/${prog.id}`}
                      className="group flex items-center justify-between p-2 rounded-md hover:bg-muted/60 border border-transparent hover:border-border transition-all text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-foreground group-hover:text-primary transition-colors truncate">
                          {prog.name}
                        </p>
                        <p className="text-[10px] text-muted-foreground capitalize">
                          Status: {prog.status}
                        </p>
                      </div>
                      <Compass className="w-3.5 h-3.5 text-muted-foreground group-hover:text-primary shrink-0 ml-2" />
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* ÁREA 2: SÍNTESE E ESTADO ATUAL (Raio-X, Desafio Vital, Próximos Movimentos) */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Card 1: Raio-X e Ponto A */}
          <Card className="border-border/80 shadow-xs">
            <CardHeader className="pb-2">
              <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <Target className="w-3.5 h-3.5 text-amber-600" />
                  Raio-X & Ponto A
                </span>
                {raiox.hasSession && (
                  <Badge variant="outline" className="text-[10px]">
                    {raiox.status === 'completed' ? 'Validado' : 'Em curso'}
                  </Badge>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-xs">
              {raiox.pointA ? (
                <>
                  <div>
                    <span className="text-muted-foreground">Desafio Vital:</span>
                    <p className="font-medium text-foreground line-clamp-2 mt-0.5">
                      {raiox.pointA.currentChallenge || 'Não informado'}
                    </p>
                  </div>
                  {raiox.pointA.vitalPriorities && raiox.pointA.vitalPriorities.length > 0 && (
                    <div>
                      <span className="text-muted-foreground">Prioridades:</span>
                      <p className="text-foreground line-clamp-1 mt-0.5">
                        {raiox.pointA.vitalPriorities.join(', ')}
                      </p>
                    </div>
                  )}
                  {raiox.pointB?.aspirations && (
                    <div className="pt-1 border-t border-border/50">
                      <span className="text-muted-foreground">Ponto B / Aspirações:</span>
                      <p className="text-foreground line-clamp-2 mt-0.5">
                        {raiox.pointB.aspirations}
                      </p>
                    </div>
                  )}
                </>
              ) : (
                <div className="py-2 text-muted-foreground">
                  <p>Raio-X não preenchido ou síntese ainda não gerada.</p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Card 2: Compromissos em Aberto */}
          <Card className="border-border/80 shadow-xs">
            <CardHeader className="pb-2">
              <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-blue-600" />
                  Próximos Movimentos
                </span>
                <Badge variant="secondary" className="text-[10px]">
                  {openCommitments.length} em aberto
                </Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-xs">
              {openCommitments.length === 0 ? (
                <p className="text-muted-foreground py-2">
                  Nenhum compromisso pendente no momento.
                </p>
              ) : (
                openCommitments.slice(0, 3).map((c) => (
                  <div key={c.id} className="p-2 rounded bg-muted/40 border border-border/60">
                    <p className="font-medium text-foreground line-clamp-2">{c.description}</p>
                    <div className="flex items-center justify-between mt-1 text-[10px] text-muted-foreground">
                      <span>Prazo: {c.deadline ? c.deadline.substring(0, 10) : 'A definir'}</span>
                      <span className="capitalize">{c.status.replace(/_/g, ' ')}</span>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          {/* Card 3: Interações & Balanços */}
          <Card className="border-border/80 shadow-xs">
            <CardHeader className="pb-2">
              <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <Award className="w-3.5 h-3.5 text-emerald-600" />
                  Balanço & Interações
                </span>
                <Badge variant="outline" className="text-[10px]">
                  {plans.length} planos
                </Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-xs">
              <div>
                <span className="text-muted-foreground">Balanço do Desafio:</span>
                {balancoParticipations.length > 0 ? (
                  <p className="font-medium text-emerald-700 mt-0.5">
                    Participante em {balancoParticipations.length} ciclo(s) de balanço
                  </p>
                ) : (
                  <p className="text-muted-foreground mt-0.5">Sem balanços registrados</p>
                )}
              </div>
              <div className="pt-1 border-t border-border/50">
                <span className="text-muted-foreground">Último Planejamento:</span>
                {plans.length > 0 ? (
                  <div className="mt-1">
                    <p className="font-medium text-foreground line-clamp-1">{plans[0].title}</p>
                    <p className="text-[10px] text-muted-foreground">
                      {plans[0].planned_date ? plans[0].planned_date.substring(0, 10) : ''} •{' '}
                      {plans[0].educational_intention}
                    </p>
                  </div>
                ) : (
                  <p className="text-muted-foreground mt-0.5">Nenhum planejamento registrado</p>
                )}
              </div>
            </CardContent>
          </Card>
        </section>

        {/* ÁREA 3: TRAJETÓRIA EDUCATIVA DO LÍDER (Abas de Acompanhamento) */}
        <section className="bg-card border border-border rounded-xl p-5 shadow-xs space-y-4">
          <Tabs value={activeTab} onValueChange={(v: any) => setActiveTab(v)}>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/60 pb-3">
              <TabsList className="bg-muted/60 p-1">
                <TabsTrigger value="trajetoria" className="text-xs">
                  Linha do Tempo Integrada ({timeline.length})
                </TabsTrigger>
                <TabsTrigger value="conversas" className="text-xs">
                  Conversas ({conversations.length})
                </TabsTrigger>
                <TabsTrigger value="descobertas" className="text-xs">
                  Descobertas ({discoveries.length})
                </TabsTrigger>
                <TabsTrigger value="compromissos" className="text-xs">
                  Compromissos ({commitments.length})
                </TabsTrigger>
                <TabsTrigger value="raiox" className="text-xs">
                  Raio-X & Síntese
                </TabsTrigger>
              </TabsList>

              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setPrepareOpen(true)}
                  className="text-xs h-8"
                >
                  <Plus className="w-3.5 h-3.5 mr-1 text-primary" />
                  Planejar Conversa
                </Button>
              </div>
            </div>

            {/* ABA 1: LINHA DO TEMPO INTEGRADA */}
            <TabsContent value="trajetoria" className="pt-4 space-y-3">
              {timeline.length === 0 ? (
                <div className="py-10 text-center text-sm text-muted-foreground border border-dashed rounded-lg">
                  Nenhum registro educativo encontrado para este líder ainda.
                </div>
              ) : (
                <div className="relative pl-6 space-y-4 before:absolute before:left-2 before:top-2 before:bottom-2 before:w-0.5 before:bg-border">
                  {timeline.map((item) => {
                    const iconMap = {
                      conversa: <MessageSquare className="w-3.5 h-3.5 text-blue-600" />,
                      descoberta: <Lightbulb className="w-3.5 h-3.5 text-amber-600" />,
                      balanco: <Award className="w-3.5 h-3.5 text-emerald-600" />,
                      pesquisa: <FileText className="w-3.5 h-3.5 text-purple-600" />,
                      compromisso: <Clock className="w-3.5 h-3.5 text-rose-600" />,
                      interacao: <Sparkles className="w-3.5 h-3.5 text-primary" />,
                      raiox: <Target className="w-3.5 h-3.5 text-amber-700" />,
                    }

                    return (
                      <div key={`${item.kind}-${item.id}`} className="relative group">
                        {/* Ponto indicador na linha vertical */}
                        <div className="absolute -left-[27px] top-1.5 w-4 h-4 rounded-full bg-card border-2 border-border flex items-center justify-center group-hover:border-primary transition-colors">
                          <span className="w-1.5 h-1.5 rounded-full bg-muted-foreground group-hover:bg-primary transition-colors" />
                        </div>

                        <div className="p-3.5 rounded-lg border border-border/70 bg-card hover:bg-muted/20 transition-colors space-y-1.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              {iconMap[item.kind]}
                              <span className="text-xs font-semibold text-foreground">
                                {item.title}
                              </span>
                              {item.programName && (
                                <Badge variant="secondary" className="text-[10px]">
                                  {item.programName}
                                </Badge>
                              )}
                            </div>
                            <span className="text-[11px] text-muted-foreground">
                              {item.date ? new Date(item.date).toLocaleDateString('pt-BR') : ''}
                            </span>
                          </div>

                          {item.subtitle && (
                            <p className="text-xs text-muted-foreground">{item.subtitle}</p>
                          )}

                          {item.contentPreview && (
                            <p className="text-xs text-foreground/80 line-clamp-3 bg-muted/40 p-2 rounded border border-border/50">
                              {item.contentPreview}
                            </p>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </TabsContent>

            {/* ABA 2: CONVERSAS */}
            <TabsContent value="conversas" className="pt-4 space-y-3">
              {conversations.length === 0 ? (
                <div className="py-10 text-center text-sm text-muted-foreground border border-dashed rounded-lg">
                  Nenhuma conversa individual registrada para este líder.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {conversations.map((c) => (
                    <div
                      key={c.id}
                      className="p-3.5 rounded-lg border border-border/80 bg-card hover:border-primary/50 transition-colors space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-xs font-semibold text-foreground">
                            {c.format || 'Conversa Individual'}
                          </p>
                          {c.theme && (
                            <p className="text-xs text-muted-foreground">Tema: {c.theme}</p>
                          )}
                        </div>
                        <Badge variant="outline" className="text-[10px]">
                          {c.date ? new Date(c.date).toLocaleDateString('pt-BR') : ''}
                        </Badge>
                      </div>

                      {c.synthesis && (
                        <p className="text-xs text-foreground/80 line-clamp-3 bg-muted/30 p-2 rounded">
                          {c.synthesis}
                        </p>
                      )}

                      <div className="flex items-center justify-between pt-1 text-[11px] text-muted-foreground">
                        <span>Status: {c.status || 'concluído'}</span>
                        <Link
                          to={`/conversations/${c.id}`}
                          className="text-primary hover:underline flex items-center gap-0.5"
                        >
                          Ver conversa <ExternalLink className="w-3 h-3" />
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </TabsContent>

            {/* ABA 3: DESCOBERTAS */}
            <TabsContent value="descobertas" className="pt-4 space-y-3">
              {discoveries.length === 0 ? (
                <div className="py-10 text-center text-sm text-muted-foreground border border-dashed rounded-lg">
                  Nenhuma descoberta cadastrada para este líder.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {discoveries.map((d) => (
                    <div
                      key={d.id}
                      className="p-3.5 rounded-lg border border-border/80 bg-card space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                          <Lightbulb className="w-3.5 h-3.5 text-amber-600" />
                          Descoberta Metanoia
                        </span>
                        <span className="text-[11px] text-muted-foreground">
                          {d.discovery_date
                            ? new Date(d.discovery_date).toLocaleDateString('pt-BR')
                            : ''}
                        </span>
                      </div>

                      {d.personal_challenge && (
                        <div className="text-xs">
                          <span className="font-medium text-foreground">Desafio Pessoal:</span>{' '}
                          <span className="text-muted-foreground">{d.personal_challenge}</span>
                        </div>
                      )}

                      {d.company_challenge && (
                        <div className="text-xs">
                          <span className="font-medium text-foreground">Desafio da Empresa:</span>{' '}
                          <span className="text-muted-foreground">{d.company_challenge}</span>
                        </div>
                      )}

                      {d.company_business && (
                        <div className="text-xs">
                          <span className="font-medium text-foreground">Negócio da Empresa:</span>{' '}
                          <span className="text-muted-foreground">{d.company_business}</span>
                        </div>
                      )}

                      {d.attachment && (
                        <p className="text-[11px] text-primary underline">Anexo disponível</p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </TabsContent>

            {/* ABA 4: COMPROMISSOS */}
            <TabsContent value="compromissos" className="pt-4 space-y-3">
              {commitments.length === 0 ? (
                <div className="py-10 text-center text-sm text-muted-foreground border border-dashed rounded-lg">
                  Nenhum compromisso registrado para este líder.
                </div>
              ) : (
                <div className="space-y-2">
                  {commitments.map((com) => (
                    <div
                      key={com.id}
                      className="p-3 rounded-lg border border-border/80 bg-card flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-medium text-foreground">
                            {com.description}
                          </span>
                          <Badge
                            variant={com.status === 'realizado' ? 'default' : 'outline'}
                            className="text-[10px] capitalize"
                          >
                            {com.status.replace(/_/g, ' ')}
                          </Badge>
                        </div>
                        {com.notes && <p className="text-xs text-muted-foreground">{com.notes}</p>}
                      </div>
                      <div className="text-[11px] text-muted-foreground shrink-0">
                        Prazo: {com.deadline ? com.deadline.substring(0, 10) : 'Sem data'}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </TabsContent>

            {/* ABA 5: RAIO-X & SÍNTESE */}
            <TabsContent value="raiox" className="pt-4 space-y-4">
              <div className="p-4 rounded-lg bg-card border border-border space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                    <Target className="w-4 h-4 text-amber-600" />
                    Diagnóstico de Ponto A & Expectativas de Ponto B
                  </h3>
                  <Badge variant="outline" className="text-xs">
                    {raiox.hasSession ? 'Anamnese Registrada' : 'Pendente'}
                  </Badge>
                </div>

                {raiox.pointA ? (
                  <div className="space-y-3 text-xs">
                    <div className="p-3 rounded bg-muted/40 border border-border/50">
                      <p className="font-semibold text-foreground mb-1">
                        Desafio Vital Identificado (Ponto A):
                      </p>
                      <p className="text-foreground/90">
                        {raiox.pointA.currentChallenge || 'Não informado'}
                      </p>
                    </div>

                    {raiox.pointA.synthesis && (
                      <div className="p-3 rounded bg-muted/40 border border-border/50">
                        <p className="font-semibold text-foreground mb-1">Síntese Diagnóstica:</p>
                        <p className="text-foreground/90 whitespace-pre-line">
                          {raiox.pointA.synthesis}
                        </p>
                      </div>
                    )}

                    {raiox.pointB && (
                      <div className="p-3 rounded bg-primary/5 border border-primary/20">
                        <p className="font-semibold text-primary mb-1">
                          Aspirações & Conquistas Esperadas (Ponto B):
                        </p>
                        <p className="text-foreground/90">
                          {raiox.pointB.aspirations || raiox.pointB.conquestsExpected}
                        </p>
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    O líder ainda não concluiu a anamnese do Raio-X.
                  </p>
                )}
              </div>
            </TabsContent>
          </Tabs>
        </section>

        {/* DIÁLOGO DE PREPARAÇÃO DE INTERAÇÃO COM O LÍDER */}
        <PrepareLeaderInteractionDialog
          open={prepareOpen}
          onOpenChange={setPrepareOpen}
          leader={leader}
          currentEducatorId={user?.id}
          onSuccess={loadLeader}
        />
      </div>
    </Layout>
  )
}
export default MesaLider
