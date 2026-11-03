import { useEffect, useMemo, useState } from 'react'
import { MetanoiaLogo } from '@/components/MetanoiaLogo'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { Skeleton } from '@/components/ui/skeleton'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Label } from '@/components/ui/label'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import {
  DONO_QUIZ_ITEMS,
  DONO_QUIZ_OPTIONS,
  DONO_QUIZ_VERSION,
  DONO_QUIZ_DEVOLUTIVAS,
  DONO_QUIZ_RESULT_TITLE,
  DONO_QUIZ_RESULT_INTRO,
  DONO_QUIZ_RESULT_DISCLAIMER,
  DONO_QUIZ_CONTACT_TITLE,
  DONO_QUIZ_CONTACT_INTRO,
  DONO_QUIZ_CONTACT_QUESTION,
  DONO_QUIZ_PRIVACY_URL,
  captureDonoQuizUtm,
  startDonoQuizSession,
  finishDonoQuiz,
  submitDonoQuizContact,
  DonoQuizDimensao,
  DonoQuizFinishResult,
} from '@/services/dono-quiz'
import { ArrowLeft, CheckCircle2, ChevronRight, Loader2, ShieldCheck } from 'lucide-react'

type Stage = 'intro' | 'quiz' | 'resultado' | 'contato' | 'confirmado'

const SESSION_KEY = 'dono_quiz_session_token'

function getOrCreateSessionToken(): string {
  let token = ''
  try {
    token = window.localStorage.getItem(SESSION_KEY) || ''
  } catch (_) {
    token = ''
  }
  if (!token) {
    token =
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : 'dq-' + Date.now() + '-' + Math.random().toString(36).slice(2, 12)
    try {
      window.localStorage.setItem(SESSION_KEY, token)
    } catch (_) {
      // localStorage indisponível: token só nesta página (idempotência ainda vale p/ retries)
    }
  }
  return token
}

export default function DonodependenciaQuiz() {
  const [stage, setStage] = useState<Stage>('intro')
  const [current, setCurrent] = useState(0)
  const [answers, setAnswers] = useState<(number | null)[]>(() =>
    Array(DONO_QUIZ_ITEMS.length).fill(null),
  )
  const [result, setResult] = useState<DonoQuizFinishResult | null>(null)
  const [canal, setCanal] = useState<'whatsapp' | 'email'>('whatsapp')
  const [contato, setContato] = useState('')
  const [consentiu, setConsentiu] = useState(false)
  const [contactError, setContactError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [loadingResult, setLoadingResult] = useState(false)
  const [loadError, setLoadError] = useState('')
  const sessionToken = useMemo(getOrCreateSessionToken, [])

  const answeredCount = answers.filter((a) => a !== null).length
  const total = DONO_QUIZ_ITEMS.length

  // Inicia (idempotente) a participação assim que o quiz começa — captura UTM da URL
  useEffect(() => {
    if (stage !== 'quiz' && stage !== 'intro') return
    const utm = captureDonoQuizUtm()
    startDonoQuizSession(sessionToken, utm).catch(() => {
      // falha silenciosa: o registro pode ser criado no /finish (hook cria se não existir)
    })
  }, [sessionToken]) // eslint-disable-line react-hooks/exhaustive-deps

  const handleSelect = (value: number) => {
    setAnswers((prev) => {
      const next = [...prev]
      next[current] = value
      return next
    })
    // Avanço automático, exceto na última
    if (current < total - 1) {
      window.setTimeout(() => setCurrent((c) => Math.min(c + 1, total - 1)), 220)
    }
  }

  const handleBack = () => setCurrent((c) => Math.max(0, c - 1))

  const handleFinish = async () => {
    if (answers.some((a) => a === null)) return
    setSubmitting(true)
    setLoadError('')
    try {
      const res = await finishDonoQuiz(
        sessionToken,
        answers.map((a) => a as number),
      )
      setResult(res)
      setStage('resultado')
    } catch (err: any) {
      setLoadError(
        err?.response?.error ||
          err?.data?.error ||
          err?.message ||
          'Não foi possível calcular o resultado. Tente novamente.',
      )
    } finally {
      setSubmitting(false)
    }
  }

  const handleContact = async () => {
    setContactError('')
    setSubmitting(true)
    try {
      await submitDonoQuizContact(sessionToken, canal, contato.trim())
      setStage('confirmado')
    } catch (err: any) {
      setContactError(
        err?.response?.error ||
          err?.data?.error ||
          err?.message ||
          'Não foi possível registrar o contato. Tente novamente.',
      )
    } finally {
      setSubmitting(false)
    }
  }

  const destaqueDims: DonoQuizDimensao[] = result?.dimensoes_destaque || []

  return (
    <div className="min-h-screen bg-stone-50 flex flex-col">
      <header className="bg-white border-b border-stone-200">
        <div className="max-w-xl mx-auto px-4 py-4 flex justify-center">
          <MetanoiaLogo />
        </div>
      </header>

      <main className="flex-1 w-full max-w-xl mx-auto px-4 py-6 sm:py-10">
        {stage === 'intro' && (
          <section className="animate-in fade-in duration-300">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary mb-3">Quiz</p>
            <h1 className="text-3xl sm:text-4xl font-serif font-bold text-stone-900 tracking-tight">
              Donodependência
            </h1>
            <p className="text-lg text-stone-700 mt-2 font-medium">
              Seu negócio depende demais de você?
            </p>
            <div className="mt-5 space-y-4 text-[15px] leading-relaxed text-stone-600">
              <p>
                Você pode estar alcançando resultados e, ainda assim, cultivando comportamentos que
                fazem sua empresa depender cada vez mais das suas decisões, da sua presença e da sua
                energia.
              </p>
              <p>
                Até que ponto você está desenvolvendo um negócio capaz de prosperar sem depender de
                você para tudo? Descubra o que pode estar alimentando a Donodependência.
              </p>
            </div>

            <div className="mt-6 rounded-lg border border-stone-200 bg-white px-4 py-3 text-sm text-stone-600 flex flex-wrap items-center gap-x-2">
              <span>Tempo estimado: 3 minutos</span>
              <span className="text-stone-300">·</span>
              <span>9 afirmativas</span>
              <span className="text-stone-300">·</span>
              <span>Resultado inicial ao final</span>
            </div>

            <Button
              size="lg"
              className="w-full mt-8 h-12 text-base bg-primary hover:bg-primary/90"
              onClick={() => setStage('quiz')}
            >
              Começar minha descoberta
              <ChevronRight className="w-5 h-5 ml-1" />
            </Button>
          </section>
        )}

        {stage === 'quiz' && (
          <section className="animate-in fade-in duration-300">
            {/* Barra de progresso */}
            <div className="mb-6">
              <div className="flex justify-between text-xs font-medium text-stone-500 mb-2">
                <span>
                  Afirmativa {current + 1} de {total}
                </span>
                <span>{Math.round((answeredCount / total) * 100)}% respondido</span>
              </div>
              <Progress value={(answeredCount / total) * 100} className="h-2" />
            </div>

            {current > 0 && (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleBack}
                className="mb-4 -ml-2 text-stone-600"
              >
                <ArrowLeft className="w-4 h-4 mr-1" />
                Voltar
              </Button>
            )}

            <div key={current} className="animate-in fade-in slide-in-from-right-2 duration-200">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary mb-3">
                Afirmativa {current + 1}
              </p>
              <h2 className="text-xl sm:text-2xl font-serif font-semibold text-stone-900 leading-snug">
                {DONO_QUIZ_ITEMS[current].afirmativa}
              </h2>

              <RadioGroup
                value={answers[current] !== null ? String(answers[current]) : undefined}
                onValueChange={(v) => handleSelect(Number(v))}
                className="mt-6 space-y-2"
              >
                {DONO_QUIZ_OPTIONS.map((opt, idx) => (
                  <div key={idx}>
                    <Label
                      htmlFor={`opt-${idx}`}
                      className={`flex items-center gap-3 rounded-lg border px-4 py-3.5 cursor-pointer transition-colors ${
                        answers[current] === idx + 1
                          ? 'border-primary bg-primary/5'
                          : 'border-stone-200 bg-white hover:bg-stone-100/70'
                      }`}
                    >
                      <RadioGroupItem value={String(idx + 1)} id={`opt-${idx}`} />
                      <span className="text-[15px] text-stone-800">{opt}</span>
                    </Label>
                  </div>
                ))}
              </RadioGroup>

              {current === total - 1 && answers[current] !== null && (
                <Button
                  size="lg"
                  className="w-full mt-8 h-12 text-base bg-primary hover:bg-primary/90"
                  onClick={handleFinish}
                  disabled={submitting}
                >
                  {submitting ? <Loader2 className="w-5 h-5 animate-spin" /> : null}
                  Ver meu resultado
                </Button>
              )}

              {current === total - 1 && answers[current] === null && (
                <p className="text-xs text-stone-500 mt-8 text-center">
                  Selecione uma opção acima para ver o resultado.
                </p>
              )}
            </div>

            {loadError && (
              <p className="mt-4 text-sm text-destructive bg-destructive/10 rounded p-3">
                {loadError}
              </p>
            )}
          </section>
        )}

        {stage === 'resultado' && loadingResult && <Skeleton className="h-64 w-full" />}
        {stage === 'resultado' && !loadingResult && result && (
          <section className="animate-in fade-in duration-300 space-y-6">
            <h1 className="text-2xl sm:text-3xl font-serif font-bold text-stone-900 tracking-tight leading-snug">
              {DONO_QUIZ_RESULT_TITLE}
            </h1>
            <p className="text-[15px] leading-relaxed text-stone-600">{DONO_QUIZ_RESULT_INTRO}</p>

            {destaqueDims.map((dim) => {
              const info = DONO_QUIZ_DEVOLUTIVAS[dim]
              return (
                <div key={dim} className="rounded-xl border border-stone-200 bg-white p-5">
                  <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary mb-2">
                    {info.label}
                    {result && result.normalizado[dim] !== undefined && (
                      <span className="ml-2 text-stone-400 normal-case tracking-normal font-medium">
                        ({result.normalizado[dim]}/100)
                      </span>
                    )}
                  </p>
                  <p className="text-[15px] leading-relaxed text-stone-700">{info.devolutiva}</p>
                  <p className="mt-3 text-[15px] leading-relaxed font-medium text-stone-900">
                    {info.pergunta}
                  </p>
                </div>
              )
            })}

            <p className="text-xs text-stone-500 italic flex items-start gap-2">
              <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-stone-400" />
              {DONO_QUIZ_RESULT_DISCLAIMER}
            </p>

            <Button
              size="lg"
              variant="outline"
              className="w-full h-12 text-base border-stone-300"
              onClick={() => setStage('contato')}
            >
              Continuar
            </Button>
          </section>
        )}

        {stage === 'contato' && (
          <section className="animate-in fade-in duration-300 space-y-6">
            <h1 className="text-2xl sm:text-3xl font-serif font-bold text-stone-900 tracking-tight leading-snug">
              {DONO_QUIZ_CONTACT_TITLE}
            </h1>
            <p className="text-[15px] leading-relaxed text-stone-600">{DONO_QUIZ_CONTACT_INTRO}</p>

            <div className="rounded-xl border border-stone-200 bg-white p-5 space-y-4">
              <p className="text-[15px] font-semibold text-stone-900">
                {DONO_QUIZ_CONTACT_QUESTION}
              </p>

              {/* Um meio só: WhatsApp OU e-mail */}
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant={canal === 'whatsapp' ? 'default' : 'outline'}
                  size="sm"
                  className={`flex-1 ${canal === 'whatsapp' ? 'bg-primary hover:bg-primary/90' : 'border-stone-300'}`}
                  onClick={() => {
                    setCanal('whatsapp')
                    setContato('')
                  }}
                >
                  WhatsApp
                </Button>
                <Button
                  type="button"
                  variant={canal === 'email' ? 'default' : 'outline'}
                  size="sm"
                  className={`flex-1 ${canal === 'email' ? 'bg-primary hover:bg-primary/90' : 'border-stone-300'}`}
                  onClick={() => {
                    setCanal('email')
                    setContato('')
                  }}
                >
                  E-mail
                </Button>
              </div>

              <Input
                value={contato}
                onChange={(e) => setContato(e.target.value)}
                placeholder={canal === 'whatsapp' ? '(11) 99999-9999' : 'seu@email.com'}
                inputMode={canal === 'whatsapp' ? 'tel' : 'email'}
                className="h-11"
              />

              <label className="flex items-start gap-3 cursor-pointer">
                <Checkbox
                  checked={consentiu}
                  onCheckedChange={(v) => setConsentiu(v === true)}
                  className="mt-0.5"
                />
                <span className="text-xs leading-relaxed text-stone-600">
                  Autorizo a metanoia a entrar em contato por este meio para falar sobre a
                  Donodependência e o diagnóstico, e concordo em receber comunicações da metanoia
                  conforme a{' '}
                  <a
                    href={DONO_QUIZ_PRIVACY_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline text-primary"
                  >
                    política de privacidade
                  </a>
                  .
                </span>
              </label>

              {contactError && <p className="text-sm text-destructive">{contactError}</p>}

              <Button
                className="w-full h-11 bg-primary hover:bg-primary/90"
                onClick={handleContact}
                disabled={submitting || !contato.trim() || !consentiu}
              >
                {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                Enviar
              </Button>
            </div>

            <Button
              variant="ghost"
              className="w-full text-stone-500"
              onClick={() => setStage('confirmado')}
              disabled={submitting}
            >
              Prefiro não informar meu contato agora
            </Button>
          </section>
        )}

        {stage === 'confirmado' && (
          <section className="animate-in fade-in duration-300 py-10 text-center space-y-4">
            <CheckCircle2 className="w-14 h-14 text-primary mx-auto" />
            <h1 className="text-2xl font-serif font-bold text-stone-900">
              Obrigado pela sua participação
            </h1>
            <p className="text-[15px] text-stone-600 max-w-sm mx-auto leading-relaxed">
              Suas respostas ficam registradas com você. Se você autorizou o contato, a metanoia
              pode falar com você sobre a Donodependência.
            </p>
          </section>
        )}
      </main>

      <footer className="py-6 text-center text-xs text-stone-400">
        <span>metanoia · Jornadas de Desenvolvimento</span>
        {DONO_QUIZ_VERSION && (
          <>
            <span className="mx-2 text-stone-300">·</span>
            <span className="font-mono">{DONO_QUIZ_VERSION}</span>
          </>
        )}
      </footer>
    </div>
  )
}
