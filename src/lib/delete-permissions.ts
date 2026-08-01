export function canDeleteParticipant(user: any, participant: any): boolean {
  if (!user) return false
  if (user.role === 'admin' || user.role === 'lider') return true
  if (user.role === 'educador') return participant?.educador_id === user.id
  return false
}

export function canDeleteConversation(user: any, conversation: any): boolean {
  if (!user) return false
  if (user.role === 'admin' || user.role === 'lider') return true
  if (user.role === 'educador') {
    return conversation?.expand?.participant_id?.educador_id === user.id
  }
  return false
}

export function canDeleteCommitment(user: any, commitment: any): boolean {
  if (!user) return false
  if (user.role === 'admin' || user.role === 'lider') return true
  if (user.role === 'educador') {
    return commitment?.expand?.participant_id?.educador_id === user.id
  }
  return false
}
