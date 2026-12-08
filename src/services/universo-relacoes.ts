import pb from '@/lib/pocketbase/client'

export interface UniversoPainelData {
  pessoas: { participantes: number; total: number }
  obras: { total: number }
  vinculos: { participacoes_ativas: number; responsabilidades_ativas: number; total: number }
  pegadas: { conversas: number; descobertas: number; compromissos: number }
  // Bloco 3.5c — Memória: eventos publicados e marcos (estado='publicado').
  memoria: { publicados: number; marcos: number }
}

export type IndicadorEstado =
  | { kind: 'carregando' }
  | { kind: 'indisponivel' }
  | { kind: 'dados'; dados: UniversoPainelData }

/**
 * Indicadores do patrimônio relacional — obtidos EXCLUSIVAMENTE pela rota
 * protegida no backend (GET /backend/v1/relacoes/painel, hook
 * universo_relacoes.js), que só responde ao papel Master. Sem resposta
 * autorizada (401/403/erro/sem sessão), a página mostra estado vazio
 * identificado — nunca números inventados ou estimados.
 */
export async function getPainelUniverso(): Promise<UniversoPainelData> {
  return pb.send('/backend/v1/relacoes/painel', { method: 'GET' }) as Promise<UniversoPainelData>
}

/** Mapeia o resultado da consulta para o estado que a página renderiza. */
export async function loadIndicadoresUniverso(): Promise<IndicadorEstado> {
  try {
    const dados = await getPainelUniverso()
    return { kind: 'dados', dados }
  } catch {
    return { kind: 'indisponivel' }
  }
}
