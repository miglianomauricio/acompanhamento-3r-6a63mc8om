import { ParticipantAvatar } from '@/components/ParticipantAvatar'
import { ProgramName } from '@/components/ProgramName'
import { isAltaPotenciaProgram } from '@/lib/program-utils'
import type { ReportParticipant } from '@/services/reports'
import {
  Building,
  Briefcase,
  GraduationCap,
  Calendar,
  Sparkles,
  Award,
  Clock,
  Compass,
} from 'lucide-react'
import { format } from 'date-fns'

interface ReportCoverProps {
  participant: ReportParticipant
  avatarUrl: string | null
  periodRange: string
  generationDate: string
  completedConversationsCount: number
}

const STAGE_LABELS: Record<string, string> = {
  sem_aplicacao: 'Sem Aplicação',
  consciencia: 'Consciência',
  escolha: 'Escolha',
  experimentacao: 'Experimentação',
  realizacao: 'Realização',
  impacto: 'Impacto',
  evidencia: 'Evidência',
  expansao: 'Expansão',
}

export function ReportCover({
  participant,
  avatarUrl,
  periodRange,
  generationDate,
  completedConversationsCount,
}: ReportCoverProps) {
  const isAltaPotencia = isAltaPotenciaProgram(participant.program_name)
  const isRiquezas = (participant.program_name || '').toLowerCase().includes('riquezas')

  return (
    <section className="report-cover-page relative w-full rounded-3xl overflow-hidden text-white shadow-xl print:shadow-none print:rounded-none min-h-[640px] sm:min-h-[720px] print:min-h-[960px] flex flex-col justify-between p-8 sm:p-12 print:p-14 bg-gradient-to-br from-[#00342a] via-[#004538] to-[#122b24] print-preserve-colors break-inside-avoid print-page-break-after">
      {/* Decorative background ambient effects */}
      <div className="absolute top-0 right-0 w-96 h-96 bg-metanoia-orange-500/15 rounded-full blur-3xl pointer-events-none -mr-20 -mt-20 print:opacity-40" />
      <div className="absolute bottom-0 left-0 w-80 h-80 bg-metanoia-green-400/20 rounded-full blur-2xl pointer-events-none -ml-20 -mb-20 print:opacity-40" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-white/5 via-transparent to-black/30 pointer-events-none" />

      {/* Top Header Section */}
      <div className="relative z-10 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-6 border-b border-white/15 pb-8">
        {/* Brand Logo & Name */}
        <div className="space-y-1">
          <div className="flex items-center gap-3">
            <span className="font-serif text-3xl sm:text-4xl font-bold tracking-tight text-white lowercase">
              metanoia
            </span>
            <span className="w-1.5 h-1.5 rounded-full bg-metanoia-orange-500 inline-block" />
            <span className="text-xs sm:text-sm font-semibold uppercase tracking-widest text-emerald-200/90 font-mono">
              Acompanhamento 3R
            </span>
          </div>
          <p className="text-xs text-white/70 max-w-sm">
            Educação para Realizações & Resultados • Metodologia Prosa & 3R
          </p>
        </div>

        {/* Program Badge Official Color */}
        {participant.program_name && (
          <div className="shrink-0">
            <div
              className={`px-4 py-2 rounded-xl border backdrop-blur-md shadow-sm flex items-center gap-2 ${
                isAltaPotencia
                  ? 'bg-emerald-950/70 border-emerald-400/40 text-emerald-200'
                  : isRiquezas
                    ? 'bg-amber-950/70 border-amber-400/40 text-amber-200'
                    : 'bg-white/10 border-white/20 text-white'
              }`}
            >
              <Award className="w-4 h-4 text-metanoia-orange-400 shrink-0" />
              <div className="flex flex-col text-left">
                <span className="text-[10px] uppercase tracking-wider text-white/60 font-semibold">
                  Programa Oficial
                </span>
                <span className="font-serif font-bold text-sm tracking-wide">
                  <ProgramName name={participant.program_name} />
                </span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Center Body: Title & Participant Hero */}
      <div className="relative z-10 my-8 sm:my-12 space-y-8">
        {/* Document Title Tag */}
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-metanoia-orange-500/25 border border-metanoia-orange-400/40 text-amber-200 text-xs font-semibold tracking-wider uppercase">
            <Sparkles className="w-3.5 h-3.5 text-metanoia-orange-400" />
            Documento de Desenvolvimento
          </div>
          <h1 className="text-3xl sm:text-5xl font-serif font-bold tracking-tight text-white leading-tight">
            Relatório de Jornada
          </h1>
          <p className="text-sm sm:text-base text-white/80 max-w-2xl font-light leading-relaxed">
            Consolidação do percurso executivo, sínteses reflexivas, evolução da autopercepção e
            compromissos transformadores da liderança.
          </p>
        </div>

        {/* Participant Big Hero Card */}
        <div className="bg-white/10 backdrop-blur-md rounded-2xl p-6 sm:p-8 border border-white/20 shadow-lg flex flex-col md:flex-row items-center md:items-start gap-6 sm:gap-8">
          <div className="relative shrink-0">
            <ParticipantAvatar
              name={participant.name}
              avatarUrl={avatarUrl}
              size="lg"
              className="w-24 h-24 sm:w-28 sm:h-28 text-3xl font-serif border-4 border-white/30 shadow-md ring-4 ring-metanoia-orange-500/40"
            />
            {participant.status === 'ativo' && (
              <span
                className="absolute bottom-1 right-1 w-5 h-5 rounded-full bg-emerald-400 border-2 border-[#004538] shadow-xs"
                title="Status: Ativo"
              />
            )}
          </div>

          <div className="flex-1 text-center md:text-left space-y-3">
            <div>
              <span className="text-[11px] font-semibold uppercase tracking-widest text-emerald-300 font-mono">
                Participante
              </span>
              <h2 className="text-2xl sm:text-3xl lg:text-4xl font-serif font-bold text-white tracking-tight">
                {participant.name}
              </h2>
            </div>

            <div className="flex flex-wrap items-center justify-center md:justify-start gap-x-4 gap-y-2 text-white/90 text-sm">
              {participant.role && (
                <span className="flex items-center gap-1.5 font-medium">
                  <Briefcase className="w-4 h-4 text-metanoia-orange-400 shrink-0" />
                  {participant.role}
                </span>
              )}
              {participant.role && participant.company && (
                <span className="text-white/40 hidden sm:inline">•</span>
              )}
              {participant.company && (
                <span className="flex items-center gap-1.5 font-medium text-white/95">
                  <Building className="w-4 h-4 text-metanoia-orange-400 shrink-0" />
                  {participant.company}
                </span>
              )}
              {participant.team && (
                <>
                  <span className="text-white/40 hidden sm:inline">•</span>
                  <span className="text-xs text-white/75 bg-white/10 px-2 py-0.5 rounded-md">
                    Time: {participant.team}
                  </span>
                </>
              )}
            </div>

            {/* Stage badge preview */}
            {participant.stage && (
              <div className="pt-1 flex items-center justify-center md:justify-start gap-2">
                <span className="text-xs text-white/70 flex items-center gap-1">
                  <Compass className="w-3.5 h-3.5 text-metanoia-orange-400" /> Estágio atual:
                </span>
                <span className="text-xs font-semibold px-2.5 py-0.5 rounded-md bg-white/15 border border-white/20 text-white">
                  {STAGE_LABELS[participant.stage] || participant.stage}
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Footer Section: Metadata Details */}
      <div className="relative z-10 pt-6 border-t border-white/15">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-xs">
          {/* Educator */}
          <div className="bg-white/5 backdrop-blur-xs p-3.5 rounded-xl border border-white/10 space-y-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-300 flex items-center gap-1">
              <GraduationCap className="w-3.5 h-3.5 text-metanoia-orange-400" /> Educador Metanoia
            </span>
            <p className="font-semibold text-white truncate text-xs sm:text-sm">
              {participant.educador_name || 'Equipe Metanoia'}
            </p>
          </div>

          {/* Period of Journey */}
          <div className="bg-white/5 backdrop-blur-xs p-3.5 rounded-xl border border-white/10 space-y-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-300 flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-metanoia-orange-400" /> Período da Jornada
            </span>
            <p className="font-semibold text-white truncate text-xs sm:text-sm">{periodRange}</p>
          </div>

          {/* Conversations count */}
          <div className="bg-white/5 backdrop-blur-xs p-3.5 rounded-xl border border-white/10 space-y-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-300 flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-metanoia-orange-400" /> Encontros 3R
            </span>
            <p className="font-semibold text-white truncate text-xs sm:text-sm">
              {completedConversationsCount} encontro(s) realizado(s)
            </p>
          </div>

          {/* Generation Date */}
          <div className="bg-white/5 backdrop-blur-xs p-3.5 rounded-xl border border-white/10 space-y-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-300 flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5 text-metanoia-orange-400" /> Data de Emissão
            </span>
            <p className="font-semibold text-white truncate text-xs sm:text-sm">{generationDate}</p>
          </div>
        </div>

        {/* Small bottom confidential note */}
        <div className="mt-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-white/50">
          <span>Relatório confidencial • Metanoia Educação Executiva</span>
          <span>Acompanhamento Contínuo de Lideranças & Realizações</span>
        </div>
      </div>
    </section>
  )
}
