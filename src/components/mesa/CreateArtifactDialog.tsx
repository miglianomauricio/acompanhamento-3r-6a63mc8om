import React, { useState } from 'react'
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
import { Textarea } from '@/components/ui/textarea'
import { VoiceInputButton } from '@/components/VoiceInputButton'
import { Loader2 } from 'lucide-react'
import { saveMesaArtifact } from '@/services/mesa-empresa'
import { useToast } from '@/hooks/use-toast'
import type { EducationalArtifactRecord, ArtifactType } from '@/services/educator-workplace'

interface CreateArtifactDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  companyId: string
  companyName: string
  currentEducatorId?: string
  existingArtifact?: EducationalArtifactRecord | null
  onSuccess: () => void
}

export function CreateArtifactDialog({
  open,
  onOpenChange,
  companyId,
  companyName,
  currentEducatorId,
  existingArtifact,
  onSuccess,
}: CreateArtifactDialogProps) {
  const { toast } = useToast()
  const isNewVersion = Boolean(existingArtifact)

  const [type, setType] = useState<ArtifactType>(existingArtifact?.type || 'codigo_nobreza')
  const [title, setTitle] = useState(existingArtifact?.title || '')
  const [content, setContent] = useState(existingArtifact?.content || '')
  const [changelog, setChangelog] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Sincroniza se abrir para nova versão
  React.useEffect(() => {
    if (existingArtifact) {
      setType(existingArtifact.type)
      setTitle(existingArtifact.title)
      setContent(existingArtifact.content || '')
      setChangelog(`Nova versão a partir da v${existingArtifact.version}`)
    } else {
      setType('codigo_nobreza')
      setTitle('')
      setContent('')
      setChangelog('')
    }
  }, [existingArtifact, open])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim()) {
      toast({
        title: 'Título obrigatório',
        description: 'Dê um nome para a construção educativa.',
        variant: 'destructive',
      })
      return
    }

    setIsSubmitting(true)
    try {
      await saveMesaArtifact({
        companyId,
        type,
        title: title.trim(),
        content: content.trim(),
        groupId: existingArtifact?.group_id,
        changelog: changelog.trim() || (isNewVersion ? 'Atualização de versão' : 'Versão inicial'),
        authorId: currentEducatorId,
      })

      toast({
        title: isNewVersion ? 'Nova versão registrada' : 'Construção registrada',
        description: `A construção educativa foi salva para ${companyName}.`,
      })
      onOpenChange(false)
      onSuccess()
    } catch (err: any) {
      console.error('Erro ao salvar construção:', err)
      toast({
        title: 'Falha ao salvar',
        description: err?.message || 'Não foi possível registrar a construção.',
        variant: 'destructive',
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[620px]">
        <DialogHeader>
          <DialogTitle className="text-xl font-serif">
            {isNewVersion
              ? `Nova Versão de: ${existingArtifact?.title}`
              : 'Nova Construção Educativa'}
          </DialogTitle>
          <p className="text-sm text-muted-foreground">
            {isNewVersion
              ? `Incrementa a versão mantendo o histórico de versões anteriores (v${existingArtifact?.version}).`
              : `Registre um artefato pedagógico construído com ${companyName} (Código de Nobreza, Trama, etc.).`}
          </p>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 py-2">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="art-type">Tipo de Construção *</Label>
              <select
                id="art-type"
                className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                value={type}
                onChange={(e) => setType(e.target.value as any)}
                disabled={isNewVersion}
              >
                <option value="codigo_nobreza">Código de Nobreza</option>
                <option value="trama">Trama</option>
                <option value="acordo_coletivo">Acordo Coletivo</option>
                <option value="sintese_encontro">Síntese de Encontro</option>
                <option value="mapa_desafios">Mapa de Desafios</option>
                <option value="desafio_empresa">Desafio Oficial da Empresa</option>
                <option value="outro">Outra Construção</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="art-title">Título *</Label>
              <Input
                id="art-title"
                placeholder="Ex: Código de Nobreza da Liderança"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="art-content">Conteúdo / Texto da Construção</Label>
              <VoiceInputButton
                currentValue={content}
                onValueChange={setContent}
                onTranscript={(transcript) => {
                  const base = content.trim()
                  setContent(base ? `${base} ${transcript}` : transcript)
                }}
                title="Ditar conteúdo da construção (pt-BR)"
              />
            </div>
            <Textarea
              id="art-content"
              rows={6}
              placeholder="Descreva o conteúdo dos combinados, princípios da nobreza, nós da trama..."
              value={content}
              onChange={(e) => setContent(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="art-changelog">Motivo / Notas da Versão</Label>
            <Input
              id="art-changelog"
              placeholder="O que mudou ou em qual encontro/sessão foi acordado?"
              value={changelog}
              onChange={(e) => setChangelog(e.target.value)}
            />
          </div>

          <DialogFooter className="pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isSubmitting}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Salvando...
                </>
              ) : isNewVersion ? (
                'Publicar Nova Versão'
              ) : (
                'Salvar Construção'
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
