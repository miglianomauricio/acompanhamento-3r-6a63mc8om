import { Outlet, Link, useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '@/hooks/use-auth'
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
  BookOpen,
  LogOut,
  Leaf,
} from 'lucide-react'
import { cn } from '@/lib/utils'

export default function Layout() {
  const { isAuthenticated, loading, signOut, user } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  if (loading) return null

  if (!isAuthenticated) {
    return <Outlet />
  }

  const handleLogout = () => {
    signOut()
    navigate('/login')
  }

  const navItems = [
    { label: 'Início', path: '/', icon: LayoutDashboard },
    { label: 'Participantes', path: '/participants', icon: Users },
    { label: 'Conversas', path: '/conversations', icon: MessageCircle },
    { label: 'Compromissos', path: '/commitments', icon: CheckSquare },
    { label: 'Histórias', path: '/stories', icon: BookOpen },
  ]

  return (
    <SidebarProvider>
      <div className="flex h-screen bg-stone-50 w-full overflow-hidden">
        <Sidebar>
          <SidebarHeader className="p-4 border-b">
            <Link to="/" className="flex items-center gap-2">
              <Leaf className="w-6 h-6 text-primary" />
              <span className="font-serif font-semibold text-lg text-primary truncate">
                Metanoia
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
          </SidebarContent>
          <SidebarFooter className="p-4 border-t">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center text-primary font-bold">
                {user?.name?.charAt(0) || 'U'}
              </div>
              <div className="flex-1 truncate">
                <p className="text-sm font-medium">{user?.name}</p>
                <p className="text-xs text-muted-foreground capitalize">{user?.role}</p>
              </div>
            </div>
            <button
              onClick={handleLogout}
              className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground w-full px-2 py-1.5"
            >
              <LogOut className="w-4 h-4" />
              <span>Sair</span>
            </button>
          </SidebarFooter>
        </Sidebar>

        <main className="flex-1 flex flex-col overflow-hidden">
          <header className="h-14 border-b bg-white flex items-center px-4 shrink-0 md:hidden">
            <SidebarTrigger />
            <span className="ml-4 font-serif font-medium text-primary">Jornada de Realizações</span>
          </header>
          <div className="flex-1 overflow-auto p-4 md:p-8">
            <Outlet />
          </div>
        </main>
      </div>
    </SidebarProvider>
  )
}
