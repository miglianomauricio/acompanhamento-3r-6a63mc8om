import { useState, useEffect } from 'react'
import { useParams, useNavigate, Navigate } from 'react-router-dom'
import { useAuth } from '@/hooks/use-auth'
import pb from '@/lib/pocketbase/client'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Save, ArrowLeft, Loader2, User } from 'lucide-react'
import { useToast } from '@/hooks/use-toast'
import { extractFieldErrors, type FieldErrors } from '@/lib/pocketbase/errors'

export default function UserDetail() {
  const { id } = useParams<{ id: string }>()
  const { user: currentUser } = useAuth()
  const navigate = useNavigate()
  const { toast } = useToast()

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [targetUser, setTargetUser] = useState<any>(null)
  const [formData, setFormData] = useState({
    name: '',
    celular: '',
    birth_date: '',
    role: 'educador',
  })

  useEffect(() => {
    if (!id) return
    if (currentUser?.role !== 'admin' && currentUser?.id !== id) {
      setLoading(false)
      return
    }
    pb.collection('users')
      .getOne(id)
      .then((record) => {
        setTargetUser(record)
        setFormData({
          name: record.name || '',
          celular: record.celular || '',
          birth_date: record.birth_date ? record.birth_date.split('T')[0] : '',
          role: record.role || 'educador',
        })
      })
      .catch(() => {
        toast({ description: 'Usuário não encontrado.', variant: 'destructive' })
        navigate(currentUser?.role === 'admin' ? '/usuarios' : '/meu-perfil')
      })
      .finally(() => setLoading(false))
  }, [id, currentUser?.role, currentUser?.id])

  if (currentUser && currentUser.role !== 'admin' && currentUser.id !== id) {
    return <Navigate to="/meu-perfil" replace />
  }

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (!targetUser) return null

  const isAdmin = currentUser?.role === 'admin'

  const handleSave = async () => {
    if (!id) return
    setFieldErrors({})
    setSaving(true)
    try {
      const data: Record<string, any> = {
        name: formData.name,
        celular: formData.celular,
        birth_date: formData.birth_date
          ? formData.birth_date.includes('T')
            ? formData.birth_date
            : `${formData.birth_date} 12:00:00.000Z`
          : '',
      }
      if (isAdmin) data.role = formData.role
      await pb.collection('users').update(id, data)
      toast({ description: 'Usuário atualizado com sucesso.' })
      setTargetUser((prev: any) => ({
        ...prev,
        name: formData.name,
        celular: formData.celular,
        role: formData.role,
      }))
    } catch (err) {
      const errors = extractFieldErrors(err)
      if (Object.keys(errors).length > 0) setFieldErrors(errors)
      else toast({ description: 'Erro ao atualizar usuário.', variant: 'destructive' })
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => navigate('/usuarios')}>
          <ArrowLeft className="w-5 h-5" />
        </Button>
        <h1 className="text-2xl font-serif font-bold">Detalhes do Usuário</h1>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <User className="w-5 h-5" /> Dados do Usuário
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold text-xl overflow-hidden">
              {targetUser?.avatar ? (
                <img
                  src={pb.files.getUrl(targetUser, targetUser.avatar)}
                  alt=""
                  className="w-full h-full object-cover"
                />
              ) : (
                targetUser?.name?.charAt(0) || 'U'
              )}
            </div>
          </div>
          <div className="space-y-2">
            <Label>Nome</Label>
            <Input
              value={formData.name}
              onChange={(e) => setFormData((prev) => ({ ...prev, name: e.target.value }))}
              placeholder="Nome completo"
            />
            {fieldErrors.name && <p className="text-sm text-red-500">{fieldErrors.name}</p>}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Celular</Label>
              <Input
                value={formData.celular}
                onChange={(e) => setFormData((prev) => ({ ...prev, celular: e.target.value }))}
                placeholder="(00) 00000-0000"
              />
              {fieldErrors.celular && <p className="text-sm text-red-500">{fieldErrors.celular}</p>}
            </div>
            <div className="space-y-2">
              <Label>Data de Nascimento</Label>
              <Input
                type="date"
                value={formData.birth_date}
                onChange={(e) => setFormData((prev) => ({ ...prev, birth_date: e.target.value }))}
              />
              {fieldErrors.birth_date && (
                <p className="text-sm text-red-500">{fieldErrors.birth_date}</p>
              )}
            </div>
          </div>
          <div className="space-y-2">
            <Label>E-mail</Label>
            <Input
              type="email"
              value={targetUser?.email || ''}
              disabled
              className="bg-muted cursor-not-allowed"
            />
          </div>
          {isAdmin && (
            <div className="space-y-2">
              <Label>Função</Label>
              <Select
                value={formData.role}
                onValueChange={(value) => setFormData((prev) => ({ ...prev, role: value }))}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="educador">Educador</SelectItem>
                  <SelectItem value="participante">Cliente</SelectItem>
                  <SelectItem value="admin">Admin</SelectItem>
                </SelectContent>
              </Select>
              {fieldErrors.role && <p className="text-sm text-red-500">{fieldErrors.role}</p>}
            </div>
          )}
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="outline" onClick={() => navigate('/usuarios')}>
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
        </CardContent>
      </Card>
    </div>
  )
}
