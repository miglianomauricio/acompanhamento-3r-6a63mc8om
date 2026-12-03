import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '@/hooks/use-auth'
import pb from '@/lib/pocketbase/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ArrowLeft, Mail } from 'lucide-react'

interface LoginProps {
  initialForgotPassword?: boolean
}

export default function Login({ initialForgotPassword = false }: LoginProps) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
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
    <div className="min-h-screen flex flex-col items-center justify-center bg-stone-50 p-4">
      <div className="mb-8 text-center">
        <h1 className="text-4xl font-serif lowercase tracking-tight text-primary">metanoia</h1>
      </div>

      {!showForgotPassword ? (
        <Card className="w-full max-w-md shadow-elevation">
          <CardHeader>
            <CardTitle className="text-2xl text-center">Entrar</CardTitle>
            <CardDescription className="text-center">
              Use suas credenciais da Metanoia
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="text-sm text-destructive bg-destructive/10 p-3 rounded">
                  {error}
                </div>
              )}
              <div className="space-y-2">
                <label className="text-sm font-medium">E-mail</label>
                <Input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  placeholder="nome@metanoia.com.br"
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Senha</label>
                <Input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>
              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? 'Entrando...' : 'Entrar'}
              </Button>
              <button
                type="button"
                onClick={() => {
                  setShowForgotPassword(true)
                  setResetEmail(email)
                  setResetSent(false)
                }}
                className="w-full text-sm text-primary hover:underline"
              >
                Esqueci minha senha
              </button>
            </form>
          </CardContent>
        </Card>
      ) : (
        <Card className="w-full max-w-md shadow-elevation">
          <CardHeader>
            <CardTitle className="text-2xl text-center">Recuperar Senha</CardTitle>
            <CardDescription className="text-center">
              Informe seu e-mail para receber o link de redefinição
            </CardDescription>
          </CardHeader>
          <CardContent>
            {resetSent ? (
              <div className="space-y-4">
                <div className="flex items-start gap-2 text-sm text-metanoia-green-800 bg-metanoia-green-50 p-3 rounded border border-metanoia-green-200">
                  <Mail className="w-4 h-4 mt-0.5 shrink-0" />
                  <span>Um link de redefinição foi enviado para seu e-mail.</span>
                </div>
                <Button
                  variant="outline"
                  className="w-full"
                  onClick={() => {
                    setShowForgotPassword(false)
                    setResetSent(false)
                  }}
                >
                  <ArrowLeft className="w-4 h-4 mr-2" />
                  Voltar para login
                </Button>
              </div>
            ) : (
              <form onSubmit={handleResetPassword} className="space-y-4">
                {resetError && (
                  <div className="text-sm text-destructive bg-destructive/10 p-3 rounded">
                    {resetError}
                  </div>
                )}
                <div className="space-y-2">
                  <label className="text-sm font-medium">E-mail cadastrado</label>
                  <Input
                    type="email"
                    value={resetEmail}
                    onChange={(e) => setResetEmail(e.target.value)}
                    required
                    placeholder="nome@metanoia.com.br"
                  />
                </div>
                <Button type="submit" className="w-full" disabled={resetLoading}>
                  {resetLoading ? 'Enviando...' : 'Enviar link de redefinição'}
                </Button>
                <button
                  type="button"
                  onClick={() => {
                    setShowForgotPassword(false)
                    setResetError('')
                  }}
                  className="w-full text-sm text-muted-foreground hover:text-foreground flex items-center justify-center gap-1"
                >
                  <ArrowLeft className="w-3 h-3" />
                  Voltar para login
                </button>
              </form>
            )}
          </CardContent>
        </Card>
      )}

      <div className="mt-8 text-xs text-muted-foreground text-center space-y-1">
        <div>Demo Educador/Admin: migliano.mauricio@gmail.com / Skip@Pass</div>
        <div>Demo Participante: participante@metanoia.com.br / Skip@Pass</div>
      </div>
    </div>
  )
}
