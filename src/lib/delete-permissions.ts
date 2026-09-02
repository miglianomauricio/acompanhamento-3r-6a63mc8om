export function canEditParticipant(
  user: any,
  participant: any,
  educatorProgramIds: string[] = [],
): boolean {
  if (!user) return false
  if (user.role === 'admin') return true
  if (user.role === 'educador') {
    const progId = participant?.program_id || participant?.expand?.program_id?.id
    return !!progId && educatorProgramIds.includes(progId)
  }
  return false
}

export function canDeleteParticipant(
  user: any,
  participant: any,
  educatorProgramIds: string[] = [],
): boolean {
  if (!user) return false
  if (user.role === 'admin') return true
  if (user.role === 'educador') {
    const progId = participant?.program_id || participant?.expand?.program_id?.id
    return !!progId && educatorProgramIds.includes(progId)
  }
  return false
}

export function canDeleteConversation(
  user: any,
  conversationOrParticipant: any,
  educatorProgramIds: string[] = [],
): boolean {
  if (!user) return false
  if (user.role === 'admin') return true
  if (user.role === 'educador') {
    const progId =
      conversationOrParticipant?.program_id ||
      conversationOrParticipant?.expand?.program_id?.id ||
      conversationOrParticipant?.expand?.participant_id?.program_id ||
      conversationOrParticipant?.expand?.participant_id?.expand?.program_id?.id
    return !!progId && educatorProgramIds.includes(progId)
  }
  return false
}

export function canDeleteCommitment(
  user: any,
  commitment: any,
  educatorProgramIds: string[] = [],
): boolean {
  if (!user) return false
  if (user.role === 'admin') return true
  if (user.role === 'educador') {
    const progId = commitment?.expand?.participant_id?.program_id || commitment?.program_id
    return !progId || educatorProgramIds.includes(progId)
  }
  return false
}
