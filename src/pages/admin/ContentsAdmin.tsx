import { useEffect, useState, useRef } from 'react'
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
import { useAuth } from '@/hooks/use-auth'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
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
  Search,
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
} from 'lucide-react'
import { useToast } from '@/hooks/use-toast'
import { ProgramName } from '@/components/ProgramName'

const CATEGORY_ICONS: Record<ContentCategory, any> = {
  livrete: BookOpen,
  audiobook: Headphones,
  podcast: Mic,
  video: Video,
  filme: Film,
}

const CATEGORY_LABELS: Record<ContentCategory, string> = {
  livrete: 'Livrete',
  audiobook: 'Audiobook',
  podcast: 'Podcast',
  video: 'Vídeo',
  filme: 'Filme',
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
  const { user } = useAuth()
  const { toast } = useToast()
  const [contents, setContents] = useState<ContentRecord[]>([])
  const [programs, setPrograms] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [selectedCategory, setSelectedCategory] = useState<string>('todos')

  // Dialog State
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [editingContent, setEditingContent] = useState<ContentRecord | null>(null)
  const [saving, setSaving] = useState(false)
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)

  // Form Fields
  const [title, setTitle] = useState('')
  const [category, setCategory] = useState<ContentCategory>('livrete')
  const [description, setDescription] = useState('')
  const [coverUrl, setCoverUrl] = useState('')
  const [linkUrl, setLinkUrl] = useState('')
  const [duration, setDuration] = useState('')
  const [theme, setTheme] = useState('')
  const [whyWatch, setWhyWatch] = useState('')
  const [programId, setProgramId] = useState('')
  const [stage, setStage] = useState('todos')
  const [isFeatured, setIsFeatured] = useState(false)
  const [recommendationReason, setRecommendationReason] = useState('')
  const [coverFile, setCoverFile] = useState<File | null>(null)
  const [coverPreview, setCoverPreview] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const loadData = async () => {
    setLoading(true)
    try {
      const [contentsData, progsData] = await Promise.all([getContents(), getPrograms()])
      setContents(contentsData)
      setPrograms(progsData)
    } catch (err) {
      console.error(err)
      toast({ description: 'Erro ao carregar conteúdos.', variant: 'destructive' })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [])

  const handleOpenCreate = () => {
    setEditingContent(null)
    setTitle('')
    setCategory('livrete')
    setDescription('')
    setCoverUrl('')
    setLinkUrl('')
    setDuration('')
    setTheme('')
    setWhyWatch('')
    setProgramId('')
    setStage('todos')
    setIsFeatured(false)
    setRecommendationReason('')
    setCoverFile(null)
    setCoverPreview(null)
    setIsDialogOpen(true)
  }

  const handleOpenEdit = (content: ContentRecord) => {
    setEditingContent(content)
    setTitle(content.title || '')
    setCategory(content.category || 'livrete')
    setDescription(content.description || '')
    setCoverUrl(content.cover_url || '')
    setLinkUrl(content.link_url || '')
    setDuration(content.duration || '')
    setTheme(content.theme || '')
    setWhyWatch(content.why_watch || '')
    setProgramId(content.program_id || '')
    setStage(content.stage || 'todos')
    setIsFeatured(!!content.is_featured)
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
      fd.append('description', description)
      fd.append('cover_url', coverUrl)
      fd.append('link_url', linkUrl)
      fd.append('duration', duration)
      fd.append('theme', theme)
      fd.append('why_watch', whyWatch)
      fd.append('program_id', programId)
      fd.append('stage', stage)
      fd.append('is_featured', String(isFeatured))
      fd.append('recommendation_reason', recommendationReason)

      if (coverFile) {
        fd.append('cover_image', coverFile)
      }

      if (editingContent) {
        await updateContent(editingContent.id, fd)
        toast({ description: 'Conteúdo atualizado com sucesso.' })
      } else {
        await createContent(fd)
        toast({ description: 'Conteúdo criado com sucesso.' })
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

  const filteredContents = contents.filter((c) => {
    const matchesSearch =
      c.title.toLowerCase().includes(search.toLowerCase()) ||
      (c.description && c.description.toLowerCase().includes(search.toLowerCase())) ||
      (c.theme && c.theme.toLowerCase().includes(search.toLowerCase()))
    const matchesCategory = selectedCategory === 'todos' || c.category === selectedCategory
    return matchesSearch && matchesCategory
  })

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-16">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-serif font-bold text-gray-900">
            Gerenciador de Conteúdos
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Gerencie o acervo da seção <strong>"Para Aprofundar"</strong> para os participantes dos
            programas Metanoia.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Button variant="outline" asChild>
            <Link to="/jornada/aprofundar" target="_blank" className="flex items-center gap-1.5">
              <ExternalLink className="w-4 h-4" /> Ver Visão do Participante
            </Link>
          </Button>
          <Button onClick={handleOpenCreate} className="bg-primary hover:bg-primary/90">
            <Plus className="w-4 h-4 mr-2" /> Novo Conteúdo
          </Button>
        </div>
      </div>

      {/* Filters Bar */}
      <Card>
        <CardContent className="p-4 flex flex-col md:flex-row gap-4 items-center justify-between">
          <div className="relative w-full md:w-80">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Buscar por título, tema ou descrição..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>

          {/* Category Filter Pills */}
          <div className="flex items-center gap-1.5 flex-wrap w-full md:w-auto">
            <Button
              variant={selectedCategory === 'todos' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setSelectedCategory('todos')}
            >
              Todos ({contents.length})
            </Button>
            {(['livrete', 'audiobook', 'podcast', 'video', 'filme'] as ContentCategory[]).map(
              (cat) => {
                const Icon = CATEGORY_ICONS[cat]
                const count = contents.filter((c) => c.category === cat).length
                return (
                  <Button
                    key={cat}
                    variant={selectedCategory === cat ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => setSelectedCategory(cat)}
                    className="flex items-center gap-1.5"
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{CATEGORY_LABELS[cat]}</span>
                    <span className="text-xs opacity-75">({count})</span>
                  </Button>
                )
              },
            )}
          </div>
        </CardContent>
      </Card>

      {/* Content Grid */}
      {loading ? (
        <div className="flex items-center justify-center py-20 text-muted-foreground">
          <Loader2 className="w-6 h-6 animate-spin mr-2" />
          Carregando acervo de conteúdos...
        </div>
      ) : filteredContents.length === 0 ? (
        <div className="text-center py-16 bg-white border rounded-xl border-dashed">
          <BookOpen className="w-10 h-10 mx-auto text-stone-300 mb-2" />
          <h3 className="font-semibold text-stone-700">Nenhum conteúdo encontrado</h3>
          <p className="text-sm text-stone-500 mt-1 max-w-md mx-auto">
            Adicione um novo livrete, podcast, vídeo, audiobook ou filme para enriquecer a jornada.
          </p>
          <Button onClick={handleOpenCreate} className="mt-4">
            <Plus className="w-4 h-4 mr-2" /> Adicionar Primeiro Conteúdo
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredContents.map((item) => {
            const Icon = CATEGORY_ICONS[item.category] || BookOpen
            const cover = getContentCoverUrl(item)

            return (
              <Card
                key={item.id}
                className="overflow-hidden flex flex-col justify-between border-stone-200 hover:shadow-md transition-all group"
              >
                <div>
                  {/* Card Thumbnail / Header */}
                  <div className="relative h-44 w-full bg-stone-100 overflow-hidden">
                    <img
                      src={cover}
                      alt={item.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
                    <div className="absolute top-3 left-3 flex items-center gap-1.5">
                      <Badge className="bg-white/95 text-stone-800 shadow-sm font-medium flex items-center gap-1 backdrop-blur-sm">
                        <Icon className="w-3 h-3 text-primary" />
                        {CATEGORY_LABELS[item.category]}
                      </Badge>
                      {item.is_featured && (
                        <Badge className="bg-metanoia-orange-500 text-white font-medium flex items-center gap-1 shadow-sm">
                          <Sparkles className="w-3 h-3" /> Destaque
                        </Badge>
                      )}
                    </div>
                    {item.duration && (
                      <span className="absolute bottom-2.5 right-3 text-[11px] font-medium text-white/90 bg-black/50 px-2 py-0.5 rounded backdrop-blur-sm">
                        {item.duration}
                      </span>
                    )}
                  </div>

                  <div className="p-4 space-y-2.5">
                    {/* Program tag if linked */}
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

                    {item.theme && (
                      <p className="text-xs font-medium text-primary uppercase tracking-wide">
                        Tema: {item.theme}
                      </p>
                    )}

                    {item.description && (
                      <p className="text-xs text-stone-600 line-clamp-3 leading-relaxed">
                        {item.description}
                      </p>
                    )}

                    {item.category === 'filme' && item.why_watch && (
                      <div className="p-2.5 bg-metanoia-orange-50/80 rounded-md border border-metanoia-orange-200/60 text-xs text-metanoia-orange-950">
                        <span className="font-semibold block mb-0.5">Por que assistir:</span>
                        <p className="line-clamp-2 italic">{item.why_watch}</p>
                      </div>
                    )}

                    {item.recommendation_reason && (
                      <div className="p-2 bg-stone-50 rounded text-[11px] text-stone-600 border border-stone-200/80">
                        <span className="font-medium text-stone-800">Recomendação: </span>
                        {item.recommendation_reason}
                      </div>
                    )}
                  </div>
                </div>

                {/* Card Actions Footer */}
                <div className="p-4 pt-0 border-t border-stone-100 flex items-center justify-between mt-3">
                  {item.link_url ? (
                    <a
                      href={item.link_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-medium text-primary hover:underline flex items-center gap-1"
                    >
                      Acessar link <ExternalLink className="w-3 h-3" />
                    </a>
                  ) : (
                    <span className="text-xs text-stone-400">Sem link externo</span>
                  )}

                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleOpenEdit(item)}
                      className="h-8 w-8 p-0"
                    >
                      <Edit2 className="w-3.5 h-3.5 text-stone-600" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setDeleteId(item.id)}
                      className="h-8 w-8 p-0 text-red-600 hover:text-red-700 hover:bg-red-50"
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

      {/* Modal de Criação / Edição */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-serif text-xl">
              {editingContent ? 'Editar Conteúdo' : 'Novo Conteúdo para Aprofundar'}
            </DialogTitle>
            <DialogDescription>
              Cadastre livretes, audiobooks, podcasts, vídeos e filmes que compõem o repertório de
              desenvolvimento.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            {/* Categoria e Título */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-1.5 sm:col-span-1">
                <Label>Categoria *</Label>
                <Select value={category} onValueChange={(val: ContentCategory) => setCategory(val)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="livrete">Livrete</SelectItem>
                    <SelectItem value="audiobook">Audiobook</SelectItem>
                    <SelectItem value="podcast">Podcast</SelectItem>
                    <SelectItem value="video">Vídeo</SelectItem>
                    <SelectItem value="filme">Filme</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <Label>Título *</Label>
                <Input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ex: O Poder da Conversa de Valor"
                />
              </div>
            </div>

            {/* Tema e Duração */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Tema / Assunto</Label>
                <Input
                  value={theme}
                  onChange={(e) => setTheme(e.target.value)}
                  placeholder="Ex: Liderança e Autonomia, Confiança, Cultura"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Duração / Tempo</Label>
                <Input
                  value={duration}
                  onChange={(e) => setDuration(e.target.value)}
                  placeholder="Ex: 15 min de leitura, 42 min, 1h 36min"
                />
              </div>
            </div>

            {/* Descrição */}
            <div className="space-y-1.5">
              <Label>Descrição curta</Label>
              <Textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Breve resumo do conteúdo e seus principais pontos..."
              />
            </div>

            {/* Se for filme: Por que assistir */}
            {category === 'filme' && (
              <div className="space-y-1.5 p-3.5 bg-metanoia-orange-50/60 rounded-lg border border-metanoia-orange-200">
                <Label className="text-metanoia-orange-950 font-semibold">
                  Por que assistir? (Conexão com o desenvolvimento)
                </Label>
                <Textarea
                  rows={2}
                  value={whyWatch}
                  onChange={(e) => setWhyWatch(e.target.value)}
                  placeholder="Explique como este filme se relaciona aos desafios e decisões do participante..."
                />
              </div>
            )}

            {/* Link externo / URL */}
            <div className="space-y-1.5">
              <Label>Link de acesso (URL externa, YouTube, Spotify, IMDB, etc.)</Label>
              <Input
                type="url"
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
                placeholder="https://..."
              />
            </div>

            {/* Imagem de Capa */}
            <div className="space-y-2">
              <Label>Capa / Poster / Thumbnail</Label>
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

            {/* Destaque e Frase de recomendação */}
            <div className="space-y-3 pt-2">
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="is_featured"
                  checked={isFeatured}
                  onChange={(e) => setIsFeatured(e.target.checked)}
                  className="rounded border-stone-300 text-primary focus:ring-primary h-4 w-4"
                />
                <Label htmlFor="is_featured" className="cursor-pointer font-medium">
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
              Tem certeza que deseja remover este conteúdo do acervo? Esta ação não pode ser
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
