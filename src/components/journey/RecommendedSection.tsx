import { Link } from 'react-router-dom'
import { Sparkles, ArrowRight, BookOpen, Headphones, Mic, Video, Film } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ContentRecord, getContentCoverUrl } from '@/services/contents'
import { trackContentAccess } from '@/services/content-access'

interface RecommendedSectionProps {
  contents: ContentRecord[]
  title?: string
  subtitle?: string
  participantId?: string | null
  educatorName?: string | null
}

const CATEGORY_LABELS: Record<string, string> = {
  livrete: 'Livrete',
  audiobook: 'Audiobook',
  podcast: 'Podcast',
  video: 'Vídeo',
  filme: 'Filme',
}

const CATEGORY_ICONS: Record<string, any> = {
  livrete: BookOpen,
  audiobook: Headphones,
  podcast: Mic,
  video: Video,
  filme: Film,
}

export function RecommendedSection({
  contents,
  title = 'Recomendado para você',
  subtitle = 'Conteúdos selecionados especialmente pelo seu educador para você',
  participantId,
  educatorName,
}: RecommendedSectionProps) {
  if (!contents || contents.length === 0) {
    return (
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h2 className="text-xl font-serif font-bold text-stone-900 flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-metanoia-orange-500" />
              {title}
            </h2>
            {subtitle && <p className="text-xs sm:text-sm text-stone-500 mt-0.5">{subtitle}</p>}
          </div>
        </div>

        <Card className="border border-dashed border-stone-200 bg-stone-50/60">
          <CardContent className="p-8 text-center space-y-2">
            <div className="w-10 h-10 rounded-full bg-metanoia-orange-50 text-primary flex items-center justify-center mx-auto mb-1">
              <Sparkles className="w-5 h-5" />
            </div>
            <p className="font-serif font-medium text-stone-800 text-base">
              {educatorName
                ? `${educatorName} está preparando conteúdos especiais para você.`
                : 'Seu educador está preparando conteúdos especiais para você.'}
            </p>
            <p className="text-xs text-stone-500 max-w-md mx-auto">
              Assim que o seu educador indicar leituras, áudios ou vídeos alinhados ao seu momento,
              eles aparecerão aqui com acesso direto.
            </p>
          </CardContent>
        </Card>
      </section>
    )
  }

  const handleOpenContent = async (
    e: React.MouseEvent<HTMLElement>,
    url: string,
    contentId: string,
  ) => {
    e.preventDefault()
    try {
      if (participantId) {
        await trackContentAccess(participantId, contentId)
      }
    } catch {
      // Ignorar silenciosamente
    }
    window.open(url, '_blank', 'noopener,noreferrer')
  }

  return (
    <section className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <h2 className="text-xl font-serif font-bold text-stone-900 flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-metanoia-orange-500" />
            {title}
          </h2>
          {subtitle && <p className="text-xs sm:text-sm text-stone-500 mt-0.5">{subtitle}</p>}
        </div>
        <Button
          variant="ghost"
          size="sm"
          asChild
          className="text-xs text-primary self-start sm:self-auto"
        >
          <Link to="/jornada/aprofundar" className="flex items-center gap-1">
            Ver todo o acervo <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {contents.map((item) => {
          const Icon = CATEGORY_ICONS[item.category] || BookOpen
          const cover = getContentCoverUrl(item)

          return (
            <Card
              key={item.id}
              className="overflow-hidden border-stone-200 hover:shadow-md hover:border-stone-300 transition-all flex flex-col justify-between group bg-white"
            >
              <div>
                {/* Image Header with Badge */}
                <div className="relative h-36 w-full bg-stone-100 overflow-hidden">
                  <img
                    src={cover}
                    alt={item.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
                  <Badge className="absolute top-2.5 left-2.5 bg-white/95 text-stone-800 shadow-xs font-medium text-[11px] flex items-center gap-1 backdrop-blur-sm">
                    <Icon className="w-3 h-3 text-primary" />
                    {CATEGORY_LABELS[item.category] || item.category}
                  </Badge>
                  {item.duration && (
                    <span className="absolute bottom-2 right-2 text-[10px] font-medium text-white/90 bg-black/60 px-1.5 py-0.5 rounded backdrop-blur-sm">
                      {item.duration}
                    </span>
                  )}
                </div>

                <div className="p-4 space-y-2">
                  <h3 className="font-serif font-bold text-base text-stone-900 group-hover:text-primary transition-colors line-clamp-2">
                    {item.title}
                  </h3>

                  {/* Recommendation context explanation */}
                  {item.recommendation_reason ? (
                    <div className="p-2.5 rounded-md bg-metanoia-orange-50/70 border border-metanoia-orange-200/50 text-xs text-stone-700 leading-relaxed">
                      <p className="italic">"{item.recommendation_reason}"</p>
                    </div>
                  ) : item.description ? (
                    <p className="text-xs text-stone-600 line-clamp-2 leading-relaxed">
                      {item.description}
                    </p>
                  ) : null}
                </div>
              </div>

              <div className="p-4 pt-0">
                {item.link_url ? (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={(e) => handleOpenContent(e, item.link_url!, item.id)}
                    className="w-full text-xs border-stone-200 group-hover:border-primary group-hover:text-primary"
                  >
                    Acessar {CATEGORY_LABELS[item.category] || 'Conteúdo'}
                  </Button>
                ) : (
                  <Button variant="outline" size="sm" asChild className="w-full text-xs">
                    <Link to="/jornada/aprofundar">Ver Detalhes</Link>
                  </Button>
                )}
              </div>
            </Card>
          )
        })}
      </div>
    </section>
  )
}
