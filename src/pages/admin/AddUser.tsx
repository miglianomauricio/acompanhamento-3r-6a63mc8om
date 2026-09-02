import { useState, useEffect, useRef } from 'react'
import { useNavigate, Navigate } from 'react-router-dom'
import { useAuth } from '@/hooks/use-auth'
import pb from '@/lib/pocketbase/client'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Checkbox } from '@/components/ui/checkbox'
import { ScrollArea } from '@/components/ui/scroll-area'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Save, ArrowLeft, Loader2, Upload, UserPlus } from 'lucide-react'
import { useToast } from '@/hooks/use-toast'
import { extractFieldErrors, getErrorMessage, type FieldErrors } from '@/lib/pocketbase/errors'
import { formatPhoneBR } from '@/lib/phone-utils'
import { getPrograms } from '@/services/programs'
import { isMetanoiaProgram } from '@/lib/program-utils'
import { ProgramName } from '@/components/ProgramName'
import { ImageCropDialog } from '@/components/ImageCropDialog'

export default function AddUser() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const { toast } = useToast()
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [role, setRole] = useState<'participante' | 'educador' | 'admin'>('participante')
  const [loading, setLoading] = useState(false)
  const [programs, setPrograms] = useState<any[]>([])
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})

  // Educador programs
  const [selectedEducatorPrograms, setSelectedEducatorPrograms] = useState<string[]>([])

  // Cliente / Participante Avatar & Crop
  const [rawImageSrc, setRawImageSrc] = useState<string | null>(null)
  const [cropModalOpen, setCropModalOpen] = useState(false)
  const [avatarFile, setAvatarFile] = useState<File | null>(null)
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null)

  // Cliente / Participante Form Data
  const [clientFormData, setClientFormData] = useState({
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
    password: '',
    passwordConfirm: '',
  })

  // Educador / Admin Form Data
  const [standardFormData, setStandardFormData] = useState({
    name: '',
    email: '',
    celular: '',
    birth_date: '',
    password: '',
    passwordConfirm: '',
  })

  useEffect(() => {
    getPrograms()
      .then((progs) => setPrograms(progs.filter((p) => isMetanoiaProgram(p.name))))
      .catch(() => {})
  }, [])

  const isEducator = user?.role === 'educador'
  const isAdmin = user?.role === 'admin'

  useEffect(() => {
    if (isEducator) {
      setRole('participante')
    }
  }, [isEducator])

  if (!isAdmin && !isEducator) {
    return <Navigate to="/" replace />
  }

  const handleClientChange = (field: string, value: any) => {
    setClientFormData((prev) => ({ ...prev, [field]: value }))
    setFieldErrors((prev) => ({ ...prev, [field]: '' }))
  }

  const handleStandardChange = (field: string, value: string) => {
    setStandardFormData((prev) => ({ ...prev, [field]: value }))
    setFieldErrors((prev) => ({ ...prev, [field]: '' }))
  }

  const handleCelularChange = (field: 'clientFormData' | 'standardFormData', value: string) => {
    const setter = field === 'clientFormData' ? setClientFormData : setStandardFormData
    setter((prev: any) => ({ ...prev, celular: formatPhoneBR(value) }))
    setFieldErrors((prev) => ({ ...prev, celular: '' }))
  }

  const toggleEducatorProgram = (programId: string) => {
    setSelectedEducatorPrograms((prev) =>
      prev.includes(programId) ? prev.filter((id) => id !== programId) : [...prev, programId],
    )
    setFieldErrors((prev) => ({ ...prev, programs: '' }))
  }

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
    setFieldErrors({})

    if (role === 'participante') {
      // Validação do Cliente
      if (!clientFormData.name.trim()) {
        setFieldErrors({ name: 'Nome é obrigatório.' })
        return
      }
      if (!clientFormData.email.trim()) {
        setFieldErrors({ email: 'E-mail é obrigatório.' })
        return
      }
      if (!clientFormData.program_id) {
        setFieldErrors({ program_id: 'Selecione um programa.' })
        return
      }
      if (clientFormData.password.length < 8) {
        setFieldErrors({ password: 'A senha deve ter no mínimo 8 caracteres.' })
        return
      }
      if (clientFormData.password !== clientFormData.passwordConfirm) {
        setFieldErrors({ passwordConfirm: 'As senhas não coincidem.' })
        return
      }

      setLoading(true)
      try {
        // 1. Criar usuário na coleção users
        const userPayload: Record<string, any> = {
          name: clientFormData.name.trim(),
          email: clientFormData.email.trim(),
          celular: clientFormData.celular.trim(),
          password: clientFormData.password,
          passwordConfirm: clientFormData.passwordConfirm,
          role: 'participante',
          active: true,
        }
        if (clientFormData.birth_date) {
          userPayload.birth_date = clientFormData.birth_date.includes('T')
            ? clientFormData.birth_date
            : `${clientFormData.birth_date} 12:00:00.000Z`
        }

        const userRecord = await pb.collection('users').create(userPayload)

        // 2. Criar participante na coleção participants vinculado ao user_id
        const fd = new FormData()
        fd.append('name', clientFormData.name.trim())
        if (clientFormData.birth_date) {
          fd.append(
            'birth_date',
            clientFormData.birth_date.includes('T')
              ? clientFormData.birth_date
              : `${clientFormData.birth_date} 12:00:00.000Z`,
          )
        }
        fd.append('celular', clientFormData.celular.trim())
        fd.append('email', clientFormData.email.trim())
        fd.append('company', clientFormData.company.trim())
        fd.append('role', clientFormData.role.trim())
        fd.append('program_id', clientFormData.program_id)
        fd.append('team', clientFormData.team.trim())
        fd.append('status', clientFormData.status || 'ativo')
        fd.append('periodicity_days', String(clientFormData.periodicity_days || 15))
        if (clientFormData.next_date) {
          fd.append(
            'next_date',
            clientFormData.next_date.includes('T')
              ? clientFormData.next_date
              : `${clientFormData.next_date} 12:00:00.000Z`,
          )
        }
        fd.append('goals', clientFormData.goals.trim())
        fd.append('user_id', userRecord.id)
        fd.append('educador_id', user?.id || '')

        if (avatarFile) {
          fd.append('avatar', avatarFile)
        }

        await pb.collection('participants').create(fd)

        toast({ description: 'Cliente e usuário criados com sucesso!' })
        navigate('/usuarios')
      } catch (err) {
        console.error(err)
        const errors = extractFieldErrors(err)
        if (Object.keys(errors).length > 0) {
          setFieldErrors(errors)
        } else {
          toast({
            description: getErrorMessage(err) || 'Erro ao cadastrar cliente.',
            variant: 'destructive',
          })
        }
      } finally {
        setLoading(false)
      }
    } else {
      // Validação de Educador ou Admin
      if (!standardFormData.name.trim()) {
        setFieldErrors({ name: 'Nome é obrigatório.' })
        return
      }
      if (!standardFormData.email.trim()) {
        setFieldErrors({ email: 'E-mail é obrigatório.' })
        return
      }
      if (role === 'educador' && !standardFormData.celular.trim()) {
        setFieldErrors({ celular: 'Telefone celular é obrigatório para educadores.' })
        return
      }
      if (standardFormData.password.length < 8) {
        setFieldErrors({ password: 'A senha deve ter no mínimo 8 caracteres.' })
        return
      }
      if (standardFormData.password !== standardFormData.passwordConfirm) {
        setFieldErrors({ passwordConfirm: 'As senhas não coincidem.' })
        return
      }
      if (role === 'educador' && selectedEducatorPrograms.length === 0) {
        setFieldErrors({ programs: 'Selecione pelo menos um programa para o educador.' })
        return
      }

      setLoading(true)
      try {
        const createData: Record<string, any> = {
          name: standardFormData.name.trim(),
          email: standardFormData.email.trim(),
          celular: standardFormData.celular.trim(),
          password: standardFormData.password,
          passwordConfirm: standardFormData.passwordConfirm,
          role,
          active: true,
        }
        if (standardFormData.birth_date) {
          createData.birth_date = standardFormData.birth_date.includes('T')
            ? standardFormData.birth_date
            : `${standardFormData.birth_date} 12:00:00.000Z`
        }

        const userRecord = await pb.collection('users').create(createData)

        if (role === 'educador' && selectedEducatorPrograms.length > 0) {
          await Promise.all(
            selectedEducatorPrograms.map((programId) =>
              pb.collection('educator_programs').create({
                educador_id: userRecord.id,
                program_id: programId,
              }),
            ),
          )
        }

        toast({
          description:
            role === 'educador'
              ? 'Educador criado com sucesso.'
              : 'Administrador criado com sucesso.',
        })
        navigate('/usuarios')
      } catch (err) {
        console.error(err)
        const errors = extractFieldErrors(err)
        if (Object.keys(errors).length > 0) {
          setFieldErrors(errors)
        } else {
          toast({
            description: getErrorMessage(err) || 'Erro ao criar usuário.',
            variant: 'destructive',
          })
        }
      } finally {
        setLoading(false)
      }
    }
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => navigate('/usuarios')}>
          <ArrowLeft className="w-5 h-5" />
        </Button>
        <div>
          <h1 className="text-2xl font-serif font-bold flex items-center gap-2">
            <UserPlus className="w-6 h-6 text-primary" /> Novo Usuário
          </h1>
          <p className="text-sm text-muted-foreground">
            Cadastre um novo usuário com acesso ao sistema
          </p>
        </div>
      </div>

      {/* Seletor do Papel / Tipo de Usuário */}
      {isAdmin && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-lg">Função / Perfil de Acesso</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              <Label>Selecione a função do usuário *</Label>
              <Select
                value={role}
                onValueChange={(v: 'participante' | 'educador' | 'admin') => {
                  setRole(v)
                  setFieldErrors({})
                }}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="participante">
                    Cliente (Formulário completo de jornada e login)
                  </SelectItem>
                  <SelectItem value="educador">
                    Educador (Acesso ao Painel 3R e programas vinculados)
                  </SelectItem>
                  <SelectItem value="admin">Administrador Geral</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground mt-1">
                {role === 'participante' &&
                  'Cria a conta de acesso e o perfil completo do participante com vinculação direta.'}
                {role === 'educador' &&
                  'Cria o acesso para educador-guia e permite selecionar os programas autorizados.'}
                {role === 'admin' && 'Cria um usuário com acesso administrativo completo.'}
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* FORMULÁRIO COMPLETO DE CLIENTE (PARTICIPANTE) */}
      {role === 'participante' && (
        <>
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Dados Principais do Cliente</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>Foto</Label>
                <div className="flex items-center gap-4">
                  {avatarPreview ? (
                    <img
                      src={avatarPreview}
                      alt="Preview"
                      className="w-20 h-20 rounded-full object-cover border-2 border-stone-200"
                    />
                  ) : (
                    <div className="w-20 h-20 rounded-full bg-stone-100 flex items-center justify-center text-stone-400 text-2xl font-bold">
                      {clientFormData.name.charAt(0).toUpperCase() || '?'}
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
                  value={clientFormData.name}
                  onChange={(e) => handleClientChange('name', e.target.value)}
                  placeholder="Nome do cliente"
                />
                {fieldErrors.name && <p className="text-sm text-red-500">{fieldErrors.name}</p>}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label>Data de Nascimento</Label>
                  <Input
                    type="date"
                    value={clientFormData.birth_date}
                    onChange={(e) => handleClientChange('birth_date', e.target.value)}
                  />
                  {fieldErrors.birth_date && (
                    <p className="text-sm text-red-500">{fieldErrors.birth_date}</p>
                  )}
                </div>
                <div className="space-y-2">
                  <Label>Número do Celular</Label>
                  <Input
                    type="tel"
                    value={clientFormData.celular}
                    onChange={(e) => handleCelularChange('clientFormData', e.target.value)}
                    placeholder="(00) 00000-0000"
                  />
                  {fieldErrors.celular && (
                    <p className="text-sm text-red-500">{fieldErrors.celular}</p>
                  )}
                </div>
                <div className="space-y-2">
                  <Label>E-mail *</Label>
                  <Input
                    type="email"
                    value={clientFormData.email}
                    onChange={(e) => handleClientChange('email', e.target.value)}
                    placeholder="participante@exemplo.com"
                  />
                  {fieldErrors.email && <p className="text-sm text-red-500">{fieldErrors.email}</p>}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Empresa</Label>
                  <Input
                    value={clientFormData.company}
                    onChange={(e) => handleClientChange('company', e.target.value)}
                    placeholder="Nome da empresa"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Cargo</Label>
                  <Input
                    value={clientFormData.role}
                    onChange={(e) => handleClientChange('role', e.target.value)}
                    placeholder="Cargo ou função"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label>Programa *</Label>
                <Select
                  value={clientFormData.program_id}
                  onValueChange={(v) => handleClientChange('program_id', v)}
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
                {fieldErrors.program_id && (
                  <p className="text-sm text-red-500">{fieldErrors.program_id}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label>Equipe</Label>
                <Input
                  value={clientFormData.team}
                  onChange={(e) => handleClientChange('team', e.target.value)}
                  placeholder="Nome da equipe / setor"
                />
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
                <Select
                  value={clientFormData.status}
                  onValueChange={(v) => handleClientChange('status', v)}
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

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Periodicidade (dias)</Label>
                  <Input
                    type="number"
                    value={clientFormData.periodicity_days}
                    onChange={(e) => handleClientChange('periodicity_days', Number(e.target.value))}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Próxima Data</Label>
                  <Input
                    type="date"
                    value={clientFormData.next_date}
                    onChange={(e) => handleClientChange('next_date', e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label>Objetivos</Label>
                <Textarea
                  rows={3}
                  value={clientFormData.goals}
                  onChange={(e) => handleClientChange('goals', e.target.value)}
                  placeholder="Objetivos e metas do participante na jornada"
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Credenciais de Acesso (Login)</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Senha *</Label>
                  <Input
                    type="password"
                    value={clientFormData.password}
                    onChange={(e) => handleClientChange('password', e.target.value)}
                    placeholder="Mínimo 8 caracteres"
                  />
                  {fieldErrors.password && (
                    <p className="text-sm text-red-500">{fieldErrors.password}</p>
                  )}
                </div>
                <div className="space-y-2">
                  <Label>Repetir Senha *</Label>
                  <Input
                    type="password"
                    value={clientFormData.passwordConfirm}
                    onChange={(e) => handleClientChange('passwordConfirm', e.target.value)}
                    placeholder="Repita a senha"
                  />
                  {fieldErrors.passwordConfirm && (
                    <p className="text-sm text-red-500">{fieldErrors.passwordConfirm}</p>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        </>
      )}

      {/* FORMULÁRIO DE EDUCADOR OU ADMIN */}
      {role !== 'participante' && (
        <>
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">
                {role === 'educador' ? 'Dados do Educador' : 'Dados do Administrador'}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>Nome completo *</Label>
                <Input
                  value={standardFormData.name}
                  onChange={(e) => handleStandardChange('name', e.target.value)}
                  placeholder="Nome completo"
                />
                {fieldErrors.name && <p className="text-sm text-red-500">{fieldErrors.name}</p>}
              </div>
              <div className="space-y-2">
                <Label>E-mail *</Label>
                <Input
                  type="email"
                  value={standardFormData.email}
                  onChange={(e) => handleStandardChange('email', e.target.value)}
                  placeholder="email@exemplo.com"
                />
                {fieldErrors.email && <p className="text-sm text-red-500">{fieldErrors.email}</p>}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Telefone celular {role === 'educador' ? '*' : ''}</Label>
                  <Input
                    value={standardFormData.celular}
                    onChange={(e) => handleCelularChange('standardFormData', e.target.value)}
                    placeholder="(00) 00000-0000"
                  />
                  {fieldErrors.celular && (
                    <p className="text-sm text-red-500">{fieldErrors.celular}</p>
                  )}
                </div>
                <div className="space-y-2">
                  <Label>Data de Nascimento</Label>
                  <Input
                    type="date"
                    value={standardFormData.birth_date}
                    onChange={(e) => handleStandardChange('birth_date', e.target.value)}
                  />
                  {fieldErrors.birth_date && (
                    <p className="text-sm text-red-500">{fieldErrors.birth_date}</p>
                  )}
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Senha *</Label>
                  <Input
                    type="password"
                    value={standardFormData.password}
                    onChange={(e) => handleStandardChange('password', e.target.value)}
                    placeholder="Mínimo 8 caracteres"
                  />
                  {fieldErrors.password && (
                    <p className="text-sm text-red-500">{fieldErrors.password}</p>
                  )}
                </div>
                <div className="space-y-2">
                  <Label>Repetir Senha *</Label>
                  <Input
                    type="password"
                    value={standardFormData.passwordConfirm}
                    onChange={(e) => handleStandardChange('passwordConfirm', e.target.value)}
                    placeholder="Repita a senha"
                  />
                  {fieldErrors.passwordConfirm && (
                    <p className="text-sm text-red-500">{fieldErrors.passwordConfirm}</p>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Seletor de Programas para Educador */}
          {role === 'educador' && (
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Programas com Acesso de Edição</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground mb-3">
                  Selecione os programas que este educador poderá gerenciar participantes.
                </p>
                <ScrollArea className="h-[200px] rounded-md border p-4">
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
                      <p className="text-sm text-muted-foreground">Nenhum programa disponível.</p>
                    )}
                  </div>
                </ScrollArea>
                {fieldErrors.programs && (
                  <p className="text-sm text-red-500 mt-2">{fieldErrors.programs}</p>
                )}
              </CardContent>
            </Card>
          )}
        </>
      )}

      <div className="flex justify-end gap-3 pt-2">
        <Button variant="outline" onClick={() => navigate('/usuarios')}>
          Cancelar
        </Button>
        <Button onClick={handleSave} disabled={loading}>
          {loading ? (
            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
          ) : (
            <Save className="w-4 h-4 mr-2" />
          )}
          {role === 'participante'
            ? 'Criar Cliente e Usuário'
            : role === 'educador'
              ? 'Criar Educador'
              : 'Criar Administrador'}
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
