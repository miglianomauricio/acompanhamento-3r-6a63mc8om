import { useEffect, useState, useRef } from 'react'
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
import { Save, ArrowLeft, Loader2, Upload } from 'lucide-react'
import { useToast } from '@/hooks/use-toast'
import { getPrograms } from '@/services/programs'
import { isMetanoiaProgram } from '@/lib/program-utils'
import { ProgramName } from '@/components/ProgramName'
import { extractFieldErrors, getErrorMessage, type FieldErrors } from '@/lib/pocketbase/errors'
import { useEducatorPrograms } from '@/hooks/use-educator-programs'
import { ImageCropDialog } from '@/components/ImageCropDialog'

export default function ParticipantForm() {
  const { id } = useParams()
  const isEdit = !!id
  const navigate = useNavigate()
  const { user } = useAuth()
  const educatorProgramIds = useEducatorPrograms()
  const { toast } = useToast()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [loading, setLoading] = useState(false)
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
          if (
            user?.role === 'educador' &&
            data.program_id &&
            !educatorProgramIds.includes(data.program_id)
          ) {
            toast({
              title: 'Acesso Restrito',
              description:
                'Você não tem permissão para editar participantes fora dos seus programas vinculados.',
              variant: 'destructive',
            })
            navigate(`/participants/${id}`)
            return
          }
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
        })
        .catch(() => navigate('/participants'))
    }
  }, [id, isEdit, navigate, user?.role, educatorProgramIds.join(',')])

  const allowedPrograms =
    user?.role === 'educador' ? programs.filter((p) => educatorProgramIds.includes(p.id)) : programs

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
    if (
      user?.role === 'educador' &&
      formData.program_id &&
      !educatorProgramIds.includes(formData.program_id)
    ) {
      return toast({
        description: 'Você só pode vincular participantes aos seus programas autorizados.',
        variant: 'destructive',
      })
    }
    setLoading(true)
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
      if (isEdit && id) {
        const updatedParticipant = await pb.collection('participants').update(id, fd)

        // Sincronização automática com a conta de usuário (users) se houver user_id ou email correspondente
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
              if (avatarFile) {
                const uFd = new FormData()
                uFd.append('avatar', avatarFile)
                await pb.collection('users').update(matchedUser.id, uFd)
              }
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
            <Label>Foto</Label>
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
              )}{' '}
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
                onChange={(e) => handleChange('celular', e.target.value)}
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
      <ImageCropDialog
        open={cropModalOpen}
        imageSrc={rawImageSrc}
        onClose={() => setCropModalOpen(false)}
        onCropComplete={handleCropComplete}
      />
    </div>
  )
}
