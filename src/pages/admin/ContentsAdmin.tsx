import { useEffect, useState, useMemo, useRef } from 'react'
import { Link } from 'react-router-dom'
import {
  ContentCategory,
  ContentRecord,
  createContent,
  deleteContent,
  getContentCoverUrl,
  getContents,
  updateContent,
} from '@/services/contents'
import { getPrograms } from '@/services/programs'
import pb from '@/lib/pocketbase/client'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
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
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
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
import {
  Plus,
  BookOpen,
  Headphones,
  Mic,
  Video,
  Film,
  Edit2,
  Trash2,
  ExternalLink,
  Sparkles,
  Loader2,
  Upload,
  CheckCircle2,
  XCircle,
  MousePointerClick,
  Layers,
  Library,
  Search,
  Check,
} from 'lucide-react'
import { useToast } from '@/hooks/use-toast'
import { ProgramName } from '@/components/ProgramName'

// 1. Formatos solicitados exatamente pelo usuário
export type CanonicalFormat = 'podcast' | 'livrete' | 'audiobook' | 'filme' | 'video'

export const FORMAT_CONFIG: Record<
  CanonicalFormat,
  { label: string; icon: any; categoryKey: ContentCategory }
> = {
  podcast: { label: 'Podcast', icon: Mic, categoryKey: 'podcast' },
  livrete: { label: 'Livrete', icon: BookOpen, categoryKey: 'livrete' },
  audiobook: { label: 'Áudiobook', icon: Headphones, categoryKey: 'audiobook' },
  filme: { label: 'Filme', icon: Film, categoryKey: 'filme' },
  video: { label: 'Vídeo', icon: Video, categoryKey: 'video' },
}

export const FORMAT_OPTIONS: CanonicalFormat[] = [
  'podcast',
  'livrete',
  'audiobook',
  'filme',
  'video',
]

// 2. Campos solicitados exatamente pelo usuário
export type CanonicalField = 'Filosofia' | 'Estratégia' | 'Metodologia' | 'Emblemáticos'

export const FIELD_OPTIONS: CanonicalField[] = [
  'Filosofia',
  'Estratégia',
  'Metodologia',
  'Emblemáticos',
]

// 3. Títulos esperados por campo conforme especificação estrita do usuário
export const CANONICAL_CATALOG_SPEC: Record<CanonicalField, string[]> = {
  Filosofia: [
    'Propósito',
    'Nobreza',
    'Habitat',
    'Gestão Humanizada',
    'Equipe de alto desempenho',
    'Clarear',
    'A Economia ao Natural',
    'A arte de fazer perguntas',
  ],
  Estratégia: [
    'Balanço de riquezas',
    'Trama do negócio',
    'Trama Intenções',
    'Trama Foco',
    'Trama Diferenciais',
    'Trama Competências',
    'Lucro',
  ],
  Metodologia: [
    'Conversa de valor',
    'Metaprojeto',
    'Operação curiosidade',
    'Metaprocesso',
    'Planta de serviço',
    'Roda do aprendizado',
    "Princípio da linha d'água",
    'Ilha de competências',
  ],
  Emblemáticos: ['Olhar Consciente', 'Olhar Apreciativo', 'Olhar Empático'],
}

const STAGES = [
  { value: 'todos', label: 'Todas as Etapas' },
  { value: 'sem_aplicacao', label: 'Sem aplicação' },
  { value: 'consciencia', label: 'Consciência' },
  { value: 'escolha', label: 'Escolha' },
  { value: 'experimentacao', label: 'Experimentação' },
  { value: 'realizacao', label: 'Realização' },
  { value: 'impacto', label: 'Impacto' },
  { value: 'evidencia', label: 'Evidência' },
  { value: 'expansao', label: 'Expansão' },
]

export default function ContentsAdmin() {
  const { toast } = useToast()
  const [contents, setContents] = useState<ContentRecord[]>([])
  const [programs, setPrograms] = useState<any[]>([])
  const [clickStats, setClickStats] = useState<Record<string, number>>({})
  const [loading, setLoading] = useState(true)

  // Cascata de 3 níveis
  const [droplist1Format, setDroplist1Format] = useState<CanonicalFormat>('livrete')
  const [droplist2Field, setDroplist2Field] = useState<CanonicalField>('Metodologia')
  const [droplist3ContentId, setDroplist3ContentId] = useState<string>('todos')

  // Busca rápida opcional no acervo geral
  const [searchQuery, setSearchQuery] = useState('')

  // Dialog State
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [editingContent, setEditingContent] = useState<ContentRecord | null>(null)
  const [saving, setSaving] = useState(false)
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)

  // Form Fields
  const [title, setTitle] = useState('')
  const [category, setCategory] = useState<ContentCategory>('livrete')
  const [theme, setTheme] = useState<string>('Metodologia')
  const [description, setDescription] = useState('')
  const [coverUrl, setCoverUrl] = useState('')
  const [linkUrl, setLinkUrl] = useState('')
  const [duration, setDuration] = useState('')
  const [whyWatch, setWhyWatch] = useState('')
  const [programId, setProgramId] = useState('')
  const [stage, setStage] = useState('todos')
  const [isFeatured, setIsFeatured] = useState(false)
  const [isAvailable, setIsAvailable] = useState(true)
  const [recommendationReason, setRecommendationReason] = useState('')
  const [coverFile, setCoverFile] = useState<File | null>(null)
  const [coverPreview, setCoverPreview] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const loadData = async () => {
    setLoading(true)
    try {
      const [contentsData, progsData] = await Promise.all([getContents('', 'title'), getPrograms()])

      // Carregar cliques registrados em content_access
      let accesses: any[] = []
      try {
        accesses = await pb.collection('content_access').getFullList({ fields: 'id,content_id' })
      } catch (e) {
        console.warn('Erro ao carregar métricas de acesso:', e)
      }

      const stats: Record<string, number> = {}
      accesses.forEach((acc) => {
        if (acc.content_id) {
          stats[acc.content_id] = (stats[acc.content_id] || 0) + 1
        }
      })

      setContents(contentsData)
      setPrograms(progsData)
      setClickStats(stats)
    } catch (err) {
      console.error(err)
      toast({ description: 'Erro ao carregar biblioteca de conteúdos.', variant: 'destructive' })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [])

  // Quando mudar o formato ou campo, resetar o droplist 3 para 'todos'
  const handleFormatChange = (fmt: CanonicalFormat) => {
    setDroplist1Format(fmt)
    setDroplist3ContentId('todos')
  }

  const handleFieldChange = (fld: CanonicalField) => {
    setDroplist2Field(fld)
    setDroplist3ContentId('todos')
  }

  // Conteúdos candidatos para o droplist 3: filtrados pelo formato e campo selecionados
  const matchingContentsForCascade = useMemo(() => {
    const targetFmt = droplist1Format
    const targetFld = droplist2Field

    return contents.filter((c) => {
      const matchCategory = c.category === targetFmt
      const cTheme = (c.theme || '').trim()
      // Normalização amigável de Metodologia/Método e Emblemáticos/Emblemático
      const matchField =
        cTheme.toLowerCase() === targetFld.toLowerCase() ||
        (targetFld === 'Metodologia' && cTheme.toLowerCase() === 'método') ||
        (targetFld === 'Emblemáticos' && cTheme.toLowerCase() === 'emblemático')

      return matchCategory && matchField
    })
  }, [contents, droplist1Format, droplist2Field])

  // Lista final exibida no painel
  const displayedContents = useMemo(() => {
    let list = matchingContentsForCascade

    // Se droplist 3 tiver selecionado um conteúdo específico
    if (droplist3ContentId && droplist3ContentId !== 'todos') {
      list = list.filter((c) => c.id === droplist3ContentId)
    }

    // Se houver busca por texto
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim()
      list = list.filter(
        (c) =>
          c.title.toLowerCase().includes(q) ||
          (c.description && c.description.toLowerCase().includes(q)) ||
          (c.duration && c.duration.toLowerCase().includes(q)),
      )
    }

    return list
  }, [matchingContentsForCascade, droplist3ContentId, searchQuery])

  // Contagem de títulos canônicos já cadastrados para a combinação atual
  const canonicalChecklist = useMemo(() => {
    const expectedTitles = CANONICAL_CATALOG_SPEC[droplist2Field] || []
    return expectedTitles.map((canonicalTitle) => {
      const found = matchingContentsForCascade.find((c) => {
        const t1 = c.title.trim().toLowerCase()
        const t2 = canonicalTitle.trim().toLowerCase()
        return t1 === t2 || t1.includes(t2) || t2.includes(t1)
      })
      return {
        title: canonicalTitle,
        item: found || null,
        isAvailable: found ? (found.is_available ?? true) : false,
        clicks: found ? clickStats[found.id] || 0 : 0,
      }
    })
  }, [droplist2Field, matchingContentsForCascade, clickStats])

  // Alternar disponibilidade rápida (checagem)
  const handleToggleAvailability = async (content: ContentRecord, currentVal: boolean) => {
    const newVal = !currentVal
    try {
      // Atualização otimista
      setContents((prev) =>
        prev.map((c) => (c.id === content.id ? { ...c, is_available: newVal } : c)),
      )
      await updateContent(content.id, { is_available: newVal })
      toast({
        description: newVal
          ? `"${content.title}" marcado como DISPONÍVEL na biblioteca.`
          : `"${content.title}" marcado como INDISPONÍVEL.`,
      })
    } catch (err) {
      console.error(err)
      toast({ description: 'Erro ao atualizar disponibilidade.', variant: 'destructive' })
      loadData()
    }
  }

  // Abertura do modal de criação
  const handleOpenCreate = () => {
    setEditingContent(null)
    setTitle('')
    setCategory(droplist1Format)
    setTheme(droplist2Field)
    setDescription('')
    setCoverUrl('')
    setLinkUrl('')
    setDuration('')
    setWhyWatch('')
    setProgramId('')
    setStage('todos')
    setIsFeatured(false)
    setIsAvailable(true)
    setRecommendationReason('')
    setCoverFile(null)
    setCoverPreview(null)
    setIsDialogOpen(true)
  }

  // Abertura do modal de edição
  const handleOpenEdit = (content: ContentRecord) => {
    setEditingContent(content)
    setTitle(content.title || '')
    setCategory(content.category || 'livrete')
    setTheme(content.theme || droplist2Field)
    setDescription(content.description || '')
    setCoverUrl(content.cover_url || '')
    setLinkUrl(content.link_url || '')
    setDuration(content.duration || '')
    setWhyWatch(content.why_watch || '')
    setProgramId(content.program_id || '')
    setStage(content.stage || 'todos')
    setIsFeatured(!!content.is_featured)
    setIsAvailable(content.is_available ?? true)
    setRecommendationReason(content.recommendation_reason || '')
    setCoverFile(null)
    setCoverPreview(getContentCoverUrl(content))
    setIsDialogOpen(true)
  }

  const handleCoverChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (coverPreview && coverPreview.startsWith('blob:')) {
      URL.revokeObjectURL(coverPreview)
    }
    setCoverFile(file)
    setCoverPreview(URL.createObjectURL(file))
  }

  const handleSave = async () => {
    if (!title.trim()) {
      return toast({ description: 'Título é obrigatório.', variant: 'destructive' })
    }

    setSaving(true)
    try {
      const fd = new FormData()
      fd.append('title', title.trim())
      fd.append('category', category)
      fd.append('theme', theme)
      fd.append('description', description)
      fd.append('cover_url', coverUrl)
      fd.append('link_url', linkUrl)
      fd.append('duration', duration)
      fd.append('why_watch', whyWatch)
      fd.append('program_id', programId)
      fd.append('stage', stage)
      fd.append('is_featured', String(isFeatured))
      fd.append('is_available', String(isAvailable))
      fd.append('recommendation_reason', recommendationReason)

      if (coverFile) {
        fd.append('cover_image', coverFile)
      }

      if (editingContent) {
        await updateContent(editingContent.id, fd)
        toast({ description: 'Conteúdo atualizado com sucesso na biblioteca.' })
      } else {
        await createContent(fd)
        toast({ description: 'Novo conteúdo cadastrado na biblioteca.' })
      }

      setIsDialogOpen(false)
      loadData()
    } catch (err) {
      console.error(err)
      toast({ description: 'Erro ao salvar conteúdo.', variant: 'destructive' })
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!deleteId) return
    setDeleting(true)
    try {
      await deleteContent(deleteId)
      toast({ description: 'Conteúdo excluído com sucesso.' })
      setDeleteId(null)
      loadData()
    } catch (err) {
      console.error(err)
      toast({ description: 'Erro ao excluir conteúdo.', variant: 'destructive' })
    } finally {
      setDeleting(false)
    }
  }

  const CurrentIcon = FORMAT_CONFIG[droplist1Format].icon

  // Métricas do formato/campo selecionado
  const totalInSelection = matchingContentsForCascade.length
  const availableCount = matchingContentsForCascade.filter((c) => c.is_available ?? true).length
  const totalClicksInSelection = matchingContentsForCascade.reduce(
    (acc, c) => acc + (clickStats[c.id] || 0),
    0,
  )

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-20">
      {/* Cabeçalho da Gestão de Conteúdos */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl sm:text-3xl font-serif font-bold text-gray-900">
              Para aprofundar
            </h1>
            <Badge
              variant="outline"
              className="text-xs bg-primary/10 text-primary border-primary/20"
            >
              Gestão da Biblioteca
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground mt-1 max-w-2xl">
            Alimentação da biblioteca de conteúdos e checagens pelos educadores e administradores.
            Navegue pelos 3 níveis de seleção para gerenciar o acervo oficial da Metanoia.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Button variant="outline" asChild size="sm">
            <Link to="/jornada/aprofundar" target="_blank" className="flex items-center gap-1.5">
              <ExternalLink className="w-3.5 h-3.5" /> Ver visão do cliente
            </Link>
          </Button>
          <Button onClick={handleOpenCreate} className="bg-primary hover:bg-primary/90" size="sm">
            <Plus className="w-4 h-4 mr-1.5" /> Novo Conteúdo
          </Button>
        </div>
      </div>

      {/* SELETOR EM CASCATA DE 3 NÍVEIS (DROPLISTS) */}
      <Card className="border-stone-200 bg-white shadow-xs">
        <CardHeader className="pb-3 border-b bg-stone-50/70">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-md bg-primary text-white">
              <Library className="w-4 h-4" />
            </div>
            <div>
              <CardTitle className="text-base font-semibold text-stone-900">
                Seletor da Biblioteca em Cascata
              </CardTitle>
              <CardDescription className="text-xs">
                Selecione o formato, o campo e o conteúdo desejado para checar ou editar.
              </CardDescription>
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-5 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Droplist 1: Formato */}
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-stone-800 flex items-center gap-1.5">
                <span className="flex items-center justify-center w-4 h-4 rounded-full bg-primary text-white text-[10px] font-bold">
                  1
                </span>
                Droplist 1: Formato
              </Label>
              <Select
                value={droplist1Format}
                onValueChange={(val: CanonicalFormat) => handleFormatChange(val)}
              >
                <SelectTrigger className="w-full bg-white text-xs sm:text-sm h-10 border-stone-300">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {FORMAT_OPTIONS.map((fmt) => {
                    const cfg = FORMAT_CONFIG[fmt]
                    const Icon = cfg.icon
                    const count = contents.filter((c) => c.category === fmt).length
                    return (
                      <SelectItem key={fmt} value={fmt} className="text-xs sm:text-sm">
                        <div className="flex items-center gap-2">
                          <Icon className="w-4 h-4 text-primary" />
                          <span className="font-medium">{cfg.label}</span>
                          <span className="text-[11px] text-muted-foreground">({count})</span>
                        </div>
                      </SelectItem>
                    )
                  })}
                </SelectContent>
              </Select>
              <p className="text-[11px] text-muted-foreground">
                podcast, livrete, áudiobook, filme, vídeo
              </p>
            </div>

            {/* Droplist 2: Campo */}
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-stone-800 flex items-center gap-1.5">
                <span className="flex items-center justify-center w-4 h-4 rounded-full bg-primary text-white text-[10px] font-bold">
                  2
                </span>
                Droplist 2: Campo
              </Label>
              <Select
                value={droplist2Field}
                onValueChange={(val: CanonicalField) => handleFieldChange(val)}
              >
                <SelectTrigger className="w-full bg-white text-xs sm:text-sm h-10 border-stone-300">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {FIELD_OPTIONS.map((fld) => {
                    const count = contents.filter((c) => {
                      const cTheme = (c.theme || '').trim().toLowerCase()
                      return (
                        cTheme === fld.toLowerCase() ||
                        (fld === 'Metodologia' && cTheme === 'método') ||
                        (fld === 'Emblemáticos' && cTheme === 'emblemático')
                      )
                    }).length
                    return (
                      <SelectItem key={fld} value={fld} className="text-xs sm:text-sm">
                        <div className="flex items-center gap-2">
                          <Layers className="w-4 h-4 text-stone-600" />
                          <span className="font-medium">{fld}</span>
                          <span className="text-[11px] text-muted-foreground">({count})</span>
                        </div>
                      </SelectItem>
                    )
                  })}
                </SelectContent>
              </Select>
              <p className="text-[11px] text-muted-foreground">
                Filosofia, Estratégia, Metodologia, Emblemáticos
              </p>
            </div>

            {/* Droplist 3: Conteúdo */}
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-stone-800 flex items-center gap-1.5">
                <span className="flex items-center justify-center w-4 h-4 rounded-full bg-primary text-white text-[10px] font-bold">
                  3
                </span>
                Droplist 3: Conteúdo
              </Label>
              <Select
                value={droplist3ContentId}
                onValueChange={(val) => setDroplist3ContentId(val)}
              >
                <SelectTrigger className="w-full bg-white text-xs sm:text-sm h-10 border-stone-300">
                  <SelectValue placeholder="Todos os conteúdos desta combinação" />
                </SelectTrigger>
                <SelectContent className="max-h-72">
                  <SelectItem value="todos" className="text-xs sm:text-sm font-semibold">
                    ✨ Todos os conteúdos ({matchingContentsForCascade.length})
                  </SelectItem>
                  {matchingContentsForCascade.map((c) => (
                    <SelectItem key={c.id} value={c.id} className="text-xs sm:text-sm">
                      <div className="flex items-center justify-between gap-3 w-full">
                        <span className="truncate">{c.title}</span>
                        {!(c.is_available ?? true) && (
                          <span className="text-[10px] text-amber-700 bg-amber-50 px-1 py-0.2 rounded border border-amber-200">
                            indisponível
                          </span>
                        )}
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-[11px] text-muted-foreground">
                Títulos filtrados pela combinação de Formato + Campo
              </p>
            </div>
          </div>

          {/* Barra de checagem e métricas do recorte atual */}
          <div className="pt-3 border-t border-stone-100 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-stone-50/50 p-3 rounded-lg text-xs">
            <div className="flex items-center gap-3 flex-wrap">
              <span className="font-semibold text-stone-800 flex items-center gap-1.5">
                <CurrentIcon className="w-4 h-4 text-primary" />
                {FORMAT_CONFIG[droplist1Format].label} &gt; {droplist2Field}:
              </span>
              <span className="text-stone-600">
                <strong>{totalInSelection}</strong> cadastrados
              </span>
              <span className="text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3" />
                <strong>{availableCount}</strong> disponíveis
              </span>
              {totalInSelection - availableCount > 0 && (
                <span className="text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200 flex items-center gap-1">
                  <XCircle className="w-3 h-3" />
                  <strong>{totalInSelection - availableCount}</strong> indisponíveis
                </span>
              )}
              <span className="text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200 flex items-center gap-1">
                <MousePointerClick className="w-3 h-3" />
                <strong>{totalClicksInSelection}</strong> cliques registrados
              </span>
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                placeholder="Filtrar nesta lista..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-8 h-8 text-xs bg-white"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* CHECAGEM DO CATÁLOGO CANÔNICO DA METANOIA */}
      <Card className="border-stone-200 bg-white">
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-sm font-semibold text-stone-800 flex items-center gap-1.5">
                <Check className="w-4 h-4 text-emerald-600" />
                Checagem do Acervo Canônico: {FORMAT_CONFIG[droplist1Format].label} &gt;{' '}
                {droplist2Field}
              </CardTitle>
              <CardDescription className="text-xs">
                Verifique se todos os títulos oficiais solicitados estão cadastrados e disponíveis
                na biblioteca.
              </CardDescription>
            </div>
            <Badge variant="secondary" className="text-xs">
              {canonicalChecklist.filter((c) => !!c.item).length} de {canonicalChecklist.length}{' '}
              catalogados
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="pt-2">
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2">
            {canonicalChecklist.map((chk) => (
              <div
                key={chk.title}
                className={`p-2.5 rounded-lg border text-xs flex items-center justify-between transition-colors ${
                  chk.item
                    ? chk.isAvailable
                      ? 'bg-emerald-50/50 border-emerald-200 text-emerald-950'
                      : 'bg-amber-50/50 border-amber-200 text-amber-950'
                    : 'bg-stone-50 border-stone-200 text-stone-500 border-dashed'
                }`}
              >
                <div className="flex-1 min-w-0 pr-2">
                  <p className="font-semibold truncate">{chk.title}</p>
                  <div className="flex items-center gap-1 text-[10px] text-muted-foreground mt-0.5">
                    {chk.item ? (
                      <>
                        <span>{chk.isAvailable ? 'Disponível' : 'Indisponível'}</span>
                        <span>•</span>
                        <span>{chk.clicks} cliques</span>
                      </>
                    ) : (
                      <span className="text-amber-700">Não cadastrado</span>
                    )}
                  </div>
                </div>

                {chk.item ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 w-7 p-0 shrink-0"
                    onClick={() => handleOpenEdit(chk.item!)}
                    title="Editar conteúdo"
                  >
                    <Edit2 className="w-3.5 h-3.5 text-stone-600" />
                  </Button>
                ) : (
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-6 px-1.5 text-[10px] shrink-0"
                    onClick={() => {
                      handleOpenCreate()
                      setTitle(chk.title)
                    }}
                  >
                    + Criar
                  </Button>
                )}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* LISTA / FICHAS DOS CONTEÚDOS CORRESPONDENTES */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base sm:text-lg font-serif font-bold text-gray-900">
            Ficha de Conteúdos ({displayedContents.length})
          </h2>
          <span className="text-xs text-muted-foreground">
            Alterne o status para checar a disponibilidade ou clique para editar a ficha completa.
          </span>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-20 text-muted-foreground text-sm">
            <Loader2 className="w-5 h-5 animate-spin mr-2 text-primary" />
            Carregando conteúdos da biblioteca...
          </div>
        ) : displayedContents.length === 0 ? (
          <div className="text-center py-16 bg-white border rounded-xl border-dashed">
            <BookOpen className="w-10 h-10 mx-auto text-stone-300 mb-2" />
            <h3 className="font-semibold text-stone-700">Nenhum conteúdo encontrado</h3>
            <p className="text-xs sm:text-sm text-stone-500 mt-1 max-w-md mx-auto">
              Não há conteúdos com esta combinação de filtros. Alimente a biblioteca adicionando um
              novo item.
            </p>
            <Button onClick={handleOpenCreate} className="mt-4" size="sm">
              <Plus className="w-4 h-4 mr-1.5" /> Adicionar para{' '}
              {FORMAT_CONFIG[droplist1Format].label} &gt; {droplist2Field}
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {displayedContents.map((item) => {
              const cover = getContentCoverUrl(item)
              const clicks = clickStats[item.id] || 0
              const isItemAvailable = item.is_available ?? true

              return (
                <Card
                  key={item.id}
                  className={`overflow-hidden flex flex-col justify-between border transition-all ${
                    isItemAvailable
                      ? 'border-stone-200 bg-white hover:shadow-md'
                      : 'border-amber-200 bg-amber-50/30 opacity-90'
                  }`}
                >
                  <div>
                    {/* Imagem de Capa e Badges */}
                    <div className="relative h-40 w-full bg-stone-100 overflow-hidden">
                      <img
                        src={cover}
                        alt={item.title}
                        className="w-full h-full object-cover"
                        loading="lazy"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />

                      <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5 flex-wrap">
                        <Badge className="bg-white/95 text-stone-800 shadow-xs font-medium flex items-center gap-1 backdrop-blur-xs text-[11px]">
                          <CurrentIcon className="w-3 h-3 text-primary" />
                          {FORMAT_CONFIG[droplist1Format].label}
                        </Badge>
                        <Badge
                          variant="secondary"
                          className="bg-stone-900/80 text-white text-[10px]"
                        >
                          {item.theme || droplist2Field}
                        </Badge>
                        {item.is_featured && (
                          <Badge className="bg-metanoia-orange-500 text-white font-medium flex items-center gap-0.5 text-[10px]">
                            <Sparkles className="w-2.5 h-2.5" /> Destaque
                          </Badge>
                        )}
                      </div>

                      <div className="absolute bottom-2.5 left-2.5 right-2.5 flex items-center justify-between text-white text-[11px]">
                        {item.duration ? (
                          <span className="bg-black/60 px-2 py-0.5 rounded backdrop-blur-xs">
                            {item.duration}
                          </span>
                        ) : (
                          <span />
                        )}
                        <span className="bg-black/60 px-2 py-0.5 rounded backdrop-blur-xs flex items-center gap-1">
                          <MousePointerClick className="w-3 h-3 text-blue-300" />
                          {clicks} {clicks === 1 ? 'clique' : 'cliques'}
                        </span>
                      </div>
                    </div>

                    {/* Conteúdo Textual */}
                    <div className="p-4 space-y-2">
                      {item.expand?.program_id && (
                        <div>
                          <ProgramName
                            name={item.expand.program_id.name}
                            className="text-xs font-semibold"
                          />
                        </div>
                      )}

                      <h3 className="font-serif font-bold text-base text-stone-900 leading-snug line-clamp-2">
                        {item.title}
                      </h3>

                      {item.description && (
                        <p className="text-xs text-stone-600 line-clamp-2 leading-relaxed">
                          {item.description}
                        </p>
                      )}

                      {item.category === 'filme' && item.why_watch && (
                        <div className="p-2 bg-metanoia-orange-50/80 rounded border border-metanoia-orange-200/60 text-[11px] text-metanoia-orange-950">
                          <span className="font-semibold block">Por que assistir:</span>
                          <p className="line-clamp-2 italic">{item.why_watch}</p>
                        </div>
                      )}

                      {item.recommendation_reason && (
                        <div className="p-2 bg-stone-50 rounded text-[11px] text-stone-600 border border-stone-200/80">
                          <span className="font-medium text-stone-800">Recomendação: </span>
                          <span className="line-clamp-2">{item.recommendation_reason}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Rodapé da Ficha: Checagem de Disponibilidade + Edição */}
                  <div className="p-3.5 bg-stone-50/60 border-t border-stone-100 flex items-center justify-between gap-2">
                    {/* Toggle de Checagem: Disponível / Indisponível */}
                    <div className="flex items-center gap-2">
                      <Switch
                        id={`avail-${item.id}`}
                        checked={isItemAvailable}
                        onCheckedChange={() => handleToggleAvailability(item, isItemAvailable)}
                      />
                      <Label
                        htmlFor={`avail-${item.id}`}
                        className={`text-xs cursor-pointer font-medium ${
                          isItemAvailable ? 'text-emerald-700' : 'text-amber-800'
                        }`}
                      >
                        {isItemAvailable ? 'Disponível' : 'Indisponível'}
                      </Label>
                    </div>

                    {/* Ações da Ficha */}
                    <div className="flex items-center gap-1">
                      {item.link_url && (
                        <a
                          href={item.link_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="p-1.5 text-stone-500 hover:text-primary hover:bg-white rounded transition-colors"
                          title="Abrir link externo"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleOpenEdit(item)}
                        className="h-7 w-7 p-0"
                        title="Editar conteúdo"
                      >
                        <Edit2 className="w-3.5 h-3.5 text-stone-700" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setDeleteId(item.id)}
                        className="h-7 w-7 p-0 text-red-600 hover:text-red-700 hover:bg-red-50"
                        title="Excluir conteúdo"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </div>
                </Card>
              )
            })}
          </div>
        )}
      </div>

      {/* Modal de Criação / Edição do Conteúdo */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-serif text-xl">
              {editingContent ? 'Editar Conteúdo da Biblioteca' : 'Cadastrar Novo Conteúdo'}
            </DialogTitle>
            <DialogDescription>
              Alimente o catálogo "Para aprofundar" disponível para recomendação pelos educadores.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            {/* Formato, Campo e Título */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Droplist 1: Formato *</Label>
                <Select value={category} onValueChange={(val: ContentCategory) => setCategory(val)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {FORMAT_OPTIONS.map((f) => (
                      <SelectItem key={f} value={f}>
                        {FORMAT_CONFIG[f].label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label>Droplist 2: Campo *</Label>
                <Select value={theme} onValueChange={(val) => setTheme(val)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {FIELD_OPTIONS.map((fld) => (
                      <SelectItem key={fld} value={fld}>
                        {fld}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Título do Conteúdo *</Label>
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ex: Conversa de valor, Propósito, Trama do negócio..."
              />
            </div>

            {/* Duração e Link */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Duração / Tempo Estimado</Label>
                <Input
                  value={duration}
                  onChange={(e) => setDuration(e.target.value)}
                  placeholder="Ex: 15 min de leitura, 35 min, 1h 20min"
                />
              </div>

              <div className="space-y-1.5">
                <Label>Link de Acesso (URL externa, áudio, vídeo, artigo)</Label>
                <Input
                  type="url"
                  value={linkUrl}
                  onChange={(e) => setLinkUrl(e.target.value)}
                  placeholder="https://..."
                />
              </div>
            </div>

            {/* Descrição */}
            <div className="space-y-1.5">
              <Label>Descrição Curta / Síntese do Conteúdo</Label>
              <Textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Breve resumo dos conceitos e provocações centrais..."
              />
            </div>

            {/* Se for filme: Por que assistir */}
            {category === 'filme' && (
              <div className="space-y-1.5 p-3.5 bg-metanoia-orange-50/60 rounded-lg border border-metanoia-orange-200">
                <Label className="text-metanoia-orange-950 font-semibold text-xs">
                  Por que assistir? (Conexão com a liderança)
                </Label>
                <Textarea
                  rows={2}
                  value={whyWatch}
                  onChange={(e) => setWhyWatch(e.target.value)}
                  placeholder="Explique a correlação do filme com os desafios práticos do participante..."
                />
              </div>
            )}

            {/* Imagem de Capa */}
            <div className="space-y-2">
              <Label>Capa / Thumbnail</Label>
              <div className="flex items-center gap-4">
                {coverPreview ? (
                  <img
                    src={coverPreview}
                    alt="Preview"
                    className="w-16 h-20 object-cover rounded border border-stone-200"
                  />
                ) : (
                  <div className="w-16 h-20 rounded bg-stone-100 flex items-center justify-center border border-stone-200 text-stone-400 text-xs">
                    Sem capa
                  </div>
                )}
                <div className="space-y-2 flex-1">
                  <input
                    type="file"
                    ref={fileInputRef}
                    accept="image/*"
                    onChange={handleCoverChange}
                    className="hidden"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Upload className="w-4 h-4 mr-1.5" /> Enviar arquivo de imagem
                  </Button>
                  <Input
                    placeholder="Ou cole a URL da imagem..."
                    value={coverUrl}
                    onChange={(e) => {
                      setCoverUrl(e.target.value)
                      setCoverPreview(e.target.value)
                    }}
                    className="text-xs"
                  />
                </div>
              </div>
            </div>

            {/* Vínculo de Programa e Etapa */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t">
              <div className="space-y-1.5">
                <Label>Programa Vinculado (Opcional)</Label>
                <Select value={programId} onValueChange={setProgramId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Geral / Todos os programas" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">Geral / Todos os programas</SelectItem>
                    {programs.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        <ProgramName name={p.name} />
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label>Etapa da Jornada (Opcional)</Label>
                <Select value={stage} onValueChange={setStage}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {STAGES.map((s) => (
                      <SelectItem key={s.value} value={s.value}>
                        {s.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Checagem de Disponibilidade e Destaque */}
            <div className="space-y-3 pt-2 border-t">
              <div className="flex items-center justify-between p-3 bg-stone-50 rounded-lg border border-stone-200">
                <div>
                  <Label
                    htmlFor="modal-available"
                    className="font-semibold text-stone-900 cursor-pointer"
                  >
                    Disponibilidade na biblioteca
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    Quando desmarcado, fica indisponível para recomendação aos clientes.
                  </p>
                </div>
                <Switch
                  id="modal-available"
                  checked={isAvailable}
                  onCheckedChange={setIsAvailable}
                />
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="modal-featured"
                  checked={isFeatured}
                  onChange={(e) => setIsFeatured(e.target.checked)}
                  className="rounded border-stone-300 text-primary focus:ring-primary h-4 w-4"
                />
                <Label htmlFor="modal-featured" className="cursor-pointer font-medium text-xs">
                  Marcar como Destaque em "Recomendado para você"
                </Label>
              </div>

              <div className="space-y-1.5">
                <Label>Explicação de Relevância / Frase de Recomendação</Label>
                <Input
                  value={recommendationReason}
                  onChange={(e) => setRecommendationReason(e.target.value)}
                  placeholder="Ex: Para aprofundar sua reflexão sobre escuta e presença na liderança..."
                />
              </div>
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setIsDialogOpen(false)} disabled={saving}>
              Cancelar
            </Button>
            <Button
              onClick={handleSave}
              disabled={saving}
              className="bg-primary hover:bg-primary/90"
            >
              {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              {editingContent ? 'Salvar Alterações' : 'Criar Conteúdo'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Confirmação de Exclusão */}
      <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir Conteúdo</AlertDialogTitle>
            <AlertDialogDescription>
              Tem certeza que deseja remover este conteúdo da biblioteca? Esta ação não pode ser
              desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              disabled={deleting}
              className="bg-red-600 hover:bg-red-700"
            >
              {deleting && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Confirmar Exclusão
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
