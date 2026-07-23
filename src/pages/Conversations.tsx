import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import pb from '@/lib/pocketbase/client'
import { useRealtime } from '@/hooks/use-realtime'
import { useToast } from '@/hooks/use-toast'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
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
import { Plus, Trash2, Clock, MapPin, Loader2 } from 'lucide-react'
import { format } from 'date-fns'

const formatLabels: Record<string, string> = {
  presencial: 'Presencial',
  video: 'Vídeo',
  telefone: 'Telefone',
}

export default function Conversations() {
  const { toast } = useToast()
  const [conversations, setConversations] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [deletingId, setDeletingId] = useState<string | null>(null)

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

  const handleDelete = async (id: string) => {
    setDeletingId(id)
    try {
      await pb.collection('conversations').delete(id)
      setConversations((prev) => prev.filter((c) => c.id !== id))
      toast({ description: 'Conversa apagada com sucesso.' })
    } catch (err) {
      console.error(err)
      toast({ description: 'Erro ao apagar conversa.', variant: 'destructive' })
    } finally {
      setDeletingId(null)
    }
  }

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
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="text-red-600 hover:bg-red-50 shrink-0"
                      >
                        {deletingId === conv.id ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Trash2 className="w-4 h-4" />
                        )}
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Apagar Conversa</AlertDialogTitle>
                        <AlertDialogDescription>
                          Tem certeza que deseja apagar esta conversa? Esta ação não pode ser
                          desfeita.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Cancelar</AlertDialogCancel>
                        <AlertDialogAction
                          onClick={() => handleDelete(conv.id)}
                          className="bg-red-600 hover:bg-red-700"
                        >
                          Apagar
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </div>
              </Card>
            )
          })
        )}
      </div>
    </div>
  )
}
