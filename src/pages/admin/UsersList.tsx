import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import pb from '@/lib/pocketbase/client'
import { useRealtime } from '@/hooks/use-realtime'
import { useAuth } from '@/hooks/use-auth'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Plus, Mail, Loader2, KeyRound, Trash2, Shield, GraduationCap } from 'lucide-react'
import { ChangePasswordDialog } from '@/components/ChangePasswordDialog'

const roleConfig: Record<string, { label: string; className: string; icon: typeof GraduationCap }> =
  {
    admin: { label: 'Admin', className: 'bg-red-100 text-red-700', icon: Shield },
    educador: { label: 'Educador', className: 'bg-amber-100 text-amber-700', icon: GraduationCap },
    participante: { label: 'Cliente', className: 'bg-sky-100 text-sky-700', icon: Shield },
  }

export default function UsersList() {
  const { user: currentUser } = useAuth()
  const [users, setUsers] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [passwordTarget, setPasswordTarget] = useState<{ id: string; name: string } | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null)
  const [deleting, setDeleting] = useState(false)

  const loadUsers = async () => {
    try {
      const records = await pb.collection('users').getFullList({ sort: 'name' })
      setUsers(records)
    } catch (e) {
      console.error(e)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadUsers()
  }, [])

  useRealtime('users', () => loadUsers())

  const handleDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await pb.collection('users').delete(deleteTarget.id)
      setDeleteTarget(null)
    } catch (e) {
      console.error(e)
    } finally {
      setDeleting(false)
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (currentUser?.role !== 'admin') {
    return (
      <div className="text-center py-12 text-muted-foreground">
        Acesso restrito a administradores.
      </div>
    )
  }

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-serif font-bold text-primary">Nossas pessoas</h1>
          <p className="text-muted-foreground">Gerencie usuários do sistema</p>
        </div>
        <Button asChild>
          <Link to="/usuarios/new">
            <Plus className="w-4 h-4 mr-2" /> Novo Usuário
          </Link>
        </Button>
      </div>

      <div className="grid gap-3">
        {users.map((u) => {
          const role = roleConfig[u.role] || roleConfig.educador
          const RoleIcon = role.icon
          const isSelf = u.id === currentUser?.id
          return (
            <Card
              key={u.id}
              className="p-4 flex items-center justify-between hover:border-primary/50 transition-colors"
            >
              <Link to={`/usuarios/${u.id}`} className="flex items-center gap-4 flex-1 min-w-0">
                <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold text-lg overflow-hidden shrink-0">
                  {u.avatar ? (
                    <img
                      src={pb.files.getUrl(u, u.avatar)}
                      alt=""
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    u.name?.charAt(0) || 'U'
                  )}
                </div>
                <div className="min-w-0">
                  <h3 className="font-semibold text-lg truncate">{u.name || 'Sem nome'}</h3>
                  <p className="text-sm text-muted-foreground flex items-center gap-1 mt-1">
                    <Mail className="w-3 h-3 shrink-0" />
                    <span className="truncate">{u.email}</span>
                  </p>
                </div>
              </Link>
              <div className="flex items-center gap-2 shrink-0">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setPasswordTarget({ id: u.id, name: u.name || 'Usuário' })}
                >
                  <KeyRound className="w-3.5 h-3.5 mr-1" /> Alterar Senha
                </Button>
                {!isSelf && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-red-600 hover:text-red-700"
                    onClick={() => setDeleteTarget({ id: u.id, name: u.name || 'Usuário' })}
                  >
                    <Trash2 className="w-3.5 h-3.5 mr-1" /> Excluir
                  </Button>
                )}
                <Badge variant="secondary" className={role.className}>
                  <RoleIcon className="w-3 h-3 mr-1" /> {role.label}
                </Badge>
              </div>
            </Card>
          )
        })}
        {users.length === 0 && (
          <div className="text-center py-12 text-muted-foreground bg-stone-50 border rounded-lg border-dashed">
            Nenhum usuário encontrado.
          </div>
        )}
      </div>

      {passwordTarget && (
        <ChangePasswordDialog
          educatorId={passwordTarget.id}
          educatorName={passwordTarget.name}
          open={!!passwordTarget}
          onOpenChange={(open) => {
            if (!open) setPasswordTarget(null)
          }}
        />
      )}

      {deleteTarget && (
        <AlertDialog
          open={!!deleteTarget}
          onOpenChange={(open) => {
            if (!open) setDeleteTarget(null)
          }}
        >
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Excluir Usuário</AlertDialogTitle>
              <AlertDialogDescription>
                Tem certeza que deseja excluir {deleteTarget.name}? Esta ação não pode ser desfeita.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancelar</AlertDialogCancel>
              <AlertDialogAction
                onClick={handleDelete}
                disabled={deleting}
                className="bg-red-600 hover:bg-red-700"
              >
                {deleting && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                Excluir
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </div>
  )
}
