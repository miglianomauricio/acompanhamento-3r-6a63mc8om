import { useEffect, useState, useRef } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import pb from '@/lib/pocketbase/client'
import { useRealtime } from '@/hooks/use-realtime'
import { useToast } from '@/hooks/use-toast'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Badge } from '@/components/ui/badge'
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
import {
  Plus,
  Calendar,
  Clock,
  MapPin,
  CheckCircle,
  Trash2,
  Loader2,
  Pencil,
  Mail,
  Phone,
  Cake,
  Save,
  BookOpen,
  Sparkles,
  TrendingUp,
  Target,
  Briefcase,
  Lightbulb,
  CheckCircle2,
  Upload,
  User,
  ChevronDown,
  ChevronUp,
} from 'lucide-react'
import { format } from 'date-fns'
import { CalendarExport } from '@/components/CalendarExport'
import { DeleteConfirmationDialog } from '@/components/DeleteConfirmationDialog'
import { deleteCommitment } from '@/services/commitments'
import { deleteConversation } from '@/services/conversations'
import { getErrorMessage, extractFieldErrors, type FieldErrors } from '@/lib/pocketbase/errors'
import { canDeleteParticipant } from '@/lib/delete-permissions'
import { useAuth } from '@/hooks/use-auth'
import { useEducatorPrograms } from '@/hooks/use-educator-programs'
import { ParticipantAvatar } from '@/components/ParticipantAvatar'
import { getPrograms } from '@/services/programs'
import { isMetanoiaProgram } from '@/lib/program-utils'
import { ProgramName } from '@/components/ProgramName'

const FORMAT_LABELS: Record<string, string> = {
  presencial: 'Presencial',
  video: 'Vídeo',
  telefone: 'Telefone',
}

export default function ParticipantDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { toast } = useToast()
  const { user } = useAuth()
  const educatorProgramIds = useEducatorPrograms()
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [participant, setParticipant] = useState<any>(null)
  const [conversations, setConversations] = useState<any[]>([])
  const [commitments, setCommitments] = useState<any[]>([])
  const [programs, setPrograms] = useState<any[]>([])
  const [deleting, setDeleting] = useState(false)
  const [savingParticipant, setSavingParticipant] = useState(false)
  const [showEditForm, setShowEditForm] = useState(false)

  // Edit form state
  const [avatarFile, setAvatarFile] = useState<File | null>(null)
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [formData, setFormData] = useState({
    name: '',
    birth_date: '',
    celular: '',
    email: '',
    company: '',
    role: '',
    program_id: '',
    team: '',
    status: 'ativo',
    periodicity_days: 15,
    next_date: '',
    goals: '',
  })

  useEffect(() => {
    getPrograms()
      .then((progs) => setPrograms(progs.filter((p) => isMetanoiaProgram(p.name))))
      .catch(() => {})
  }, [])

  const handleDelete = async (e: React.MouseEvent) => {
    e.preventDefault()
    if (!id) return
    setDeleting(true)
    try {
      await pb.collection('participants').delete(id)
      toast({ description: 'Participante excluído com sucesso.' })
      navigate('/participants')
    } catch (err) {
      console.error(err)
      toast({
        description: getErrorMessage(err),
        variant: 'destructive',
      })
    } finally {
      setDeleting(false)
    }
  }

  const loadData = async () => {
    if (!id) return
    try {
      const p = await pb.collection('participants').getOne(id, { expand: 'program_id,educador_id' })
      setParticipant(p)
      setFormData({
        name: p.name || '',
        birth_date: p.birth_date ? p.birth_date.split('T')[0] : '',
        celular: p.celular || '',
        email: p.email || '',
        company: p.company || '',
        role: p.role || '',
        program_id: p.program_id || '',
        team: p.team || '',
        status: p.status || 'ativo',
        periodicity_days: p.periodicity_days || 15,
        next_date: p.next_date ? p.next_date.split('T')[0] : '',
        goals: p.goals || '',
      })
      if (p.avatar) {
        setAvatarPreview(pb.files.getUrl(p, p.avatar))
      }

      const convs = await pb.collection('conversations').getFullList({
        filter: `participant_id = "${id}"`,
        sort: '-date,-created',
      })
      setConversations(convs)

      const comms = await pb.collection('commitments').getFullList({
        filter: `participant_id = "${id}"`,
        sort: 'deadline',
      })
      setCommitments(comms)
    } catch (e) {
      console.error(e)
    }
  }

  useEffect(() => {
    loadData()
  }, [id])
  useRealtime('conversations', () => loadData())
  useRealtime('commitments', () => loadData())
  useRealtime('participants', () => loadData())

  const handleFormChange = (field: string, value: any) => {
    setFormData((prev) => ({ ...prev, [field]: value }))
  }

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (avatarPreview && avatarPreview.startsWith('blob:')) {
      URL.revokeObjectURL(avatarPreview)
    }
    setAvatarFile(file)
    setAvatarPreview(URL.createObjectURL(file))
  }

  const handleSaveParticipant = async () => {
    if (!formData.name.trim()) {
      return toast({ description: 'Nome é obrigatório.', variant: 'destructive' })
    }
    setSavingParticipant(true)
    setFieldErrors({})
    try {
      const fd = new FormData()
      fd.append('name', formData.name)
      if (formData.birth_date) {
        fd.append('birth_date', new Date(formData.birth_date).toISOString())
      } else {
        fd.append('birth_date', '')
      }
      fd.append('celular', formData.celular)
      fd.append('email', formData.email)
      fd.append('company', formData.company)
      fd.append('role', formData.role)
      fd.append('program_id', formData.program_id)
      fd.append('team', formData.team)
      fd.append('status', formData.status)
      fd.append('periodicity_days', String(formData.periodicity_days))
      if (formData.next_date) {
        fd.append('next_date', new Date(formData.next_date).toISOString())
      } else {
        fd.append('next_date', '')
      }
      fd.append('goals', formData.goals)
      if (avatarFile) {
        fd.append('avatar', avatarFile)
      }

      await pb.collection('participants').update(id!, fd)
      toast({ description: 'Dados do participante atualizados com sucesso.' })
      setShowEditForm(false)
      loadData()
    } catch (e) {
      console.error(e)
      setFieldErrors(extractFieldErrors(e))
      toast({ description: getErrorMessage(e), variant: 'destructive' })
    } finally {
      setSavingParticipant(false)
    }
  }

  if (!participant) {
    return (
      <div className="flex items-center justify-center py-24 text-muted-foreground">
        <Loader2 className="w-6 h-6 animate-spin mr-2" />
        Carregando participante...
      </div>
    )
  }

  return (
    <div className="max-w-5xl mx-auto space-y-8 pb-16">
      {/* Top Header */}
      <div className="flex flex-col md:flex-row gap-6 justify-between items-start md:items-center bg-white p-6 rounded-xl border shadow-sm">
        <div className="flex items-center gap-5">
          <ParticipantAvatar
            name={participant.name}
            avatarUrl={participant.avatar ? pb.files.getUrl(participant, participant.avatar) : null}
            size="lg"
          />
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-2xl sm:text-3xl font-serif font-bold text-gray-900">
                {participant.name}
              </h1>
              <Badge
                variant="outline"
                className={
                  participant.status === 'ativo'
                    ? 'border-green-300 bg-green-50 text-green-700'
                    : participant.status === 'concluido'
                      ? 'border-blue-300 bg-blue-50 text-blue-700'
                      : 'border-stone-300 bg-stone-50 text-stone-700'
                }
              >
                {participant.status === 'ativo'
                  ? 'Ativo'
                  : participant.status === 'concluido'
                    ? 'Concluído'
                    : 'Pausado'}
              </Badge>
            </div>
            <p className="text-muted-foreground mt-0.5 text-sm sm:text-base">
              {participant.role || 'Participante'}
              {participant.company ? ` • ${participant.company}` : ''}
              {participant.expand?.program_id?.name ? (
                <>
                  {' '}
                  •{' '}
                  <ProgramName
                    name={participant.expand.program_id.name}
                    className="text-primary font-medium"
                  />
                </>
              ) : null}
            </p>
            <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground mt-2">
              {participant.birth_date && (
                <span className="flex items-center gap-1">
                  <Cake className="w-3.5 h-3.5 text-primary" />
                  {format(new Date(participant.birth_date), 'dd/MM/yyyy')}
                </span>
              )}
              {participant.celular && (
                <span className="flex items-center gap-1">
                  <Phone className="w-3.5 h-3.5 text-primary" />
                  {participant.celular}
                </span>
              )}
              {participant.email && (
                <span className="flex items-center gap-1">
                  <Mail className="w-3.5 h-3.5 text-primary" />
                  {participant.email}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 sm:gap-3 w-full md:w-auto justify-start md:justify-end">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowEditForm(!showEditForm)}
            className="flex items-center gap-1.5"
          >
            <Pencil className="w-4 h-4" />
            {showEditForm ? 'Ocultar Edição' : 'Editar Cadastro'}
          </Button>
          <Button variant="outline" size="sm" asChild>
            <Link to={`/participants/${id}/relatorio`}>
              <BookOpen className="w-4 h-4 mr-1.5" /> Relatório
            </Link>
          </Button>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                className="text-red-600 border-red-200 hover:bg-red-50 hover:text-red-700"
              >
                <Trash2 className="w-4 h-4 mr-1.5" /> Excluir
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Excluir Participante</AlertDialogTitle>
                <AlertDialogDescription>
                  Tem certeza que deseja excluir este participante? Todas as conversas e
                  compromissos serão removidos permanentemente.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancelar</AlertDialogCancel>
                <AlertDialogAction
                  onClick={handleDelete}
                  disabled={deleting}
                  className="bg-red-600 hover:bg-red-700"
                >
                  {deleting && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                  Confirmar Exclusão
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </div>

      {/* Accordion/Collapsible Cadastro e Edição do Participante */}
      {showEditForm && (
        <Card className="border-primary/30 shadow-md animate-in fade-in-50 duration-200">
          <CardHeader className="bg-stone-50/70 border-b flex flex-row items-center justify-between py-4">
            <div>
              <CardTitle className="text-lg font-serif">Edição do Participante</CardTitle>
              <CardDescription>
                Atualize as informações cadastrais e dados da jornada
              </CardDescription>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowEditForm(false)}
              className="text-muted-foreground"
            >
              Fechar
            </Button>
          </CardHeader>
          <CardContent className="space-y-6 pt-6">
            <div className="space-y-2">
              <Label>Foto do Participante</Label>
              <div className="flex items-center gap-4">
                {avatarPreview ? (
                  <img
                    src={avatarPreview}
                    alt="Preview"
                    className="w-16 h-16 rounded-full object-cover border-2 border-stone-200"
                  />
                ) : (
                  <div className="w-16 h-16 rounded-full bg-stone-100 flex items-center justify-center text-stone-400 text-xl font-bold">
                    {formData.name.charAt(0).toUpperCase() || '?'}
                  </div>
                )}
                <input
                  type="file"
                  accept="image/*"
                  ref={fileInputRef}
                  onChange={handleAvatarChange}
                  className="hidden"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload className="w-4 h-4 mr-2" />
                  {avatarPreview ? 'Trocar foto' : 'Adicionar foto'}
                </Button>
              </div>
              {fieldErrors.avatar && <p className="text-sm text-red-500">{fieldErrors.avatar}</p>}
            </div>

            <div className="space-y-2">
              <Label>Nome *</Label>
              <Input
                value={formData.name}
                onChange={(e) => handleFormChange('name', e.target.value)}
                placeholder="Nome do participante"
              />
              {fieldErrors.name && <p className="text-sm text-red-500">{fieldErrors.name}</p>}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label>Data de Nascimento</Label>
                <Input
                  type="date"
                  value={formData.birth_date}
                  onChange={(e) => handleFormChange('birth_date', e.target.value)}
                />
                {fieldErrors.birth_date && (
                  <p className="text-sm text-red-500">{fieldErrors.birth_date}</p>
                )}
              </div>
              <div className="space-y-2">
                <Label>Número do Celular</Label>
                <Input
                  type="tel"
                  value={formData.celular}
                  onChange={(e) => handleFormChange('celular', e.target.value)}
                  placeholder="(00) 00000-0000"
                />
                {fieldErrors.celular && (
                  <p className="text-sm text-red-500">{fieldErrors.celular}</p>
                )}
              </div>
              <div className="space-y-2">
                <Label>E-mail</Label>
                <Input
                  type="email"
                  value={formData.email}
                  onChange={(e) => handleFormChange('email', e.target.value)}
                  placeholder="participante@exemplo.com"
                />
                {fieldErrors.email && <p className="text-sm text-red-500">{fieldErrors.email}</p>}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Empresa</Label>
                <Input
                  value={formData.company}
                  onChange={(e) => handleFormChange('company', e.target.value)}
                  placeholder="Nome da empresa"
                />
              </div>
              <div className="space-y-2">
                <Label>Cargo</Label>
                <Input
                  value={formData.role}
                  onChange={(e) => handleFormChange('role', e.target.value)}
                  placeholder="Cargo ou função"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Programa *</Label>
                <Select
                  value={formData.program_id}
                  onValueChange={(v) => handleFormChange('program_id', v)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione um programa" />
                  </SelectTrigger>
                  <SelectContent>
                    {programs.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        <ProgramName name={p.name} />
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Equipe</Label>
                <Input
                  value={formData.team}
                  onChange={(e) => handleFormChange('team', e.target.value)}
                  placeholder="Nome da equipe/unidade"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label>Status</Label>
                <Select
                  value={formData.status}
                  onValueChange={(v) => handleFormChange('status', v)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ativo">Ativo</SelectItem>
                    <SelectItem value="concluido">Concluído</SelectItem>
                    <SelectItem value="pausado">Pausado</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Periodicidade (dias)</Label>
                <Input
                  type="number"
                  value={formData.periodicity_days}
                  onChange={(e) => handleFormChange('periodicity_days', Number(e.target.value))}
                />
              </div>
              <div className="space-y-2">
                <Label>Próxima Data</Label>
                <Input
                  type="date"
                  value={formData.next_date}
                  onChange={(e) => handleFormChange('next_date', e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Objetivos da Jornada</Label>
              <Textarea
                rows={3}
                value={formData.goals}
                onChange={(e) => handleFormChange('goals', e.target.value)}
                placeholder="Metas de desenvolvimento e prioridades estratégicas..."
              />
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t">
              <Button variant="outline" onClick={() => setShowEditForm(false)}>
                Cancelar
              </Button>
              <Button onClick={handleSaveParticipant} disabled={savingParticipant}>
                {savingParticipant ? (
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                ) : (
                  <Save className="w-4 h-4 mr-2" />
                )}
                Salvar Alterações
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Tabs: Diário de Conversas (Chronological Journal) & Compromissos */}
      <Tabs defaultValue="diary" className="space-y-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b pb-2">
          <TabsList className="bg-transparent border-0 rounded-none h-auto p-0 space-x-6">
            <TabsTrigger
              value="diary"
              className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent px-1 py-2 font-medium text-base"
            >
              Diário de Conversas ({conversations.length})
            </TabsTrigger>
            <TabsTrigger
              value="commitments"
              className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent px-1 py-2 font-medium text-base"
            >
              Compromissos ({commitments.length})
            </TabsTrigger>
          </TabsList>
        </div>

        {/* Tab 1: Diário de Conversas */}
        <TabsContent value="diary" className="space-y-6 pt-2">
          {/* Top Add Conversation Action Box */}
          <Link
            to={`/participants/${id}/conversations/new`}
            className="block group focus:outline-none"
          >
            <div className="border-2 border-dashed border-primary/40 group-hover:border-primary group-hover:bg-primary/5 transition-all rounded-xl p-5 sm:p-6 bg-stone-50/50 flex items-center justify-between gap-4 shadow-sm">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-full bg-primary/10 group-hover:bg-primary group-hover:text-white text-primary flex items-center justify-center transition-colors">
                  <Plus className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="font-semibold text-lg text-gray-900 group-hover:text-primary transition-colors">
                    Adicionar Conversa
                  </h3>
                  <p className="text-sm text-muted-foreground">
                    Registrar nova conversa no diário de <strong>{participant.name}</strong> com
                    transcrição ou preenchimento guiado.
                  </p>
                </div>
              </div>
              <Button className="shrink-0 group-hover:bg-primary bg-primary/90 pointer-events-none hidden sm:inline-flex">
                <Plus className="w-4 h-4 mr-1.5" /> Nova Conversa
              </Button>
            </div>
          </Link>

          {/* Chronological List of Conversations */}
          {conversations.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground bg-stone-50/60 border rounded-xl border-dashed">
              <BookOpen className="w-10 h-10 mx-auto text-stone-300 mb-2" />
              <p className="font-medium">Nenhuma conversa registrada no diário ainda.</p>
              <p className="text-sm text-stone-500 mt-1">
                Clique na caixa acima para adicionar a primeira conversa com este participante.
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              {conversations.map((conv, index) => {
                const convDateStr = conv.date
                  ? format(new Date(conv.date), "dd 'de' MMMM 'de' yyyy", {
                      // fallback format
                    })
                  : 'Data não informada'
                const convDateFormatted = conv.date
                  ? format(new Date(conv.date), 'dd/MM/yyyy')
                  : 'Data não definida'

                return (
                  <Card
                    key={conv.id}
                    className="overflow-hidden border-stone-200 shadow-sm hover:shadow transition-all"
                  >
                    {/* Header with Date and Meta */}
                    <CardHeader className="bg-stone-50/80 border-b border-stone-100 py-3.5 px-6">
                      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
                        <div className="flex items-center gap-3 flex-wrap">
                          <div className="flex items-center gap-2">
                            <Calendar className="w-4 h-4 text-primary" />
                            <span className="font-serif font-bold text-lg text-stone-900">
                              {convDateFormatted}
                            </span>
                          </div>
                          <Badge variant="secondary" className="text-xs">
                            {FORMAT_LABELS[conv.format] || conv.format || 'Conversa'}
                          </Badge>
                          {conv.duration ? (
                            <span className="text-xs text-muted-foreground flex items-center gap-1">
                              <Clock className="w-3.5 h-3.5" /> {conv.duration} min
                            </span>
                          ) : null}
                        </div>

                        <div className="flex items-center gap-1.5 self-end sm:self-auto">
                          <Button variant="ghost" size="sm" className="h-8 text-xs" asChild>
                            <Link to={`/conversations/${conv.id}/edit`}>
                              <Pencil className="w-3.5 h-3.5 mr-1" /> Editar
                            </Link>
                          </Button>
                          {canDeleteParticipant(user, participant, educatorProgramIds) && (
                            <DeleteConfirmationDialog
                              title="Apagar Conversa"
                              description={
                                <>
                                  Tem certeza que deseja apagar a conversa de{' '}
                                  <strong>{convDateFormatted}</strong>? Esta ação não pode ser
                                  desfeita.
                                </>
                              }
                              onConfirm={() => deleteConversation(conv.id)}
                              onSuccessMessage="Conversa apagada com sucesso."
                            />
                          )}
                        </div>
                      </div>
                    </CardHeader>

                    <CardContent className="p-6 space-y-6">
                      {/* Síntese Geral Box */}
                      {conv.synthesis && (
                        <div className="p-4 bg-amber-50/50 rounded-lg text-stone-800 border-l-4 border-amber-400">
                          <span className="text-xs font-bold uppercase tracking-wider text-amber-800 block mb-1">
                            Síntese da Conversa
                          </span>
                          <p className="italic text-sm sm:text-base leading-relaxed">
                            "{conv.synthesis}"
                          </p>
                        </div>
                      )}

                      {/* Boxes: Metodologia Prosa & 3R */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {/* Revelação */}
                        <div className="p-4 rounded-lg bg-stone-50/50 border border-stone-200/80 space-y-1.5">
                          <div className="flex items-center gap-1.5 text-primary font-semibold text-sm">
                            <Sparkles className="w-4 h-4" />
                            <span>Revelação</span>
                          </div>
                          <p className="text-sm text-stone-700 whitespace-pre-wrap leading-relaxed">
                            {conv.consciencia || (
                              <span className="text-stone-400 italic">Não informado</span>
                            )}
                          </p>
                        </div>

                        {/* Significação */}
                        <div className="p-4 rounded-lg bg-stone-50/50 border border-stone-200/80 space-y-1.5">
                          <div className="flex items-center gap-1.5 text-primary font-semibold text-sm">
                            <Lightbulb className="w-4 h-4" />
                            <span>Significação</span>
                          </div>
                          <p className="text-sm text-stone-700 whitespace-pre-wrap leading-relaxed">
                            {conv.escolha || (
                              <span className="text-stone-400 italic">Não informado</span>
                            )}
                          </p>
                        </div>

                        {/* Experimentação */}
                        <div className="p-4 rounded-lg bg-stone-50/50 border border-stone-200/80 space-y-1.5">
                          <div className="flex items-center gap-1.5 text-amber-700 font-semibold text-sm">
                            <Target className="w-4 h-4" />
                            <span>Experimentação</span>
                          </div>
                          <p className="text-sm text-stone-700 whitespace-pre-wrap leading-relaxed">
                            {conv.realizacao || (
                              <span className="text-stone-400 italic">Não informado</span>
                            )}
                          </p>
                        </div>

                        {/* Incorporação */}
                        <div className="p-4 rounded-lg bg-stone-50/50 border border-stone-200/80 space-y-1.5">
                          <div className="flex items-center gap-1.5 text-amber-700 font-semibold text-sm">
                            <TrendingUp className="w-4 h-4" />
                            <span>Incorporação</span>
                          </div>
                          <p className="text-sm text-stone-700 whitespace-pre-wrap leading-relaxed">
                            {conv.impacto || (
                              <span className="text-stone-400 italic">Não informado</span>
                            )}
                          </p>
                        </div>

                        {/* Realizações (3R) */}
                        <div className="p-4 rounded-lg bg-stone-50/50 border border-stone-200/80 space-y-1.5">
                          <div className="flex items-center gap-1.5 text-stone-900 font-semibold text-sm">
                            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                            <span>Realizações (3R)</span>
                          </div>
                          <p className="text-sm text-stone-700 whitespace-pre-wrap leading-relaxed">
                            {conv.realizacoes || (
                              <span className="text-stone-400 italic">Não informado</span>
                            )}
                          </p>
                        </div>

                        {/* Resultados (3R) */}
                        <div className="p-4 rounded-lg bg-stone-50/50 border border-stone-200/80 space-y-1.5">
                          <div className="flex items-center gap-1.5 text-stone-900 font-semibold text-sm">
                            <Briefcase className="w-4 h-4 text-emerald-600" />
                            <span>Resultados (3R)</span>
                          </div>
                          <p className="text-sm text-stone-700 whitespace-pre-wrap leading-relaxed">
                            {conv.resultados || (
                              <span className="text-stone-400 italic">Não informado</span>
                            )}
                          </p>
                        </div>

                        {/* Região de Lucro (3R) */}
                        <div className="p-4 rounded-lg bg-stone-50/50 border border-stone-200/80 space-y-1.5">
                          <div className="flex items-center gap-1.5 text-stone-900 font-semibold text-sm">
                            <TrendingUp className="w-4 h-4 text-emerald-600" />
                            <span>Região de Lucro (3R)</span>
                          </div>
                          <p className="text-sm text-stone-700 whitespace-pre-wrap leading-relaxed">
                            {conv.regiao_de_lucro || (
                              <span className="text-stone-400 italic">Não informado</span>
                            )}
                          </p>
                        </div>

                        {/* Índice de Percepção de Progresso */}
                        <div className="p-4 rounded-lg bg-stone-50/50 border border-stone-200/80 space-y-1.5">
                          <div className="flex items-center justify-between">
                            <span className="text-stone-900 font-semibold text-sm">
                              Índice de Percepção de Progresso
                            </span>
                            {conv.self_perception_index != null && (
                              <Badge variant="default" className="bg-primary text-xs font-bold">
                                {conv.self_perception_index} / 10
                              </Badge>
                            )}
                          </div>
                          {conv.self_perception_index != null ? (
                            <div className="pt-2">
                              <div className="relative w-full h-2.5 bg-stone-200 rounded-full overflow-hidden">
                                <div
                                  className="h-full bg-primary rounded-full transition-all duration-300"
                                  style={{
                                    width: `${(conv.self_perception_index / 10) * 100}%`,
                                  }}
                                />
                              </div>
                              <div className="flex justify-between mt-1 text-[10px] text-muted-foreground">
                                <span>0</span>
                                <span>5 (Moderado)</span>
                                <span>10</span>
                              </div>
                            </div>
                          ) : (
                            <p className="text-sm text-stone-400 italic">Não informado</p>
                          )}
                        </div>
                      </div>

                      {/* Continuidade / Próximos Passos if any */}
                      {conv.continuidade && (
                        <div className="p-3 bg-stone-100/70 rounded-lg text-xs sm:text-sm text-stone-700 space-y-1">
                          <span className="font-semibold text-stone-900 block">
                            Continuidade & Próximos Passos:
                          </span>
                          <p className="whitespace-pre-wrap">{conv.continuidade}</p>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                )
              })}
            </div>
          )}
        </TabsContent>

        {/* Tab 2: Compromissos */}
        <TabsContent value="commitments" className="pt-2">
          <div className="grid sm:grid-cols-2 gap-4">
            {commitments.map((c) => (
              <Card key={c.id} className={c.status === 'realizado' ? 'bg-stone-50 opacity-70' : ''}>
                <CardContent className="p-4 flex gap-3">
                  <CheckCircle
                    className={`w-5 h-5 shrink-0 ${c.status === 'realizado' ? 'text-green-500' : 'text-stone-300'}`}
                  />
                  <div className="flex-1">
                    <p
                      className={`font-medium ${c.status === 'realizado' ? 'line-through text-stone-500' : ''}`}
                    >
                      {c.description}
                    </p>
                    {c.deadline && (
                      <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
                        <Calendar className="w-3 h-3" />{' '}
                        {format(new Date(c.deadline), 'dd/MM/yyyy HH:mm')}
                      </p>
                    )}
                    {c.deadline && (
                      <div className="mt-2">
                        <CalendarExport
                          title={`${c.description} — ${participant.name}`}
                          description={`Reunião com ${participant.name}: ${c.description}`}
                          startDate={new Date(c.deadline)}
                        />
                      </div>
                    )}
                    {canDeleteParticipant(user, participant, educatorProgramIds) && (
                      <div className="mt-2">
                        <DeleteConfirmationDialog
                          title="Excluir Compromisso"
                          description={
                            <>
                              Tem certeza que deseja excluir o compromisso{' '}
                              <strong>{c.description}</strong>? Esta ação não pode ser desfeita.
                            </>
                          }
                          onConfirm={() => deleteCommitment(c.id)}
                          onSuccessMessage="Compromisso excluído com sucesso."
                        />
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
            {commitments.length === 0 && (
              <div className="col-span-full text-center py-12 text-muted-foreground bg-stone-50 border rounded-lg border-dashed">
                Nenhum compromisso registrado para este participante.
              </div>
            )}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  )
}
