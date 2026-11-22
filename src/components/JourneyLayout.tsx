import { useEffect, useState } from 'react'
import { Outlet, NavLink, Link, useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '@/hooks/use-auth'
import pb from '@/lib/pocketbase/client'
import { getCurrentParticipant } from '@/services/journey'
import { trackClientActivitySilently } from '@/services/participants'
import { ProgramName } from '@/components/ProgramName'
import { ParticipantAvatar } from '@/components/ParticipantAvatar'
import { checkRaioxOnlyMode, RaioxGateState } from '@/services/journey-gate'
import { AltaPotenciaEntryGate } from '@/components/journey/AltaPotenciaEntryGate'
import {
  Compass,
  MessageSquare,
  Sparkles,
  Trophy,
  BookOpen,
  LogOut,
  ChevronRight,
  Menu,
  X,
  User,
  ExternalLink,
  Milestone,
  MessageCircle,
  ClipboardList,
  Scale,
} from 'lucide-react'
import { Button } from '@/components/ui/button'

interface JourneyNavLink {
  label: string
  path: string
  exact?: boolean
  icon: any
  external?: boolean
}

export default function JourneyLayout() {
  const { user, signOut } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [participant, setParticipant] = useState<any>(null)
  const [loadingParticipant, setLoadingParticipant] = useState(true)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [raioxGate, setRaioxGate] = useState<RaioxGateState | null>(null)

  useEffect(() => {
    async function load() {
      if (user) {
        const p = await getCurrentParticipant(user.id, user.email)
        setParticipant(p)
        if (p?.id) {
          // Chamada silenciosa tolerante a falha que registra a última atividade do cliente
          trackClientActivitySilently(p.id)
        }
      }
      setLoadingParticipant(false)
    }
    load()
  }, [user])

  // Caminho B: checa se o participante está no modo "só Raio-X" (vínculo AP ativo
  // sem Ponto A vigente). Uma única checagem por login; reavaliada quando o
  // Raio-X é concluído no gate (evento raiox-gate-updated) ou ao trocar de usuário.
  useEffect(() => {
    const isClientRole = user?.role === 'cliente' || user?.role === 'participante'
    if (!isClientRole || !participant?.id) {
      setRaioxGate(null)
      return
    }
    let cancelled = false
    checkRaioxOnlyMode(participant).then((state) => {
      if (!cancelled) setRaioxGate(state)
    })
    return () => {
      cancelled = true
    }
  }, [user, participant?.id])

  // Reavalia o modo enxuto quando o Raio-X é concluído dentro do gate
  useEffect(() => {
    const reevaluate = () => {
      if (!participant?.id) return
      checkRaioxOnlyMode(participant).then((state) => {
        setRaioxGate(state)
      })
    }
    window.addEventListener('raiox-gate-updated', reevaluate)
    return () => window.removeEventListener('raiox-gate-updated', reevaluate)
  }, [participant?.id])

  const handleLogout = () => {
    signOut()
    navigate('/login')
  }

  // Identificar telefone do educador atribuído ao cliente
  const educator = participant?.expand?.educador_id
  const rawPhone = educator?.celular || educator?.telefone || ''
  const cleanPhone = String(rawPhone).replace(/\D/g, '')

  let whatsappNumber = cleanPhone
  if (
    whatsappNumber &&
    !whatsappNumber.startsWith('55') &&
    (whatsappNumber.length === 10 || whatsappNumber.length === 11)
  ) {
    whatsappNumber = `55${whatsappNumber}`
  }

  const clientName = participant?.name || user?.name || ''
  const whatsappMessage = encodeURIComponent(
    `Olá! Sou ${clientName ? clientName : 'participante'}, participante da Jornada Metanoia.`,
  )
  const whatsappUrl = whatsappNumber
    ? `https://wa.me/${whatsappNumber}?text=${whatsappMessage}`
    : ''

  // No piloto de pesquisas, participantes contam com o item "Pesquisas" na Jornada (desktop e mobile)
  const isClientRole = user?.role === 'cliente' || user?.role === 'participante'

  // Caminho B: enquanto o Raio-X não é concluído/validado, a jornada mostra
  // APENAS o Raio-X — nenhum outro módulo aparece na navegação.
  const raioxOnly = isClientRole && raioxGate?.raioxOnly === true

  const navLinks: JourneyNavLink[] = raioxOnly
    ? [{ label: 'Minha Jornada', path: '/jornada', exact: true, icon: Compass }]
    : isClientRole
      ? [
          { label: 'Minha Jornada', path: '/jornada', exact: true, icon: Compass },
          { label: 'Meu percurso', path: '/jornada/meu-percurso', exact: true, icon: Milestone },
          { label: 'Para aprofundar', path: '/jornada/aprofundar', icon: Sparkles },
          { label: 'Pesquisas', path: '/jornada/pesquisas', icon: ClipboardList },
          { label: 'Balanço do Desafio', path: '/jornada/balanco', icon: Scale },
          ...(whatsappUrl
            ? [
                {
                  label: 'Fale com seu educador',
                  path: whatsappUrl,
                  icon: MessageCircle,
                  external: true,
                },
              ]
            : []),
        ]
      : [
          { label: 'Minha Jornada', path: '/jornada', exact: true, icon: Compass },
          { label: 'Meu percurso', path: '/jornada/meu-percurso', exact: true, icon: Milestone },
          { label: 'Minhas Conversas', path: '/jornada/conversas', icon: MessageSquare },
          { label: 'Para Aprofundar', path: '/jornada/aprofundar', icon: Sparkles },
          { label: 'Pesquisas', path: '/jornada/pesquisas', icon: ClipboardList },
          { label: 'Minhas Realizações', path: '/jornada/realizacoes', icon: Trophy },
          { label: 'Indicador 3R', path: '/jornada/historia', icon: Compass },
          ...(whatsappUrl
            ? [
                {
                  label: 'Fale com seu educador',
                  path: whatsappUrl,
                  icon: MessageCircle,
                  external: true,
                },
              ]
            : []),
          ...(participant?.id
            ? [
                {
                  label: 'Relatório da Jornada',
                  path: `/participants/${participant.id}/relatorio`,
                  icon: BookOpen,
                },
              ]
            : []),
        ]

  const isEducator = user?.role === 'admin' || user?.role === 'educador'

  return (
    <div className="min-h-screen bg-stone-50/70 flex flex-col font-sans text-stone-900">
      {/* Top Navbar */}
      <header className="app-header sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-stone-200/80 shadow-xs print:hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16 sm:h-20">
            {/* Logo and Program Badge */}
            <div className="flex items-center gap-4">
              <Link to="/jornada" className="flex items-baseline gap-2 group">
                <span className="font-serif text-2xl sm:text-3xl lowercase tracking-tight text-primary transition-colors">
                  metanoia
                </span>
                <span className="text-xs font-semibold uppercase tracking-widest text-stone-400">
                  Jornada
                </span>
              </Link>

              {participant?.expand?.program_id && (
                <div className="hidden md:flex items-center gap-1.5 pl-4 border-l border-stone-200">
                  <span className="text-xs text-muted-foreground">Programa:</span>
                  <ProgramName
                    name={participant.expand.program_id.name}
                    className="text-xs font-semibold"
                  />
                </div>
              )}
            </div>

            {/* Desktop Navigation Tabs */}
            <nav className="hidden md:flex items-center gap-1 lg:gap-2">
              {navLinks.map((item) => {
                const Icon = item.icon
                const isActive =
                  !item.external &&
                  (item.exact
                    ? location.pathname === item.path
                    : location.pathname.startsWith(item.path))

                if (item.external) {
                  return (
                    <a
                      key={item.label}
                      href={item.path}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium text-emerald-700 hover:text-emerald-800 hover:bg-emerald-50/80 transition-all border border-emerald-200/60 bg-emerald-50/40"
                    >
                      <Icon className="w-4 h-4 text-emerald-600" />
                      <span>{item.label}</span>
                    </a>
                  )
                }

                return (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium transition-all ${
                      isActive
                        ? 'bg-primary/10 text-primary font-semibold shadow-2xs'
                        : 'text-stone-600 hover:text-stone-900 hover:bg-stone-100/80'
                    }`}
                  >
                    <Icon className={`w-4 h-4 ${isActive ? 'text-primary' : 'text-stone-400'}`} />
                    <span>{item.label}</span>
                  </NavLink>
                )
              })}
            </nav>

            {/* Right Profile & Actions */}
            <div className="flex items-center gap-3">
              {isEducator && (
                <Button
                  variant="outline"
                  size="sm"
                  asChild
                  className="hidden lg:inline-flex text-xs h-8 border-stone-300"
                >
                  <Link to="/" className="flex items-center gap-1">
                    <span>Painel Educador</span>
                    <ExternalLink className="w-3 h-3" />
                  </Link>
                </Button>
              )}

              <div className="flex items-center gap-3 pl-2 sm:pl-4 border-l border-stone-200">
                <div className="flex items-center gap-2.5">
                  <ParticipantAvatar
                    name={participant?.name || user?.name || 'Cliente'}
                    avatarUrl={
                      participant?.avatar
                        ? pb.files.getUrl(participant, participant.avatar)
                        : user?.avatar
                          ? pb.files.getUrl(user, user.avatar)
                          : null
                    }
                    size="sm"
                  />
                  <div className="hidden sm:block text-left">
                    <p className="text-xs font-semibold text-stone-900 leading-tight">
                      {participant?.name || user?.name}
                    </p>
                    <p className="text-[11px] text-muted-foreground truncate max-w-[140px]">
                      {participant?.role || participant?.company || user?.email}
                    </p>
                  </div>
                </div>

                <button
                  onClick={handleLogout}
                  title="Sair"
                  className="p-1.5 text-stone-400 hover:text-stone-700 hover:bg-stone-100 rounded-md transition-colors"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>

              {/* Mobile Menu Button */}
              <button
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="p-2 md:hidden text-stone-600 hover:text-stone-900 hover:bg-stone-100 rounded-lg"
              >
                {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Navigation Dropdown */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-stone-200 bg-white px-4 pt-3 pb-5 space-y-2 shadow-lg">
            {participant?.expand?.program_id && (
              <div className="pb-2 mb-2 border-b border-stone-100 px-2 text-xs">
                <span className="text-stone-500">Programa: </span>
                <ProgramName name={participant.expand.program_id.name} className="font-semibold" />
              </div>
            )}
            {navLinks.map((item) => {
              const Icon = item.icon
              const isActive =
                !item.external &&
                (item.exact
                  ? location.pathname === item.path
                  : location.pathname.startsWith(item.path))

              if (item.external) {
                return (
                  <a
                    key={item.label}
                    href={item.path}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium text-emerald-700 bg-emerald-50/50 hover:bg-emerald-50 border border-emerald-200/50"
                  >
                    <div className="flex items-center gap-3">
                      <Icon className="w-5 h-5 text-emerald-600" />
                      <span>{item.label}</span>
                    </div>
                    <ExternalLink className="w-4 h-4 opacity-70" />
                  </a>
                )
              }

              return (
                <Link
                  key={item.path}
                  to={item.path}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium ${
                    isActive
                      ? 'bg-primary/10 text-primary font-semibold'
                      : 'text-stone-700 hover:bg-stone-50'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Icon className="w-5 h-5" />
                    <span>{item.label}</span>
                  </div>
                  <ChevronRight className="w-4 h-4 opacity-50" />
                </Link>
              )
            })}

            {isEducator && (
              <div className="pt-2 border-t border-stone-100">
                <Link
                  to="/"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center justify-between px-3 py-2 text-xs font-medium text-stone-600 hover:bg-stone-50 rounded-lg"
                >
                  <span>Acessar Painel Educador</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </Link>
              </div>
            )}
          </div>
        )}
      </header>

      {/* Main Page Body */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 print:p-0 print:m-0 print:max-w-none print:w-full">
        {raioxOnly ? (
          // Caminho B: jornada enxuta — apenas o Raio-X, em qualquer rota da jornada
          <AltaPotenciaEntryGate
            participant={participant}
            userId={user?.id}
            raioxGate={raioxGate}
            raioxOnly
          >
            <Outlet context={{ participant, loadingParticipant }} />
          </AltaPotenciaEntryGate>
        ) : (
          <Outlet context={{ participant, loadingParticipant }} />
        )}
      </main>

      {/* Footer */}
      <footer className="mt-auto border-t border-stone-200 bg-white/60 py-6 text-center text-xs text-stone-500 print:hidden">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2 font-serif text-stone-700">
            <span className="font-bold text-primary">metanoia</span>
            <span>• Jornada de Realizações & Acompanhamento</span>
          </div>
          <p className="text-stone-400">
            Espaço de desenvolvimento contínuo e transformação pessoal
          </p>
        </div>
      </footer>
    </div>
  )
}
