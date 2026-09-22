import { useEffect, useState, useMemo } from 'react'
import {
  ContentCategory,
  ContentRecord,
  getContents,
  getContentCoverUrl,
} from '@/services/contents'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import {
  BookOpen,
  Headphones,
  Mic,
  Video,
  Film,
  Search,
  Sparkles,
  ExternalLink,
  Clock,
  Loader2,
  Check,
} from 'lucide-react'

const CATEGORY_ICONS: Record<ContentCategory, any> = {
  livrete: BookOpen,
  audiobook: Headphones,
  podcast: Mic,
  video: Video,
  filme: Film,
}

const CATEGORY_LABELS: Record<ContentCategory, string> = {
  livrete: 'Livretes',
  audiobook: 'Áudios',
  podcast: 'Podcasts',
  video: 'Vídeos',
  filme: 'Filmes',
}

const CATEGORY_SINGULAR: Record<ContentCategory, string> = {
  livrete: 'Livrete',
  audiobook: 'Audiobook',
  podcast: 'Podcast',
  video: 'Vídeo',
  filme: 'Filme',
}

interface ParticipantDeepenSelectorProps {
  selectedContentIds: string[]
  onChange: (ids: string[]) => void
  disabled?: boolean
}

export function ParticipantDeepenSelector({
  selectedContentIds,
  onChange,
  disabled = false,
}: ParticipantDeepenSelectorProps) {
  const [contents, setContents] = useState<ContentRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [categoryFilter, setCategoryFilter] = useState<string>('todos')
  const [searchQuery, setSearchQuery] = useState('')

  useEffect(() => {
    let isMounted = true
    getContents('', '-created')
      .then((data) => {
        if (isMounted) setContents(data)
      })
      .catch((err) => {
        console.error('Erro ao carregar acervo de conteúdos:', err)
      })
      .finally(() => {
        if (isMounted) setLoading(false)
      })
    return () => {
      isMounted = false
    }
  }, [])

  const toggleSelect = (id: string) => {
    if (disabled) return
    if (selectedContentIds.includes(id)) {
      onChange(selectedContentIds.filter((item) => item !== id))
    } else {
      onChange([...selectedContentIds, id])
    }
  }

  const selectAllFiltered = () => {
    if (disabled) return
    const idsToAdd = filteredContents.map((c) => c.id)
    const merged = Array.from(new Set([...selectedContentIds, ...idsToAdd]))
    onChange(merged)
  }

  const clearSelection = () => {
    if (disabled) return
    onChange([])
  }

  const filteredContents = useMemo(() => {
    return contents.filter((item) => {
      const matchCat = categoryFilter === 'todos' || item.category === categoryFilter
      const q = searchQuery.trim().toLowerCase()
      const matchQuery =
        !q ||
        item.title.toLowerCase().includes(q) ||
        (item.theme && item.theme.toLowerCase().includes(q)) ||
        (item.description && item.description.toLowerCase().includes(q))
      return matchCat && matchQuery
    })
  }, [contents, categoryFilter, searchQuery])

  const selectedCount = selectedContentIds.length

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-primary" />
            <span className="font-semibold text-sm text-stone-900">
              Conteúdos recomendados para este cliente
            </span>
            <Badge variant="secondary" className="text-xs font-semibold">
              {selectedCount} {selectedCount === 1 ? 'selecionado' : 'selecionados'}
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground">
            Apenas os conteúdos marcados aqui serão exibidos na aba "Para aprofundar" e nas
            recomendações da jornada deste cliente.
          </p>
        </div>

        {!disabled && contents.length > 0 && (
          <div className="flex items-center gap-2 self-start sm:self-auto">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={selectAllFiltered}
              className="text-xs h-8"
              disabled={filteredContents.length === 0}
            >
              Marcar visíveis ({filteredContents.length})
            </Button>
            {selectedCount > 0 && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={clearSelection}
                className="text-xs h-8 text-muted-foreground hover:text-stone-900"
              >
                Limpar seleção
              </Button>
            )}
          </div>
        )}
      </div>

      {/* Barra de Filtros e Busca */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Buscar por tema ou título..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9 h-9 text-xs"
          />
        </div>

        <div className="flex items-center gap-1 overflow-x-auto pb-1 sm:pb-0">
          <Button
            type="button"
            variant={categoryFilter === 'todos' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setCategoryFilter('todos')}
            className="text-xs h-8 px-2.5 rounded-full"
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
                  type="button"
                  variant={categoryFilter === cat ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setCategoryFilter(cat)}
                  className="text-xs h-8 px-2.5 rounded-full flex items-center gap-1"
                >
                  <Icon className="w-3 h-3" />
                  <span>{CATEGORY_LABELS[cat]}</span>
                  <span className="opacity-70 text-[10px]">({count})</span>
                </Button>
              )
            },
          )}
        </div>
      </div>

      {/* Grid de seleção de conteúdos */}
      {loading ? (
        <div className="py-12 flex items-center justify-center text-xs text-muted-foreground gap-2">
          <Loader2 className="w-4 h-4 animate-spin text-primary" /> Carregando acervo de
          conteúdos...
        </div>
      ) : contents.length === 0 ? (
        <div className="py-8 text-center text-xs text-muted-foreground bg-stone-50 rounded-lg border border-dashed">
          Nenhum conteúdo cadastrado no acervo geral da Metanoia.
        </div>
      ) : filteredContents.length === 0 ? (
        <div className="py-8 text-center text-xs text-muted-foreground bg-stone-50 rounded-lg border border-dashed">
          Nenhum conteúdo encontrado para os filtros atuais.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-[460px] overflow-y-auto pr-1">
          {filteredContents.map((item) => {
            const isSelected = selectedContentIds.includes(item.id)
            const Icon = CATEGORY_ICONS[item.category] || BookOpen
            const cover = getContentCoverUrl(item)

            return (
              <div
                key={item.id}
                onClick={() => !disabled && toggleSelect(item.id)}
                className={`relative flex items-start gap-3 p-3 rounded-lg border transition-all select-none ${
                  disabled
                    ? 'cursor-not-allowed opacity-80'
                    : 'cursor-pointer hover:border-primary/50'
                } ${
                  isSelected
                    ? 'border-primary bg-primary/5 shadow-xs'
                    : 'border-stone-200 bg-white hover:bg-stone-50/60'
                }`}
              >
                <div className="pt-0.5">
                  <Checkbox
                    id={`deepen-content-${item.id}`}
                    checked={isSelected}
                    disabled={disabled}
                    onCheckedChange={() => !disabled && toggleSelect(item.id)}
                    onClick={(e) => e.stopPropagation()}
                    aria-label={`Selecionar ${item.title}`}
                  />
                </div>

                <div className="relative w-16 h-16 rounded-md overflow-hidden bg-stone-100 shrink-0">
                  <img
                    src={cover}
                    alt={item.title}
                    className="w-full h-full object-cover"
                    loading="lazy"
                  />
                  <Badge className="absolute bottom-1 left-1 text-[9px] px-1 py-0 h-4 bg-black/70 text-white border-0">
                    <Icon className="w-2.5 h-2.5 mr-0.5" />
                    {CATEGORY_SINGULAR[item.category] || item.category}
                  </Badge>
                </div>

                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex items-center justify-between gap-1">
                    {item.theme ? (
                      <span className="text-[10px] font-semibold text-primary uppercase tracking-wider truncate">
                        {item.theme}
                      </span>
                    ) : (
                      <span className="text-[10px] text-muted-foreground">Conteúdo</span>
                    )}
                    {item.duration && (
                      <span className="text-[10px] text-stone-500 flex items-center gap-0.5 shrink-0">
                        <Clock className="w-2.5 h-2.5" />
                        {item.duration}
                      </span>
                    )}
                  </div>

                  <h4 className="font-serif font-bold text-xs text-stone-900 line-clamp-2 leading-snug">
                    {item.title}
                  </h4>

                  {item.description && (
                    <p className="text-[11px] text-stone-600 line-clamp-2 leading-relaxed">
                      {item.description}
                    </p>
                  )}

                  {item.link_url && (
                    <a
                      href={item.link_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="inline-flex items-center gap-1 text-[10px] text-primary hover:underline pt-0.5"
                    >
                      Acessar link <ExternalLink className="w-2.5 h-2.5 opacity-70" />
                    </a>
                  )}
                </div>

                {isSelected && (
                  <div className="absolute top-2 right-2 w-5 h-5 rounded-full bg-primary text-white flex items-center justify-center shrink-0">
                    <Check className="w-3 h-3" />
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
