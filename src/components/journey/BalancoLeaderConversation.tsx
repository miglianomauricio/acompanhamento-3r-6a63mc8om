import { useEffect, useRef, useState } from 'react'
import { useAuth } from '@/hooks/use-auth'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { Skeleton } from '@/components/ui/skeleton'
import { Loader2, Mic, MicOff, Send, SkipForward, CheckCircle2 } from 'lucide-react'
import {
  balancoInteract,
  balancoStart,
  balancoFinish,
  BalancoProgress,
  BalancoStatus,
} from '@/services/balanco'
import { useSpeechDictation } from '@/hooks/use-speech-dictation'

const SESSION_KEY = 'balanco_lider_session'

function getSessionToken(): string {
  let token = ''
  try {
    token = window.localStorage.getItem(SESSION_KEY) || ''
  } catch {
    token = ''
  }
  if (!token) {
    token =
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : 'blc-' + Date.now() + '-' + Math.random().toString(36).slice(2, 12)
    try {
      window.localStorage.setItem(SESSION_KEY, token)
    } catch {
      // sem localStorage: token só nesta página
    }
  }
  return token
}

interface Props {
  balanceId: string
  challengeText: string
  transformation: string
  company: string
}

export default function BalancoLeaderConversation({
  balanceId,
  challengeText,
  transformation,
  company,
}: Props) {
  const { user } = useAuth()
  const [participationId, setParticipationId] = useState<string | null>(null)
  const [speech, setSpeech] = useState('')
  const [progress, setProgress] = useState<BalancoProgress | null>(null)
  const [done, setDone] = useState(false)
  const [status, setStatus] = useState<BalancoStatus | string>('')
  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [text, setText] = useState('')
  const scrollRef = useRef<HTMLDivElement>(null)
  const sessionToken = useRef(getSessionToken()).current

  const dictation = useSpeechDictation((t) => setText((prev) => (prev ? prev + ' ' + t : t)))

  useEffect(() => {
    let alive = true
    ;(async () => {
      try {
        const start = await balancoStart({ balance_id: balanceId, session_token: sessionToken })
        if (!alive) return
        setParticipationId(start.id)
        const st = await balancoState({ balance_id: balanceId, session_token: sessionToken })
        if (!alive) return
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const mine = (st as any)?.balances?.find((b: any) => b.id === balanceId)
        const p = mine?.minha_participacao
        if (p) {
          setProgress(p.progress)
          setDone(p.status === 'concluida')
          if (p.progress && Array.isArray(p.progress.items)) {
            const doneCount = p.progress.items.filter((i) => i.status !== 'nao_iniciada').length
            if (doneCount > 0) {
              setSpeech('Sua participação está em andamento — continue de onde parou.')
            }
          }
        }
        if (mine) setStatus(mine.status)
      } catch (err) {
        if (alive) setError('Não foi possível carregar o balanço. Tente novamente.')
      } finally {
        if (alive) setLoading(false)
      }
    })()
    return () => {
      alive = false
    }
  }, [balanceId, sessionToken])

  const send = async (value: string, skip = false, origin: 'digitado' | 'ditado' = 'digitado') => {
    if (sending || done) return
    setSending(true)
    setError('')
    try {
      const res = await balancoInteract({
        balance_id: balanceId,
        session_token: sessionToken,
        question_id: participationId || undefined,
        text: value,
        skip,
        origin,
      })
      setSpeech(res.speech)
      setProgress(res.progress)
      setDone(res.done)
      setText('')
    } catch (err) {
      setError('Falha ao enviar. Tente novamente.')
    } finally {
      setSending(false)
    }
  }

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' })
  }, [speech])

  const items = progress?.items || []
  const answered = items.filter((i) => i.status !== 'nao_iniciada').length
  const total = Math.max(items.length, 1)

  if (loading) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-40 w-full" />
      </div>
    )
  }

  if (status && status !== 'coleta_em_andamento' && !done && !participationId) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Balanço do Desafio</CardTitle>
          <CardDescription>A coleta deste balanço não está aberta no momento.</CardDescription>
        </CardHeader>
      </Card>
    )
  }

  if (done) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CheckCircle2 className="h-5 w-5 text-emerald-600" /> Participação concluída
          </CardTitle>
          <CardDescription>
            Obrigado por compartilhar suas percepções. Elas serão tratadas com cuidado pela
            metanoia.
          </CardDescription>
        </CardHeader>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Balanço do Desafio</CardTitle>
        <CardDescription>{company}</CardDescription>
        <div className="mt-2 rounded-md border bg-muted/40 p-3 text-sm">
          <p className="mb-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Desafio
          </p>
          <p className="font-medium">"{challengeText}"</p>
          {transformation ? (
            <p className="mt-1 text-xs text-muted-foreground">{transformation}</p>
          ) : null}
        </div>
        <div className="mt-2 flex items-center gap-2">
          <Progress value={(answered / total) * 100} className="h-2" />
          <span className="text-xs text-muted-foreground">
            {answered}/{total}
          </span>
        </div>
      </CardHeader>
      <CardContent>
        <div
          ref={scrollRef}
          className="mb-4 max-h-72 overflow-y-auto rounded-md border bg-muted/20 p-3 text-sm whitespace-pre-line"
        >
          {speech || 'Carregando a primeira pergunta...'}
        </div>
        {error ? <p className="mb-2 text-sm text-destructive">{error}</p> : null}
        <div className="space-y-2">
          <Textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Escreva sua resposta... (pode ser breve; você também pode pular)"
            rows={3}
            disabled={sending}
          />
          <div className="flex flex-wrap items-center gap-2">
            <Button onClick={() => send(text)} disabled={sending || !text.trim()} size="sm">
              {sending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
              Enviar
            </Button>
            {dictation.supported ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => (dictation.listening ? dictation.stop() : dictation.start())}
                disabled={sending}
              >
                {dictation.listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                {dictation.listening ? 'Parar ditado' : 'Ditar'}
              </Button>
            ) : null}
            <Button variant="ghost" size="sm" onClick={() => send('', true)} disabled={sending}>
              <SkipForward className="h-4 w-4" /> Pular
            </Button>
            <Badge variant="outline" className="ml-auto text-xs text-muted-foreground">
              Suas respostas são confidenciais
            </Badge>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
