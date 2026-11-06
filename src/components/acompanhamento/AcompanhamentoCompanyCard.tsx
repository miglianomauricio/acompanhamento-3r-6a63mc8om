import { Building2, Users, ChevronRight, ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { type CompanyRecord } from '@/services/companies'

interface CompanyCardProps {
  company: CompanyRecord
  count: number
}

export function AcompanhamentoCompanyCard({ company, count }: CompanyCardProps) {
  return (
    <Link
      to={`/mesa/empresa/${company.id}`}
      className="group block p-4 rounded-xl border border-border/70 hover:border-metanoia-primary/40 bg-card hover:bg-metanoia-primary/5 transition-colors"
    >
      {' '}
      <div>
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-800 font-bold group-hover:bg-emerald-900 group-hover:text-white transition-colors">
              <Building2 className="h-4 w-4" />
            </div>
            <div>
              <h3 className="font-semibold text-emerald-950 text-sm group-hover:text-emerald-800 line-clamp-1">
                {company.name}
              </h3>
              {company.razao_social && (
                <p className="text-xs text-stone-500 line-clamp-1">{company.razao_social}</p>
              )}
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-stone-400 group-hover:text-emerald-800 group-hover:translate-x-0.5 transition-all shrink-0 mt-1" />
        </div>

        {company.contact && (
          <p className="text-xs text-stone-600 mt-3 line-clamp-1">
            <span className="text-stone-400 font-medium">Contato:</span> {company.contact}
          </p>
        )}
      </div>
      <div className="mt-4 pt-3 border-t border-stone-100 flex items-center justify-between text-xs">
        <span className="text-stone-500 flex items-center gap-1.5">
          <Users className="w-3.5 h-3.5 text-stone-400" />
          {count} {count === 1 ? 'membro' : 'membros'}
        </span>
        <span className="font-semibold text-emerald-800 group-hover:underline flex items-center gap-1">
          Ver obra <ArrowRight className="w-3 h-3" />
        </span>
      </div>
    </Link>
  )
}
