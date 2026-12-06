import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Badge } from '@/components/ui/badge'
import { getMesaLeaderData, type MesaLeaderData } from '@/services/mesa-lider'
import { MesaVazio } from '@/components/mesa/MesaPadrao'

function dataBR(iso: string): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (isNaN(d.getTime())) return iso
  return d.toLocaleDateString('pt-BR')
}

/**
 * Bloco 3.3d — seção "História/pegadas e contexto educativo" da Mesa da
 * Pessoa: integra a linha do tempo educativa da Mesa do Líder (mesma fonte,
 * mesa-lider.ts, sem duplicar dados). É estrutura de navegação segura:
 * sem ampliar acessos (mesmo papel Master, mesmas coleções e regras).
 */
export function MesaLiderTrajetoria({ participanteId }: { participanteId: string }) {
  const [dados, setDados] = useState<MesaLeaderData | null>(null)
  const [erro, setErro] = useState(false)

  useEffect(() => {
    let active = true
    getMesaLeaderData(participanteId)
      .then((d) => {
        if (active) setDados(d)
      })
      .catch(() => {
        if (active) setErro(true)
      })
    return () => {
      active = false
    }
  }, [participanteId])

  if (erro) {
    return (
      <p className="px-4 py-3 text-sm text-stone-600">
        Contexto educativo indisponível neste momento.
      </p>
    )
  }

  if (!dados) {
    return <p className="px-4 py-3 text-sm text-stone-500">Carregando trajetória educativa…</p>
  }

  const { timeline, raiox, plans, openCommitments } = dados

  if (timeline.length === 0 && !raiox.pointA && plans.length === 0) {
    return <MesaVazio>Sem registros educativos para esta pessoa ainda</MesaVazio>
  }

  return (
    <div className="space-y-4">
      {/* Raio-X / Ponto A */}
      <div>
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-stone-500">
          Raio-X &amp; Ponto A
        </p>
        {raiox.pointA ? (
          <div className="rounded-lg border border-emerald-900/10 bg-stone-50/60 px-4 py-3 text-sm">
            <p>
              <span className="text-stone-500">Desafio vital: </span>
              <span className="text-emerald-950">{raiox.pointA.currentChallenge || '—'}</span>
            </p>
            {raiox.pointB?.aspirations && (
              <p className="mt-1">
                <span className="text-stone-500">Ponto B / aspirações: </span>
                <span className="text-emerald-950">{raiox.pointB.aspirations}</span>
              </p>
            )}
          </div>
        ) : (
          <MesaVazio>Raio-X não preenchido</MesaVazio>
        )}
      </div>

      {/* Linha do tempo integrada (mesma da Mesa do Líder) */}
      <div>
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-stone-500">
          Linha do tempo educativa
        </p>
        {timeline.length === 0 ? (
          <MesaVazio>Sem registros educativos ainda</MesaVazio>
        ) : (
          <ol className="space-y-2">
            {timeline.slice(0, 12).map((item) => (
              <li
                key={`${item.kind}-${item.id}`}
                className="rounded-lg border border-stone-200 bg-white px-4 py-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-medium text-emerald-950">{item.title}</span>
                  <span className="text-xs text-stone-500">{dataBR(item.date)}</span>
                </div>
                {item.subtitle && <p className="mt-0.5 text-xs text-stone-600">{item.subtitle}</p>}
                {item.contentPreview && (
                  <p className="mt-1 line-clamp-2 rounded bg-stone-50 p-2 text-xs text-stone-700">
                    {item.contentPreview}
                  </p>
                )}
                {item.programName && (
                  <Badge
                    variant="outline"
                    className="mt-1.5 border-stone-300 bg-stone-50 text-stone-600"
                  >
                    {item.programName}
                  </Badge>
                )}
              </li>
            ))}
          </ol>
        )}
      </div>

      {/* Próximos movimentos (compromissos em aberto) */}
      {openCommitments.length > 0 && (
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-stone-500">
            Próximos movimentos
          </p>
          <ul className="space-y-2">
            {openCommitments.slice(0, 5).map((c) => (
              <li
                key={c.id}
                className="rounded-lg border border-stone-200 bg-white px-4 py-2.5 text-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-emerald-950">{c.description}</span>
                  <span className="text-xs text-stone-500">
                    Prazo: {c.deadline ? dataBR(c.deadline) : 'A definir'}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Acesso à Mesa do Líder — mesma pessoa, contexto educativo completo */}
      <p className="text-xs text-stone-500">
        Contexto educativo completo em{' '}
        <Link
          to={`/mesa/pessoa/${participanteId}`}
          className="font-medium text-primary underline-offset-4 hover:underline"
        >
          Mesa do Líder
        </Link>
        .
      </p>
    </div>
  )
}
