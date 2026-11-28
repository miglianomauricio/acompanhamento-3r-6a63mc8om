import { useState, useEffect } from 'react'
import { useAuth } from '@/hooks/use-auth'
import pb from '@/lib/pocketbase/client'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Save, Loader2, KeyRound, User, Users } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useToast } from '@/hooks/use-toast'
import { extractFieldErrors, type FieldErrors } from '@/lib/pocketbase/errors'
import { extractDate } from '@/lib/date-utils'
import { formatPhoneBR } from '@/lib/phone-utils'
import { ParticipantAvatar } from '@/components/ParticipantAvatar'
import { BackupDownloadSection } from '@/components/settings/BackupDownloadSection'

const formatPhone = formatPhoneBR

export default function Settings() {
  const { user } = useAuth()
  const { toast } = useToast()
  const [profileData, setProfileData] = useState({ name: '', celular: '', birth_date: '' })
  const [passwordData, setPasswordData] = useState({ current: '', newPass: '', confirm: '' })
  const [savingProfile, setSavingProfile] = useState(false)
  const [savingPassword, setSavingPassword] = useState(false)
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})

  useEffect(() => {
    if (user) {
      setProfileData({
        name: user.name || '',
        celular: user.celular || '',
        birth_date: extractDate(user.birth_date),
      })
    }
  }, [user])

  const handleProfileSave = async () => {
    if (!user) return
    setSavingProfile(true)
    setFieldErrors({})
    try {
      const formattedBirthDate = extractDate(profileData.birth_date)

      const updated = await pb.collection('users').update(user.id, {
        name: profileData.name.trim(),
        celular: profileData.celular.trim(),
        birth_date: formattedBirthDate,
      })

      pb.authStore.save(pb.authStore.token, updated)

      // Sincronizar na tabela participants se houver participante vinculado
      try {
        let pRec: any = null
        try {
          pRec = await pb.collection('participants').getFirstListItem(`user_id = "${user.id}"`)
        } catch {
          if (user.email) {
            pRec = await pb
              .collection('participants')
              .getFirstListItem(`email = "${user.email.trim()}"`)
          }
        }
        if (pRec?.id) {
          await pb.collection('participants').update(pRec.id, {
            name: profileData.name.trim(),
            celular: profileData.celular.trim(),
            birth_date: formattedBirthDate,
          })
        }
      } catch {
        // sem vinculo de participante
      }

      toast({ description: 'Perfil atualizado com sucesso.' })
    } catch (err) {
      const errors = extractFieldErrors(err)
      if (Object.keys(errors).length > 0) {
        setFieldErrors(errors)
      } else {
        toast({ description: 'Erro ao atualizar perfil.', variant: 'destructive' })
      }
    } finally {
      setSavingProfile(false)
    }
  }

  const handlePasswordChange = async () => {
    setFieldErrors({})
    if (!passwordData.current) {
      setFieldErrors({ oldPassword: 'Senha atual é obrigatória.' })
      return
    }
    if (passwordData.newPass.length < 8) {
      setFieldErrors({ password: 'A nova senha deve ter no mínimo 8 caracteres.' })
      return
    }
    if (passwordData.newPass !== passwordData.confirm) {
      setFieldErrors({ passwordConfirm: 'A confirmação de senha não confere.' })
      return
    }

    setSavingPassword(true)
    try {
      await pb.collection('users').update(user!.id, {
        oldPassword: passwordData.current,
        password: passwordData.newPass,
        passwordConfirm: passwordData.confirm,
      })
      toast({ description: 'Senha alterada com sucesso.' })
      setPasswordData({ current: '', newPass: '', confirm: '' })
    } catch (err) {
      const errors = extractFieldErrors(err)
      if (Object.keys(errors).length > 0) {
        setFieldErrors(errors)
      } else {
        toast({
          description: 'Erro ao alterar senha. Verifique a senha atual.',
          variant: 'destructive',
        })
      }
    } finally {
      setSavingPassword(false)
    }
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <h1 className="text-2xl font-serif font-bold">Configurações da Conta</h1>

      {/* Perfil */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <User className="w-5 h-5 text-primary" />
            Dados do Perfil
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Avatar do Usuário</Label>
            <div className="flex items-center gap-4">
              <ParticipantAvatar
                name={profileData.name || user?.name || user?.email || 'U'}
                size="lg"
              />
              <div className="text-xs text-muted-foreground">
                <p className="font-medium text-stone-700">Iniciais do Nome + Sobrenome</p>
                <p>Identificação elegante e automática do tema Metanoia.</p>
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <Label>Nome Completo</Label>
            <Input
              value={profileData.name}
              onChange={(e) => {
                setProfileData((prev) => ({ ...prev, name: e.target.value }))
                setFieldErrors((prev) => ({ ...prev, name: '' }))
              }}
              placeholder="Nome completo"
            />
            {fieldErrors.name && <p className="text-sm text-red-500">{fieldErrors.name}</p>}
          </div>

          <div className="space-y-2">
            <Label>E-mail</Label>
            <Input value={user?.email || ''} disabled className="bg-muted text-muted-foreground" />
            <p className="text-xs text-muted-foreground">O e-mail não pode ser alterado.</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Telefone Celular</Label>
              <Input
                value={profileData.celular}
                onChange={(e) => {
                  const val = formatPhone(e.target.value)
                  setProfileData((prev) => ({ ...prev, celular: val }))
                  setFieldErrors((prev) => ({ ...prev, celular: '' }))
                }}
                placeholder="(00) 00000-0000"
              />
              {fieldErrors.celular && <p className="text-sm text-red-500">{fieldErrors.celular}</p>}
            </div>

            <div className="space-y-2">
              <Label>Data de Nascimento</Label>
              <Input
                type="date"
                value={profileData.birth_date}
                onChange={(e) => {
                  setProfileData((prev) => ({ ...prev, birth_date: e.target.value }))
                  setFieldErrors((prev) => ({ ...prev, birth_date: '' }))
                }}
              />
              {fieldErrors.birth_date && (
                <p className="text-sm text-red-500">{fieldErrors.birth_date}</p>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <Label>Papel no Sistema</Label>
            <Input
              value={
                user?.role === 'admin'
                  ? 'Administrador'
                  : user?.role === 'educador'
                    ? 'Educador'
                    : 'Participante'
              }
              disabled
              className="bg-muted text-muted-foreground capitalize"
            />
          </div>

          <div className="flex justify-end pt-2">
            <Button onClick={handleProfileSave} disabled={savingProfile}>
              {savingProfile ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <Save className="w-4 h-4 mr-2" />
              )}
              Salvar Perfil
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Backup temporário (Bloco 0C.2b) — removido junto com o hook zz_temp_backup_download.js */}
      {user?.role === 'admin' && <BackupDownloadSection />}

      {/* Painel do Administrador (Apenas Admin) */}
      {user?.role === 'admin' && (
        <Card className="border-primary/20 bg-primary/5">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Users className="w-5 h-5 text-primary" />
              Gestão de Acessos & Usuários
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Acesse a lista unificada de todos os clientes, educadores e administradores da
              plataforma.
            </p>
            <div>
              <Button asChild>
                <Link to="/usuarios">
                  <Users className="w-4 h-4 mr-2" />
                  Ir para Lista Unificada de Usuários
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Alterar Senha */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <KeyRound className="w-5 h-5 text-primary" />
            Alterar Senha
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Senha Atual</Label>
            <Input
              type="password"
              value={passwordData.current}
              onChange={(e) => {
                setPasswordData((prev) => ({ ...prev, current: e.target.value }))
                setFieldErrors((prev) => ({ ...prev, oldPassword: '' }))
              }}
              placeholder="Digite sua senha atual"
            />
            {fieldErrors.oldPassword && (
              <p className="text-sm text-red-500">{fieldErrors.oldPassword}</p>
            )}
          </div>
          <div className="space-y-2">
            <Label>Nova Senha</Label>
            <Input
              type="password"
              value={passwordData.newPass}
              onChange={(e) => {
                setPasswordData((prev) => ({ ...prev, newPass: e.target.value }))
                setFieldErrors((prev) => ({ ...prev, password: '' }))
              }}
              placeholder="Mínimo 8 caracteres"
            />
            {fieldErrors.password && <p className="text-sm text-red-500">{fieldErrors.password}</p>}
          </div>
          <div className="space-y-2">
            <Label>Confirmar Nova Senha</Label>
            <Input
              type="password"
              value={passwordData.confirm}
              onChange={(e) => {
                setPasswordData((prev) => ({ ...prev, confirm: e.target.value }))
                setFieldErrors((prev) => ({ ...prev, passwordConfirm: '' }))
              }}
              placeholder="Repita a nova senha"
            />
            {fieldErrors.passwordConfirm && (
              <p className="text-sm text-red-500">{fieldErrors.passwordConfirm}</p>
            )}
          </div>
          <div className="flex justify-end pt-2">
            <Button onClick={handlePasswordChange} disabled={savingPassword}>
              {savingPassword ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <KeyRound className="w-4 h-4 mr-2" />
              )}
              Atualizar Senha
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
