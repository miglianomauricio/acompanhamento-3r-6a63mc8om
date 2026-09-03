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
import { Save, ArrowLeft, Loader2 } from 'lucide-react'
import { useToast } from '@/hooks/use-toast'
import { getPrograms } from '@/services/programs'
import { isMetanoiaProgram } from '@/lib/program-utils'
import { extractDate } from '@/lib/date-utils'
import { ProgramName } from '@/components/ProgramName'
import { ParticipantAvatar } from '@/components/ParticipantAvatar'
import { extractFieldErrors, getErrorMessage, type FieldErrors } from '@/lib/pocketbase/errors'
import { formatPhoneBR } from '@/lib/phone-utils'
import { useEducatorPrograms } from '@/hooks/use-educator-programs'

export default function ParticipantForm() {
  const { id } = useParams()
  const isEdit = !!id
  const navigate = useNavigate()
  const { user } = useAuth()
  const educatorProgramIds = useEducatorPrograms()
  const { toast } = useToast()
  const [loading, setLoading] = useState(false)
  const [programs, setPrograms] = useState<any[]>([])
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

  useEffect(() => {
    if (isEdit && id) {
      pb.collection('participants')
        .getOne(id)
        .then((data) => {
          setFormData({
            name: data.name || '',
            birth_date: extractDate(data.birth_date),
            celular: data.celular || '',
            email: data.email || '',
            company: data.company || '',
            role: data.role || '',
            program_id: data.program_id || '',
            team: data.team || '',
            status: data.status || 'ativo',
            periodicity_days: data.periodicity_days || 15,
            next_date: extractDate(data.next_date),
            goals: data.goals || '',
          })
          if (data.avatar) {
            setAvatarPreview(pb.files.getUrl(data, data.avatar))
          }
        })
        .catch(() => navigate('/participants'))
    }
  }, [id, isEdit, navigate, user?.role, educatorProgramIds])

  const allowedPrograms = programs

  const handleChange = (field: string, value: any) =>
    setFormData((prev) => ({ ...prev, [field]: value }))

  const handleCelularChange = (value: string) =>
    setFormData((prev) => ({ ...prev, celular: formatPhoneBR(value) }))

  const handleSave = async () => {
    if (!formData.name.trim()) {
      return toast({ description: 'Nome é obrigatório.', variant: 'destructive' })
    }
    setLoading(true)
    setFieldErrors({})
    try {
      const fd = new FormData()
      fd.append('name', formData.name)
      fd.append('birth_date', extractDate(formData.birth_date))
      fd.append('celular', formData.celular)
      fd.append('email', formData.email)
      fd.append('company', formData.company)
      fd.append('role', formData.role)
      fd.append('program_id', formData.program_id)
      fd.append('team', formData.team)
      fd.append('status', formData.status)
      fd.append('periodicity_days', String(formData.periodicity_days))
      fd.append('next_date', extractDate(formData.next_date))
      fd.append('goals', formData.goals)
      if (isEdit && id) {
        const updatedParticipant = await pb.collection('participants').update(id, fd)

        // Sincronização automática com a conta de usuário (users) se houver user_id ou email correspondente
        const targetUserId = updatedParticipant.user_id
        const targetEmail = updatedParticipant.email

        const userUpdateData: Record<string, any> = {
          name: formData.name.trim(),
          celular: formData.celular.trim(),
          birth_date: extractDate(formData.birth_date),
        }

        try {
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
              // Também vincular o user_id no participante para manter relação formal
              await pb.collection('participants').update(id, { user_id: matchedUser.id })
            }
          }
        } catch (syncErr) {
          console.warn(
            'Aviso: Não foi possível sincronizar automaticamente o registro de usuário:',
            syncErr,
          )
        }

        navigate(`/participants/${id}`)
      } else {
        fd.append('educador_id', user?.id || '')
        const createdParticipant = await pb.collection('participants').create(fd)

        // Se já existir usuário com esse e-mail, vinculá-lo
        if (formData.email) {
          try {
            const matchedUser = await pb
              .collection('users')
              .getFirstListItem(`email = "${formData.email.trim()}"`)
            if (matchedUser?.id) {
              await pb
                .collection('participants')
                .update(createdParticipant.id, { user_id: matchedUser.id })
            }
          } catch {
            /* intentionally ignored */
          }
        }

        navigate('/usuarios')
      }
      toast({ description: 'Cliente salvo com sucesso.' })
    } catch (e) {
      console.error(e)
      setFieldErrors(extractFieldErrors(e))
      toast({ description: getErrorMessage(e), variant: 'destructive' })
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => navigate(-1)}>
          <ArrowLeft className="w-5 h-5" />
        </Button>
        <h1 className="text-2xl font-serif font-bold">
          {isEdit ? 'Editar Cliente' : 'Novo Cliente'}
        </h1>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Dados Principais</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Avatar do Cliente</Label>
            <div className="flex items-center gap-4">
              <ParticipantAvatar name={formData.name || formData.email || 'Cliente'} size="lg" />
              <div className="text-xs text-muted-foreground">
                <p className="font-medium text-stone-700">Iniciais do Nome + Sobrenome</p>
                <p>Exibição automática com paleta temática Metanoia.</p>
              </div>
            </div>
          </div>
          <div className="space-y-2">
            <Label>Nome *</Label>
            <Input
              value={formData.name}
              onChange={(e) => handleChange('name', e.target.value)}
              placeholder="Nome do cliente"
            />
            {fieldErrors.name && <p className="text-sm text-red-500">{fieldErrors.name}</p>}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label>Data de Nascimento</Label>
              <Input
                type="date"
                value={formData.birth_date}
                onChange={(e) => handleChange('birth_date', e.target.value)}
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
                onChange={(e) => handleCelularChange(e.target.value)}
                placeholder="(00) 00000-0000"
              />
              {fieldErrors.celular && <p className="text-sm text-red-500">{fieldErrors.celular}</p>}
            </div>
            <div className="space-y-2">
              <Label>E-mail</Label>
              <Input
                type="email"
                value={formData.email}
                onChange={(e) => handleChange('email', e.target.value)}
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
                onChange={(e) => handleChange('company', e.target.value)}
                placeholder="Nome da empresa"
              />
            </div>
            <div className="space-y-2">
              <Label>Cargo</Label>
              <Input
                value={formData.role}
                onChange={(e) => handleChange('role', e.target.value)}
                placeholder="Cargo ou função"
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label>Programa *</Label>
            <Select
              value={formData.program_id}
              onValueChange={(v) => handleChange('program_id', v)}
            >
              <SelectTrigger>
                <SelectValue placeholder="Selecione um programa" />
              </SelectTrigger>
              <SelectContent>
                {allowedPrograms.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    <ProgramName name={p.name} />
                  </SelectItem>
                ))}
              </SelectContent>{' '}
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Equipe</Label>
            <Input value={formData.team} onChange={(e) => handleChange('team', e.target.value)} />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Jornada</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Status</Label>
            <Select value={formData.status} onValueChange={(v) => handleChange('status', v)}>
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
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Periodicidade (dias)</Label>
              <Input
                type="number"
                value={formData.periodicity_days}
                onChange={(e) => handleChange('periodicity_days', Number(e.target.value))}
              />
            </div>
            <div className="space-y-2">
              <Label>Próxima Data</Label>
              <Input
                type="date"
                value={formData.next_date}
                onChange={(e) => handleChange('next_date', e.target.value)}
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label>Objetivos</Label>
            <Textarea
              rows={3}
              value={formData.goals}
              onChange={(e) => handleChange('goals', e.target.value)}
            />
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-end gap-3">
        <Button variant="outline" onClick={() => navigate(-1)}>
          Cancelar
        </Button>

        <Button onClick={handleSave} disabled={loading}>
          {loading ? (
            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
          ) : (
            <Save className="w-4 h-4 mr-2" />
          )}
          Salvar
        </Button>
      </div>

      {/* Modal de recorte / enquadramento da foto */}
    </div>
  )
}
