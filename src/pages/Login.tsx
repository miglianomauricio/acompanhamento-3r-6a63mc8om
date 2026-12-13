import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '@/hooks/use-auth'
import pb from '@/lib/pocketbase/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ArrowLeft, Eye, EyeOff, Mail } from 'lucide-react'

interface LoginProps {
  initialForgotPassword?: boolean
}

export default function Login({ initialForgotPassword = false }: LoginProps) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [showForgotPassword, setShowForgotPassword] = useState(initialForgotPassword)
  const [resetEmail, setResetEmail] = useState('')
  const [resetSent, setResetSent] = useState(false)
  const [resetError, setResetError] = useState('')
  const [resetLoading, setResetLoading] = useState(false)
  const { user, isAuthenticated, signIn, requestPasswordReset } = useAuth()
  const navigate = useNavigate()

  // Se o usuário já estiver autenticado ao carregar a página de login, redirecionar
  useEffect(() => {
    if (isAuthenticated && user) {
      if (user.role === 'participante') {
        navigate('/jornada', { replace: true })
      } else if (user.role === 'admin') {
        // Master: entrada padrão é o Universo de Relações (Bloco 3.2)
        navigate('/universo-de-relacoes', { replace: true })
      } else {
        navigate('/', { replace: true })
      }
    }
  }, [isAuthenticated, user, navigate])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const { error: signInError } = await signIn(email.trim().toLowerCase(), password)
      setLoading(false)

      if (signInError) {
        const err = signInError as any
        const message =
          err?.response?.error ||
          err?.data?.error ||
          err?.message ||
          (typeof err === 'string' ? err : 'Credenciais inválidas. Verifique seu e-mail e senha.')
        setError(message)
      } else {
        const authRecord = pb.authStore.record as any
        if (authRecord?.role === 'participante') {
          navigate('/jornada', { replace: true })
        } else if (authRecord?.role === 'admin') {
          // Master: entrada padrão é o Universo de Relações (Bloco 3.2)
          navigate('/universo-de-relacoes', { replace: true })
        } else {
          navigate('/', { replace: true })
        }
      }
    } catch (unhandledErr: any) {
      setLoading(false)
      setError(unhandledErr?.message || 'Ocorreu um erro inesperado ao realizar login.')
    }
  }

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault()
    setResetError('')
    setResetLoading(true)
    const targetEmail = resetEmail.trim().toLowerCase()
    const { error: reqError } = await requestPasswordReset(targetEmail)
    setResetLoading(false)

    if (reqError) {
      const err = reqError as any
      // Se houver um erro de requisição / PocketBase (ex: falha SMTP ou e-mail inválido), capturar e exibir amigavelmente
      const msg =
        err?.response?.message ||
        err?.data?.message ||
        err?.message ||
        'Não foi possível enviar o e-mail de redefinição no momento.'
      // Se o erro for de conexão SMTP ou servidor de email
      if (
        typeof msg === 'string' &&
        (msg.includes('smtp') || msg.includes('mail') || msg.includes('Failed to send'))
      ) {
        setResetError(
          'Erro no envio do e-mail de redefinição. O servidor de e-mail pode estar temporariamente indisponível: ' +
            msg,
        )
        return
      }
    }

    // Mesmo que o e-mail não exista ou em caso de sucesso padrão, confirmamos o envio (evitando enumeração)
    setResetSent(true)
  }

  return (
    <div className="min-h-dvh flex flex-col lg:flex-row">
      {/* Área de autenticação — primeiro no mobile, à direita no desktop */}
      <main className="order-1 lg:order-2 flex-1 lg:w-1/2 bg-[#F6F5EF] flex items-center justify-center px-6 py-12 sm:px-10 lg:py-16">
        <div className="w-full max-w-sm">
          <p className="text-[11px] font-semibold tracking-[0.25em] uppercase text-[#00473E]/60">
            Sua Casa Comum Metanoia
          </p>

          {!showForgotPassword ? (
            <>
              <h1 className="mt-3 font-serif text-3xl sm:text-4xl font-bold text-[#00473E]">
                Boas-vindas!
              </h1>
              <p className="mt-2 text-sm text-[#00473E]/70">Acesse sua conta para continuar</p>

              <form onSubmit={handleSubmit} className="mt-8 space-y-5" noValidate>
                {error && (
                  <div
                    role="alert"
                    className="text-sm text-destructive bg-destructive/10 p-3 rounded"
                  >
                    {error}
                  </div>
                )}

                <div className="space-y-2">
                  <label htmlFor="login-email" className="text-sm font-medium text-[#00473E]">
                    E-mail
                  </label>
                  <Input
                    id="login-email"
                    name="email"
                    type="email"
                    autoComplete="username"
                    spellCheck={false}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    placeholder="nome@metanoia.com.br"
                  />
                </div>

                <div className="space-y-2">
                  <label htmlFor="login-password" className="text-sm font-medium text-[#00473E]">
                    Senha
                  </label>
                  <div className="relative">
                    <Input
                      id="login-password"
                      name="password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      className="pr-11"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="absolute right-0 top-0 h-full w-11 text-[#00473E]/60 hover:text-[#00473E] hover:bg-transparent"
                      aria-label="Mostrar senha"
                      aria-pressed={showPassword}
                      onClick={() => setShowPassword((v) => !v)}
                    >
                      {showPassword ? (
                        <EyeOff className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <Eye className="w-4 h-4" aria-hidden="true" />
                      )}
                    </Button>
                  </div>
                </div>

                <Button
                  type="submit"
                  aria-disabled={loading}
                  disabled={loading}
                  className="w-full bg-[#00473E] hover:bg-[#003a32] text-white"
                >
                  {loading ? 'Entrando…' : 'Entrar'}
                </Button>

                <div className="text-center">
                  <button
                    type="button"
                    onClick={() => {
                      setShowForgotPassword(true)
                      setResetEmail(email)
                      setResetSent(false)
                    }}
                    className="text-sm text-[#00473E]/70 hover:text-[#00473E] hover:underline underline-offset-4"
                  >
                    Esqueci minha senha
                  </button>
                </div>
              </form>
            </>
          ) : (
            <>
              <h1 className="mt-3 font-serif text-3xl sm:text-4xl font-bold text-[#00473E]">
                Recuperar senha
              </h1>
              <p className="mt-2 text-sm text-[#00473E]/70">
                Informe seu e-mail para receber o link de redefinição
              </p>

              {resetSent ? (
                <div className="mt-8 space-y-5">
                  <div className="flex items-start gap-2 text-sm text-[#00473E] bg-white/70 border border-[#00473E]/15 p-3 rounded">
                    <Mail className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
                    <span>Um link de redefinição foi enviado para seu e-mail.</span>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full border-[#00473E]/25 text-[#00473E] hover:bg-[#00473E]/5"
                    onClick={() => {
                      setShowForgotPassword(false)
                      setResetSent(false)
                    }}
                  >
                    <ArrowLeft className="w-4 h-4 mr-2" aria-hidden="true" />
                    Voltar para login
                  </Button>
                </div>
              ) : (
                <form onSubmit={handleResetPassword} className="mt-8 space-y-5" noValidate>
                  {resetError && (
                    <div
                      role="alert"
                      className="text-sm text-destructive bg-destructive/10 p-3 rounded"
                    >
                      {resetError}
                    </div>
                  )}
                  <div className="space-y-2">
                    <label htmlFor="reset-email" className="text-sm font-medium text-[#00473E]">
                      E-mail cadastrado
                    </label>
                    <Input
                      id="reset-email"
                      name="email"
                      type="email"
                      autoComplete="username"
                      spellCheck={false}
                      value={resetEmail}
                      onChange={(e) => setResetEmail(e.target.value)}
                      required
                      placeholder="nome@metanoia.com.br"
                    />
                  </div>
                  <Button
                    type="submit"
                    aria-disabled={resetLoading}
                    disabled={resetLoading}
                    className="w-full bg-[#00473E] hover:bg-[#003a32] text-white"
                  >
                    {resetLoading ? 'Enviando…' : 'Enviar link de redefinição'}
                  </Button>
                  <div className="text-center">
                    <button
                      type="button"
                      onClick={() => {
                        setShowForgotPassword(false)
                        setResetError('')
                      }}
                      className="inline-flex items-center gap-1 text-sm text-[#00473E]/70 hover:text-[#00473E] hover:underline underline-offset-4"
                    >
                      <ArrowLeft className="w-3 h-3" aria-hidden="true" />
                      Voltar para login
                    </button>
                  </div>
                </form>
              )}
            </>
          )}

          {/* Linha divisória discreta */}
          <div className="mt-10 pt-5 border-t border-[#00473E]/10">
            <p className="text-xs text-[#00473E]/50">Casa Comum · Universo de Relações</p>
          </div>
        </div>
      </main>

      {/* Painel institucional — segundo no mobile, à esquerda no desktop */}
      <aside className="order-2 lg:order-1 lg:w-1/2 bg-[#00473E] flex flex-col px-6 py-12 sm:px-12 lg:py-16">
        <div className="flex flex-col leading-none">
          <span className="font-serif text-3xl sm:text-4xl font-bold tracking-tight text-white lowercase leading-none">
            metanoia
          </span>
          <span className="text-[9px] font-bold tracking-[0.22em] text-white/75 uppercase mt-1">
            Jornadas de Desenvolvimento
          </span>
        </div>

        <div className="flex-1 flex flex-col justify-center max-w-md py-16 lg:py-0">
          <p className="text-[11px] font-semibold tracking-[0.3em] uppercase text-white/60">
            Ética · Humana · Próspera
          </p>
          <h2 className="mt-6 font-serif text-4xl lg:text-5xl font-bold text-white leading-tight">
            Universo de Relações
          </h2>
          <div className="mt-6 h-px w-16 bg-[#BBA775]" aria-hidden="true" />
          <p className="mt-6 text-base lg:text-lg text-white/70">
            Reconhecer, compreender e cultivar relações
          </p>
        </div>
      </aside>
    </div>
  )
}
