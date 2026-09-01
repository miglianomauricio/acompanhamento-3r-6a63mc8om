import { useState, useEffect, useRef } from 'react'
import { useAuth } from '@/hooks/use-auth'
import pb from '@/lib/pocketbase/client'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Save, Loader2, KeyRound, User, Users, Upload } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useToast } from '@/hooks/use-toast'
import { extractFieldErrors, type FieldErrors } from '@/lib/pocketbase/errors'
import { ImageCropDialog } from '@/components/ImageCropDialog'

function formatPhone(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 11)
  if (digits.length <= 2) return digits
  if (digits.length <= 7) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`
}

export default function Settings() {
  const { user } = useAuth()
  const { toast } = useToast()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [profileData, setProfileData] = useState({ name: '', celular: '', birth_date: '' })
  const [passwordData, setPasswordData] = useState({ current: '', newPass: '', confirm: '' })
  const [rawImageSrc, setRawImageSrc] = useState<string | null>(null)
  const [cropModalOpen, setCropModalOpen] = useState(false)
  const [avatarFile, setAvatarFile] = useState<File | null>(null)
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null)
  const [savingProfile, setSavingProfile] = useState(false)
  const [savingPassword, setSavingPassword] = useState(false)
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})

  useEffect(() => {
    if (user) {
      setProfileData({
        name: user.name || '',
        celular: user.celular || '',
        birth_date: user.birth_date ? user.birth_date.split('T')[0] : '',
      })
      if (user.avatar) {
        setAvatarPreview(pb.files.getUrl(user, user.avatar))
      }
    }
  }, [user?.id])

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
  }

  const handleProfileSave = async () => {
    setFieldErrors({})
    if (!profileData.name.trim()) {
      setFieldErrors({ name: 'Nome é obrigatório.' })
      return
    }
    setSavingProfile(true)
    try {
      const formattedBirthDate = profileData.birth_date
        ? profileData.birth_date.includes('T')
          ? profileData.birth_date
          : `${profileData.birth_date} 12:00:00.000Z`
        : ''

      let updated: any
      if (avatarFile) {
        const fd = new FormData()
        fd.append('name', profileData.name)
        fd.append('celular', profileData.celular)
        fd.append('birth_date', formattedBirthDate)
        fd.append('avatar', avatarFile)
        updated = await pb.collection('users').update(user.id, fd)
      } else {
        updated = await pb.collection('users').update(user.id, {
          name: profileData.name,
          celular: profileData.celular,
          birth_date: formattedBirthDate,
        })
      }

      pb.authStore.save(pb.authStore.token, updated)

      // Se houver alteração de avatar, sincronizar também na tabela participants se houver participante vinculado
      if (avatarFile) {
        try {
          let pRec: any = null
          try {
            pRec = await pb.collection('participants').getFirstListItem(`user_id = "${user.id}"`)
          } catch {
            if (user.email) {
              try {
                pRec = await pb
                  .collection('participants')
                  .getFirstListItem(`email = "${user.email}"`)
              } catch {
                /* intentionally ignored */
              }
            }
          }
          if (pRec) {
            const pFd = new FormData()
            pFd.append('avatar', avatarFile)
            await pb.collection('participants').update(pRec.id, pFd)
          }
        } catch (syncErr) {
          console.warn('Aviso: Não foi possível sincronizar foto com participante:', syncErr)
        }
      }

      toast({ description: 'Perfil atualizado com sucesso.' })
    } catch (err) {
      const errors = extractFieldErrors(err)
      if (Object.keys(errors).length > 0) setFieldErrors(errors)
      else toast({ description: 'Erro ao atualizar perfil.', variant: 'destructive' })
    } finally {
      setSavingProfile(false)
    }
  }

  const handlePasswordChange = async () => {
    setFieldErrors({})
    if (!passwordData.current) {
      setFieldErrors({ currentPassword: 'Senha atual é obrigatória.' })
      return
    }
    if (passwordData.newPass.length < 8) {
      setFieldErrors({ newPassword: 'A senha deve ter no mínimo 8 caracteres.' })
      return
    }
    if (passwordData.newPass !== passwordData.confirm) {
      setFieldErrors({ confirmPassword: 'As senhas não coincidem.' })
      return
    }
    setSavingPassword(true)
    try {
      await pb.collection('users').authWithPassword(user.email, passwordData.current)
      await pb.collection('users').update(user.id, {
        password: passwordData.newPass,
        passwordConfirm: passwordData.confirm,
      })
      await pb.collection('users').authRefresh()
      setPasswordData({ current: '', newPass: '', confirm: '' })
      toast({ description: 'Senha alterada com sucesso.' })
    } catch (err: any) {
      if (err?.status === 400 && passwordData.current) {
        setFieldErrors({ currentPassword: 'Senha atual incorreta.' })
      } else {
        const errors = extractFieldErrors(err)
        if (Object.keys(errors).length > 0) setFieldErrors(errors)
        else toast({ description: 'Erro ao alterar senha.', variant: 'destructive' })
      }
    } finally {
      setSavingPassword(false)
    }
  }

  if (!user) return null

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-serif font-bold">Meu Perfil</h1>
        <Link
          to={user.role === 'participante' ? '/meu-perfil' : '/usuarios'}
          className="flex items-center gap-2 text-sm font-medium text-primary hover:underline"
        >
          <Users className="w-4 h-4" />
          {user.role === 'participante' ? 'Minha Jornada' : 'Nossas pessoas'}
        </Link>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <User className="w-5 h-5" /> Dados do Perfil
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Foto de Perfil</Label>
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold text-xl overflow-hidden border-2 border-stone-200 shadow-sm shrink-0">
                {avatarPreview ? (
                  <img
                    src={avatarPreview}
                    alt=""
                    className="w-full h-full object-cover object-center"
                  />
                ) : (
                  <span className="uppercase">{user.name?.charAt(0) || 'U'}</span>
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
          </div>
          <div className="space-y-2">
            <Label>Nome</Label>
            <Input
              value={profileData.name}
              onChange={(e) => setProfileData((prev) => ({ ...prev, name: e.target.value }))}
              placeholder="Nome completo"
            />
            {fieldErrors.name && <p className="text-sm text-red-500">{fieldErrors.name}</p>}
          </div>
          <div className="space-y-2">
            <Label>E-mail</Label>
            <Input
              type="email"
              value={user.email || ''}
              disabled
              className="bg-muted cursor-not-allowed"
            />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Celular</Label>
              <Input
                value={profileData.celular}
                onChange={(e) =>
                  setProfileData((prev) => ({ ...prev, celular: formatPhone(e.target.value) }))
                }
                placeholder="(00) 00000-0000"
              />
              {fieldErrors.celular && <p className="text-sm text-red-500">{fieldErrors.celular}</p>}
            </div>
            <div className="space-y-2">
              <Label>Data de Nascimento</Label>
              <Input
                type="date"
                value={profileData.birth_date}
                onChange={(e) =>
                  setProfileData((prev) => ({ ...prev, birth_date: e.target.value }))
                }
              />
              {fieldErrors.birth_date && (
                <p className="text-sm text-red-500">{fieldErrors.birth_date}</p>
              )}
            </div>
          </div>
          <div className="flex justify-end">
            <Button onClick={handleProfileSave} disabled={savingProfile}>
              {savingProfile ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <Save className="w-4 h-4 mr-2" />
              )}
              Salvar
            </Button>
          </div>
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
            <Label>Senha atual *</Label>
            <Input
              type="password"
              value={passwordData.current}
              onChange={(e) => setPasswordData((prev) => ({ ...prev, current: e.target.value }))}
              placeholder="Digite sua senha atual"
            />
            {fieldErrors.currentPassword && (
              <p className="text-sm text-red-500">{fieldErrors.currentPassword}</p>
            )}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Nova senha *</Label>
              <Input
                type="password"
                value={passwordData.newPass}
                onChange={(e) => setPasswordData((prev) => ({ ...prev, newPass: e.target.value }))}
                placeholder="Mínimo 8 caracteres"
              />
              {fieldErrors.newPassword && (
                <p className="text-sm text-red-500">{fieldErrors.newPassword}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label>Confirmar nova senha *</Label>
              <Input
                type="password"
                value={passwordData.confirm}
                onChange={(e) => setPasswordData((prev) => ({ ...prev, confirm: e.target.value }))}
                placeholder="Repita a nova senha"
              />
              {fieldErrors.confirmPassword && (
                <p className="text-sm text-red-500">{fieldErrors.confirmPassword}</p>
              )}
            </div>
          </div>
          <div className="flex justify-end">
            <Button onClick={handlePasswordChange} disabled={savingPassword}>
              {savingPassword ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <KeyRound className="w-4 h-4 mr-2" />
              )}
              Alterar Senha
            </Button>
          </div>
        </CardContent>
      </Card>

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
