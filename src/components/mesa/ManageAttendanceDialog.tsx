import React, { useState, useEffect } from 'react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Loader2, CheckCircle, XCircle, RotateCcw, Clock } from 'lucide-react'
import { recordSessionAttendance, getSessionAttendancesList } from '@/services/mesa-programa'
import { useToast } from '@/hooks/use-toast'
import type {
  SessionRecord,
  CohortRecord,
  SessionAttendanceRecord,
} from '@/services/educator-workplace'
import type { MesaProgramParticipantItem } from '@/services/mesa-programa'

interface ManageAttendanceDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  session: SessionRecord
  programName: string
  cohorts: CohortRecord[]
  participants: MesaProgramParticipantItem[]
  onSuccess: () => void
}

export function ManageAttendanceDialog({
  open,
  onOpenChange,
  session,
  programName,
  cohorts,
  participants,
  onSuccess,
}: ManageAttendanceDialogProps) {
  const { toast } = useToast()
  const [loading, setLoading] = useState(false)
  const [attendances, setAttendances] = useState<SessionAttendanceRecord[]>([])
  const [savingParticipantId, setSavingParticipantId] = useState<string | null>(null)

  // Estado para adicionar participante externo/reposição
  const [showAddReposicao, setShowAddReposicao] = useState(false)
  const [selectedParticipantId, setSelectedParticipantId] = useState('')
  const [originCohortId, setOriginCohortId] = useState('')
  const [reposicaoNotes, setReposicaoNotes] = useState('')
  const [isSubmittingReposicao, setIsSubmittingReposicao] = useState(false)

  // Carrega presenças gravadas
  const loadAttendances = async () => {
    setLoading(true)
    try {
      const list = await getSessionAttendancesList(session.id)
      setAttendances(list)
    } catch (err: any) {
      console.error('Erro ao carregar presenças:', err)
      toast({
        title: 'Erro ao carregar presenças',
        description: err?.message,
        variant: 'destructive',
      })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (open && session?.id) {
      loadAttendances()
    }
  }, [open, session?.id])

  // Mapa de presenças já registradas por participant_id
  const attendanceMap = new Map<string, SessionAttendanceRecord>()
  for (const att of attendances) {
    attendanceMap.set(att.participant_id, att)
  }

  // Ação rápida de marcar presença/falta/reposição
  const handleUpdateStatus = async (
    participantId: string,
    status: 'confirmado' | 'presente' | 'ausente' | 'reposicao',
    isReposicao = false,
  ) => {
    setSavingParticipantId(participantId)
    try {
      await recordSessionAttendance({
        sessionId: session.id,
        participantId,
        status,
        isReposicao: isReposicao || status === 'reposicao',
      })
      await loadAttendances()
      toast({
        title: 'Presença atualizada',
        description: `Status alterado para ${status}.`,
      })
      onSuccess()
    } catch (err: any) {
      console.error('Erro ao registrar presença:', err)
      toast({
        title: 'Falha ao atualizar',
        description: err?.message || 'Erro ao registrar presença.',
        variant: 'destructive',
      })
    } finally {
      setSavingParticipantId(null)
    }
  }

  // Registrar Reposição vinda de outra turma
  const handleAddReposicao = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedParticipantId) {
      toast({
        title: 'Selecione o participante',
        description: 'Escolha qual líder está realizando a reposição.',
        variant: 'destructive',
      })
      return
    }

    setIsSubmittingReposicao(true)
    try {
      await recordSessionAttendance({
        sessionId: session.id,
        participantId: selectedParticipantId,
        status: 'reposicao',
        isReposicao: true,
        originCohortId: originCohortId || undefined,
        notes: reposicaoNotes.trim() || undefined,
      })

      toast({
        title: 'Reposição registrada com sucesso',
        description: 'O líder foi registrado como reposição nesta sessão.',
      })
      setShowAddReposicao(false)
      setSelectedParticipantId('')
      setOriginCohortId('')
      setReposicaoNotes('')
      await loadAttendances()
      onSuccess()
    } catch (err: any) {
      console.error('Erro ao registrar reposição:', err)
      toast({
        title: 'Falha ao registrar reposição',
        description: err?.message,
        variant: 'destructive',
      })
    } finally {
      setIsSubmittingReposicao(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[700px] max-h-[85vh] flex flex-col">
        <DialogHeader>
          <div className="flex items-center justify-between pr-6">
            <DialogTitle className="text-xl font-serif">Presenças e Reposições</DialogTitle>
            <Badge variant="outline" className="text-xs">
              {session.modality}
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            Encontro: <strong>{session.title}</strong> — {programName}
            {session.date && ` (${session.date.substring(0, 10)})`}
          </p>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto py-2 space-y-4">
          {/* Botão de adicionar reposição */}
          <div className="flex items-center justify-between p-3 rounded-lg bg-amber-50/60 border border-amber-200/70">
            <div>
              <p className="text-xs font-semibold text-amber-900">
                Reposição de Outra Turma / Ciclo
              </p>
              <p className="text-xs text-amber-700">
                Líder que faltou em outra turma e está repondo o conteúdo neste encontro.
              </p>
            </div>
            <Button
              size="sm"
              variant={showAddReposicao ? 'ghost' : 'outline'}
              className="border-amber-300 hover:bg-amber-100/70 text-xs"
              onClick={() => setShowAddReposicao(!showAddReposicao)}
            >
              <RotateCcw className="w-3.5 h-3.5 mr-1 text-amber-800" />
              {showAddReposicao ? 'Fechar Reposição' : 'Registrar Reposição'}
            </Button>
          </div>

          {/* Formulário de adicionar reposição */}
          {showAddReposicao && (
            <form
              onSubmit={handleAddReposicao}
              className="p-3.5 rounded-lg border border-border bg-card space-y-3 shadow-xs"
            >
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Dados da Reposição
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label htmlFor="reposicao-participant" className="text-xs">
                    Líder / Participante *
                  </Label>
                  <select
                    id="reposicao-participant"
                    className="w-full h-9 px-2.5 rounded-md border border-input bg-background text-xs"
                    value={selectedParticipantId}
                    onChange={(e) => setSelectedParticipantId(e.target.value)}
                    required
                  >
                    <option value="">Selecione o líder...</option>
                    {participants.map((p) => (
                      <option key={p.participantId} value={p.participantId}>
                        {p.name} {p.companyName ? `(${p.companyName})` : ''}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <Label htmlFor="reposicao-origin" className="text-xs">
                    Turma de Origem (opcional)
                  </Label>
                  <select
                    id="reposicao-origin"
                    className="w-full h-9 px-2.5 rounded-md border border-input bg-background text-xs"
                    value={originCohortId}
                    onChange={(e) => setOriginCohortId(e.target.value)}
                  >
                    <option value="">(Não informada / Outra turma)</option>
                    {cohorts.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <Label htmlFor="reposicao-notes" className="text-xs">
                  Observações pedagógicas da reposição
                </Label>
                <Textarea
                  id="reposicao-notes"
                  rows={2}
                  className="text-xs"
                  placeholder="Ex: Repondo Encontro 2 perdido por motivo de viagem corporativa"
                  value={reposicaoNotes}
                  onChange={(e) => setReposicaoNotes(e.target.value)}
                />
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="text-xs"
                  onClick={() => setShowAddReposicao(false)}
                >
                  Cancelar
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={isSubmittingReposicao}
                  className="text-xs bg-amber-700 hover:bg-amber-800 text-white"
                >
                  {isSubmittingReposicao ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" />
                      Gravando...
                    </>
                  ) : (
                    'Confirmar Reposição'
                  )}
                </Button>
              </div>
            </form>
          )}

          {/* Lista de participantes para marcar presença */}
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Participantes do Programa ({participants.length})
            </p>

            {loading ? (
              <div className="py-8 text-center text-sm text-muted-foreground flex items-center justify-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
                Carregando lista de presença...
              </div>
            ) : participants.length === 0 ? (
              <div className="p-4 text-center text-sm text-muted-foreground border border-dashed rounded-lg">
                Nenhum participante vinculado a este programa ainda.
              </div>
            ) : (
              <div className="divide-y divide-border/60 border rounded-lg overflow-hidden bg-card">
                {participants.map((p) => {
                  const record = attendanceMap.get(p.participantId)
                  const currentStatus = record?.status
                  const isRep = record?.is_reposicao || currentStatus === 'reposicao'
                  const isBusy = savingParticipantId === p.participantId

                  return (
                    <div
                      key={p.participantId}
                      className="p-3 flex items-center justify-between gap-3 hover:bg-muted/30 transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-medium text-foreground truncate">{p.name}</p>
                          {isRep && (
                            <Badge className="bg-amber-600 text-white text-[10px] py-0 px-1.5 hover:bg-amber-700">
                              Reposição
                            </Badge>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground truncate">
                          {p.role || 'Líder'} {p.companyName ? `• ${p.companyName}` : ''}
                        </p>
                      </div>

                      {/* Botões de Ação de Presença */}
                      <div className="flex items-center gap-1.5 shrink-0">
                        {isBusy ? (
                          <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
                        ) : (
                          <>
                            <Button
                              type="button"
                              size="sm"
                              variant={currentStatus === 'presente' ? 'default' : 'outline'}
                              className={`h-7 px-2 text-xs gap-1 ${
                                currentStatus === 'presente'
                                  ? 'bg-emerald-700 hover:bg-emerald-800 text-white'
                                  : 'hover:bg-emerald-50 hover:text-emerald-700'
                              }`}
                              onClick={() => handleUpdateStatus(p.participantId, 'presente')}
                            >
                              <CheckCircle className="w-3.5 h-3.5" />
                              Presente
                            </Button>

                            <Button
                              type="button"
                              size="sm"
                              variant={currentStatus === 'ausente' ? 'default' : 'outline'}
                              className={`h-7 px-2 text-xs gap-1 ${
                                currentStatus === 'ausente'
                                  ? 'bg-rose-700 hover:bg-rose-800 text-white'
                                  : 'hover:bg-rose-50 hover:text-rose-700'
                              }`}
                              onClick={() => handleUpdateStatus(p.participantId, 'ausente')}
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              Ausente
                            </Button>

                            <Button
                              type="button"
                              size="sm"
                              variant={currentStatus === 'confirmado' ? 'default' : 'outline'}
                              className={`h-7 px-2 text-xs gap-1 ${
                                currentStatus === 'confirmado'
                                  ? 'bg-sky-700 hover:bg-sky-800 text-white'
                                  : 'hover:bg-sky-50 hover:text-sky-700'
                              }`}
                              onClick={() => handleUpdateStatus(p.participantId, 'confirmado')}
                            >
                              <Clock className="w-3.5 h-3.5" />
                              Confirmado
                            </Button>

                            <Button
                              type="button"
                              size="sm"
                              variant={isRep ? 'default' : 'outline'}
                              className={`h-7 px-2 text-xs gap-1 ${
                                isRep
                                  ? 'bg-amber-700 hover:bg-amber-800 text-white'
                                  : 'hover:bg-amber-50 hover:text-amber-800'
                              }`}
                              onClick={() => handleUpdateStatus(p.participantId, 'reposicao', true)}
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                              Reposição
                            </Button>
                          </>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </div>

        <DialogFooter className="pt-2 border-t">
          <Button type="button" variant="outline" size="sm" onClick={() => onOpenChange(false)}>
            Fechar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
