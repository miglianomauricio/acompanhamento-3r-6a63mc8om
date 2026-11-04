import { useState, useEffect } from 'react'
import { useParams, useNavigate, Navigate, Link } from 'react-router-dom'
import { useAuth } from '@/hooks/use-auth'
import { useEducatorPrograms } from '@/hooks/use-educator-programs'
import pb from '@/lib/pocketbase/client'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Badge } from '@/components/ui/badge'
import { Checkbox } from '@/components/ui/checkbox'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Alert, AlertTitle, AlertDescription } from '@/components/ui/alert'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Save,
  ArrowLeft,
  Loader2,
  User as UserIcon,
  KeyRound,
  Mail,
  ShieldCheck,
  Building,
  Target,
  GraduationCap,
  Sparkles,
  Phone,
  Calendar,
  Send,
  Power,
  Lock,
  BookOpen,
  Activity,
} from 'lucide-react'
import { useToast } from '@/hooks/use-toast'
import { formatRelativeActivity } from '@/lib/activity-utils'
import { extractFieldErrors, getErrorMessage, type FieldErrors } from '@/lib/pocketbase/errors'
import { formatPhoneBR } from '@/lib/phone-utils'
import { getPrograms } from '@/services/programs'
import { isMetanoiaProgram } from '@/lib/program-utils'
import { extractDate } from '@/lib/date-utils'
import { ProgramName, ProgramBadge } from '@/components/ProgramName'
import { ParticipantAvatar } from '@/components/ParticipantAvatar'
import {
  deleteEducatorProgramsByEducator,
  createEducatorProgram,
} from '@/services/educator-programs'
import { getParticipantPrograms, syncParticipantPrograms } from '@/services/participant-programs'
import { getUsers } from '@/services/users'
import { CompanySelect } from '@/components/CompanySelect'
import { getCompanies, type CompanyRecord } from '@/services/companies'
import { ParticipantDeepenSelector } from '@/components/ParticipantDeepenSelector'
import {
  getParticipantDeepenContents,
  syncParticipantDeepenContents,
} from '@/services/participant-deepen'
import { ResetRaioXButton } from '@/components/participants/ResetRaioXButton'

export default function UserDetail() {
  const { id } = useParams<{ id: string }>()
  const { user: currentUser } = useAuth()
  const educatorProgramIds = useEducatorPrograms()
  const navigate = useNavigate()
  const { toast } = useToast()

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [targetUser, setTargetUser] = useState<any>(null)
  const [participantRecord, setParticipantRecord] = useState<any>(null)
  const [programs, setPrograms] = useState<any[]>([])
  const [selectedEducatorPrograms, setSelectedEducatorPrograms] = useState<string[]>([])

  // Status de ativação da conta
  const [isActive, setIsActive] = useState<boolean>(true)
  const [togglingActive, setTogglingActive] = useState(false)

  // Redefinição de senha manual
  const [newPassword, setNewPassword] = useState('')
  const [newPasswordConfirm, setNewPasswordConfirm] = useState('')
  const [changingPassword, setChangingPassword] = useState(false)
  const [sendingResetEmail, setSendingResetEmail] = useState(false)

  // Senha inicial caso o cliente ainda não possua conta em users
  const [initialPassword, setInitialPassword] = useState('metanoia123')

  // Form states
  const [role, setRole] = useState<'admin' | 'educador' | 'participante'>('educador')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [celular, setCelular] = useState('')
  const [birthDate, setBirthDate] = useState('')

  // Campos específicos de Cliente / Participante
  const [company, setCompany] = useState('')
  const [companyId, setCompanyId] = useState('')
  const [companiesList, setCompaniesList] = useState<CompanyRecord[]>([])
  const [clientRole, setClientRole] = useState('')
  const [programId, setProgramId] = useState('')
  const [team, setTeam] = useState('')
  const [status, setStatus] = useState('ativo')
  const [periodicityDays, setPeriodicityDays] = useState(15)
  const [nextDate, setNextDate] = useState('')
  const [goals, setGoals] = useState('')
  const [participantPrograms, setParticipantPrograms] = useState<
    Array<{ program_id: string; educador_id?: string; status?: 'ativo' | 'concluido' | 'pausado' }>
  >([])
  const [selectedDeepenContentIds, setSelectedDeepenContentIds] = useState<string[]>([])
  const [educatorsList, setEducatorsList] = useState<any[]>([])

  const isAdmin = currentUser?.role === 'admin'
  const isSelf = currentUser?.id === id

  useEffect(() => {
    if (!id) return

    const loadUserData = async () => {
      try {
        const allProgs = await getPrograms().then((progs) =>
          progs.filter((p) => isMetanoiaProgram(p.name)),
        )
        setPrograms(allProgs)
        getUsers("role = 'educador' || role = 'admin'")
          .then((edus) => setEducatorsList(edus))
          .catch(() => {})
        getCompanies()
          .then((comps) => setCompaniesList(comps))
          .catch(() => {})

        let userRecord: any = null
        let pRec: any = null

        // 1. Tentar carregar como record da coleção 'users'
        try {
          userRecord = await pb.collection('users').getOne(id)
        } catch (_) {
          // Pode ser que o id passado seja de um record de 'participants'
        }

        // 2. Se encontrou o user, procurar pelo participante correspondente
        if (userRecord) {
          try {
            pRec = await pb.collection('participants').getFirstListItem(`user_id = "${id}"`)
          } catch (_) {
            if (userRecord.email) {
              try {
                pRec = await pb
                  .collection('participants')
                  .getFirstListItem(`email = "${userRecord.email.trim()}"`)
              } catch {
                /* intentionally ignored */
              }
            }
          }
        } else {
          // 3. Se não encontrou em 'users', tentar carregar direto de 'participants'
          try {
            pRec = await pb.collection('participants').getOne(id)
            if (pRec?.user_id) {
              try {
                userRecord = await pb.collection('users').getOne(pRec.user_id)
              } catch {
                /* intentionally ignored */
              }
            }
            if (!userRecord && pRec?.email) {
              try {
                userRecord = await pb
                  .collection('users')
                  .getFirstListItem(`email = "${pRec.email.trim()}"`)
              } catch {
                /* intentionally ignored */
              }
            }
          } catch (partErr) {
            console.error('Record not found in users or participants:', partErr)
          }
        }

        if (!userRecord && !pRec) {
          toast({ description: 'Pessoa não encontrada no sistema.', variant: 'destructive' })
          navigate('/usuarios')
          return
        }

        // Se só existe participante sem user correspondente (mock targetUser)
        if (!userRecord && pRec) {
          userRecord = {
            id: pRec.id,
            name: pRec.name || '',
            email: pRec.email || '',
            celular: pRec.celular || '',
            birth_date: pRec.birth_date || '',
            role: 'participante',
            active: pRec.status !== 'pausado',
            avatar: pRec.avatar,
            _isParticipantRecordOnly: true,
          }
        }

        setTargetUser(userRecord)
        setParticipantRecord(pRec)

        // Mesclar dados com fallback inteligente (priorizar valor preenchido entre user e participant)
        const resolvedName = userRecord.name || pRec?.name || ''
        const resolvedEmail = userRecord.email || pRec?.email || ''
        const resolvedCelular = userRecord.celular || pRec?.celular || ''
        const resolvedBirthDateRaw = userRecord.birth_date || pRec?.birth_date || ''
        const resolvedBirthDate = extractDate(resolvedBirthDateRaw)

        setName(resolvedName)
        setEmail(resolvedEmail)
        setCelular(resolvedCelular)
        setBirthDate(resolvedBirthDate)
        setRole(userRecord.role || 'participante')
        setIsActive(userRecord.active !== false)

        // Se for educador, carregar educator_programs
        if (userRecord.role === 'educador') {
          const eduProgs = await pb.collection('educator_programs').getFullList({
            filter: `educador_id = "${userRecord.id}"`,
          })
          setSelectedEducatorPrograms(eduProgs.map((ep: any) => ep.program_id))
        }

        if (pRec) {
          setCompany(pRec.company || '')
          setCompanyId(pRec.company_id || '')
          setClientRole(pRec.role || '')
          setProgramId(pRec.program_id || '')
          setTeam(pRec.team || '')
          setStatus(pRec.status || 'ativo')
          setPeriodicityDays(pRec.periodicity_days || 15)
          setNextDate(extractDate(pRec.next_date))
          setGoals(pRec.goals || '')

          // Carregar conteúdos de aprofundar do cliente
          getParticipantDeepenContents(pRec.id)
            .then((deepenList) => {
              setSelectedDeepenContentIds(deepenList.map((d) => d.content_id))
            })
            .catch(() => {})

          // Carregar participant_programs
          getParticipantPrograms(pRec.id)
            .then((pps) => {
              if (pps.length > 0) {
                setParticipantPrograms(
                  pps.map((item) => ({
                    program_id: item.program_id,
                    educador_id: item.educador_id || pRec.educador_id || '',
                    status: item.status || 'ativo',
                  })),
                )
              } else if (pRec.program_id) {
                setParticipantPrograms([
                  {
                    program_id: pRec.program_id,
                    educador_id: pRec.educador_id || '',
                    status: (pRec.status as any) || 'ativo',
                  },
                ])
              }
            })
            .catch(() => {})
        }
      } catch (e) {
        console.error(e)
        toast({ description: 'Erro ao carregar dados da pessoa.', variant: 'destructive' })
        navigate('/usuarios')
      } finally {
        setLoading(false)
      }
    }

    loadUserData()
  }, [id])

  // Determinar se o usuário logado tem permissão para editar esta página
  // Admin: permissão total de edição sem restrições.
  // Educador: pode editar apenas clientes (participantes) vinculados aos programas sob sua gestão.
  // Educador NÃO edita outros educadores nem admins.
  // Próprio usuário: pode editar dados do seu próprio perfil.
  const isEducatorAuthorizedForClient =
    currentUser?.role === 'educador' &&
    targetUser?.role !== 'admin' &&
    (targetUser?.role === 'participante' || role === 'participante')

  const isEditable = isAdmin || isSelf || isEducatorAuthorizedForClient
  if (loading) {
    return (
      <div className="flex justify-center py-16">
        <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (!targetUser) return null

  const toggleEducatorProgram = (pId: string) => {
    setSelectedEducatorPrograms((prev) =>
      prev.includes(pId) ? prev.filter((item) => item !== pId) : [...prev, pId],
    )
    setFieldErrors((prev) => ({ ...prev, programs: '' }))
  }

  // Ação de Redefinir Senha por E-mail
  const handleSendResetEmail = async () => {
    if (!email.trim()) {
      toast({ description: 'E-mail do usuário é obrigatório.', variant: 'destructive' })
      return
    }
    setSendingResetEmail(true)
    try {
      await pb.collection('users').requestPasswordReset(email.trim())
      toast({
        title: 'E-mail enviado',
        description: `Link de redefinição de senha enviado para ${email.trim()}.`,
      })
    } catch (err) {
      console.error(err)
      toast({
        description: getErrorMessage(err) || 'Não foi possível enviar o e-mail de redefinição.',
        variant: 'destructive',
      })
    } finally {
      setSendingResetEmail(false)
    }
  }

  // Ação de Alterar Senha Manualmente
  const handleChangePassword = async () => {
    if (newPassword.length < 8) {
      toast({
        description: 'A nova senha deve ter no mínimo 8 caracteres.',
        variant: 'destructive',
      })
      return
    }
    if (newPassword !== newPasswordConfirm) {
      toast({ description: 'As senhas digitadas não coincidem.', variant: 'destructive' })
      return
    }

    setChangingPassword(true)
    try {
      const targetUserId =
        targetUser?._isParticipantRecordOnly ||
        !targetUser?.id ||
        targetUser.id === participantRecord?.id
          ? participantRecord?.user_id
          : targetUser.id

      if (targetUserId) {
        await pb.collection('users').update(targetUserId, {
          password: newPassword,
          passwordConfirm: newPasswordConfirm,
        })
        toast({ description: 'Senha atualizada com sucesso!' })
        setNewPassword('')
        setNewPasswordConfirm('')
      } else {
        // Se ainda não tem conta users, verifica se tem e-mail para criar agora com essa senha
        if (!email.trim()) {
          toast({
            description: 'Preencha o e-mail do cliente acima antes de definir a senha.',
            variant: 'destructive',
          })
          return
        }
        const formattedBirthDate = extractDate(birthDate)
        const newU = await pb.collection('users').create({
          email: email.trim(),
          emailConfirm: email.trim(),
          password: newPassword,
          passwordConfirm: newPasswordConfirm,
          name: name.trim() || email.trim(),
          celular: celular.trim(),
          birth_date: formattedBirthDate,
          role: 'participante',
          active: isActive,
        })
        if (participantRecord?.id) {
          await pb.collection('participants').update(participantRecord.id, { user_id: newU.id })
          setParticipantRecord((prev: any) => ({ ...prev, user_id: newU.id }))
        }
        setTargetUser(newU)
        toast({ description: 'Conta de acesso criada e senha configurada com sucesso!' })
        setNewPassword('')
        setNewPasswordConfirm('')
      }
    } catch (err) {
      console.error(err)
      toast({
        description: getErrorMessage(err) || 'Erro ao alterar a senha.',
        variant: 'destructive',
      })
    } finally {
      setChangingPassword(false)
    }
  }

  // Ação de Ativar / Desativar acesso
  const handleToggleActive = async (newVal: boolean) => {
    setTogglingActive(true)
    try {
      const targetUserId =
        targetUser?._isParticipantRecordOnly ||
        !targetUser?.id ||
        targetUser.id === participantRecord?.id
          ? participantRecord?.user_id
          : targetUser.id

      if (targetUserId) {
        await pb.collection('users').update(targetUserId, { active: newVal })
      }
      setIsActive(newVal)
      toast({
        description: newVal
          ? 'Acesso do usuário ativado com sucesso.'
          : 'Acesso do usuário desativado.',
      })
    } catch (err) {
      console.error(err)
      toast({
        description: getErrorMessage(err) || 'Erro ao alterar status de acesso.',
        variant: 'destructive',
      })
    } finally {
      setTogglingActive(false)
    }
  }

  // Salvar formulário principal
  const handleSave = async () => {
    if (!id) return
    setFieldErrors({})

    if (!name.trim()) {
      return setFieldErrors({ name: 'Nome é obrigatório.' })
    }
    // E-mail é obrigatório para educador ou admin; para participante sem conta ainda, se informado criará conta
    if (role !== 'participante' && !email.trim()) {
      return setFieldErrors({ email: 'E-mail é obrigatório.' })
    }
    if (role === 'educador' && selectedEducatorPrograms.length === 0) {
      return setFieldErrors({ programs: 'Selecione pelo menos um programa para o educador.' })
    }
    if (role === 'participante' && participantPrograms.length === 0 && !programId) {
      return setFieldErrors({ program_id: 'Selecione pelo menos um programa para o cliente.' })
    }

    setSaving(true)
    try {
      const formattedBirthDate = extractDate(birthDate)
      const formattedNextDate = extractDate(nextDate)

      const trimmedEmail = email.trim()

      // Determinar ID real do user caso exista
      let actualUserId =
        targetUser &&
        !targetUser._isParticipantRecordOnly &&
        targetUser.id !== participantRecord?.id
          ? targetUser.id
          : participantRecord?.user_id || ''

      // Se não temos actualUserId mas há e-mail, verificar se já existe no users
      if (!actualUserId && trimmedEmail) {
        try {
          const foundU = await pb
            .collection('users')
            .getFirstListItem(`email = "${trimmedEmail.toLowerCase()}"`)
          if (foundU?.id) {
            actualUserId = foundU.id
          }
        } catch {
          /* intentionally ignored */
        }
      }

      // Se continua sem actualUserId mas temos e-mail, criar conta agora!
      if (!actualUserId && trimmedEmail) {
        const passToUse = initialPassword.trim() || 'metanoia123'
        try {
          const createdUser = await pb.collection('users').create({
            email: trimmedEmail,
            emailConfirm: trimmedEmail,
            password: passToUse,
            passwordConfirm: passToUse,
            name: name.trim(),
            celular: celular.trim(),
            birth_date: formattedBirthDate,
            role: role || 'participante',
            active: isActive,
          })
          actualUserId = createdUser.id
          setTargetUser(createdUser)
        } catch (createErr) {
          console.error('Erro ao criar conta de usuário:', createErr)
        }
      }

      // 1. Se temos conta users (existente ou recém criada), atualizar dados dela
      if (actualUserId) {
        const userPayload: Record<string, any> = {
          name: name.trim(),
          celular: celular.trim(),
          birth_date: formattedBirthDate,
          active: isActive,
        }

        // Regra PocketBase para auth collection (users):
        // Se o e-mail foi alterado, enviar 'email' e 'emailConfirm' com o mesmo valor.
        // Se o e-mail NÃO foi alterado, NÃO enviar nenhum dos dois no payload de update.
        // Comparar com targetUser.email E com o email atual de users no banco para evitar disparar
        // validações de e-mail desnecessárias ou deixar de enviar quando necessário.
        let userEmailInDb = (targetUser?.email || '').trim().toLowerCase()
        if (targetUser?._isParticipantRecordOnly || !targetUser?.email) {
          try {
            const freshU = await pb.collection('users').getOne(actualUserId)
            userEmailInDb = (freshU.email || '').trim().toLowerCase()
          } catch {
            /* intentionally ignored */
          }
        }

        const newEmailLower = trimmedEmail.toLowerCase()
        if (trimmedEmail && newEmailLower !== userEmailInDb) {
          userPayload.email = trimmedEmail
          userPayload.emailConfirm = trimmedEmail
        }

        if (isAdmin) {
          userPayload.role = role
        }

        const updatedUserRecord = await pb.collection('users').update(actualUserId, userPayload)
        // Atualizar estado de targetUser com os dados retornados pela API
        if (updatedUserRecord) {
          setTargetUser(updatedUserRecord)
        }

        // Se for educador, atualizar programas vinculados
        if (role === 'educador') {
          await deleteEducatorProgramsByEducator(actualUserId)
          if (selectedEducatorPrograms.length > 0) {
            await Promise.all(
              selectedEducatorPrograms.map((pId) => createEducatorProgram(actualUserId, pId)),
            )
          }
        }
      }

      // 2. Se for participante (cliente) ou se já existia ficha de participante vinculada
      if (role === 'participante') {
        const primaryProgramId = participantPrograms[0]?.program_id || programId
        const primaryEducatorId =
          participantPrograms[0]?.educador_id || participantRecord?.educador_id || currentUser?.id

        const participantFd = new FormData()
        participantFd.append('name', name.trim())
        participantFd.append('email', trimmedEmail)
        participantFd.append('celular', celular.trim())
        participantFd.append('birth_date', formattedBirthDate)
        participantFd.append('company', company.trim())
        if (companyId) {
          participantFd.append('company_id', companyId)
        } else {
          participantFd.append('company_id', '')
        }
        participantFd.append('role', clientRole.trim())
        participantFd.append('program_id', primaryProgramId)
        if (primaryEducatorId) {
          participantFd.append('educador_id', primaryEducatorId)
        }
        participantFd.append('team', team.trim())
        participantFd.append('status', status || 'ativo')
        participantFd.append('periodicity_days', String(periodicityDays || 15))
        participantFd.append('next_date', formattedNextDate)
        participantFd.append('goals', goals.trim())
        if (actualUserId) {
          participantFd.append('user_id', actualUserId)
        }

        let savedParticipantId = participantRecord?.id
        if (participantRecord?.id) {
          const updatedP = await pb
            .collection('participants')
            .update(participantRecord.id, participantFd)
          setParticipantRecord(updatedP)
        } else {
          const newP = await pb.collection('participants').create(participantFd)
          savedParticipantId = newP.id
          setParticipantRecord(newP)
        }

        // Sincronizar participant_programs
        if (savedParticipantId && participantPrograms.length > 0) {
          await syncParticipantPrograms(savedParticipantId, participantPrograms)
        }

        // Sincronizar conteúdos selecionados em "Para aprofundar"
        if (savedParticipantId) {
          await syncParticipantDeepenContents(
            savedParticipantId,
            selectedDeepenContentIds,
            currentUser?.id,
          )
        }
      } else if (participantRecord?.id) {
        // Se mudou de participante para outro perfil, manter sincronizado
        const syncFd = new FormData()
        syncFd.append('name', name.trim())
        syncFd.append('email', trimmedEmail)
        syncFd.append('celular', celular.trim())
        syncFd.append('birth_date', formattedBirthDate)
        if (actualUserId) {
          syncFd.append('user_id', actualUserId)
        }
        await pb.collection('participants').update(participantRecord.id, syncFd)
      }

      toast({ description: 'Dados atualizados com sucesso!' })
      setTargetUser((prev: any) => ({
        ...prev,
        ...(actualUserId ? { id: actualUserId } : {}),
        name: name.trim(),
        email: trimmedEmail || prev?.email || '',
        celular: celular.trim(),
        birth_date: formattedBirthDate,
        role,
        active: isActive,
        _isParticipantRecordOnly: !actualUserId,
      }))
      setEmail(trimmedEmail)
    } catch (err) {
      console.error(err)
      const errors = extractFieldErrors(err)
      if (Object.keys(errors).length > 0) setFieldErrors(errors)
      else
        toast({
          description: getErrorMessage(err) || 'Erro ao salvar alterações.',
          variant: 'destructive',
        })
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-16">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate('/usuarios')}>
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl sm:text-3xl font-serif font-bold text-gray-900">
                {name || 'Detalhes do Usuário'}
              </h1>
              <Badge
                variant="secondary"
                className={
                  isActive
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-red-50 text-red-700 border-red-200'
                }
              >
                {isActive ? 'Ativo' : 'Inativo'}
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground">
              {isAdmin ? 'Gerenciamento completo de perfil, jornada e credenciais' : 'Meu Perfil'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Botão Relatório de Jornada para Clientes */}
          {(targetUser.role === 'participante' || role === 'participante' || participantRecord) && (
            <Button variant="outline" asChild>
              <Link to={`/participants/${participantRecord?.id || targetUser.id}/relatorio`}>
                <BookOpen className="w-4 h-4 mr-2 text-primary" /> Relatório
              </Link>
            </Button>
          )}

          {/* Botão Reiniciar Raio-X (Admin / Participante) */}
          {isAdmin &&
            (targetUser.role === 'participante' ||
              role === 'participante' ||
              participantRecord) && (
              <ResetRaioXButton
                participantId={participantRecord?.id || targetUser?.id}
                participantName={name || targetUser?.name}
                disabled={saving}
              />
            )}

          <Button variant="outline" onClick={() => navigate('/usuarios')} disabled={saving}>
            Voltar
          </Button>
          {isEditable && (
            <Button
              onClick={handleSave}
              disabled={saving}
              className="bg-primary hover:bg-primary/90 font-semibold shadow"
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

      {!isEditable && (
        <Alert className="border-metanoia-orange-200 bg-metanoia-orange-50/80 text-metanoia-orange-950">
          <Lock className="h-4 w-4 text-metanoia-orange-700" />
          <AlertTitle className="font-semibold text-metanoia-orange-950">
            Modo de Apenas Visualização
          </AlertTitle>
          <AlertDescription className="text-metanoia-orange-800 text-sm">
            Você tem permissão para visualizar este perfil. A edição deste usuário é restrita a
            administradores ou ao próprio usuário.
          </AlertDescription>
        </Alert>
      )}

      {/* Card 1: Informações Principais e Contato */}
      <Card>
        <CardHeader className="pb-3 border-b">
          <CardTitle className="text-lg flex items-center gap-2">
            <UserIcon className="w-5 h-5 text-primary" /> Informações Pessoais & Contato
          </CardTitle>
          <CardDescription>
            Identificação básica, dados de contato e atribuição de papel.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5 pt-5">
          <div className="space-y-2">
            <Label>Avatar do Usuário</Label>
            <div className="flex items-center gap-4">
              <ParticipantAvatar name={name || email || 'U'} size="lg" />
              <div className="text-xs text-muted-foreground space-y-1">
                <p className="font-medium text-stone-700">Identificação por iniciais</p>
                <p>Gerado automaticamente a partir do Nome e Sobrenome.</p>
                {participantRecord?.last_active_at && (
                  <p className="inline-flex items-center gap-1.5 text-emerald-700 font-medium pt-1">
                    <Activity className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>
                      Última atividade: {formatRelativeActivity(participantRecord.last_active_at)}
                    </span>
                  </p>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Nome Completo *</Label>
              <Input
                disabled={!isEditable}
                value={name}
                onChange={(e) => {
                  setName(e.target.value)
                  setFieldErrors((prev) => ({ ...prev, name: '' }))
                }}
                placeholder="Nome completo"
              />
              {fieldErrors.name && <p className="text-sm text-red-500">{fieldErrors.name}</p>}
            </div>

            <div className="space-y-2">
              <Label className="flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5 text-muted-foreground" /> E-mail de Acesso *
              </Label>
              <Input
                disabled={!isEditable}
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value)
                  setFieldErrors((prev) => ({ ...prev, email: '' }))
                }}
                placeholder="usuario@exemplo.com"
              />
              {fieldErrors.email && <p className="text-sm text-red-500">{fieldErrors.email}</p>}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label className="flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5 text-muted-foreground" /> Celular / WhatsApp
              </Label>
              <Input
                disabled={!isEditable}
                type="tel"
                value={celular}
                onChange={(e) => {
                  setCelular(formatPhoneBR(e.target.value))
                  setFieldErrors((prev) => ({ ...prev, celular: '' }))
                }}
                placeholder="(00) 00000-0000"
              />
              {fieldErrors.celular && <p className="text-sm text-red-500">{fieldErrors.celular}</p>}
            </div>

            <div className="space-y-2">
              <Label className="flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-muted-foreground" /> Data de Nascimento
              </Label>
              <Input
                disabled={!isEditable}
                type="date"
                value={birthDate}
                onChange={(e) => {
                  setBirthDate(e.target.value)
                  setFieldErrors((prev) => ({ ...prev, birth_date: '' }))
                }}
              />
              {fieldErrors.birth_date && (
                <p className="text-sm text-red-500">{fieldErrors.birth_date}</p>
              )}
            </div>

            {isAdmin && (
              <div className="space-y-2">
                <Label className="flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-primary" /> Perfil de Acesso (Função) *
                </Label>
                <Select
                  disabled={!isAdmin}
                  value={role}
                  onValueChange={(val: 'admin' | 'educador' | 'participante') => {
                    setRole(val)
                    setFieldErrors({})
                  }}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="participante">Cliente</SelectItem>
                    <SelectItem value="educador">Educador</SelectItem>
                    <SelectItem value="admin">Administrador</SelectItem>
                  </SelectContent>
                </Select>
                {fieldErrors.role && <p className="text-sm text-red-500">{fieldErrors.role}</p>}
              </div>
            )}
          </div>
        </CardContent>
      </Card>
      {/* SE FOR EDUCADOR: Gestão dos Múltiplos Programas Vinculados */}
      {role === 'educador' && (
        <Card>
          <CardHeader className="pb-3 border-b">
            <CardTitle className="text-lg flex items-center gap-2">
              <GraduationCap className="w-5 h-5 text-primary" /> Programas Vinculados ao Educador
            </CardTitle>
            <CardDescription>
              Marque os programas que este educador terá autorização para gerenciar participantes e
              registrar encontros.
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-5 space-y-3">
            <ScrollArea className="h-[220px] rounded-md border p-4">
              <div className="space-y-3">
                {programs.map((prog) => (
                  <div key={prog.id} className="flex items-center space-x-3">
                    <Checkbox
                      id={`prog-${prog.id}`}
                      checked={selectedEducatorPrograms.includes(prog.id)}
                      onCheckedChange={() => toggleEducatorProgram(prog.id)}
                    />
                    <Label htmlFor={`prog-${prog.id}`} className="cursor-pointer font-normal">
                      <ProgramName name={prog.name} />
                    </Label>
                  </div>
                ))}
                {programs.length === 0 && (
                  <p className="text-sm text-muted-foreground">Nenhum programa cadastrado.</p>
                )}
              </div>
            </ScrollArea>
            {fieldErrors.programs && (
              <p className="text-sm text-red-500 mt-1">{fieldErrors.programs}</p>
            )}
          </CardContent>
        </Card>
      )}

      {/* SE FOR CLIENTE (PARTICIPANTE): Formulário Completo da Jornada */}
      {role === 'participante' && (
        <>
          {/* Card: Obra e Programa */}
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
                  <Label>Obra</Label>
                  <CompanySelect
                    companies={companiesList}
                    value={company}
                    companyId={companyId}
                    disabled={!isEditable}
                    onChange={(cId, cName) => {
                      setCompanyId(cId)
                      setCompany(cName)
                    }}
                    onCompanyCreated={(newComp) => {
                      setCompaniesList((prev) =>
                        [...prev, newComp].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')),
                      )
                    }}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Cargo / Função</Label>
                  <Input
                    disabled={!isEditable}
                    value={clientRole}
                    onChange={(e) => setClientRole(e.target.value)}
                    placeholder="Cargo ou função na organização"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label>Equipe / Unidade</Label>
                <Input
                  disabled={!isEditable}
                  value={team}
                  onChange={(e) => setTeam(e.target.value)}
                  placeholder="Nome da equipe, filial ou unidade"
                />
              </div>

              {/* Múltiplos Programas com Educador Próprio */}
              <div className="space-y-3 pt-2">
                <div>
                  <Label className="text-sm font-semibold">Programas Metanoia do Cliente *</Label>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    O cliente pode participar de vários programas simultaneamente com uma jornada
                    única. Defina o educador próprio por programa.
                  </p>
                </div>

                <div className="space-y-2 border rounded-lg p-3 divide-y">
                  {programs.map((prog) => {
                    const isChecked = participantPrograms.some(
                      (item) => item.program_id === prog.id,
                    )
                    const currentConfig = participantPrograms.find(
                      (item) => item.program_id === prog.id,
                    )
                    return (
                      <div key={prog.id} className="pt-2 first:pt-0 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center space-x-2">
                            <Checkbox
                              id={`userdetail-prog-${prog.id}`}
                              disabled={!isEditable}
                              checked={isChecked}
                              onCheckedChange={() => {
                                setParticipantPrograms((prev) => {
                                  const exists = prev.some((p) => p.program_id === prog.id)
                                  if (exists) return prev.filter((p) => p.program_id !== prog.id)
                                  return [
                                    ...prev,
                                    {
                                      program_id: prog.id,
                                      educador_id: currentUser?.id || '',
                                      status: 'ativo',
                                    },
                                  ]
                                })
                                setFieldErrors((prev) => ({ ...prev, program_id: '' }))
                              }}
                            />
                            <Label
                              htmlFor={`userdetail-prog-${prog.id}`}
                              className="cursor-pointer font-medium"
                            >
                              <ProgramName name={prog.name} />
                            </Label>
                          </div>
                          {isChecked && <ProgramBadge name={prog.name} size="sm" />}
                        </div>

                        {isChecked && (
                          <div className="pl-6 flex items-center gap-2">
                            <Label className="text-xs text-muted-foreground whitespace-nowrap">
                              Educador do programa:
                            </Label>
                            <Select
                              disabled={!isEditable}
                              value={currentConfig?.educador_id || currentUser?.id || ''}
                              onValueChange={(val) => {
                                setParticipantPrograms((prev) =>
                                  prev.map((item) =>
                                    item.program_id === prog.id
                                      ? { ...item, educador_id: val }
                                      : item,
                                  ),
                                )
                              }}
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
                {fieldErrors.program_id && (
                  <p className="text-sm text-red-500">{fieldErrors.program_id}</p>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Card: Seção Para Aprofundar individualizada */}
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

          {/* Card: Parâmetros da Jornada */}
          <Card>
            <CardHeader className="pb-3 border-b">
              <CardTitle className="text-lg flex items-center gap-2">
                <Target className="w-5 h-5 text-primary" /> Parâmetros da Jornada & Objetivos
              </CardTitle>
              <CardDescription>
                Status da jornada, periodicidade dos encontros e objetivos de desenvolvimento.
              </CardDescription>
            </CardHeader>{' '}
            <CardContent className="space-y-4 pt-5">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label>Status</Label>
                  <Select disabled={!isEditable} value={status} onValueChange={(v) => setStatus(v)}>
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
                    value={periodicityDays}
                    onChange={(e) => setPeriodicityDays(Number(e.target.value))}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Próxima Data Prevista</Label>
                  <Input
                    disabled={!isEditable}
                    type="date"
                    value={nextDate}
                    onChange={(e) => setNextDate(e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label>Objetivos da Jornada</Label>
                <Textarea
                  disabled={!isEditable}
                  rows={4}
                  value={goals}
                  onChange={(e) => setGoals(e.target.value)}
                  placeholder="Descreva as metas de desenvolvimento, prioridades estratégicas e focos de evolução..."
                />
              </div>
            </CardContent>
          </Card>
        </>
      )}

      {/* Card: Gestão de Acesso, Senha e Ativação */}
      <Card>
        <CardHeader className="pb-3 border-b">
          <CardTitle className="text-lg flex items-center gap-2">
            <KeyRound className="w-5 h-5 text-primary" /> Gestão de Acesso & Segurança
          </CardTitle>
          <CardDescription>
            Controle de ativação da conta e redefinição de senha do usuário.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6 pt-5">
          {/* Ativação / Desativação da Conta */}
          {isAdmin && (
            <div className="flex items-center justify-between p-4 rounded-lg border bg-stone-50/70">
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <Power className={`w-4 h-4 ${isActive ? 'text-emerald-600' : 'text-red-500'}`} />
                  <span className="font-semibold text-sm text-foreground">
                    Status de Acesso do Usuário
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">
                  {isActive
                    ? 'O usuário está com acesso liberado e pode realizar login normalmente.'
                    : 'O acesso deste usuário está desativado. Ele não conseguirá autenticar no sistema.'}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <Switch
                  checked={isActive}
                  onCheckedChange={handleToggleActive}
                  disabled={togglingActive}
                />
                <span className="text-sm font-medium w-16 text-right">
                  {isActive ? 'Ativo' : 'Inativo'}
                </span>
              </div>
            </div>
          )}

          {/* Redefinição de Senha e Gestão de Acesso - Visível para Admin, Educador e Próprio Usuário */}
          {(isAdmin || isEducatorAuthorizedForClient || isSelf) && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
              {/* Bloco 1: Enviar link por e-mail */}
              <div className="p-4 rounded-lg border bg-stone-50/40 space-y-3 flex flex-col justify-between">
                <div className="space-y-1">
                  <h4 className="font-semibold text-sm flex items-center gap-1.5">
                    <Mail className="w-4 h-4 text-primary" /> Enviar Link de Recuperação
                  </h4>
                  <p className="text-xs text-muted-foreground">
                    Envia um e-mail com instruções para o cliente/usuário redefinir a própria senha
                    com segurança.
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleSendResetEmail}
                  disabled={sendingResetEmail || !email.trim()}
                  className="w-full"
                >
                  {sendingResetEmail ? (
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  ) : (
                    <Send className="w-4 h-4 mr-2" />
                  )}
                  Enviar e-mail de redefinição
                </Button>
              </div>

              {/* Bloco 2: Definir nova senha manualmente */}
              <div className="p-4 rounded-lg border bg-stone-50/40 space-y-3">
                <div className="space-y-1">
                  <h4 className="font-semibold text-sm flex items-center gap-1.5">
                    <KeyRound className="w-4 h-4 text-primary" /> Definir Nova Senha Manualmente
                  </h4>
                  <p className="text-xs text-muted-foreground">
                    Defina imediatamente uma nova senha de acesso para o cliente/usuário (mínimo 8
                    dígitos).
                  </p>
                </div>

                <div className="space-y-2">
                  <Input
                    type="password"
                    placeholder="Nova senha (min. 8 caracteres)"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                  />
                  <Input
                    type="password"
                    placeholder="Confirmar nova senha"
                    value={newPasswordConfirm}
                    onChange={(e) => setNewPasswordConfirm(e.target.value)}
                  />
                </div>

                <Button
                  type="button"
                  variant="secondary"
                  onClick={handleChangePassword}
                  disabled={changingPassword || !newPassword}
                  className="w-full"
                >
                  {changingPassword ? (
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  ) : (
                    <Sparkles className="w-4 h-4 mr-2" />
                  )}
                  Atualizar Senha
                </Button>
              </div>
            </div>
          )}

          {!isAdmin && !isEducatorAuthorizedForClient && !isSelf && (
            <div className="p-4 rounded-lg border bg-stone-50/40 text-sm text-muted-foreground">
              Apenas administradores, educadores autorizados e o próprio usuário podem gerenciar as
              credenciais de acesso e redefinir senhas.
            </div>
          )}
        </CardContent>
      </Card>

      {/* Bottom Actions */}
      <div className="flex items-center justify-between pt-4 border-t flex-wrap gap-3">
        <Button variant="outline" onClick={() => navigate('/usuarios')} disabled={saving}>
          <ArrowLeft className="w-4 h-4 mr-2" /> Voltar para Nossas pessoas
        </Button>
        <div className="flex items-center gap-2 flex-wrap">
          {(targetUser.role === 'participante' || role === 'participante' || participantRecord) && (
            <Button variant="outline" asChild>
              <Link to={`/participants/${participantRecord?.id || targetUser.id}/relatorio`}>
                <BookOpen className="w-4 h-4 mr-2 text-primary" /> Relatório de Jornada
              </Link>
            </Button>
          )}
          {isAdmin &&
            (targetUser.role === 'participante' ||
              role === 'participante' ||
              participantRecord) && (
              <ResetRaioXButton
                participantId={participantRecord?.id || targetUser?.id}
                participantName={name || targetUser?.name}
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
