import { useEffect, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { ContentCategory, ContentRecord, getContentCoverUrl } from '@/services/contents'
import { getParticipantRecommendedContents } from '@/services/participant-deepen'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  BookOpen,
  Headphones,
  Mic,
  Video,
  Film,
  Search,
  Sparkles,
  ExternalLink,
  Play,
  Clock,
  Loader2,
  Compass,
} from 'lucide-react'
import { trackContentAccess } from '@/services/content-access'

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

const CATEGORY_SINGULAR_LABELS: Record<ContentCategory, string> = {
  livrete: 'Livrete',
  audiobook: 'Audiobook',
  podcast: 'Podcast',
  video: 'Vídeo',
  filme: 'Filme',
}

export default function JourneyDeepen() {
  const outletContext = useOutletContext<{ participant: any; loadingParticipant: boolean }>()
  const participant = outletContext?.participant
  const loadingParticipant = outletContext?.loadingParticipant

  const [contents, setContents] = useState<ContentRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [activeCategory, setActiveCategory] = useState<string>('todos')
  const [searchQuery, setSearchQuery] = useState('')

  useEffect(() => {
    async function load() {
      if (!participant?.id) {
        if (!loadingParticipant) setLoading(false)
        return
      }
      setLoading(true)
      try {
        const individualContents = await getParticipantRecommendedContents(participant.id)
        setContents(individualContents)
      } catch (err) {
        console.error('Erro ao carregar conteúdos recomendados do participante:', err)
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [participant?.id, loadingParticipant])

  const educatorName = participant?.expand?.educador_id?.name || participant?.educador_name || ''

  if (loadingParticipant || loading) {
    return (
      <div className="flex items-center justify-center py-24 text-muted-foreground">
        <Loader2 className="w-8 h-8 animate-spin text-primary mr-2" />
        Carregando seus conteúdos recomendados...
      </div>
    )
  }

  const handleOpenContent = async (
    e: React.MouseEvent<HTMLButtonElement>,
    url: string,
    contentId: string,
  ) => {
    e.preventDefault()
    if (participant?.id) {
      try {
        await trackContentAccess(participant.id, contentId)
      } catch {
        // Ignorar silenciosamente
      }
    }
    window.open(url, '_blank', 'noopener,noreferrer')
  }

  // Filtragem dos conteúdos recomendados para o cliente
  const filteredContents = contents.filter((item) => {
    const matchesCat = activeCategory === 'todos' || item.category === activeCategory
    const q = searchQuery.trim().toLowerCase()
    const matchesSearch =
      q === '' ||
      item.title.toLowerCase().includes(q) ||
      (item.description && item.description.toLowerCase().includes(q)) ||
      (item.theme && item.theme.toLowerCase().includes(q))
    return matchesCat && matchesSearch
  })

  // Categorias que de fato têm itens dentre os escolhidos pelo educador
  const availableCategories = (
    ['livrete', 'audiobook', 'podcast', 'video', 'filme'] as ContentCategory[]
  ).filter((cat) => contents.some((c) => c.category === cat))

  return (
    <div className="max-w-6xl mx-auto space-y-8 pb-16">
      {/* Page Header */}
      <div>
        <h1 className="text-2xl sm:text-3xl font-serif font-bold text-stone-900 flex items-center gap-2.5">
          <Sparkles className="w-6 h-6 text-primary" /> Para Aprofundar
        </h1>
        <p className="text-sm text-stone-600 mt-1 max-w-2xl leading-relaxed">
          {educatorName
            ? `Conteúdos selecionados especialmente por ${educatorName} para apoiar suas reflexões e decisões estratégicas na sua jornada.`
            : 'Conteúdos selecionados especialmente pelo seu educador para apoiar suas reflexões e decisões estratégicas na sua jornada.'}
        </p>
      </div>

      {/* Estado Vazio Acolhedor quando o educador ainda não escolheu nada */}
      {contents.length === 0 ? (
        <Card className="border border-dashed border-stone-200 bg-white shadow-xs">
          <CardContent className="py-20 px-6 text-center max-w-xl mx-auto space-y-4">
            <div className="w-16 h-16 rounded-full bg-metanoia-orange-50 text-primary flex items-center justify-center mx-auto shadow-inner">
              <Sparkles className="w-8 h-8" />
            </div>

            <div className="space-y-2">
              <h2 className="text-xl sm:text-2xl font-serif font-bold text-stone-900">
                Seu educador está preparando conteúdos especiais para você.
              </h2>
              <p className="text-sm text-stone-600 leading-relaxed">
                Aqui você encontrará recomendações sob medida — livretes, áudios, podcasts, vídeos e
                filmes escolhidos individualmente pelo seu educador para enriquecer os temas das
                suas conversas e potencializar a sua transformação.
              </p>
            </div>

            <div className="pt-2 flex items-center justify-center gap-2 text-xs text-stone-400">
              <Compass className="w-4 h-4 text-stone-300" />
              <span>Em breve novas indicações estarão disponíveis aqui.</span>
            </div>
          </CardContent>
        </Card>
      ) : (
        /* Lista de Conteúdos Escolhidos Individualmente */
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-serif font-bold text-stone-900 flex items-center gap-2">
                Recomendações Ativas
                <Badge variant="secondary" className="text-xs">
                  {contents.length} {contents.length === 1 ? 'conteúdo' : 'conteúdos'}
                </Badge>
              </h2>
              <p className="text-xs text-stone-500">
                Acesse suas leituras, áudios e reflexões indicadas
              </p>
            </div>

            {contents.length > 2 && (
              <div className="relative w-full sm:w-72">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Buscar por tema ou título..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9 h-9 text-xs"
                />
              </div>
            )}
          </div>

          {/* Filtros por Categoria quando há múltiplas categorias nos selecionados */}
          {availableCategories.length > 1 && (
            <div className="flex items-center gap-1.5 flex-wrap overflow-x-auto pb-1">
              <Button
                variant={activeCategory === 'todos' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setActiveCategory('todos')}
                className="text-xs rounded-full"
              >
                Todos ({contents.length})
              </Button>
              {availableCategories.map((cat) => {
                const Icon = CATEGORY_ICONS[cat]
                const count = contents.filter((c) => c.category === cat).length
                return (
                  <Button
                    key={cat}
                    variant={activeCategory === cat ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => setActiveCategory(cat)}
                    className="text-xs rounded-full flex items-center gap-1.5"
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{CATEGORY_LABELS[cat]}</span>
                    <span className="opacity-70 text-[10px]">({count})</span>
                  </Button>
                )
              })}
            </div>
          )}

          {/* Cards Grid */}
          {filteredContents.length === 0 ? (
            <div className="py-16 text-center text-stone-400 bg-white rounded-xl border border-dashed text-sm">
              Nenhum conteúdo encontrado para o filtro selecionado.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredContents.map((item) => {
                const Icon = CATEGORY_ICONS[item.category] || BookOpen
                const cover = getContentCoverUrl(item)

                return (
                  <Card
                    key={item.id}
                    className="overflow-hidden border-stone-200 bg-white hover:shadow-md hover:border-stone-300 transition-all flex flex-col justify-between group"
                  >
                    <div>
                      {/* Cover Preview Header */}
                      <div className="relative h-48 w-full bg-stone-100 overflow-hidden">
                        <img
                          src={cover}
                          alt={item.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />

                        <Badge className="absolute top-3 left-3 bg-white/95 text-stone-800 shadow-sm font-medium text-xs flex items-center gap-1.5 backdrop-blur-sm">
                          <Icon className="w-3.5 h-3.5 text-primary" />
                          {CATEGORY_SINGULAR_LABELS[item.category]}
                        </Badge>

                        {item.duration && (
                          <span className="absolute bottom-2.5 right-3 text-[11px] font-medium text-white/90 bg-black/60 px-2 py-0.5 rounded backdrop-blur-sm flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {item.duration}
                          </span>
                        )}
                      </div>

                      <div className="p-5 space-y-3">
                        {item.theme && (
                          <p className="text-[11px] font-semibold text-primary uppercase tracking-wider">
                            {item.theme}
                          </p>
                        )}

                        <h3 className="font-serif font-bold text-lg text-stone-900 group-hover:text-primary transition-colors line-clamp-2 leading-snug">
                          {item.title}
                        </h3>

                        {item.recommendation_reason && (
                          <div className="p-2.5 rounded-lg bg-metanoia-orange-50/70 border border-metanoia-orange-200/50 text-xs text-stone-700 leading-relaxed italic">
                            "{item.recommendation_reason}"
                          </div>
                        )}

                        {item.description && (
                          <p className="text-xs sm:text-sm text-stone-600 line-clamp-3 leading-relaxed">
                            {item.description}
                          </p>
                        )}

                        {/* Exclusivo para Filmes: Por que assistir */}
                        {item.category === 'filme' && item.why_watch && (
                          <div className="p-3 bg-metanoia-orange-50/70 rounded-lg border border-metanoia-orange-200/60 text-xs text-metanoia-orange-950 space-y-1">
                            <span className="font-semibold block text-metanoia-orange-900">
                              Por que assistir?
                            </span>
                            <p className="leading-relaxed italic">{item.why_watch}</p>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Actions / Player Footer */}
                    <div className="p-5 pt-0">
                      {item.link_url ? (
                        <Button
                          variant="default"
                          size="sm"
                          onClick={(e) => handleOpenContent(e, item.link_url!, item.id)}
                          className="w-full bg-primary hover:bg-primary/90 text-white font-medium flex items-center justify-center gap-1.5"
                        >
                          {item.category === 'livrete' ? (
                            <>
                              <BookOpen className="w-4 h-4" /> Ler livrete
                            </>
                          ) : item.category === 'video' ? (
                            <>
                              <Play className="w-4 h-4" /> Assistir vídeo
                            </>
                          ) : item.category === 'podcast' || item.category === 'audiobook' ? (
                            <>
                              <Headphones className="w-4 h-4" /> Ouvir áudio
                            </>
                          ) : (
                            <>
                              <Film className="w-4 h-4" /> Ver sobre o filme
                            </>
                          )}
                          <ExternalLink className="w-3.5 h-3.5 ml-1 opacity-70" />
                        </Button>
                      ) : (
                        <Button variant="outline" size="sm" disabled className="w-full text-xs">
                          Conteúdo em breve
                        </Button>
                      )}
                    </div>
                  </Card>
                )
              })}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
