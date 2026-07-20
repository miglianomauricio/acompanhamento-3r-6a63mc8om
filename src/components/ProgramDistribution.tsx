import { Link } from 'react-router-dom'
import { Card, CardContent } from '@/components/ui/card'
import { Users } from 'lucide-react'

interface ProgramDistributionProps {
  programs: any[]
  participants: any[]
}

export function ProgramDistribution({ programs, participants }: ProgramDistributionProps) {
  const metanoiaPrograms = programs.filter((p) => p.name.startsWith('metanoia'))

  return (
    <div>
      <h2 className="text-xl font-serif font-bold text-primary mb-4">Distribuição por Programa</h2>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {metanoiaPrograms.map((prog) => {
          const progParticipants = participants.filter((p) => p.program_id === prog.id)
          const stages = progParticipants.map((p) => p.stage).filter(Boolean)
          const stageCounts: Record<string, number> = {}
          stages.forEach((s) => {
            stageCounts[s] = (stageCounts[s] || 0) + 1
          })
          const dominantStage = Object.entries(stageCounts).sort((a, b) => b[1] - a[1])[0]?.[0]

          return (
            <Link key={prog.id} to={`/participants?program=${prog.id}`}>
              <Card className="hover:border-primary/50 transition-colors cursor-pointer h-full">
                <CardContent className="p-5">
                  <p className="text-sm font-medium text-muted-foreground mb-2 truncate">
                    {prog.name}
                  </p>
                  <div className="flex items-center gap-2">
                    <Users className="w-5 h-5 text-primary" />
                    <span className="text-2xl font-bold">{progParticipants.length}</span>
                    <span className="text-xs text-muted-foreground">participantes</span>
                  </div>
                  {dominantStage && (
                    <p className="text-xs text-muted-foreground mt-2 capitalize">
                      Estágio predominante: {dominantStage.replace('_', ' ')}
                    </p>
                  )}
                </CardContent>
              </Card>
            </Link>
          )
        })}
      </div>
    </div>
  )
}
