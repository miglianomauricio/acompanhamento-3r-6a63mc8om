import { Users, ChevronRight, ArrowRight, Building2, Compass } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Badge } from '@/components/ui/badge'
import { ParticipantAvatar } from '@/components/ParticipantAvatar'

export interface AcompanhamentoPersonItem {
  id: string
  name: string
  email: string
  role?: string
  company?: string
  company_id?: string
  program_id?: string
  programName?: string
  isParticipant: boolean
  participantId?: string
  userId?: string
  // Dados para filtros combináveis da Frente C
  programIds?: string[]
  cohortIds?: string[]
  years?: string[]
  status?: string // 'ativo' | 'inativo' | 'concluido' | etc.
  statuses?: string[]
}

interface PersonCardProps {
  person: AcompanhamentoPersonItem
}

export function AcompanhamentoPersonCard({ person }: PersonCardProps) {
  const targetUrl = person.participantId
    ? `/mesa/pessoa/${person.participantId}`
    : `/usuarios/${person.userId}`

  return (
    <Link
      to={targetUrl}
      className="group relative flex flex-col justify-between rounded-xl border border-stone-200 bg-white p-4 shadow-sm hover:border-amber-300 hover:shadow-md transition-all"
    >
      <div>
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <ParticipantAvatar name={person.name} size="sm" />
            <div>
              <h3 className="font-semibold text-emerald-950 text-sm group-hover:text-amber-900 line-clamp-1">
                {person.name}
              </h3>
              <p className="text-xs text-stone-500 line-clamp-1">{person.role}</p>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-stone-400 group-hover:text-amber-800 group-hover:translate-x-0.5 transition-all shrink-0 mt-1" />
        </div>

        <div className="mt-3 space-y-1 text-xs">
          {person.company && (
            <div className="flex items-center gap-1.5 text-stone-600 line-clamp-1">
              <Building2 className="w-3.5 h-3.5 text-stone-400 shrink-0" />
              <span className="truncate">{person.company}</span>
            </div>
          )}
          {person.programName && (
            <div className="flex items-center gap-1.5 text-emerald-800 line-clamp-1 font-medium">
              <Compass className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
              <span className="truncate">{person.programName}</span>
            </div>
          )}
        </div>
      </div>

      <div className="mt-4 pt-3 border-t border-stone-100 flex items-center justify-between text-xs">
        <Badge
          variant="secondary"
          className={
            person.isParticipant
              ? 'bg-emerald-50 text-emerald-800 border-emerald-100 text-[10px]'
              : 'bg-stone-100 text-stone-600 text-[10px]'
          }
        >
          {person.isParticipant ? 'Cliente ativo' : 'Usuário'}
        </Badge>

        <div className="flex items-center gap-2">
          {person.participantId && (
            <Link
              to={`/participants/${person.participantId}`}
              onClick={(e) => e.stopPropagation()}
              className="text-[11px] text-stone-500 hover:text-stone-800 hover:underline px-1 py-0.5 rounded"
              title="Editar cadastro existente"
            >
              Editar cadastro
            </Link>
          )}
          <span className="font-semibold text-amber-900 group-hover:underline flex items-center gap-1">
            Mesa do Líder <ArrowRight className="w-3 h-3" />
          </span>
        </div>
      </div>
    </Link>
  )
}
