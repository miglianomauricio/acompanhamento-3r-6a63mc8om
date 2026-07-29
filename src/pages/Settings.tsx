import { useState, useRef } from 'react'
import { useAuth } from '@/hooks/use-auth'
import pb from '@/lib/pocketbase/client'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Save, Loader2, Camera, KeyRound, User } from 'lucide-react'
import { useToast } from '@/hooks/use-toast'
import { extractFieldErrors, type FieldErrors } from '@/lib/pocketbase/errors'

export default function Settings() {
  const { user } = useAuth()
  const { toast } = useToast()
  const fileRef = useRef<HTMLInputElement>(null)

  const [profileLoading, setProfileLoading] = useState(false)
  const [passwordLoading, setPasswordLoading] = useState(false)
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [avatarFile, setAvatarFile] = useState<File | null>(null)
  const [profile, setProfile] = useState({
    name: user?.name || '',
    celular: user?.celular || '',
    email: user?.email || '',
  })
  const [passwords, setPasswords] = useState({
    currentPassword: '',
    password: '',
    passwordConfirm: '',
  })

  const handleProfileSave = async () => {
    if (!user) return
    setFieldErrors({})
    setProfileLoading(true)
    try {
      const data: Record<string, any> = {
        name: profile.name,
        celular: profile.celular,
      }
      if (avatarFile) data.avatar = avatarFile
      await pb.collection('users').update(user.id, data)
      await pb.collection('users').authRefresh()
      setAvatarFile(null)
      if (fileRef.current) fileRef.current.value = ''
      toast({ description: 'Perfil atualizado com sucesso.' })
    } catch (err) {
      const errors = extractFieldErrors(err)
      if (Object.keys(errors).length > 0) setFieldErrors(errors)
      else toast({ description: 'Erro ao atualizar perfil.', variant: 'destructive' })
    } finally {
      setProfileLoading(false)
    }
  }

  const handlePasswordSave = async () => {
    if (!user) return
    setFieldErrors({})
    if (!passwords.currentPassword) {
      setFieldErrors({ currentPassword: 'Informe sua senha atual.' })
      return
    }
    if (passwords.password.length < 8) {
      setFieldErrors({ password: 'A senha deve ter no mínimo 8 caracteres.' })
      return
    }
    if (passwords.password !== passwords.passwordConfirm) {
      setFieldErrors({ passwordConfirm: 'As senhas não coincidem.' })
      return
    }
    setPasswordLoading(true)
    try {
      try {
        await pb.collection('users').authWithPassword(user.email, passwords.currentPassword)
      } catch {
        setFieldErrors({ currentPassword: 'Senha atual incorreta.' })
        return
      }
      await pb.collection('users').update(user.id, {
        password: passwords.password,
        passwordConfirm: passwords.passwordConfirm,
      })
      setPasswords({ currentPassword: '', password: '', passwordConfirm: '' })
      toast({ description: 'Senha alterada com sucesso.' })
    } catch (err) {
      const errors = extractFieldErrors(err)
      if (Object.keys(errors).length > 0) setFieldErrors(errors)
      else toast({ description: 'Erro ao alterar senha.', variant: 'destructive' })
    } finally {
      setPasswordLoading(false)
    }
  }

  if (!user) return null

  const avatarUrl = user.avatar ? pb.files.getUrl(user, user.avatar) : null

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <User className="w-6 h-6 text-primary" />
        <h1 className="text-2xl font-serif font-bold">Meu Perfil</h1>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Dados Pessoais</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center gap-4">
            <div className="relative">
              <div className="w-20 h-20 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold text-2xl overflow-hidden">
                {avatarFile ? (
                  <img
                    src={URL.createObjectURL(avatarFile)}
                    alt="Avatar"
                    className="w-full h-full object-cover"
                  />
                ) : avatarUrl ? (
                  <img src={avatarUrl} alt="Avatar" className="w-full h-full object-cover" />
                ) : (
                  profile.name.charAt(0) || 'U'
                )}
              </div>
              <button
                onClick={() => fileRef.current?.click()}
                className="absolute bottom-0 right-0 w-7 h-7 rounded-full bg-primary text-white flex items-center justify-center shadow-md hover:bg-primary/90 transition-colors"
              >
                <Camera className="w-4 h-4" />
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  if (file) setAvatarFile(file)
                }}
              />
            </div>
            <p className="text-sm text-muted-foreground">Clique na câmera para alterar sua foto</p>
          </div>
          <div className="space-y-2">
            <Label>Nome Completo</Label>
            <Input
              value={profile.name}
              onChange={(e) => setProfile((prev) => ({ ...prev, name: e.target.value }))}
            />
            {fieldErrors.name && <p className="text-sm text-red-500">{fieldErrors.name}</p>}
          </div>
          <div className="space-y-2">
            <Label>Celular</Label>
            <Input
              value={profile.celular}
              onChange={(e) => setProfile((prev) => ({ ...prev, celular: e.target.value }))}
              placeholder="(00) 00000-0000"
            />
          </div>
          <div className="space-y-2">
            <Label>E-mail</Label>
            <Input
              type="email"
              value={profile.email}
              disabled
              className="bg-muted cursor-not-allowed"
            />
          </div>
          <Button onClick={handleProfileSave} disabled={profileLoading}>
            {profileLoading ? (
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            ) : (
              <Save className="w-4 h-4 mr-2" />
            )}
            Salvar Alterações
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <KeyRound className="w-5 h-5" /> Alterar Senha
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Senha Atual</Label>
            <Input
              type="password"
              value={passwords.currentPassword}
              onChange={(e) =>
                setPasswords((prev) => ({ ...prev, currentPassword: e.target.value }))
              }
              placeholder="Sua senha atual"
            />
            {fieldErrors.currentPassword && (
              <p className="text-sm text-red-500">{fieldErrors.currentPassword}</p>
            )}
          </div>
          <div className="space-y-2">
            <Label>Nova Senha</Label>
            <Input
              type="password"
              value={passwords.password}
              onChange={(e) => setPasswords((prev) => ({ ...prev, password: e.target.value }))}
              placeholder="Mínimo 8 caracteres"
            />
            {fieldErrors.password && <p className="text-sm text-red-500">{fieldErrors.password}</p>}
          </div>
          <div className="space-y-2">
            <Label>Confirmar Nova Senha</Label>
            <Input
              type="password"
              value={passwords.passwordConfirm}
              onChange={(e) =>
                setPasswords((prev) => ({ ...prev, passwordConfirm: e.target.value }))
              }
              placeholder="Repita a senha"
            />
            {fieldErrors.passwordConfirm && (
              <p className="text-sm text-red-500">{fieldErrors.passwordConfirm}</p>
            )}
          </div>
          <Button onClick={handlePasswordSave} disabled={passwordLoading}>
            {passwordLoading ? (
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            ) : (
              <KeyRound className="w-4 h-4 mr-2" />
            )}
            Alterar Senha
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}
