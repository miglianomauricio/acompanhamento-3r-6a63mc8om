import pb from '@/lib/pocketbase/client'

export interface ParticipantProgramRecord {
  id: string
  participant_id: string
  program_id: string
  educador_id?: string
  status?: 'ativo' | 'concluido' | 'pausado'
  data_inicio?: string
  created?: string
  updated?: string
  expand?: {
    program_id?: {
      id: string
      name: string
      description?: string
    }
    educador_id?: {
      id: string
      name: string
      email?: string
    }
    participant_id?: {
      id: string
      name: string
    }
  }
}

export const getParticipantPrograms = async (
  participantId?: string,
): Promise<ParticipantProgramRecord[]> => {
  const filter = participantId ? `participant_id = "${participantId}"` : ''
  return pb.collection('participant_programs').getFullList<ParticipantProgramRecord>({
    filter,
    sort: 'created',
    expand: 'program_id,educador_id',
  })
}

export const getAllParticipantPrograms = async (
  filter?: string,
): Promise<ParticipantProgramRecord[]> => {
  return pb.collection('participant_programs').getFullList<ParticipantProgramRecord>({
    filter: filter || '',
    sort: 'created',
    expand: 'program_id,educador_id',
  })
}

export const createParticipantProgram = async (
  data: Partial<ParticipantProgramRecord>,
): Promise<ParticipantProgramRecord> => {
  return pb.collection('participant_programs').create<ParticipantProgramRecord>(data)
}

export const updateParticipantProgram = async (
  id: string,
  data: Partial<ParticipantProgramRecord>,
): Promise<ParticipantProgramRecord> => {
  return pb.collection('participant_programs').update<ParticipantProgramRecord>(id, data)
}

export const deleteParticipantProgram = async (id: string): Promise<boolean> => {
  return pb.collection('participant_programs').delete(id)
}

/**
 * Sincroniza os programas de um cliente: cria novos, atualiza existentes ou remove desmarcados.
 * Garante que cada programa selecionado tenha educador_id próprio (ou fallback para o educador geral).
 */
export const syncParticipantPrograms = async (
  participantId: string,
  programs: Array<{
    program_id: string
    educador_id?: string
    status?: 'ativo' | 'concluido' | 'pausado'
    data_inicio?: string
  }>,
): Promise<void> => {
  const existing = await getParticipantPrograms(participantId)
  const existingByProgram = new Map<string, ParticipantProgramRecord>()
  existing.forEach((ep) => existingByProgram.set(ep.program_id, ep))

  const newProgramIds = new Set(programs.map((p) => p.program_id))

  // 1. Remover desmarcados
  for (const ep of existing) {
    if (!newProgramIds.has(ep.program_id)) {
      await deleteParticipantProgram(ep.id)
    }
  }

  // 2. Adicionar ou atualizar
  for (const item of programs) {
    const existingRec = existingByProgram.get(item.program_id)
    if (existingRec) {
      // Atualizar educador_id / status se mudou
      if (
        (item.educador_id !== undefined && item.educador_id !== existingRec.educador_id) ||
        (item.status && item.status !== existingRec.status)
      ) {
        await updateParticipantProgram(existingRec.id, {
          educador_id: item.educador_id || undefined,
          status: item.status || existingRec.status || 'ativo',
        })
      }
    } else {
      await createParticipantProgram({
        participant_id: participantId,
        program_id: item.program_id,
        educador_id: item.educador_id || undefined,
        status: item.status || 'ativo',
        data_inicio: item.data_inicio || new Date().toISOString().slice(0, 10),
      })
    }
  }
}
