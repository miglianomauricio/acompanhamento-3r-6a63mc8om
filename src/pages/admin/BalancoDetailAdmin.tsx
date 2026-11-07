import { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import pb from '@/lib/pocketbase/client'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { VoiceInputButton } from '@/components/VoiceInputButton'
import { Skeleton } from '@/components/ui/skeleton'
import { Separator } from '@/components/ui/separator'
import { Badge } from '@/components/ui/badge'
import { toast } from '@/hooks/use-toast'
import {
  ArrowLeft,
  Sparkles,
  Loader2,
  CheckCircle2,
  Play,
  Square,
  Copy,
  FileText,
  PenLine,
  Lock,
  Send,
} from 'lucide-react'
type BalancoProposal = {
  transformation_pretendida: string
  dimensions: {
    name: string
    leader_question: string
    collaborator_question: string
    leader_questions?: { text: string; kind?: string }[]
    collaborator_questions?: { text: string; kind?: string }[]
  }[]
}

type BalancoDetail = {
  id: string
  company_name: string
  challenge_text: string
  transformation_pretendida?: string
  ciclo?: string
  periodo?: string
  status: string
  instrument_version: number
  link_token: string
  proposal?: BalancoProposal | null
  notes?: string
  devolutiva_draft?:
    | string
    | { text?: string; blocks?: { type: string; text?: string; url?: string; caption?: string }[] }
    | null
  consolidation?: {
    points?: { id: string; text: string; category: string; refs?: string[] }[]
    charts?: unknown
  } | null
  counts?: { total: number; concluidas: number }
  participations?: {
    id: string
    role: string
    display_name: string
    participant_name?: string
    status: string
    instrument_version?: number
    answers: { id: string; question_label: string; answer_text: string }[]
  }[]
}

const STATUS_LABEL: Record<string, string> = {
  rascunho: 'Rascunho',
  coleta_em_andamento: 'Coleta em andamento',
  coleta_encerrada: 'Coleta encerrada',
  consolidacao_disponivel: 'Consolidação disponível',
  curadoria_em_andamento: 'Curadoria em andamento',
  devolutiva_publicada: 'Devolutiva publicada',
}

export default function BalancoDetailAdmin() {
  const { id = '' } = useParams()
  const [detail, setDetail] = useState<BalancoDetail | null>(null)
  const [proposal, setProposal] = useState<BalancoProposal | null>(null)
  const [loading, setLoading] = useState(true)
  const [working, setWorking] = useState<string | null>(null)
  const [tab, setTab] = useState<'instrumento' | 'consolidacao' | 'curadoria'>('instrumento')
  const [notes, setNotes] = useState('')
  const [devolutivaText, setDevolutivaText] = useState('')
  const [devolutivaBlocks, setDevolutivaBlocks] = useState<
    { type: string; text?: string; url?: string; caption?: string; id?: string; key?: string }[]
  >([])
  const [imageDialog, setImageDialog] = useState(false)
  const [imageUrl, setImageUrl] = useState('')
  const [imageCaption, setImageCaption] = useState('')

  // Chat com IA da Curadoria
  const [chatMessages, setChatMessages] = useState<
    { role: 'user' | 'assistant'; content: string }[]
  >([])
  const [chatInput, setChatInput] = useState('')
  const [chatLoading, setChatLoading] = useState(false)

  const load = async () => {
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const res: any = await pb.send(`/backend/v1/balanco/detail?id=${encodeURIComponent(id)}`, {})
      setDetail(res)
      setProposal(res.proposal || null)
      setNotes(res.notes || '')
      if (res.devolutiva_draft) {
        try {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const d =
            typeof res.devolutiva_draft === 'string'
              ? JSON.parse(res.devolutiva_draft as any)
              : res.devolutiva_draft
          setDevolutivaText(d.text || '')
          setDevolutivaBlocks(d.blocks || [])
        } catch {
          setDevolutivaText(String(res.devolutiva_draft || ''))
        }
      }
    } catch {
      toast({ title: 'Erro ao carregar balanço', variant: 'destructive' })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  const call = async (action: string, body: Record<string, unknown>) => {
    setWorking(action)
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const res: any = await pb.send(`/backend/v1/balanco/${action}`, {
        method: 'POST',
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        body: JSON.stringify({ balance_id: id, ...body }) as any,
      })
      await load()
      return res
    } catch (e) {
      toast({ title: 'Operação falhou', description: String(e), variant: 'destructive' })
      return null
    } finally {
      setWorking(null)
    }
  }

  if (loading) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    )
  }

  if (!detail) {
    return (
      <Card>
        <CardContent className="py-10 text-center text-sm text-muted-foreground">
          Balanço não encontrado.
        </CardContent>
      </Card>
    )
  }

  const st = detail.status
  const dims = proposal?.dimensions || []

  const updateDim = (
    di: number,
    patch: Partial<{ name: string; leader_question: string; collaborator_question: string }>,
  ) => {
    if (!proposal) return
    const next = {
      ...proposal,
      dimensions: proposal.dimensions.map((d, i) => (i === di ? { ...d, ...patch } : d)),
    }
    setProposal(next)
  }
  const updateQ = (
    di: number,
    role: 'leader' | 'collaborator',
    qi: number,
    patch: { text?: string; kind?: string },
  ) => {
    if (!proposal) return
    const next = {
      ...proposal,
      dimensions: proposal.dimensions.map((d, i) => {
        if (i !== di) return d
        const key = role === 'leader' ? 'leader_questions' : 'collaborator_questions'
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const arr: any[] = [...(d[key] || [])]
        arr[qi] = { ...arr[qi], ...patch }
        return { ...d, [key]: arr }
      }),
    }
    setProposal(next)
  }
  const addQ = (di: number, role: 'leader' | 'collaborator') => {
    if (!proposal) return
    const next = {
      ...proposal,
      dimensions: proposal.dimensions.map((d, i) => {
        if (i !== di) return d
        const key = role === 'leader' ? 'leader_questions' : 'collaborator_questions'
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        return { ...d, [key]: [...(d[key] || []), { text: '', kind: 'aberta' }] }
      }),
    }
    setProposal(next)
  }
  const removeQ = (di: number, role: 'leader' | 'collaborator', qi: number) => {
    if (!proposal) return
    const next = {
      ...proposal,
      dimensions: proposal.dimensions.map((d, i) => {
        if (i !== di) return d
        const key = role === 'leader' ? 'leader_questions' : 'collaborator_questions'
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        return { ...d, [key]: (d[key] || []).filter((_: unknown, j: number) => j !== qi) }
      }),
    }
    setProposal(next)
  }
  const removeDim = (di: number) => {
    if (!proposal) return
    setProposal({ ...proposal, dimensions: proposal.dimensions.filter((_, i) => i !== di) })
  }
  const addDim = () => {
    if (!proposal) return
    setProposal({
      ...proposal,
      dimensions: [
        ...proposal.dimensions,
        {
          name: 'Nova dimensão',
          leader_question: '',
          collaborator_question: '',
          leader_questions: [{ text: '', kind: 'aberta' }],
          collaborator_questions: [{ text: '', kind: 'aberta' }],
        },
      ],
    })
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <Link to="/admin/balancos">
          <Button variant="ghost" size="sm">
            <ArrowLeft className="h-4 w-4" /> Balanços
          </Button>
        </Link>
        <div className="flex-1">
          <h1 className="text-xl font-semibold">{detail.company_name}</h1>
          <p className="text-sm text-muted-foreground">
            Ciclo {detail.ciclo || '—'} · {detail.periodo || 'sem período'} · versão do instrumento
            v{detail.instrument_version}
          </p>
        </div>
        <Badge variant="outline">{STATUS_LABEL[st] || st}</Badge>
        <div className="flex flex-wrap gap-2">
          {st === 'rascunho' && (
            <>
              {!proposal && (
                <Button
                  size="sm"
                  onClick={() => call('propose', {})}
                  disabled={working === 'propose'}
                >
                  {working === 'propose' ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Sparkles className="h-4 w-4" />
                  )}
                  Propor com IA
                </Button>
              )}
              {proposal && (
                <>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => call('save-instrument', { proposal })}
                    disabled={working === 'save-instrument'}
                  >
                    Salvar ajustes
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => call('activate', { proposal })}
                    disabled={working === 'activate'}
                  >
                    <Play className="h-4 w-4" /> Aprovar e ativar coleta
                  </Button>
                </>
              )}
            </>
          )}
          {st === 'coleta_em_andamento' && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => call('close-collection', {})}
              disabled={working === 'close-collection'}
            >
              <Square className="h-4 w-4" /> Encerrar coleta
            </Button>
          )}
          {st === 'coleta_encerrada' && (
            <Button
              size="sm"
              onClick={() => call('consolidate', {})}
              disabled={working === 'consolidate'}
            >
              {working === 'consolidate' ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              Gerar consolidação com IA
            </Button>
          )}
          {st === 'consolidacao_disponivel' && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => call('start-curation', {})}
              disabled={working === 'start-curation'}
            >
              <PenLine className="h-4 w-4" /> Iniciar curadoria
            </Button>
          )}
          {st === 'curadoria_em_andamento' && (
            <Button
              size="sm"
              onClick={() =>
                call('publish', { devolutiva: { text: devolutivaText, blocks: devolutivaBlocks } })
              }
              disabled={working === 'publish'}
            >
              <Send className="h-4 w-4" /> Publicar devolutiva
            </Button>
          )}
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-medium text-muted-foreground">Desafio</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="font-medium leading-relaxed">"{detail.challenge_text}"</p>
          {detail.transformation_pretendida ? (
            <p className="mt-2 text-sm text-muted-foreground">{detail.transformation_pretendida}</p>
          ) : null}
        </CardContent>
      </Card>

      <div className="flex gap-1 rounded-lg bg-muted p-1 w-fit">
        {(['instrumento', 'consolidacao', 'curadoria'] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={
              'rounded-md px-3 py-1.5 text-sm font-medium ' +
              (tab === t ? 'bg-background shadow-sm' : 'text-muted-foreground')
            }
          >
            {t === 'instrumento'
              ? 'Instrumento'
              : t === 'consolidacao'
                ? 'Consolidação'
                : 'Curadoria'}
          </button>
        ))}
      </div>

      {tab === 'instrumento' && (
        <div className="space-y-3">
          {!proposal ? (
            <Card>
              <CardContent className="py-10 text-center text-sm text-muted-foreground">
                {st === 'rascunho'
                  ? 'Ainda não há proposta. Use "Propor com IA" para que a IA estruture dimensões e perguntas a partir do desafio.'
                  : 'Instrumento não disponível.'}
              </CardContent>
            </Card>
          ) : (
            <>
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-base">
                    Transformação pretendida (proposta da IA)
                  </CardTitle>
                  <CardDescription>
                    Edite à vontade — preserva as expressões do desafio original.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <Textarea
                    rows={3}
                    value={proposal.transformation_pretendida}
                    onChange={(e) =>
                      setProposal({ ...proposal, transformation_pretendida: e.target.value })
                    }
                  />
                </CardContent>
              </Card>
              {dims.map((dim, di) => (
                <Card key={di}>
                  <CardHeader className="pb-2">
                    <div className="flex items-center justify-between">
                      <Input
                        value={dim.name}
                        onChange={(e) => updateDim(di, { name: e.target.value })}
                        className="font-medium"
                        placeholder="Nome da dimensão"
                      />
                      <Button variant="ghost" size="sm" onClick={() => removeDim(di)}>
                        Excluir
                      </Button>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="grid gap-3 md:grid-cols-2">
                      {(['leader', 'collaborator'] as const).map((role) => {
                        const label = role === 'leader' ? 'Líder' : 'Colaborador'
                        const mainKey =
                          role === 'leader' ? 'leader_question' : 'collaborator_question'
                        const listKey =
                          role === 'leader' ? 'leader_questions' : 'collaborator_questions'
                        // eslint-disable-next-line @typescript-eslint/no-explicit-any
                        const list: any[] = dim[listKey] || []
                        return (
                          <div key={role} className="rounded-md border p-3 space-y-2">
                            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                              {label}
                            </p>
                            <Textarea
                              rows={2}
                              value={dim[mainKey]}
                              onChange={(e) =>
                                updateDim(di, { [mainKey]: e.target.value } as never)
                              }
                              placeholder="Pergunta central (comparável entre os papéis)"
                            />
                            {list.map((q, qi) => (
                              <div key={qi} className="flex items-start gap-1">
                                <Input
                                  value={q.text}
                                  onChange={(e) => updateQ(di, role, qi, { text: e.target.value })}
                                  placeholder="Aprofundamento"
                                  className="text-sm"
                                />
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => removeQ(di, role, qi)}
                                >
                                  ×
                                </Button>
                              </div>
                            ))}
                            <Button variant="ghost" size="sm" onClick={() => addQ(di, role)}>
                              + aprofundamento
                            </Button>
                          </div>
                        )
                      })}
                    </div>
                  </CardContent>
                </Card>
              ))}
              <Button variant="outline" size="sm" onClick={addDim}>
                + dimensão
              </Button>
            </>
          )}
        </div>
      )}

      {tab === 'consolidacao' && (
        <div className="space-y-3">
          {!detail.consolidation ? (
            <Card>
              <CardContent className="py-10 text-center text-sm text-muted-foreground">
                Consolidação ainda não gerada. Encerre a coleta e gere com IA.
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" /> Consolidação da IA
                </CardTitle>
                <CardDescription>
                  Cada ponto referencia as respostas que o fundamentam — clique para ver as
                  respostas originais.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {(
                  [
                    'percepcao_relatada',
                    'evidencia_apresentada',
                    'interpretacao_sugerida',
                    'informacao_desconhecida',
                  ] as const
                ).map((cat) => {
                  // eslint-disable-next-line @typescript-eslint/no-explicit-any
                  const list: any[] =
                    detail.consolidation?.points?.filter((p: any) => p.category === cat) || []
                  if (list.length === 0) return null
                  const labels: Record<string, string> = {
                    percepcao_relatada: 'Percepção relatada',
                    evidencia_apresentada: 'Evidência apresentada',
                    interpretacao_sugerida: 'Interpretação sugerida',
                    informacao_desconhecida: 'Informação desconhecida',
                  }
                  return (
                    <div key={cat} className="rounded-md border p-3 space-y-2">
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        {labels[cat]}
                      </p>
                      {list.map((p: { id: string; text: string; refs?: string[] }, i: number) => (
                        <PointWithRefs
                          key={i}
                          point={p}
                          balanceId={id}
                          onAproveitar={(txt) => {
                            setDevolutivaBlocks((b) => [...b, { type: 'texto', text: txt }])
                            setTab('curadoria')
                            toast({ title: 'Trecho adicionado à devolutiva' })
                          }}
                        />
                      ))}
                    </div>
                  )
                })}
                {/* gráficos simples da consolidação (para inserir na devolutiva) */}
                {detail.consolidation?.charts ? (
                  <div className="rounded-md border p-3 text-sm text-muted-foreground">
                    Gráficos disponíveis: distribuição por dimensão.
                  </div>
                ) : null}
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {tab === 'curadoria' && (
        <div className="grid gap-4 lg:grid-cols-2">
          {/* Coluna da esquerda: Anotações privadas e Diálogo investigativo com IA */}
          <div className="space-y-4">
            {/* Anotações privadas — isoladas, nunca publicadas */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base flex items-center justify-between">
                  <span className="flex items-center gap-2">
                    <Lock className="h-4 w-4" /> Anotações privadas
                  </span>
                  <div className="flex items-center gap-2">
                    <VoiceInputButton
                      currentValue={notes}
                      onValueChange={setNotes}
                      onTranscript={(transcript) => {
                        const base = notes.trim()
                        setNotes(base ? `${base} ${transcript}` : transcript)
                      }}
                      title="Ditar anotações privadas (pt-BR)"
                    />
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => call('save-notes', { notes })}
                      disabled={working === 'save-notes'}
                    >
                      Salvar anotações
                    </Button>
                  </div>
                </CardTitle>
                <CardDescription>Somente para você. Nunca aparecem na devolutiva.</CardDescription>
              </CardHeader>
              <CardContent>
                <Textarea
                  rows={6}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  onBlur={() => call('save-notes', { notes })}
                  placeholder="Suas anotações privadas de curadoria..."
                />
              </CardContent>
            </Card>

            {/* Chat de Curadoria com IA */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-primary" /> Diálogo com a IA
                </CardTitle>
                <CardDescription>
                  Investigue as respostas, aprofunde contradições e explore hipóteses educativas.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="max-h-60 overflow-y-auto space-y-2 rounded-md border p-2 text-xs bg-muted/20">
                  {chatMessages.length === 0 ? (
                    <p className="text-muted-foreground italic text-center py-4">
                      Pergunte sobre as respostas dos participantes, divergências ou lacunas.
                    </p>
                  ) : (
                    chatMessages.map((m, idx) => (
                      <div
                        key={idx}
                        className={
                          m.role === 'user'
                            ? 'ml-auto w-fit max-w-[85%] rounded-lg bg-primary px-3 py-2 text-primary-foreground'
                            : 'mr-auto w-fit max-w-[85%] rounded-lg bg-muted px-3 py-2 text-foreground'
                        }
                      >
                        <p className="font-semibold text-[10px] mb-0.5 uppercase tracking-wider opacity-75">
                          {m.role === 'user' ? 'Você (Educador)' : 'IA da Curadoria'}
                        </p>
                        <p className="whitespace-pre-line text-xs">{m.content}</p>
                      </div>
                    ))
                  )}
                  {chatLoading && (
                    <div className="flex items-center gap-2 text-xs text-muted-foreground py-1">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>Analisando respostas e fundamentando...</span>
                    </div>
                  )}
                </div>
                <div className="flex gap-2">
                  <Input
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    onKeyDown={async (e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault()
                        if (!chatInput.trim() || chatLoading) return
                        const userMsg = { role: 'user' as const, content: chatInput.trim() }
                        const next = [...chatMessages, userMsg]
                        setChatMessages(next)
                        setChatInput('')
                        setChatLoading(true)
                        try {
                          // eslint-disable-next-line @typescript-eslint/no-explicit-any
                          const res: any = await pb.send('/backend/v1/balanco/chat', {
                            method: 'POST',
                            // eslint-disable-next-line @typescript-eslint/no-explicit-any
                            body: JSON.stringify({ balance_id: id, messages: next }) as any,
                          })
                          if (res?.speech) {
                            setChatMessages([...next, { role: 'assistant', content: res.speech }])
                          }
                        } catch {
                          toast({ title: 'Erro no chat com a IA', variant: 'destructive' })
                        } finally {
                          setChatLoading(false)
                        }
                      }
                    }}
                    placeholder="Faça uma pergunta sobre os resultados..."
                    disabled={chatLoading}
                    className="text-xs"
                  />
                  <Button
                    size="sm"
                    disabled={!chatInput.trim() || chatLoading}
                    onClick={async () => {
                      if (!chatInput.trim() || chatLoading) return
                      const userMsg = { role: 'user' as const, content: chatInput.trim() }
                      const next = [...chatMessages, userMsg]
                      setChatMessages(next)
                      setChatInput('')
                      setChatLoading(true)
                      try {
                        // eslint-disable-next-line @typescript-eslint/no-explicit-any
                        const res: any = await pb.send('/backend/v1/balanco/chat', {
                          method: 'POST',
                          // eslint-disable-next-line @typescript-eslint/no-explicit-any
                          body: JSON.stringify({ balance_id: id, messages: next }) as any,
                        })
                        if (res?.speech) {
                          setChatMessages([...next, { role: 'assistant', content: res.speech }])
                        }
                      } catch {
                        toast({ title: 'Erro no chat com a IA', variant: 'destructive' })
                      } finally {
                        setChatLoading(false)
                      }
                    }}
                  >
                    <Send className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Coluna da direita: Editor da devolutiva */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base flex items-center gap-2">
                <FileText className="h-4 w-4" /> Devolutiva
              </CardTitle>
              <CardDescription>
                Títulos, seções, negrito, imagens e gráficos. Rascunho salvo a qualquer momento.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex flex-wrap gap-1">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    call('save-devolutiva', {
                      devolutiva: { text: devolutivaText, blocks: devolutivaBlocks },
                    })
                  }
                  disabled={working === 'save-devolutiva'}
                >
                  Salvar rascunho
                </Button>
                <Button variant="outline" size="sm" onClick={() => setImageDialog(true)}>
                  + imagem
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setDevolutivaBlocks((b) => [...b, { type: 'titulo', text: 'Novo título' }])
                  }
                >
                  + título
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setDevolutivaBlocks((b) => [...b, { type: 'negrito', text: '' }])}
                >
                  + negrito
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setDevolutivaBlocks((b) => [
                      ...b,
                      { type: 'grafico', text: 'Distribuição por dimensão' },
                    ])
                  }
                >
                  + gráfico da consolidação
                </Button>
                <VoiceInputButton
                  currentValue={devolutivaText}
                  onValueChange={setDevolutivaText}
                  onTranscript={(transcript) => {
                    const base = devolutivaText.trim()
                    setDevolutivaText(base ? `${base} ${transcript}` : transcript)
                  }}
                  showLabel
                  title="Ditar texto da devolutiva (pt-BR)"
                />
              </div>
              <Textarea
                rows={4}
                value={devolutivaText}
                onChange={(e) => setDevolutivaText(e.target.value)}
                placeholder="Texto principal da devolutiva (reescreva com suas palavras)..."
              />
              {devolutivaBlocks.map((b, i) => (
                <div key={i} className="flex items-start gap-1">
                  <Badge variant="secondary" className="mt-1 shrink-0">
                    {b.type}
                  </Badge>
                  {b.type === 'imagem' ? (
                    <div className="flex-1">
                      <img
                        src={b.url}
                        alt={b.caption || ''}
                        className="max-h-40 rounded-md object-contain"
                      />
                      <Input
                        value={b.caption || ''}
                        onChange={(e) =>
                          setDevolutivaBlocks((bs) =>
                            bs.map((x, j) => (j === i ? { ...x, caption: e.target.value } : x)),
                          )
                        }
                        placeholder="Legenda"
                        className="mt-1 text-xs"
                      />
                    </div>
                  ) : (
                    <Textarea
                      rows={2}
                      value={b.text || ''}
                      onChange={(e) =>
                        setDevolutivaBlocks((bs) =>
                          bs.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)),
                        )
                      }
                    />
                  )}
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setDevolutivaBlocks((bs) => bs.filter((_, j) => j !== i))}
                  >
                    ×
                  </Button>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      )}

      <Separator />

      {/* Participações — rastreabilidade */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Participações</CardTitle>
          <CardDescription>
            {detail.counts?.total ?? 0} no total · {detail.counts?.concluidas ?? 0} concluídas
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            {detail.participations.map((p) => (
              <div key={p.id} className="rounded-md border p-3">
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <Badge variant={p.role === 'lider' ? 'default' : 'secondary'}>{p.role}</Badge>
                  <span className="font-medium">{p.display_name || 'Anônimo'}</span>
                  <Badge variant="outline" className="text-xs">
                    {p.status}
                  </Badge>
                  {p.participant_name ? (
                    <span className="text-xs text-muted-foreground">({p.participant_name})</span>
                  ) : null}
                  {p.instrument_version ? (
                    <span className="text-xs text-muted-foreground">v{p.instrument_version}</span>
                  ) : null}
                </div>
                {p.answers.length > 0 ? (
                  <details className="mt-2">
                    <summary className="cursor-pointer text-xs text-muted-foreground">
                      Ver respostas ({p.answers.length})
                    </summary>
                    <div className="mt-2 space-y-2">
                      {p.answers.map((a) => (
                        <div key={a.id} className="rounded bg-muted/40 p-2 text-xs">
                          <p className="font-medium">{a.question_label}</p>
                          <p className="mt-1 whitespace-pre-line">
                            {a.answer_text || <em>(sem resposta)</em>}
                          </p>
                        </div>
                      ))}
                    </div>
                  </details>
                ) : null}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Link de colaboradores */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center gap-2">
            <Copy className="h-4 w-4" /> Link para colaboradores
          </CardTitle>
        </CardHeader>
        <CardContent>
          <code className="block break-all rounded bg-muted/40 px-2 py-1 text-xs">
            {`${window.location.origin}/balanco/${detail.link_token}`}
          </code>
        </CardContent>
      </Card>

      <Dialog open={imageDialog} onOpenChange={setImageDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Imagem na devolutiva</DialogTitle>
          </DialogHeader>
          <Input
            value={imageUrl}
            onChange={(e) => setImageUrl(e.target.value)}
            placeholder="URL da imagem"
          />
          <Input
            value={imageCaption}
            onChange={(e) => setImageCaption(e.target.value)}
            placeholder="Legenda (opcional)"
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setImageDialog(false)}>
              Cancelar
            </Button>
            <Button
              onClick={() => {
                setDevolutivaBlocks((b) => [
                  ...b,
                  { type: 'imagem', url: imageUrl, caption: imageCaption },
                ])
                setImageUrl('')
                setImageCaption('')
                setImageDialog(false)
              }}
            >
              Inserir
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function PointWithRefs({
  point,
  balanceId,
  onAproveitar,
}: {
  point: { id: string; text: string; refs?: string[] }
  balanceId: string
  onAproveitar?: (text: string) => void
}) {
  const [open, setOpen] = useState(false)
  const [answers, setAnswers] = useState<
    { id: string; answer_text: string; question_label: string; display_name: string }[] | null
  >(null)
  return (
    <div className="rounded bg-muted/30 p-2">
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm flex-1">{point.text}</p>
        {onAproveitar && (
          <Button
            variant="ghost"
            size="sm"
            className="h-6 px-2 text-xs text-primary shrink-0"
            onClick={() => onAproveitar(point.text)}
            title="Inserir este trecho no editor da devolutiva"
          >
            Aproveitar trecho
          </Button>
        )}
      </div>
      {point.refs && point.refs.length > 0 ? (
        <>
          <button
            className="mt-1 text-xs text-primary underline-offset-4 hover:underline"
            onClick={async () => {
              if (open) {
                setOpen(false)
                return
              }
              try {
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                const res: any = await pb.send(
                  `/backend/v1/balanco/refs?balance_id=${encodeURIComponent(balanceId)}&ids=${encodeURIComponent(point.refs.join(','))}`,
                  {},
                )
                setAnswers(res?.answers || [])
                setOpen(true)
              } catch {
                toast({ title: 'Erro ao carregar respostas', variant: 'destructive' })
              }
            }}
          >
            {open ? 'Ocultar' : `Ver ${point.refs.length} resposta(s) que fundamentam este ponto`}
          </button>
          {open && answers ? (
            <div className="mt-2 space-y-1">
              {answers.map((a) => (
                <div key={a.id} className="rounded bg-background p-2 text-xs">
                  <p className="font-medium">
                    {a.question_label} · {a.display_name || 'Anônimo'}
                  </p>
                  <p className="mt-1 whitespace-pre-line">{a.answer_text}</p>
                </div>
              ))}
            </div>
          ) : null}
        </>
      ) : null}
    </div>
  )
}
