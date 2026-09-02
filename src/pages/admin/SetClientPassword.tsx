import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { toast } from '@/hooks/use-toast'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { KeyRound, Loader2 } from 'lucide-react'
import { extractFieldErrors, getErrorMessage } from '@/lib/pocketbase/errors'
import { setClientPassword as setClientPasswordService } from '@/services/users'

/**
 * Definição manual de senha de acesso de um cliente (usuário da coleção 'users')
 * por admin/educador. Atualiza o registro via a API do PocketBase, enviando
 * password + passwordConfirm (ambos exigidos pela validação do PocketBase).
 */
export default function SetClientPassword() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()

  const [password, setPassword] = useState('')
  const [passwordConfirm, setPasswordConfirm] = useState('')
  const [saving, setSaving] = useState(false)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})

  const validate = () => {
    const errors: Record<string, string> = {}
    if (password.length < 8) {
      errors.password = 'A senha deve ter no mínimo 8 caracteres.'
    }
    if (password !== passwordConfirm) {
      errors.passwordConfirm = 'As senhas não coincidem.'
    }
    setFieldErrors(errors)
    return Object.keys(errors).length === 0
  }

  const handleSave = async () => {
    if (!id || !validate()) return
    setSaving(true)
    try {
      await setClientPasswordService(id, password)
      toast({ description: 'Senha de acesso definida com sucesso!' })
      navigate('/usuarios')
    } catch (err) {
      const errors = extractFieldErrors(err)
      if (Object.keys(errors).length > 0) {
        setFieldErrors(errors)
      } else {
        toast({
          description: getErrorMessage(err) || 'Erro ao definir a senha de acesso.',
          variant: 'destructive',
        })
      }
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="max-w-md mx-auto space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <KeyRound className="w-5 h-5 text-primary" /> Definir Senha de Acesso
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="client-password">Nova senha *</Label>
            <Input
              id="client-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Mínimo 8 caracteres"
            />
            {fieldErrors.password && <p className="text-sm text-red-500">{fieldErrors.password}</p>}
          </div>
          <div className="space-y-2">
            <Label htmlFor="client-password-confirm">Confirmar nova senha *</Label>
            <Input
              id="client-password-confirm"
              type="password"
              value={passwordConfirm}
              onChange={(e) => setPasswordConfirm(e.target.value)}
              placeholder="Repita a senha"
            />
            {fieldErrors.passwordConfirm && (
              <p className="text-sm text-red-500">{fieldErrors.passwordConfirm}</p>
            )}
          </div>
          <Button onClick={handleSave} disabled={saving} className="w-full">
            {saving ? (
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            ) : (
              <KeyRound className="w-4 h-4 mr-2" />
            )}
            Salvar senha
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}
