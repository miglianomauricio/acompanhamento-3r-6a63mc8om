import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import pb from '@/lib/pocketbase/client'
import { useRealtime } from '@/hooks/use-realtime'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Plus, Mail, GraduationCap, Loader2, KeyRound } from 'lucide-react'
import { ChangePasswordDialog } from '@/components/ChangePasswordDialog'

export default function EducatorsList() {
  const [educators, setEducators] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [passwordTarget, setPasswordTarget] = useState<{ id: string; name: string } | null>(null)

  const loadEducators = async () => {
    try {
      const records = await pb.collection('users').getFullList({
        filter: 'role = "educador"',
        sort: 'name',
      })
      setEducators(records)
    } catch (e) {
      console.error(e)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadEducators()
  }, [])

  useRealtime('users', () => loadEducators())

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    )
  }

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-serif font-bold text-primary">Educadores</h1>
          <p className="text-muted-foreground">Gerencie a equipe de educadores-guia</p>
        </div>
        <Button asChild>
          <Link to="/educators/new">
            <Plus className="w-4 h-4 mr-2" /> Novo Educador
          </Link>
        </Button>
      </div>

      <div className="grid gap-3">
        {educators.map((edu) => (
          <Card
            key={edu.id}
            className="p-4 flex items-center justify-between hover:border-primary/50 transition-colors"
          >
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold text-lg">
                {edu.name?.charAt(0) || 'E'}
              </div>
              <div>
                <h3 className="font-semibold text-lg">{edu.name || 'Sem nome'}</h3>
                <p className="text-sm text-muted-foreground flex items-center gap-1 mt-1">
                  <Mail className="w-3 h-3" /> {edu.email}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setPasswordTarget({ id: edu.id, name: edu.name || 'Educador' })}
              >
                <KeyRound className="w-3.5 h-3.5 mr-1" /> Alterar Senha
              </Button>
              <Badge variant="secondary" className="bg-amber-100 text-amber-700">
                <GraduationCap className="w-3 h-3 mr-1" /> Educador
              </Badge>
            </div>
          </Card>
        ))}
        {educators.length === 0 && (
          <div className="text-center py-12 text-muted-foreground bg-stone-50 border rounded-lg border-dashed">
            Nenhum educador encontrado.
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
    </div>
  )
}
