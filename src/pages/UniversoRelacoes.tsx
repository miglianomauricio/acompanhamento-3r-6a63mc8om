import { useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import {
  Sprout,
  Hammer,
  Users,
  Leaf,
  Footprints,
  Link2,
  Landmark,
  Boxes,
  ShieldCheck,
  Building2,
  UserRound,
  Handshake,
  MessageSquareText,
  Lightbulb,
  CheckSquare,
} from 'lucide-react'
import { useAuth } from '@/hooks/use-auth'
import { TerritorioCard, type UniversoTerritorio } from '@/components/universo/TerritorioCards'
import { loadIndicadoresUniverso, type IndicadorEstado } from '@/services/universo-relacoes'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'

const TERRITORIOS: UniversoTerritorio[] = [
  {
    id: 'oportunidades',
    nome: 'Oportunidades',
    lema: 'Conectar e expandir relações',
    descricao:
      'Abre caminhos: novas pessoas, novas organizações e novas parcerias que ainda não fazem parte da jornada.',
  },
  {
    id: 'construcao',
    nome: 'Construção',
    lema: 'Desenvolver pessoas e obras',
    descricao:
      'Onde o trabalho acontece: acompanhamento próximo, desenvolvimento de pessoas e realização de obras.',
  },
  {
    id: 'consolidacao',
    nome: 'Consolidação',
    lema: 'Aprofundar relações e comunidade',
    descricao:
      'Aprofunda o que existe: relações maduras, vínculos firmes e uma comunidade que se sustenta.',
  },
  {
    id: 'cultivo',
    nome: 'Cultivo',
    lema: 'Expandir relações e comunidade',
    descricao:
      'Cuida do crescimento contínuo: expandir o que floresce e estender a comunidade com consistência.',
  },
]

const MESAS: UniversoTerritorio[] = [
  {
    id: 'mesa-pessoas',
    nome: 'Mesa de Pessoas',
    lema: 'Cada pessoa, sua jornada',
    descricao:
      'Relações pessoa a pessoa: acesse a listagem institucional de todas as fichas no Universo de Pessoas.',
    to: '/universo-de-pessoas',
  },
  {
    id: 'mesa-obras',
    nome: 'Mesa de Obras',
    lema: 'Obras que transformam',
    descricao:
      'Organizações, obras e os resultados construídos em parceria: acesse a listagem no Universo de Obras.',
    to: '/universo-de-obras',
  },
  {
    id: 'mesa-vinculos',
    nome: 'Mesa de Vínculos',
    lema: 'O que nos une',
    descricao: 'Participações, responsabilidades e autorizações — quem cuida de quê.',
  },
  {
    id: 'mesa-pegadas',
    nome: 'Mesa de Pegadas',
    lema: 'O caminho deixado',
    descricao: 'Conversas, descobertas e compromissos — o rastro real da jornada.',
  },
]

function IndicadorVazio({ rotulo }: { rotulo: string }) {
  return (
    <div className="flex min-h-[76px] flex-col justify-center rounded-xl border border-dashed border-stone-300 bg-stone-50/70 px-4 py-3">
      <span className="text-sm font-medium text-stone-600">{rotulo}</span>
      <span className="mt-0.5 text-xs text-stone-500">
        Aguardando consulta autorizada — valor não disponível
      </span>
    </div>
  )
}

function IndicadorNumero({
  rotulo,
  valor,
  detalhe,
  icone: Icone,
}: {
  rotulo: string
  valor: number
  detalhe?: string
  icone: React.ComponentType<{ className?: string }>
}) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-emerald-900/10 bg-white px-4 py-3 shadow-sm">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
        <Icone className="h-5 w-5" />
      </span>
      <div className="min-w-0">
        <p className="font-serif text-2xl font-semibold leading-none text-emerald-950">
          {valor.toLocaleString('pt-BR')}
        </p>
        <p className="mt-1 truncate text-xs font-medium text-stone-600">
          {rotulo}
          {detalhe ? ` — ${detalhe}` : ''}
        </p>
      </div>
    </div>
  )
}

function IndicadoresPatrimonio() {
  const [estado, setEstado] = useState<IndicadorEstado>({ kind: 'carregando' })

  useEffect(() => {
    let active = true
    loadIndicadoresUniverso().then((res) => {
      if (active) setEstado(res)
    })
    return () => {
      active = false
    }
  }, [])

  if (estado.kind === 'carregando') {
    return (
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-hidden="true">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-[76px] rounded-xl" />
        ))}
      </div>
    )
  }

  if (estado.kind === 'indisponivel') {
    return (
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <IndicadorVazio rotulo="Pessoas" />
        <IndicadorVazio rotulo="Obras" />
        <IndicadorVazio rotulo="Vínculos" />
        <IndicadorVazio rotulo="Pegadas" />
      </div>
    )
  }

  const { dados } = estado
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <IndicadorNumero
        rotulo="Pessoas"
        detalhe={`${dados.pessoas.participantes.toLocaleString('pt-BR')} fichas cadastrais`}
        valor={dados.pessoas.total}
        icone={UserRound}
      />
      <IndicadorNumero rotulo="Obras" valor={dados.obras.total} icone={Building2} />
      <IndicadorNumero
        rotulo="Vínculos"
        detalhe={`${dados.vinculos.participacoes_ativas.toLocaleString('pt-BR')} participações, ${dados.vinculos.responsabilidades_ativas.toLocaleString('pt-BR')} responsabilidades ativas`}
        valor={dados.vinculos.total}
        icone={Handshake}
      />
      <IndicadorNumero
        rotulo="Pegadas"
        detalhe={`${dados.pegadas.conversas.toLocaleString('pt-BR')} conversas, ${dados.pegadas.descobertas.toLocaleString('pt-BR')} descobertas, ${dados.pegadas.compromissos.toLocaleString('pt-BR')} compromissos`}
        valor={dados.pegadas.conversas + dados.pegadas.descobertas + dados.pegadas.compromissos}
        icone={Footprints}
      />
    </div>
  )
}

function SecaoTitulo({ children, subtitulo }: { children: React.ReactNode; subtitulo?: string }) {
  return (
    <div className="mb-3">
      <h2 className="font-serif text-xl font-semibold text-emerald-950">{children}</h2>
      {subtitulo && <p className="text-sm text-stone-600">{subtitulo}</p>}
    </div>
  )
}

export default function UniversoRelacoes() {
  const { user } = useAuth()
  const ehMaster = user?.role === 'admin'

  useEffect(() => {
    document.title = 'Universo de Relações | Metanoia'
  }, [])

  if (!user) return <Navigate to="/login" replace />
  if (!ehMaster) return <Navigate to="/" replace />

  return (
    <div className="flex min-h-dvh flex-col bg-stone-50">
      {/* O logotipo e a identificação do usuário (com Sair) ficam exclusivamente
          no MasterLayout — sidebar desktop / barra superior mobile — sem
          instâncias duplicadas nesta página. */}
      <main className="mx-auto w-full max-w-7xl px-4 pb-16 pt-8 md:px-6">
        {/* ── Abertura ─────────────────────────────────────────────── */}
        <section aria-labelledby="universo-titulo">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-accent">
            Patrimônio relacional
          </p>
          <h1
            id="universo-titulo"
            className="mt-2 font-serif text-3xl font-bold text-emerald-950 md:text-4xl"
          >
            Universo de Relações
          </h1>
          <p className="mt-2 max-w-2xl text-base leading-relaxed text-stone-600">
            O mapa vivo de pessoas, obras e vínculos que a Metanoia constrói e cultiva. Quatro
            territórios organizam a jornada — cada relação tem seu lugar, cada lugar tem seu
            cuidado.
          </p>
        </section>

        {/* ── Indicadores do patrimônio relacional ──────────────────── */}
        <section aria-labelledby="indicadores-titulo" className="mt-10">
          <SecaoTitulo subtitulo="Somente o que é obtido por consulta autorizada ao backend.">
            <span id="indicadores-titulo">Indicadores do patrimônio relacional</span>
          </SecaoTitulo>
          <IndicadoresPatrimonio />
        </section>

        {/* ── Quatro territórios ─────────────────────────────────────── */}
        <section aria-labelledby="territorios-titulo" className="mt-10">
          <SecaoTitulo subtitulo="Cada território reúne relações com um mesmo cuidado.">
            <span id="territorios-titulo">Territórios de atuação</span>
          </SecaoTitulo>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {TERRITORIOS.map((t, i) => (
              <TerritorioCard
                key={t.id}
                territorio={t}
                placeholder
                placeholderLabel={`Território ${i + 1} — em construção`}
                icone={[Sprout, Hammer, Users, Leaf][i]}
              />
            ))}
          </div>
        </section>

        {/* ── Acessos às futuras Mesas ───────────────────────────────── */}
        <section aria-labelledby="mesas-titulo" className="mt-10">
          <SecaoTitulo subtitulo="Cada mesa abre seu próprio espaço de trabalho — as listagens de Pessoas, Obras e Vínculos já estão disponíveis.">
            <span id="mesas-titulo">Mesas</span>
          </SecaoTitulo>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {MESAS.map((m, i) =>
              m.id === 'mesa-pessoas' ? (
                <TerritorioCard
                  key={m.id}
                  territorio={{ ...m, to: '/universo-de-pessoas' }}
                  icone={Users}
                />
              ) : m.id === 'mesa-obras' ? (
                <TerritorioCard
                  key={m.id}
                  territorio={{ ...m, to: '/universo-de-obras' }}
                  icone={Building2}
                />
              ) : m.id === 'mesa-vinculos' ? (
                <TerritorioCard
                  key={m.id}
                  territorio={{ ...m, to: '/universo-de-vinculos' }}
                  icone={Link2}
                />
              ) : (
                <TerritorioCard
                  key={m.id}
                  territorio={m}
                  placeholder
                  placeholderLabel="Mesa em construção"
                  icone={[Building2, Footprints][i - 2]}
                />
              ),
            )}
          </div>
        </section>

        {/* ── Espaços reservados ─────────────────────────────────────── */}
        <section aria-labelledby="reservados-titulo" className="mt-10">
          <SecaoTitulo subtitulo="Áreas já previstas na arquitetura do Universo — aguardam sua entrega.">
            <span id="reservados-titulo">Espaços reservados</span>
          </SecaoTitulo>
          <div className="grid gap-4 sm:grid-cols-2">
            <TerritorioCard
              territorio={{
                id: 'governanca',
                nome: 'Governança e Integridade',
                lema: '',
                descricao:
                  'Painel de governança, integridade e conformidade das relações — espaço reservado.',
              }}
              icone={ShieldCheck}
              placeholder
              placeholderLabel="Em breve"
            />
            <TerritorioCard
              territorio={{
                id: 'importacoes',
                nome: 'Central de Importações',
                lema: '',
                descricao: 'Importação e integração de dados de outras fontes — espaço reservado.',
              }}
              icone={Boxes}
              placeholder
              placeholderLabel="Em breve"
            />
          </div>
        </section>
      </main>

      {/* ── Rodapé institucional ─────────────────────────────────────── */}
      <footer className="mt-auto border-t border-emerald-900/10 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-1 px-4 py-6 text-sm text-stone-600 md:flex-row md:items-center md:justify-between md:px-6">
          <p className="font-serif text-base font-semibold text-emerald-950">Metanoia</p>
          <p className="text-xs">Jornadas de Desenvolvimento · Universo de Relações</p>
        </div>
      </footer>
    </div>
  )
}
