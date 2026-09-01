import { useEffect, useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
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
  FileQuestion,
  HelpCircle,
} from 'lucide-react'
import { useAuth } from '@/hooks/use-auth'
import { useEducatorPrograms } from '@/hooks/use-educator-programs'
import { useToast } from '@/hooks/use-toast'
import { getPrograms } from '@/services/programs'
import { displayProgramName, isMetanoiaProgram } from '@/lib/program-utils'
import { createDiscovery } from '@/services/discoveries'

export default function DiscoveryForm() {
  const navigate = useNavigate()
  const location = useLocation()
  const { user } = useAuth()
  const educatorProgramIds = useEducatorPrograms()
  const { toast } = useToast()

  const queryParams = new URLSearchParams(location.search)
  const queryParticipant = queryParams.get('participant')
  const queryProgram = queryParams.get('program')

  const [programs, setPrograms] = useState<any[]>([])
  const [selectedProgramId, setSelectedProgramId] = useState<string>(queryProgram || '')
  const [selectedParticipantId, setSelectedParticipantId] = useState<string>(queryParticipant || '')
  const [participantsList, setParticipantsList] = useState<any[]>([])
  const [loadingParticipants, setLoadingParticipants] = useState(false)
  const [loading, setLoading] = useState(false)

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
  }, [user?.role, educatorProgramIds.join(',')])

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
  }, [user?.role, educatorProgramIds.join(','), selectedProgramId])

  // Se veio participante na query string, carregar seus dados básicos para pré-preencher caso deseje
  useEffect(() => {
    if (queryParticipant) {
      pb.collection('participants')
        .getOne(queryParticipant, { expand: 'program_id' })
        .then((part) => {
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
  }, [queryParticipant])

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

  const handleSave = async () => {
    if (!selectedParticipantId) {
      return toast({
        description: 'Selecione um cliente antes de salvar as descobertas.',
        variant: 'destructive',
      })
    }

    setLoading(true)
    try {
      // Cada save cria um NOVO registro em discoveries, preservando a data de preenchimento (created)
      await createDiscovery({
        participant_id: selectedParticipantId,
        personal_history: formData.personal_history,
        company_name: formData.company_name,
        company_business: formData.company_business,
        company_challenge: formData.company_challenge,
        personal_challenge: formData.personal_challenge,
        indispensable: formData.indispensable,
        desires: formData.desires,
        health_restrictions: formData.health_restrictions,
      })

      toast({
        title: 'Descobertas registradas!',
        description: 'Novo registro de descobertas salvo com sucesso no histórico.',
      })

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

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-16">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate(-1)}>
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl sm:text-3xl font-serif font-bold text-gray-900">
                Novas Descobertas
              </h1>
              <span className="p-1.5 rounded-md bg-metanoia-orange-100 text-metanoia-orange-700">
                <Sparkles className="w-4 h-4 text-metanoia-orange-500" />
              </span>
            </div>
            <p className="text-sm text-muted-foreground">
              Aprofundamento, contexto pessoal e profissional do cliente. Cada preenchimento cria um
              novo registro histórico.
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
            Salvar Descobertas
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
            Selecione o programa e o cliente para registrar esta descoberta.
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
        </CardContent>
      </Card>

      {/* Formulário de Descobertas: Campos solicitados */}
      <div className="space-y-6">
        {/* Bloco 1: Histórico Pessoal */}
        <Card className="border-stone-200">
          <CardHeader className="pb-3 border-b border-stone-100">
            <CardTitle className="text-base sm:text-lg flex items-center gap-2 text-stone-900">
              <User className="w-4 h-4 text-primary" /> Histórico pessoal
            </CardTitle>
            <CardDescription>
              Trajetória de vida, momentos marcantes, formação e vivências fundamentais do
              participante.
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-4">
            <Textarea
              placeholder="Descreva a história de vida, origens, marcos importantes e formação do cliente..."
              rows={4}
              value={formData.personal_history}
              onChange={(e) => handleChange('personal_history', e.target.value)}
              className="bg-white leading-relaxed"
            />
          </CardContent>
        </Card>

        {/* Bloco 2: Contexto da Empresa & Negócio */}
        <Card className="border-stone-200">
          <CardHeader className="pb-3 border-b border-stone-100">
            <CardTitle className="text-base sm:text-lg flex items-center gap-2 text-stone-900">
              <Building2 className="w-4 h-4 text-primary" /> Contexto da Empresa & Negócio
            </CardTitle>
            <CardDescription>
              Informações sobre a organização em que o participante atua e seus desafios.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 pt-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="font-semibold text-stone-800">
                  Nome da empresa em que trabalha
                </Label>
                <Input
                  placeholder="Ex: Grupo Metanoia, Acrópole..."
                  value={formData.company_name}
                  onChange={(e) => handleChange('company_name', e.target.value)}
                  className="bg-white"
                />
              </div>

              <div className="space-y-2">
                <Label className="font-semibold text-stone-800">Qual o negócio da empresa?</Label>
                <Input
                  placeholder="Ex: Consultoria estratégica, Indústria têxtil..."
                  value={formData.company_business}
                  onChange={(e) => handleChange('company_business', e.target.value)}
                  className="bg-white"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label className="font-semibold text-stone-800">Qual o desafio da empresa?</Label>
              <Textarea
                placeholder="Descreva os principais desafios estratégicos, de mercado, cultura ou crescimento enfrentados pela organização..."
                rows={3}
                value={formData.company_challenge}
                onChange={(e) => handleChange('company_challenge', e.target.value)}
                className="bg-white leading-relaxed"
              />
            </div>
          </CardContent>
        </Card>

        {/* Bloco 3: Desafios Pessoais, Indispensáveis e Desejos */}
        <Card className="border-stone-200">
          <CardHeader className="pb-3 border-b border-stone-100">
            <CardTitle className="text-base sm:text-lg flex items-center gap-2 text-stone-900">
              <Target className="w-4 h-4 text-metanoia-orange-500" /> Desafios, Valores e Desejos
            </CardTitle>
            <CardDescription>
              O que move o cliente, seus maiores objetivos e prioridades inegociáveis.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5 pt-4">
            <div className="space-y-2">
              <Label className="font-semibold text-stone-800 flex items-center gap-1.5">
                <span>Qual o seu desafio?</span>
                <span className="text-xs text-muted-foreground font-normal">
                  (Desafio pessoal / de liderança)
                </span>
              </Label>
              <Textarea
                placeholder="Qual o maior desafio individual ou de liderança que o participante vivencia no momento?"
                rows={3}
                value={formData.personal_challenge}
                onChange={(e) => handleChange('personal_challenge', e.target.value)}
                className="bg-white leading-relaxed"
              />
            </div>

            <div className="space-y-2">
              <Label className="font-semibold text-stone-800 flex items-center gap-1.5">
                <span>O que é indispensável para você?</span>
                <span className="text-xs text-muted-foreground font-normal">
                  (Valores inegociáveis e prioridades essenciais)
                </span>
              </Label>
              <Textarea
                placeholder="Valores, princípios, momentos com família, tempo de estudo, rituais sagrados..."
                rows={3}
                value={formData.indispensable}
                onChange={(e) => handleChange('indispensable', e.target.value)}
                className="bg-white leading-relaxed"
              />
            </div>

            <div className="space-y-2">
              <Label className="font-semibold text-stone-800 flex items-center gap-1.5">
                <span>Quais os seus desejos?</span>
                <span className="text-xs text-muted-foreground font-normal">
                  (Sonhos, aspirações futuras e realizações buscadas)
                </span>
              </Label>
              <Textarea
                placeholder="Sonhos para a carreira, vida pessoal, impacto legado e aspirações futuras..."
                rows={3}
                value={formData.desires}
                onChange={(e) => handleChange('desires', e.target.value)}
                className="bg-white leading-relaxed"
              />
            </div>
          </CardContent>
        </Card>

        {/* Bloco 4: Restrições de Saúde e Cuidados Especiais */}
        <Card className="border-stone-200">
          <CardHeader className="pb-3 border-b border-stone-100">
            <CardTitle className="text-base sm:text-lg flex items-center gap-2 text-stone-900">
              <Heart className="w-4 h-4 text-red-500" /> Saúde e Cuidados Especiais
            </CardTitle>
            <CardDescription>
              Atenção com restrições alimentares, alergias e cuidados específicos para encontros
              presenciais e imersões.
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-4">
            <div className="space-y-2">
              <Label className="font-semibold text-stone-800">
                Alguma restrição de saúde, alergias, etc?
              </Label>
              <Textarea
                placeholder="Alergias alimentares (glúten, lactose, frutos do mar), restrições médicas, preferências de ambiente..."
                rows={3}
                value={formData.health_restrictions}
                onChange={(e) => handleChange('health_restrictions', e.target.value)}
                className="bg-white leading-relaxed"
              />
            </div>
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
            Salvar Descobertas
          </Button>
        </div>
      </div>
    </div>
  )
}
