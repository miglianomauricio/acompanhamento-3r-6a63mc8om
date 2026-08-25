import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import pb from '@/lib/pocketbase/client'
import { useRealtime } from '@/hooks/use-realtime'
import { useAuth } from '@/hooks/use-auth'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Plus, ChevronRight } from 'lucide-react'
import { DeleteConfirmationDialog } from '@/components/DeleteConfirmationDialog'
import { canDeleteParticipant } from '@/lib/delete-permissions'
import { deleteParticipant } from '@/services/participants'
import { getPrograms } from '@/services/programs'
import { displayProgramName, isMetanoiaProgram } from '@/lib/program-utils'
import { ParticipantAvatar } from '@/components/ParticipantAvatar'
import { ProgramName } from '@/components/ProgramName'
import { useEducatorPrograms } from '@/hooks/use-educator-programs'
import { ListFilters } from '@/components/ListFilters'

export default function ParticipantsList() {
  const { user } = useAuth()
  const educatorProgramIds = useEducatorPrograms()
  const [searchParams, setSearchParams] = useSearchParams()
  const [participants, setParticipants] = useState<any[]>([])
  const [programs, setPrograms] = useState<any[]>([])
  const [search, setSearch] = useState('')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const activeProgram = searchParams.get('program') || 'all'

  useEffect(() => {
    getPrograms()
      .then((progs) => setPrograms(progs.filter((p) => isMetanoiaProgram(p.name))))
      .catch(() => {})
  }, [])

  const loadParticipants = async () => {
    try {
      let filter = ''
      if (activeProgram !== 'all') {
        filter = filter
          ? `${filter} && program_id = "${activeProgram}"`
          : `program_id = "${activeProgram}"`
      }
      if (search) {
        filter = filter ? `${filter} && name ~ "${search}"` : `name ~ "${search}"`
      }
      if (dateFrom) {
        filter = filter ? `${filter} && created >= "${dateFrom}"` : `created >= "${dateFrom}"`
      }
      if (dateTo) {
        filter = filter
          ? `${filter} && created <= "${dateTo} 23:59:59"`
          : `created <= "${dateTo} 23:59:59"`
      }
      const records = await pb.collection('participants').getFullList({
        sort: '-created',
        filter,
        expand: 'program_id,educador_id',
      })
      setParticipants(records)
    } catch (e) {
      console.error(e)
    }
  }

  useEffect(() => {
    const timer = setTimeout(loadParticipants, 300)
    return () => clearTimeout(timer)
  }, [user?.id, search, activeProgram, dateFrom, dateTo])

  useRealtime('participants', () => loadParticipants())

  const handleProgramChange = (value: string) => {
    if (value === 'all') searchParams.delete('program')
    else searchParams.set('program', value)
    setSearchParams(searchParams)
  }

  const handleClearFilters = () => {
    setSearch('')
    setDateFrom('')
    setDateTo('')
    searchParams.delete('program')
    setSearchParams(searchParams)
  }

  const programOptions = programs.map((p) => ({ id: p.id, name: displayProgramName(p.name) }))

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-serif font-bold text-primary">Participantes</h1>
          <p className="text-muted-foreground">Gerencie as jornadas de desenvolvimento</p>
        </div>
        <Button asChild>
          <Link to="/participants/new">
            <Plus className="w-4 h-4 mr-2" /> Novo Participante
          </Link>
        </Button>
      </div>

      <ListFilters
        search={search}
        onSearchChange={setSearch}
        programs={programOptions}
        selectedProgram={activeProgram}
        onProgramChange={handleProgramChange}
        dateFrom={dateFrom}
        dateTo={dateTo}
        onDateFromChange={setDateFrom}
        onDateToChange={setDateTo}
        onClear={handleClearFilters}
        searchPlaceholder="Buscar por nome..."
        dateLabel="Período"
      />

      <div className="grid gap-3">
        {participants.map((p) => (
          <div key={p.id} className="flex items-center gap-2">
            <Link to={`/participants/${p.id}/edit`} className="flex-1 min-w-0">
              <Card className="p-4 hover:border-primary/50 transition-colors group flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <ParticipantAvatar
                    name={p.name}
                    avatarUrl={p.avatar ? pb.files.getUrl(p, p.avatar) : null}
                    size="sm"
                  />
                  <div>
                    <h3 className="font-semibold text-lg group-hover:text-primary transition-colors">
                      {p.name}
                    </h3>
                    <div className="flex items-center gap-2 text-sm text-muted-foreground mt-1 flex-wrap">
                      <span>{p.role}</span>
                      <span>•</span>
                      <span>{p.company}</span>
                      {p.expand?.program_id && (
                        <>
                          <span>•</span>
                          <ProgramName
                            name={p.expand.program_id.name}
                            display={false}
                            className="text-primary"
                          />
                        </>
                      )}
                    </div>
                  </div>
                </div>
                <ChevronRight className="w-5 h-5 text-muted-foreground group-hover:text-primary" />
              </Card>
            </Link>
            {canDeleteParticipant(user, p, educatorProgramIds) && (
              <DeleteConfirmationDialog
                title="Excluir Participante"
                description={
                  <>
                    Tem certeza que deseja excluir <strong>{p.name}</strong>? Todas as conversas e
                    compromissos vinculados também serão removidos. Esta ação não pode ser desfeita.
                  </>
                }
                onConfirm={() => deleteParticipant(p.id)}
                onSuccessMessage="Participante excluído com sucesso."
              />
            )}
          </div>
        ))}
        {participants.length === 0 && (
          <div className="text-center py-12 text-muted-foreground bg-stone-50 border rounded-lg border-dashed">
            Nenhum participante encontrado.
          </div>
        )}
      </div>
    </div>
  )
}
