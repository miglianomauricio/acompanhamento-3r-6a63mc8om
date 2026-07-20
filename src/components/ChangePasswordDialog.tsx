import { useState } from 'react'
import pb from '@/lib/pocketbase/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import { Loader2, KeyRound } from 'lucide-react'
import { useToast } from '@/hooks/use-toast'

interface ChangePasswordDialogProps {
  educatorId: string
  educatorName: string
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function ChangePasswordDialog({
  educatorId,
  educatorName,
  open,
  onOpenChange,
}: ChangePasswordDialogProps) {
  const { toast } = useToast()
  const [password, setPassword] = useState('')
  const [passwordConfirm, setPasswordConfirm] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async () => {
    if (password.length < 8) {
      toast({ description: 'A senha deve ter no mínimo 8 caracteres.', variant: 'destructive' })
      return
    }
    if (password !== passwordConfirm) {
      toast({ description: 'As senhas não coincidem.', variant: 'destructive' })
      return
    }
    setLoading(true)
    try {
      await pb.collection('users').update(educatorId, {
        password,
        passwordConfirm,
      })
      toast({ description: 'Senha alterada com sucesso.' })
      setPassword('')
      setPasswordConfirm('')
      onOpenChange(false)
    } catch (err) {
      console.error(err)
      toast({
        description: 'Erro ao alterar senha. Verifique suas permissões.',
        variant: 'destructive',
      })
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <KeyRound className="w-5 h-5" /> Alterar Senha
          </DialogTitle>
          <DialogDescription>Defina uma nova senha para {educatorName}.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label>Nova Senha *</Label>
            <Input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Mínimo 8 caracteres"
            />
          </div>
          <div className="space-y-2">
            <Label>Confirmar Nova Senha *</Label>
            <Input
              type="password"
              value={passwordConfirm}
              onChange={(e) => setPasswordConfirm(e.target.value)}
              placeholder="Repita a senha"
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button onClick={handleSubmit} disabled={loading}>
            {loading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
            Alterar Senha
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
