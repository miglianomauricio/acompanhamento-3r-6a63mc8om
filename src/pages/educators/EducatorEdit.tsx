import { useEffect, useState, useRef } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import pb from '@/lib/pocketbase/client'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Checkbox } from '@/components/ui/checkbox'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Save, ArrowLeft, Loader2, Upload } from 'lucide-react'
import { useToast } from '@/hooks/use-toast'
import { extractFieldErrors, type FieldErrors } from '@/lib/pocketbase/errors'
import { isMetanoiaProgram } from '@/lib/program-utils'
import { ProgramName } from '@/components/ProgramName'
import { ImageCropDialog } from '@/components/ImageCropDialog'
import {
  deleteEducatorProgramsByEducator,
  createEducatorProgram,
} from '@/services/educator-programs'

export default function EducatorEdit() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { toast } = useToast()
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [programs, setPrograms] = useState<any[]>([])
  const [selectedPrograms, setSelectedPrograms] = useState<string[]>([])
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    celular: '',
    birth_date: '',
    password: '',
    passwordConfirm: '',
  })

  const fileInputRef = useRef<HTMLInputElement>(null)
  const [rawImageSrc, setRawImageSrc] = useState<string | null>(null)
  const [cropModalOpen, setCropModalOpen] = useState(false)
  const [avatarFile, setAvatarFile] = useState<File | null>(null)
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null)

  useEffect(() => {
    if (!id) return
    Promise.all([
      pb.collection('users').getOne(id),
      pb.collection('programs').getFullList({ sort: 'name' }),
      pb.collection('educator_programs').getFullList({ filter: `educador_id = "${id}"` }),
    ])
      .then(([educator, progs, educatorPrograms]) => {
        setPrograms(progs.filter((p) => isMetanoiaProgram(p.name)))
        setFormData({
          name: educator.name || '',
          email: educator.email || '',
          celular: educator.celular || '',
          birth_date: educator.birth_date ? educator.birth_date.split('T')[0] : '',
          password: '',
          passwordConfirm: '',
        })
        if (educator.avatar) {
          setAvatarPreview(pb.files.getUrl(educator, educator.avatar))
        }
        setSelectedPrograms(educatorPrograms.map((ep: any) => ep.program_id))
      })
      .catch(() => {
        toast({ description: 'Educador não encontrado.', variant: 'destructive' })
        navigate('/educadores')
      })
      .finally(() => setLoading(false))
  }, [id])

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      setRawImageSrc(reader.result as string)
      setCropModalOpen(true)
    }
    reader.readAsDataURL(file)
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

  const handleChange = (field: string, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }))
    setFieldErrors((prev) => ({ ...prev, [field]: '' }))
  }

  const toggleProgram = (programId: string) => {
    setSelectedPrograms((prev) =>
      prev.includes(programId) ? prev.filter((pid) => pid !== programId) : [...prev, programId],
    )
    setFieldErrors((prev) => ({ ...prev, programs: '' }))
  }

  const handleSave = async () => {
    if (!id) return
    setFieldErrors({})
    if (!formData.name.trim()) return setFieldErrors({ name: 'Nome é obrigatório.' })
    if (!formData.email.trim()) return setFieldErrors({ email: 'E-mail é obrigatório.' })
    if (formData.password && formData.password.length < 8)
      return setFieldErrors({ password: 'A senha deve ter no mínimo 8 caracteres.' })
    if (formData.password && formData.password !== formData.passwordConfirm)
      return setFieldErrors({ passwordConfirm: 'As senhas não coincidem.' })
    if (selectedPrograms.length === 0)
      return setFieldErrors({ programs: 'Selecione pelo menos um programa.' })

    setSaving(true)
    try {
      const fd = new FormData()
      const trimmedEmail = formData.email.trim()
      fd.append('name', formData.name)
      fd.append('email', trimmedEmail)
      if (trimmedEmail) {
        fd.append('emailConfirm', trimmedEmail)
      }
      fd.append('celular', formData.celular)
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
      if (formData.password) {
        fd.append('password', formData.password)
        fd.append('passwordConfirm', formData.passwordConfirm)
      }
      if (avatarFile) {
        fd.append('avatar', avatarFile)
      }
      await pb.collection('users').update(id, fd)
      await deleteEducatorProgramsByEducator(id)
      await Promise.all(selectedPrograms.map((pid) => createEducatorProgram(id, pid)))
      toast({ description: 'Educador atualizado com sucesso.' })
      navigate('/educadores')
    } catch (err) {
      const errors = extractFieldErrors(err)
      if (Object.keys(errors).length > 0) setFieldErrors(errors)
      else toast({ description: 'Erro ao atualizar educador.', variant: 'destructive' })
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    )
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => navigate('/educadores')}>
          <ArrowLeft className="w-5 h-5" />
        </Button>
        <h1 className="text-2xl font-serif font-bold">Editar Educador</h1>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Dados do Educador</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Foto do Educador</Label>
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold text-xl overflow-hidden border-2 border-stone-200 shadow-sm shrink-0">
                {avatarPreview ? (
                  <img
                    src={avatarPreview}
                    alt=""
                    className="w-full h-full object-cover object-center"
                  />
                ) : (
                  <span className="uppercase">{formData.name?.charAt(0) || 'E'}</span>
                )}
              </div>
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
            <Label>Nome completo *</Label>
            <Input value={formData.name} onChange={(e) => handleChange('name', e.target.value)} />
            {fieldErrors.name && <p className="text-sm text-red-500">{fieldErrors.name}</p>}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Telefone celular *</Label>
              <Input
                value={formData.celular}
                onChange={(e) => handleChange('celular', e.target.value)}
                placeholder="(00) 00000-0000"
              />
              {fieldErrors.celular && <p className="text-sm text-red-500">{fieldErrors.celular}</p>}
            </div>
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
          </div>
          <div className="space-y-2">
            <Label>E-mail *</Label>
            <Input
              type="email"
              value={formData.email}
              onChange={(e) => handleChange('email', e.target.value)}
            />
            {fieldErrors.email && <p className="text-sm text-red-500">{fieldErrors.email}</p>}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Nova Senha (opcional)</Label>
              <Input
                type="password"
                value={formData.password}
                onChange={(e) => handleChange('password', e.target.value)}
                placeholder="Deixe em branco para manter"
              />
              {fieldErrors.password && (
                <p className="text-sm text-red-500">{fieldErrors.password}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label>Repetir Senha</Label>
              <Input
                type="password"
                value={formData.passwordConfirm}
                onChange={(e) => handleChange('passwordConfirm', e.target.value)}
                placeholder="Repita a nova senha"
              />
              {fieldErrors.passwordConfirm && (
                <p className="text-sm text-red-500">{fieldErrors.passwordConfirm}</p>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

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
                    id={`edit-prog-${prog.id}`}
                    checked={selectedPrograms.includes(prog.id)}
                    onCheckedChange={() => toggleProgram(prog.id)}
                  />
                  <Label htmlFor={`edit-prog-${prog.id}`} className="cursor-pointer font-normal">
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

      <div className="flex justify-end gap-3">
        <Button variant="outline" onClick={() => navigate('/educadores')}>
          Cancelar
        </Button>
        <Button onClick={handleSave} disabled={saving}>
          {saving ? (
            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
          ) : (
            <Save className="w-4 h-4 mr-2" />
          )}
          Salvar
        </Button>
      </div>

      <ImageCropDialog
        open={cropModalOpen}
        imageSrc={rawImageSrc}
        onClose={() => setCropModalOpen(false)}
        onCropComplete={handleCropComplete}
      />
    </div>
  )
}
