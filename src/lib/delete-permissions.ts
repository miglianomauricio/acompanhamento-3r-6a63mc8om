export function canDeleteParticipant(
  user: any,
  participant: any,
  educatorProgramIds: string[] = [],
): boolean {
  if (!user) return false
  if (user.role === 'admin' || user.role === 'lider') return true
  if (user.role === 'educador') {
    if (educatorProgramIds.length > 0) {
      return educatorProgramIds.includes(participant?.program_id || '')
    }
    return participant?.educador_id === user.id
  }
  return false
}

export function canDeleteConversation(
  user: any,
  conversation: any,
  educatorProgramIds: string[] = [],
): boolean {
  if (!user) return false
  if (user.role === 'admin' || user.role === 'lider') return true
  if (user.role === 'educador') {
    if (educatorProgramIds.length > 0) {
      const programId = conversation?.expand?.participant_id?.program_id
      return educatorProgramIds.includes(programId || '')
    }
    return conversation?.expand?.participant_id?.educador_id === user.id
  }
  return false
}

export function canDeleteCommitment(
  user: any,
  commitment: any,
  educatorProgramIds: string[] = [],
): boolean {
  if (!user) return false
  if (user.role === 'admin' || user.role === 'lider') return true
  if (user.role === 'educador') {
    if (educatorProgramIds.length > 0) {
      const programId = commitment?.expand?.participant_id?.program_id
      return educatorProgramIds.includes(programId || '')
    }
    return commitment?.expand?.participant_id?.educador_id === user.id
  }
  return false
}
