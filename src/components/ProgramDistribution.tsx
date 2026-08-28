import { Link } from 'react-router-dom'
import { Card, CardContent } from '@/components/ui/card'
import { ProgramGauge } from '@/components/ProgramGauge'
import { isMetanoiaProgram, isAltaPotenciaProgram } from '@/lib/program-utils'
import { ProgramName } from '@/components/ProgramName'

interface ProgramDistributionProps {
  programs: any[]
  participants: any[]
  conversations: any[]
}

export function ProgramDistribution({
  programs,
  participants,
  conversations,
}: ProgramDistributionProps) {
  const metanoiaPrograms = programs.filter((p) => isMetanoiaProgram(p.name))

  return (
    <div>
      <h2 className="text-xl font-serif font-bold text-primary mb-1">Distribuição por Programa</h2>
      <p className="text-sm text-muted-foreground mb-4">
        Média do Índice de Percepção do Progresso por programa
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {metanoiaPrograms.map((prog) => {
          const progParticipants = participants.filter((p) => p.program_id === prog.id)
          const participantIds = new Set(progParticipants.map((p) => p.id))
          const progConversations = conversations.filter(
            (c) => participantIds.has(c.participant_id) && c.self_perception_index != null,
          )
          const avgIndex =
            progConversations.length > 0
              ? progConversations.reduce((sum, c) => sum + (c.self_perception_index || 0), 0) /
                progConversations.length
              : 0

          return (
            <Link key={prog.id} to={`/participants?program=${prog.id}`}>
              <Card className="hover:border-primary/50 transition-colors cursor-pointer h-full">
                <CardContent className="p-5 flex flex-col items-center">
                  <ProgramGauge
                    value={avgIndex}
                    max={10}
                    label={<ProgramName name={prog.name} />}
                    participantCount={progParticipants.length}
                    isAltaPotencia={isAltaPotenciaProgram(prog.name)}
                  />
                </CardContent>
              </Card>
            </Link>
          )
        })}
      </div>
    </div>
  )
}
