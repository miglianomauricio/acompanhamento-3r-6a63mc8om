export function canDeleteParticipant(
  user: any,
  participant: any,
  educatorProgramIds: string[] = [],
): boolean {
  if (!user) return false
  if (user.role === 'admin' || user.role === 'lider' || user.role === 'educador') return true
  return false
}

export function canDeleteConversation(
  user: any,
  conversation: any,
  educatorProgramIds: string[] = [],
): boolean {
  if (!user) return false
  if (user.role === 'admin' || user.role === 'lider' || user.role === 'educador') return true
  return false
}

export function canDeleteCommitment(
  user: any,
  commitment: any,
  educatorProgramIds: string[] = [],
): boolean {
  if (!user) return false
  if (user.role === 'admin' || user.role === 'lider' || user.role === 'educador') return true
  return false
}
