import { useCallback, useEffect, useState } from 'react'
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import {
  ArrowLeft,
  CheckCircle2,
  ClipboardList,
  Copy,
  ExternalLink,
  Loader2,
  Lock,
  MessageCircle,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react'
import pb from '@/lib/pocketbase/client'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { useToast } from '@/hooks/use-toast'
import {
  APPLICATION_STATUS_LABELS,
  buildInviteWithLink,
  buildPublicLink,
  closeApplication,
  createApplication,
  defaultInviteMessage,
  deleteApplication,
  listApplications,
  openApplicationForCollection,
  regenerateAccessToken,
  reopenApplication,
  updateApplication,
  type StructuredApplicationRecord,
  type StructuredApplicationStatus,
} from '@/services/structured-applications'
import { listStructuredInstruments } from '@/services/structured-surveys'

interface CompanyOption {
  id: string
  name: string
}

const STATUS_BADGE_CLASS: Record<StructuredApplicationStatus, string> = {
  rascunho: 'bg-amber-50 text-amber-800 border-amber-200',
  coleta_aberta: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  encerrada: 'bg-slate-100 text-slate-600 border-slate-200',
}

export function ApplicationsManager() {
  const { toast } = useToast()
  const navigate = useNavigate()
  const location = useLocation()
  const { id: appIdParam } = useParams<{ id: string }>()
  const [searchParams, setSearchParams] = useSearchParams()
  const obraFilter = searchParams.get('obra') ?? ''
  const createMode = location.pathname.endsWith('/nova')

  const [loading, setLoading] = useState(true)
  const [apps, setApps] = useState<StructuredApplicationRecord[]>([])
  const [companies, setCompanies] = useState<CompanyOption[]>([])
  const [instruments, setInstruments] = useState(
    [] as Awaited<ReturnType<typeof listStructuredInstruments>>,
  )

  // criação
  const [createOpen, setCreateOpen] = useState(false)
  const [formInstrument, setFormInstrument] = useState('')
  const [formCompany, setFormCompany] = useState('')
  const [formTitle, setFormTitle] = useState('')
  const [formCiclo, setFormCiclo] = useState('')
  const [creating, setCreating] = useState(false)

  // gerenciar / convite
  const [managing, setManaging] = useState<StructuredApplicationRecord | null>(null)
  const [inviteOpen, setInviteOpen] = useState(false)
  const [inviteText, setInviteText] = useState('')
  const [busy, setBusy] = useState(false)

  const obraName = companies.find((c) => c.id === obraFilter)?.name ?? ''

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [appsRaw, compsRaw, instrs] = await Promise.all([
        listApplications(),
        pb.collection('companies').getFullList({ sort: 'name' }),
        listStructuredInstruments(),
      ])
      setApps(appsRaw)
      setCompanies((compsRaw as any[]).map((c) => ({ id: c.id, name: c.name ?? '' })))
      setInstruments(instrs)
    } catch (err: any) {
      toast({
        title: 'Erro ao carregar aplicações',
        description: String(err?.message ?? err),
        variant: 'destructive',
      })
    } finally {
      setLoading(false)
    }
  }, [toast])

  useEffect(() => {
    load()
  }, [load])

  // Rotas /nova e ?obra= — abre o diálogo de criação com a Obra pré-selecionada
  useEffect(() => {
    if (!createMode || loading || createOpen) return
    setFormCompany(obraFilter)
    setCreateOpen(true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [createMode, loading])

  // Rota /:id — abre o gerenciamento da aplicação indicada
  useEffect(() => {
    if (!appIdParam || apps.length === 0) return
    const found = apps.find((a) => a.id === appIdParam)
    if (found) setManaging(found)
  }, [appIdParam, apps])

  const publishedInstruments = instruments.filter((i) => i.status === 'publicado')

  const openLink = (app: StructuredApplicationRecord) => {
    if (!app.access_token) return
    window.open(buildPublicLink(app.access_token), '_blank')
  }

  const copyToClipboard = async (text: string, what: string) => {
    try {
      await navigator.clipboard.writeText(text)
      toast({ title: `${what} copiado para a área de transferência.` })
    } catch {
      toast({ title: 'Não foi possível copiar automaticamente.', variant: 'destructive' })
    }
  }

  const openInvite = (app: StructuredApplicationRecord) => {
    const link = buildPublicLink(app.access_token)
    const template =
      app.invite_message || defaultInviteMessage(app.instrument_title ?? '', app.company_name ?? '')
    setInviteText(buildInviteWithLink(template, link))
    setInviteOpen(true)
  }

  const inviteFinal = () => {
    if (!managing) return ''
    return buildInviteWithLink(inviteText, buildPublicLink(managing.access_token))
  }

  const saveInvite = async () => {
    if (!managing) return
    const link = buildPublicLink(managing.access_token)
    try {
      // Guarda o modelo com o marcador {link} para o link continuar atualizando sozinho.
      await updateApplication(managing.id, {
        invite_message: inviteText.split(link).join('{link}'),
      })
      toast({ title: 'Convite atualizado.' })
      setInviteOpen(false)
      load()
    } catch (err: any) {
      toast({
        title: 'Erro ao salvar convite',
        description: String(err?.message ?? err),
        variant: 'destructive',
      })
    }
  }

  const shareWhatsApp = () => {
    window.open(`https://wa.me/?text=${encodeURIComponent(inviteFinal())}`, '_blank')
  }

  const handleCreate = async () => {
    if (!formInstrument || !formCompany || !formTitle.trim()) {
      toast({
        title: 'Preencha instrumento, Obra e título da aplicação.',
        variant: 'destructive',
      })
      return
    }
    setCreating(true)
    try {
      await createApplication({
        instrument_id: formInstrument,
        company_id: formCompany,
        title: formTitle.trim(),
        ciclo_periodo: formCiclo.trim(),
      })
      toast({ title: 'Aplicação criada como rascunho. Ative a coleta para gerar o link.' })
      setCreateOpen(false)
      if (createMode) navigate('/pesquisas/aplicacoes', { replace: true })
      load()
    } catch (err: any) {
      toast({
        title: 'Erro ao criar aplicação',
        description: String(err?.message ?? err),
        variant: 'destructive',
      })
    } finally {
      setCreating(false)
    }
  }

  const withBusy = async (fn: () => Promise<void>) => {
    setBusy(true)
    try {
      await fn()
    } catch (err: any) {
      toast({
        title: 'Operação não concluída',
        description: String(err?.message ?? err),
        variant: 'destructive',
      })
    } finally {
      setBusy(false)
    }
  }

  const activate = (app: StructuredApplicationRecord) =>
    withBusy(async () => {
      const res = await openApplicationForCollection(app.id)
      toast({
        title: 'Coleta aberta (v' + res.instrument_version + ')',
        description: 'O questionário ficou congelado nesta versão.',
      })
      setManaging(null)
      await load()
    })

  const close = (app: StructuredApplicationRecord) =>
    withBusy(async () => {
      if (!window.confirm('Encerrar a coleta? O link público deixa de aceitar respostas.')) return
      await closeApplication(app.id)
      toast({ title: 'Coleta encerrada.' })
      setManaging(null)
      load()
    })

  const reopen = (app: StructuredApplicationRecord) =>
    withBusy(async () => {
      await reopenApplication(app.id)
      toast({ title: 'Coleta reaberta com o mesmo link.' })
      setManaging(null)
      load()
    })

  const newToken = (app: StructuredApplicationRecord) =>
    withBusy(async () => {
      if (
        !window.confirm(
          'Gerar um novo link? O link anterior deixa de valer e respondentes antigos não o acessam mais.',
        )
      )
        return
      await regenerateAccessToken(app.id)
      toast({ title: 'Novo link gerado.' })
      setManaging(null)
      load()
    })

  const remove = (app: StructuredApplicationRecord) =>
    withBusy(async () => {
      if (!window.confirm(`Excluir a aplicação "${app.title}"?`)) return
      await deleteApplication(app.id)
      toast({ title: 'Aplicação excluída.' })
      load()
    })

  const visible = obraFilter ? apps.filter((a) => a.company_id === obraFilter) : apps

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <Button
            variant="ghost"
            size="sm"
            className="gap-2 -ml-2 text-muted-foreground"
            onClick={() => navigate('/pesquisas')}
          >
            <ArrowLeft className="h-4 w-4" /> Voltar ao módulo Pesquisas
          </Button>
          <h1 className="text-2xl font-serif font-bold text-slate-900">Aplicações de Pesquisas</h1>
          <p className="text-sm text-muted-foreground">
            Cada aplicação leva um instrumento publicado a uma Obra, com ciclo, período e link
            público próprio. A versão do questionário fica congelada quando a coleta é ativada.
          </p>
        </div>
        <Button
          className="gap-2 bg-metanoia-primary hover:bg-metanoia-primary/90 text-white"
          onClick={() => {
            setFormCompany(obraFilter)
            setCreateOpen(true)
          }}
        >
          <Plus className="h-4 w-4" /> Nova aplicação
        </Button>
      </div>

      {obraFilter && (
        <div className="flex items-center gap-2 text-sm">
          <span className="text-muted-foreground">Filtrando por Obra:</span>
          <Badge variant="outline" className="gap-1 border-blue-300 text-blue-900 bg-blue-50">
            {obraName || obraFilter}
            <button
              onClick={() => setSearchParams({}, { replace: true })}
              title="Remover filtro"
              className="ml-0.5"
            >
              <X className="h-3 w-3" />
            </button>
          </Badge>
        </div>
      )}

      {loading ? (
        <div className="py-16 flex flex-col items-center gap-2">
          <Loader2 className="h-7 w-7 animate-spin text-muted-foreground" />
          <p className="text-sm text-muted-foreground">Carregando aplicações...</p>
        </div>
      ) : visible.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="py-12 text-center space-y-2">
            <ClipboardList className="h-10 w-10 text-muted-foreground/40 mx-auto" />
            <p className="text-sm font-medium text-slate-700">
              {apps.length === 0
                ? 'Nenhuma aplicação criada ainda.'
                : 'Nenhuma aplicação para esta Obra.'}
            </p>
            <p className="text-xs text-muted-foreground">
              Crie uma aplicação a partir de um instrumento publicado para começar a coletar
              respostas.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {visible.map((app) => (
            <Card key={app.id} className="border-slate-200/80 shadow-2xs">
              <CardContent className="py-4 px-5 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 space-y-0.5">
                    <p className="font-medium text-slate-900">{app.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {app.instrument_title || 'Instrumento removido'} · v{app.instrument_version} ·{' '}
                      {app.company_name}
                      {app.ciclo_periodo ? ` · ${app.ciclo_periodo}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className={STATUS_BADGE_CLASS[app.status]}>
                      {APPLICATION_STATUS_LABELS[app.status]}
                    </Badge>
                    <span className="text-xs text-muted-foreground whitespace-nowrap">
                      {app.participations_count ?? 0} participação
                      {(app.participations_count ?? 0) === 1 ? '' : 'ões'}
                    </span>
                  </div>
                </div>
                {app.status === 'coleta_aberta' && app.access_token && (
                  <div className="flex items-center gap-2 rounded-md bg-slate-50 border border-slate-200 px-3 py-2">
                    <Lock className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                    <span className="text-xs text-slate-600 truncate flex-1">
                      {buildPublicLink(app.access_token)}
                    </span>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 gap-1 text-xs"
                      onClick={() => copyToClipboard(buildPublicLink(app.access_token), 'Link')}
                    >
                      <Copy className="h-3 w-3" /> Copiar link
                    </Button>
                  </div>
                )}
                <div className="flex flex-wrap items-center gap-2">
                  {app.status === 'rascunho' && (
                    <Button
                      size="sm"
                      className="h-8 gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white"
                      disabled={busy}
                      onClick={() => activate(app)}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" /> Ativar coleta
                    </Button>
                  )}
                  {app.status === 'coleta_aberta' && (
                    <>
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8 gap-1.5"
                        onClick={() => openInvite(app)}
                      >
                        <MessageCircle className="h-3.5 w-3.5" /> Convite / WhatsApp
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8 gap-1.5"
                        onClick={() => openLink(app)}
                      >
                        <ExternalLink className="h-3.5 w-3.5" /> Abrir página
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8 gap-1.5 border-amber-300 text-amber-900 hover:bg-amber-50"
                        disabled={busy}
                        onClick={() => close(app)}
                      >
                        Encerrar coleta
                      </Button>
                    </>
                  )}
                  {app.status === 'encerrada' && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8 gap-1.5"
                      disabled={busy}
                      onClick={() => reopen(app)}
                    >
                      <RefreshCw className="h-3.5 w-3.5" /> Reabrir coleta
                    </Button>
                  )}
                  {app.status === 'rascunho' && (app.participations_count ?? 0) === 0 && (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-8 gap-1.5 text-red-600 hover:text-red-700 hover:bg-red-50"
                      disabled={busy}
                      onClick={() => remove(app)}
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Excluir
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Diálogo: nova aplicação */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Nova aplicação de pesquisa</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label>Instrumento (publicado)</Label>
              <Select
                value={formInstrument}
                onValueChange={(v) => {
                  setFormInstrument(v)
                  const instr = publishedInstruments.find((i) => i.id === v)
                  const comp = companies.find((c) => c.id === formCompany)
                  if (instr) {
                    setFormTitle(comp ? `${instr.title} — ${comp.name}` : instr.title)
                  }
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Selecione um instrumento publicado" />
                </SelectTrigger>
                <SelectContent>
                  {publishedInstruments.length === 0 && (
                    <div className="px-3 py-2 text-xs text-muted-foreground">
                      Nenhum instrumento publicado. Publique um no construtor primeiro.
                    </div>
                  )}
                  {publishedInstruments.map((i) => (
                    <SelectItem key={i.id} value={i.id}>
                      {i.title} (v{i.current_version})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Obra</Label>
              <Select value={formCompany} onValueChange={setFormCompany}>
                <SelectTrigger>
                  <SelectValue placeholder="Selecione a Obra" />
                </SelectTrigger>
                <SelectContent>
                  {companies.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Título da aplicação</Label>
              <Input
                value={formTitle}
                onChange={(e) => setFormTitle(e.target.value)}
                placeholder="Ex.: Escuta Ibrafer — Ciclo 2025"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Ciclo / período (opcional)</Label>
              <Input
                value={formCiclo}
                onChange={(e) => setFormCiclo(e.target.value)}
                placeholder="Ex.: 1º semestre de 2025"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)} disabled={creating}>
              Cancelar
            </Button>
            <Button
              onClick={handleCreate}
              disabled={creating || publishedInstruments.length === 0}
              className="bg-metanoia-primary hover:bg-metanoia-primary/90 text-white"
            >
              {creating ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" /> Criando...
                </>
              ) : (
                'Criar aplicação'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Diálogo: convite editável */}
      <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Convite aos respondentes</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <Textarea
              value={inviteText}
              onChange={(e) => setInviteText(e.target.value)}
              rows={9}
              className="text-sm"
            />
            <p className="text-xs text-muted-foreground">
              O link público já está incluído na mensagem. Copie o texto pronto ou envie direto pelo
              WhatsApp.
            </p>
          </div>
          <DialogFooter className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => copyToClipboard(inviteFinal(), 'Convite')}>
              <Copy className="h-3.5 w-3.5 mr-1" /> Copiar convite
            </Button>
            <Button variant="outline" onClick={shareWhatsApp}>
              <MessageCircle className="h-3.5 w-3.5 mr-1" /> WhatsApp
            </Button>
            <Button onClick={saveInvite}>Salvar convite</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
