import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import pb from '@/lib/pocketbase/client'
import { useRealtime } from '@/hooks/use-realtime'
import { useAuth } from '@/hooks/use-auth'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { DeleteConfirmationDialog } from '@/components/DeleteConfirmationDialog'
import { canDeleteConversation } from '@/lib/delete-permissions'
import { deleteConversation } from '@/services/conversations'
import { Plus, Clock, MapPin } from 'lucide-react'
import { format } from 'date-fns'
import { useEducatorPrograms } from '@/hooks/use-educator-programs'

const formatLabels: Record<string, string> = {
  presencial: 'Presencial',
  video: 'Vídeo',
  telefone: 'Telefone',
}

export default function Conversations() {
  const { user } = useAuth()
  const educatorProgramIds = useEducatorPrograms()
  const [conversations, setConversations] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  const loadData = async () => {
    try {
      const records = await pb.collection('conversations').getFullList({
        sort: '-date',
        expand: 'participant_id',
      })
      setConversations(records)
    } catch (e) {
      console.error(e)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [])
  useRealtime('conversations', () => loadData())

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-serif font-bold text-primary">Conversas</h1>
          <p className="text-muted-foreground">Histórico de conversas com participantes</p>
        </div>
        <Button asChild>
          <Link to="/conversations/new">
            <Plus className="w-4 h-4 mr-2" /> Nova Conversa
          </Link>
        </Button>
      </div>

      <div className="grid gap-3">
        {loading ? (
          <div className="text-center py-12 text-muted-foreground">Carregando conversas...</div>
        ) : conversations.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground bg-stone-50 border rounded-lg border-dashed">
            Nenhuma conversa registrada ainda.
          </div>
        ) : (
          conversations.map((conv) => {
            const participantName = conv.expand?.participant_id?.name || 'Participante'
            return (
              <Card key={conv.id} className="p-4 hover:border-primary/50 transition-colors">
                <div className="flex items-center justify-between gap-3">
                  <Link to={`/conversations/${conv.id}`} className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-semibold text-lg group-hover:text-primary transition-colors">
                        {participantName}
                      </h3>
                      <Badge variant="secondary" className="capitalize">
                        {formatLabels[conv.format] || conv.format}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-3 text-sm text-muted-foreground mt-1 flex-wrap">
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {conv.date
                          ? format(new Date(conv.date), 'dd/MM/yyyy')
                          : 'Data não definida'}
                      </span>
                      <span className="flex items-center gap-1 capitalize">
                        <MapPin className="w-3 h-3" /> {conv.format}
                      </span>
                      {conv.duration ? (
                        <span className="flex items-center gap-1">
                          <Clock className="w-3 h-3" /> {conv.duration} min
                        </span>
                      ) : null}
                    </div>
                  </Link>
                  {canDeleteConversation(user, conv, educatorProgramIds) && (
                    <DeleteConfirmationDialog
                      title="Apagar Conversa"
                      description={
                        <>
                          Tem certeza que deseja apagar a conversa de{' '}
                          <strong>{participantName}</strong>? A síntese, transcrição, notas
                          confidenciais e compromissos vinculados também serão removidos. Esta ação
                          não pode ser desfeita.
                        </>
                      }
                      onConfirm={() => deleteConversation(conv.id)}
                      onSuccessMessage="Conversa apagada com sucesso."
                    />
                  )}
                </div>
              </Card>
            )
          })
        )}
      </div>
    </div>
  )
}
