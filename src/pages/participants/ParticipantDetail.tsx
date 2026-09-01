import { useEffect, useState, useRef } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import pb from '@/lib/pocketbase/client'
import { useAuth } from '@/hooks/use-auth'
import { useEducatorPrograms } from '@/hooks/use-educator-programs'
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
  Save,
  ArrowLeft,
  Loader2,
  Upload,
  BookOpen,
  Trash2,
  User,
  Calendar,
  Phone,
  Mail,
  Building,
  Briefcase,
  Target,
} from 'lucide-react'
import { useToast } from '@/hooks/use-toast'
import { getPrograms } from '@/services/programs'
import { isMetanoiaProgram } from '@/lib/program-utils'
import { ProgramName } from '@/components/ProgramName'
import { ImageCropDialog } from '@/components/ImageCropDialog'
import { extractFieldErrors, getErrorMessage, type FieldErrors } from '@/lib/pocketbase/errors'
import { canDeleteParticipant, canEditParticipant } from '@/lib/delete-permissions'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Lock } from 'lucide-react'

export default function ParticipantDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const { toast } = useToast()
  const educatorProgramIds = useEducatorPrograms()
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [participant, setParticipant] = useState<any>(null)
  const [programs, setPrograms] = useState<any[]>([])
  const [rawImageSrc, setRawImageSrc] = useState<string | null>(null)
  const [cropModalOpen, setCropModalOpen] = useState(false)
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

  const isEditable = canEditParticipant(user, participant, educatorProgramIds)

  useEffect(() => {
    getPrograms()
      .then((progs) => setPrograms(progs.filter((p) => isMetanoiaProgram(p.name))))
      .catch(() => {})
  }, [])

  const loadData = async () => {
    if (!id) return
    try {
      const data = await pb
        .collection('participants')
        .getOne(id, { expand: 'program_id,educador_id' })
      setParticipant(data)
      setFormData({
        name: data.name || '',
        birth_date: data.birth_date ? data.birth_date.split('T')[0] : '',
        celular: data.celular || '',
        email: data.email || '',
        company: data.company || '',
        role: data.role || '',
        program_id: data.program_id || '',
        team: data.team || '',
        status: data.status || 'ativo',
        periodicity_days: data.periodicity_days || 15,
        next_date: data.next_date ? data.next_date.split('T')[0] : '',
        goals: data.goals || '',
      })
      if (data.avatar) {
        setAvatarPreview(pb.files.getUrl(data, data.avatar))
      }
    } catch (e) {
      console.error(e)
      toast({ description: 'Erro ao carregar cliente.', variant: 'destructive' })
      navigate('/participants')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [id])

  const handleChange = (field: string, value: any) =>
    setFormData((prev) => ({ ...prev, [field]: value }))

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const objectUrl = URL.createObjectURL(file)
    setRawImageSrc(objectUrl)
    setCropModalOpen(true)
    e.target.value = ''
  }

  const handleCropComplete = (croppedBlob: Blob, croppedUrl: string) => {
    if (avatarPreview && avatarPreview.startsWith('blob:')) {
      URL.revokeObjectURL(avatarPreview)
    }
    const file = new File([croppedBlob], 'avatar.jpg', { type: 'image/jpeg' })
    setAvatarFile(file)
    setAvatarPreview(croppedUrl)
    setFieldErrors((prev) => ({ ...prev, avatar: '' }))
  }

  const handleSave = async () => {
    if (!formData.name.trim()) {
      return toast({ description: 'Nome é obrigatório.', variant: 'destructive' })
    }
    setSaving(true)
    setFieldErrors({})
    try {
      const fd = new FormData()
      fd.append('name', formData.name)
      if (formData.birth_date) {
        fd.append(
          'birth_date',
          formData.birth_date.includes('T')
            ? formData.birth_date
            : `${formData.birth_date} 12:00:00.000Z`,
        )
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
        fd.append(
          'next_date',
          formData.next_date.includes('T')
            ? formData.next_date
            : `${formData.next_date} 12:00:00.000Z`,
        )
      } else {
        fd.append('next_date', '')
      }
      fd.append('goals', formData.goals)
      if (avatarFile) {
        fd.append('avatar', avatarFile)
      }

      const updatedParticipant = await pb.collection('participants').update(id!, fd)

      // Sincronização automática com a tabela users
      const targetUserId = updatedParticipant.user_id
      const targetEmail = updatedParticipant.email

      const userUpdateData: Record<string, any> = {
        name: formData.name.trim(),
        celular: formData.celular.trim(),
      }
      if (formData.birth_date) {
        userUpdateData.birth_date = formData.birth_date.includes('T')
          ? formData.birth_date
          : `${formData.birth_date} 12:00:00.000Z`
      }

      try {
        if (avatarFile) {
          userUpdateData.avatar = avatarFile
        }
        if (targetUserId) {
          if (targetEmail) {
            userUpdateData.email = targetEmail.trim()
            userUpdateData.emailConfirm = targetEmail.trim()
          }
          await pb.collection('users').update(targetUserId, userUpdateData)
        } else if (targetEmail) {
          const matchedUser = await pb
            .collection('users')
            .getFirstListItem(`email = "${targetEmail.trim()}"`)
          if (matchedUser?.id) {
            userUpdateData.email = targetEmail.trim()
            userUpdateData.emailConfirm = targetEmail.trim()
            await pb.collection('users').update(matchedUser.id, userUpdateData)
            await pb.collection('participants').update(id!, { user_id: matchedUser.id })
          }
        }
      } catch (syncErr) {
        console.warn('Aviso: Não foi possível sincronizar o usuário correspondente:', syncErr)
      }

      toast({ description: 'Cadastro do cliente atualizado com sucesso.' })
      navigate('/usuarios')
    } catch (e) {
      console.error(e)
      setFieldErrors(extractFieldErrors(e))
      toast({ description: getErrorMessage(e), variant: 'destructive' })
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (e: React.MouseEvent) => {
    e.preventDefault()
    if (!id) return
    setDeleting(true)
    try {
      await pb.collection('participants').delete(id)
      toast({ description: 'Cliente excluído com sucesso.' })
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

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24 text-muted-foreground">
        <Loader2 className="w-6 h-6 animate-spin mr-2" />
        Carregando dados do cliente...
      </div>
    )
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-12">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate('/usuarios')}>
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div>
            <h1 className="text-2xl sm:text-3xl font-serif font-bold text-gray-900">
              {formData.name || 'Editar Cadastro'}
            </h1>
            <p className="text-sm text-muted-foreground">
              Formulário de edição de dados cadastrais do cliente
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {(!user ||
            user.role !== 'educador' ||
            (participant && educatorProgramIds.includes(participant.program_id))) && (
            <Button variant="outline" size="sm" asChild>
              <Link to={`/participants/${id}/relatorio`}>
                <BookOpen className="w-4 h-4 mr-1.5" /> Relatório
              </Link>
            </Button>
          )}

          {canDeleteParticipant(user, participant, educatorProgramIds) && (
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
                  <AlertDialogTitle>Excluir Cliente</AlertDialogTitle>
                  <AlertDialogDescription>
                    Tem certeza que deseja excluir este cliente? Todas as conversas e compromissos
                    vinculados também serão excluídos. Esta ação não pode ser desfeita.
                  </AlertDialogDescription>{' '}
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
          )}

          {isEditable && (
            <Button
              onClick={handleSave}
              disabled={saving}
              className="bg-primary hover:bg-primary/90"
            >
              {saving ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <Save className="w-4 h-4 mr-2" />
              )}
              Salvar Alterações
            </Button>
          )}
        </div>
      </div>

      {!isEditable && user?.role === 'educador' && (
        <Alert className="border-metanoia-orange-200 bg-metanoia-orange-50/80 text-metanoia-orange-950">
          <Lock className="h-4 w-4 text-metanoia-orange-700" />
          <AlertTitle className="font-semibold text-metanoia-orange-950">
            Modo de Apenas Leitura
          </AlertTitle>
          <AlertDescription className="text-metanoia-orange-800 text-sm">
            Como educador, você tem permissão para visualizar o cadastro deste cliente. A edição é
            permitida apenas para participantes dos programas em que você está vinculado.
          </AlertDescription>
        </Alert>
      )}

      {/* Card 1: Foto e Identificação */}
      <Card>
        <CardHeader className="pb-3 border-b">
          <CardTitle className="text-lg flex items-center gap-2">
            <User className="w-5 h-5 text-primary" /> Informações Pessoais & Contato
          </CardTitle>
          <CardDescription>
            Foto de perfil, nome completo, data de nascimento e canais de contato.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5 pt-5">
          <div className="space-y-2">
            <Label>Foto do Cliente (Avatar)</Label>
            <div className="flex items-center gap-4">
              {avatarPreview ? (
                <img
                  src={avatarPreview}
                  alt="Avatar"
                  className="w-20 h-20 rounded-full object-cover object-center border-2 border-stone-200 shadow-sm"
                />
              ) : (
                <div className="w-20 h-20 rounded-full bg-stone-100 flex items-center justify-center text-stone-400 text-2xl font-bold border border-stone-200 uppercase">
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
              {isEditable && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload className="w-4 h-4 mr-2" />
                  {avatarPreview ? 'Trocar foto' : 'Adicionar foto'}
                </Button>
              )}
            </div>
            {fieldErrors.avatar && <p className="text-sm text-red-500">{fieldErrors.avatar}</p>}
          </div>

          <div className="space-y-2">
            <Label>Nome Completo *</Label>
            <Input
              disabled={!isEditable}
              value={formData.name}
              onChange={(e) => handleChange('name', e.target.value)}
              placeholder="Nome do cliente"
            />
            {fieldErrors.name && <p className="text-sm text-red-500">{fieldErrors.name}</p>}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label className="flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-muted-foreground" /> Data de Nascimento
              </Label>
              <Input
                disabled={!isEditable}
                type="date"
                value={formData.birth_date}
                onChange={(e) => handleChange('birth_date', e.target.value)}
              />
              {fieldErrors.birth_date && (
                <p className="text-sm text-red-500">{fieldErrors.birth_date}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label className="flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5 text-muted-foreground" /> Celular / WhatsApp
              </Label>
              <Input
                disabled={!isEditable}
                type="tel"
                value={formData.celular}
                onChange={(e) => handleChange('celular', e.target.value)}
                placeholder="(00) 00000-0000"
              />
              {fieldErrors.celular && <p className="text-sm text-red-500">{fieldErrors.celular}</p>}
            </div>
            <div className="space-y-2">
              <Label className="flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5 text-muted-foreground" /> E-mail (Acesso Minha Jornada)
              </Label>
              <Input
                disabled={!isEditable}
                type="email"
                value={formData.email}
                onChange={(e) => handleChange('email', e.target.value)}
                placeholder="participante@exemplo.com"
              />
              {fieldErrors.email && <p className="text-sm text-red-500">{fieldErrors.email}</p>}
              <p className="text-[11px] text-muted-foreground">
                E-mail utilizado para o login exclusivo do cliente na área "Minha Jornada".
              </p>
            </div>{' '}
          </div>
        </CardContent>
      </Card>

      {/* Card 2: Dados Profissionais e Programa */}
      <Card>
        <CardHeader className="pb-3 border-b">
          <CardTitle className="text-lg flex items-center gap-2">
            <Building className="w-5 h-5 text-primary" /> Informações Profissionais & Programa
          </CardTitle>
          <CardDescription>
            Empresa, cargo, equipe e programa Metanoia vinculado ao cliente.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 pt-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label className="flex items-center gap-1.5">
                <Building className="w-3.5 h-3.5 text-muted-foreground" /> Empresa
              </Label>
              <Input
                disabled={!isEditable}
                value={formData.company}
                onChange={(e) => handleChange('company', e.target.value)}
                placeholder="Nome da empresa"
              />
            </div>
            <div className="space-y-2">
              <Label className="flex items-center gap-1.5">
                <Briefcase className="w-3.5 h-3.5 text-muted-foreground" /> Cargo / Função
              </Label>
              <Input
                disabled={!isEditable}
                value={formData.role}
                onChange={(e) => handleChange('role', e.target.value)}
                placeholder="Cargo ou função na organização"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Programa Metanoia *</Label>
              <Select
                disabled={!isEditable}
                value={formData.program_id}
                onValueChange={(v) => handleChange('program_id', v)}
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
              <Label>Equipe / Unidade</Label>
              <Input
                disabled={!isEditable}
                value={formData.team}
                onChange={(e) => handleChange('team', e.target.value)}
                placeholder="Nome da equipe, filial ou unidade"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Card 3: Parâmetros da Jornada */}
      <Card>
        <CardHeader className="pb-3 border-b">
          <CardTitle className="text-lg flex items-center gap-2">
            <Target className="w-5 h-5 text-primary" /> Parâmetros da Jornada
          </CardTitle>
          <CardDescription>
            Status do cliente, periodicidade dos encontros e objetivos de desenvolvimento.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 pt-5">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label>Status</Label>
              <Select
                disabled={!isEditable}
                value={formData.status}
                onValueChange={(v) => handleChange('status', v)}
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
                disabled={!isEditable}
                type="number"
                value={formData.periodicity_days}
                onChange={(e) => handleChange('periodicity_days', Number(e.target.value))}
              />
            </div>
            <div className="space-y-2">
              <Label>Próxima Data Prevista</Label>
              <Input
                disabled={!isEditable}
                type="date"
                value={formData.next_date}
                onChange={(e) => handleChange('next_date', e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label>Objetivos da Jornada</Label>
            <Textarea
              disabled={!isEditable}
              rows={4}
              value={formData.goals}
              onChange={(e) => handleChange('goals', e.target.value)}
              placeholder="Descreva as metas de desenvolvimento, prioridades estratégicas e focos de evolução..."
            />
          </div>
        </CardContent>
      </Card>

      {/* Bottom Actions */}
      <div className="flex items-center justify-between pt-4 border-t">
        <Button variant="outline" onClick={() => navigate('/usuarios')} disabled={saving}>
          <ArrowLeft className="w-4 h-4 mr-2" /> Voltar para Nossas pessoas
        </Button>
        {isEditable && (
          <Button
            onClick={handleSave}
            disabled={saving}
            className="bg-primary hover:bg-primary/90 px-8 font-semibold shadow"
          >
            {saving ? (
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            ) : (
              <Save className="w-4 h-4 mr-2" />
            )}
            Salvar Alterações
          </Button>
        )}
      </div>

      {/* Modal de recorte / enquadramento da foto */}
      <ImageCropDialog
        open={cropModalOpen}
        imageSrc={rawImageSrc}
        onClose={() => setCropModalOpen(false)}
        onCropComplete={handleCropComplete}
      />
    </div>
  )
}
