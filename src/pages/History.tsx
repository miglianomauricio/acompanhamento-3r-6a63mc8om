import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import pb from '@/lib/pocketbase/client'
import { useRealtime } from '@/hooks/use-realtime'
import { Card, CardContent } from '@/components/ui/card'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Loader2, BookOpen, GraduationCap } from 'lucide-react'
import { getPrograms } from '@/services/programs'
import { isMetanoiaProgram } from '@/lib/program-utils'
import { ParticipantAvatar } from '@/components/ParticipantAvatar'
import { ProgramName } from '@/components/ProgramName'

interface ParticipantData {
  id: string
  name: string
  company: string
  educador: string
  latestResultados: string
  avatarUrl: string | null
  selfPerceptionIndex: number | null
}

export default function History() {
  const [programs, setPrograms] = useState<any[]>([])
  const [selectedProgram, setSelectedProgram] = useState('')
  const [participants, setParticipants] = useState<ParticipantData[]>([])
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    getPrograms()
      .then((progs) => setPrograms(progs.filter((p) => isMetanoiaProgram(p.name))))
      .catch(() => {})
  }, [])

  const loadData = async () => {
    if (!selectedProgram) return
    setLoading(true)
    try {
      const parts = await pb.collection('participants').getFullList({
        filter: `program_id = "${selectedProgram}"`,
        expand: 'educador_id',
        sort: 'name',
      })
      const enriched = await Promise.all(
        parts.map(async (p) => {
          const convs = await pb.collection('conversations').getFullList({
            filter: `participant_id = "${p.id}"`,
            sort: 'date',
          })
          const latestConv = [...convs].reverse()[0]
          return {
            id: p.id,
            name: p.name,
            company: p.company || '',
            educador: p.expand?.educador_id?.name || 'Sem educador',
            latestResultados: latestConv?.resultados || '',
            avatarUrl: p.avatar ? pb.files.getUrl(p, p.avatar) : null,
            selfPerceptionIndex: latestConv?.self_perception_index ?? null,
          }
        }),
      )
      setParticipants(enriched)
    } catch (e) {
      console.error(e)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [selectedProgram])
  useRealtime('conversations', () => loadData(), !!selectedProgram)
  useRealtime('participants', () => loadData(), !!selectedProgram)

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <div>
        <h1 className="text-3xl font-serif font-bold text-primary mb-2">História</h1>
        <p className="text-muted-foreground">
          Visualize a evolução do Índice de Percepção do Progresso ao longo do tempo.
        </p>
      </div>

      <Card>
        <CardContent className="pt-6">
          <div className="space-y-2 max-w-md">
            <label className="text-sm font-medium">Selecionar Programa</label>
            <Select value={selectedProgram} onValueChange={setSelectedProgram}>
              <SelectTrigger>
                <SelectValue placeholder="Escolha um programa..." />
              </SelectTrigger>
              <SelectContent>
                {programs.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    <ProgramName name={p.name} />
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {!selectedProgram && (
        <div className="text-center py-16 text-muted-foreground bg-stone-50 border rounded-lg border-dashed">
          <BookOpen className="w-12 h-12 mx-auto mb-3 opacity-20" />
          <p>Selecione um programa para visualizar o histórico dos participantes.</p>
        </div>
      )}

      {loading && (
        <div className="flex justify-center py-12">
          <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
        </div>
      )}

      {!loading && selectedProgram && participants.length === 0 && (
        <div className="text-center py-16 text-muted-foreground bg-stone-50 border rounded-lg border-dashed">
          <p>Nenhum participante encontrado neste programa.</p>
        </div>
      )}

      {!loading && participants.length > 0 && (
        <div className="grid gap-4">
          {participants.map((p) => (
            <Card key={p.id}>
              <CardContent className="pt-6">
                <div className="flex flex-col lg:flex-row gap-6">
                  <div className="lg:w-56 shrink-0">
                    <div className="flex items-center gap-3">
                      <ParticipantAvatar name={p.name} avatarUrl={p.avatarUrl} size="sm" />
                      <Link to={`/participants/${p.id}`}>
                        <h3 className="font-semibold text-lg hover:text-primary transition-colors">
                          {p.name}
                        </h3>
                      </Link>
                    </div>
                    <div className="flex items-center gap-2 text-sm text-muted-foreground mt-2">
                      <GraduationCap className="w-4 h-4" />
                      <span>{p.educador}</span>
                    </div>
                    {p.company && <p className="text-xs text-muted-foreground mt-1">{p.company}</p>}
                  </div>
                  <div className="flex-1">
                    <div className="space-y-3">
                      <div className="p-3 bg-stone-50 rounded-lg border-l-2 border-stone-300 text-sm text-stone-700">
                        <p className="font-semibold text-xs text-stone-600 mb-1">Resultados</p>
                        <p className="italic">{p.latestResultados}</p>
                      </div>
                      {p.selfPerceptionIndex != null && (
                        <div>
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-xs font-semibold text-stone-600">
                              Índice de Percepção de Progresso
                            </span>
                            <span className="text-xs font-bold text-primary">
                              {p.selfPerceptionIndex}/10
                            </span>
                          </div>
                          <div className="relative w-full h-2.5 bg-stone-200 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-primary rounded-full transition-all duration-300"
                              style={{ width: `${(p.selfPerceptionIndex / 10) * 100}%` }}
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
