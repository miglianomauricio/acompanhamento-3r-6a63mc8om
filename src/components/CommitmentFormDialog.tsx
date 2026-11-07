import { useEffect, useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Popover, PopoverTrigger, PopoverContent } from '@/components/ui/popover'
import {
  Command,
  CommandInput,
  CommandList,
  CommandEmpty,
  CommandGroup,
  CommandItem,
} from '@/components/ui/command'
import { Check, ChevronsUpDown, Loader2 } from 'lucide-react'
import { VoiceInputButton } from '@/components/VoiceInputButton'
import { cn } from '@/lib/utils'
import { createCommitment } from '@/services/commitments'
import { useToast } from '@/hooks/use-toast'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

interface CommitmentFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  participants: any[]
  onCreated: () => void
}

export function CommitmentFormDialog({
  open,
  onOpenChange,
  participants,
  onCreated,
}: CommitmentFormDialogProps) {
  const { toast } = useToast()
  const [saving, setSaving] = useState(false)
  const [participantId, setParticipantId] = useState('')
  const [popoverOpen, setPopoverOpen] = useState(false)
  const [deadline, setDeadline] = useState('')
  const [description, setDescription] = useState('')
  const [status, setStatus] = useState('agendado')

  const selectedParticipant = participants.find((p) => p.id === participantId)

  useEffect(() => {
    if (!open) {
      setParticipantId('')
      setDeadline('')
      setDescription('')
      setStatus('agendado')
      setSaving(false)
    }
  }, [open])

  const handleSubmit = async () => {
    if (!participantId || !deadline || !description.trim()) {
      toast({ description: 'Preencha todos os campos.', variant: 'destructive' })
      return
    }
    setSaving(true)
    try {
      await createCommitment({
        participant_id: participantId,
        program_id: selectedParticipant?.program_id || undefined,
        deadline: new Date(deadline).toISOString(),
        description: description.trim(),
        status,
      })
      toast({ description: 'Compromisso criado com sucesso.' })
      onOpenChange(false)
      onCreated()
    } catch (err) {
      console.error(err)
      toast({ description: 'Erro ao criar compromisso.', variant: 'destructive' })
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Novo Compromisso</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div className="space-y-2">
            <Label>Participante</Label>
            <Popover open={popoverOpen} onOpenChange={setPopoverOpen}>
              <PopoverTrigger asChild>
                <Button variant="outline" role="combobox" className="w-full justify-between">
                  {selectedParticipant ? selectedParticipant.name : 'Selecionar participante...'}
                  <ChevronsUpDown className="w-4 h-4 opacity-50 shrink-0" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="p-0" align="start">
                <Command>
                  <CommandInput placeholder="Buscar participante..." />
                  <CommandList>
                    <CommandEmpty>Nenhum participante encontrado.</CommandEmpty>
                    <CommandGroup>
                      {participants.map((p) => (
                        <CommandItem
                          key={p.id}
                          value={p.name}
                          onSelect={() => {
                            setParticipantId(p.id)
                            setPopoverOpen(false)
                          }}
                        >
                          <Check
                            className={cn(
                              'mr-2 h-4 w-4',
                              participantId === p.id ? 'opacity-100' : 'opacity-0',
                            )}
                          />
                          {p.name}
                        </CommandItem>
                      ))}
                    </CommandGroup>
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>
          </div>
          <div className="space-y-2">
            <Label>Data e Horário</Label>
            <Input
              type="datetime-local"
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Descrição</Label>
              <VoiceInputButton
                currentValue={description}
                onValueChange={setDescription}
                onTranscript={(text) => {
                  const base = description.trim()
                  setDescription(base ? `${base} ${text}` : text)
                }}
                size="sm"
                className="h-6 px-1.5 text-xs"
                title="Ditar descrição do compromisso (pt-BR)"
              />
            </div>
            <Input
              placeholder="Ex: Sessão de Acompanhamento 3R"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label>Status</Label>
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="agendado">Agendado</SelectItem>
                <SelectItem value="cancelado">Cancelado</SelectItem>
                <SelectItem value="realizado">Realizado</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button onClick={handleSubmit} disabled={saving}>
            {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
            Criar Compromisso
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
