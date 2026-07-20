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
import { displayProgramName, isMetanoiaProgram } from '@/lib/program-utils'

export default function ParticipantForm() {
  const { id } = useParams()
  const isEdit = !!id
  const navigate = useNavigate()
  const { user } = useAuth()
  const { toast } = useToast()
  const [loading, setLoading] = useState(false)
  const [programs, setPrograms] = useState<any[]>([])
  const [formData, setFormData] = useState({
    name: '',
    company: '',
    role: '',
    program_id: '',
    team: '',
    status: 'ativo',
    stage: 'sem_aplicacao',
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
            company: data.company || '',
            role: data.role || '',
            program_id: data.program_id || '',
            team: data.team || '',
            status: data.status || 'ativo',
            stage: data.stage || 'sem_aplicacao',
            periodicity_days: data.periodicity_days || 15,
            next_date: data.next_date ? data.next_date.split('T')[0] : '',
            goals: data.goals || '',
          })
        })
        .catch(() => navigate('/participants'))
    }
  }, [id, isEdit, navigate])

  const handleChange = (field: string, value: any) =>
    setFormData((prev) => ({ ...prev, [field]: value }))

  const handleSave = async () => {
    if (!formData.name.trim())
      return toast({ description: 'Nome é obrigatório.', variant: 'destructive' })
    setLoading(true)
    try {
      const payload: Record<string, any> = {
        ...formData,
        next_date: formData.next_date ? new Date(formData.next_date).toISOString() : null,
      }
      if (isEdit && id) {
        await pb.collection('participants').update(id, payload)
        navigate(`/participants/${id}`)
      } else {
        payload.educador_id = user?.id
        await pb.collection('participants').create(payload)
        navigate('/participants')
      }
      toast({ description: 'Participante salvo com sucesso.' })
    } catch (e) {
      console.error(e)
      toast({ description: 'Erro ao salvar participante.', variant: 'destructive' })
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
          {isEdit ? 'Editar Participante' : 'Novo Participante'}
        </h1>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Dados Principais</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Nome *</Label>
            <Input
              value={formData.name}
              onChange={(e) => handleChange('name', e.target.value)}
              placeholder="Nome do participante"
            />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Empresa</Label>
              <Input
                value={formData.company}
                onChange={(e) => handleChange('company', e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label>Cargo</Label>
              <Input value={formData.role} onChange={(e) => handleChange('role', e.target.value)} />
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
                {programs.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {displayProgramName(p.name)}
                  </SelectItem>
                ))}
              </SelectContent>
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
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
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
            <div className="space-y-2">
              <Label>Estágio</Label>
              <Select value={formData.stage} onValueChange={(v) => handleChange('stage', v)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="sem_aplicacao">Sem Aplicação</SelectItem>
                  <SelectItem value="consciencia">Consciência</SelectItem>
                  <SelectItem value="escolha">Escolha</SelectItem>
                  <SelectItem value="experimentacao">Experimentação</SelectItem>
                  <SelectItem value="realizacao">Realização</SelectItem>
                  <SelectItem value="impacto">Impacto</SelectItem>
                  <SelectItem value="evidencia">Evidência</SelectItem>
                  <SelectItem value="expansao">Expansão</SelectItem>
                </SelectContent>
              </Select>
            </div>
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
    </div>
  )
}
