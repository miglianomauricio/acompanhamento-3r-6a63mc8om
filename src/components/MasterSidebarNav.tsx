import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Briefcase, LogOut } from 'lucide-react'
import {
  Globe,
  Lightbulb,
  Hammer,
  Flower2,
  Sprout,
  Users,
  Building2,
  Link2,
  Footprints,
  Settings,
  Upload,
  SlidersHorizontal,
  MessageCircle,
  CheckSquare,
  BookOpen,
  Compass,
  Scale,
  UserPlus,
  UserCircle2,
  ChevronDown,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { SidebarMenu } from '@/components/ui/sidebar'
import { ParticipantAvatar } from '@/components/ParticipantAvatar'
import { MetanoiaLogo } from '@/components/MetanoiaLogo'

interface NavLeaf {
  label: string
  path?: string
  icon: React.ComponentType<{ className?: string }>
  emBreve?: boolean
}

interface NavItem {
  label: string
  path?: string
  icon: React.ComponentType<{ className?: string }>
  /** Item expansível: abre subitens em vez de navegar. */
  children?: NavLeaf[]
  emBreve?: boolean
}

interface NavDimension {
  label: string
  items: NavItem[]
}

interface MasterSidebarNavProps {
  userRole?: string
  userEmail?: string
  userName?: string
  onSignOut?: () => void
  /** Chamado a cada navegação — o layout fecha o menu recolhido no mobile. */
  onNavigate?: () => void
}

/** Item ainda sem destino real: indicação discreta de disponibilidade futura (Bloco 3.2). */
function IndisponivelHint() {
  return (
    <span
      className="ml-auto text-[10px] leading-none text-stone-400 border border-stone-200 rounded px-1 py-0.5 uppercase tracking-wide bg-stone-50 select-none"
      title="Território em construção — disponível em breve"
    >
      Em breve
    </span>
  )
}

function LeafButton({
  item,
  pathname,
  onNavigate,
}: {
  item: NavLeaf
  pathname: string
  onNavigate?: () => void
}) {
  const base =
    'flex items-center gap-3 w-full rounded-md px-3 py-2 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40'

  if (!item.path) {
    // Item sem destino real: não navega, apenas indica disponibilidade futura.
    return (
      <button
        type="button"
        disabled
        aria-disabled="true"
        title="Território em construção — disponível em breve"
        className={cn(base, 'text-stone-400 cursor-default text-left')}
      >
        <item.icon className="w-4 h-4 shrink-0" />
        <span className="truncate">{item.label}</span>
        <IndisponivelHint />
      </button>
    )
  }

  const isActive = pathname === item.path || pathname.startsWith(item.path + '/')

  return (
    <Link
      to={item.path}
      onClick={onNavigate}
      aria-current={isActive ? 'page' : undefined}
      className={cn(
        base,
        isActive
          ? 'bg-primary/10 text-primary font-medium'
          : 'text-stone-700 hover:bg-stone-100 hover:text-primary',
      )}
    >
      <item.icon className="w-4 h-4 shrink-0" />
      <span className="truncate">{item.label}</span>
    </Link>
  )
}

function ExpandableItem({
  item,
  pathname,
  onNavigate,
}: {
  item: NavItem
  pathname: string
  onNavigate?: () => void
}) {
  // Aberto por padrão quando algum subitem está ativo (ex.: Pessoas em PATRIMÔNIO).
  const [open, setOpen] = useState(
    () => item.children?.some((leaf) => leaf.path && pathname.startsWith(leaf.path)) ?? false,
  )
  const Icon = item.icon

  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex items-center justify-between w-full rounded-md px-3 py-2 text-sm text-stone-700 hover:bg-stone-100 hover:text-primary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
      >
        <span className="flex items-center gap-3">
          <Icon className="w-4 h-4 shrink-0" />
          <span className="truncate">{item.label}</span>
        </span>
        <ChevronDown
          className={cn('w-4 h-4 text-stone-400 transition-transform', open && 'rotate-180')}
        />
      </button>
      {open && (
        <div className="pl-6 pr-1 pb-1 space-y-1">
          {item.children!.map((leaf) => (
            <LeafButton key={leaf.label} item={leaf} pathname={pathname} onNavigate={onNavigate} />
          ))}
        </div>
      )}
    </div>
  )
}

function DimensionGroup({
  dim,
  pathname,
  onNavigate,
}: {
  dim: NavDimension
  pathname: string
  onNavigate?: () => void
}) {
  return (
    <div className="space-y-1">
      {dim.items.map((item) =>
        item.children ? (
          <ExpandableItem
            key={item.label}
            item={item}
            pathname={pathname}
            onNavigate={onNavigate}
          />
        ) : (
          <LeafButton
            key={item.label}
            item={{ ...item, path: item.emBreve ? undefined : item.path }}
            pathname={pathname}
            onNavigate={onNavigate}
          />
        ),
      )}
    </div>
  )
}

/**
 * Navegação institucional do Master (Blocos 3.2 e 3.5): três dimensões
 * UNIVERSO / PATRIMÔNIO / GESTÃO, com cabeçalho institucional (logo → Visão
 * geral) e rodapé (perfil + sair). Exclusiva do papel Master — o educador
 * continua com o menu atual do Layout. Todo retorno à "página inicial" do
 * Master conduz a /universo-de-relacoes.
 */
export function MasterSidebarNav({
  userRole,
  userEmail,
  userName,
  onSignOut,
  onNavigate,
}: MasterSidebarNavProps) {
  const { pathname } = useLocation()
  // A navegação institucional é exclusiva do papel Master; renderizada fora do
  // Master (ex.: Layout do educador), cai no menu educador do próprio Layout.
  const institucional = userRole === 'admin'

  const dimensoes: NavDimension[] = [
    {
      label: 'Universo',
      items: [
        { label: 'Visão geral', path: '/universo-de-relacoes', icon: Globe },
        { label: 'Oportunidades', icon: Lightbulb, emBreve: true },
        {
          label: 'Construção',
          icon: Hammer,
          children: [
            { label: 'Acompanhamento', path: '/acompanhamento', icon: Briefcase },
            { label: 'Conversas', path: '/conversations', icon: MessageCircle },
            { label: 'Compromissos', path: '/commitments', icon: CheckSquare },
            { label: 'Caderno', icon: BookOpen, emBreve: true },
          ],
        },
        { label: 'Consolidação', icon: Flower2, emBreve: true },
        { label: 'Cultivo', icon: Sprout, emBreve: true },
      ],
    },
    {
      label: 'Patrimônio',
      items: [
        { label: 'Pessoas', path: '/universo-de-pessoas', icon: Users },
        { label: 'Obras', path: '/universo-de-obras', icon: Building2 },
        { label: 'Vínculos', path: '/universo-de-vinculos', icon: Link2 },
        { label: 'Pegadas', icon: Footprints, emBreve: true },
      ],
    },
    {
      label: 'Gestão',
      items: [
        { label: 'Governança', icon: Settings, emBreve: true },
        { label: 'Importações', icon: Upload, emBreve: true },
        {
          label: 'Configurações',
          icon: SlidersHorizontal,
          children: [
            { label: 'Conteúdos', path: '/admin/conteudos', icon: SlidersHorizontal },
            { label: 'Pesquisas', path: '/admin/pesquisas', icon: Compass },
            { label: 'Leads', path: '/admin/leads', icon: UserPlus },
            { label: 'Balanços', path: '/admin/balancos', icon: Scale },
            { label: 'Indicador 3R', path: '/historia', icon: Compass },
            { label: 'Meu perfil', path: '/meu-perfil', icon: UserCircle2 },
          ],
        },
      ],
    },
  ]

  if (!institucional) {
    // Sem papel Master: nada da navegação institucional é renderizado.
    return null
  }

  return (
    <div className="flex h-full flex-col">
      {/* Cabeçalho institucional — logo clicável conduz à Visão geral do Master */}
      <div className="border-b border-stone-200 px-4 py-4">
        <Link
          to="/universo-de-relacoes"
          onClick={onNavigate}
          aria-label="Ir para a Visão geral — Universo de Relações"
          className="inline-flex rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
        >
          <MetanoiaLogo />
        </Link>
      </div>

      <nav aria-label="Navegação institucional Master" className="flex-1 overflow-y-auto py-2">
        <SidebarMenu className="px-2 pb-4 space-y-2">
          {dimensoes.map((dim) => (
            <div key={dim.label} className="space-y-1">
              <div className="px-3 pb-0.5 pt-2 text-[10px] font-semibold uppercase tracking-wider text-stone-400 select-none">
                {dim.label}
              </div>
              <DimensionGroup dim={dim} pathname={pathname} onNavigate={onNavigate} />
            </div>
          ))}
        </SidebarMenu>
      </nav>

      {/* Rodapé: perfil + sair */}
      <div className="border-t border-stone-200 px-3 py-3 space-y-1">
        <Link
          to="/meu-perfil"
          onClick={onNavigate}
          className="flex items-center gap-2.5 rounded-md p-2 text-stone-700 hover:bg-stone-100 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
        >
          <ParticipantAvatar name={userName || userEmail || 'U'} size="xs" />
          <span className="min-w-0 flex-1 truncate text-sm font-medium">
            {userName || userEmail}
          </span>
          <UserCircle2 className="w-4 h-4 shrink-0 text-stone-400" />
        </Link>
        {onSignOut && (
          <button
            type="button"
            onClick={onSignOut}
            className="flex w-full items-center gap-2.5 rounded-md p-2 text-sm text-stone-500 hover:bg-stone-100 hover:text-stone-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span>Sair</span>
          </button>
        )}
      </div>
    </div>
  )
}

export default MasterSidebarNav
