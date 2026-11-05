import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'

import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Progress } from '@/components/ui/progress'
import { useToast } from '@/hooks/use-toast'
import {
  DONO_QUIZ_DEVOLUTIVAS,
  DONO_RELATIONSHIP_STATUS_LABEL,
  DONO_RELATIONSHIP_STATUS_ORDER,
  DonoQuizDimensao,
  DonoQuizLead,
  DonoQuizLeadsResponse,
  DonoQuizRelationshipStatus,
  getDonoQuizLeads,
  updateDonoQuizLeadStatus,
} from '@/services/dono-quiz'
// Painel interno: as pontuações e os nomes das 3 dimensões (sabotadores) são
// EXCLUSIVOS da equipe — nunca aparecem para o participante.
import {
  ArrowUpDown,
  Download,
  Mail,
  MessageCircle,
  Users,
  CheckCircle2,
  Percent,
} from 'lucide-react'

type StatusFilter = 'todos' | DonoQuizRelationshipStatus

const DESTAQUE_LABEL: Record<DonoQuizDimensao, string> = {
  desatencao: DONO_QUIZ_DEVOLUTIVAS.desatencao.label,
  desalinhamento: DONO_QUIZ_DEVOLUTIVAS.desalinhamento.label,
  desesperanca: DONO_QUIZ_DEVOLUTIVAS.desesperanca.label,
}

function formatDateBR(iso: string): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (isNaN(d.getTime())) return iso
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

function whatsappLink(contato: string): string {
  const digits = contato.replace(/\D/g, '')
  return `https://wa.me/55${digits}`
}

export default function DonoQuizLeads() {
  const { toast } = useToast()
  const [data, setData] = useState<DonoQuizLeadsResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('todos')
  const [updatingId, setUpdatingId] = useState<string | null>(null)

  const load = async () => {
    setLoading(true)
    try {
      const res = await getDonoQuizLeads()
      setData(res)
    } catch (err: any) {
      toast({
        title: 'Erro ao carregar leads',
        description: err?.response?.error || err?.message || 'Tente novamente.',
        variant: 'destructive',
      })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  const leads = data?.leads || []
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return leads.filter((l) => {
      if (statusFilter !== 'todos' && l.status_relacionamento !== statusFilter) return false
      if (
        q &&
        !(
          (l.nome || '').toLowerCase().includes(q) ||
          l.contato.toLowerCase().includes(q) ||
          (l.email || '').toLowerCase().includes(q)
        )
      )
        return false
      return true
    })
  }, [leads, search, statusFilter])

  const updateStatus = async (lead: DonoQuizLead, novo: DonoQuizRelationshipStatus) => {
    setUpdatingId(lead.id)
    try {
      await updateDonoQuizLeadStatus(lead.id, novo)
      setData((prev) =>
        prev
          ? {
              ...prev,
              leads: prev.leads.map((l) =>
                l.id === lead.id ? { ...l, status_relacionamento: novo } : l,
              ),
            }
          : prev,
      )
      toast({ title: 'Status atualizado', description: DONO_RELATIONSHIP_STATUS_LABEL[novo] })
    } catch (err: any) {
      toast({
        title: 'Erro ao atualizar status',
        description: err?.response?.error || err?.message || 'Tente novamente.',
        variant: 'destructive',
      })
    } finally {
      setUpdatingId(null)
    }
  }

  const exportCsv = () => {
    const header = [
      'Data consentimento',
      'Contato (WhatsApp)',
      'E-mail',
      'Status relacionamento',
      'Desatencao',
      'Desalinhamento',
      'Desesperanca',
      'Dimensoes destaque',
      'Status quiz',
      'UTM source',
      'UTM medium',
      'UTM campaign',
    ]
    const rows = filtered.map((l) => [
      formatDateBR(l.data_consentimento || l.created),
      l.contato,
      l.email || '',
      DONO_RELATIONSHIP_STATUS_LABEL[l.status_relacionamento] || l.status_relacionamento,
      String(l.indice),
      String(l.desatencao),
      String(l.desalinhamento),
      String(l.desesperanca),
      (l.dimensoes_destaque || []).map((d) => DESTAQUE_LABEL[d]).join(' + '),
      l.status_quiz,
      l.utm_source,
      l.utm_medium,
      l.utm_campaign,
    ])
    const esc = (v: string) => `"${(v || '').replace(/"/g, '""')}"`
    const csv = '\uFEFF' + [header, ...rows].map((r) => r.map(esc).join(';')).join('\r\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `leads-donodependencia-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  const stats = data?.stats

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-serif font-bold text-stone-900">Leads</h1>
          <p className="text-sm text-stone-500">
            Quiz Donodependência — apenas quem autorizou o contato. Sem disparo automático.
          </p>
        </div>
        <Button variant="outline" onClick={exportCsv} disabled={loading || filtered.length === 0}>
          <Download className="w-4 h-4 mr-2" />
          Exportar CSV
        </Button>
      </div>

      {/* Estatísticas — TODAS as participações (com ou sem contato) */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Estatísticas do quiz</CardTitle>
          <CardDescription>
            Todas as participações, incluindo quem não informou contato (anônimas).
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[1, 2, 3, 4].map((i) => (
                <Skeleton key={i} className="h-16 w-full" />
              ))}
            </div>
          ) : stats ? (
            <div className="space-y-5">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="rounded-lg border border-stone-200 p-3">
                  <p className="text-xs text-stone-500">Participações</p>
                  <p className="text-2xl font-semibold text-stone-900">
                    {stats.total_participacoes}
                  </p>
                  <p className="text-xs text-stone-400">{stats.iniciadas} iniciadas</p>
                </div>
                <div className="rounded-lg border border-stone-200 p-3">
                  <p className="text-xs text-stone-500">Concluídas</p>
                  <p className="text-2xl font-semibold text-stone-900">{stats.concluidas}</p>
                </div>
                <div className="rounded-lg border border-stone-200 p-3">
                  <p className="text-xs text-stone-500 flex items-center gap-1">
                    <Percent className="w-3 h-3" /> Taxa de conclusão
                  </p>
                  <p className="text-2xl font-semibold text-stone-900">{stats.taxa_conclusao}%</p>
                </div>
                <div className="rounded-lg border border-stone-200 p-3">
                  <p className="text-xs text-stone-500 flex items-center gap-1">
                    <Users className="w-3 h-3" /> Contatos consentidos
                  </p>
                  <p className="text-2xl font-semibold text-stone-900">
                    {stats.contatos_consentidos}
                  </p>
                </div>
              </div>

              <div className="grid md:grid-cols-2 gap-5">
                {/* Distribuição das dimensões de destaque */}
                <div>
                  <p className="text-xs font-medium text-stone-500 mb-2">
                    Dimensões de destaque (concluídas)
                  </p>
                  {(['desatencao', 'desalinhamento', 'desesperanca'] as DonoQuizDimensao[]).map(
                    (dim) => {
                      const total = stats.concluidas || 0
                      const v = stats.dimensoes_destaque[dim]
                      return (
                        <div key={dim} className="mb-2">
                          <div className="flex justify-between text-xs mb-1">
                            <span className="text-stone-700">{DESTAQUE_LABEL[dim]}</span>
                            <span className="text-stone-500">{v}</span>
                          </div>
                          <Progress value={total ? (v / total) * 100 : 0} className="h-2" />
                        </div>
                      )
                    },
                  )}
                </div>

                {/* Médias das 3 dimensões */}
                <div>
                  <p className="text-xs font-medium text-stone-500 mb-2">
                    Médias por dimensão (escala 3–18)
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    {(['desatencao', 'desalinhamento', 'desesperanca'] as DonoQuizDimensao[]).map(
                      (dim) => (
                        <div key={dim} className="rounded-lg bg-stone-100 p-3 text-center">
                          <p className="text-xs text-stone-500">{DESTAQUE_LABEL[dim]}</p>
                          <p className="text-lg font-semibold text-stone-900">
                            {stats.medias_dimensoes[dim] ?? '—'}
                          </p>
                        </div>
                      ),
                    )}
                  </div>
                </div>
              </div>

              {/* Origem UTM */}
              {(stats.utm || []).length > 0 && (
                <div>
                  <p className="text-xs font-medium text-stone-500 mb-2">Origem (UTM source)</p>
                  <div className="flex flex-wrap gap-2">
                    {stats.utm.map((u) => (
                      <Badge key={u.source} variant="secondary">
                        {u.source}: {u.participacoes}
                        {u.concluidas > 0 && ` (${u.concluidas} concl.)`}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              {/* Evolução no tempo */}
              {(stats.evolucao || []).length > 0 && (
                <div>
                  <p className="text-xs font-medium text-stone-500 mb-2 flex items-center gap-1">
                    <ArrowUpDown className="w-3 h-3" /> Evolução por mês
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {stats.evolucao.map((e) => (
                      <Badge key={e.mes} variant="outline">
                        {e.mes}: {e.participacoes} part. · {e.concluidas} concl. · {e.contatos} c/
                        contato
                      </Badge>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : null}
        </CardContent>
      </Card>

      {/* Lista de leads (só consentidos) */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Leads com consentimento</CardTitle>
          <CardDescription>
            Contato de quem autorizou receber comunicações da metanoia.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col sm:flex-row gap-2 mb-4">
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar nome, contato ou e-mail..."
              className="sm:max-w-xs"
            />
            <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as StatusFilter)}>
              <SelectTrigger className="sm:w-56">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Todos os status</SelectItem>
                {DONO_RELATIONSHIP_STATUS_ORDER.map((s) => (
                  <SelectItem key={s} value={s}>
                    {DONO_RELATIONSHIP_STATUS_LABEL[s]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {loading ? (
            <div className="space-y-2">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-20 w-full" />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <p className="text-sm text-stone-500 py-8 text-center">
              Nenhum lead com consentimento ainda. Participações sem contato contam apenas nas
              estatísticas.
            </p>
          ) : (
            <div className="space-y-3">
              {filtered.map((lead) => (
                <div
                  key={lead.id}
                  className="rounded-lg border border-stone-200 p-4 flex flex-col lg:flex-row lg:items-center gap-4"
                >
                  <div className="flex-1 min-w-0 space-y-1">
                    {lead.nome && (
                      <p className="text-sm font-semibold text-stone-900">{lead.nome}</p>
                    )}
                    <div className="flex items-center gap-2 flex-wrap">
                      {lead.contato ? (
                        <>
                          <MessageCircle className="w-4 h-4 text-emerald-600" />
                          <span className="font-medium text-stone-900 truncate">
                            {lead.contato}
                          </span>
                          <a
                            href={whatsappLink(lead.contato)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs text-emerald-700 hover:underline"
                          >
                            abrir WhatsApp
                          </a>
                        </>
                      ) : null}
                      {(lead.email || '') !== '' && (
                        <>
                          {lead.contato && <span className="text-stone-300">·</span>}
                          <Mail className="w-4 h-4 text-stone-500" />
                          <span className="text-sm text-stone-700 truncate">{lead.email}</span>
                          <a
                            href={`mailto:${lead.email}`}
                            className="text-xs text-stone-600 hover:underline"
                          >
                            enviar e-mail
                          </a>
                        </>
                      )}
                      {lead.emails_enviados && lead.emails_enviados.length > 0 && (
                        <Badge
                          variant="outline"
                          className={
                            lead.emails_enviados.includes('enviado')
                              ? 'border-emerald-300 text-emerald-800 bg-emerald-50 text-[10px]'
                              : 'border-amber-300 text-amber-800 bg-amber-50 text-[10px]'
                          }
                        >
                          E-mail: {lead.emails_enviados.join(', ')}
                        </Badge>
                      )}
                    </div>
                    <p className="text-xs text-stone-500">
                      Consentimento: {formatDateBR(lead.data_consentimento || lead.created)} · Quiz:{' '}
                      {lead.status_quiz === 'concluida' ? 'concluído' : lead.status_quiz}
                      {lead.utm_source && ` · origem: ${lead.utm_source}`}
                      {lead.utm_campaign && ` / ${lead.utm_campaign}`}
                    </p>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      <Badge variant="outline">Desat. {lead.desatencao}</Badge>
                      <Badge variant="outline">Desali. {lead.desalinhamento}</Badge>
                      <Badge variant="outline">Desesp. {lead.desesperanca}</Badge>
                      {(lead.dimensoes_destaque || []).map((d) => (
                        <Badge key={d} className="bg-primary text-primary-foreground">
                          {DESTAQUE_LABEL[d]}
                        </Badge>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-col gap-2 sm:min-w-64">
                    <Select
                      value={lead.status_relacionamento}
                      onValueChange={(v) => updateStatus(lead, v as DonoQuizRelationshipStatus)}
                      disabled={updatingId === lead.id}
                    >
                      <SelectTrigger className="h-9">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {DONO_RELATIONSHIP_STATUS_ORDER.map((s) => (
                          <SelectItem key={s} value={s}>
                            {DONO_RELATIONSHIP_STATUS_LABEL[s]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {lead.status_relacionamento === 'interesse_diagnostico' && (
                      <p className="text-xs text-emerald-700 flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" /> Interesse no diagnóstico
                      </p>
                    )}
                    {lead.status_relacionamento === 'sem_interesse' && (
                      <p className="text-xs text-stone-400">Sem interesse — sem nova abordagem</p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <p className="text-xs text-stone-400 text-center">
        Painel restrito à equipe.{' '}
        <Link to="/dashboard" className="underline">
          Voltar ao dashboard
        </Link>
      </p>
    </div>
  )
}
