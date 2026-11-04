import { useState } from 'react'
import { RotateCcw, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { resetAnamnesisForParticipant } from '@/services/anamnesis'
import { useToast } from '@/hooks/use-toast'

interface ResetRaioXButtonProps {
  participantId?: string | null
  programId?: string
  participantName?: string
  disabled?: boolean
  className?: string
  variant?: 'outline' | 'default' | 'secondary' | 'ghost' | 'destructive'
  size?: 'default' | 'sm' | 'lg' | 'icon'
  onSuccess?: (result: {
    cancelled_sessions: number
    point_a_deactivated: number
    point_b_deactivated: number
  }) => void
}

export function ResetRaioXButton({
  participantId,
  programId,
  participantName,
  disabled = false,
  className,
  variant = 'outline',
  size = 'sm',
  onSuccess,
}: ResetRaioXButtonProps) {
  const [open, setOpen] = useState(false)
  const [resetting, setResetting] = useState(false)
  const { toast } = useToast()

  if (!participantId) {
    return null
  }

  const handleConfirmReset = async () => {
    setResetting(true)
    try {
      const res = await resetAnamnesisForParticipant(participantId, programId)
      toast({
        title: 'Raio-X reiniciado com sucesso',
        description:
          res.cancelled_sessions > 0
            ? `A sessão ativa foi cancelada (${res.cancelled_sessions} sessão). O participante iniciará uma nova conversa do zero.`
            : 'Nenhuma sessão ativa estava pendente. O participante está pronto para iniciar uma nova conversa.',
      })
      setOpen(false)
      onSuccess?.(res)
    } catch (err: any) {
      console.error('[ResetRaioXButton] Erro ao reiniciar:', err)
      const errorMsg =
        err?.data?.message ||
        err?.data?.error ||
        err?.message ||
        'Não foi possível reiniciar o Raio-X. Verifique suas permissões de administrador.'
      toast({
        title: 'Erro ao reiniciar Raio-X',
        description: errorMsg,
        variant: 'destructive',
      })
    } finally {
      setResetting(false)
    }
  }

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger asChild>
        <Button
          variant={variant}
          size={size}
          disabled={disabled || resetting}
          className={className}
          title="Reiniciar Raio-X do participante"
        >
          {resetting ? (
            <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />
          ) : (
            <RotateCcw className="w-4 h-4 mr-1.5 text-metanoia-orange-600" />
          )}
          Reiniciar Raio-X
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center gap-2">
            <RotateCcw className="w-5 h-5 text-metanoia-orange-600" />
            Reiniciar Raio-X{participantName ? ` de ${participantName}` : ''}
          </AlertDialogTitle>
          <AlertDialogDescription className="space-y-2 text-stone-600 pt-2">
            <p>
              Esta ação cancela a sessão atual do Raio-X deste participante sem apagar nenhum
              registro anterior (mensagens, áudios e sínteses continuam preservados no histórico).
            </p>
            <p>
              Ao acessar a jornada novamente, o participante iniciará uma nova conversa do Raio-X do
              zero, em modo guiado, sem herdar respostas pendentes.
            </p>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={resetting}>Cancelar</AlertDialogCancel>
          <AlertDialogAction
            onClick={(e) => {
              e.preventDefault()
              handleConfirmReset()
            }}
            disabled={resetting}
            className="bg-metanoia-orange-600 hover:bg-metanoia-orange-700 text-white font-medium"
          >
            {resetting ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Reiniciando...
              </>
            ) : (
              'Confirmar e Reiniciar'
            )}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
