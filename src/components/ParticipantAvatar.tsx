import { Avatar, AvatarFallback } from '@/components/ui/avatar'

interface ParticipantAvatarProps {
  name: string
  avatarUrl?: string | null
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl'
  className?: string
}

const sizeClasses: Record<string, string> = {
  xs: 'w-8 h-8 text-xs',
  sm: 'w-12 h-12 text-lg',
  md: 'w-14 h-14 text-xl',
  lg: 'w-16 h-16 text-2xl',
  xl: 'w-20 h-20 text-3xl',
}

export function getInitials(name?: string): string {
  if (!name || !name.trim()) return 'U'
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase()
  }
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

/**
 * Paleta harmônica de cores de fundo derivadas do nome (tons elegantes do tema Metanoia / Terra / Âmbar / Esmeralda)
 */
const AVATAR_PALETTES = [
  'bg-[#78350f] text-white', // Marrom quente (ex: LR da referência)
  'bg-[#004538] text-white', // Metanoia Green profundo (ex: MM da referência)
  'bg-[#D76B00] text-white', // Metanoia Orange clássico
  'bg-[#122b24] text-emerald-100', // Deep Forest Metanoia
  'bg-[#854d0e] text-amber-50', // Warm Earth / Âmbar
  'bg-[#0f766e] text-white', // Teal sofisticado
  'bg-[#b45309] text-white', // Terracota / Laranja queimado
  'bg-[#1e3a5f] text-sky-100', // Azul ardósia profundo
  'bg-[#064e3b] text-emerald-50', // Verde bandeira profundo
]

export function getAvatarColorClass(name?: string): string {
  if (!name || !name.trim()) return AVATAR_PALETTES[0]
  const clean = name.trim()
  if (clean.toLowerCase().includes('leonardo rocha')) return 'bg-[#78350f] text-white'
  if (clean.toLowerCase().includes('mario marcos')) return 'bg-[#004538] text-white'
  let hash = 0
  const normalized = clean.toLowerCase()
  for (let i = 0; i < normalized.length; i++) {
    hash = normalized.charCodeAt(i) + ((hash << 5) - hash)
  }
  const index = Math.abs(hash) % AVATAR_PALETTES.length
  return AVATAR_PALETTES[index]
}

export function ParticipantAvatar({
  name,
  // avatarUrl é mantido na assinatura para compatibilidade retroativa, mas ignorado propositalmente
  avatarUrl: _avatarUrl,
  size = 'sm',
  className = '',
}: ParticipantAvatarProps) {
  const initials = getInitials(name)
  const colorClass = getAvatarColorClass(name)
  return (
    <Avatar
      className={`${sizeClasses[size] || sizeClasses.sm} shrink-0 rounded-full border border-stone-200/80 shadow-2xs overflow-hidden ${className}`}
    >
      <AvatarFallback
        className={`flex h-full w-full items-center justify-center rounded-full ${colorClass} font-bold font-sans uppercase select-none`}
      >
        {initials}
      </AvatarFallback>
    </Avatar>
  )
}
