import { useEffect, useState, useRef } from 'react'
import { useParams, useNavigate, useLocation } from 'react-router-dom'
import pb from '@/lib/pocketbase/client'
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
import { Sparkles, Save, ArrowLeft, Loader2, FileText, X, User } from 'lucide-react'
import { useToast } from '@/hooks/use-toast'
import { Slider } from '@/components/ui/slider'
import { Badge } from '@/components/ui/badge'

const ACCEPTED_EXTS = ['.txt', '.pdf', '.docx']
const MAX_FILE_SIZE = 10 * 1024 * 1024

async function extractFileText(file: File): Promise<string> {
  const ext = file.name.split('.').pop()?.toLowerCase()
  if (ext === 'txt') return await file.text()
  const raw = await file.text()
  if (ext === 'pdf') {
    const tjMatches = raw.match(/\(([^)]*)\)\s*Tj/g) || []
    const tjText = tjMatches.map((m) => m.slice(1, m.lastIndexOf(')'))).join(' ')
    if (tjText.length > 50) return tjText
  }
  return (
    raw
      // eslint-disable-next-line no-control-regex
      .replace(/[^\u0009\u000A\u000D\u0020-\u007E\u00A0-\uFFFF]/g, '')
      .replace(/[^\S\r\n]{3,}/g, ' ')
      .trim()
  )
}

export default function ConversationForm() {
  const { id } = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const { toast } = useToast()
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Determine if this is a new conversation: /conversations/new or /participants/:id/conversations/new
  const isParticipantNew =
    location.pathname.includes('/participants/') && location.pathname.includes('/conversations/new')
  const isGenericNew = location.pathname === '/conversations/new'
  const isNew = isParticipantNew || isGenericNew
  const urlParticipantId = isParticipantNew ? id : null
  const convId = isNew ? null : id

  const [selectedParticipantId, setSelectedParticipantId] = useState<string>(urlParticipantId || '')
  const [participantsList, setParticipantsList] = useState<any[]>([])
  const [loadingParticipants, setLoadingParticipants] = useState(false)

  const [loading, setLoading] = useState(false)
  const [aiLoading, setAiLoading] = useState(false)
  const [rawNotes, setRawNotes] = useState('')
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [existingFile, setExistingFile] = useState('')
  const [fileError, setFileError] = useState('')
  const [processingTranscription, setProcessingTranscription] = useState(false)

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
    realizacoes: '',
    resultados: '',
    regiao_de_lucro: '',
  })

  // Load participants list for selector
  useEffect(() => {
    setLoadingParticipants(true)
    pb.collection('participants')
      .getFullList({
        sort: 'name',
        expand: 'program_id',
      })
      .then((records) => {
        setParticipantsList(records)
      })
      .catch((err) => {
        console.error('Error loading participants', err)
      })
      .finally(() => {
        setLoadingParticipants(false)
      })
  }, [])

  useEffect(() => {
    if (urlParticipantId) {
      setSelectedParticipantId(urlParticipantId)
    }
  }, [urlParticipantId])

  useEffect(() => {
    if (!isNew && convId) {
      pb.collection('conversations')
        .getOne(convId, { expand: 'participant_id' })
        .then((data) => {
          setSelectedParticipantId(data.participant_id || '')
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
            realizacoes: data.realizacoes || '',
            resultados: data.resultados || '',
            regiao_de_lucro: data.regiao_de_lucro || '',
          })
          if (data.transcricao_file) setExistingFile(data.transcricao_file)
        })
    }
  }, [convId, isNew])

  const handleChange = (field: string, value: any) => {
    setFormData((prev) => ({ ...prev, [field]: value }))
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    setFileError('')
    if (!file) {
      setSelectedFile(null)
      return
    }
    const ext = '.' + (file.name.split('.').pop() || '').toLowerCase()
    if (!ACCEPTED_EXTS.includes(ext)) {
      setFileError('Formato não suportado. Use .txt, .pdf ou .docx.')
      setSelectedFile(null)
      return
    }
    if (file.size > MAX_FILE_SIZE) {
      setFileError('Arquivo muito grande. Máximo 10MB.')
      setSelectedFile(null)
      return
    }
    setSelectedFile(file)
    setExistingFile('')
  }

  const clearFile = () => {
    setSelectedFile(null)
    setFileError('')
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const handleProcessTranscription = async () => {
    if (!selectedFile) return
    setProcessingTranscription(true)
    setFileError('')
    try {
      const text = await extractFileText(selectedFile)
      if (!text || text.trim().length < 10) {
        setFileError('Não foi possível extrair texto do arquivo. Tente um arquivo .txt.')
        return
      }
      const maxChars = 15000
      const truncated = text.length > maxChars ? text.substring(0, maxChars) : text
      const res = await pb.send('/backend/v1/process-transcription', {
        method: 'POST',
        body: JSON.stringify({ text: truncated, filename: selectedFile.name }),
      })
      if (
        window.confirm(
          'A IA gerou sugestões para os campos. Deseja aplicá-las? Isso substituirá o conteúdo atual.',
        )
      ) {
        setFormData((prev) => ({
          ...prev,
          consciencia: res.consciencia || prev.consciencia,
          escolha: res.escolha || prev.escolha,
          realizacao: res.realizacao || prev.realizacao,
          impacto: res.impacto || prev.impacto,
          continuidade: res.continuidade || prev.continuidade,
          realizacoes: res.realizacoes || prev.realizacoes,
          resultados: res.resultados || prev.resultados,
          regiao_de_lucro: res.regiao_de_lucro || prev.regiao_de_lucro,
        }))
        toast({ description: 'Sugestões aplicadas! Revise antes de salvar.' })
      }
    } catch (e) {
      console.error(e)
      setFileError('Erro ao processar transcrição. Tente novamente.')
    } finally {
      setProcessingTranscription(false)
    }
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
      setFormData((prev) => ({
        ...prev,
        consciencia: res.consciencia || prev.consciencia,
        escolha: res.escolha || prev.escolha,
        realizacao: res.realizacao || prev.realizacao,
        impacto: res.impacto || prev.impacto,
        continuidade: res.continuidade || prev.continuidade,
        realizacoes: res.realizacoes || prev.realizacoes,
        resultados: res.resultados || prev.resultados,
        regiao_de_lucro: res.regiao_de_lucro || prev.regiao_de_lucro,
        synthesis: res.synthesis || res.consciencia,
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
    if (!selectedParticipantId) {
      return toast({
        description: 'Selecione um participante antes de salvar a conversa.',
        variant: 'destructive',
      })
    }
    setLoading(true)
    try {
      const payload: any = {
        ...formData,
        participant_id: selectedParticipantId,
        date: new Date(formData.date).toISOString(),
      }
      if (selectedFile) {
        payload.transcricao_file = selectedFile
      }
      if (isNew) {
        await pb.collection('conversations').create({
          ...payload,
          is_draft: false,
          is_authorized: true,
        })
        navigate(`/participants/${selectedParticipantId}`)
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
          <CardHeader className="pb-3">
            <CardTitle className="text-lg flex items-center gap-2">
              <User className="w-5 h-5 text-primary" /> Informações Gerais
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label className="font-semibold">Participante *</Label>
              <Select
                value={selectedParticipantId}
                onValueChange={(val) => setSelectedParticipantId(val)}
                disabled={!isNew && !!convId}
              >
                <SelectTrigger className="w-full">
                  <SelectValue
                    placeholder={
                      loadingParticipants
                        ? 'Carregando participantes...'
                        : 'Selecione o participante'
                    }
                  />
                </SelectTrigger>
                <SelectContent>
                  {participantsList.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      <span className="font-medium">{p.name}</span>
                      {p.company ? ` (${p.company}${p.role ? ` - ${p.role}` : ''})` : ''}
                      {p.expand?.program_id?.name ? ` • ${p.expand.program_id.name}` : ''}
                    </SelectItem>
                  ))}
                  {participantsList.length === 0 && !loadingParticipants && (
                    <SelectItem value="_empty" disabled>
                      Nenhum participante encontrado
                    </SelectItem>
                  )}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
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
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Prosa</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label className="text-primary font-bold">
                Revelação: O que o participante escutou e acolheu?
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
                Significação: O que passou a fazer sentido para ele?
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
                Experimentação: O que ele já tentou fazer?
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
                Incorporação: O que se tornou natural?
              </Label>
              <Textarea
                placeholder="O que isso produziu no negócio/cultura?"
                rows={3}
                value={formData.impacto}
                onChange={(e) => handleChange('impacto', e.target.value)}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">3R</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label className="font-bold">Realizações</Label>
              <Textarea
                placeholder="O que foi realizado?"
                rows={3}
                value={formData.realizacoes}
                onChange={(e) => handleChange('realizacoes', e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label className="font-bold">Resultados</Label>
              <Textarea
                placeholder="Quais os resultados obtidos?"
                rows={3}
                value={formData.resultados}
                onChange={(e) => handleChange('resultados', e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label className="font-bold">Região de Lucro</Label>
              <Textarea
                placeholder="Qual a região de lucro identificada?"
                rows={3}
                value={formData.regiao_de_lucro}
                onChange={(e) => handleChange('regiao_de_lucro', e.target.value)}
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

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Continuidade</CardTitle>
          </CardHeader>
          <CardContent>
            <Textarea
              placeholder="Qual o próximo passo?"
              rows={3}
              value={formData.continuidade}
              onChange={(e) => handleChange('continuidade', e.target.value)}
            />
          </CardContent>
        </Card>

        <Card className="border-red-200 bg-red-50/30">
          <CardHeader>
            <CardTitle className="text-lg text-red-800">Anotações Confidenciais</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <Textarea
              placeholder="Visível apenas para você. Não entra nos relatórios executivos."
              rows={4}
              value={formData.confidential_notes}
              onChange={(e) => handleChange('confidential_notes', e.target.value)}
            />
            <div className="space-y-3 pt-4 border-t">
              <Label className="font-medium">Enviar transcrição de reunião</Label>
              <p className="text-xs text-muted-foreground">
                Aceita .txt, .pdf ou .docx (máx. 10MB). A IA extrairá pontos-chave para preencher os
                campos.
              </p>
              <Input
                ref={fileInputRef}
                type="file"
                accept=".txt,.pdf,.docx"
                onChange={handleFileChange}
              />
              {fileError && <p className="text-sm text-red-500">{fileError}</p>}
              {existingFile && !selectedFile && (
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <FileText className="w-4 h-4 shrink-0" />
                  <span className="truncate">Arquivo atual: {existingFile}</span>
                </div>
              )}
              {selectedFile && (
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <FileText className="w-4 h-4 shrink-0 text-muted-foreground" />
                    <span className="text-sm truncate">{selectedFile.name}</span>
                  </div>
                  <div className="flex gap-2 shrink-0">
                    <Button variant="ghost" size="sm" onClick={clearFile}>
                      <X className="w-4 h-4" />
                    </Button>
                    <Button
                      onClick={handleProcessTranscription}
                      disabled={processingTranscription}
                      size="sm"
                      className="bg-amber-500 hover:bg-amber-600 text-white"
                    >
                      {processingTranscription ? (
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      ) : (
                        <Sparkles className="w-4 h-4 mr-2" />
                      )}
                      Processar Transcrição com IA
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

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
                os campos automaticamente.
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
                Estruturar Campos
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
