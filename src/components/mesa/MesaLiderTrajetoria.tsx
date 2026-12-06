import { useEffect, useState } from 'react'
import { getMesaLeaderData, type MesaLeaderData } from '@/services/mesa-lider'
import { MesaVazio } from '@/components/mesa/MesaPadrao'
import { MesaLiderSinteseCards } from '@/components/mesa/MesaLiderSinteseCards'
import { MesaLiderTimeline } from '@/components/mesa/MesaLiderTimeline'

/**
 * Bloco 3.3d — seção "Contexto educativo (Mesa do Líder)" da Mesa da Pessoa.
 * Integra os painéis de síntese (Raio-X/Ponto A, Próximos Movimentos,
 * Balanço & Interações) e a linha do tempo da trajetória, extraídos da
 * MesaLider.tsx em componentes reutilizáveis (src/components/mesa/).
 * Fonte única: getMesaLeaderData(participantId) — leitura agregada, sem
 * duplicar dados nem ampliar acessos (mesmo papel Master, mesmas coleções).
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

  const { timeline, raiox, plans } = dados

  if (timeline.length === 0 && !raiox.pointA && plans.length === 0) {
    return <MesaVazio texto="Sem registros educativos para esta pessoa ainda" />
  }

  return (
    <div className="space-y-4">
      <MesaLiderSinteseCards data={dados} />
      <MesaLiderTimeline timeline={dados.timeline} />
    </div>
  )
}
