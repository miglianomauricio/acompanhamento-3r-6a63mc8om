import { Shield, Sparkles } from 'lucide-react'

interface ReportFooterProps {
  participantName?: string
  programName?: string
  generationDate?: string
  className?: string
}

export function ReportFooter({
  participantName,
  programName,
  generationDate,
  className = '',
}: ReportFooterProps) {
  return (
    <footer
      className={`pt-6 border-t border-stone-200/90 text-stone-500 text-xs space-y-2 break-inside-avoid ${className}`}
    >
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 text-center sm:text-left">
        <div className="flex items-center gap-2">
          <span className="font-serif font-bold text-sm lowercase tracking-tight text-metanoia-green-800">
            metanoia
          </span>
          <span className="text-stone-300">•</span>
          <span className="font-semibold text-stone-700 text-xs">
            Acompanhamento 3R (Realizações, Resultados e Região de Lucro)
          </span>
        </div>

        <div className="flex items-center gap-2 text-[11px] text-stone-400 font-mono">
          {programName && <span>{programName}</span>}
          {programName && generationDate && <span>•</span>}
          {generationDate && <span>Emissão: {generationDate}</span>}
        </div>
      </div>

      <div className="flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-stone-400">
        <p className="flex items-center gap-1.5">
          <Shield className="w-3.5 h-3.5 text-metanoia-green-700/60" />
          Documento confidencial gerado para acompanhamento executivo e desenvolvimento de
          liderança.
        </p>
        {participantName && (
          <p className="font-medium text-stone-500 truncate max-w-xs">
            Participante: {participantName}
          </p>
        )}
      </div>
    </footer>
  )
}
