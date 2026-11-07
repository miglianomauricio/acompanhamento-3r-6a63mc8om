import { useState, useEffect, useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useAuth } from '@/hooks/use-auth'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { Skeleton } from '@/components/ui/skeleton'
import { Building2, Users, Compass, Search, Briefcase, Filter, X } from 'lucide-react'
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
import { formatCohortName } from '@/lib/educational-naming'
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

        // Unificar Líderes / Pessoas
        const peopleList: AcompanhamentoPersonItem[] = []
        const participantUserIds = new Set<string>()

        for (const p of participants) {
          if (p.user_id) participantUserIds.add(p.user_id)
          const progName = p.expand?.program_id?.name
            ? displayProgramName(p.expand.program_id.name)
            : undefined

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

  const filteredPeople = useMemo(() => {
    if (!q) return people
    return people.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.email.toLowerCase().includes(q) ||
        (p.company && p.company.toLowerCase().includes(q)) ||
        (p.role && p.role.toLowerCase().includes(q)),
    )
  }, [people, q])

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
          <h1 className="text-3xl font-serif font-bold text-emerald-950 mt-1">Acompanhamento</h1>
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
            <span className="font-medium text-sm">Empresas</span>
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
                ? 'Buscar empresa por nome ou contato...'
                : activeTab === 'lideres'
                  ? 'Buscar líder por nome, e-mail ou empresa...'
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
                Selecione uma empresa para acessar a visão da obra, membros ativos, indicadores e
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
                <p className="font-medium text-stone-700">Nenhuma empresa encontrada</p>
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
                <p className="text-xs text-stone-500">Tente ajustar o termo de busca.</p>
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
