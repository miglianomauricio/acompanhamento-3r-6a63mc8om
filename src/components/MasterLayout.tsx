import { useState, useEffect } from 'react'
import { Link, Outlet, useLocation } from 'react-router-dom'
import { Menu, X } from 'lucide-react'
import { useAuth } from '@/hooks/use-auth'
import { MetanoiaLogo } from '@/components/MetanoiaLogo'
import { MasterSidebarNav } from '@/components/MasterSidebarNav'
import { cn } from '@/lib/utils'

/**
 * Layout institucional Master: menu lateral permanentemente visível no desktop
 * (>= md), recolhível por botão hambúrguer no mobile. O conteúdo (páginas
 * /universo-de-relacoes e /universo-de-pessoas) renderiza via <Outlet />.
 */
export default function MasterLayout() {
  const { user, signOut } = useAuth()
  const location = useLocation()
  const [menuAberto, setMenuAberto] = useState(false)
  const userName = user?.name || user?.email || 'U'
  const handleSignOut = () => {
    signOut()
    window.location.href = '/login'
  }

  // Fecha o menu mobile a cada troca de rota
  useEffect(() => {
    setMenuAberto(false)
  }, [location.pathname])

  return (
    <div className="min-h-dvh bg-stone-50">
      {/* Barra superior mobile-only com botão hambúrguer */}
      <div className="sticky top-0 z-40 flex items-center justify-between gap-3 border-b border-emerald-900/10 bg-white px-4 py-3 md:hidden">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setMenuAberto((v) => !v)}
            aria-expanded={menuAberto}
            aria-controls="master-menu-lateral"
            aria-label={menuAberto ? 'Fechar menu de navegação' : 'Abrir menu de navegação'}
            className="rounded-md p-2 text-emerald-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {menuAberto ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
          <Link
            to="/universo-de-relacoes"
            aria-label="Ir para a Visão geral — Universo de Relações"
            className="rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <MetanoiaLogo />
          </Link>
        </div>
        <p className="text-right text-xs uppercase tracking-[0.22em] text-emerald-900/70">
          Universo de Relações
        </p>
      </div>

      <div className="flex">
        {/* Overlay mobile atrás do menu aberto */}
        {menuAberto && (
          <button
            type="button"
            aria-label="Fechar menu de navegação"
            onClick={() => setMenuAberto(false)}
            className="fixed inset-0 z-30 bg-stone-900/30 md:hidden"
          />
        )}

        {/* Menu lateral: estático no desktop, drawer no mobile */}
        <aside
          id="master-menu-lateral"
          className={cn(
            'fixed inset-y-0 left-0 z-40 w-72 shrink-0 overflow-y-auto border-r border-emerald-900/10 bg-white transition-transform duration-200 motion-reduce:transition-none md:sticky md:top-0 md:h-dvh md:translate-x-0',
            menuAberto ? 'translate-x-0' : '-translate-x-full',
          )}
        >
          <MasterSidebarNav
            userRole={user?.role ?? ''}
            userEmail={user?.email ?? ''}
            userName={userName}
            onSignOut={handleSignOut}
            onNavigate={() => setMenuAberto(false)}
          />
        </aside>

        {/* Conteúdo */}
        <div className="min-w-0 flex-1">
          <Outlet />
        </div>
      </div>
    </div>
  )
}
