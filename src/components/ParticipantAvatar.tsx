import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'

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

function getInitials(name?: string): string {
  if (!name || !name.trim()) return 'U'
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase()
  }
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

export function ParticipantAvatar({
  name,
  avatarUrl,
  size = 'sm',
  className = '',
}: ParticipantAvatarProps) {
  const initials = getInitials(name)
  return (
    <Avatar
      className={`${sizeClasses[size] || sizeClasses.sm} shrink-0 rounded-full border border-stone-200/80 shadow-2xs overflow-hidden ${className}`}
    >
      {avatarUrl ? (
        <AvatarImage
          src={avatarUrl}
          alt={name || 'Avatar'}
          className="aspect-square h-full w-full object-cover object-center"
        />
      ) : null}
      <AvatarFallback className="flex h-full w-full items-center justify-center rounded-full bg-primary/10 text-primary font-bold uppercase select-none">
        {initials}
      </AvatarFallback>
    </Avatar>
  )
}
