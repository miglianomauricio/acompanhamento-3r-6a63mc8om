import { useEffect, useState, useRef } from 'react'
import { useParams, useNavigate, useLocation } from 'react-router-dom'
import pb from '@/lib/pocketbase/client'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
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
import {
  Sparkles,
  Save,
  ArrowLeft,
  Loader2,
  FileText,
  X,
  User,
  Upload,
  CheckCircle2,
  AlertCircle,
  FileUp,
  RotateCcw,
  Sliders,
  Check,
  Gauge,
} from 'lucide-react'
import { VoiceInputButton } from '@/components/VoiceInputButton'
import { useAuth } from '@/hooks/use-auth'
import { useEducatorPrograms } from '@/hooks/use-educator-programs'
import { useToast } from '@/hooks/use-toast'
import { Slider } from '@/components/ui/slider'
import { Badge } from '@/components/ui/badge'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { processTranscription } from '@/services/conversations'
import { isAltaPotenciaProgram, displayProgramName, isMetanoiaProgram } from '@/lib/program-utils'
import { getPrograms } from '@/services/programs'
import { AltaPotenciaSpeedometer } from '@/components/AltaPotenciaSpeedometer'
import { ClientContextCard, ClientContextParticipant } from '@/components/ClientContextCard'
import { DeepeningQuestionsPopover } from '@/components/conversations/DeepeningQuestionsPopover'
import { ConversationContentCascadeSelector } from '@/components/conversations/ConversationContentCascadeSelector'
import {
  getParticipantDeepenContents,
  appendParticipantDeepenContents,
} from '@/services/participant-deepen'

const ACCEPTED_EXTS = ['.txt', '.docx']
const MAX_FILE_SIZE = 10 * 1024 * 1024 // 10MB

/**
 * Robust extraction of text from .txt and .docx (and fallback text files).
 * For .docx (which is a ZIP package containing word/document.xml), we parse the XML chunks or readable strings.
 */
async function extractFileText(file: File): Promise<string> {
  const ext = file.name.split('.').pop()?.toLowerCase()
  if (ext === 'txt') {
    return await file.text()
  }

  // Handle docx / binary archives or other text files
  const arrayBuffer = await file.arrayBuffer()
  const bytes = new Uint8Array(arrayBuffer)
  const decoder = new TextDecoder('utf-8', { fatal: false })
  const rawString = decoder.decode(bytes)

  // If docx, extract text between <w:t> or <w:t ...> tags if found in document.xml payload
  if (rawString.includes('<w:t') || rawString.includes('</w:t>')) {
    const wtMatches = rawString.match(/<w:t[^>]*>([\s\S]*?)<\/w:t>/g)
    if (wtMatches && wtMatches.length > 0) {
      const extracted = wtMatches
        .map((tag) => tag.replace(/<[^>]+>/g, ''))
        .filter((t) => t.trim().length > 0)
        .join(' ')
      if (extracted.trim().length > 20) {
        return extracted.replace(/\s+/g, ' ').trim()
      }
    }
  }

  // Fallback cleaner for printable characters without regex control chars
  const chars: string[] = []
  for (let i = 0; i < rawString.length; i++) {
    const code = rawString.charCodeAt(i)
    // Keep tab (9), newline (10), carriage return (13), and standard printable / unicode chars >= 32 (except 127)
    if (code === 9 || code === 10 || code === 13 || (code >= 32 && code !== 127)) {
      chars.push(rawString[i])
    } else {
      chars.push(' ')
    }
  }

  return chars
    .join('')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n\s*\n\s*\n/g, '\n\n')
    .trim()
}

export default function ConversationForm() {
  const { id } = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const { user } = useAuth()
  const educatorProgramIds = useEducatorPrograms()
  const { toast } = useToast()
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Determine if this is a new conversation: /conversations/new or /participants/:id/conversations/new
  const queryParams = new URLSearchParams(location.search)
  const queryParticipant = queryParams.get('participant')

  const isParticipantNew =
    location.pathname.includes('/participants/') && location.pathname.includes('/conversations/new')
  const isGenericNew = location.pathname === '/conversations/new'
  const isNew = isParticipantNew || isGenericNew
  const urlParticipantId = isParticipantNew ? id : isGenericNew ? queryParticipant : null
  const convId = isNew ? null : id

  const [selectedParticipantId, setSelectedParticipantId] = useState<string>(urlParticipantId || '')
  const [selectedParticipantData, setSelectedParticipantData] =
    useState<ClientContextParticipant | null>(null)
  const [participantsList, setParticipantsList] = useState<any[]>([])
  const [loadingParticipants, setLoadingParticipants] = useState(false)
  const [programs, setPrograms] = useState<any[]>([])
  const [selectedProgramId, setSelectedProgramId] = useState<string>('')

  // Selected content IDs to be made available for participant from this conversation
  const [selectedConversationContentIds, setSelectedConversationContentIds] = useState<string[]>([])
  const [alreadyLinkedDeepenIds, setAlreadyLinkedDeepenIds] = useState<string[]>([])

  // Identify if selected participant belongs to METANOIA ALTA POTÊNCIA
  const selectedParticipant =
    selectedParticipantData || participantsList.find((p) => p.id === selectedParticipantId)
  const isSelectedAltaPotencia = isAltaPotenciaProgram(
    selectedParticipant?.expand?.program_id?.name || selectedParticipant?.program_name,
  )

  const [loading, setLoading] = useState(false)
  const [transcriptionText, setTranscriptionText] = useState('')
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [existingFile, setExistingFile] = useState('')
  const [fileError, setFileError] = useState('')
  const [processingTranscription, setProcessingTranscription] = useState(false)
  const [lastProcessedSuccess, setLastProcessedSuccess] = useState(false)

  const [formData, setFormData] = useState<{
    date: string
    future_date: string
    duration: number
    format: string
    status: string
    synthesis: string
    consciencia: string
    escolha: string
    realizacao: string
    impacto: string
    continuidade: string
    confidential_notes: string
    self_perception_index: number | null
    realizacoes: string
    resultados: string
    regiao_de_lucro: string
  }>({
    date: new Date().toISOString().split('T')[0],
    future_date: '',
    duration: 60,
    format: 'video',
    status: 'realizada',
    synthesis: '',
    consciencia: '',
    escolha: '',
    realizacao: '',
    impacto: '',
    continuidade: '',
    confidential_notes: '',
    self_perception_index: null,
    realizacoes: '',
    resultados: '',
    regiao_de_lucro: '',
  })

  // Load programs list (filtered by educator programs if educator)
  useEffect(() => {
    getPrograms()
      .then((progs) => {
        const metanoiaProgs = progs.filter((p) => isMetanoiaProgram(p.name))
        const available =
          user?.role === 'educador'
            ? metanoiaProgs.filter((p) => educatorProgramIds.includes(p.id))
            : metanoiaProgs
        setPrograms(available)

        // Pre-select program for educator with a single program
        if (available.length === 1 && !selectedProgramId) {
          setSelectedProgramId(available[0].id)
        }
      })
      .catch((err) => {
        console.error('Error fetching programs for conversation form', err)
      })
  }, [user?.role, educatorProgramIds])

  // Load participants list for selector (filtered by selected program if chosen, or educator programs if educator)
  useEffect(() => {
    setLoadingParticipants(true)
    let participantFilter = ''

    if (selectedProgramId && selectedProgramId !== 'all') {
      participantFilter = `program_id = "${selectedProgramId}"`
    } else if (user?.role === 'educador') {
      if (educatorProgramIds.length === 0) {
        setParticipantsList([])
        setLoadingParticipants(false)
        return
      }
      participantFilter = educatorProgramIds.map((pId) => `program_id = "${pId}"`).join(' || ')
    }

    pb.collection('participants')
      .getFullList({
        sort: 'name',
        filter: participantFilter,
        expand: 'program_id',
      })
      .then((records) => {
        setParticipantsList(records)

        // If currently selected participant is not in filtered records and we are creating new, reset selection
        if (selectedParticipantId && !records.some((r) => r.id === selectedParticipantId)) {
          // If we had a preselected urlParticipantId, check permission
          if (urlParticipantId && user?.role === 'educador') {
            toast({
              title: 'Acesso Restrito',
              description:
                'Você não tem permissão para adicionar conversas para clientes deste programa.',
              variant: 'destructive',
            })
          }
          setSelectedParticipantId('')
        }
      })
      .catch((err) => {
        console.error('Error loading participants', err)
      })
      .finally(() => {
        setLoadingParticipants(false)
      })
  }, [user?.role, educatorProgramIds, selectedProgramId, urlParticipantId])

  useEffect(() => {
    if (urlParticipantId) {
      setSelectedParticipantId(urlParticipantId)
    }
  }, [urlParticipantId])

  // Dedicated effect to fetch full participant data whenever selectedParticipantId changes
  useEffect(() => {
    if (!selectedParticipantId) {
      setSelectedParticipantData(null)
      setAlreadyLinkedDeepenIds([])
      return
    }

    let isMounted = true
    pb.collection('participants')
      .getOne(selectedParticipantId, { expand: 'program_id,educador_id' })
      .then((p: any) => {
        if (!isMounted) return
        setSelectedParticipantData(p)
        if (p.program_id && !selectedProgramId) {
          setSelectedProgramId(p.program_id)
        }
      })
      .catch((err) => {
        console.error('Error fetching participant data for header:', err)
        const fallback = participantsList.find((p) => p.id === selectedParticipantId)
        if (isMounted && fallback) {
          setSelectedParticipantData(fallback)
        }
      })

    // Carregar conteúdos já vinculados para marcar no seletor
    getParticipantDeepenContents(selectedParticipantId)
      .then((records) => {
        if (isMounted) {
          setAlreadyLinkedDeepenIds(records.map((r) => r.content_id))
        }
      })
      .catch((err) => {
        console.error('Erro ao buscar conteúdos vinculados do participante:', err)
      })

    return () => {
      isMounted = false
    }
  }, [selectedParticipantId, participantsList, selectedProgramId])

  useEffect(() => {
    if (!isNew && convId) {
      pb.collection('conversations')
        .getOne(convId, { expand: 'participant_id' })
        .then((data) => {
          const pProgId = data.expand?.participant_id?.program_id
          if (user?.role === 'educador' && pProgId && !educatorProgramIds.includes(pProgId)) {
            toast({
              title: 'Acesso Restrito',
              description: 'Você não tem permissão para editar conversas deste programa.',
              variant: 'destructive',
            })
            navigate('/conversations')
            return
          }
          setSelectedParticipantId(data.participant_id || '')
          if (data.expand?.participant_id?.program_id) {
            setSelectedProgramId(data.expand.participant_id.program_id)
          }
          setFormData({
            date: data.date ? data.date.split('T')[0] : '',
            future_date: data.future_date ? data.future_date.split('T')[0] : '',
            duration: data.duration || 60,
            format: data.format || 'video',
            status: data.status || 'realizada',
            synthesis: data.synthesis || '',
            consciencia: data.consciencia || '',
            escolha: data.escolha || '',
            realizacao: data.realizacao || '',
            impacto: data.impacto || '',
            continuidade: data.continuidade || '',
            confidential_notes: data.confidential_notes || '',
            self_perception_index:
              typeof data.self_perception_index === 'number' ? data.self_perception_index : null,
            realizacoes: data.realizacoes || '',
            resultados: data.resultados || '',
            regiao_de_lucro: data.regiao_de_lucro || '',
          })
          if (data.transcricao_file) setExistingFile(data.transcricao_file)
        })
        .catch((err) => {
          console.error('Error loading conversation', err)
          toast({
            description: 'Não foi possível carregar a conversa.',
            variant: 'destructive',
          })
        })
    }
  }, [convId, isNew, toast, user?.role, educatorProgramIds, navigate])

  const handleChange = (field: string, value: any) => {
    setFormData((prev) => ({ ...prev, [field]: value }))
  }

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    setFileError('')
    if (!file) {
      setSelectedFile(null)
      return
    }
    const ext = '.' + (file.name.split('.').pop() || '').toLowerCase()
    if (!ACCEPTED_EXTS.includes(ext)) {
      setFileError('Formato não suportado. Por favor, envie um arquivo .txt ou .docx.')
      setSelectedFile(null)
      if (fileInputRef.current) fileInputRef.current.value = ''
      return
    }
    if (file.size > MAX_FILE_SIZE) {
      setFileError('Arquivo muito grande. O limite máximo é de 10MB.')
      setSelectedFile(null)
      if (fileInputRef.current) fileInputRef.current.value = ''
      return
    }
    setSelectedFile(file)
    setExistingFile('')

    // Automatically read and put text into textarea for preview and editing
    try {
      const extracted = await extractFileText(file)
      if (extracted && extracted.trim().length > 0) {
        setTranscriptionText(extracted)
        toast({
          description: `Texto do arquivo "${file.name}" carregado na área de transcrição.`,
        })
      }
    } catch (err) {
      console.warn('Could not pre-extract text from file:', err)
    }
  }

  const clearFile = () => {
    setSelectedFile(null)
    setFileError('')
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const handleProcessTranscription = async () => {
    let textToProcess = transcriptionText.trim()
    setFileError('')

    if (!textToProcess && selectedFile) {
      try {
        textToProcess = await extractFileText(selectedFile)
      } catch (err) {
        console.error('Error extracting text from file', err)
      }
    }

    if (!textToProcess || textToProcess.length < 15) {
      setFileError(
        'Cole a transcrição do Google Meet ou faça o upload de um arquivo .txt / .docx com conteúdo.',
      )
      toast({
        description:
          'Informe o texto da transcrição ou selecione um arquivo válido antes de processar.',
        variant: 'destructive',
      })
      return
    }

    setProcessingTranscription(true)
    setLastProcessedSuccess(false)

    try {
      const maxChars = 35000
      const truncated =
        textToProcess.length > maxChars ? textToProcess.substring(0, maxChars) : textToProcess

      const res = await processTranscription(
        truncated,
        selectedFile?.name || 'transcricao-google-meet.txt',
        selectedParticipantId || undefined,
      )

      // Auto-fill the form fields while leaving them fully editable
      setFormData((prev) => ({
        ...prev,
        consciencia: res.consciencia ?? prev.consciencia,
        escolha: res.escolha ?? prev.escolha,
        realizacao: res.realizacao ?? prev.realizacao,
        impacto: res.impacto ?? prev.impacto,
        realizacoes: res.realizacoes ?? prev.realizacoes,
        resultados: res.resultados ?? prev.resultados,
        regiao_de_lucro: res.regiao_de_lucro ?? prev.regiao_de_lucro,
        self_perception_index:
          typeof res.self_perception_index === 'number'
            ? res.self_perception_index
            : prev.self_perception_index,
        continuidade: res.continuidade ?? prev.continuidade,
        synthesis: res.synthesis || res.consciencia || prev.synthesis,
      }))

      setLastProcessedSuccess(true)
      toast({
        title: 'Transcrição processada com sucesso!',
        description: 'Campos preenchidos pela IA. Revise antes de salvar.',
      })
    } catch (e: any) {
      console.error(e)
      const msg = e?.message || 'Falha ao processar transcrição com IA. Tente novamente.'
      setFileError(msg)
      toast({
        title: 'Erro no processamento',
        description: msg,
        variant: 'destructive',
      })
    } finally {
      setProcessingTranscription(false)
    }
  }

  const handleSave = async () => {
    if (!selectedParticipantId) {
      return toast({
        description: 'Selecione um cliente antes de salvar a conversa.',
        variant: 'destructive',
      })
    }
    setLoading(true)
    try {
      const isFutureMode = formData.status === 'agendada'
      const effectiveDate =
        isFutureMode && formData.future_date ? formData.future_date : formData.date

      const payload: any = {
        ...formData,
        participant_id: selectedParticipantId,
        program_id:
          selectedProgramId && selectedProgramId !== 'all' ? selectedProgramId : undefined,
        date: effectiveDate
          ? effectiveDate.includes('T')
            ? effectiveDate
            : `${effectiveDate} 12:00:00.000Z`
          : new Date().toISOString(),
        future_date: formData.future_date
          ? formData.future_date.includes('T')
            ? formData.future_date
            : `${formData.future_date} 12:00:00.000Z`
          : null,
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
      } else if (convId) {
        await pb.collection('conversations').update(convId, payload)
      }

      // Sincronizar conteúdos selecionados nesta conversa para o cliente (somar aos já existentes)
      if (selectedConversationContentIds.length > 0) {
        try {
          await appendParticipantDeepenContents(
            selectedParticipantId,
            selectedConversationContentIds,
            user?.id,
          )
        } catch (deepenErr) {
          console.warn('Aviso: Falha ao sincronizar conteúdos disponibilizados:', deepenErr)
        }
      }

      navigate(`/conversations/diary/${selectedParticipantId}`)
      toast({ description: 'Conversa salva com sucesso.' })
    } catch (e) {
      console.error(e)
      toast({ description: 'Erro ao salvar conversa.', variant: 'destructive' })
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-12">
      {/* Persistent Client Header when participant is selected */}
      {selectedParticipantData && <ClientContextCard participant={selectedParticipantData} />}

      {/* Top Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate(-1)}>
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div>
            <h2 className="text-2xl sm:text-3xl font-serif font-bold text-gray-900">
              {isNew ? 'Nova Conversa' : 'Editar Conversa'}
            </h2>
            <p className="text-sm text-muted-foreground">
              Preencha os campos da metodologia Prosa & 3R ou use a transcrição com IA.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
          <Button variant="outline" onClick={() => navigate(-1)} disabled={loading}>
            Cancelar
          </Button>
          <Button
            onClick={handleSave}
            disabled={loading}
            className="bg-primary hover:bg-primary/90"
          >
            {loading ? (
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            ) : (
              <Save className="w-4 h-4 mr-2" />
            )}
            Salvar Conversa
          </Button>
        </div>
      </div>

      {/* Main Section 1: Informações Gerais */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-lg flex items-center gap-2">
            <User className="w-5 h-5 text-primary" /> Informações Gerais
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Seletor de Programa */}
            <div className="space-y-2">
              <Label className="font-semibold">Programa</Label>
              <Select
                value={selectedProgramId}
                onValueChange={(val) => setSelectedProgramId(val)}
                disabled={!isNew && !!convId}
              >
                <SelectTrigger className="w-full bg-white">
                  <SelectValue placeholder="Todos os programas vinculados" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos os programas vinculados</SelectItem>
                  {programs.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {displayProgramName(p.name)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Seletor de Cliente */}
            <div className="space-y-2">
              <Label className="font-semibold">Cliente *</Label>
              <Select
                value={selectedParticipantId}
                onValueChange={(val) => {
                  setSelectedParticipantId(val)
                  const part = participantsList.find((p) => p.id === val)
                  if (part?.program_id && (!selectedProgramId || selectedProgramId === 'all')) {
                    setSelectedProgramId(part.program_id)
                  }
                }}
                disabled={(!isNew && !!convId) || loadingParticipants}
              >
                <SelectTrigger className="w-full bg-white">
                  <SelectValue
                    placeholder={
                      loadingParticipants ? 'Carregando clientes...' : 'Selecione o cliente'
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
                      Nenhum cliente encontrado
                    </SelectItem>
                  )}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 pt-2">
            <div className="space-y-2">
              <Label>Status da Conversa *</Label>
              <Select value={formData.status} onValueChange={(v) => handleChange('status', v)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="realizada">Conversa Realizada</SelectItem>
                  <SelectItem value="agendada">Conversa futura</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {formData.status !== 'agendada' && (
              <>
                <div className="space-y-2">
                  <Label>Data da Conversa</Label>
                  <Input
                    type="date"
                    value={formData.date}
                    onChange={(e) => handleChange('date', e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Duração (minutos)</Label>
                  <Input
                    type="number"
                    min={5}
                    max={480}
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
                      <SelectItem value="video">Vídeo (Google Meet, Zoom, etc.)</SelectItem>
                      <SelectItem value="presencial">Presencial</SelectItem>
                      <SelectItem value="telefone">Telefone</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </>
            )}
          </div>{' '}
        </CardContent>
      </Card>

      {formData.status === 'agendada' ? (
        /* Modo Conversa Futura: Único campo editável são as Anotações Confidenciais + Data Futura */
        <Card className="border-metanoia-orange-300 bg-amber-50/20 shadow-sm">
          <CardHeader className="pb-3 border-b border-amber-100">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-lg text-amber-950 flex items-center gap-2">
                  Anotações Confidenciais do Educador
                </CardTitle>
                <CardDescription className="text-amber-900/80">
                  Visível apenas para você. Defina a data prevista para o encontro e registre
                  tópicos e anotações preparatórias.
                </CardDescription>
              </div>
              <Badge className="bg-amber-100 text-amber-900 border-amber-300 border text-xs">
                Conversa futura
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-4 pt-4">
            <div className="space-y-2 max-w-xs">
              <Label htmlFor="future_date" className="font-semibold text-stone-900">
                Data futura do encontro *
              </Label>
              <Input
                id="future_date"
                type="date"
                value={formData.future_date || formData.date}
                onChange={(e) => {
                  const val = e.target.value
                  setFormData((prev) => ({
                    ...prev,
                    future_date: val,
                    date: val,
                  }))
                }}
                className="bg-white"
              />
              <p className="text-xs text-muted-foreground">
                Data prevista para a conversa ser realizada.
              </p>
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label className="font-semibold text-stone-900">
                  Anotações e tópicos da conversa
                </Label>
                <VoiceInputButton
                  currentValue={formData.confidential_notes}
                  onValueChange={(val) => handleChange('confidential_notes', val)}
                  onTranscript={(text) => {
                    const base = formData.confidential_notes.trim()
                    handleChange('confidential_notes', base ? `${base} ${text}` : text)
                  }}
                  showLabel
                  title="Ditar anotações da conversa (pt-BR)"
                />
              </div>
              <Textarea
                placeholder="Insira aqui as anotações confidenciais, pauta combinada, contexto ou preparativos para a conversa futura..."
                rows={6}
                value={formData.confidential_notes}
                onChange={(e) => handleChange('confidential_notes', e.target.value)}
                className="bg-white"
              />
            </div>
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Main Section 2: Metodologia Prosa */}
          <Card>
            <CardHeader className="pb-3 border-b">
              <CardTitle className="text-lg flex items-center justify-between">
                <span>Metodologia Prosa</span>
                <Badge variant="secondary" className="text-xs">
                  Campos Editáveis
                </Badge>
              </CardTitle>
              <CardDescription>
                Estrutura da conversa nos 4 pilares de acolhimento e transformação do participante.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5 pt-4">
              <div className="space-y-1.5">
                <div className="flex items-start justify-between">
                  <div>
                    <span className="font-bold text-sm tracking-wide text-stone-900 uppercase block">
                      REVELAÇÃO
                    </span>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      <p className="font-medium text-stone-800 text-sm">
                        O que ele passou a enxergar?
                      </p>
                      <DeepeningQuestionsPopover fieldKey="revelacao" />
                    </div>
                  </div>
                  <VoiceInputButton
                    currentValue={formData.consciencia}
                    onValueChange={(val) => handleChange('consciencia', val)}
                    onTranscript={(text) => {
                      const base = formData.consciencia.trim()
                      handleChange('consciencia', base ? `${base} ${text}` : text)
                    }}
                    title="Ditar Revelação (pt-BR)"
                  />
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed mt-0.5">
                  O que percebeu sobre si, sua liderança, equipe ou negócio que antes não via — ou
                  via de outra maneira?
                </p>
                <Textarea
                  rows={3}
                  value={formData.consciencia}
                  onChange={(e) => handleChange('consciencia', e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-start justify-between">
                  <div>
                    <span className="font-bold text-sm tracking-wide text-stone-900 uppercase block">
                      SIGNIFICADO
                    </span>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      <p className="font-medium text-stone-800 text-sm">
                        E o que isso muda para ele?
                      </p>
                      <DeepeningQuestionsPopover fieldKey="significado" />
                    </div>
                  </div>
                  <VoiceInputButton
                    currentValue={formData.escolha}
                    onValueChange={(val) => handleChange('escolha', val)}
                    onTranscript={(text) => {
                      const base = formData.escolha.trim()
                      handleChange('escolha', base ? `${base} ${text}` : text)
                    }}
                    title="Ditar Significado (pt-BR)"
                  />
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed mt-0.5">
                  Por que essa percepção importa? O que passou a fazer sentido ou ganhou um novo
                  significado?
                </p>
                <Textarea
                  rows={3}
                  value={formData.escolha}
                  onChange={(e) => handleChange('escolha', e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-start justify-between">
                  <div>
                    <span className="font-bold text-sm tracking-wide text-stone-900 uppercase block">
                      EXPERIMENTAÇÃO
                    </span>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      <p className="font-medium text-stone-800 text-sm">
                        O que ele vai colocar à prova?
                      </p>
                      <DeepeningQuestionsPopover fieldKey="experimentacao" />
                    </div>
                  </div>
                  <VoiceInputButton
                    currentValue={formData.realizacao}
                    onValueChange={(val) => handleChange('realizacao', val)}
                    onTranscript={(text) => {
                      const base = formData.realizacao.trim()
                      handleChange('realizacao', base ? `${base} ${text}` : text)
                    }}
                    title="Ditar Experimentação (pt-BR)"
                  />
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed mt-0.5">
                  Que nova ação, conversa, comportamento ou maneira de fazer pode experimentar a
                  partir do que percebeu?
                </p>
                <Textarea
                  rows={3}
                  value={formData.realizacao}
                  onChange={(e) => handleChange('realizacao', e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-start justify-between">
                  <div>
                    <span className="font-bold text-sm tracking-wide text-stone-900 uppercase block">
                      INCORPORAÇÃO
                    </span>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      <p className="font-medium text-stone-800 text-sm">
                        O que começa a virar prática?
                      </p>
                      <DeepeningQuestionsPopover fieldKey="incorporacao" />
                    </div>
                  </div>
                  <VoiceInputButton
                    currentValue={formData.impacto}
                    onValueChange={(val) => handleChange('impacto', val)}
                    onTranscript={(text) => {
                      const base = formData.impacto.trim()
                      handleChange('impacto', base ? `${base} ${text}` : text)
                    }}
                    title="Ditar Incorporação (pt-BR)"
                  />
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed mt-0.5">
                  O que ele já experimentou, voltou a fazer e começa a incorporar à sua maneira de
                  agir?
                </p>
                <Textarea
                  rows={3}
                  value={formData.impacto}
                  onChange={(e) => handleChange('impacto', e.target.value)}
                />
              </div>
            </CardContent>
          </Card>

          {/* Main Section 4: Metodologia 3R */}
          <Card>
            <CardHeader className="pb-3 border-b">
              <CardTitle className="text-lg flex items-center justify-between">
                <span>Metodologia 3R</span>
                <Badge variant="secondary" className="text-xs">
                  Campos Editáveis
                </Badge>
              </CardTitle>
              <CardDescription>
                Realizações tangíveis, resultados mensurados e região de lucro gerada.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5 pt-4">
              <div className="space-y-1.5">
                <div className="flex items-start justify-between">
                  <div>
                    <span className="font-bold text-sm tracking-wide text-stone-900 uppercase block">
                      REALIZAÇÕES
                    </span>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      <p className="font-medium text-stone-800 text-sm">
                        O que efetivamente aconteceu?
                      </p>
                      <DeepeningQuestionsPopover fieldKey="realizacoes" />
                    </div>
                  </div>
                  <VoiceInputButton
                    currentValue={formData.realizacoes}
                    onValueChange={(val) => handleChange('realizacoes', val)}
                    onTranscript={(text) => {
                      const base = formData.realizacoes.trim()
                      handleChange('realizacoes', base ? `${base} ${text}` : text)
                    }}
                    title="Ditar Realizações (pt-BR)"
                  />
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed mt-0.5">
                  O que saiu da intenção e virou ação, entrega, decisão, mudança ou conquista
                  concreta?
                </p>
                <Textarea
                  rows={3}
                  value={formData.realizacoes}
                  onChange={(e) => handleChange('realizacoes', e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-start justify-between">
                  <div>
                    <span className="font-bold text-sm tracking-wide text-stone-900 uppercase block">
                      RESULTADOS
                    </span>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      <p className="font-medium text-stone-800 text-sm">
                        E o que mudou por causa disso?
                      </p>
                      <DeepeningQuestionsPopover fieldKey="resultados" />
                    </div>
                  </div>
                  <VoiceInputButton
                    currentValue={formData.resultados}
                    onValueChange={(val) => handleChange('resultados', val)}
                    onTranscript={(text) => {
                      const base = formData.resultados.trim()
                      handleChange('resultados', base ? `${base} ${text}` : text)
                    }}
                    title="Ditar Resultados (pt-BR)"
                  />
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed mt-0.5">
                  Que efeitos conseguimos observar ou medir? Que números, indicadores,
                  comportamentos ou fatos demonstram resultado?
                </p>
                <Textarea
                  rows={3}
                  value={formData.resultados}
                  onChange={(e) => handleChange('resultados', e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-start justify-between">
                  <div>
                    <span className="font-bold text-sm tracking-wide text-stone-900 uppercase block">
                      REGIÃO DE LUCRO
                    </span>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      <p className="font-medium text-stone-800 text-sm">
                        Onde mais podemos gerar valor?
                      </p>
                      <DeepeningQuestionsPopover fieldKey="regiao_de_lucro" />
                    </div>
                  </div>
                  <VoiceInputButton
                    currentValue={formData.regiao_de_lucro}
                    onValueChange={(val) => handleChange('regiao_de_lucro', val)}
                    onTranscript={(text) => {
                      const base = formData.regiao_de_lucro.trim()
                      handleChange('regiao_de_lucro', base ? `${base} ${text}` : text)
                    }}
                    title="Ditar Região de Lucro (pt-BR)"
                  />
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed mt-0.5">
                  Quem, que equipe, necessidade ou próximo desafio apareceu e poderia ser
                  desenvolvido pela Metanoia? Há continuidade, outro programa ou indicação possível?
                </p>
                <Textarea
                  rows={3}
                  value={formData.regiao_de_lucro}
                  onChange={(e) => handleChange('regiao_de_lucro', e.target.value)}
                />
              </div>
            </CardContent>
          </Card>

          {/* Main Section 5: Índice de Percepção de Progresso */}
          <Card
            className={
              isSelectedAltaPotencia
                ? 'border-metanoia-green-500/40 bg-gradient-to-br from-metanoia-green-50/30 via-white to-metanoia-green-50/10 shadow-sm ring-1 ring-metanoia-green-500/20'
                : ''
            }
          >
            <CardHeader className="pb-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-lg flex items-center gap-2">
                    {isSelectedAltaPotencia && (
                      <Gauge className="w-5 h-5 text-metanoia-green-600 shrink-0" />
                    )}
                    Índice de Percepção de Progresso
                    <Badge variant="outline" className="text-xs font-mono">
                      0 a 10
                    </Badge>
                    {isSelectedAltaPotencia && (
                      <Badge className="bg-metanoia-green-500 hover:bg-metanoia-green-600 text-white text-[11px] font-semibold">
                        METANOIA ALTA POTÊNCIA
                      </Badge>
                    )}
                  </CardTitle>
                  <CardDescription>
                    Avaliação do cliente sobre o seu próprio avanço na jornada (ou estimativa do
                    educador).{' '}
                  </CardDescription>
                </div>
                {isSelectedAltaPotencia && (
                  <span className="text-xs font-medium text-metanoia-green-800 bg-metanoia-green-100/70 border border-metanoia-green-300/60 px-2.5 py-1 rounded-full self-start sm:self-auto">
                    Velocímetro Interativo Ativo
                  </span>
                )}
              </div>
            </CardHeader>
            <CardContent className="space-y-5">
              {isSelectedAltaPotencia ? (
                /* SPECIAL ALTA POTÊNCIA GAUGE VISUALIZATION & INTERACTION */
                <div className="flex flex-col md:flex-row items-center gap-6 p-4 rounded-xl bg-white border border-metanoia-green-200/80 shadow-2xs">
                  {/* Speedometer interactive preview */}
                  <div className="flex flex-col items-center shrink-0">
                    <AltaPotenciaSpeedometer
                      value={formData.self_perception_index}
                      max={10}
                      size="lg"
                      showNeedle
                      showScaleLabels
                      showValueText
                      interactive
                      onClickScore={(score) => handleChange('self_perception_index', score)}
                      className="w-56"
                    />
                    <p className="text-[11px] text-muted-foreground mt-1">
                      Clique no velocímetro ou arraste o controle
                    </p>
                  </div>

                  {/* Controls + Score breakdown */}
                  <div className="flex-1 w-full space-y-4">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-semibold text-stone-800">Ajuste da Nota</span>
                        <div className="flex items-center gap-2">
                          {formData.self_perception_index != null ? (
                            <>
                              <span className="text-2xl font-bold font-mono text-metanoia-green-800">
                                {formData.self_perception_index}
                              </span>
                              <span className="text-xs text-muted-foreground font-semibold">
                                / 10
                              </span>
                            </>
                          ) : (
                            <span className="text-sm font-medium text-stone-500 italic">
                              Sem registro
                            </span>
                          )}
                          {formData.self_perception_index != null && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => handleChange('self_perception_index', null)}
                              className="h-7 text-xs text-muted-foreground hover:text-stone-900 ml-2"
                            >
                              Limpar nota
                            </Button>
                          )}
                        </div>
                      </div>
                      <Slider
                        min={0}
                        max={10}
                        step={1}
                        value={[formData.self_perception_index ?? 5]}
                        onValueChange={(v) => handleChange('self_perception_index', v[0])}
                        className="cursor-pointer"
                      />
                    </div>

                    {/* Quick select buttons */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-stone-600 font-medium">Seleção rápida:</span>
                        <button
                          type="button"
                          onClick={() => handleChange('self_perception_index', null)}
                          className={`text-xs px-2 py-0.5 rounded transition-all ${
                            formData.self_perception_index == null
                              ? 'bg-stone-300 text-stone-900 font-semibold'
                              : 'text-stone-500 hover:text-stone-800 underline'
                          }`}
                        >
                          Sem registro (nulo)
                        </button>
                      </div>
                      <div className="grid grid-cols-6 sm:grid-cols-11 gap-1">
                        {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((num) => {
                          const isSelected = formData.self_perception_index === num
                          return (
                            <button
                              key={num}
                              type="button"
                              onClick={() => handleChange('self_perception_index', num)}
                              className={`h-8 rounded text-xs font-semibold font-mono transition-all ${
                                isSelected
                                  ? 'bg-metanoia-green-500 text-white shadow-sm ring-2 ring-metanoia-green-400 ring-offset-1'
                                  : 'bg-stone-100 hover:bg-metanoia-green-100 text-stone-700'
                              }`}
                            >
                              {num}
                            </button>
                          )
                        })}
                      </div>
                    </div>

                    {/* Qualitative guidance based on the gauge sectors */}
                    <div className="text-xs p-2.5 rounded-lg bg-stone-50 border text-stone-700">
                      <span className="font-semibold text-metanoia-green-950">
                        Estágio no Velocímetro:{' '}
                      </span>
                      {formData.self_perception_index == null &&
                        'Sem nota declarada nesta conversa. Não entrará no cálculo da média de percepção.'}
                      {formData.self_perception_index != null &&
                        formData.self_perception_index <= 2 &&
                        'Faixa Inicial (Verde Metanoia) — Tomada de consciência e alinhamento de expectativas.'}
                      {formData.self_perception_index != null &&
                        formData.self_perception_index >= 3 &&
                        formData.self_perception_index <= 5 &&
                        'Faixa Intermediária — Testes práticos, primeiras experimentações e ajustes.'}
                      {formData.self_perception_index != null &&
                        formData.self_perception_index >= 6 &&
                        formData.self_perception_index <= 8 &&
                        'Faixa Avançada (Laranja Metanoia) — Resultados consistentes e aplicação recorrente no dia a dia.'}
                      {formData.self_perception_index != null &&
                        formData.self_perception_index >= 9 &&
                        'Faixa Alta Potência — Transformação consolidada e alta potência atingida.'}
                    </div>
                  </div>
                </div>
              ) : (
                /* STANDARD SLIDER FOR OTHER PROGRAMS */
                <>
                  <div className="flex items-center gap-4">
                    <Slider
                      min={0}
                      max={10}
                      step={1}
                      value={[formData.self_perception_index ?? 5]}
                      onValueChange={(v) => handleChange('self_perception_index', v[0])}
                      className="flex-1 cursor-pointer"
                    />
                    <div className="flex flex-col items-center">
                      {formData.self_perception_index != null ? (
                        <Badge
                          variant="default"
                          className="text-lg font-bold min-w-[3.5rem] justify-center py-1 bg-primary"
                        >
                          {formData.self_perception_index} / 10
                        </Badge>
                      ) : (
                        <Badge
                          variant="outline"
                          className="text-xs font-semibold py-1 px-2.5 text-stone-600 border-stone-300"
                        >
                          Sem registro
                        </Badge>
                      )}
                    </div>
                    {formData.self_perception_index != null ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => handleChange('self_perception_index', null)}
                        className="text-xs text-stone-500 hover:text-stone-800"
                      >
                        Limpar
                      </Button>
                    ) : (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => handleChange('self_perception_index', 5)}
                        className="text-xs text-primary hover:text-primary/80"
                      >
                        Atribuir nota
                      </Button>
                    )}
                  </div>
                  <div className="flex justify-between text-xs text-muted-foreground px-1">
                    <span>0 - Sem progresso perceptível</span>
                    <span>5 - Progresso moderado / em testes</span>
                    <span>10 - Transformação consolidada</span>
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          {/* Seletor de Conteúdo em Cascata (Tipo -> Categoria/Tema -> Conteúdos com Caixas Múltiplas) */}
          <ConversationContentCascadeSelector
            selectedContentIds={selectedConversationContentIds}
            onChange={setSelectedConversationContentIds}
            disabled={loading}
            alreadyLinkedIds={alreadyLinkedDeepenIds}
          />

          {/* Main Section 6: Síntese e Continuidade */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-lg">Síntese Geral</CardTitle>
                  <VoiceInputButton
                    currentValue={formData.synthesis}
                    onValueChange={(val) => handleChange('synthesis', val)}
                    onTranscript={(text) => {
                      const base = formData.synthesis.trim()
                      handleChange('synthesis', base ? `${base} ${text}` : text)
                    }}
                    title="Ditar Síntese Geral (pt-BR)"
                  />
                </div>
                <CardDescription>Resumo executivo da conversa em 2 a 3 frases.</CardDescription>
              </CardHeader>
              <CardContent>
                <Textarea
                  placeholder="Resumo geral dos pontos mais marcantes da conversa..."
                  rows={4}
                  value={formData.synthesis}
                  onChange={(e) => handleChange('synthesis', e.target.value)}
                />
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-lg">Continuidade & Próximos Passos</CardTitle>
                  <VoiceInputButton
                    currentValue={formData.continuidade}
                    onValueChange={(val) => handleChange('continuidade', val)}
                    onTranscript={(text) => {
                      const base = formData.continuidade.trim()
                      handleChange('continuidade', base ? `${base} ${text}` : text)
                    }}
                    title="Ditar Continuidade (pt-BR)"
                  />
                </div>
                <CardDescription>
                  Compromissos e ações combinadas para o próximo encontro.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Textarea
                  placeholder="Quais os próximos passos, desafios e compromissos acordados?"
                  rows={4}
                  value={formData.continuidade}
                  onChange={(e) => handleChange('continuidade', e.target.value)}
                />
              </CardContent>
            </Card>
          </div>

          {/* Main Section 6: Anotações Confidenciais */}
          <Card className="border-red-200 bg-red-50/20">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-lg text-red-900 flex items-center gap-2">
                  Anotações Confidenciais do Educador
                </CardTitle>
                <VoiceInputButton
                  currentValue={formData.confidential_notes}
                  onValueChange={(val) => handleChange('confidential_notes', val)}
                  onTranscript={(text) => {
                    const base = formData.confidential_notes.trim()
                    handleChange('confidential_notes', base ? `${base} ${text}` : text)
                  }}
                  title="Ditar anotações confidenciais (pt-BR)"
                />
              </div>
              <CardDescription className="text-red-900/70">
                Visível apenas para você. Não entra nos relatórios executivos compartilhados com a
                organização.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <Textarea
                rows={4}
                value={formData.confidential_notes}
                onChange={(e) => handleChange('confidential_notes', e.target.value)}
                className="bg-white"
              />
            </CardContent>
          </Card>

          {/* Main Section 7: Transcrição e Preenchimento Automático por IA */}
          <Card className="border-metanoia-orange-300 bg-gradient-to-br from-metanoia-orange-50/50 via-white to-metanoia-orange-50/30 shadow-sm">
            <CardHeader className="pb-3 border-b border-metanoia-orange-100">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-lg bg-metanoia-orange-500/10 text-metanoia-orange-700">
                    <Sparkles className="w-5 h-5 text-metanoia-orange-500" />
                  </div>
                  <div>
                    <CardTitle className="text-lg text-metanoia-orange-950 flex items-center gap-2">
                      Transcrição da Conversa & Preenchimento com IA
                      <Badge
                        variant="outline"
                        className="border-metanoia-orange-400 bg-metanoia-orange-100 text-metanoia-orange-800 text-xs"
                      >
                        jornada-assistente
                      </Badge>
                    </CardTitle>
                    <CardDescription className="text-metanoia-orange-900/70">
                      Cole a transcrição do Google Meet ou anexe um arquivo (.txt ou .docx) para
                      preencher automaticamente os campos da metodologia.
                    </CardDescription>
                  </div>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4 pt-4">
              {lastProcessedSuccess && (
                <Alert className="border-metanoia-green-200 bg-metanoia-green-50/80 text-metanoia-green-950">
                  <CheckCircle2 className="h-4 w-4 text-metanoia-green-600" />
                  <AlertTitle className="font-semibold text-metanoia-green-950">
                    Transcrição processada com sucesso!
                  </AlertTitle>
                  <AlertDescription className="text-metanoia-green-800 text-sm">
                    Campos preenchidos pela IA. Revise antes de salvar. Todos os campos abaixo
                    permanecem abertos para ajustes e edições.
                  </AlertDescription>
                </Alert>
              )}

              {processingTranscription && (
                <Alert className="border-metanoia-orange-200 bg-metanoia-orange-50 text-metanoia-orange-950">
                  <Loader2 className="h-4 w-4 text-metanoia-orange-500 animate-spin" />
                  <AlertTitle className="font-semibold text-metanoia-orange-950">
                    Processando transcrição...
                  </AlertTitle>
                  <AlertDescription className="text-metanoia-orange-800 text-sm">
                    Aguarde enquanto a IA analisa o diálogo e extrai Revelação, Significado,
                    Experimentação, Incorporação, Realizações, Resultados, Região de Lucro e Índice
                    de Percepção.
                  </AlertDescription>
                </Alert>
              )}

              {fileError && (
                <Alert variant="destructive" className="bg-red-50 text-red-900 border-red-200">
                  <AlertCircle className="h-4 w-4 text-red-600" />
                  <AlertTitle>Atenção</AlertTitle>
                  <AlertDescription className="text-sm">{fileError}</AlertDescription>
                </Alert>
              )}

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label className="font-semibold flex items-center gap-2 text-stone-800">
                    <FileText className="w-4 h-4 text-metanoia-orange-500" /> Colar Transcrição do
                    Google Meet
                  </Label>
                  {transcriptionText && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setTranscriptionText('')}
                      className="h-7 text-xs text-muted-foreground hover:text-stone-900"
                    >
                      <RotateCcw className="w-3 h-3 mr-1" /> Limpar texto
                    </Button>
                  )}
                </div>
                <Textarea
                  placeholder="Cole aqui o texto completo da transcrição da reunião do Google Meet ou anotações detalhadas...
Exemplo:
00:01 Educador: Olá, como foram os testes da metodologia?
00:15 Cliente: Percebi que a equipe precisava de clareza nas metas semanais. Começamos a realizar alinhamentos rápidos nas terças e o engajamento aumentou..."
                  rows={6}
                  value={transcriptionText}
                  onChange={(e) => {
                    setTranscriptionText(e.target.value)
                    if (fileError) setFileError('')
                  }}
                  className="font-mono text-xs sm:text-sm bg-white"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                <div className="space-y-2">
                  <Label className="text-xs font-semibold text-stone-700 flex items-center gap-1.5">
                    <FileUp className="w-3.5 h-3.5 text-metanoia-orange-500" /> Ou enviar arquivo
                    (.txt ou .docx)
                  </Label>
                  <Input
                    ref={fileInputRef}
                    type="file"
                    accept=".txt,.docx"
                    onChange={handleFileChange}
                    className="bg-white file:bg-metanoia-orange-50 file:text-metanoia-orange-800 file:border-0 file:rounded-md file:text-xs file:font-semibold hover:file:bg-metanoia-orange-100 cursor-pointer"
                  />
                  <p className="text-xs text-muted-foreground">
                    Arquivos suportados: <strong>.txt</strong> e <strong>.docx</strong> (limite de
                    10MB).
                  </p>

                  {existingFile && !selectedFile && (
                    <div className="flex items-center gap-2 text-xs text-muted-foreground bg-stone-50 p-2 rounded border">
                      <FileText className="w-4 h-4 text-metanoia-orange-500 shrink-0" />
                      <span className="truncate">Arquivo salvo anteriormente: {existingFile}</span>
                    </div>
                  )}

                  {selectedFile && (
                    <div className="flex items-center justify-between p-2 rounded-md bg-metanoia-orange-50/80 border border-metanoia-orange-200 text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <FileText className="w-4 h-4 text-metanoia-orange-700 shrink-0" />
                        <span className="font-medium text-metanoia-orange-900 truncate">
                          {selectedFile.name}
                        </span>
                        <span className="text-muted-foreground shrink-0">
                          ({Math.round(selectedFile.size / 1024)} KB)
                        </span>
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={clearFile}
                        className="h-6 w-6 p-0 text-metanoia-orange-800 hover:bg-metanoia-orange-200"
                      >
                        <X className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  )}
                </div>

                <div className="flex flex-col justify-end">
                  <Button
                    onClick={handleProcessTranscription}
                    disabled={
                      processingTranscription || (!transcriptionText.trim() && !selectedFile)
                    }
                    className="w-full h-11 bg-metanoia-orange-500 hover:bg-metanoia-orange-600 text-white font-semibold shadow-sm transition-all disabled:opacity-50"
                  >
                    {processingTranscription ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        Processando transcrição...
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4 mr-2" />
                        Processar com IA
                      </>
                    )}
                  </Button>
                  <p className="text-[11px] text-muted-foreground text-center mt-1.5">
                    O assistente identificará Revelação, Significado, 3R, Progresso e Próximos
                    Passos.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </>
      )}

      {/* Bottom Floating/Fixed Action Bar */}
      <div className="flex items-center justify-between pt-4 border-t">
        <Button variant="outline" onClick={() => navigate(-1)} disabled={loading}>
          <ArrowLeft className="w-4 h-4 mr-2" /> Voltar
        </Button>
        <div className="flex items-center gap-3">
          <Button
            onClick={handleSave}
            disabled={loading}
            size="lg"
            className="bg-primary hover:bg-primary/90 px-8 font-semibold shadow"
          >
            {loading ? (
              <Loader2 className="w-5 h-5 mr-2 animate-spin" />
            ) : (
              <Save className="w-5 h-5 mr-2" />
            )}
            Salvar Conversa
          </Button>
        </div>
      </div>
    </div>
  )
}
