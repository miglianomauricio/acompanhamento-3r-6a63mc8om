import { Link } from 'react-router-dom'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Award, BookOpen, Clock, Target } from 'lucide-react'
import type { MesaLeaderData } from '@/services/mesa-lider'

/**
 * Bloco 3.3d — painéis de síntese da Mesa do Líder (Raio-X/Ponto A,
 * Próximos Movimentos, Balanço & Interações), extraídos de MesaLider.tsx
 * para reuso na Mesa da Pessoa. Mesma fonte de dados (getMesaLeaderData):
 * leitura agregada, sem duplicar dados nem ampliar acessos.
 */
export function MesaLiderSinteseCards({ data }: { data: MesaLeaderData }) {
  const { raiox, openCommitments, plans, balancoParticipations } = data

  return (
    <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
      {/* Card 1: Raio-X e Ponto A */}
      <Card className="border-border/80 shadow-xs">
        <CardHeader className="pb-2">
          <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center justify-between">
            <span className="flex items-center gap-1.5">
              <Target className="w-3.5 h-3.5 text-amber-600" />
              Raio-X & Ponto A
            </span>
            {raiox.hasSession && (
              <Badge variant="outline" className="text-[10px]">
                {raiox.status === 'completed' ? 'Validado' : 'Em curso'}
              </Badge>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-xs">
          {raiox.pointA ? (
            <>
              <div>
                <span className="text-muted-foreground">Desafio Vital:</span>
                <p className="font-medium text-foreground line-clamp-2 mt-0.5">
                  {raiox.pointA.currentChallenge || 'Não informado'}
                </p>
              </div>
              {raiox.pointA.vitalPriorities && raiox.pointA.vitalPriorities.length > 0 && (
                <div>
                  <span className="text-muted-foreground">Prioridades:</span>
                  <p className="text-foreground line-clamp-1 mt-0.5">
                    {raiox.pointA.vitalPriorities.join(', ')}
                  </p>
                </div>
              )}
              {raiox.pointB?.aspirations && (
                <div className="pt-1 border-t border-border/50">
                  <span className="text-muted-foreground">Ponto B / Aspirações:</span>
                  <p className="text-foreground line-clamp-2 mt-0.5">{raiox.pointB.aspirations}</p>
                </div>
              )}
            </>
          ) : (
            <div className="py-2 text-muted-foreground">
              <p>Raio-X não preenchido ou síntese ainda não gerada.</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Card 2: Compromissos em Aberto */}
      <Card className="border-border/80 shadow-xs">
        <CardHeader className="pb-2">
          <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center justify-between">
            <span className="flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-blue-600" />
              Próximos Movimentos
            </span>
            <Badge variant="secondary" className="text-[10px]">
              {openCommitments.length} em aberto
            </Badge>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-xs">
          {openCommitments.length === 0 ? (
            <p className="text-muted-foreground py-2">Nenhum compromisso pendente no momento.</p>
          ) : (
            openCommitments.slice(0, 3).map((c) => (
              <div key={c.id} className="p-2 rounded bg-muted/40 border border-border/60">
                <p className="font-medium text-foreground line-clamp-2">{c.description}</p>
                <div className="flex items-center justify-between mt-1 text-[10px] text-muted-foreground">
                  <span>Prazo: {c.deadline ? c.deadline.substring(0, 10) : 'A definir'}</span>
                  <span className="capitalize">{c.status.replace(/_/g, ' ')}</span>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      {/* Card 3: Interações & Balanços */}
      <Card className="border-border/80 shadow-xs">
        <CardHeader className="pb-2">
          <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center justify-between">
            <span className="flex items-center gap-1.5">
              <Award className="w-3.5 h-3.5 text-emerald-600" />
              Balanço & Interações
            </span>
            <Badge variant="outline" className="text-[10px]">
              {plans.length} planos
            </Badge>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-xs">
          <div>
            <span className="text-muted-foreground">Balanço do Desafio:</span>
            {balancoParticipations.length > 0 ? (
              <p className="font-medium text-emerald-700 mt-0.5">
                Participante em {balancoParticipations.length} ciclo(s) de balanço
              </p>
            ) : (
              <p className="text-muted-foreground mt-0.5">Sem balanços registrados</p>
            )}
          </div>
          <div className="pt-1 border-t border-border/50">
            <span className="text-muted-foreground">Último Planejamento:</span>
            {plans.length > 0 ? (
              <div className="mt-1 flex items-start justify-between gap-1">
                <div>
                  <p className="font-medium text-foreground line-clamp-1">{plans[0].title}</p>
                  <p className="text-[10px] text-muted-foreground">
                    {plans[0].planned_date ? plans[0].planned_date.substring(0, 10) : ''} •{' '}
                    {plans[0].educational_intention}
                  </p>
                </div>
                <Button
                  asChild
                  variant="ghost"
                  size="sm"
                  className="h-6 px-1.5 text-[10px] text-amber-900 bg-amber-50 hover:bg-amber-100 shrink-0 gap-1"
                >
                  <Link to={`/caderno/${plans[0].id}`}>
                    <BookOpen className="w-3 h-3" /> Caderno
                  </Link>
                </Button>
              </div>
            ) : (
              <p className="text-muted-foreground mt-0.5">Nenhum planejamento registrado</p>
            )}
          </div>
        </CardContent>
      </Card>
    </section>
  )
}
