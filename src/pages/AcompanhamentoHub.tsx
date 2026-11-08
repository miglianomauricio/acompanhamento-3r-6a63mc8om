import { useState, useEffect, useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useAuth } from '@/hooks/use-auth'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { Skeleton } from '@/components/ui/skeleton'
import { Building2, Users, Compass, Search, Briefcase, Filter, X, RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { getCompanies, type CompanyRecord } from '@/services/companies'
import { getPrograms, type Program } from '@/services/programs'
import { isMetanoiaProgram, displayProgramName } from '@/lib/program-utils'
import {
  formatCompositeCohortName,
  formatCompositeSessionName,
  extractEducationYear,
} from '@/lib/educational-naming'
import { AcompanhamentoCompanyCard } from '@/components/acompanhamento/AcompanhamentoCompanyCard'
import {
  AcompanhamentoPersonCard,
  type AcompanhamentoPersonItem,
} from '@/components/acompanhamento/AcompanhamentoPersonCard'
import { AcompanhamentoProgramCard } from '@/components/acompanhamento/AcompanhamentoProgramCard'
import pb from '@/lib/pocketbase/client'

export default function AcompanhamentoHub() {
  const { user } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()

  const perspectivaParam = searchParams.get('perspectiva') || 'empresas'
  const activeTab = ['empresas', 'lideres', 'programas'].includes(perspectivaParam)
    ? perspectivaParam
    : 'empresas'

  const [search, setSearch] = useState('')

  // Filtros combináveis da perspectiva Líderes (preservados na URL - Frente C)
  const filterProgram = searchParams.get('programa') || 'todos'
  const filterCohort = searchParams.get('turma') || 'todas'
  const filterYear = searchParams.get('ano') || 'todos'
  const filterStatus = searchParams.get('situacao') || 'todos' // 'todos' | 'ativos' | 'concluidos'

  // Dados reais
  const [companies, setCompanies] = useState<CompanyRecord[]>([])
  const [people, setPeople] = useState<AcompanhamentoPersonItem[]>([])
  const [programs, setPrograms] = useState<Program[]>([])
  const [allCohorts, setAllCohorts] = useState<any[]>([])
  const [participantCountsByCompany, setParticipantCountsByCompany] = useState<Map<string, number>>(
    new Map(),
  )
  const [participantCountsByProgram, setParticipantCountsByProgram] = useState<Map<string, number>>(
    new Map(),
  )

  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false

    async function loadData() {
      try {
        setLoading(true)

        const [comps, progs, participants, users, ppRecords, cohortsList] = await Promise.all([
          getCompanies().catch(() => [] as CompanyRecord[]),
          getPrograms().catch(() => [] as Program[]),
          pb
            .collection('participants')
            .getFullList({
              sort: 'name',
              expand: 'program_id,company_id',
            })
            .catch(() => []),
          pb
            .collection('users')
            .getFullList({
              sort: 'name',
            })
            .catch(() => []),
          pb
            .collection('participant_programs')
            .getFullList({
              expand: 'cohort_id',
            })
            .catch(() => []),
          pb
            .collection('cohorts')
            .getFullList({
              sort: 'name',
            })
            .catch(() => []),
        ])

        if (cancelled) return

        // Metanoia programs
        const metanoiaProgs = progs.filter((p) => isMetanoiaProgram(p.name))
        setPrograms(metanoiaProgs)
        setCompanies(comps)
        setAllCohorts(cohortsList)

        // Contagem de participantes por empresa
        const compCountMap = new Map<string, number>()
        for (const p of participants) {
          if (p.company_id) {
            compCountMap.set(p.company_id, (compCountMap.get(p.company_id) || 0) + 1)
          } else if (p.company) {
            const matched = comps.find((c) => c.name.toLowerCase() === p.company.toLowerCase())
            if (matched) {
              compCountMap.set(matched.id, (compCountMap.get(matched.id) || 0) + 1)
            }
          }
        }
        setParticipantCountsByCompany(compCountMap)

        // Contagem de participantes por programa
        const progCountMap = new Map<string, number>()
        for (const pp of ppRecords) {
          if (pp.program_id) {
            progCountMap.set(pp.program_id, (progCountMap.get(pp.program_id) || 0) + 1)
          }
        }
        for (const p of participants) {
          if (p.program_id && !progCountMap.has(p.program_id)) {
            progCountMap.set(p.program_id, (progCountMap.get(p.program_id) || 0) + 1)
          }
        }
        setParticipantCountsByProgram(progCountMap)

        // Mapa de vínculos de participant_programs agrupados por participant_id
        const ppByParticipant = new Map<string, any[]>()
        for (const pp of ppRecords) {
          if (!pp.participant_id) continue
          const currentList = ppByParticipant.get(pp.participant_id) || []
          currentList.push(pp)
          ppByParticipant.set(pp.participant_id, currentList)
        }

        // Mapa de cohorts para lookup rápido
        const cohortMap = new Map<string, any>()
        for (const c of cohortsList) {
          cohortMap.set(c.id, c)
        }

        // Unificar Líderes / Pessoas (garantindo que cada pessoa apareça UMA ÚNICA VEZ)
        const peopleList: AcompanhamentoPersonItem[] = []
        const participantUserIds = new Set<string>()

        for (const p of participants) {
          if (p.user_id) participantUserIds.add(p.user_id)
          const progName = p.expand?.program_id?.name
            ? displayProgramName(p.expand.program_id.name)
            : undefined

          // Coleta todos os programas vinculados (tanto de participants quanto participant_programs)
          const pLinks = ppByParticipant.get(p.id) || []
          const programIdSet = new Set<string>()
          const cohortIdSet = new Set<string>()
          const yearSet = new Set<string>()
          const statusSet = new Set<string>()

          if (p.program_id) programIdSet.add(p.program_id)
          if (p.status) statusSet.add(p.status.toLowerCase())

          for (const link of pLinks) {
            if (link.program_id) programIdSet.add(link.program_id)
            if (link.cohort_id) {
              cohortIdSet.add(link.cohort_id)
              const cohortObj = link.expand?.cohort_id || cohortMap.get(link.cohort_id)
              const y = extractEducationYear(cohortObj?.start_date)
              if (y && y !== 'Ano não informado') yearSet.add(y)
            }
            if (link.status) statusSet.add(link.status.toLowerCase())
          }

          peopleList.push({
            id: p.id,
            name: p.name || 'Sem nome',
            email: p.email || '',
            role: p.role || 'Líder / Participante',
            company: p.expand?.company_id?.name || p.company || '',
            company_id: p.company_id,
            program_id: p.program_id,
            programName: progName,
            isParticipant: true,
            participantId: p.id,
            userId: p.user_id,
            programIds: Array.from(programIdSet),
            cohortIds: Array.from(cohortIdSet),
            years: Array.from(yearSet),
            status: p.status || 'ativo',
            statuses: Array.from(statusSet),
          })
        }

        // Adicionar usuários que ainda não têm registro em participants
        for (const u of users) {
          if (participantUserIds.has(u.id)) continue
          peopleList.push({
            id: u.id,
            name: u.name || u.email || 'Usuário',
            email: u.email || '',
            role: u.role || 'Usuário',
            company: u.company || '',
            isParticipant: false,
            userId: u.id,
            programIds: [],
            cohortIds: [],
            years: [],
            status: 'ativo',
            statuses: ['ativo'],
          })
        }

        peopleList.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
        setPeople(peopleList)
      } catch (err) {
        console.error('Erro ao carregar dados do Hub de Acompanhamento:', err)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    loadData()

    return () => {
      cancelled = true
    }
  }, [])

  const handleTabChange = (val: string) => {
    setSearchParams({ perspectiva: val })
    setSearch('')
  }

  // Filtros de busca
  const q = search.trim().toLowerCase()

  const filteredCompanies = useMemo(() => {
    if (!q) return companies
    return companies.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        (c.razao_social && c.razao_social.toLowerCase().includes(q)) ||
        (c.contact && c.contact.toLowerCase().includes(q)),
    )
  }, [companies, q])

  // Opções de turmas filtradas conforme o programa selecionado
  const availableCohorts = useMemo(() => {
    if (filterProgram === 'todos') {
      return allCohorts
    }
    return allCohorts.filter((c) => c.program_id === filterProgram)
  }, [allCohorts, filterProgram])

  // Anos de educação disponíveis a partir das turmas reais
  const availableYears = useMemo(() => {
    const yearsSet = new Set<string>()
    for (const c of allCohorts) {
      if (filterProgram !== 'todos' && c.program_id !== filterProgram) continue
      const y = extractEducationYear(c.start_date)
      if (y && y !== 'Ano não informado') yearsSet.add(y)
    }
    return Array.from(yearsSet).sort().reverse()
  }, [allCohorts, filterProgram])

  // Atualização dos filtros na URL preservando outros parâmetros
  const updateLeaderFilter = (key: string, value: string) => {
    const next = new URLSearchParams(searchParams)
    if (value === 'todos' || value === 'todas') {
      next.delete(key)
    } else {
      next.set(key, value)
    }
    // Se mudou o programa e a turma selecionada não pertence ao novo programa, reseta a turma
    if (key === 'programa') {
      next.delete('turma')
    }
    setSearchParams(next)
  }

  const resetLeaderFilters = () => {
    const next = new URLSearchParams(searchParams)
    next.delete('programa')
    next.delete('turma')
    next.delete('ano')
    next.delete('situacao')
    setSearchParams(next)
    setSearch('')
  }

  const hasActiveLeaderFilters =
    filterProgram !== 'todos' ||
    filterCohort !== 'todas' ||
    filterYear !== 'todos' ||
    filterStatus !== 'todos' ||
    !!q

  // Filtragem combinada da lista de Líderes
  const filteredPeople = useMemo(() => {
    return people.filter((p) => {
      // 1. Busca textual (nome, email, empresa, cargo)
      if (q) {
        const matchesQ =
          p.name.toLowerCase().includes(q) ||
          p.email.toLowerCase().includes(q) ||
          (p.company && p.company.toLowerCase().includes(q)) ||
          (p.role && p.role.toLowerCase().includes(q))
        if (!matchesQ) return false
      }

      // 2. Filtro de Programa
      if (filterProgram !== 'todos') {
        const hasProg =
          p.program_id === filterProgram || (p.programIds && p.programIds.includes(filterProgram))
        if (!hasProg) return false
      }

      // 3. Filtro de Turma
      if (filterCohort !== 'todas') {
        const hasCohort = p.cohortIds && p.cohortIds.includes(filterCohort)
        if (!hasCohort) return false
      }

      // 4. Filtro de Ano
      if (filterYear !== 'todos') {
        if (filterYear === 'sem_ano') {
          // Exibir pessoas que não possuem ano confiável de ciclo/turma
          const hasAnyYear = p.years && p.years.length > 0
          if (hasAnyYear) return false
        } else {
          const hasYear = p.years && p.years.includes(filterYear)
          if (!hasYear) return false
        }
      }

      // 5. Filtro de Situação (todos | ativos | concluidos)
      if (filterStatus !== 'todos') {
        const allStatuses =
          p.statuses && p.statuses.length > 0 ? p.statuses : [p.status?.toLowerCase() || 'ativo']

        if (filterStatus === 'ativos') {
          const isAtivo = allStatuses.some((s) => s === 'ativo')
          if (!isAtivo) return false
        } else if (filterStatus === 'concluidos') {
          const isConcluido = allStatuses.some(
            (s) => s === 'concluido' || s === 'concluído' || s === 'encerrado',
          )
          if (!isConcluido) return false
        }
      }

      return true
    })
  }, [people, q, filterProgram, filterCohort, filterYear, filterStatus])

  const filteredPrograms = useMemo(() => {
    if (!q) return programs
    return programs.filter((p) => p.name.toLowerCase().includes(q))
  }, [programs, q])

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-12">
      {/* Cabeçalho */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-stone-200 pb-5">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-800">
            <Briefcase className="w-4 h-4" />
            <span>Ambiente de Trabalho do Educador</span>
          </div>
          <h1 className="text-3xl font-serif font-bold text-emerald-950 mt-1">
            {activeTab === 'empresas'
              ? 'Arquitetura das Obras'
              : activeTab === 'lideres'
                ? 'Anatomia de Líderes'
                : 'Experiências dos Programas'}
          </h1>
          <p className="text-sm text-stone-600 mt-1">
            Escolha uma perspectiva para preparar e acompanhar sua atuação educativa.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Badge
            variant="outline"
            className="bg-emerald-50 text-emerald-900 border-emerald-200 px-3 py-1 text-xs"
          >
            3 Mesas de Atuação
          </Badge>
        </div>
      </div>

      {/* Tabs das 3 Perspectivas */}
      <Tabs value={activeTab} onValueChange={handleTabChange} className="space-y-6">
        <TabsList className="grid grid-cols-3 w-full max-w-xl bg-stone-100 p-1 rounded-xl">
          <TabsTrigger
            value="empresas"
            className="flex items-center gap-2 data-[state=active]:bg-white data-[state=active]:text-emerald-950 data-[state=active]:shadow-sm rounded-lg py-2"
          >
            <Building2 className="w-4 h-4 text-emerald-800" />
            <span className="font-medium text-sm">Obras</span>
          </TabsTrigger>
          <TabsTrigger
            value="lideres"
            className="flex items-center gap-2 data-[state=active]:bg-white data-[state=active]:text-emerald-950 data-[state=active]:shadow-sm rounded-lg py-2"
          >
            <Users className="w-4 h-4 text-amber-800" />
            <span className="font-medium text-sm">Líderes</span>
          </TabsTrigger>
          <TabsTrigger
            value="programas"
            className="flex items-center gap-2 data-[state=active]:bg-white data-[state=active]:text-emerald-950 data-[state=active]:shadow-sm rounded-lg py-2"
          >
            <Compass className="w-4 h-4 text-blue-800" />
            <span className="font-medium text-sm">Programas</span>
          </TabsTrigger>
        </TabsList>

        {/* Barra de Pesquisa */}
        <div className="relative max-w-md">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-400" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              activeTab === 'empresas'
                ? 'Buscar obra por nome ou contato...'
                : activeTab === 'lideres'
                  ? 'Buscar líder por nome, e-mail ou obra...'
                  : 'Buscar programa Metanoia...'
            }
            className="pl-10 bg-white border-stone-200 focus-visible:ring-emerald-700"
          />
        </div>

        {/* ===================== ABA EMPRESAS ===================== */}
        <TabsContent value="empresas" className="space-y-4 focus-visible:outline-none">
          <div className="bg-emerald-50/60 border border-emerald-100 rounded-xl p-4 text-xs text-emerald-950 flex items-start gap-3">
            <Building2 className="w-4 h-4 text-emerald-800 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">
                Mesa 1: Visão sistêmica dos negócios e suas transformações
              </p>
              <p className="text-emerald-800/80 mt-0.5">
                Selecione uma obra para acessar sua visão sistêmica, membros ativos, indicadores e
                contratos.
              </p>
            </div>
          </div>

          {loading ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {[...Array(6)].map((_, i) => (
                <Skeleton key={i} className="h-32 rounded-xl" />
              ))}
            </div>
          ) : filteredCompanies.length === 0 ? (
            <Card className="text-center py-12 border-dashed">
              <CardContent className="space-y-2">
                <Building2 className="w-8 h-8 text-stone-400 mx-auto" />
                <p className="font-medium text-stone-700">Nenhuma obra encontrada</p>
                <p className="text-xs text-stone-500">Tente ajustar o termo de busca.</p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {filteredCompanies.map((c) => (
                <AcompanhamentoCompanyCard
                  key={c.id}
                  company={c}
                  count={participantCountsByCompany.get(c.id) || 0}
                />
              ))}
            </div>
          )}
        </TabsContent>

        {/* ===================== ABA LÍDERES ===================== */}
        <TabsContent value="lideres" className="space-y-4 focus-visible:outline-none">
          <div className="bg-amber-50/60 border border-amber-100 rounded-xl p-4 text-xs text-amber-950 flex items-start gap-3">
            <Users className="w-4 h-4 text-amber-800 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">
                Mesa 2: Jornadas individuais e desenvolvimento das pessoas
              </p>
              <p className="text-amber-800/80 mt-0.5">
                Selecione um líder para acessar sua jornada, histórico de conversas, Raio-X,
                compromissos e relatório.
              </p>
            </div>
          </div>

          {/* CONTROLES VISUAIS DOS FILTROS COMBINÁVEIS (Frente C) */}
          <div className="p-3.5 rounded-xl border border-stone-200 bg-white/90 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-stone-700">
                <Filter className="w-3.5 h-3.5 text-amber-800" />
                <span>Filtros Combinados de Acompanhamento</span>
              </div>
              {hasActiveLeaderFilters && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={resetLeaderFilters}
                  className="h-7 px-2 text-xs text-stone-500 hover:text-stone-900 gap-1"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Limpar filtros</span>
                </Button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2.5">
              {/* Filtro: Programa */}
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-stone-500">Programa</label>
                <Select
                  value={filterProgram}
                  onValueChange={(val) => updateLeaderFilter('programa', val)}
                >
                  <SelectTrigger className="h-8 text-xs bg-stone-50/60 border-stone-200">
                    <SelectValue placeholder="Todos os programas" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="todos">Todos os programas</SelectItem>
                    {programs.map((prog) => (
                      <SelectItem key={prog.id} value={prog.id}>
                        {displayProgramName(prog.name)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Filtro: Turma / Ciclo */}
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-stone-500">Turma / Ciclo</label>
                <Select
                  value={filterCohort}
                  onValueChange={(val) => updateLeaderFilter('turma', val)}
                >
                  <SelectTrigger className="h-8 text-xs bg-stone-50/60 border-stone-200">
                    <SelectValue placeholder="Todas as turmas" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="todas">Todas as turmas</SelectItem>
                    {availableCohorts.map((cohort) => {
                      const prog = programs.find((pr) => pr.id === cohort.program_id)
                      const progName = prog ? displayProgramName(prog.name) : undefined
                      const compName = formatCompositeCohortName(progName, cohort.name)
                      return (
                        <SelectItem key={cohort.id} value={cohort.id}>
                          {compName}
                        </SelectItem>
                      )
                    })}
                  </SelectContent>
                </Select>
              </div>

              {/* Filtro: Ano de Participação */}
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-stone-500">Ano da Experiência</label>
                <Select value={filterYear} onValueChange={(val) => updateLeaderFilter('ano', val)}>
                  <SelectTrigger className="h-8 text-xs bg-stone-50/60 border-stone-200">
                    <SelectValue placeholder="Todos os anos" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="todos">Todos os anos</SelectItem>
                    {availableYears.map((yr) => (
                      <SelectItem key={yr} value={yr}>
                        {yr}
                      </SelectItem>
                    ))}
                    <SelectItem value="sem_ano">Ano não informado</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Filtro: Situação da Participação */}
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-stone-500">Situação</label>
                <Select
                  value={filterStatus}
                  onValueChange={(val) => updateLeaderFilter('situacao', val)}
                >
                  <SelectTrigger className="h-8 text-xs bg-stone-50/60 border-stone-200">
                    <SelectValue placeholder="Todas as situações" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="todos">Todas as situações</SelectItem>
                    <SelectItem value="ativos">Apenas ativos</SelectItem>
                    <SelectItem value="concluidos">Concluídos / Encerrados</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Contador de líderes filtrados */}
            <div className="flex items-center justify-between text-[11px] text-stone-500 pt-1 border-t border-stone-100">
              <span>
                Exibindo <strong>{filteredPeople.length}</strong> de {people.length} líderes
              </span>
              {hasActiveLeaderFilters && (
                <span className="text-amber-800 font-medium">Filtros aplicados via URL</span>
              )}
            </div>
          </div>

          {loading ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {[...Array(6)].map((_, i) => (
                <Skeleton key={i} className="h-32 rounded-xl" />
              ))}
            </div>
          ) : filteredPeople.length === 0 ? (
            <Card className="text-center py-12 border-dashed">
              <CardContent className="space-y-2">
                <Users className="w-8 h-8 text-stone-400 mx-auto" />
                <p className="font-medium text-stone-700">Nenhum líder encontrado</p>
                <p className="text-xs text-stone-500">
                  Tente ajustar ou limpar os filtros de busca.
                </p>
                {hasActiveLeaderFilters && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={resetLeaderFilters}
                    className="text-xs mt-2"
                  >
                    <RotateCcw className="w-3.5 h-3.5 mr-1" />
                    Limpar todos os filtros
                  </Button>
                )}
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {filteredPeople.map((p) => (
                <AcompanhamentoPersonCard key={p.id} person={p} />
              ))}
            </div>
          )}
        </TabsContent>

        {/* ===================== ABA PROGRAMAS ===================== */}
        <TabsContent value="programas" className="space-y-4 focus-visible:outline-none">
          <div className="bg-blue-50/60 border border-blue-100 rounded-xl p-4 text-xs text-blue-950 flex items-start gap-3">
            <Compass className="w-4 h-4 text-blue-800 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">
                Mesa 3: Planejamento e acompanhamento de experiências coletivas
              </p>
              <p className="text-blue-800/80 mt-0.5">
                Selecione um programa para filtrar líderes e turmas em formação ou andamento.
              </p>
            </div>
          </div>

          {loading ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {[...Array(4)].map((_, i) => (
                <Skeleton key={i} className="h-32 rounded-xl" />
              ))}
            </div>
          ) : filteredPrograms.length === 0 ? (
            <Card className="text-center py-12 border-dashed">
              <CardContent className="space-y-2">
                <Compass className="w-8 h-8 text-stone-400 mx-auto" />
                <p className="font-medium text-stone-700">Nenhum programa encontrado</p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {filteredPrograms.map((p) => (
                <AcompanhamentoProgramCard
                  key={p.id}
                  program={p}
                  count={participantCountsByProgram.get(p.id) || 0}
                />
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  )
}
