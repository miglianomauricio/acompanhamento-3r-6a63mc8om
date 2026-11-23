import { useEffect, useState } from 'react'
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
  BookOpen,
  Trash2,
  User,
  Calendar,
  Phone,
  Mail,
  Building,
  Briefcase,
  Target,
  Activity,
  MessageCircle,
} from 'lucide-react'
import { useToast } from '@/hooks/use-toast'
import { formatRelativeActivity } from '@/lib/activity-utils'
import { getPrograms } from '@/services/programs'
import { isMetanoiaProgram } from '@/lib/program-utils'
import { extractDate } from '@/lib/date-utils'
import { ProgramName, ProgramBadge } from '@/components/ProgramName'
import { ParticipantAvatar } from '@/components/ParticipantAvatar'
import { extractFieldErrors, getErrorMessage, type FieldErrors } from '@/lib/pocketbase/errors'
import { canDeleteParticipant, canEditParticipant } from '@/lib/delete-permissions'
import {
  getParticipantPrograms,
  syncParticipantPrograms,
  type ParticipantProgramRecord,
} from '@/services/participant-programs'
import { getUsers } from '@/services/users'
import { Checkbox } from '@/components/ui/checkbox'
import { CompanySelect } from '@/components/CompanySelect'
import { getCompanies, type CompanyRecord } from '@/services/companies'
import { ParticipantDeepenSelector } from '@/components/ParticipantDeepenSelector'
import {
  getParticipantDeepenContents,
  syncParticipantDeepenContents,
} from '@/services/participant-deepen'
import { ResetRaioXButton } from '@/components/participants/ResetRaioXButton'

interface SelectedProgramConfig {
  program_id: string
  educador_id?: string
  status?: 'ativo' | 'concluido' | 'pausado'
}

export default function ParticipantDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const { toast } = useToast()
  const educatorProgramIds = useEducatorPrograms()

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [participant, setParticipant] = useState<any>(null)
  const [programs, setPrograms] = useState<any[]>([])
  const [educatorsList, setEducatorsList] = useState<any[]>([])
  const [companiesList, setCompaniesList] = useState<CompanyRecord[]>([])
  const [participantPrograms, setParticipantPrograms] = useState<SelectedProgramConfig[]>([])
  const [selectedDeepenContentIds, setSelectedDeepenContentIds] = useState<string[]>([])
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [formData, setFormData] = useState({
    name: '',
    birth_date: '',
    celular: '',
    email: '',
    company: '',
    company_id: '',
    role: '',
    program_id: '',
    educador_id: '',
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
    getUsers("role = 'educador' || role = 'admin'")
      .then((edus) => setEducatorsList(edus))
      .catch(() => {})
    getCompanies()
      .then((comps) => setCompaniesList(comps))
      .catch(() => {})
  }, [])

  const loadData = async () => {
    if (!id) return
    try {
      const [data, ppList, deepenList] = await Promise.all([
        pb.collection('participants').getOne(id, { expand: 'program_id,educador_id' }),
        getParticipantPrograms(id).catch(() => []),
        getParticipantDeepenContents(id).catch(() => []),
      ])
      setParticipant(data)
      setSelectedDeepenContentIds(deepenList.map((d) => d.content_id))
      setFormData({
        name: data.name || '',
        birth_date: extractDate(data.birth_date),
        celular: data.celular || '',
        email: data.email || '',
        company: data.company || '',
        company_id: data.company_id || '',
        role: data.role || '',
        program_id: data.program_id || '',
        educador_id: data.educador_id || '',
        team: data.team || '',
        status: data.status || 'ativo',
        periodicity_days: data.periodicity_days || 15,
        next_date: extractDate(data.next_date),
        goals: data.goals || '',
      })

      if (ppList.length > 0) {
        setParticipantPrograms(
          ppList.map((pp) => ({
            program_id: pp.program_id,
            educador_id: pp.educador_id || data.educador_id || '',
            status: pp.status || (data.status as any) || 'ativo',
          })),
        )
      } else if (data.program_id) {
        setParticipantPrograms([
          {
            program_id: data.program_id,
            educador_id: data.educador_id || '',
            status: (data.status as any) || 'ativo',
          },
        ])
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

  const toggleProgram = (progId: string) => {
    setParticipantPrograms((prev) => {
      const exists = prev.some((p) => p.program_id === progId)
      if (exists) {
        return prev.filter((p) => p.program_id !== progId)
      }
      return [
        ...prev,
        {
          program_id: progId,
          educador_id: formData.educador_id || user?.id || '',
          status: (formData.status as any) || 'ativo',
        },
      ]
    })
  }

  const updateProgramEducator = (progId: string, educadorId: string) => {
    setParticipantPrograms((prev) =>
      prev.map((item) =>
        item.program_id === progId ? { ...item, educador_id: educadorId } : item,
      ),
    )
  }

  const handleSave = async () => {
    if (!formData.name.trim()) {
      return toast({ description: 'Nome é obrigatório.', variant: 'destructive' })
    }
    if (participantPrograms.length === 0) {
      return toast({
        description: 'Selecione ao menos um programa para o cliente.',
        variant: 'destructive',
      })
    }
    setSaving(true)
    setFieldErrors({})
    try {
      // O primeiro programa selecionado é mantido no campo legado program_id para compatibilidade
      const primaryProgramId = participantPrograms[0]?.program_id || formData.program_id
      const primaryEducatorId =
        participantPrograms[0]?.educador_id || formData.educador_id || user?.id

      const fd = new FormData()
      fd.append('name', formData.name)
      fd.append('birth_date', extractDate(formData.birth_date))
      fd.append('celular', formData.celular)
      fd.append('email', formData.email)
      fd.append('company', formData.company)
      if (formData.company_id) {
        fd.append('company_id', formData.company_id)
      } else {
        fd.append('company_id', '')
      }
      fd.append('role', formData.role)
      fd.append('program_id', primaryProgramId)
      if (primaryEducatorId) {
        fd.append('educador_id', primaryEducatorId)
      }
      fd.append('team', formData.team)
      fd.append('status', formData.status)
      fd.append('periodicity_days', String(formData.periodicity_days))
      fd.append('next_date', extractDate(formData.next_date))
      fd.append('goals', formData.goals)

      const updatedParticipant = await pb.collection('participants').update(id!, fd)

      // Sincronizar participant_programs (múltiplos programas com educadores próprios)
      await syncParticipantPrograms(id!, participantPrograms)

      // Sincronizar conteúdos selecionados em "Para aprofundar"
      await syncParticipantDeepenContents(id!, selectedDeepenContentIds, user?.id)

      // Sincronização automática com a tabela users
      const targetUserId = updatedParticipant.user_id
      const targetEmail = (updatedParticipant.email || '').trim()

      const userUpdateData: Record<string, any> = {
        name: formData.name.trim(),
        celular: formData.celular.trim(),
        birth_date: extractDate(formData.birth_date),
      }

      try {
        if (targetUserId) {
          // Só enviar email/emailConfirm se o e-mail realmente foi alterado
          const existingUser = await pb
            .collection('users')
            .getOne(targetUserId)
            .catch(() => null)
          if (
            targetEmail &&
            existingUser &&
            existingUser.email?.toLowerCase() !== targetEmail.toLowerCase()
          ) {
            userUpdateData.email = targetEmail
            userUpdateData.emailConfirm = targetEmail
          }
          await pb.collection('users').update(targetUserId, userUpdateData)
        } else if (targetEmail) {
          try {
            const matchedUser = await pb
              .collection('users')
              .getFirstListItem(`email = "${targetEmail.toLowerCase()}"`)
            if (matchedUser?.id) {
              if (matchedUser.email?.toLowerCase() !== targetEmail.toLowerCase()) {
                userUpdateData.email = targetEmail
                userUpdateData.emailConfirm = targetEmail
              }
              await pb.collection('users').update(matchedUser.id, userUpdateData)
              await pb.collection('participants').update(id!, { user_id: matchedUser.id })
            }
          } catch (_) {
            // Usuário ainda não existe, cria conta com senha padrão 'metanoia123'
            try {
              const newU = await pb.collection('users').create({
                email: targetEmail,
                emailConfirm: targetEmail,
                password: 'metanoia123',
                passwordConfirm: 'metanoia123',
                name: formData.name.trim(),
                celular: formData.celular.trim(),
                birth_date: userUpdateData.birth_date || '',
                role: 'participante',
                active: true,
              })
              if (newU?.id) {
                await pb.collection('participants').update(id!, { user_id: newU.id })
              }
            } catch (createErr) {
              console.warn('Não foi possível auto-criar user:', createErr)
            }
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
          <Button variant="outline" size="sm" asChild>
            <Link to={`/conversations/diary/${id}`}>
              <MessageCircle className="w-4 h-4 mr-1.5" /> Ver diário
            </Link>
          </Button>

          <Button variant="outline" size="sm" asChild>
            <Link to={`/participants/${id}/relatorio`}>
              <BookOpen className="w-4 h-4 mr-1.5" /> Relatório
            </Link>
          </Button>

          {user?.role === 'admin' && (
            <ResetRaioXButton
              participantId={id}
              participantName={formData.name || participant?.name}
              disabled={saving}
            />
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

      {/* Card 1: Identificação e Contato */}
      <Card>
        <CardHeader className="pb-3 border-b">
          <CardTitle className="text-lg flex items-center gap-2">
            <User className="w-5 h-5 text-primary" /> Informações Pessoais & Contato
          </CardTitle>
          <CardDescription>Nome completo, data de nascimento e canais de contato.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5 pt-5">
          <div className="space-y-2">
            <Label>Avatar do Cliente</Label>
            <div className="flex items-center gap-4">
              <ParticipantAvatar name={formData.name || formData.email || 'Cliente'} size="lg" />
              <div className="text-xs text-muted-foreground space-y-1">
                <p className="font-medium text-stone-700">Iniciais do Nome + Sobrenome</p>
                <p>Exibição automática com paleta temática Metanoia.</p>
                {participant?.last_active_at && (
                  <p className="inline-flex items-center gap-1.5 text-emerald-700 font-medium pt-1">
                    <Activity className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>
                      Última atividade: {formatRelativeActivity(participant.last_active_at)}
                    </span>
                  </p>
                )}
              </div>
            </div>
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
            Obra, cargo, equipe e programa Metanoia vinculado ao cliente.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 pt-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label className="flex items-center gap-1.5">
                <Building className="w-3.5 h-3.5 text-muted-foreground" /> Obra
              </Label>
              <CompanySelect
                companies={companiesList}
                value={formData.company}
                companyId={formData.company_id}
                disabled={!isEditable}
                onChange={(cId, cName) => {
                  setFormData((prev) => ({ ...prev, company_id: cId, company: cName }))
                }}
                onCompanyCreated={(newComp) => {
                  setCompaniesList((prev) =>
                    [...prev, newComp].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')),
                  )
                }}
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

          <div className="space-y-2">
            <Label>Equipe / Unidade</Label>
            <Input
              disabled={!isEditable}
              value={formData.team}
              onChange={(e) => handleChange('team', e.target.value)}
              placeholder="Nome da equipe, filial ou unidade"
            />
          </div>

          {/* Múltiplos Programas com Educador Próprio */}
          <div className="space-y-3 pt-2">
            <div>
              <Label className="text-base font-semibold">Programas Metanoia do Cliente *</Label>
              <p className="text-xs text-muted-foreground mt-0.5">
                O cliente pode participar de vários programas ao mesmo tempo na mesma jornada única.
                Defina o educador específico de cada programa.
              </p>
            </div>

            <div className="space-y-2 border rounded-lg p-3 divide-y">
              {programs.map((prog) => {
                const isChecked = participantPrograms.some((item) => item.program_id === prog.id)
                const currentConfig = participantPrograms.find(
                  (item) => item.program_id === prog.id,
                )
                return (
                  <div key={prog.id} className="pt-2 first:pt-0 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center space-x-2">
                        <Checkbox
                          id={`detail-prog-${prog.id}`}
                          disabled={!isEditable}
                          checked={isChecked}
                          onCheckedChange={() => toggleProgram(prog.id)}
                        />
                        <Label
                          htmlFor={`detail-prog-${prog.id}`}
                          className="cursor-pointer font-medium"
                        >
                          <ProgramName name={prog.name} />
                        </Label>
                      </div>
                      {isChecked && <ProgramBadge name={prog.name} size="sm" />}
                    </div>

                    {/* Educador específico para este programa quando selecionado */}
                    {isChecked && (
                      <div className="pl-6 flex items-center gap-2">
                        <Label className="text-xs text-muted-foreground whitespace-nowrap">
                          Educador do programa:
                        </Label>
                        <Select
                          disabled={!isEditable}
                          value={currentConfig?.educador_id || formData.educador_id || ''}
                          onValueChange={(val) => updateProgramEducator(prog.id, val)}
                        >
                          <SelectTrigger className="h-8 text-xs max-w-xs">
                            <SelectValue placeholder="Selecione o educador" />
                          </SelectTrigger>
                          <SelectContent>
                            {educatorsList.map((edu) => (
                              <SelectItem key={edu.id} value={edu.id}>
                                {edu.name || edu.email}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Card 3: Seção Para Aprofundar individualizada */}
      <Card>
        <CardHeader className="pb-3 border-b">
          <CardTitle className="text-lg flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-primary" /> Para Aprofundar
          </CardTitle>
          <CardDescription>
            Selecione quais conteúdos reais do acervo são recomendados exclusivamente para este
            cliente.
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-5">
          <ParticipantDeepenSelector
            selectedContentIds={selectedDeepenContentIds}
            onChange={setSelectedDeepenContentIds}
            disabled={!isEditable || saving}
          />
        </CardContent>
      </Card>

      {/* Card 4: Parâmetros da Jornada */}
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
      <div className="flex items-center justify-between pt-4 border-t flex-wrap gap-3">
        <Button variant="outline" onClick={() => navigate('/usuarios')} disabled={saving}>
          <ArrowLeft className="w-4 h-4 mr-2" /> Voltar para Nossas pessoas
        </Button>
        <div className="flex items-center gap-2 flex-wrap">
          <Button variant="outline" asChild>
            <Link to={`/conversations/diary/${id}`}>
              <MessageCircle className="w-4 h-4 mr-1.5 text-primary" /> Ver diário
            </Link>
          </Button>
          <Button variant="outline" asChild>
            <Link to={`/participants/${id}/relatorio`}>
              <BookOpen className="w-4 h-4 mr-1.5 text-primary" /> Relatório de Jornada
            </Link>
          </Button>
          {user?.role === 'admin' && (
            <ResetRaioXButton
              participantId={id}
              participantName={formData.name || participant?.name}
              disabled={saving}
            />
          )}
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
      </div>
    </div>
  )
}
