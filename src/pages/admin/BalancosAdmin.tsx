import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import pb from '@/lib/pocketbase/client'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import { toast } from '@/hooks/use-toast'
import { Plus, ChevronRight } from 'lucide-react'
import { getBalancos, getBalancoParticipations, createBalanco } from '@/services/balanco'

const STATUS_LABEL: Record<string, string> = {
  rascunho: 'Rascunho',
  coleta_em_andamento: 'Coleta em andamento',
  coleta_encerrada: 'Coleta encerrada',
  consolidacao_disponivel: 'Consolidação disponível',
  curadoria_em_andamento: 'Curadoria em andamento',
  devolutiva_publicada: 'Devolutiva publicada',
  cancelado: 'Cancelado',
  arquivado: 'Arquivado',
}

interface BalancoListItem {
  id: string
  company_name: string
  challenge_text: string
  ciclo: string
  periodo: string
  status: string
  instrument_version: number
  counts: { total: number; concluidas: number }
}

export default function BalancosAdmin() {
  const [searchParams] = useSearchParams()
  const initialCompanyId = searchParams.get('company_id') || ''
  const autoNew = searchParams.get('new') === 'true'

  const [items, setItems] = useState<BalancoListItem[] | null>(null)
  const [showArchived, setShowArchived] = useState(false)
  const [open, setOpen] = useState(autoNew)
  const [saving, setSaving] = useState(false)
  const [companies, setCompanies] = useState<{ id: string; name: string }[]>([])
  const [form, setForm] = useState({
    company_id: initialCompanyId,
    challenge_text: '',
    ciclo: '',
    periodo: '',
  })

  const load = async () => {
    try {
      const balancos = await getBalancos()
      const list = await Promise.all(
        balancos.map(async (b) => {
          let total = 0
          let concluidas = 0
          try {
            const parts = await getBalancoParticipations(b.id)
            total = parts.length
            concluidas = parts.filter((p) => p.status === 'concluida').length
          } catch {
            // falha graciosa
          }
          return {
            id: b.id,
            company_name: b.expand?.company_id?.name || '',
            challenge_text: b.challenge_text,
            ciclo: b.ciclo,
            periodo: '',
            status: b.status,
            instrument_version: b.instrument_version,
            counts: { total, concluidas },
          }
        }),
      )
      setItems(list)
    } catch {
      toast({ title: 'Erro ao carregar balanços', variant: 'destructive' })
      setItems([])
    }
  }

  useEffect(() => {
    load()
    pb.collection('companies')
      .getFullList({ sort: 'name' })
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .then((cs: any[]) => {
        setCompanies(cs.map((c) => ({ id: c.id, name: c.name })))
        if (initialCompanyId) {
          setForm((prev) => ({ ...prev, company_id: initialCompanyId }))
        }
      })
      .catch(() => {})
  }, [initialCompanyId])

  const create = async () => {
    if (!form.company_id || !form.challenge_text.trim()) {
      toast({ title: 'Informe a obra e o texto do desafio', variant: 'destructive' })
      return
    }
    setSaving(true)
    try {
      await createBalanco({
        company_id: form.company_id,
        challenge_text: form.challenge_text,
        ciclo: form.ciclo,
      })
      toast({ title: 'Balanço criado (rascunho)' })
      setOpen(false)
      setForm({ company_id: '', challenge_text: '', ciclo: '', periodo: '' })
      await load()
    } catch (e) {
      toast({ title: 'Erro ao criar balanço', description: String(e), variant: 'destructive' })
    } finally {
      setSaving(false)
    }
  }

  const filteredItems = (items || []).filter((item) => {
    if (showArchived) return item.status === 'arquivado'
    return item.status !== 'arquivado'
  })
  const archivedCount = (items || []).filter((item) => item.status === 'arquivado').length

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Balanços</h1>
          <p className="text-sm text-muted-foreground">
            Balanço do Desafio — investigação por IA de como a transformação é percebida.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {archivedCount > 0 || showArchived ? (
            <Button
              variant={showArchived ? 'secondary' : 'outline'}
              size="sm"
              onClick={() => setShowArchived(!showArchived)}
            >
              {showArchived ? 'Ver ativos' : `Ver arquivados (${archivedCount})`}
            </Button>
          ) : null}
          <Button onClick={() => setOpen(true)}>
            <Plus className="mr-1 h-4 w-4" /> Novo balanço
          </Button>
        </div>
      </div>

      {items === null ? (
        <div className="space-y-2">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
        </div>
      ) : filteredItems.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            {showArchived
              ? 'Nenhum balanço arquivado.'
              : 'Nenhum balanço ativo. Crie o primeiro informando a obra e o desafio do ciclo.'}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {filteredItems.map((b) => (
            <Link key={b.id} to={`/admin/balancos/${b.id}`}>
              <Card className="transition-colors hover:bg-muted/40">
                <CardContent className="flex items-center justify-between gap-3 py-4">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium">{b.company_name}</span>
                      <Badge
                        variant={
                          b.status === 'arquivado'
                            ? 'secondary'
                            : b.status === 'cancelado'
                              ? 'destructive'
                              : 'outline'
                        }
                      >
                        {STATUS_LABEL[b.status] || b.status}
                      </Badge>
                      <Badge variant="secondary" className="text-xs">
                        v{b.instrument_version}
                      </Badge>
                      {b.ciclo ? (
                        <span className="text-xs text-muted-foreground">{b.ciclo}</span>
                      ) : null}
                    </div>
                    <p className="mt-1 truncate text-sm text-muted-foreground">
                      "{b.challenge_text}"
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Participações: {b.counts.total} · concluídas: {b.counts.concluidas}
                    </p>
                  </div>
                  <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" />
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Novo balanço</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <Label>Obra</Label>
              <select
                className="w-full rounded-md border bg-background px-3 py-2 text-sm"
                value={form.company_id}
                onChange={(e) => setForm({ ...form, company_id: e.target.value })}
              >
                <option value="">Selecione...</option>
                {companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <Label>Texto do desafio</Label>
              <Textarea
                rows={3}
                value={form.challenge_text}
                onChange={(e) => setForm({ ...form, challenge_text: e.target.value })}
                placeholder='Ex.: "Transformar nossa comunicação..."'
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label>Ciclo</Label>
                <Input
                  value={form.ciclo}
                  onChange={(e) => setForm({ ...form, ciclo: e.target.value })}
                  placeholder="Ex.: 1º semestre 2026"
                />
              </div>
              <div className="space-y-1">
                <Label>Período</Label>
                <Input
                  value={form.periodo}
                  onChange={(e) => setForm({ ...form, periodo: e.target.value })}
                  placeholder="Ex.: jan–jun/2026"
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <Button onClick={create} disabled={saving}>
              {saving ? 'Salvando...' : 'Criar'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
