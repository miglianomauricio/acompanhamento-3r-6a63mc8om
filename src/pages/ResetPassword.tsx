import { useState, useEffect } from 'react'
import { useNavigate, useSearchParams, Link } from 'react-router-dom'
import { useAuth } from '@/hooks/use-auth'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ArrowLeft, CheckCircle2, Lock, AlertCircle, Eye, EyeOff } from 'lucide-react'

export default function ResetPassword() {
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token') || ''

  const [password, setPassword] = useState('')
  const [passwordConfirm, setPasswordConfirm] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState(false)

  const { confirmPasswordReset } = useAuth()
  const navigate = useNavigate()

  useEffect(() => {
    if (!token) {
      setError('Token de recuperação de senha não encontrado ou link inválido.')
    }
  }, [token])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')

    if (!token) {
      setError('Token de recuperação inválido ou ausente. Solicite um novo link.')
      return
    }

    if (password.length < 8) {
      setError('A nova senha deve ter no mínimo 8 caracteres.')
      return
    }

    if (password !== passwordConfirm) {
      setError('As senhas digitadas não coincidem.')
      return
    }

    setLoading(true)
    const { error: resetError } = await confirmPasswordReset(token, password)
    setLoading(false)

    if (resetError) {
      const err = resetError as any
      const message =
        err?.response?.data?.password?.message ||
        err?.response?.message ||
        err?.data?.message ||
        err?.message ||
        'Não foi possível redefinir sua senha. O link pode ter expirado ou já ter sido utilizado.'
      setError(message)
    } else {
      setSuccess(true)
    }
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-stone-50 p-4">
      <div className="mb-8 text-center">
        <h1 className="text-4xl font-serif lowercase tracking-tight text-primary">metanoia</h1>
      </div>

      <Card className="w-full max-w-md shadow-elevation">
        <CardHeader>
          <div className="mx-auto w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center mb-2">
            <Lock className="w-6 h-6 text-primary" />
          </div>
          <CardTitle className="text-2xl text-center">Criar Nova Senha</CardTitle>
          <CardDescription className="text-center">
            {success
              ? 'Sua senha foi redefinida com sucesso!'
              : 'Defina sua nova senha para acessar o sistema'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {success ? (
            <div className="space-y-4">
              <div className="flex items-start gap-2 text-sm text-metanoia-green-800 bg-metanoia-green-50 p-3 rounded border border-metanoia-green-200">
                <CheckCircle2 className="w-5 h-5 mt-0.5 shrink-0 text-metanoia-green-600" />
                <span>
                  Sua senha foi atualizada com sucesso. Agora você já pode entrar com suas novas
                  credenciais.
                </span>
              </div>
              <Button className="w-full" onClick={() => navigate('/login', { replace: true })}>
                Ir para o login
              </Button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="flex items-start gap-2 text-sm text-destructive bg-destructive/10 p-3 rounded">
                  <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {!token ? (
                <div className="space-y-4">
                  <p className="text-sm text-muted-foreground text-center">
                    Este link de redefinição não contém um token válido ou expirou.
                  </p>
                  <Button variant="outline" className="w-full" onClick={() => navigate('/login')}>
                    <ArrowLeft className="w-4 h-4 mr-2" />
                    Voltar para o login
                  </Button>
                </div>
              ) : (
                <>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Nova senha (mínimo 8 caracteres)</label>
                    <div className="relative">
                      <Input
                        type={showPassword ? 'text' : 'password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        required
                        minLength={8}
                        placeholder="••••••••"
                        className="pr-10"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                      >
                        {showPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="text-sm font-medium">Confirmar nova senha</label>
                    <Input
                      type={showPassword ? 'text' : 'password'}
                      value={passwordConfirm}
                      onChange={(e) => setPasswordConfirm(e.target.value)}
                      required
                      minLength={8}
                      placeholder="••••••••"
                    />
                  </div>

                  <Button type="submit" className="w-full" disabled={loading}>
                    {loading ? 'Salvando...' : 'Salvar nova senha'}
                  </Button>

                  <div className="text-center pt-2">
                    <Link
                      to="/login"
                      className="text-sm text-muted-foreground hover:text-foreground inline-flex items-center gap-1"
                    >
                      <ArrowLeft className="w-3 h-3" />
                      Cancelar e voltar ao login
                    </Link>
                  </div>
                </>
              )}
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
