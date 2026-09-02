export function canEditParticipant(
  user: any,
  _participant?: any,
  _educatorProgramIds: string[] = [],
): boolean {
  if (!user) return false
  if (user.role === 'admin' || user.role === 'educador') return true
  return false
}

export function canDeleteParticipant(
  user: any,
  _participant?: any,
  _educatorProgramIds: string[] = [],
): boolean {
  if (!user) return false
  if (user.role === 'admin' || user.role === 'educador') return true
  return false
}

export function canDeleteConversation(
  user: any,
  _conversationOrParticipant?: any,
  _educatorProgramIds: string[] = [],
): boolean {
  if (!user) return false
  if (user.role === 'admin' || user.role === 'educador') return true
  return false
}

export function canDeleteDiscovery(
  user: any,
  _discoveryOrParticipant?: any,
  _educatorProgramIds: string[] = [],
): boolean {
  if (!user) return false
  if (user.role === 'admin' || user.role === 'educador') return true
  return false
}

export function canDeleteCommitment(
  user: any,
  _commitment?: any,
  _educatorProgramIds: string[] = [],
): boolean {
  if (!user) return false
  if (user.role === 'admin' || user.role === 'educador') return true
  return false
}
