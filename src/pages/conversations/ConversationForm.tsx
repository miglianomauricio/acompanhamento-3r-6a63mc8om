import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import pb from '@/lib/pocketbase/client'
import { useAuth } from '@/hooks/use-auth'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Sparkles, Save, ArrowLeft, Loader2 } from 'lucide-react'
import { useToast } from '@/hooks/use-toast'
import { Slider } from '@/components/ui/slider'
import { Badge } from '@/components/ui/badge'

export default function ConversationForm() {
  const { id } = useParams() // either participant_id (if /new) or conversation_id
  const isNew = window.location.pathname.includes('/new')
  const participantId = isNew ? id : null
  const convId = isNew ? null : id
  const navigate = useNavigate()
  const { toast } = useToast()

  const [loading, setLoading] = useState(false)
  const [aiLoading, setAiLoading] = useState(false)
  const [rawNotes, setRawNotes] = useState('')

  const [formData, setFormData] = useState({
    date: new Date().toISOString().split('T')[0],
    duration: 60,
    format: 'video',
    synthesis: '',
    consciencia: '',
    escolha: '',
    realizacao: '',
    impacto: '',
    continuidade: '',
    confidential_notes: '',
    self_perception_index: 5,
  })

  useEffect(() => {
    if (!isNew && convId) {
      pb.collection('conversations')
        .getOne(convId)
        .then((data) => {
          setFormData({
            date: data.date ? data.date.split('T')[0] : '',
            duration: data.duration || 60,
            format: data.format || 'video',
            synthesis: data.synthesis || '',
            consciencia: data.consciencia || '',
            escolha: data.escolha || '',
            realizacao: data.realizacao || '',
            impacto: data.impacto || '',
            continuidade: data.continuidade || '',
            confidential_notes: data.confidential_notes || '',
            self_perception_index: data.self_perception_index ?? 5,
          })
        })
    }
  }, [convId, isNew])

  const handleChange = (field: string, value: any) => {
    setFormData((prev) => ({ ...prev, [field]: value }))
  }

  const handleSynthesize = async () => {
    if (!rawNotes.trim())
      return toast({ description: 'Digite anotações brutas primeiro.', variant: 'destructive' })
    setAiLoading(true)
    try {
      const res = await pb.send('/backend/v1/synthesize', {
        method: 'POST',
        body: JSON.stringify({ notes: rawNotes }),
      })
      // Map AI response to form
      setFormData((prev) => ({
        ...prev,
        consciencia: res.consciencia || prev.consciencia,
        escolha: res.escolha || prev.escolha,
        realizacao: res.realizacao || prev.realizacao,
        impacto: res.impacto || prev.impacto,
        continuidade: res.continuidade || prev.continuidade,
        synthesis: res.synthesis || res.consciencia, // Fallback synthesis
      }))
      toast({ description: 'Síntese gerada com sucesso!' })
    } catch (e) {
      console.error(e)
      toast({ description: 'Erro ao conectar com IA.', variant: 'destructive' })
    } finally {
      setAiLoading(false)
    }
  }

  const handleSave = async () => {
    setLoading(true)
    try {
      const payload = {
        ...formData,
        date: new Date(formData.date).toISOString(),
      }

      if (isNew && participantId) {
        await pb.collection('conversations').create({
          ...payload,
          participant_id: participantId,
          is_draft: false,
          is_authorized: true,
        })
        navigate(`/participants/${participantId}`)
      } else if (convId) {
        await pb.collection('conversations').update(convId, payload)
        navigate(-1)
      }
      toast({ description: 'Conversa salva com sucesso.' })
    } catch (e) {
      console.error(e)
      toast({ description: 'Erro ao salvar conversa.', variant: 'destructive' })
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="max-w-6xl mx-auto flex flex-col lg:flex-row gap-6">
      {/* Main Form */}
      <div className="flex-1 space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="icon" onClick={() => navigate(-1)}>
              <ArrowLeft className="w-5 h-5" />
            </Button>
            <h1 className="text-2xl font-serif font-bold">
              {isNew ? 'Nova Conversa' : 'Editar Conversa'}
            </h1>
          </div>
          <Button onClick={handleSave} disabled={loading}>
            {loading ? (
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            ) : (
              <Save className="w-4 h-4 mr-2" />
            )}
            Salvar
          </Button>
        </div>

        <Card>
          <CardContent className="pt-6 grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label>Data</Label>
              <Input
                type="date"
                value={formData.date}
                onChange={(e) => handleChange('date', e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label>Duração (min)</Label>
              <Input
                type="number"
                value={formData.duration}
                onChange={(e) => handleChange('duration', Number(e.target.value))}
              />
            </div>
            <div className="space-y-2">
              <Label>Formato</Label>
              <Select value={formData.format} onValueChange={(v) => handleChange('format', v)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="presencial">Presencial</SelectItem>
                  <SelectItem value="video">Vídeo</SelectItem>
                  <SelectItem value="telefone">Telefone</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Os 5 Pilares</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label className="text-primary font-bold">
                1. Revelação: O que o participante escutou e acolheu?
              </Label>
              <Textarea
                placeholder="O que o participante passou a perceber?"
                rows={3}
                value={formData.consciencia}
                onChange={(e) => handleChange('consciencia', e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label className="text-primary font-bold">
                2. Significado: O que passou a fazer sentido para ele?
              </Label>
              <Textarea
                placeholder="Que decisão ou posicionamento surgiu?"
                rows={3}
                value={formData.escolha}
                onChange={(e) => handleChange('escolha', e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label className="text-amber-600 font-bold">
                3. Experimentação: O que ele já tentou fazer?
              </Label>
              <Textarea
                placeholder="O que foi feito de concreto?"
                rows={3}
                value={formData.realizacao}
                onChange={(e) => handleChange('realizacao', e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label className="text-amber-600 font-bold">
                4. Incorporação: O que se tornou natural?
              </Label>
              <Textarea
                placeholder="O que isso produziu no negócio/cultura?"
                rows={3}
                value={formData.impacto}
                onChange={(e) => handleChange('impacto', e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label className="text-primary font-bold">5. Continuidade</Label>
              <Textarea
                placeholder="Qual o próximo passo?"
                rows={3}
                value={formData.continuidade}
                onChange={(e) => handleChange('continuidade', e.target.value)}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Índice de Percepção de Progresso</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Peça ao participante para avaliar seu próprio progresso de 0 a 10.
            </p>
            <div className="flex items-center gap-4">
              <Slider
                min={0}
                max={10}
                step={1}
                value={[formData.self_perception_index]}
                onValueChange={(v) => handleChange('self_perception_index', v[0])}
                className="flex-1"
              />
              <Badge variant="secondary" className="text-lg font-bold min-w-[3rem] justify-center">
                {formData.self_perception_index}
              </Badge>
            </div>
          </CardContent>
        </Card>

        <Card className="border-red-200 bg-red-50/30">
          <CardHeader>
            <CardTitle className="text-lg text-red-800">Anotações Confidenciais</CardTitle>
          </CardHeader>
          <CardContent>
            <Textarea
              placeholder="Visível apenas para você. Não entra nos relatórios executivos."
              rows={4}
              value={formData.confidential_notes}
              onChange={(e) => handleChange('confidential_notes', e.target.value)}
            />
          </CardContent>
        </Card>
      </div>

      {/* AI Assistant Sidebar */}
      <div className="w-full lg:w-80 shrink-0">
        <div className="sticky top-6">
          <Card className="border-amber-200 shadow-lg">
            <CardHeader className="bg-amber-50 rounded-t-xl pb-4">
              <CardTitle className="text-lg flex items-center gap-2 text-amber-800">
                <Sparkles className="w-5 h-5 text-amber-600" />
                Sintetizar com IA
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-4 space-y-4">
              <p className="text-sm text-muted-foreground">
                Cole aqui suas anotações brutas ou transcrição. O Assistente Metanoia irá preencher
                os 5 Pilares automaticamente.
              </p>
              <Textarea
                placeholder="Ex: Falamos sobre o problema da equipe de vendas. Ele percebeu que não tem dado feedback. Decidiu fazer reuniões semanais..."
                rows={10}
                className="resize-none"
                value={rawNotes}
                onChange={(e) => setRawNotes(e.target.value)}
              />
              <Button
                className="w-full bg-amber-500 hover:bg-amber-600 text-white"
                onClick={handleSynthesize}
                disabled={aiLoading || !rawNotes}
              >
                {aiLoading ? (
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                ) : (
                  <Sparkles className="w-4 h-4 mr-2" />
                )}
                Estruturar Pilares
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
