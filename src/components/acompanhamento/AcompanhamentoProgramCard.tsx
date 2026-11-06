import { Users, ChevronRight, ArrowRight, Compass } from 'lucide-react'
import { Link } from 'react-router-dom'
import { type Program } from '@/services/programs'
import { displayProgramName } from '@/lib/program-utils'

interface ProgramCardProps {
  program: Program
  count: number
}

export function AcompanhamentoProgramCard({ program, count }: ProgramCardProps) {
  return (
    <Link
      key={program.id}
      to={`/participants?program=${program.id}`}
      className="group relative flex flex-col justify-between rounded-xl border border-stone-200 bg-white p-5 shadow-sm hover:border-blue-300 hover:shadow-md transition-all"
    >
      <div>
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-800 font-bold group-hover:bg-blue-900 group-hover:text-white transition-colors">
              <Compass className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-serif font-bold text-emerald-950 text-base group-hover:text-blue-950">
                {displayProgramName(program.name)}
              </h3>
              <p className="text-xs text-stone-500 font-sans">{program.name}</p>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-stone-400 group-hover:text-blue-800 group-hover:translate-x-0.5 transition-all shrink-0 mt-1" />
        </div>

        {program.description && (
          <p className="text-xs text-stone-600 mt-3 line-clamp-2 leading-relaxed">
            {program.description}
          </p>
        )}
      </div>

      <div className="mt-4 pt-3 border-t border-stone-100 flex items-center justify-between text-xs">
        <span className="text-stone-500 flex items-center gap-1.5">
          <Users className="w-3.5 h-3.5 text-stone-400" />
          {count} {count === 1 ? 'líder vinculado' : 'líderes vinculados'}
        </span>
        <span className="font-semibold text-blue-900 group-hover:underline flex items-center gap-1">
          Ver participantes <ArrowRight className="w-3 h-3" />
        </span>
      </div>
    </Link>
  )
}
