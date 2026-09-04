import { useEffect, useState, useMemo } from 'react'
import { Link } from 'react-router-dom'
import pb from '@/lib/pocketbase/client'
import { useAuth } from '@/hooks/use-auth'
import { useRealtime } from '@/hooks/use-realtime'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Loader2, BookOpen, User, Search, Compass } from 'lucide-react'
import { getPrograms } from '@/services/programs'
import { isMetanoiaProgram } from '@/lib/program-utils'
import { ParticipantAvatar } from '@/components/ParticipantAvatar'
import { ProgramName, ProgramBadge } from '@/components/ProgramName'
import { Monthly3RSection } from '@/components/Monthly3RSection'
import {
  getMonthly3RHistory,
  type Monthly3RSummary,
  type Participant3RMonthly,
} from '@/services/history-3r'

export default function History() {
  const { user } = useAuth()
  const isClient = user?.role === 'participante'

  const [programs, setPrograms] = useState<any[]>([])
  const [selectedProgram, setSelectedProgram] = useState('')
  const [searchTerm, setSearchTerm] = useState('')
  const [monthly3R, setMonthly3R] = useState<Monthly3RSummary[]>([])
  const [monthly3RParticipants, setMonthly3RParticipants] = useState<Participant3RMonthly[]>([])
  const [loading3R, setLoading3R] = useState(false)
  const [currentClientParticipant, setCurrentClientParticipant] = useState<any>(null)

  // 1. Carregar programas e dados iniciais de acordo com o papel (educador/admin vs participante)
  useEffect(() => {
    if (isClient && user) {
      // Cliente logado: buscar seu registro de participante
      pb.collection('participants')
        .getList(1, 1, {
          filter: `user_id = "${user.id}" || (email != "" && email = "${user.email}")`,
          expand: 'program_id,educador_id',
        })
        .then((res) => {
          if (res.items.length > 0) {
            const p = res.items[0]
            setCurrentClientParticipant(p)
            if (p.program_id) {
              setSelectedProgram(p.program_id)
            }
          }
        })
        .catch((err) => {
          console.error('Error fetching client participant:', err)
        })
    } else {
      // Educador / Admin: Carregar todos os programas Metanoia sem restrição
      getPrograms()
        .then((progs) => {
          const filtered = progs.filter((p) => isMetanoiaProgram(p.name))
          setPrograms(filtered)
          if (filtered.length > 0 && !selectedProgram) {
            setSelectedProgram(filtered[0].id)
          }
        })
        .catch((err) => {
          console.error('Error fetching programs for history:', err)
        })
    }
  }, [isClient, user?.id])

  // Buscar consolidação dos 3Rs
  const loadData = async () => {
    if (!isClient && !selectedProgram) return
    setLoading3R(true)
    setMonthly3R([])
    setMonthly3RParticipants([])
    try {
      const threeRParams: { program_id?: string; participant_id?: string } = {}
      if (isClient && currentClientParticipant?.id) {
        threeRParams.participant_id = currentClientParticipant.id
      } else if (selectedProgram) {
        threeRParams.program_id = selectedProgram
      }

      const res = await getMonthly3RHistory(threeRParams)
      setMonthly3R(res?.months || [])
      setMonthly3RParticipants(res?.participants || [])
    } catch (err) {
      console.error('Error fetching monthly 3R history:', err)
      setMonthly3R([])
      setMonthly3RParticipants([])
    } finally {
      setLoading3R(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [selectedProgram, currentClientParticipant?.id])

  useRealtime('conversations', () => loadData(), !!selectedProgram)
  useRealtime('participants', () => loadData(), !!selectedProgram)

  const currentProgramObj = programs.find((p) => p.id === selectedProgram)

  // Filtrar participantes da seção 3R pela busca (se digitada)
  const filtered3RParticipants = useMemo(() => {
    if (!searchTerm.trim()) return monthly3RParticipants
    const q = searchTerm.toLowerCase().trim()
    return monthly3RParticipants.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.company && p.company.toLowerCase().includes(q)) ||
        (p.role && p.role.toLowerCase().includes(q)),
    )
  }, [monthly3RParticipants, searchTerm])

  const totalParticipantsCount = monthly3RParticipants.length
  const totalMonthsCount = useMemo(() => {
    return monthly3RParticipants.reduce((acc, p) => acc + (p.months?.length || 0), 0)
  }, [monthly3RParticipants])

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-16">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-3xl font-serif font-bold text-primary mb-1">Indicador 3R</h1>
            {isClient && (
              <Badge variant="outline" className="text-xs bg-stone-100 text-stone-700">
                Meu Indicador 3R
              </Badge>
            )}
          </div>
          <p className="text-muted-foreground text-sm sm:text-base font-medium">
            Realizações, Resultados, Região de Lucro
          </p>
        </div>

        {isClient && (
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" asChild>
              <Link to="/jornada" className="text-xs">
                <Compass className="w-3.5 h-3.5 mr-1" /> Minha Jornada
              </Link>
            </Button>
          </div>
        )}
      </div>

      {/* Program Selector Card (para educadores/admin) ou Banner de contexto (para cliente) */}
      {!isClient ? (
        <Card className="border-stone-200 shadow-sm bg-white">
          <CardContent className="pt-6">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div className="space-y-2 w-full md:max-w-md">
                <label className="text-sm font-semibold text-stone-800 flex items-center gap-1.5">
                  <span>Selecionar Programa</span>
                  <span className="text-xs font-normal text-muted-foreground">
                    (Acesso global a todos os programas)
                  </span>
                </label>
                <Select value={selectedProgram} onValueChange={setSelectedProgram}>
                  <SelectTrigger className="w-full bg-white font-medium">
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

              {selectedProgram && monthly3RParticipants.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 w-full md:w-auto justify-between md:justify-end">
                  <div className="relative flex-1 md:w-64">
                    <Search className="w-4 h-4 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
                    <input
                      type="text"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      placeholder="Filtrar participante..."
                      className="w-full pl-8 pr-3 py-1.5 text-xs bg-stone-50 border border-stone-200 rounded-md focus:outline-none focus:ring-1 focus:ring-primary focus:bg-white"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Program Quick Summary Bar */}
            {selectedProgram && currentProgramObj && (
              <div className="mt-4 pt-4 border-t border-stone-100 flex flex-wrap items-center justify-between gap-3 text-xs text-stone-600">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-stone-700">Programa atual:</span>
                  <ProgramName name={currentProgramObj.name} className="text-sm" />
                </div>
                <div className="flex items-center gap-4">
                  <span>
                    <strong>{totalParticipantsCount}</strong>{' '}
                    {totalParticipantsCount === 1 ? 'participante com 3R' : 'participantes com 3R'}
                  </span>
                  <span>•</span>
                  <span>
                    <strong>{totalMonthsCount}</strong>{' '}
                    {totalMonthsCount === 1 ? 'registro mensal' : 'registros mensais'}
                  </span>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      ) : (
        currentClientParticipant && (
          <Card className="border-stone-200 shadow-sm bg-white">
            <CardContent className="p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm">
              <div className="flex items-center gap-3">
                <ParticipantAvatar
                  name={currentClientParticipant.name}
                  avatarUrl={
                    currentClientParticipant.avatar
                      ? pb.files.getUrl(currentClientParticipant, currentClientParticipant.avatar)
                      : null
                  }
                  size="sm"
                />
                <div>
                  <h3 className="font-serif font-bold text-stone-900 text-base">
                    {currentClientParticipant.name}
                  </h3>
                  <div className="flex items-center gap-2 text-stone-500 text-xs">
                    {currentClientParticipant.role && <span>{currentClientParticipant.role}</span>}
                    {currentClientParticipant.company && (
                      <>
                        <span>•</span>
                        <span>{currentClientParticipant.company}</span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {currentClientParticipant.expand?.program_id?.name && (
                  <ProgramBadge name={currentClientParticipant.expand.program_id.name} />
                )}
              </div>
            </CardContent>
          </Card>
        )
      )}

      {!isClient && !selectedProgram && (
        <div className="text-center py-16 text-muted-foreground bg-stone-50 border rounded-lg border-dashed">
          <BookOpen className="w-12 h-12 mx-auto mb-3 opacity-20" />
          <p>Selecione um programa para visualizar o Indicador 3R dos participantes.</p>
        </div>
      )}

      {loading3R && (
        <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
          <Loader2 className="w-8 h-8 animate-spin text-primary mb-2" />
          <p className="text-sm">Carregando indicadores 3R...</p>
        </div>
      )}

      {!loading3R && (selectedProgram || isClient) && monthly3RParticipants.length === 0 && (
        <div className="text-center py-16 text-muted-foreground bg-stone-50 border rounded-lg border-dashed">
          <User className="w-10 h-10 mx-auto mb-2 text-stone-300" />
          <p className="font-medium text-stone-700">
            {isClient
              ? 'Nenhum registro de 3R encontrado para o seu perfil.'
              : 'Nenhum participante com indicadores 3R registrado neste programa.'}
          </p>
          <p className="text-xs text-muted-foreground mt-1">
            {isClient
              ? 'Assim que os encontros forem registrados pelo educador com realizações, resultados ou região de lucro, eles aparecerão aqui.'
              : 'Os participantes vinculados a este programa aparecerão aqui com a consolidação mensal dos 3Rs.'}
          </p>
        </div>
      )}

      {!loading3R &&
        selectedProgram &&
        monthly3RParticipants.length > 0 &&
        filtered3RParticipants.length === 0 && (
          <div className="text-center py-12 text-muted-foreground bg-stone-50 border rounded-lg border-dashed">
            <p>Nenhum participante corresponde à busca "{searchTerm}".</p>
            <Button variant="link" size="sm" onClick={() => setSearchTerm('')} className="mt-1">
              Limpar filtro
            </Button>
          </div>
        )}

      {/* Seção 3Rs consolidados por participante (moldura aprovada na versão 0.0.113) */}
      {(selectedProgram || isClient) && (
        <Monthly3RSection
          participants={filtered3RParticipants}
          months={monthly3R}
          loading={false}
        />
      )}
    </div>
  )
}
