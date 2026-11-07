import { useEffect, useState } from 'react'
import { useNavigate, useLocation, useParams } from 'react-router-dom'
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
  Building2,
  User,
  Heart,
  Target,
  Calendar,
  Paperclip,
  FileText,
  X,
} from 'lucide-react'
import { VoiceInputButton } from '@/components/VoiceInputButton'
import { useAuth } from '@/hooks/use-auth'
import { useEducatorPrograms } from '@/hooks/use-educator-programs'
import { useToast } from '@/hooks/use-toast'
import { getPrograms } from '@/services/programs'
import { displayProgramName, isMetanoiaProgram } from '@/lib/program-utils'
import { ClientContextCard, ClientContextParticipant } from '@/components/ClientContextCard'
import {
  createDiscovery,
  getDiscovery,
  updateDiscovery,
  isPdfAttachment,
  getDiscoveryAttachmentUrl,
} from '@/services/discoveries'

const MAX_FILE_SIZE = 10 * 1024 * 1024 // 10 MB

export default function DiscoveryForm() {
  const navigate = useNavigate()
  const location = useLocation()
  const params = useParams()
  const editingId = params.id
  const { user } = useAuth()
  const educatorProgramIds = useEducatorPrograms()
  const { toast } = useToast()

  const queryParams = new URLSearchParams(location.search)
  const queryParticipant = queryParams.get('participant')
  const queryProgram = queryParams.get('program')

  const [programs, setPrograms] = useState<any[]>([])
  const [selectedProgramId, setSelectedProgramId] = useState<string>(queryProgram || '')
  const [selectedParticipantId, setSelectedParticipantId] = useState<string>(queryParticipant || '')
  const [selectedParticipantData, setSelectedParticipantData] =
    useState<ClientContextParticipant | null>(null)
  const [participantsList, setParticipantsList] = useState<any[]>([])
  const [loadingParticipants, setLoadingParticipants] = useState(false)
  const [loading, setLoading] = useState(false)

  const [discoveryDate, setDiscoveryDate] = useState('')
  const [existingAttachment, setExistingAttachment] = useState<string | null>(null)
  const [attachmentFile, setAttachmentFile] = useState<File | null>(null)
  const [removeAttachment, setRemoveAttachment] = useState(false)

  const [formData, setFormData] = useState({
    personal_history: '',
    company_name: '',
    company_business: '',
    company_challenge: '',
    personal_challenge: '',
    indispensable: '',
    desires: '',
    health_restrictions: '',
  })

  // 1. Carregar lista de programas (respeitando se for educador ou admin)
  useEffect(() => {
    getPrograms()
      .then((progs) => {
        const metanoiaProgs = progs.filter((p) => isMetanoiaProgram(p.name))
        const available =
          user?.role === 'educador'
            ? metanoiaProgs.filter((p) => educatorProgramIds.includes(p.id))
            : metanoiaProgs
        setPrograms(available)

        // Se o educador tiver apenas 1 programa vinculado e nenhum selecionado ainda, pré-selecionar automaticamente
        if (available.length === 1 && !selectedProgramId && !queryProgram) {
          setSelectedProgramId(available[0].id)
        }
      })
      .catch((err) => console.error('Error fetching programs', err))
  }, [user?.role, educatorProgramIds])

  // 1b. Modo edição: carregar a descoberta existente
  useEffect(() => {
    if (!editingId) return
    setLoading(true)
    getDiscovery(editingId)
      .then((rec: any) => {
        setSelectedParticipantId(rec.participant_id || '')
        setDiscoveryDate(rec.discovery_date ? rec.discovery_date.split(' ')[0] : '')
        setFormData({
          personal_history: rec.personal_history || '',
          company_name: rec.company_name || '',
          company_business: rec.company_business || '',
          company_challenge: rec.company_challenge || '',
          personal_challenge: rec.personal_challenge || '',
          indispensable: rec.indispensable || '',
          desires: rec.desires || '',
          health_restrictions: rec.health_restrictions || '',
        })
        if (rec.attachment) {
          setExistingAttachment(rec.attachment)
        }
        if (rec.participant_id && !queryProgram) {
          setSelectedProgramId(rec.expand?.participant_id?.program_id || '')
        }
      })
      .catch((e: any) => {
        console.error('Error loading discovery', e)
        toast({
          title: 'Erro ao carregar',
          description: 'Não foi possível carregar a descoberta para edição.',
          variant: 'destructive',
        })
      })
      .finally(() => setLoading(false))
  }, [editingId])

  // Efeito dedicado para buscar/manter os dados completos do participante selecionado
  useEffect(() => {
    if (!selectedParticipantId) {
      setSelectedParticipantData(null)
      return
    }

    let isMounted = true
    pb.collection('participants')
      .getOne(selectedParticipantId, { expand: 'program_id,educador_id' })
      .then((p: any) => {
        if (!isMounted) return
        setSelectedParticipantData(p)
      })
      .catch((err) => {
        console.error('Error fetching participant data for header:', err)
        // Fallback para o item já em memória na lista caso exista
        const fallback = participantsList.find((p) => p.id === selectedParticipantId)
        if (isMounted && fallback) {
          setSelectedParticipantData(fallback)
        }
      })

    return () => {
      isMounted = false
    }
  }, [selectedParticipantId, participantsList])

  // 2. Carregar lista de clientes (filtrado por programa quando selecionado, ou programas do educador)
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

        // Em modo edição, garantir que o cliente original permaneça selecionável
        if (
          editingId &&
          selectedParticipantId &&
          !records.some((r) => r.id === selectedParticipantId)
        ) {
          setParticipantsList([
            {
              id: selectedParticipantId,
              name: 'Cliente da descoberta original',
              company: '',
              role: '',
              expand: { program_id: null },
            },
            ...records,
          ] as any[])
          return
        }

        // Se o cliente atualmente selecionado não estiver na nova lista filtrada, desmarcar
        if (selectedParticipantId && !records.some((r) => r.id === selectedParticipantId)) {
          setSelectedParticipantId('')
        }
      })
      .catch((err) => {
        console.error('Error loading participants', err)
      })
      .finally(() => {
        setLoadingParticipants(false)
      })
  }, [user?.role, educatorProgramIds, selectedProgramId, editingId])

  // Se veio participante na query string, carregar seus dados básicos para pré-preencher caso deseje
  useEffect(() => {
    if (queryParticipant && !editingId) {
      pb.collection('participants')
        .getOne(queryParticipant, { expand: 'program_id' })
        .then((part: any) => {
          setSelectedParticipantId(part.id)
          if (part.program_id) {
            setSelectedProgramId(part.program_id)
          }
          if (part.company) {
            setFormData((prev) => ({
              ...prev,
              company_name: prev.company_name || part.company,
            }))
          }
        })
        .catch(() => {})
    }
  }, [queryParticipant, editingId])

  const handleProgramChange = (progId: string) => {
    setSelectedProgramId(progId)
  }

  const handleParticipantChange = (pId: string) => {
    setSelectedParticipantId(pId)
    const part = participantsList.find((p) => p.id === pId)
    if (part) {
      if (part.program_id && (!selectedProgramId || selectedProgramId === 'all')) {
        setSelectedProgramId(part.program_id)
      }
      if (part.company && !formData.company_name) {
        setFormData((prev) => ({ ...prev, company_name: part.company }))
      }
    }
  }

  const handleChange = (field: string, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }))
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null
    if (file && file.size > MAX_FILE_SIZE) {
      toast({
        title: 'Arquivo muito grande',
        description: 'O tamanho máximo permitido é 10 MB (imagem ou PDF).',
        variant: 'destructive',
      })
      e.target.value = ''
      return
    }
    setAttachmentFile(file)
    setRemoveAttachment(false)
  }

  const handleClearFile = () => {
    setAttachmentFile(null)
    setRemoveAttachment(true)
    setExistingAttachment(null)
  }

  const handleSave = async () => {
    if (!selectedParticipantId) {
      return toast({
        description: 'Selecione um cliente antes de salvar as descobertas.',
        variant: 'destructive',
      })
    }

    setLoading(true)
    try {
      const fd = new FormData()
      fd.append('participant_id', selectedParticipantId)
      if (selectedProgramId && selectedProgramId !== 'all') {
        fd.append('program_id', selectedProgramId)
      } else if (selectedParticipantData?.program_id) {
        fd.append('program_id', selectedParticipantData.program_id)
      }
      // Data informada pelo educador; se vazia, usa a data/hora atual
      fd.append(
        'discovery_date',
        discoveryDate ? `${discoveryDate} 12:00:00.000Z` : new Date().toISOString(),
      )
      fd.append('personal_history', formData.personal_history)
      fd.append('company_name', formData.company_name)
      fd.append('company_business', formData.company_business)
      fd.append('company_challenge', formData.company_challenge)
      fd.append('personal_challenge', formData.personal_challenge)
      fd.append('indispensable', formData.indispensable)
      fd.append('desires', formData.desires)
      fd.append('health_restrictions', formData.health_restrictions)

      if (attachmentFile) {
        fd.append('attachment', attachmentFile)
      } else if (removeAttachment) {
        fd.append('attachment', '')
      }

      if (editingId) {
        await updateDiscovery(editingId, fd)
        toast({
          title: 'Descobertas atualizadas!',
          description: 'Registro de descobertas atualizado com sucesso no histórico.',
        })
      } else {
        // Cada save cria um NOVO registro em discoveries, preservando o versionamento
        await createDiscovery(fd)
        toast({
          title: 'Descobertas registradas!',
          description: 'Novo registro de descobertas salvo com sucesso no histórico.',
        })
      }

      // Redireciona para o diário do cliente ou para a página de conversas
      navigate(`/conversations/diary/${selectedParticipantId}`)
    } catch (e: any) {
      console.error('Error saving discovery', e)
      const msg = e?.message || 'Não foi possível salvar as descobertas. Verifique suas permissões.'
      toast({
        title: 'Erro ao salvar',
        description: msg,
        variant: 'destructive',
      })
    } finally {
      setLoading(false)
    }
  }

  const previewUrl = attachmentFile
    ? URL.createObjectURL(attachmentFile)
    : existingAttachment && editingId
      ? getDiscoveryAttachmentUrl({ collectionId: '', id: editingId }, existingAttachment)
      : null

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-16">
      {/* Persistent Client Header when participant is selected */}
      {selectedParticipantData && <ClientContextCard participant={selectedParticipantData} />}

      {/* Top Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate(-1)}>
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-2xl sm:text-3xl font-serif font-bold text-gray-900">
                {editingId ? 'Editar Descobertas' : 'Novas Descobertas'}
              </h2>
              <span className="p-1.5 rounded-md bg-metanoia-orange-100 text-metanoia-orange-700">
                <Sparkles className="w-4 h-4 text-metanoia-orange-500" />
              </span>
            </div>
            <p className="text-sm text-muted-foreground">
              Aprofundamento, contexto pessoal e profissional do cliente.{' '}
              {editingId
                ? 'Edite os dados da descoberta selecionada.'
                : 'Cada preenchimento cria um novo registro histórico.'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
          <Button variant="outline" onClick={() => navigate(-1)} disabled={loading}>
            Cancelar
          </Button>
          <Button
            onClick={handleSave}
            disabled={loading || !selectedParticipantId}
            className="bg-primary hover:bg-primary/90"
          >
            {loading ? (
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            ) : (
              <Save className="w-4 h-4 mr-2" />
            )}
            {editingId ? 'Salvar Alterações' : 'Salvar Descobertas'}
          </Button>
        </div>
      </div>

      {/* Identificação do Cliente & Programa */}
      <Card className="border-stone-200">
        <CardHeader className="pb-3">
          <CardTitle className="text-lg flex items-center gap-2">
            <User className="w-5 h-5 text-primary" /> Identificação do Cliente
          </CardTitle>
          <CardDescription>
            Selecione o programa e o cliente, e informe a data desta descoberta.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Seletor de Programa */}
            <div className="space-y-2">
              <Label className="font-semibold text-stone-800">Programa</Label>
              <Select value={selectedProgramId} onValueChange={handleProgramChange}>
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
              <Label className="font-semibold text-stone-800">Cliente *</Label>
              <Select
                value={selectedParticipantId}
                onValueChange={handleParticipantChange}
                disabled={loadingParticipants}
              >
                <SelectTrigger className="w-full bg-white">
                  <SelectValue
                    placeholder={
                      loadingParticipants ? 'Carregando clientes...' : 'Selecione o cliente'
                    }
                  />
                </SelectTrigger>
                <SelectContent>
                  {participantsList.map((p: any) => (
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

          {/* Data da descoberta */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label className="font-semibold text-stone-800 flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-metanoia-orange-500" />
                Data da descoberta
              </Label>
              <Input
                type="date"
                value={discoveryDate}
                onChange={(e) => setDiscoveryDate(e.target.value)}
                className="bg-white"
              />
              <p className="text-xs text-muted-foreground">
                Se deixada em branco, será usada a data/hora atual. Pode ser uma data retroativa.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Formulário de Descobertas: Campos solicitados */}
      <div className="space-y-6">
        {/* Bloco 1: Experiências (antigo Histórico pessoal) */}
        <Card className="border-stone-200">
          <CardHeader className="pb-3 border-b border-stone-100">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base sm:text-lg flex items-center gap-2 text-stone-900 font-semibold">
                <User className="w-4 h-4 text-primary" /> Experiências
              </CardTitle>
              <VoiceInputButton
                currentValue={formData.personal_history}
                onValueChange={(val) => handleChange('personal_history', val)}
                onTranscript={(text) => {
                  const base = formData.personal_history.trim()
                  handleChange('personal_history', base ? `${base} ${text}` : text)
                }}
                showLabel
                title="Ditar experiências (pt-BR)"
              />
            </div>
            <CardDescription>
              <span className="block text-xs text-muted-foreground leading-normal">
                Formação, cursos, outros trabalhos, vivências durante o percurso?
              </span>
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-4">
            <Textarea
              rows={4}
              value={formData.personal_history}
              onChange={(e) => handleChange('personal_history', e.target.value)}
              className="bg-white leading-relaxed"
            />
          </CardContent>
        </Card>

        {/* Bloco 2: Obra & Negócio (antigo Contexto da Empresa e Negócio) */}
        <Card className="border-stone-200">
          <CardHeader className="pb-3 border-b border-stone-100">
            <CardTitle className="text-base sm:text-lg flex items-center gap-2 text-stone-900 font-semibold">
              <Building2 className="w-4 h-4 text-primary" /> Obra & Negócio
            </CardTitle>
            <CardDescription className="text-sm text-stone-600">
              Informações sobre a obra em que o participante atua e seus desafios.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 pt-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-sm font-semibold text-stone-800">
                  Nome da obra em que trabalha
                </Label>
                <Input
                  value={formData.company_name}
                  onChange={(e) => handleChange('company_name', e.target.value)}
                  className="bg-white"
                />
              </div>

              <div className="space-y-2">
                <Label className="text-sm font-semibold text-stone-800">
                  Qual o negócio da obra?
                </Label>
                <Input
                  value={formData.company_business}
                  onChange={(e) => handleChange('company_business', e.target.value)}
                  className="bg-white"
                />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label className="text-sm font-semibold text-stone-800">
                  Qual o desafio da obra?
                </Label>
                <VoiceInputButton
                  currentValue={formData.company_challenge}
                  onValueChange={(val) => handleChange('company_challenge', val)}
                  onTranscript={(text) => {
                    const base = formData.company_challenge.trim()
                    handleChange('company_challenge', base ? `${base} ${text}` : text)
                  }}
                  title="Ditar desafio da obra (pt-BR)"
                />
              </div>
              <p className="text-xs text-muted-foreground leading-normal">
                Descreva os principais desafios estratégicos, de mercado, cultura ou crescimento
                enfrentados pela obra.
              </p>
              <Textarea
                rows={3}
                value={formData.company_challenge}
                onChange={(e) => handleChange('company_challenge', e.target.value)}
                className="bg-white leading-relaxed"
              />
            </div>
          </CardContent>
        </Card>

        {/* Bloco 3: Desafios, Valores & Desejos pessoais (antigo Desafios, Valores e Desejos) */}
        <Card className="border-stone-200">
          <CardHeader className="pb-3 border-b border-stone-100">
            <CardTitle className="text-base sm:text-lg flex items-center gap-2 text-stone-900 font-semibold">
              <Target className="w-4 h-4 text-metanoia-orange-500" /> Desafios, Valores & Desejos
              pessoais
            </CardTitle>
            <CardDescription className="text-sm font-medium text-stone-700">
              Quais obstáculos quer superar, seus valores e o que o move?
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5 pt-4">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label className="text-sm font-semibold text-stone-800">Qual o seu desafio?</Label>
                <VoiceInputButton
                  currentValue={formData.personal_challenge}
                  onValueChange={(val) => handleChange('personal_challenge', val)}
                  onTranscript={(text) => {
                    const base = formData.personal_challenge.trim()
                    handleChange('personal_challenge', base ? `${base} ${text}` : text)
                  }}
                  title="Ditar desafio do participante (pt-BR)"
                />
              </div>
              <p className="text-xs text-muted-foreground leading-normal">
                Qual o maior desafio individual ou de liderança que o participante vivencia no
                momento?
              </p>
              <Textarea
                rows={3}
                value={formData.personal_challenge}
                onChange={(e) => handleChange('personal_challenge', e.target.value)}
                className="bg-white leading-relaxed mt-1"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label className="text-sm font-semibold text-stone-800">
                  O que é indispensável para você?
                </Label>
                <VoiceInputButton
                  currentValue={formData.indispensable}
                  onValueChange={(val) => handleChange('indispensable', val)}
                  onTranscript={(text) => {
                    const base = formData.indispensable.trim()
                    handleChange('indispensable', base ? `${base} ${text}` : text)
                  }}
                  title="Ditar o que é indispensável (pt-BR)"
                />
              </div>
              <p className="text-xs text-muted-foreground leading-normal">
                Valores, princípios, momentos com família, tempo de estudo, rituais sagrados.
              </p>
              <Textarea
                rows={3}
                value={formData.indispensable}
                onChange={(e) => handleChange('indispensable', e.target.value)}
                className="bg-white leading-relaxed mt-1"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label className="text-sm font-semibold text-stone-800">
                  Quais os seus desejos?
                </Label>
                <VoiceInputButton
                  currentValue={formData.desires}
                  onValueChange={(val) => handleChange('desires', val)}
                  onTranscript={(text) => {
                    const base = formData.desires.trim()
                    handleChange('desires', base ? `${base} ${text}` : text)
                  }}
                  title="Ditar desejos (pt-BR)"
                />
              </div>
              <p className="text-xs text-muted-foreground leading-normal">
                Sonhos para a carreira, vida pessoal, impacto legado e aspirações futuras.
              </p>
              <Textarea
                rows={3}
                value={formData.desires}
                onChange={(e) => handleChange('desires', e.target.value)}
                className="bg-white leading-relaxed mt-1"
              />
            </div>
          </CardContent>
        </Card>

        {/* Bloco 4: Outras informações importantes (antigo Saúde e Cuidados Especiais) */}
        <Card className="border-stone-200">
          <CardHeader className="pb-3 border-b border-stone-100">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base sm:text-lg flex items-center gap-2 text-stone-900 font-semibold">
                <Heart className="w-4 h-4 text-red-500" /> Outras informações importantes
              </CardTitle>
              <VoiceInputButton
                currentValue={formData.health_restrictions}
                onValueChange={(val) => handleChange('health_restrictions', val)}
                onTranscript={(text) => {
                  const base = formData.health_restrictions.trim()
                  handleChange('health_restrictions', base ? `${base} ${text}` : text)
                }}
                title="Ditar outras informações (pt-BR)"
              />
            </div>
            <CardDescription className="text-xs text-muted-foreground leading-normal">
              Restrições de saúde, preferências, observações de apoio ou cuidados especiais.
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-4">
            <div className="space-y-2">
              <Textarea
                rows={3}
                value={formData.health_restrictions}
                onChange={(e) => handleChange('health_restrictions', e.target.value)}
                className="bg-white leading-relaxed"
              />
            </div>
          </CardContent>
        </Card>

        {/* Bloco 5: Anexo (Imagem ou PDF) */}
        <Card className="border-stone-200">
          <CardHeader className="pb-3 border-b border-stone-100">
            <CardTitle className="text-base sm:text-lg flex items-center gap-2 text-stone-900 font-semibold">
              <Paperclip className="w-4 h-4 text-primary" /> Anexo (Imagem ou PDF)
            </CardTitle>
            <CardDescription className="text-xs text-muted-foreground leading-normal">
              Anexe um documento ou imagem que fará parte desta descoberta no histórico do cliente.
              Tamanho máximo: 10 MB.
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-4 space-y-3">
            {!attachmentFile && !existingAttachment && (
              <div className="border-2 border-dashed border-stone-300 rounded-lg p-6 text-center bg-stone-50/60">
                <input
                  id="discovery-attachment"
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif,application/pdf"
                  onChange={handleFileChange}
                  className="sr-only"
                />
                <label htmlFor="discovery-attachment" className="cursor-pointer block space-y-1">
                  <Paperclip className="w-8 h-8 mx-auto text-stone-400" />
                  <span className="block text-sm font-medium text-stone-700">
                    Clique para selecionar uma imagem ou PDF
                  </span>
                  <span className="block text-xs text-muted-foreground">
                    JPG, PNG, WEBP, GIF ou PDF • até 10 MB
                  </span>
                </label>
              </div>
            )}

            {(attachmentFile || existingAttachment) && previewUrl && (
              <div className="relative border border-stone-200 rounded-lg p-4 bg-white flex items-start gap-4">
                <Button
                  variant="ghost"
                  size="icon"
                  className="absolute top-2 right-2 h-7 w-7 text-stone-500 hover:text-red-600"
                  onClick={handleClearFile}
                  aria-label="Remover anexo"
                >
                  <X className="w-4 h-4" />
                </Button>
                {attachmentFile && !isPdfAttachment(attachmentFile.name) ? (
                  <img
                    src={previewUrl}
                    alt="Pré-visualização do anexo"
                    className="max-h-48 rounded-md border border-stone-100 object-contain"
                  />
                ) : attachmentFile ? (
                  <div className="flex items-center gap-3">
                    <FileText className="w-10 h-10 text-red-500" />
                    <div>
                      <p className="text-sm font-medium text-stone-800">{attachmentFile.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {(attachmentFile.size / 1024 / 1024).toFixed(2)} MB
                      </p>
                    </div>
                  </div>
                ) : existingAttachment && !isPdfAttachment(existingAttachment) ? (
                  <img
                    src={previewUrl}
                    alt="Anexo atual"
                    className="max-h-48 rounded-md border border-stone-100 object-contain"
                  />
                ) : (
                  <div className="flex items-center gap-3">
                    <FileText className="w-10 h-10 text-red-500" />
                    <div>
                      <p className="text-sm font-medium text-stone-800">{existingAttachment}</p>
                      <p className="text-xs text-muted-foreground">Anexo atual (PDF)</p>
                    </div>
                  </div>
                )}
                {!attachmentFile && existingAttachment && (
                  <a
                    href={previewUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="ml-auto text-xs text-primary underline"
                  >
                    Abrir anexo atual
                  </a>
                )}
              </div>
            )}

            {existingAttachment && !attachmentFile && !removeAttachment && (
              <p className="text-xs text-muted-foreground">
                Uma nova seleção substituirá o anexo atual.
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Bottom Floating/Fixed Action Bar */}
      <div className="flex items-center justify-between pt-4 border-t border-stone-200">
        <Button variant="outline" onClick={() => navigate(-1)} disabled={loading}>
          <ArrowLeft className="w-4 h-4 mr-2" /> Voltar
        </Button>
        <div className="flex items-center gap-3">
          <Button
            onClick={handleSave}
            disabled={loading || !selectedParticipantId}
            size="lg"
            className="bg-primary hover:bg-primary/90 px-8 font-semibold shadow"
          >
            {loading ? (
              <Loader2 className="w-5 h-5 mr-2 animate-spin" />
            ) : (
              <Save className="w-5 h-5 mr-2" />
            )}
            {editingId ? 'Salvar Alterações' : 'Salvar Descobertas'}
          </Button>
        </div>
      </div>
    </div>
  )
}
