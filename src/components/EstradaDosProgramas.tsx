import { useState, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog'
import { ScrollArea } from '@/components/ui/scroll-area'
import { AltaPotenciaSpeedometer } from '@/components/AltaPotenciaSpeedometer'
import { ParticipantAvatar } from '@/components/ParticipantAvatar'
import { ProgramBadge } from '@/components/ProgramName'
import pb from '@/lib/pocketbase/client'
import {
  Milestone,
  Users,
  Building2,
  ChevronRight,
  TrendingUp,
  MapPin,
  ExternalLink,
  Info,
  Gauge,
  Sparkles,
} from 'lucide-react'

export interface ProgramInfo {
  id: string
  name: string
  description?: string
}

export interface ParticipantInfo {
  id: string
  name: string
  company?: string
  program_id?: string
  avatar?: string
  role?: string
  status?: string
}

export interface ParticipantProgramLink {
  id: string
  participant_id: string
  program_id: string
  status?: string
}

export interface ConversationInfo {
  id: string
  participant_id: string
  self_perception_index?: number | null
  program_id?: string
  date?: string
  expand?: {
    participant_id?: {
      id: string
      name: string
      company?: string
    }
  }
}

interface EstradaDosProgramasProps {
  programs: ProgramInfo[]
  participants: ParticipantInfo[]
  participantPrograms: ParticipantProgramLink[]
  conversations: ConversationInfo[]
  loading?: boolean
}

// 5 checkpoints em sequência diagonal: do canto inferior esquerdo ao canto superior direito:
// 1. Sing
// 2. Alta Potência
// 3. Riquezas
// 4. Devir
// 5. Maestria
interface CheckpointDefinition {
  key: string
  displayName: string
  matchKeywords: string[]
  level: number // 1 (início / canto inferior esquerdo) a 5 (topo / canto superior direito)
  subtitle: string
  badgeVariantClass: string
}

const CHECKPOINTS_CONFIG: CheckpointDefinition[] = [
  {
    key: 'sing',
    displayName: 'Sing',
    matchKeywords: ['sing'],
    level: 1,
    subtitle: 'O despertar da singularidade',
    badgeVariantClass: 'bg-purple-50 text-purple-800 border-purple-200',
  },
  {
    key: 'alta-potencia',
    displayName: 'Alta Potência',
    matchKeywords: ['alta potência', 'alta potencia'],
    level: 2,
    subtitle: 'Aceleração e performance',
    badgeVariantClass: 'bg-metanoia-green-50 text-metanoia-green-800 border-metanoia-green-200',
  },
  {
    key: 'riquezas',
    displayName: 'Riquezas',
    matchKeywords: ['riquezas'],
    level: 3,
    subtitle: 'Prosperidade e consistência',
    badgeVariantClass: 'bg-metanoia-orange-50 text-metanoia-orange-700 border-metanoia-orange-200',
  },
  {
    key: 'devir',
    displayName: 'Devir',
    matchKeywords: ['devir', 'já é'],
    level: 4,
    subtitle: 'Transformação contínua',
    badgeVariantClass: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  {
    key: 'maestria',
    displayName: 'Maestria',
    matchKeywords: ['maestria'],
    level: 5,
    subtitle: 'Excelência e legado',
    badgeVariantClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  },
]

export function EstradaDosProgramas({
  programs,
  participants,
  participantPrograms,
  conversations,
  loading = false,
}: EstradaDosProgramasProps) {
  const [selectedCheckpoint, setSelectedCheckpoint] = useState<CheckpointDefinition | null>(null)

  // Map participant programs and legacy links + perception statistics
  const { checkpointDataMap } = useMemo(() => {
    // Map participant ID to ParticipantInfo
    const partMap = new Map<string, ParticipantInfo>()
    participants.forEach((p) => partMap.set(p.id, p))

    // Build data for each of the 5 checkpoints
    const checkpointMap = new Map<
      string,
      {
        checkpoint: CheckpointDefinition
        programRecord?: ProgramInfo
        participantsList: ParticipantInfo[]
        hasData: boolean
        avgScore: number | null
        bestScore: number | null
        bestParticipant: string | null
        bestParticipantsAll: string[]
        worstScore: number | null
        worstParticipant: string | null
        worstParticipantsAll: string[]
        evaluatedCount: number
        isAltaPotencia: boolean
      }
    >()

    CHECKPOINTS_CONFIG.forEach((cp) => {
      // Find matching program in programs collection
      const matchedProgram = programs.find((p) => {
        const lower = (p.name || '').toLowerCase()
        return cp.matchKeywords.some((k) => lower.includes(k))
      })

      const matchedProgramId = matchedProgram?.id

      // Find participants belonging to this checkpoint
      const enrolledParticipantIds = new Set<string>()

      if (matchedProgramId) {
        // 1. Through participant_programs relation
        participantPrograms.forEach((pp) => {
          if (pp.program_id === matchedProgramId && pp.participant_id) {
            enrolledParticipantIds.add(pp.participant_id)
          }
        })

        // 2. Through legacy participants.program_id
        participants.forEach((p) => {
          if (p.program_id === matchedProgramId) {
            enrolledParticipantIds.add(p.id)
          }
        })
      } else {
        // Fallback matching by participant's program name if program id isn't bound yet
        participants.forEach((p) => {
          const legacyProg = programs.find((prog) => prog.id === p.program_id)
          if (legacyProg) {
            const lower = legacyProg.name.toLowerCase()
            if (cp.matchKeywords.some((k) => lower.includes(k))) {
              enrolledParticipantIds.add(p.id)
            }
          }
        })
      }

      const enrolledList = Array.from(enrolledParticipantIds)
        .map((id) => partMap.get(id))
        .filter((p): p is ParticipantInfo => !!p)
        .sort((a, b) => a.name.localeCompare(b.name))

      // Compute perception progress statistics for this specific program:
      // Match conversations belonging to this program:
      // A conversation belongs to this checkpoint if:
      // 1. It directly has c.program_id === matchedProgramId, OR
      // 2. The participant belongs to enrolledParticipantIds (and conversation's program_id is empty or matches)
      const validConversations = conversations.filter((c) => {
        const pId = c.participant_id || c.expand?.participant_id?.id
        const hasValidScore =
          typeof c.self_perception_index === 'number' &&
          !isNaN(c.self_perception_index) &&
          c.self_perception_index >= 0

        if (!hasValidScore) return false

        if (matchedProgramId && c.program_id === matchedProgramId) {
          return true
        }

        // If c.program_id is not set, associate via participant enrollment
        if (!c.program_id && pId && enrolledParticipantIds.has(pId)) {
          return true
        }

        return false
      })

      const isAltaPotencia = cp.matchKeywords.some((k) => k.includes('alta'))

      if (validConversations.length === 0) {
        checkpointMap.set(cp.key, {
          checkpoint: cp,
          programRecord: matchedProgram,
          participantsList: enrolledList,
          hasData: false,
          avgScore: null,
          bestScore: null,
          bestParticipant: null,
          bestParticipantsAll: [],
          worstScore: null,
          worstParticipant: null,
          worstParticipantsAll: [],
          evaluatedCount: 0,
          isAltaPotencia,
        })
        return
      }

      const scores = validConversations.map((c) => {
        const pId = c.participant_id || c.expand?.participant_id?.id || ''
        const participant = partMap.get(pId) || c.expand?.participant_id
        const pName = participant?.name || 'Participante'
        return {
          id: pId,
          name: pName,
          score: c.self_perception_index as number,
          date: c.date,
        }
      })

      let maxScore = -Infinity
      let minScore = Infinity
      let totalScore = 0

      scores.forEach((s) => {
        if (s.score > maxScore) maxScore = s.score
        if (s.score < minScore) minScore = s.score
        totalScore += s.score
      })

      const avg = totalScore / scores.length

      const bestNamesSet = new Set<string>()
      scores.filter((s) => s.score === maxScore).forEach((s) => bestNamesSet.add(s.name))
      const bestParticipants = Array.from(bestNamesSet)

      const worstNamesSet = new Set<string>()
      scores.filter((s) => s.score === minScore).forEach((s) => worstNamesSet.add(s.name))
      const worstParticipants = Array.from(worstNamesSet)

      const formatNames = (names: string[]) => {
        if (names.length === 0) return null
        if (names.length === 1) return names[0]
        if (names.length === 2) return `${names[0]} e ${names[1]}`
        return `${names[0]}, ${names[1]} (+${names.length - 2})`
      }

      checkpointMap.set(cp.key, {
        checkpoint: cp,
        programRecord: matchedProgram,
        participantsList: enrolledList,
        hasData: true,
        avgScore: avg,
        bestScore: maxScore,
        bestParticipant: formatNames(bestParticipants),
        bestParticipantsAll: bestParticipants,
        worstScore: minScore,
        worstParticipant: formatNames(worstParticipants),
        worstParticipantsAll: worstParticipants,
        evaluatedCount: scores.length,
        isAltaPotencia,
      })
    })

    return { checkpointDataMap: checkpointMap }
  }, [programs, participants, participantPrograms, conversations])

  // Selected checkpoint details for dialog
  const activeData = selectedCheckpoint ? checkpointDataMap.get(selectedCheckpoint.key) : null

  // Coordenadas dos checkpoints posicionados na linha central da estrada sinuosa diagonal:
  // A estrada nasce em x=80, y=700 (canto inferior esquerdo), serpenteia diagonalmente,
  // passa pelos 5 checkpoints:
  // 1. Sing: x = 180, y = 570
  // 2. Alta Potência: x = 330, y = 450
  // 3. Riquezas: x = 485, y = 335
  // 4. Devir: x = 640, y = 225
  // 5. Maestria: x = 760, y = 130
  // E CONTINUA além de Maestria, curvando e se estendendo suavemente em direção a x = 865, y = 45 (topo direito com horizonte aberto)
  const svgCheckpoints = [
    { key: 'sing', x: 180, y: 570, labelPos: 'top-right' as const },
    { key: 'alta-potencia', x: 330, y: 450, labelPos: 'bottom-right' as const },
    { key: 'riquezas', x: 485, y: 335, labelPos: 'top-left' as const },
    { key: 'devir', x: 640, y: 225, labelPos: 'bottom-right' as const },
    { key: 'maestria', x: 760, y: 130, labelPos: 'bottom-left' as const },
  ]

  return (
    <>
      <Card className="border-border/60 shadow-sm overflow-hidden bg-gradient-to-b from-stone-50/70 via-white to-stone-50/40">
        <CardHeader className="pb-3 border-b border-border/40">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <CardTitle className="text-xl font-serif font-bold text-primary flex items-center gap-2">
                <Milestone className="w-5 h-5 text-metanoia-orange-500" />
                Jornada
              </CardTitle>
              <p className="text-sm text-muted-foreground mt-0.5">
                Trajetória diagonal dos 5 checkpoints Metanoia. Clique em um programa para conferir
                os índices de percepção e os participantes inscritos.
              </p>
            </div>
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <span className="font-medium text-stone-700">Sing</span>
              <span>→</span>
              <span>Alta Potência</span>
              <span>→</span>
              <span>Riquezas</span>
              <span>→</span>
              <span>Devir</span>
              <span>→</span>
              <span className="font-semibold text-primary">Maestria</span>
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-4 sm:p-6">
          {loading ? (
            <div className="h-96 rounded-xl border border-stone-200 bg-stone-50/50 animate-pulse flex items-center justify-center">
              <span className="text-sm text-muted-foreground">Carregando a Jornada...</span>
            </div>
          ) : (
            <>
              {/* VISÃO DESKTOP / TABLET: Estrada Sinuosa percorrendo a Diagonal com Perspectiva de Profundidade */}
              <div className="hidden md:block relative w-full rounded-2xl overflow-hidden border border-emerald-900/10 shadow-inner bg-gradient-to-tr from-[#eef6f2] via-[#f7faf8] to-[#fbf7f0]">
                {/* Iluminação celestial / perspectiva diagonal suave no topo direito */}
                <div className="absolute inset-0 pointer-events-none">
                  {/* Gradiente celestial no canto superior direito (distante/horizonte além de Maestria) */}
                  <div className="absolute -top-10 -right-10 w-96 h-96 bg-gradient-to-bl from-amber-200/35 via-metanoia-orange-100/25 to-transparent rounded-full blur-3xl" />
                  {/* Brilho suave na base inferior esquerda */}
                  <div className="absolute bottom-0 left-0 w-80 h-80 bg-gradient-to-tr from-metanoia-green-100/30 via-transparent to-transparent rounded-full blur-2xl" />
                  {/* Ponto de luz de expansão no topo direito (simbolizando o horizonte contínuo após Maestria) */}
                  <div className="absolute top-4 right-10 flex items-center gap-1.5 text-[11px] font-semibold text-metanoia-orange-600/80 tracking-wider uppercase">
                    <Sparkles className="w-3.5 h-3.5 text-metanoia-orange-500 animate-pulse" />
                    <span>Horizonte em expansão</span>
                  </div>
                </div>

                {/* SVG da Estrada na Diagonal */}
                <div className="relative w-full max-w-4xl mx-auto py-3">
                  <svg
                    viewBox="0 0 900 680"
                    className="w-full h-auto drop-shadow-sm select-none"
                    style={{ maxHeight: '640px' }}
                  >
                    <defs>
                      {/* Gradiente enriquecido do Corpo da Estrada:
                          Verde Metanoia profundo (#004538) com transição rica de luz até verde floresta requintado */}
                      <linearGradient id="roadBodyDiagonal" x1="10%" y1="90%" x2="90%" y2="10%">
                        <stop offset="0%" stopColor="#00352b" stopOpacity="1" />
                        <stop offset="25%" stopColor="#004538" stopOpacity="1" />
                        <stop offset="55%" stopColor="#0a5344" stopOpacity="0.98" />
                        <stop offset="85%" stopColor="#176352" stopOpacity="0.95" />
                        <stop offset="100%" stopColor="#257563" stopOpacity="0.92" />
                      </linearGradient>

                      {/* Gradiente da Faixa Central: Metanoia Orange (#D76B00) vibrante */}
                      <linearGradient id="roadStripeDiagonal" x1="10%" y1="90%" x2="90%" y2="10%">
                        <stop offset="0%" stopColor="#D76B00" stopOpacity="1" />
                        <stop offset="45%" stopColor="#ea7a0a" stopOpacity="0.98" />
                        <stop offset="80%" stopColor="#f59e0b" stopOpacity="0.95" />
                        <stop offset="100%" stopColor="#fbbf24" stopOpacity="0.9" />
                      </linearGradient>

                      {/* Gradiente para a borda/guia esquerda */}
                      <linearGradient id="roadBorderLeft" x1="10%" y1="90%" x2="90%" y2="10%">
                        <stop offset="0%" stopColor="#78bda8" stopOpacity="0.9" />
                        <stop offset="50%" stopColor="#a3d4c3" stopOpacity="0.85" />
                        <stop offset="100%" stopColor="#c5e6dc" stopOpacity="0.75" />
                      </linearGradient>

                      {/* Gradiente para a borda/guia direita */}
                      <linearGradient id="roadBorderRight" x1="10%" y1="90%" x2="90%" y2="10%">
                        <stop offset="0%" stopColor="#78bda8" stopOpacity="0.95" />
                        <stop offset="50%" stopColor="#a3d4c3" stopOpacity="0.9" />
                        <stop offset="100%" stopColor="#c5e6dc" stopOpacity="0.8" />
                      </linearGradient>

                      {/* Sombra de profundidade suave e realista para a estrada */}
                      <filter id="roadShadow" x="-15%" y="-15%" width="130%" height="130%">
                        <feDropShadow
                          dx="5"
                          dy="12"
                          stdDeviation="14"
                          floodColor="#001a14"
                          floodOpacity="0.22"
                        />
                      </filter>

                      {/* Brilho sutil para a faixa central */}
                      <filter id="stripeGlow" x="-20%" y="-20%" width="140%" height="140%">
                        <feDropShadow
                          dx="0"
                          dy="0"
                          stdDeviation="3"
                          floodColor="#D76B00"
                          floodOpacity="0.35"
                        />
                      </filter>
                    </defs>

                    {/* Linhas de topografia / relevo estilizadas em perspectiva diagonal */}
                    <path
                      d="M -30 540 Q 230 610, 520 480 T 930 280"
                      fill="none"
                      stroke="#004538"
                      strokeWidth="1.2"
                      strokeOpacity="0.07"
                    />
                    <path
                      d="M 50 700 Q 370 510, 620 360 T 950 120"
                      fill="none"
                      stroke="#004538"
                      strokeWidth="1.5"
                      strokeOpacity="0.06"
                    />
                    <path
                      d="M -40 370 Q 270 330, 550 200 T 930 40"
                      fill="none"
                      stroke="#004538"
                      strokeWidth="1"
                      strokeOpacity="0.07"
                    />
                    <path
                      d="M 120 710 Q 420 560, 700 410 T 960 210"
                      fill="none"
                      stroke="#D76B00"
                      strokeWidth="0.8"
                      strokeOpacity="0.08"
                    />

                    {/* CORPO DA ESTRADA SINUOSA EM DIAGONAL
                        - Nasce no canto inferior esquerdo (largo: ~160px entre x=20 e x=180)
                        - Serpenteia diagonalmente passando pelos pontos centrais dos checkpoints:
                          Sing (180, 570), Alta Potência (330, 450), Riquezas (485, 335), Devir (640, 225), Maestria (760, 130)
                        - CONTINUA um trecho além de Maestria até x=865, y=45 no topo direito, afunilando harmoniosamente (~36px)
                        - Retorna pela borda direita fechando o polígono de asfalto */}
                    <path
                      d="
                        M 845 36
                        C 830 55, 785 85, 742 140
                        C 700 195, 615 190, 598 255
                        C 580 320, 450 300, 432 375
                        C 415 450, 285 415, 268 495
                        C 250 580, 110 545, 20 700
                        L 190 700
                        C 255 585, 375 530, 392 445
                        C 410 360, 540 380, 558 305
                        C 575 230, 695 245, 725 170
                        C 755 95, 840 95, 882 52
                        Z
                      "
                      fill="url(#roadBodyDiagonal)"
                      stroke="#002b23"
                      strokeWidth="1.5"
                      filter="url(#roadShadow)"
                    />

                    {/* Acostamento / Faixa Guia Esquerda da Pista (Borda suave e iluminada) */}
                    <path
                      d="
                        M 845 36
                        C 830 55, 785 85, 742 140
                        C 700 195, 615 190, 598 255
                        C 580 320, 450 300, 432 375
                        C 415 450, 285 415, 268 495
                        C 250 580, 110 545, 20 700
                      "
                      fill="none"
                      stroke="url(#roadBorderLeft)"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                    />

                    {/* Acostamento / Faixa Guia Direita da Pista (Borda suave e iluminada) */}
                    <path
                      d="
                        M 882 52
                        C 840 95, 755 95, 725 170
                        C 695 245, 575 230, 558 305
                        C 540 380, 410 360, 392 445
                        C 375 530, 255 585, 190 700
                      "
                      fill="none"
                      stroke="url(#roadBorderRight)"
                      strokeWidth="3"
                      strokeLinecap="round"
                    />

                    {/* FAIXA CENTRAL TRACEJADA METANOIA ORANGE (#D76B00)
                        Percorre o centro geométrico da estrada:
                        - Início na base: (105, 700)
                        - Checkpoint 1 (Sing): (180, 570)
                        - Checkpoint 2 (Alta Potência): (330, 450)
                        - Checkpoint 3 (Riquezas): (485, 335)
                        - Checkpoint 4 (Devir): (640, 225)
                        - Checkpoint 5 (Maestria): (760, 130)
                        - EXTENSÃO ALÉM DE MAESTRIA: continua até (865, 45) no canto superior direito */}
                    <path
                      d="
                        M 105 700
                        C 150 620, 160 595, 180 570
                        C 220 520, 310 495, 330 450
                        C 350 405, 465 375, 485 335
                        C 505 295, 620 270, 640 225
                        C 660 180, 740 160, 760 130
                        C 780 100, 835 65, 865 45
                      "
                      fill="none"
                      stroke="url(#roadStripeDiagonal)"
                      strokeWidth="4"
                      strokeDasharray="14 14"
                      strokeLinecap="round"
                      filter="url(#stripeGlow)"
                    />
                  </svg>

                  {/* CHECKPOINTS INTERATIVOS SOBREPOSTOS NA DIAGONAL */}
                  {svgCheckpoints.map((pt) => {
                    const data = checkpointDataMap.get(pt.key)
                    if (!data) return null
                    const { checkpoint, participantsList, avgScore } = data
                    const isSelected = selectedCheckpoint?.key === checkpoint.key

                    // Converter coordenadas SVG (900x680) em porcentagem CSS
                    const leftPct = (pt.x / 900) * 100
                    const topPct = (pt.y / 680) * 100

                    return (
                      <div
                        key={checkpoint.key}
                        className="absolute -translate-x-1/2 -translate-y-1/2 transition-all duration-300 z-10"
                        style={{
                          left: `${leftPct}%`,
                          top: `${topPct}%`,
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => setSelectedCheckpoint(checkpoint)}
                          aria-haspopup="dialog"
                          aria-label={`Checkpoint ${checkpoint.displayName}: ${participantsList.length} participantes inscritos`}
                          className={`group relative flex items-center gap-2.5 p-1 sm:p-1.5 rounded-2xl transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-metanoia-orange-500 cursor-pointer ${
                            isSelected
                              ? 'scale-105 ring-2 ring-metanoia-orange-500 shadow-xl'
                              : 'hover:scale-105'
                          }`}
                        >
                          {/* Pin / Marcador Circular com estilo Metanoia */}
                          <div className="relative flex items-center justify-center">
                            {/* Halo animado */}
                            <span
                              className={`absolute -inset-1.5 rounded-full blur-xs opacity-75 group-hover:opacity-100 transition-opacity ${
                                checkpoint.key === 'alta-potencia' || checkpoint.key === 'maestria'
                                  ? 'bg-metanoia-green-400/50'
                                  : 'bg-metanoia-orange-400/50'
                              }`}
                            />
                            {/* Botão circular */}
                            <div
                              className="relative w-12 h-12 sm:w-13 sm:h-13 rounded-full flex flex-col items-center justify-center text-white shadow-lg border-2 border-white transition-transform group-hover:rotate-6"
                              style={{
                                background:
                                  checkpoint.key === 'alta-potencia'
                                    ? 'linear-gradient(135deg, #004538 0%, #1b6656 100%)'
                                    : checkpoint.key === 'riquezas'
                                      ? 'linear-gradient(135deg, #D76B00 0%, #ea8925 100%)'
                                      : checkpoint.key === 'sing'
                                        ? 'linear-gradient(135deg, #5b21b6 0%, #7c3aed 100%)'
                                        : checkpoint.key === 'devir'
                                          ? 'linear-gradient(135deg, #b45309 0%, #d97706 100%)'
                                          : 'linear-gradient(135deg, #047857 0%, #059669 100%)',
                              }}
                            >
                              <span className="text-[10px] font-bold uppercase tracking-wider opacity-90">
                                #{checkpoint.level}
                              </span>
                              <MapPin className="w-4 h-4 sm:w-4.5 sm:h-4.5 -mt-0.5" />
                            </div>

                            {/* Badge flutuante com a contagem de inscritos */}
                            <span
                              className="absolute -top-1 -right-1 px-1.5 py-0.5 text-[10px] font-bold rounded-full bg-white text-stone-900 shadow-md border border-stone-200"
                              title={`${participantsList.length} participantes`}
                            >
                              {participantsList.length}
                            </span>
                          </div>

                          {/* Card de Nome / Informações anexado ao Checkpoint */}
                          <div
                            className={`hidden lg:flex flex-col text-left px-3 py-1.5 rounded-xl bg-white/95 backdrop-blur-md shadow-md border border-stone-200/90 group-hover:border-primary/50 group-hover:shadow-lg transition-all min-w-[160px] ${
                              pt.labelPos === 'top-left' || pt.labelPos === 'bottom-left'
                                ? 'order-first text-right items-end'
                                : 'items-start'
                            }`}
                          >
                            <span className="text-[10px] uppercase font-bold tracking-wider text-metanoia-orange-500">
                              Etapa {checkpoint.level}
                            </span>
                            <span className="text-sm font-bold text-stone-900 group-hover:text-primary leading-tight">
                              {checkpoint.displayName}
                            </span>
                            <div className="flex items-center gap-1.5 text-[11px] text-stone-500 mt-0.5">
                              <Users className="w-3 h-3 text-stone-400" />
                              <span>
                                {participantsList.length}{' '}
                                {participantsList.length === 1 ? 'inscrito' : 'inscritos'}
                              </span>
                              {avgScore !== null && (
                                <>
                                  <span>•</span>
                                  <span className="font-semibold text-metanoia-green-600">
                                    {avgScore.toFixed(1)}/10
                                  </span>
                                </>
                              )}
                            </div>
                          </div>
                        </button>
                      </div>
                    )
                  })}
                </div>
              </div>

              {/* VISÃO MOBILE / TELAS PEQUENAS: Lista Vertical Interativa em Sequência */}
              <div className="block md:hidden space-y-3">
                <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground px-1 mb-1 flex items-center justify-between">
                  <span>Sequência da Jornada (5 Checkpoints)</span>
                  <span className="text-[11px] text-metanoia-orange-600 font-normal">
                    Sing → Maestria
                  </span>
                </div>

                {CHECKPOINTS_CONFIG.map((cp) => {
                  const data = checkpointDataMap.get(cp.key)
                  const count = data?.participantsList.length || 0
                  const avg = data?.avgScore

                  return (
                    <button
                      key={cp.key}
                      type="button"
                      onClick={() => setSelectedCheckpoint(cp)}
                      className="w-full text-left p-3.5 rounded-xl border border-stone-200 bg-white hover:border-primary/50 hover:bg-stone-50/50 shadow-2xs transition-all flex items-center justify-between gap-3 focus:outline-none focus:ring-2 focus:ring-primary"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {/* Indicador do Nível */}
                        <div
                          className="w-10 h-10 rounded-xl flex items-center justify-center font-bold text-white text-sm shrink-0 shadow-2xs"
                          style={{
                            background:
                              cp.key === 'alta-potencia'
                                ? '#004538'
                                : cp.key === 'riquezas'
                                  ? '#D76B00'
                                  : cp.key === 'sing'
                                    ? '#6b21a8'
                                    : cp.key === 'devir'
                                      ? '#b45309'
                                      : '#047857',
                          }}
                        >
                          #{cp.level}
                        </div>

                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-base text-stone-900 truncate">
                              {cp.displayName}
                            </span>
                            <span className="text-[10px] px-1.5 py-0.2 rounded border bg-stone-50 text-stone-600 font-mono">
                              Checkpoint {cp.level}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 text-xs text-muted-foreground mt-0.5">
                            <span className="flex items-center gap-1">
                              <Users className="w-3 h-3" />
                              {count} {count === 1 ? 'inscrito' : 'inscritos'}
                            </span>
                            {avg !== null && (
                              <>
                                <span>•</span>
                                <span className="font-semibold text-metanoia-green-600">
                                  Média: {avg.toFixed(1)}/10
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      <ChevronRight className="w-5 h-5 text-stone-400 shrink-0" />
                    </button>
                  )
                })}
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* POPUP / DIALOG DO CHECKPOINT SELECIONADO (Com Índice de Percepção do Programa e Participantes) */}
      <Dialog
        open={!!selectedCheckpoint}
        onOpenChange={(open) => {
          if (!open) setSelectedCheckpoint(null)
        }}
      >
        <DialogContent className="max-w-2xl w-[95vw] p-0 overflow-hidden sm:rounded-2xl max-h-[92vh] flex flex-col">
          {activeData && (
            <>
              {/* Header com estilo Metanoia e Nome do Programa */}
              <DialogHeader className="p-5 sm:p-6 pb-4 bg-gradient-to-r from-[#004538] to-[#12584a] text-white">
                <div className="flex items-center justify-between gap-3 pr-6">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-white/20 text-white">
                        Checkpoint #{activeData.checkpoint.level}
                      </span>
                      <span className="text-xs text-white/80">
                        {activeData.checkpoint.subtitle}
                      </span>
                      {activeData.isAltaPotencia && (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-semibold bg-metanoia-orange-500 text-white rounded shadow-2xs">
                          <Gauge className="w-3 h-3" />
                          Velocímetro
                        </span>
                      )}
                    </div>
                    <DialogTitle className="text-2xl font-serif font-bold text-white tracking-tight flex items-center gap-2">
                      {activeData.programRecord?.name || activeData.checkpoint.displayName}
                    </DialogTitle>
                  </div>
                </div>
                <DialogDescription className="text-white/85 text-xs sm:text-sm mt-1">
                  Índice de percepção de progresso e participantes inscritos neste programa.
                </DialogDescription>
              </DialogHeader>

              <div className="p-5 sm:p-6 space-y-6 overflow-y-auto flex-1">
                {/* SEÇÃO 1: ÍNDICE DE PERCEPÇÃO DE PROGRESSO DO PROGRAMA (Transferido da base da página inicial) */}
                <div className="rounded-2xl border border-stone-200 bg-white p-4 sm:p-5 shadow-xs">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-3 mb-4 border-b border-stone-100">
                    <div>
                      <div className="flex items-center gap-2">
                        <TrendingUp className="w-4.5 h-4.5 text-primary" />
                        <h4 className="text-sm font-bold uppercase tracking-wide text-stone-900">
                          Índice de Percepção de Progresso
                        </h4>
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        Comparativo de melhor percepção, média e menor percepção avaliadas nas
                        conversas (escala de 0 a 10)
                      </p>
                    </div>
                    {activeData.hasData && activeData.avgScore !== null && (
                      <span className="px-3 py-1 text-xs font-bold font-mono rounded-lg bg-metanoia-green-50 text-metanoia-green-800 border border-metanoia-green-200 shrink-0 self-start sm:self-auto">
                        Média: {activeData.avgScore.toFixed(1)}/10
                      </span>
                    )}
                  </div>

                  {/* Visualização de Percepção: 3 Velocímetros para Alta Potência ou Barras Horizontais para outros */}
                  {!activeData.hasData ||
                  activeData.bestScore === null ||
                  activeData.avgScore === null ||
                  activeData.worstScore === null ? (
                    <div className="py-8 flex flex-col items-center justify-center text-center text-muted-foreground border border-dashed rounded-xl bg-stone-50/60">
                      <Info className="w-6 h-6 mb-1.5 text-stone-400" />
                      <p className="text-xs font-semibold text-stone-700">Sem dados de percepção</p>
                      <p className="text-[11px] text-stone-400 mt-0.5 max-w-[280px]">
                        Nenhuma conversa com nota registrada para os participantes deste programa.
                      </p>
                    </div>
                  ) : activeData.isAltaPotencia ? (
                    /* METANOIA ALTA POTÊNCIA: 3 SPEEDOMETER GAUGES (Melhor, Média, Menor) */
                    <div className="py-2">
                      <div className="grid grid-cols-3 gap-2 sm:gap-3">
                        {/* 1. Melhor Percepção */}
                        <div className="flex flex-col items-center p-3 rounded-xl bg-stone-50/70 border border-metanoia-green-100 shadow-2xs">
                          <span className="text-[11px] font-bold text-metanoia-green-800 text-center uppercase tracking-tight mb-1">
                            Melhor
                          </span>
                          <AltaPotenciaSpeedometer
                            value={activeData.bestScore}
                            max={10}
                            size="responsive"
                            showNeedle
                            showValueText
                            className="w-full max-w-[100px]"
                          />
                          <div className="mt-1.5 text-center w-full">
                            <span className="text-xs sm:text-sm font-bold text-stone-800 font-mono">
                              {activeData.bestScore.toFixed(1).replace(/\.0$/, '')}
                              <span className="text-[10px] text-muted-foreground font-normal">
                                /10
                              </span>
                            </span>
                            {activeData.bestParticipant && (
                              <p
                                className="text-[10px] text-muted-foreground truncate w-full mt-0.5"
                                title={
                                  activeData.bestParticipantsAll.length > 1
                                    ? `Melhor percepção (${activeData.bestScore}): ${activeData.bestParticipantsAll.join(', ')}`
                                    : `Melhor percepção: ${activeData.bestParticipant}`
                                }
                              >
                                {activeData.bestParticipant}
                              </p>
                            )}
                          </div>
                        </div>

                        {/* 2. Média */}
                        <div className="flex flex-col items-center p-3 rounded-xl bg-metanoia-green-50/60 border border-metanoia-green-200 shadow-2xs">
                          <span className="text-[11px] font-bold text-primary text-center uppercase tracking-tight mb-1">
                            Média
                          </span>
                          <AltaPotenciaSpeedometer
                            value={activeData.avgScore}
                            max={10}
                            size="responsive"
                            showNeedle
                            showValueText
                            className="w-full max-w-[100px]"
                          />
                          <div className="mt-1.5 text-center w-full">
                            <span className="text-xs sm:text-sm font-bold text-primary font-mono">
                              {activeData.avgScore.toFixed(1)}
                              <span className="text-[10px] text-muted-foreground font-normal">
                                /10
                              </span>
                            </span>
                            <p className="text-[10px] text-muted-foreground truncate w-full mt-0.5">
                              {activeData.evaluatedCount}{' '}
                              {activeData.evaluatedCount === 1 ? 'avaliação' : 'avaliações'}
                            </p>
                          </div>
                        </div>

                        {/* 3. Menor Percepção */}
                        <div className="flex flex-col items-center p-3 rounded-xl bg-stone-50/70 border border-metanoia-orange-100 shadow-2xs">
                          <span className="text-[11px] font-bold text-metanoia-orange-700 text-center uppercase tracking-tight mb-1">
                            Menor
                          </span>
                          <AltaPotenciaSpeedometer
                            value={activeData.worstScore}
                            max={10}
                            size="responsive"
                            showNeedle
                            showValueText
                            className="w-full max-w-[100px]"
                          />
                          <div className="mt-1.5 text-center w-full">
                            <span className="text-xs sm:text-sm font-bold text-stone-800 font-mono">
                              {activeData.worstScore.toFixed(1).replace(/\.0$/, '')}
                              <span className="text-[10px] text-muted-foreground font-normal">
                                /10
                              </span>
                            </span>
                            {activeData.worstParticipant && (
                              <p
                                className="text-[10px] text-muted-foreground truncate w-full mt-0.5"
                                title={
                                  activeData.worstParticipantsAll.length > 1
                                    ? `Menor percepção (${activeData.worstScore}): ${activeData.worstParticipantsAll.join(', ')}`
                                    : `Menor percepção: ${activeData.worstParticipant}`
                                }
                              >
                                {activeData.worstParticipant}
                              </p>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  ) : (
                    /* DEMAIS PROGRAMAS: BARRAS HORIZONTAIS (Melhor, Média, Menor) */
                    <div className="space-y-3.5 py-1">
                      {/* 1. MELHOR PERCEPÇÃO */}
                      <PerceptionBarRow
                        label="Melhor percepção"
                        value={activeData.bestScore}
                        formattedValue={activeData.bestScore.toFixed(1).replace(/\.0$/, '')}
                        barColor="bg-metanoia-green-500"
                        trackColor="bg-metanoia-green-100/60"
                        textColor="text-metanoia-green-700 dark:text-metanoia-green-400"
                        participantName={activeData.bestParticipant}
                        participantList={activeData.bestParticipantsAll}
                        tooltipType="maior nota"
                      />

                      {/* 2. MÉDIA */}
                      <PerceptionBarRow
                        label="Média do programa"
                        value={activeData.avgScore}
                        formattedValue={activeData.avgScore.toFixed(1)}
                        barColor="bg-blue-500"
                        trackColor="bg-blue-100/60"
                        textColor="text-blue-700 dark:text-blue-400"
                        participantName={null}
                      />

                      {/* 3. MENOR PERCEPÇÃO */}
                      <PerceptionBarRow
                        label="Menor percepção"
                        value={activeData.worstScore}
                        formattedValue={activeData.worstScore.toFixed(1).replace(/\.0$/, '')}
                        barColor="bg-metanoia-orange-500"
                        trackColor="bg-metanoia-orange-100/60"
                        textColor="text-metanoia-orange-700 dark:text-metanoia-orange-300"
                        participantName={activeData.worstParticipant}
                        participantList={activeData.worstParticipantsAll}
                        tooltipType="menor nota"
                      />
                    </div>
                  )}

                  <div className="mt-3.5 pt-2.5 border-t border-stone-100 flex items-center justify-between text-[11px] text-muted-foreground">
                    <span>
                      {activeData.evaluatedCount}{' '}
                      {activeData.evaluatedCount === 1
                        ? 'conversa avaliada'
                        : 'conversas avaliadas'}
                    </span>
                    <span className="font-medium text-stone-500">Escala de 0 a 10</span>
                  </div>
                </div>

                {/* SEÇÃO 2: LISTA DE PARTICIPANTES INSCRITOS */}
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <h4 className="text-xs sm:text-sm font-bold uppercase tracking-wide text-stone-800 flex items-center gap-2">
                      <Users className="w-4 h-4 text-primary" />
                      Participantes Inscritos ({activeData.participantsList.length})
                    </h4>
                    {activeData.programRecord && (
                      <Link
                        to={`/participants?program=${activeData.programRecord.id}`}
                        className="text-xs text-primary hover:underline font-medium inline-flex items-center gap-1"
                        onClick={() => setSelectedCheckpoint(null)}
                      >
                        Filtrar na listagem
                        <ExternalLink className="w-3 h-3" />
                      </Link>
                    )}
                  </div>

                  {activeData.participantsList.length === 0 ? (
                    <div className="py-8 text-center rounded-xl border border-dashed border-stone-300 bg-stone-50/50">
                      <Users className="w-8 h-8 text-stone-400 mx-auto mb-2 opacity-50" />
                      <p className="text-sm font-medium text-stone-700">
                        Nenhum participante inscrito neste programa.
                      </p>
                      <p className="text-xs text-stone-400 mt-0.5">
                        Vincule clientes a este programa no cadastro de participantes.
                      </p>
                    </div>
                  ) : (
                    <ScrollArea className="max-h-64 sm:max-h-72 pr-2">
                      <div className="divide-y divide-stone-100 border border-stone-200/80 rounded-xl overflow-hidden bg-white">
                        {activeData.participantsList.map((participant) => {
                          const avatarUrl = participant.avatar
                            ? pb.files.getUrl(participant, participant.avatar)
                            : null

                          return (
                            <Link
                              key={participant.id}
                              to={`/participants/${participant.id}`}
                              onClick={() => setSelectedCheckpoint(null)}
                              className="p-3 sm:p-3.5 flex items-center justify-between gap-3 hover:bg-stone-50/80 transition-colors group block"
                              title={`Abrir cadastro de ${participant.name}`}
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <ParticipantAvatar
                                  name={participant.name}
                                  avatarUrl={avatarUrl}
                                  size="sm"
                                />
                                <div className="min-w-0">
                                  <p className="font-semibold text-sm text-stone-900 group-hover:text-primary transition-colors truncate">
                                    {participant.name}
                                  </p>
                                  <div className="flex items-center gap-1.5 text-xs text-muted-foreground mt-0.5 truncate">
                                    <Building2 className="w-3 h-3 shrink-0 text-stone-400" />
                                    <span className="truncate">
                                      {participant.company || 'Obra não informada'}
                                    </span>
                                    {participant.role && (
                                      <>
                                        <span>•</span>
                                        <span className="truncate">{participant.role}</span>
                                      </>
                                    )}
                                  </div>
                                </div>
                              </div>

                              <div className="flex items-center gap-2 shrink-0">
                                <ProgramBadge
                                  name={activeData.checkpoint.displayName}
                                  size="sm"
                                  className="text-[11px]"
                                />
                                <ChevronRight className="w-4 h-4 text-stone-400 group-hover:text-primary transition-colors" />
                              </div>
                            </Link>
                          )
                        })}
                      </div>
                    </ScrollArea>
                  )}
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}

interface PerceptionBarRowProps {
  label: string
  value: number
  formattedValue: string
  barColor: string
  trackColor: string
  textColor: string
  participantName: string | null
  participantList?: string[]
  tooltipType?: string
}

function PerceptionBarRow({
  label,
  value,
  formattedValue,
  barColor,
  trackColor,
  textColor,
  participantName,
  participantList,
  tooltipType,
}: PerceptionBarRowProps) {
  const percentage = Math.min(100, Math.max(0, (value / 10) * 100))

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-stone-700 dark:text-stone-300">{label}</span>
        <span className={`font-bold tabular-nums ${textColor}`}>
          {formattedValue}
          <span className="text-[10px] text-muted-foreground font-normal ml-0.5">/10</span>
        </span>
      </div>

      <div className={`h-2.5 w-full rounded-full ${trackColor} overflow-hidden`}>
        <div
          className={`h-full rounded-full ${barColor} transition-all duration-500 ease-out`}
          style={{ width: `${percentage}%` }}
        />
      </div>

      {participantName && (
        <p
          className="text-[11px] text-muted-foreground truncate leading-tight pt-0.5"
          title={
            participantList && participantList.length > 1
              ? `${participantList.length} participantes com ${tooltipType}: ${participantList.join(', ')}`
              : `${tooltipType ? tooltipType + ': ' : ''}${participantName}`
          }
        >
          <span className="text-stone-500 font-medium">Nota de: </span>
          <span className="text-stone-700 dark:text-stone-300 font-normal">{participantName}</span>
        </p>
      )}
    </div>
  )
}
