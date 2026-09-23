import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ArrowLeft, Cake, Mail, Phone, Plus, Sparkles, Activity } from 'lucide-react'
import { ParticipantAvatar } from '@/components/ParticipantAvatar'
import { ProgramBadge } from '@/components/ProgramName'
import { extractDate } from '@/lib/date-utils'
import { formatPhoneBR } from '@/lib/phone-utils'
import { formatRelativeActivity } from '@/lib/activity-utils'
import {
  getParticipantPrograms,
  type ParticipantProgramRecord,
} from '@/services/participant-programs'

export interface ClientContextParticipant {
  id: string
  name: string
  status?: string
  role?: string
  company?: string
  birth_date?: string | null
  celular?: string | null
  email?: string | null
  last_active_at?: string | null
  avatar?: string | null
  program_name?: string | null
  programs?: Array<{ id: string; name: string }> | null
  expand?: {
    program_id?: {
      id?: string
      name?: string
    } | null
    [key: string]: any
  } | null
  [key: string]: any
}

interface ClientContextCardProps {
  participant: ClientContextParticipant
  /** Optional custom back link destination (defaults to /conversations) */
  backTo?: string
  /** Optional custom back button label (defaults to "Lista de Conversas") */
  backLabel?: string
  /** Extra class names for outer container */
  className?: string
}

function formatBirthDate(rawDate?: string | null): string | null {
  if (!rawDate) return null
  const ymd = extractDate(rawDate)
  if (!ymd || ymd.length < 10) return null
  const [year, month, day] = ymd.split('-')
  if (!year || !month || !day) return null
  return `${day}/${month}/${year}`
}

export function ClientContextCard({
  participant,
  backTo = '/conversations',
  backLabel = 'Lista de Conversas',
  className = '',
}: ClientContextCardProps) {
  const [participantPrograms, setParticipantPrograms] = useState<ParticipantProgramRecord[]>([])

  useEffect(() => {
    let cancelled = false
    if (participant?.id) {
      getParticipantPrograms(participant.id)
        .then((list) => {
          if (!cancelled) setParticipantPrograms(list)
        })
        .catch(() => {})
    }
    return () => {
      cancelled = true
    }
  }, [participant?.id])

  // Lista consolidada de nomes de programas para os chips
  const programsList: Array<{ id: string; name: string }> = []
  if (participantPrograms.length > 0) {
    participantPrograms.forEach((pp) => {
      if (pp.expand?.program_id?.name) {
        programsList.push({
          id: pp.program_id,
          name: pp.expand.program_id.name,
        })
      }
    })
  } else if (participant.programs && participant.programs.length > 0) {
    programsList.push(...participant.programs)
  } else {
    const singleName = participant.expand?.program_id?.name || participant.program_name
    if (singleName) {
      programsList.push({ id: participant.program_id || 'single', name: singleName })
    }
  }

  const birthDateFormatted = formatBirthDate(participant.birth_date)
  const phoneFormatted = participant.celular ? formatPhoneBR(participant.celular) : null
  const relativeActivity = formatRelativeActivity(participant.last_active_at)

  // Build professional info segments: Role, Company
  const professionalSegments: Array<{ key: string; node: React.ReactNode }> = []

  if (participant.role?.trim()) {
    professionalSegments.push({
      key: 'role',
      node: <span>{participant.role.trim()}</span>,
    })
  }

  if (participant.company?.trim()) {
    professionalSegments.push({
      key: 'company',
      node: <span>{participant.company.trim()}</span>,
    })
  }

  const isAtivo = !participant.status || participant.status === 'ativo'
  const isConcluido = participant.status === 'concluido'

  return (
    <div
      className={`bg-white p-6 rounded-xl border shadow-sm flex flex-col md:flex-row gap-6 justify-between items-start md:items-center ${className}`}
    >
      {/* Left side: Avatar + info */}
      <div className="flex items-center gap-5 min-w-0">
        <ParticipantAvatar name={participant.name} size="lg" />
        <div className="min-w-0">
          {/* Name + Status Badge */}
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-2xl sm:text-3xl font-serif font-bold text-gray-900 leading-tight">
              {participant.name}
            </h1>
            <Badge
              variant="outline"
              className={
                isAtivo
                  ? 'border-metanoia-green-300 bg-metanoia-green-50 text-metanoia-green-800'
                  : isConcluido
                    ? 'border-blue-300 bg-blue-50 text-blue-700'
                    : 'border-stone-300 bg-stone-50 text-stone-700'
              }
            >
              {isAtivo ? 'Ativo' : isConcluido ? 'Concluído' : 'Pausado'}
            </Badge>
          </div>
          {/* Professional info: [Role] • [Company] */}
          {professionalSegments.length > 0 ? (
            <p className="text-muted-foreground mt-0.5 text-sm sm:text-base flex items-center flex-wrap gap-x-1.5">
              {professionalSegments.map((seg, idx) => (
                <span key={seg.key} className="inline-flex items-center">
                  {idx > 0 && <span className="mr-1.5 text-stone-400">•</span>}
                  {seg.node}
                </span>
              ))}
            </p>
          ) : (
            <p className="text-muted-foreground mt-0.5 text-sm sm:text-base">Cliente</p>
          )}
          {/* Chips coloridos listando TODOS os programas da pessoa */}
          {programsList.length > 0 && (
            <div className="flex items-center gap-1.5 flex-wrap mt-2">
              {programsList.map((prog) => (
                <ProgramBadge key={prog.id} name={prog.name} size="sm" />
              ))}
            </div>
          )}
          {/* Personal info icons row: Birth date, Phone, Email, Last Active */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground mt-2">
            {birthDateFormatted && (
              <span className="inline-flex items-center gap-1.5">
                <Cake className="w-3.5 h-3.5 text-primary shrink-0" />
                <span>{birthDateFormatted}</span>
              </span>
            )}
            {phoneFormatted && (
              <span className="inline-flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5 text-primary shrink-0" />
                <span>{phoneFormatted}</span>
              </span>
            )}
            {participant.email && (
              <span className="inline-flex items-center gap-1.5 break-all">
                <Mail className="w-3.5 h-3.5 text-primary shrink-0" />
                <span>{participant.email}</span>
              </span>
            )}
            {relativeActivity && (
              <span className="inline-flex items-center gap-1.5 text-emerald-700 font-medium">
                <Activity className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>Última atividade: {relativeActivity}</span>
              </span>
            )}
          </div>{' '}
        </div>
      </div>

      {/* Right side: Action buttons */}
      <div className="flex flex-wrap gap-2 sm:gap-3 w-full md:w-auto justify-start md:justify-end shrink-0">
        <Button variant="outline" size="sm" asChild>
          <Link to={backTo}>
            <ArrowLeft className="w-4 h-4 mr-1.5" /> {backLabel}
          </Link>
        </Button>
        <Button size="sm" asChild className="bg-primary hover:bg-primary/90 text-white">
          <Link to={`/conversations/discoveries/new?participant=${participant.id}`}>
            <Sparkles className="w-4 h-4 mr-1.5 text-metanoia-orange-500" /> Novas Descobertas
          </Link>
        </Button>
        <Button size="sm" asChild className="bg-primary hover:bg-primary/90 text-white">
          <Link to={`/conversations/new?participant=${participant.id}`}>
            <Plus className="w-4 h-4 mr-1.5" /> Adicionar Conversa
          </Link>
        </Button>
      </div>
    </div>
  )
}
