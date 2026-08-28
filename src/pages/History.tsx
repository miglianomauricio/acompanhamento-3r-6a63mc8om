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
import { isMetanoiaProgram, isAltaPotenciaProgram } from '@/lib/program-utils'
import { ParticipantAvatar } from '@/components/ParticipantAvatar'
import { ProgramName } from '@/components/ProgramName'
import { AltaPotenciaSpeedometer } from '@/components/AltaPotenciaSpeedometer'

interface ParticipantData {
  id: string
  name: string
  company: string
  educador: string
  latestResultados: string
  latestRealizacoes: string
  latestConsciencia: string
  latestSynthesis: string
  latestDate: string | null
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
      .then((progs) => {
        const filtered = progs.filter((p) => isMetanoiaProgram(p.name))
        setPrograms(filtered)
        if (filtered.length > 0 && !selectedProgram) {
          setSelectedProgram(filtered[0].id)
        }
      })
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
            latestRealizacoes: latestConv?.realizacoes || '',
            latestConsciencia: latestConv?.consciencia || '',
            latestSynthesis: latestConv?.synthesis || '',
            latestDate: latestConv?.date || null,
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

  const currentProgramObj = programs.find((p) => p.id === selectedProgram)
  const isAltaPotenciaSelected = isAltaPotenciaProgram(currentProgramObj?.name)

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-12">
      <div>
        <h1 className="text-3xl font-serif font-bold text-primary mb-2">História</h1>
        <p className="text-muted-foreground">
          Visualize a evolução do Índice de Percepção do Progresso e os resumos de cada programa.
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
          <p>Selecione um programa para visualizar o histórico e os resumos dos participantes.</p>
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
          {participants.map((p) => {
            const displaySummary =
              p.latestResultados ||
              p.latestRealizacoes ||
              p.latestSynthesis ||
              p.latestConsciencia ||
              'Nenhum resumo registrado ainda.'

            return (
              <Card key={p.id} className="overflow-hidden border-stone-200">
                <CardContent className="pt-6">
                  <div className="flex flex-col lg:flex-row gap-6 items-start">
                    <div className="lg:w-60 shrink-0">
                      <div className="flex items-center gap-3">
                        <ParticipantAvatar name={p.name} avatarUrl={p.avatarUrl} size="sm" />
                        <Link to={`/participants/${p.id}`}>
                          <h3 className="font-semibold text-lg hover:text-primary transition-colors">
                            {p.name}
                          </h3>
                        </Link>
                      </div>
                      <div className="flex items-center gap-2 text-sm text-muted-foreground mt-2">
                        <GraduationCap className="w-4 h-4 shrink-0" />
                        <span className="truncate">{p.educador}</span>
                      </div>
                      {p.company && (
                        <p className="text-xs text-muted-foreground mt-1 truncate">{p.company}</p>
                      )}
                    </div>

                    <div className="flex-1 w-full space-y-4">
                      <div className="p-3.5 bg-stone-50/80 rounded-lg border-l-4 border-stone-300 text-sm text-stone-700">
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <p className="font-semibold text-xs text-stone-600 uppercase tracking-wider">
                            Resumo de Resultados / Realizações
                          </p>
                        </div>
                        <p className="italic text-stone-800 leading-relaxed">{displaySummary}</p>
                      </div>

                      {p.selfPerceptionIndex != null && (
                        <div className="pt-1">
                          {isAltaPotenciaSelected ? (
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-3.5 bg-emerald-50/30 rounded-lg border border-emerald-100">
                              <div>
                                <span className="text-xs font-bold text-emerald-900 uppercase tracking-wide block">
                                  Índice de Percepção de Progresso (Alta Potência)
                                </span>
                                <p className="text-xs text-stone-500 mt-0.5">
                                  Avaliação de progresso na escala de 0 a 10
                                </p>
                              </div>
                              <div className="flex items-center gap-3 self-center sm:self-auto">
                                <AltaPotenciaSpeedometer
                                  value={p.selfPerceptionIndex}
                                  max={10}
                                  size="sm"
                                  showNeedle
                                  showValueText
                                  showScaleLabels
                                  className="w-32"
                                />
                                <span className="text-base font-bold text-emerald-950 font-mono">
                                  {p.selfPerceptionIndex}/10
                                </span>
                              </div>
                            </div>
                          ) : (
                            <div className="space-y-1.5 p-3.5 bg-stone-50/40 rounded-lg border border-stone-200/60">
                              <div className="flex items-center justify-between text-xs">
                                <span className="font-semibold text-stone-700">
                                  Índice de Percepção de Progresso
                                </span>
                                <span className="font-bold text-primary font-mono">
                                  {p.selfPerceptionIndex}/10
                                </span>
                              </div>
                              <div className="relative w-full h-2.5 bg-stone-200 rounded-full overflow-hidden">
                                <div
                                  className="h-full bg-primary rounded-full transition-all duration-300"
                                  style={{ width: `${(p.selfPerceptionIndex / 10) * 100}%` }}
                                />
                              </div>
                              <div className="flex justify-between text-[10px] text-muted-foreground">
                                <span>0</span>
                                <span>5 (Moderado)</span>
                                <span>10</span>
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
