import { useEffect, useState, useMemo } from 'react'
import {
  ContentCategory,
  ContentRecord,
  getContents,
  getContentCoverUrl,
} from '@/services/contents'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  BookOpen,
  Headphones,
  Mic,
  Video,
  Film,
  Sparkles,
  ExternalLink,
  Clock,
  Loader2,
  Check,
  Library,
  Layers,
  CheckSquare,
} from 'lucide-react'

const CATEGORY_OPTIONS: { value: ContentCategory; label: string; icon: any }[] = [
  { value: 'livrete', label: 'Livrete', icon: BookOpen },
  { value: 'podcast', label: 'Podcast', icon: Mic },
  { value: 'audiobook', label: 'Áudiobook', icon: Headphones },
  { value: 'filme', label: 'Filme', icon: Film },
  { value: 'video', label: 'Vídeo', icon: Video },
]

interface ConversationContentCascadeSelectorProps {
  selectedContentIds: string[]
  onChange: (ids: string[]) => void
  disabled?: boolean
  alreadyLinkedIds?: string[]
}

export function ConversationContentCascadeSelector({
  selectedContentIds,
  onChange,
  disabled = false,
  alreadyLinkedIds = [],
}: ConversationContentCascadeSelectorProps) {
  const [contents, setContents] = useState<ContentRecord[]>([])
  const [loading, setLoading] = useState(true)

  // Nível 1: Tipo de Conteúdo (categoria)
  const [selectedCategory, setSelectedCategory] = useState<string>('')

  // Nível 2: Categoria / Tema
  const [selectedTheme, setSelectedTheme] = useState<string>('')

  useEffect(() => {
    let isMounted = true
    getContents('', 'title')
      .then((data) => {
        if (isMounted) setContents(data)
      })
      .catch((err) => {
        console.error('Erro ao carregar acervo para o seletor de conversa:', err)
      })
      .finally(() => {
        if (isMounted) setLoading(false)
      })

    return () => {
      isMounted = false
    }
  }, [])

  // Temas disponíveis para o tipo de conteúdo selecionado
  const availableThemes = useMemo(() => {
    if (!selectedCategory) return []
    const matching = contents.filter((c) => c.category === selectedCategory)
    const themeSet = new Set<string>()
    matching.forEach((c) => {
      if (c.theme && c.theme.trim()) {
        themeSet.add(c.theme.trim())
      }
    })
    return Array.from(themeSet).sort((a, b) => a.localeCompare(b, 'pt-BR'))
  }, [contents, selectedCategory])

  // Quando muda de categoria (nível 1), reseta o tema (nível 2)
  const handleCategoryChange = (val: string) => {
    setSelectedCategory(val)
    setSelectedTheme('')
  }

  // Nível 3: Conteúdos disponíveis para a categoria + tema selecionados
  const availableContents = useMemo(() => {
    if (!selectedCategory || !selectedTheme) return []
    return contents.filter(
      (c) =>
        c.category === selectedCategory &&
        (c.theme || '').trim().toLowerCase() === selectedTheme.trim().toLowerCase(),
    )
  }, [contents, selectedCategory, selectedTheme])

  const toggleSelect = (id: string) => {
    if (disabled) return
    if (selectedContentIds.includes(id)) {
      onChange(selectedContentIds.filter((item) => item !== id))
    } else {
      onChange([...selectedContentIds, id])
    }
  }

  const selectAllInTheme = () => {
    if (disabled || availableContents.length === 0) return
    const idsToAdd = availableContents.map((c) => c.id)
    const merged = Array.from(new Set([...selectedContentIds, ...idsToAdd]))
    onChange(merged)
  }

  const deselectAllInTheme = () => {
    if (disabled || availableContents.length === 0) return
    const idsToRemove = new Set(availableContents.map((c) => c.id))
    onChange(selectedContentIds.filter((id) => !idsToRemove.has(id)))
  }

  // Itens selecionados no momento no total (para resumo no card)
  const selectedRecords = useMemo(() => {
    return contents.filter((c) => selectedContentIds.includes(c.id))
  }, [contents, selectedContentIds])

  return (
    <Card className="border-stone-200 shadow-sm bg-white">
      <CardHeader className="pb-3 border-b">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-md bg-primary/10 text-primary">
              <Library className="w-5 h-5 text-primary" />
            </div>
            <div>
              <CardTitle className="text-base sm:text-lg flex items-center gap-2">
                <span>Disponibilizar Conteúdo para o Cliente</span>
                {selectedContentIds.length > 0 && (
                  <Badge variant="secondary" className="text-xs font-semibold">
                    {selectedContentIds.length}{' '}
                    {selectedContentIds.length === 1 ? 'selecionado' : 'selecionados'}
                  </Badge>
                )}
              </CardTitle>
              <CardDescription className="text-xs sm:text-sm">
                Selecione os conteúdos da biblioteca Metanoia que ficarão disponíveis na seção "Para
                aprofundar" deste participante.
              </CardDescription>
            </div>
          </div>

          {selectedContentIds.length > 0 && !disabled && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => onChange([])}
              className="text-xs h-7 text-muted-foreground hover:text-stone-900 self-start sm:self-auto"
            >
              Limpar seleção desta conversa
            </Button>
          )}
        </div>
      </CardHeader>

      <CardContent className="pt-4 space-y-4">
        {loading ? (
          <div className="py-8 flex items-center justify-center text-xs text-muted-foreground gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-primary" />
            Carregando acervo de conteúdos...
          </div>
        ) : (
          <>
            {/* Cascatas de Seleção */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Nível 1: Tipo de Conteúdo */}
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-stone-800 flex items-center gap-1.5">
                  <span className="flex items-center justify-center w-4 h-4 rounded-full bg-primary/10 text-primary text-[10px] font-bold">
                    1
                  </span>
                  Tipo de Conteúdo
                </Label>
                <Select
                  value={selectedCategory}
                  onValueChange={handleCategoryChange}
                  disabled={disabled}
                >
                  <SelectTrigger className="w-full bg-white text-xs sm:text-sm h-10">
                    <SelectValue placeholder="Selecione o tipo (livrete, podcast, vídeo...)" />
                  </SelectTrigger>
                  <SelectContent>
                    {CATEGORY_OPTIONS.map((cat) => {
                      const Icon = cat.icon
                      const count = contents.filter((c) => c.category === cat.value).length
                      return (
                        <SelectItem
                          key={cat.value}
                          value={cat.value}
                          className="text-xs sm:text-sm"
                        >
                          <div className="flex items-center gap-2">
                            <Icon className="w-4 h-4 text-primary" />
                            <span>{cat.label}</span>
                            <span className="text-[11px] text-muted-foreground">({count})</span>
                          </div>
                        </SelectItem>
                      )
                    })}
                  </SelectContent>
                </Select>
                <p className="text-[11px] text-muted-foreground">
                  Escolha o formato da mídia disponibilizada ao cliente.
                </p>
              </div>

              {/* Nível 2: Categoria / Tema (abre após nível 1) */}
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-stone-800 flex items-center gap-1.5">
                  <span className="flex items-center justify-center w-4 h-4 rounded-full bg-primary/10 text-primary text-[10px] font-bold">
                    2
                  </span>
                  Categoria / Tema
                </Label>
                <Select
                  value={selectedTheme}
                  onValueChange={(val) => setSelectedTheme(val)}
                  disabled={disabled || !selectedCategory}
                >
                  <SelectTrigger className="w-full bg-white text-xs sm:text-sm h-10">
                    <SelectValue
                      placeholder={
                        !selectedCategory
                          ? 'Aguardando seleção do tipo acima...'
                          : availableThemes.length === 0
                            ? 'Nenhum tema encontrado'
                            : 'Selecione o tema (Filosofia, Estratégia, Método...)'
                      }
                    />
                  </SelectTrigger>
                  <SelectContent>
                    {availableThemes.map((thm) => {
                      const count = contents.filter(
                        (c) =>
                          c.category === selectedCategory &&
                          (c.theme || '').trim().toLowerCase() === thm.trim().toLowerCase(),
                      ).length
                      return (
                        <SelectItem key={thm} value={thm} className="text-xs sm:text-sm">
                          <div className="flex items-center gap-2">
                            <Layers className="w-3.5 h-3.5 text-stone-500" />
                            <span className="font-medium">{thm}</span>
                            <span className="text-[11px] text-muted-foreground">
                              ({count} {count === 1 ? 'conteúdo' : 'conteúdos'})
                            </span>
                          </div>
                        </SelectItem>
                      )
                    })}
                  </SelectContent>
                </Select>
                <p className="text-[11px] text-muted-foreground">
                  {selectedCategory
                    ? 'Filtre pelos pilares metodológicos e conceituais da Metanoia.'
                    : 'Primeiro selecione o tipo de conteúdo ao lado.'}
                </p>
              </div>
            </div>

            {/* Nível 3: Boxes de seleção múltipla dos conteúdos específicos */}
            {selectedCategory && selectedTheme && (
              <div className="space-y-3 pt-2 border-t">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="space-y-0.5">
                    <Label className="text-xs font-semibold text-stone-800 flex items-center gap-1.5">
                      <span className="flex items-center justify-center w-4 h-4 rounded-full bg-primary/10 text-primary text-[10px] font-bold">
                        3
                      </span>
                      Conteúdos Disponíveis: {selectedTheme} ({availableContents.length})
                    </Label>
                    <p className="text-[11px] text-muted-foreground">
                      Marque um ou mais boxes para disponibilizar para o participante.
                    </p>
                  </div>

                  {!disabled && availableContents.length > 0 && (
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={selectAllInTheme}
                        className="text-xs h-7 px-2.5"
                      >
                        <CheckSquare className="w-3 h-3 mr-1" /> Marcar todos (
                        {availableContents.length})
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={deselectAllInTheme}
                        className="text-xs h-7 px-2 text-muted-foreground hover:text-stone-900"
                      >
                        Desmarcar estes
                      </Button>
                    </div>
                  )}
                </div>

                {availableContents.length === 0 ? (
                  <div className="py-6 text-center text-xs text-muted-foreground bg-stone-50 rounded-lg border border-dashed">
                    Nenhum conteúdo cadastrado para essa combinação.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[360px] overflow-y-auto pr-1">
                    {availableContents.map((item) => {
                      const isSelected = selectedContentIds.includes(item.id)
                      const isAlreadyLinked = alreadyLinkedIds.includes(item.id)
                      const cover = getContentCoverUrl(item)

                      return (
                        <div
                          key={item.id}
                          onClick={() => !disabled && toggleSelect(item.id)}
                          className={`relative flex items-start gap-3 p-2.5 rounded-lg border transition-all select-none ${
                            disabled
                              ? 'cursor-not-allowed opacity-80'
                              : 'cursor-pointer hover:border-primary/50'
                          } ${
                            isSelected
                              ? 'border-primary bg-primary/5 shadow-2xs'
                              : 'border-stone-200 bg-white hover:bg-stone-50/60'
                          }`}
                        >
                          <div className="pt-0.5">
                            <Checkbox
                              id={`conv-content-${item.id}`}
                              checked={isSelected}
                              disabled={disabled}
                              onCheckedChange={() => !disabled && toggleSelect(item.id)}
                              onClick={(e) => e.stopPropagation()}
                              aria-label={`Selecionar ${item.title}`}
                            />
                          </div>

                          <div className="relative w-12 h-12 rounded-md overflow-hidden bg-stone-100 shrink-0">
                            <img
                              src={cover}
                              alt={item.title}
                              className="w-full h-full object-cover"
                              loading="lazy"
                            />
                          </div>

                          <div className="flex-1 min-w-0 space-y-0.5">
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-[10px] font-semibold text-primary uppercase tracking-wider truncate">
                                {item.theme || selectedTheme}
                              </span>
                              {item.duration && (
                                <span className="text-[10px] text-stone-500 flex items-center gap-0.5 shrink-0">
                                  <Clock className="w-2.5 h-2.5" />
                                  {item.duration}
                                </span>
                              )}
                            </div>

                            <h4 className="font-serif font-bold text-xs text-stone-900 line-clamp-1 leading-snug">
                              {item.title}
                            </h4>

                            {item.description && (
                              <p className="text-[11px] text-stone-600 line-clamp-2 leading-tight">
                                {item.description}
                              </p>
                            )}

                            <div className="flex items-center gap-2 pt-0.5">
                              {isAlreadyLinked && (
                                <Badge
                                  variant="outline"
                                  className="text-[9px] px-1 py-0 h-4 border-stone-300 text-stone-600 bg-stone-50"
                                >
                                  Já vinculado ao cliente
                                </Badge>
                              )}
                              {item.link_url && (
                                <a
                                  href={item.link_url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  onClick={(e) => e.stopPropagation()}
                                  className="inline-flex items-center gap-1 text-[10px] text-primary hover:underline"
                                >
                                  Ver detalhes <ExternalLink className="w-2.5 h-2.5 opacity-70" />
                                </a>
                              )}
                            </div>
                          </div>

                          {isSelected && (
                            <div className="absolute top-2 right-2 w-4 h-4 rounded-full bg-primary text-white flex items-center justify-center shrink-0">
                              <Check className="w-2.5 h-2.5" />
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Resumo dos Conteúdos Selecionados nesta conversa */}
            {selectedRecords.length > 0 && (
              <div className="p-3 rounded-lg bg-stone-50 border border-stone-200 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-stone-800 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-primary" />
                    Conteúdos selecionados para disponibilizar ({selectedRecords.length}):
                  </span>
                  <span className="text-[11px] text-muted-foreground">
                    Serão somados ao "Para aprofundar" do cliente ao salvar.
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {selectedRecords.map((rec) => (
                    <Badge
                      key={rec.id}
                      variant="secondary"
                      className="text-xs py-1 px-2.5 bg-white border border-stone-200 text-stone-800 flex items-center gap-1.5"
                    >
                      <span className="font-medium text-stone-900">{rec.title}</span>
                      <span className="text-[10px] text-muted-foreground">
                        ({rec.category} • {rec.theme})
                      </span>
                      {!disabled && (
                        <button
                          type="button"
                          onClick={() => toggleSelect(rec.id)}
                          className="hover:text-red-600 ml-0.5 text-stone-400 hover:bg-stone-100 rounded-full w-4 h-4 flex items-center justify-center"
                          aria-label={`Remover ${rec.title}`}
                        >
                          ×
                        </button>
                      )}
                    </Badge>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  )
}
