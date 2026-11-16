import { useParams } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { getStructuredInstrument } from '@/services/structured-surveys'
import { Skeleton } from '@/components/ui/skeleton'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { ArrowLeft, Lock } from 'lucide-react'

export default function InstrumentPreviewPage() {
  const { id } = useParams()
  const [loading, setLoading] = useState(true)
  const [instrument, setInstrument] = useState<Awaited<
    ReturnType<typeof getStructuredInstrument>
  > | null>(null)

  useEffect(() => {
    if (!id) return
    getStructuredInstrument(id)
      .then(setInstrument)
      .catch(() => setInstrument(null))
      .finally(() => setLoading(false))
  }, [id])

  if (loading) {
    return (
      <div className="space-y-4 max-w-3xl mx-auto">
        <Skeleton className="h-9 w-64" />
        <Skeleton className="h-64 w-full" />
      </div>
    )
  }

  if (!instrument) {
    return (
      <div className="max-w-3xl mx-auto text-center py-16">
        <p className="text-stone-500">Instrumento não encontrado.</p>
        <Button asChild variant="outline" className="mt-4">
          <Link to="/pesquisas">Voltar</Link>
        </Button>
      </div>
    )
  }

  return (
    <div className="space-y-6 max-w-3xl mx-auto animate-in fade-in duration-300">
      <Button asChild variant="ghost" size="sm" className="gap-1.5">
        <Link to="/pesquisas">
          <ArrowLeft className="w-4 h-4" />
          Pesquisas
        </Link>
      </Button>

      <div>
        <div className="flex items-center gap-2">
          <h1 className="text-2xl font-serif font-bold text-stone-900 tracking-tight">
            {instrument.title}
          </h1>
          <Badge
            variant="outline"
            className={
              instrument.status === 'publicado'
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : 'bg-stone-100 text-stone-600 border-stone-200'
            }
          >
            {instrument.status === 'publicado'
              ? `Publicado · v${instrument.current_version}`
              : 'Rascunho'}
          </Badge>
        </div>
        {instrument.description && (
          <p className="text-sm text-stone-600 mt-1">{instrument.description}</p>
        )}
      </div>

      <Card className="bg-amber-50/60 border-amber-200">
        <CardContent className="pt-4 flex items-start gap-2">
          <Lock className="w-4 h-4 text-amber-600 mt-0.5 shrink-0" />
          <p className="text-xs text-amber-800">
            Esta é uma prévia somente leitura: nenhuma resposta é registrada. As aplicações por Obra
            com link para respondentes fazem parte do Bloco 2.
          </p>
        </CardContent>
      </Card>

      {instrument.welcome_text && (
        <Card>
          <CardContent className="pt-4 text-sm text-stone-700 whitespace-pre-wrap">
            {instrument.welcome_text}
          </CardContent>
        </Card>
      )}

      {instrument.sections.map((s, si) => (
        <Card key={si}>
          <CardContent className="pt-4 space-y-3">
            <h2 className="font-serif text-lg font-semibold text-stone-900">
              {s.title || `Seção ${si + 1}`}
            </h2>
            {s.questions.map((q, qi) => (
              <div key={qi} className="border-t border-stone-100 pt-3 first:border-0 first:pt-0">
                <p className="text-sm font-medium text-stone-800">
                  {qi + 1}. {q.text}
                  {q.required && <span className="text-red-500 ml-0.5">*</span>}
                </p>
                {q.complementary_text && (
                  <p className="text-xs text-stone-500 italic mt-0.5">{q.complementary_text}</p>
                )}
                {q.answer_type === 'escolha_unica' && (
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {q.options.map((o, oi) => (
                      <Badge
                        key={oi}
                        variant="outline"
                        className="text-xs border-stone-300 text-stone-600"
                      >
                        {o.text}
                      </Badge>
                    ))}
                  </div>
                )}
                {(q.answer_type === 'texto_longo' || q.answer_type === 'texto_ou_audio') && (
                  <div className="mt-2 h-16 rounded-md border border-stone-200 bg-stone-50 flex items-center justify-center text-xs text-stone-400">
                    {q.answer_type === 'texto_ou_audio' ? 'Texto ou gravação de áudio' : 'Texto'}
                  </div>
                )}
                {q.answer_type === 'texto_curto' && (
                  <div className="mt-2 h-8 rounded-md border border-stone-200 bg-stone-50" />
                )}
                {q.answer_type === 'ordenacao' && (
                  <div className="mt-2 h-8 rounded-md border border-dashed border-stone-300 bg-stone-50 flex items-center justify-center text-xs text-stone-400">
                    Ordenação
                  </div>
                )}
              </div>
            ))}
          </CardContent>
        </Card>
      ))}
    </div>
  )
}
