import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import pb from '@/lib/pocketbase/client'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Checkbox } from '@/components/ui/checkbox'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Save, ArrowLeft, Loader2 } from 'lucide-react'
import { useToast } from '@/hooks/use-toast'
import { extractFieldErrors, type FieldErrors } from '@/lib/pocketbase/errors'
import { isMetanoiaProgram } from '@/lib/program-utils'
import { extractDate } from '@/lib/date-utils'
import { formatPhoneBR } from '@/lib/phone-utils'
import { ProgramName } from '@/components/ProgramName'
import { ParticipantAvatar } from '@/components/ParticipantAvatar'
import { Phone, Calendar } from 'lucide-react'

export default function EducatorForm() {
  const navigate = useNavigate()
  const { toast } = useToast()
  const [loading, setLoading] = useState(false)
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

  useEffect(() => {
    pb.collection('programs')
      .getFullList({ sort: 'name' })
      .then((progs) => setPrograms(progs.filter((p) => isMetanoiaProgram(p.name))))
      .catch(() => {})
  }, [])

  const handleChange = (field: string, value: string) => {
    const finalValue = field === 'celular' ? formatPhoneBR(value) : value
    setFormData((prev) => ({ ...prev, [field]: finalValue }))
    setFieldErrors((prev) => ({ ...prev, [field]: '' }))
  }

  const toggleProgram = (programId: string) => {
    setSelectedPrograms((prev) =>
      prev.includes(programId) ? prev.filter((id) => id !== programId) : [...prev, programId],
    )
    setFieldErrors((prev) => ({ ...prev, programs: '' }))
  }

  const handleSave = async () => {
    setFieldErrors({})
    if (!formData.name.trim()) {
      setFieldErrors({ name: 'Nome é obrigatório.' })
      return
    }
    if (!formData.celular.trim()) {
      setFieldErrors({ celular: 'Telefone celular é obrigatório.' })
      return
    }
    if (!formData.email.trim()) {
      setFieldErrors({ email: 'E-mail é obrigatório.' })
      return
    }
    if (formData.password.length < 8) {
      setFieldErrors({ password: 'A senha deve ter no mínimo 8 caracteres.' })
      return
    }
    if (formData.password !== formData.passwordConfirm) {
      setFieldErrors({ passwordConfirm: 'As senhas não coincidem.' })
      return
    }
    if (selectedPrograms.length === 0) {
      setFieldErrors({ programs: 'Selecione pelo menos um programa.' })
      return
    }

    setLoading(true)
    try {
      const fd = new FormData()
      fd.append('name', formData.name.trim())
      fd.append('email', formData.email.trim())
      fd.append('celular', formData.celular.trim())
      fd.append('password', formData.password)
      fd.append('passwordConfirm', formData.passwordConfirm)
      fd.append('role', 'educador')
      fd.append('active', 'true')
      const formattedBirthDate = extractDate(formData.birth_date)
      if (formattedBirthDate) {
        fd.append('birth_date', formattedBirthDate)
      }
      const userRecord = await pb.collection('users').create(fd)
      await Promise.all(
        selectedPrograms.map((programId) =>
          pb.collection('educator_programs').create({
            educador_id: userRecord.id,
            program_id: programId,
          }),
        ),
      )
      toast({ description: 'Educador criado com sucesso.' })
      navigate('/educadores')
    } catch (err) {
      const errors = extractFieldErrors(err)
      if (Object.keys(errors).length > 0) {
        setFieldErrors(errors)
      } else {
        toast({ description: 'Erro ao criar educador.', variant: 'destructive' })
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => navigate('/educadores')}>
          <ArrowLeft className="w-5 h-5" />
        </Button>
        <h1 className="text-2xl font-serif font-bold">Novo Educador</h1>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Dados do Educador</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Avatar do Educador</Label>
            <div className="flex items-center gap-4">
              <ParticipantAvatar name={formData.name || formData.email || 'Educador'} size="lg" />
              <div className="text-xs text-muted-foreground">
                <p className="font-medium text-stone-700">Iniciais do Nome + Sobrenome</p>
                <p>Exibição automática com paleta Metanoia.</p>
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <Label>Nome completo *</Label>
            <Input
              value={formData.name}
              onChange={(e) => handleChange('name', e.target.value)}
              placeholder="Nome completo"
            />
            {fieldErrors.name && <p className="text-sm text-red-500">{fieldErrors.name}</p>}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label className="flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5 text-muted-foreground" /> Celular / WhatsApp *
              </Label>
              <Input
                type="tel"
                value={formData.celular}
                onChange={(e) => handleChange('celular', e.target.value)}
                placeholder="(00) 00000-0000"
              />
              {fieldErrors.celular && <p className="text-sm text-red-500">{fieldErrors.celular}</p>}
            </div>
            <div className="space-y-2">
              <Label className="flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-muted-foreground" /> Data de Nascimento
              </Label>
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
              placeholder="email@exemplo.com"
            />
            {fieldErrors.email && <p className="text-sm text-red-500">{fieldErrors.email}</p>}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Senha *</Label>
              <Input
                type="password"
                value={formData.password}
                onChange={(e) => handleChange('password', e.target.value)}
                placeholder="Mínimo 8 caracteres"
              />
              {fieldErrors.password && (
                <p className="text-sm text-red-500">{fieldErrors.password}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label>Repetir senha *</Label>
              <Input
                type="password"
                value={formData.passwordConfirm}
                onChange={(e) => handleChange('passwordConfirm', e.target.value)}
                placeholder="Repita a senha"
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
                    id={`prog-${prog.id}`}
                    checked={selectedPrograms.includes(prog.id)}
                    onCheckedChange={() => toggleProgram(prog.id)}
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

      <div className="flex justify-end gap-3">
        <Button variant="outline" onClick={() => navigate('/educadores')}>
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
    </div>
  )
}
