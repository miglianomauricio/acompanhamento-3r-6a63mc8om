import pb from '@/lib/pocketbase/client'

/**
 * Atribuição de Perfil Metanoia (Bloco 3.4d) — toda gravação passa
 * EXCLUSIVAMENTE pela rota protegida no backend
 * (POST /backend/v1/pessoas/perfil-atribuicao, hook
 * perfil_metanoia_atribuicao.js), que só responde ao papel Master e grava
 * UM registro em profile_assignments + participants.metanoia_profile_id em
 * uma única operação (sem gravação parcial).
 */

export interface PerfilMetanoiaOpcao {
  id: string
  name: string
  description: string
}

export interface HistoricoAtribuicao {
  id: string
  perfil_id: string
  perfil_nome: string
  assignment_type: string
  assignment_date: string
  assignment_origin: string
  notes: string
  assigned_by_id: string
  assigned_by_nome: string
  created: string
}

export interface AtribuicaoPayload {
  participant_id: string
  profile_id: string
  assignment_type: 'importado' | 'reconhecido'
  assignment_date: string // 'YYYY-MM-DD'
  assignment_origin: string
  notes?: string
}

export type AtribuicaoResultado =
  | { kind: 'ok'; perfil: PerfilMetanoiaOpcao }
  | { kind: 'duplicado'; message: string }
  | { kind: 'negado'; status: number; message: string }
  | { kind: 'erro'; message: string }

/** Os 13 perfis oficiais + histórico da pessoa — rota Master-only do backend. */
export async function getPerfisEHistorico(
  participantId: string,
): Promise<{ perfis: PerfilMetanoiaOpcao[]; historico: HistoricoAtribuicao[] }> {
  const res = (await pb.send(
    '/backend/v1/pessoas/perfil-atribuicao/' + encodeURIComponent(participantId),
    { method: 'GET' },
  )) as { perfis: PerfilMetanoiaOpcao[]; historico: HistoricoAtribuicao[] }
  return res
}

/** Grava a atribuição (histórico + perfil vigente) pela rota Master-only. */
export async function atribuirPerfilMetanoia(
  payload: AtribuicaoPayload,
): Promise<AtribuicaoResultado> {
  try {
    const res = (await pb.send('/backend/v1/pessoas/perfil-atribuicao', {
      method: 'POST',
      body: payload,
    })) as { perfil: PerfilMetanoiaOpcao }
    return { kind: 'ok', perfil: res.perfil }
  } catch (err: unknown) {
    const e = err as { status?: number; message?: string; response?: { message?: string } }
    const status = e?.status
    const message = e?.response?.message || e?.message || 'Falha ao gravar a atribuição.'
    if (status === 401 || status === 403) {
      return { kind: 'negado', status, message }
    }
    if (status === 400 && /já é o perfil vigente/i.test(message)) {
      return { kind: 'duplicado', message }
    }
    return { kind: 'erro', message }
  }
}
