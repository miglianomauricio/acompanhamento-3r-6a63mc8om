import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Users,
  FileText,
  Phone,
  Sparkles,
  Laptop,
  UsersRound,
  Sprout,
  Mountain,
  ChevronDown,
  Building2,
  UserCheck,
  Compass,
  ArrowRight,
  type LucideIcon,
} from 'lucide-react'
import { HomeJourneyCard, type HomeCardTone } from '@/components/home/HomeJourneyCard'
import { JourneyLandscape } from '@/components/home/JourneyLandscape'
import { getHomeDashboard, type HomeDashboardData } from '@/services/home-dashboard'

/** Normaliza nome de programa para casar com o banco (sem acento, pontuação ou caixa). */
function normalizeName(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z ]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

interface ExperienceConfig {
  title: string
  subtitle: string
  icon: LucideIcon
  tone: HomeCardTone
  /** Nomes normalizados dos programas do banco que compõem este card. */
  programNames: string[]
}

const STAGES: { title: string; subtitle: string; dark?: boolean }[] = [
  { title: 'Entrada no Funil', subtitle: 'do interesse ao contato', dark: true },
  { title: 'Acesso metanoia', subtitle: 'o início da jornada' },
  { title: 'Construção da Cultura', subtitle: 'experiência principal' },
  { title: 'Consolidação da Cultura', subtitle: 'aprofundamento e desdobramentos' },
  { title: 'Cultivo da Cultura', subtitle: 'continuidade e expansão' },
]

const EXPERIENCES: Record<string, ExperienceConfig> = {
  sing: {
    title: 'Sing',
    subtitle: 'encontro inicial com a metanoia',
    icon: Sparkles,
    tone: 'yellow',
    programNames: ['sing'],
  },
  altaPotencia: {
    title: 'Metanoia Alta Potência',
    subtitle: 'experiência digital com tecnologia',
    icon: Laptop,
    tone: 'green',
    programNames: ['metanoia alta potencia'],
  },
  riquezas: {
    title: 'Metanoia Riquezas',
    subtitle: 'vivência presencial com apoio da tecnologia',
    icon: UsersRound,
    tone: 'blue',
    programNames: ['metanoia riquezas'],
  },
  devir: {
    title: 'Devir',
    subtitle: 'formação para ampliar a atuação',
    icon: Sprout,
    tone: 'green',
    programNames: ['metanoia devir'],
  },
  comunidade: {
    title: 'Comunidade',
    subtitle: 'conexão, troca e aprendizagem contínua',
    icon: Users,
    tone: 'purple',
    programNames: ['comunidade'],
  },
  maestria: {
    title: 'Maestria',
    subtitle: 'continuidade da jornada e expansão das conquistas',
    icon: Mountain,
    tone: 'blue',
    programNames: ['metanoia maestria'],
  },
}

const FUNNEL_LEADS_PATH = '/admin/leads'

function FunnelArrow() {
  return (
    <div className="flex justify-center py-1 text-emerald-700/60" aria-hidden="true">
      <ChevronDown className="h-5 w-5" />
    </div>
  )
}

function StageHeader({
  index,
  title,
  subtitle,
  dark,
}: {
  index: number
  title: string
  subtitle: string
  dark?: boolean
}) {
  return (
    <div
      className={
        dark
          ? 'flex items-center gap-3 rounded-2xl bg-emerald-950 px-4 py-3 text-white shadow-sm'
          : 'flex items-center gap-3 rounded-2xl bg-stone-100/80 px-4 py-3 text-emerald-950'
      }
    >
      <span
        className={
          dark
            ? 'flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-base font-bold text-emerald-950'
            : 'flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-900 text-base font-bold text-white'
        }
      >
        {index}
      </span>
      <span className="min-w-0">
        <span className="block text-base font-bold leading-tight">{title}</span>
        <span className="block text-xs leading-snug opacity-80">{subtitle}</span>
      </span>
    </div>
  )
}

export default function HomeDashboard() {
  const [data, setData] = useState<HomeDashboardData | null>(null)
  const [error, setError] = useState(false)

  useEffect(() => {
    let active = true
    getHomeDashboard()
      .then((res) => active && setData(res))
      .catch(() => active && setError(true))
    return () => {
      active = false
    }
  }, [])

  /** Conta clientes com vínculo ativo de um card (soma dos programas que o compõem). */
  const experience = useMemo(() => {
    const result: Record<string, { count: number | null; to: string }> = {}
    for (const [key, cfg] of Object.entries(EXPERIENCES)) {
      const matches = (data?.programas ?? []).filter((p) =>
        cfg.programNames.includes(normalizeName(p.nome)),
      )
      const count = data ? matches.reduce((sum, p) => sum + p.total, 0) : null
      // Comunidade não tem programa cadastrado: leva à lista geral de clientes.
      const to = matches.length > 0 ? `/participants?program=${matches[0].id}` : '/participants'
      result[key] = { count, to }
    }
    return result
  }, [data])

  const funnel = data?.funil
  const fail = error ? 'Não foi possível carregar os números.' : null

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 p-4 md:p-6">
      <div>
        <h1 className="text-2xl font-bold text-emerald-950">Jornada Metanoia</h1>
        <p className="text-sm text-stone-600">
          Do interesse à expansão: quantas pessoas estão em cada etapa agora.
        </p>
        {fail && <p className="mt-2 text-sm text-red-600">{fail}</p>}
      </div>

      <div className="grid gap-5 lg:grid-cols-5">
        {/* Coluna 1 — funil de entrada */}
        <div className="space-y-3">
          <StageHeader index={1} {...STAGES[0]} />
          <div className="rounded-3xl bg-emerald-100/60 p-3">
            <HomeJourneyCard
              to={FUNNEL_LEADS_PATH}
              title="Respondentes do quiz"
              subtitle="pessoas que responderam ao quiz"
              icon={Users}
              tone="light"
              count={funnel ? funnel.respondentes : null}
            />
            <FunnelArrow />
            <HomeJourneyCard
              to={FUNNEL_LEADS_PATH}
              title="Preenchimento completo"
              subtitle="respondentes com todos os dados de contato"
              icon={FileText}
              tone="light"
              count={funnel ? funnel.preenchimento_completo : null}
            />
            <FunnelArrow />
            <HomeJourneyCard
              to={FUNNEL_LEADS_PATH}
              title="Solicitou retorno"
              subtitle="pessoas que pediram contato da metanoia"
              icon={Phone}
              tone="light"
              count={funnel ? funnel.solicitou_retorno : null}
            />
          </div>
        </div>

        {/* Coluna 2 — Acesso metanoia */}
        <div className="space-y-3">
          <StageHeader index={2} {...STAGES[1]} />
          <HomeJourneyCard
            {...EXPERIENCES.sing}
            to={experience.sing.to}
            count={experience.sing.count}
            countLabel="clientes"
          />
          <HomeJourneyCard
            {...EXPERIENCES.altaPotencia}
            to={experience.altaPotencia.to}
            count={experience.altaPotencia.count}
            countLabel="clientes"
          />
        </div>

        {/* Coluna 3 — Construção da Cultura */}
        <div className="space-y-3">
          <StageHeader index={3} {...STAGES[2]} />
          <HomeJourneyCard
            {...EXPERIENCES.riquezas}
            to={experience.riquezas.to}
            count={experience.riquezas.count}
            countLabel="clientes"
          />
        </div>

        {/* Coluna 4 — Consolidação da Cultura */}
        <div className="space-y-3">
          <StageHeader index={4} {...STAGES[3]} />
          <HomeJourneyCard
            {...EXPERIENCES.devir}
            to={experience.devir.to}
            count={experience.devir.count}
            countLabel="clientes"
          />
          <HomeJourneyCard
            {...EXPERIENCES.comunidade}
            to={experience.comunidade.to}
            count={experience.comunidade.count}
            countLabel="clientes"
          />
        </div>

        {/* Coluna 5 — Cultivo da Cultura */}
        <div className="space-y-3">
          <StageHeader index={5} {...STAGES[4]} />
          <HomeJourneyCard
            {...EXPERIENCES.maestria}
            to={experience.maestria.to}
            count={experience.maestria.count}
            countLabel="clientes"
          />
        </div>
      </div>

      <JourneyLandscape />

      {/* Meu espaço de trabalho — Ambiente de Trabalho do Educador */}
      <section className="space-y-4 pt-4 border-t border-stone-200/80">
        <div>
          <h2 className="text-xl font-bold text-emerald-950 font-serif">Meu espaço de trabalho</h2>
          <p className="text-sm text-stone-600 mt-1">
            Escolha uma perspectiva para preparar e acompanhar sua atuação educativa.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {/* Cartão Empresas */}
          <Link
            to="/acompanhamento?perspectiva=empresas"
            className="group relative flex flex-col justify-between rounded-2xl border border-stone-200 bg-white p-5 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-emerald-300 hover:shadow-md"
          >
            <div className="space-y-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-800 transition-colors group-hover:bg-emerald-900 group-hover:text-white">
                <Building2 className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-emerald-950 group-hover:text-emerald-900">
                  Empresas
                </h3>
                <p className="mt-1 text-xs text-stone-600 leading-relaxed">
                  Visão sistêmica dos negócios e suas transformações.
                </p>
              </div>
            </div>
            <div className="mt-4 flex items-center text-xs font-semibold text-emerald-900 group-hover:text-emerald-700">
              <span>Acessar perspectiva</span>
              <ArrowRight className="ml-1.5 h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
            </div>
          </Link>

          {/* Cartão Líderes */}
          <Link
            to="/acompanhamento?perspectiva=lideres"
            className="group relative flex flex-col justify-between rounded-2xl border border-stone-200 bg-white p-5 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-emerald-300 hover:shadow-md"
          >
            <div className="space-y-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-amber-800 transition-colors group-hover:bg-emerald-900 group-hover:text-white">
                <UserCheck className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-emerald-950 group-hover:text-emerald-900">
                  Líderes
                </h3>
                <p className="mt-1 text-xs text-stone-600 leading-relaxed">
                  Jornadas individuais e desenvolvimento das pessoas.
                </p>
              </div>
            </div>
            <div className="mt-4 flex items-center text-xs font-semibold text-emerald-900 group-hover:text-emerald-700">
              <span>Acessar perspectiva</span>
              <ArrowRight className="ml-1.5 h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
            </div>
          </Link>

          {/* Cartão Programas */}
          <Link
            to="/acompanhamento?perspectiva=programas"
            className="group relative flex flex-col justify-between rounded-2xl border border-stone-200 bg-white p-5 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-emerald-300 hover:shadow-md"
          >
            <div className="space-y-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-800 transition-colors group-hover:bg-emerald-900 group-hover:text-white">
                <Compass className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-emerald-950 group-hover:text-emerald-900">
                  Programas
                </h3>
                <p className="mt-1 text-xs text-stone-600 leading-relaxed">
                  Planejamento e acompanhamento de experiências coletivas.
                </p>
              </div>
            </div>
            <div className="mt-4 flex items-center text-xs font-semibold text-emerald-900 group-hover:text-emerald-700">
              <span>Acessar perspectiva</span>
              <ArrowRight className="ml-1.5 h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
            </div>
          </Link>
        </div>
      </section>
    </div>
  )
}
