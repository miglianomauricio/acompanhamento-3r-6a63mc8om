import { useEffect, useState } from 'react'
import { Outlet, Link, useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '@/hooks/use-auth'
import pb from '@/lib/pocketbase/client'
import {
  SidebarProvider,
  Sidebar,
  SidebarHeader,
  SidebarContent,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarTrigger,
  SidebarFooter,
} from '@/components/ui/sidebar'
import {
  LayoutDashboard,
  Users,
  MessageCircle,
  CheckSquare,
  LogOut,
  Sparkles,
  Compass,
  Globe,
  Building2,
  ClipboardList,
  UserPlus,
  Scale,
  Briefcase,
} from 'lucide-react'
import { isMetanoiaProgram } from '@/lib/program-utils'
import { ProgramName } from '@/components/ProgramName'
import { ParticipantAvatar } from '@/components/ParticipantAvatar'

export default function Layout() {
  const { isAuthenticated, loading, signOut, user } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [programs, setPrograms] = useState<any[]>([])

  useEffect(() => {
    if (isAuthenticated) {
      pb.collection('programs')
        .getFullList({ sort: 'name' })
        .then((progs) => setPrograms(progs.filter((p) => isMetanoiaProgram(p.name))))
        .catch(() => {})
    }
  }, [isAuthenticated])

  if (loading) return null

  if (!isAuthenticated) {
    return <Outlet />
  }

  const handleLogout = () => {
    signOut()
    navigate('/login')
  }

  const isMasterAdmin = user?.role === 'admin'

  // Universo de Relações — item exclusivo do Master (Bloco 3.1), acima de "Início".
  const universoItem = isMasterAdmin
    ? [{ label: 'Universo de Relações', path: '/universo-de-relacoes', icon: Globe }]
    : []

  // Menu do Educador (inclui Balanços para gestão dos ciclos do Balanço do Desafio):
  const educatorNavItems = [
    { label: 'Início', path: '/', icon: LayoutDashboard },
    { label: 'Nossas Obras', path: '/obras', icon: Building2 },
    { label: 'Nossas Pessoas', path: '/usuarios', icon: Users },
    { label: 'Compromissos', path: '/commitments', icon: CheckSquare },
    { label: 'Acompanhamento', path: '/acompanhamento', icon: Briefcase },
    { label: 'Conversas', path: '/conversations', icon: MessageCircle },
    { label: 'Pesquisas', path: '/pesquisas', icon: ClipboardList },
    { label: 'Balanços', path: '/admin/balancos', icon: Scale },
  ]

  // Menu do Administrador Master (preserva Leads, Pesquisas, Indicador 3R, conteúdos, etc):
  const masterNavItems = [
    { label: 'Início', path: '/', icon: LayoutDashboard },
    { label: 'Nossas Obras', path: '/obras', icon: Building2 },
    { label: 'Nossas Pessoas', path: '/usuarios', icon: Users },
    { label: 'Compromissos', path: '/commitments', icon: CheckSquare },
    { label: 'Acompanhamento', path: '/acompanhamento', icon: Briefcase },
    { label: 'Conversas', path: '/conversations', icon: MessageCircle },
    { label: 'Para aprofundar', path: '/admin/conteudos', icon: Sparkles },
    { label: 'Pesquisas', path: '/admin/pesquisas', icon: ClipboardList },
    { label: 'Leads', path: '/admin/leads', icon: UserPlus },
    { label: 'Balanços', path: '/admin/balancos', icon: Scale },
    { label: 'Indicador 3R', path: '/historia', icon: Compass },
  ]

  const navItems = [...universoItem, ...(isMasterAdmin ? masterNavItems : educatorNavItems)]

  const activeProgramParam = new URLSearchParams(location.search).get('program')

  return (
    <SidebarProvider className="print:block print:min-h-0 print:h-auto print:bg-white">
      <div className="flex h-screen bg-stone-50 w-full overflow-hidden print:block print:h-auto print:overflow-visible print:bg-white">
        <Sidebar className="print:hidden">
          <SidebarHeader className="p-4 border-b">
            <Link to="/" className="flex items-center">
              <span className="font-serif text-2xl lowercase tracking-tight text-primary">
                metanoia
              </span>
            </Link>
          </SidebarHeader>
          <SidebarContent>
            <SidebarMenu className="px-2 py-4 space-y-1">
              {navItems.map((item) => (
                <SidebarMenuItem key={item.path}>
                  <SidebarMenuButton
                    asChild
                    isActive={
                      location.pathname === item.path ||
                      (item.path !== '/' && location.pathname.startsWith(item.path))
                    }
                  >
                    <Link to={item.path} className="flex items-center gap-3">
                      <item.icon className="w-5 h-5" />
                      <span>{item.label}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>

            <div className="px-4 py-2">
              <Link
                to="/jornada"
                target="_blank"
                className="flex items-center gap-2 p-2.5 rounded-lg bg-primary/10 text-primary hover:bg-primary/20 text-xs font-semibold transition-colors"
              >
                <Compass className="w-4 h-4" />
                <span>Visualizar "Minha Jornada"</span>
              </Link>
            </div>

            {programs.length > 0 && (
              <>
                <div className="px-4 py-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  Programas
                </div>
                <SidebarMenu className="px-2 space-y-1">
                  {programs.map((prog) => (
                    <SidebarMenuItem key={prog.id}>
                      <SidebarMenuButton asChild isActive={activeProgramParam === prog.id}>
                        <Link
                          to={`/participants?program=${prog.id}`}
                          className="flex items-center gap-3 pl-6"
                        >
                          <ProgramName name={prog.name} className="text-sm truncate" />
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </>
            )}
          </SidebarContent>
          <SidebarFooter className="p-4 border-t">
            <Link
              to="/meu-perfil"
              className="flex items-center gap-3 mb-4 hover:bg-stone-100 rounded-lg p-2 -m-2 transition-colors"
            >
              <ParticipantAvatar name={user?.name || user?.email || 'U'} size="xs" />
              <div className="flex-1 truncate text-left">
                <p className="text-sm font-medium">{user?.name}</p>
                <p className="text-xs text-muted-foreground capitalize">{user?.role}</p>
              </div>
            </Link>
            <button
              onClick={handleLogout}
              className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground w-full px-2 py-1.5"
            >
              <LogOut className="w-4 h-4" />
              <span>Sair</span>
            </button>
          </SidebarFooter>
        </Sidebar>

        <main className="flex-1 flex flex-col overflow-hidden print:block print:h-auto print:overflow-visible print:bg-white print:p-0">
          <header className="app-header h-14 border-b bg-white flex items-center px-4 shrink-0 md:hidden print:hidden">
            <SidebarTrigger />
            <span className="ml-4 font-serif font-medium text-primary">Acompanhamento 3R</span>
          </header>
          <div className="flex-1 overflow-auto p-4 md:p-8 print:p-0 print:m-0 print:overflow-visible print:h-auto">
            <Outlet />
          </div>
        </main>
      </div>
    </SidebarProvider>
  )
}
