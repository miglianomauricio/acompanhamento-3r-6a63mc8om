import { useEffect, useMemo, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import { MetanoiaLogo } from '@/components/MetanoiaLogo'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { Loader2, Mic, MicOff, Send, SkipForward, ShieldCheck, RotateCcw } from 'lucide-react'
import {
  balancoStart,
  balancoState,
  balancoInteract,
  balancoFinish,
  BalancoProgress,
} from '@/services/balanco'
import { useSpeechDictation } from '@/hooks/use-speech-dictation'

const SESSION_KEY_PREFIX = 'balanco_colab_session_'

function getSessionToken(linkToken: string): string {
  const key = SESSION_KEY_PREFIX + linkToken
  let token = ''
  try {
    token = window.localStorage.getItem(key) || ''
  } catch {
    token = ''
  }
  if (!token) {
    token =
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : 'bc-' + Date.now() + '-' + Math.random().toString(36).slice(2, 12)
    try {
      window.localStorage.setItem(key, token)
    } catch {
      // sem localStorage: token só nesta página
    }
  }
  return token
}

type Stage = 'intro' | 'conversa' | 'fim'

export default function BalancoColaborador() {
  const { token = '' } = useParams()
  const sessionToken = useMemo(() => getSessionToken(token), [token])

  const [stage, setStage] = useState<Stage>('intro')
  const [loading, setLoading] = useState(true)
  const [closed, setClosed] = useState(false)
  const [error, setError] = useState('')
  const [companyName, setCompanyName] = useState('')
  const [challengeText, setChallengeText] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [celular, setCelular] = useState('')
  const [speech, setSpeech] = useState('')
  const [progress, setProgress] = useState<BalancoProgress | null>(null)
  const [done, setDone] = useState(false)
  const [sending, setSending] = useState(false)
  const [text, setText] = useState('')
  const scrollRef = useRef<HTMLDivElement>(null)

  const dictation = useSpeechDictation((t) => setText((prev) => (prev ? prev + ' ' + t : t)))

  const cleanToken = (token || '').trim()

  // Estado do link: empresa/desafio + participação existente (retomada sem duplicar)
  useEffect(() => {
    let alive = true
    ;(async () => {
      if (!cleanToken) {
        if (alive) {
          setError(
            'Link de convite inválido ou não informado. Solicite um novo link ao educador ou líder da sua obra.',
          )
          setLoading(false)
        }
        return
      }

      try {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const st: any = await balancoState({ token: cleanToken, session_token: sessionToken })
        if (!alive) return
        setCompanyName(st.company_name || '')
        setChallengeText(st.challenge_text || '')
        if (st.balance_status && st.balance_status !== 'coleta_em_andamento') {
          setClosed(true)
        }
        const p = st.participacao
        if (p && p.status !== 'concluida') {
          setProgress(p.progress)
          setSpeech('Bem-vindo(a) de volta! Vamos continuar de onde paramos.')
          setStage('conversa')
        } else if (p && p.status === 'concluida') {
          setDone(true)
          setStage('fim')
        }
      } catch {
        if (alive) {
          setError(
            'Link de convite inválido ou não encontrado. Solicite um novo link ao educador ou líder da sua obra.',
          )
        }
      } finally {
        if (alive) setLoading(false)
      }
    })()
    return () => {
      alive = false
    }
  }, [cleanToken, sessionToken])

  const begin = async () => {
    setError('')
    if (!cleanToken) {
      setError(
        'Link de convite inválido ou não informado. Solicite um novo link ao educador ou líder da sua obra.',
      )
      return
    }
    if (!displayName.trim()) {
      setError('Por favor, informe seu nome completo para continuar.')
      return
    }
    try {
      const start = await balancoStart({
        token: cleanToken,
        session_token: sessionToken,
        display_name: displayName.trim(),
        celular: celular.trim(),
      })
      if (start.closed) {
        setClosed(true)
        return
      }
      if (!progress) {
        const first = await balancoInteract({ token, session_token: sessionToken, text: '' })
        setSpeech(first.speech)
        setProgress(first.progress)
      }
      setStage('conversa')
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Não foi possível iniciar agora. Tente novamente.'
      setError(msg || 'Não foi possível iniciar agora. Tente novamente.')
    }
  }

  const send = async (value: string, skip = false, origin: 'digitado' | 'ditado' = 'digitado') => {
    if (sending) return
    setSending(true)
    setError('')
    try {
      const res = await balancoInteract({
        token: cleanToken,
        session_token: sessionToken,
        text: value,
        skip,
        origin,
      })
      setSpeech(res.speech)
      setProgress(res.progress)
      setDone(res.done)
      setText('')
      if (res.done) {
        await balancoFinish({ token: cleanToken, session_token: sessionToken }).catch(() => {})
        setStage('fim')
      }
    } catch {
      setError('Falha ao enviar. Tente novamente.')
    } finally {
      setSending(false)
    }
  }

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' })
  }, [speech, stage])

  const items = progress?.items || []
  const answered = items.filter((i) => i.status !== 'nao_iniciada').length
  const total = Math.max(items.length, 1)

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="border-b px-4 py-3">
        <MetanoiaLogo />
      </header>
      <main className="mx-auto w-full max-w-lg flex-1 px-4 py-6">
        {loading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : error && stage === 'intro' && !companyName ? (
          <Card>
            <CardContent className="py-10 text-center space-y-3">
              <p className="text-base font-semibold text-foreground">Atenção</p>
              <p className="text-sm text-muted-foreground max-w-sm mx-auto leading-relaxed">
                {error}
              </p>
            </CardContent>
          </Card>
        ) : closed ? (
          <Card>
            <CardContent className="space-y-3 py-8 text-center">
              <p className="text-lg font-medium">Agradecemos o seu interesse!</p>
              <p className="text-sm text-muted-foreground">
                O período de contribuição deste balanço já foi encerrado.
              </p>
            </CardContent>
          </Card>
        ) : stage === 'intro' ? (
          <div className="space-y-5">
            <div>
              {companyName ? (
                <Badge variant="outline" className="mb-3">
                  {companyName}
                </Badge>
              ) : null}
              <h1 className="text-2xl font-semibold leading-snug">Balanço do Desafio</h1>
              <p className="mt-2 text-sm text-muted-foreground">
                Sua obra está construindo uma transformação. Sua percepção sincera ajuda a
                compreender como ela está sendo vivida no dia a dia.
              </p>
            </div>
            <div className="rounded-lg border bg-muted/40 p-4">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                O desafio
              </p>
              <p className="mt-1 font-medium leading-relaxed">"{challengeText}"</p>
            </div>
            <div className="rounded-lg border p-4 text-sm text-muted-foreground space-y-2 bg-muted/20">
              <p className="flex items-center gap-2 font-medium text-foreground">
                <ShieldCheck className="h-4 w-4 text-primary" /> Como funciona e privacidade
              </p>
              <p className="whitespace-pre-line text-xs sm:text-sm leading-relaxed text-foreground/90">
                Seu nome será utilizado para acompanhar a participação nesta avaliação. Suas
                respostas serão analisadas pela equipe metanoia para construir uma devolutiva
                coletiva. O líder poderá acompanhar quem participou, mas não terá acesso às suas
                respostas individuais. O celular é opcional e será utilizado apenas para contato
                relacionado a esta avaliação, quando necessário.
              </p>
            </div>

            <div className="space-y-4 rounded-lg border p-4">
              <div className="space-y-2">
                <Label htmlFor="nome" className="text-sm font-medium">
                  Seu nome completo <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="nome"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Ex.: Maria Souza"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="celular" className="text-sm font-medium">
                  Celular{' '}
                  <span className="text-xs font-normal text-muted-foreground">(opcional)</span>
                </Label>
                <Input
                  id="celular"
                  type="tel"
                  value={celular}
                  onChange={(e) => setCelular(e.target.value)}
                  placeholder="Ex.: (11) 98765-4321"
                />
              </div>

              <Button
                className="w-full mt-2"
                size="lg"
                onClick={begin}
                disabled={!displayName.trim()}
              >
                Começar meu balanço
              </Button>
            </div>
            {error ? <p className="text-sm text-destructive">{error}</p> : null}
          </div>
        ) : stage === 'conversa' ? (
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <Progress value={(answered / total) * 100} className="h-2" />
              <span className="text-xs text-muted-foreground whitespace-nowrap">
                {answered}/{total}
              </span>
            </div>
            <Card>
              <CardContent className="pt-4">
                <div
                  ref={scrollRef}
                  className="max-h-64 overflow-y-auto whitespace-pre-line text-sm leading-relaxed"
                >
                  {speech}
                </div>
              </CardContent>
            </Card>
            {error ? <p className="text-sm text-destructive">{error}</p> : null}
            <div className="space-y-2">
              <Textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Escreva aqui..."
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
                    {dictation.listening ? (
                      <MicOff className="h-4 w-4" />
                    ) : (
                      <Mic className="h-4 w-4" />
                    )}
                    {dictation.listening ? 'Parar' : 'Ditar'}
                  </Button>
                ) : null}
                <Button variant="ghost" size="sm" onClick={() => send('', true)} disabled={sending}>
                  <SkipForward className="h-4 w-4" /> Pular
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">
                Pode fechar quando quiser — seu progresso fica salvo neste dispositivo.
              </p>
            </div>
          </div>
        ) : (
          <Card>
            <CardContent className="space-y-3 py-10 text-center">
              <p className="text-lg font-medium">Obrigado por compartilhar suas percepções!</p>
              <p className="text-sm text-muted-foreground">
                Sua contribuição foi registrada e será tratada com cuidado pela metanoia.
              </p>
              <Button variant="outline" size="sm" onClick={() => setStage('intro')}>
                <RotateCcw className="h-4 w-4" /> Revisar minhas respostas
              </Button>
            </CardContent>
          </Card>
        )}
      </main>
    </div>
  )
}
