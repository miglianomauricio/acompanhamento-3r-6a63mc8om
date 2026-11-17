import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  getStructuredInstrument,
  listStructuredInstruments,
  deleteStructuredInstrument,
  StructuredInstrumentMeta,
} from '@/services/structured-surveys'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useToast } from '@/hooks/use-toast'
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb'
import {
  ClipboardList,
  Plus,
  FileText,
  Layers,
  Users,
  ArrowRight,
  Pencil,
  Eye,
  Trash2,
  ShieldCheck,
  Send,
} from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'

const SURVEY_TRACK = [
  { label: 'Pesquisas', href: '/pesquisas', active: true },
  { label: 'Biblioteca de instrumentos', href: '/pesquisas', active: true },
  { label: 'Aplicações por Obra', href: '/pesquisas/aplicacoes', active: true },
  { label: 'Respostas', href: null, active: false },
]

export default function PesquisasModuleHome() {
  const { toast } = useToast()
  const [instruments, setInstruments] = useState<StructuredInstrumentMeta[]>([])
  const [questionCounts, setQuestionCounts] = useState<Record<string, number>>({})
  const [sectionCounts, setSectionCounts] = useState<Record<string, number>>({})
  const [loading, setLoading] = useState(true)
  const [deleteTarget, setDeleteTarget] = useState<StructuredInstrumentMeta | null>(null)

  useEffect(() => {
    listStructuredInstruments()
      .then(async (list) => {
        setInstruments(list)
        const counts: Record<string, number> = {}
        const secCounts: Record<string, number> = {}
        for (const inst of list) {
          try {
            const full = await getStructuredInstrument(inst.id)
            counts[inst.id] = (full?.sections ?? []).reduce((acc, s) => acc + s.questions.length, 0)
            secCounts[inst.id] = (full?.sections ?? []).length
          } catch {
            counts[inst.id] = 0
            secCounts[inst.id] = 0
          }
        }
        setQuestionCounts(counts)
        setSectionCounts(secCounts)
      })
      .catch((err) => {
        console.error('Erro ao carregar instrumentos', err)
        toast({
          title: 'Erro ao carregar instrumentos',
          description: String(err?.message ?? err),
          variant: 'destructive',
        })
      })
      .finally(() => setLoading(false))
  }, [toast])

  const handleDelete = async () => {
    if (!deleteTarget) return
    try {
      await deleteStructuredInstrument(deleteTarget.id)
      setInstruments((prev) => prev.filter((i) => i.id !== deleteTarget.id))
      toast({ title: 'Instrumento excluído' })
    } catch (err: any) {
      toast({
        title: 'Não foi possível excluir',
        description: String(err?.message ?? err),
        variant: 'destructive',
      })
    } finally {
      setDeleteTarget(null)
    }
  }

  return (
    <div className="space-y-6 max-w-6xl mx-auto animate-in fade-in duration-300">
      {/* Cabeçalho com trilha */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-stone-200 pb-5">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary mb-1">
            <ClipboardList className="w-4 h-4" />
            <span>Pesquisas Estruturadas</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-serif font-bold text-stone-900 tracking-tight">
            Pesquisas
          </h1>
          <Breadcrumb className="mt-2">
            <BreadcrumbList>
              {SURVEY_TRACK.map((t, i) => (
                <div key={t.label} className="flex items-center gap-1.5">
                  {i > 0 && <BreadcrumbSeparator />}
                  <BreadcrumbItem>
                    {t.href ? (
                      <BreadcrumbLink asChild>
                        <Link
                          to={t.href}
                          className={
                            t.active
                              ? 'text-stone-900 font-medium'
                              : 'text-stone-400 cursor-default'
                          }
                        >
                          {t.label}
                        </Link>
                      </BreadcrumbLink>
                    ) : (
                      <BreadcrumbPage className="text-stone-400 flex items-center gap-1">
                        {t.label}
                        <Badge
                          variant="outline"
                          className="ml-1 text-[10px] py-0 px-1.5 border-stone-200 text-stone-400"
                        >
                          em breve
                        </Badge>
                      </BreadcrumbPage>
                    )}
                  </BreadcrumbItem>
                </div>
              ))}
            </BreadcrumbList>
          </Breadcrumb>
        </div>
        <div className="flex items-center gap-2">
          <Button asChild variant="outline" className="gap-1.5 border-stone-300 text-stone-700">
            <Link to="/pesquisas/aplicacoes">
              <Send className="w-4 h-4" />
              Aplicações por Obra
            </Link>
          </Button>
          <Button asChild className="bg-primary hover:bg-primary/90 text-white gap-1.5">
            <Link to="/pesquisas/nova">
              <Plus className="w-4 h-4" />
              Nova pesquisa
            </Link>
          </Button>
        </div>
      </div>

      {/* Biblioteca de instrumentos */}
      <div>
        <h2 className="font-serif text-lg font-semibold text-stone-800 mb-3">
          Biblioteca de instrumentos
        </h2>
        {loading ? (
          <div className="grid gap-4 md:grid-cols-2">
            <Skeleton className="h-40 w-full" />
            <Skeleton className="h-40 w-full" />
          </div>
        ) : instruments.length === 0 ? (
          <Card className="border-dashed border-stone-300 bg-stone-50/50">
            <CardContent className="flex flex-col items-center justify-center py-12 text-center">
              <ClipboardList className="w-10 h-10 text-stone-400 mb-3" />
              <h3 className="font-serif text-lg font-semibold text-stone-800">
                Nenhum instrumento cadastrado
              </h3>
              <p className="text-sm text-stone-500 max-w-md mt-1">
                Crie seu primeiro instrumento estruturado com seções, perguntas e alternativas.
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {instruments.map((inst) => (
              <Card
                key={inst.id}
                className="border-stone-200/90 shadow-2xs hover:shadow-md transition-shadow flex flex-col justify-between bg-white"
              >
                <CardHeader className="pb-2">
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <Badge
                      variant="outline"
                      className={
                        inst.status === 'publicado'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-stone-100 text-stone-600 border-stone-200'
                      }
                    >
                      {inst.status === 'publicado'
                        ? `Publicado · v${inst.current_version}`
                        : 'Rascunho'}
                    </Badge>
                  </div>
                  <CardTitle className="font-serif text-lg text-stone-900 leading-snug">
                    {inst.title}
                  </CardTitle>
                  <p className="text-xs sm:text-sm text-stone-600 line-clamp-2 mt-1">
                    {inst.description || 'Sem descrição.'}
                  </p>
                </CardHeader>
                <CardContent className="pt-0">
                  <div className="flex items-center gap-4 text-xs text-stone-500 py-2 my-1 border-y border-stone-100">
                    <span className="flex items-center gap-1">
                      <Layers className="w-3.5 h-3.5 text-stone-400" />
                      {sectionCounts[inst.id] ?? 0} seções
                    </span>
                    <span className="flex items-center gap-1">
                      <FileText className="w-3.5 h-3.5 text-stone-400" />
                      {questionCounts[inst.id] ?? 0} perguntas
                    </span>
                    <span className="flex items-center gap-1 text-stone-400">
                      <Users className="w-3.5 h-3.5" />
                      Aplicações (Bloco 2)
                    </span>
                  </div>
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-xs text-stone-400">
                      Atualizado em {new Date(inst.updated).toLocaleDateString('pt-BR')}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <Button asChild size="sm" variant="ghost" className="h-8 gap-1">
                        <Link to={`/pesquisas/${inst.id}/previa`}>
                          <Eye className="w-3.5 h-3.5" />
                          Prévia
                        </Link>
                      </Button>
                      <Button asChild size="sm" variant="ghost" className="h-8 gap-1">
                        <Link to={`/pesquisas/${inst.id}/editar`}>
                          <Pencil className="w-3.5 h-3.5" />
                          Editar
                        </Link>
                      </Button>
                      {inst.current_version === 0 && (
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-8 gap-1 text-red-600 hover:text-red-700 hover:bg-red-50"
                          onClick={() => setDeleteTarget(inst)}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      <Card className="border-stone-200/90 bg-stone-50/60">
        <CardContent className="flex items-start gap-3 py-4">
          <ShieldCheck className="w-4 h-4 text-amber-600 mt-0.5 shrink-0" />
          <p className="text-xs text-stone-600">
            <strong className="text-stone-800">Versionamento:</strong> após publicada e respondida,
            a versão de um instrumento não pode ser alterada retroativamente. Para evoluir um
            instrumento publicado, uma nova versão será criada (Bloco 2 — aplicações por Obra).
          </p>
        </CardContent>
      </Card>

      <Dialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Excluir instrumento?</DialogTitle>
            <DialogDescription>
              "{deleteTarget?.title}" ainda não foi publicado e pode ser excluído. Esta ação não
              pode ser desfeita.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>
              Cancelar
            </Button>
            <Button variant="destructive" onClick={handleDelete}>
              Excluir
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
