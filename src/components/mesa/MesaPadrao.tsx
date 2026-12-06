import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronDown } from 'lucide-react'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

/**
 * MesaPadrao — padrão visual reutilizável das Mesas (Bloco 3.3c).
 *
 * A Mesa da Obra (futura) reaproveita estes mesmos componentes genéricos:
 * apenas <MesaPadrao.Cabecalho> e <MesaPadraoSecao>. Nenhum dado é resolvido
 * aqui — a página de cada Mesa traz os dados reais e decide o que renderizar.
 */

/** Campo não preenchido — representação explícita, nunca valor inventado. */
export function MesaVazio({ texto = '—' }: { texto?: string }) {
  return <span className="text-stone-400">{texto}</span>
}

/** Um rótulo + valor em texto corrido do cabeçalho. */
export function MesaCampo({ rotulo, children }: { rotulo: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] font-semibold uppercase tracking-wide text-stone-500">{rotulo}</dt>
      <dd className="mt-0.5 truncate text-sm text-stone-800">{children}</dd>
    </div>
  )
}

export interface MesaIdentidade {
  id: string
  nome: string
  cargo?: string
  obra?: string
  perfil?: string
  cuidador?: string
  situacaoRotulo?: string
  situacaoTono?: 'ativa' | 'registro' | 'neutra'
}

/**
 * Cabeçalho de Mesa: identidade essencial imediatamente visível, sem abas e
 * sem ações — genérico o bastante para servir à Mesa da Pessoa (atual) e à
 * Mesa da Obra (futura).
 */
export function MesaCabecalho({
  identidade,
  voltoPara,
  rotuloRetorno = 'Voltar à listagem',
  territorio,
  extra,
}: {
  identidade: MesaIdentidade
  voltoPara: string
  rotuloRetorno?: string
  /** Território institucional de acesso — ex.: "Patrimônio · Pessoas". */
  territorio: string
  /** Conteúdo extra (contatos, badges) renderizado sob a linha de campos. */
  extra?: React.ReactNode
}) {
  const tonoClasse =
    identidade.situacaoTono === 'ativa'
      ? 'border-emerald-700/30 bg-emerald-50 text-emerald-900'
      : identidade.situacaoTono === 'registro'
        ? 'border-amber-600/30 bg-amber-50 text-amber-800'
        : 'border-stone-300 bg-stone-50 text-stone-500'
  return (
    <header className="rounded-xl border border-emerald-900/10 bg-white p-5 shadow-sm">
      <nav aria-label="Trilha de retorno" className="mb-3">
        <Link
          to={voltoPara}
          className="inline-flex items-center gap-1 text-sm text-stone-600 transition-colors hover:text-emerald-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 rounded-md"
        >
          {rotuloRetorno}
        </Link>
      </nav>
      <p className="text-xs font-semibold uppercase tracking-[0.22em] text-accent">{territorio}</p>
      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <h1 className="font-serif text-2xl font-bold text-emerald-950 md:text-3xl">
          {identidade.nome || <MesaVazio />}
        </h1>
        {identidade.situacaoRotulo && (
          <span className={cn('rounded-full border px-2.5 py-0.5 text-xs font-medium', tonoClasse)}>
            {identidade.situacaoRotulo}
          </span>
        )}
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2.5 sm:grid-cols-3 lg:grid-cols-5">
        <MesaCampo rotulo="Cargo">{identidade.cargo ? identidade.cargo : <MesaVazio />}</MesaCampo>
        <MesaCampo rotulo="Obra de vínculo primário">
          {identidade.obra ? identidade.obra : <MesaVazio />}
        </MesaCampo>
        <MesaCampo rotulo="Perfil Metanoia">
          {identidade.perfil ? identidade.perfil : <MesaVazio />}
        </MesaCampo>
        <MesaCampo rotulo="Cuidador">
          {identidade.cuidador ? identidade.cuidador : <MesaVazio />}
        </MesaCampo>
      </dl>
      {/* A situação aparece como selo junto ao nome — evita duplicação aqui. */}
      {extra}
    </header>
  )
}

/**
 * Seção expansível de Mesa: título sempre visível com resumo (contagem),
 * conteúdo aberto por padrão. Escape desnecessário: sem painel modal.
 */
export function MesaSecao({
  titulo,
  resumo,
  children,
  abertaPadrao = true,
  id,
}: {
  titulo: string
  resumo?: string
  children: React.ReactNode
  abertaPadrao?: boolean
  id: string
}) {
  const [aberta, setAberta] = useState(abertaPadrao)
  return (
    <Collapsible open={aberta} onOpenChange={setAberta} className="mt-3 first:mt-0">
      <div className="overflow-hidden rounded-xl border border-emerald-900/10 bg-white shadow-sm">
        <CollapsibleTrigger asChild>
          <button
            type="button"
            aria-controls={`mesa-secao-${id}`}
            className="flex w-full items-center justify-between gap-3 px-5 py-3.5 text-left transition-colors hover:bg-stone-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
          >
            <span className="flex items-baseline gap-2.5">
              <span className="font-serif text-lg font-semibold text-emerald-950">{titulo}</span>
              {resumo && <span className="text-sm text-stone-500">{resumo}</span>}
            </span>
            <ChevronDown
              aria-hidden="true"
              className={cn(
                'h-4 w-4 shrink-0 text-stone-500 transition-transform duration-200 motion-reduce:transition-none',
                aberta && 'rotate-180',
              )}
            />
          </button>
        </CollapsibleTrigger>
        <CollapsibleContent id={`mesa-secao-${id}`}>
          <div className="border-t border-emerald-900/10 px-5 py-4">{children}</div>
        </CollapsibleContent>
      </div>
    </Collapsible>
  )
}

/** Estado vazio identificado de uma seção — nunca dados inventados. */
export function MesaSecaoVazia({ mensagem }: { mensagem: string }) {
  return (
    <p className="rounded-lg border border-dashed border-stone-300 bg-stone-50/70 px-4 py-3 text-sm text-stone-500">
      {mensagem}
    </p>
  )
}

/** Par rótulo/valor de uma linha interna de seção. */
export function MesaSecaoCampo({
  rotulo,
  children,
  className,
}: {
  rotulo: string
  children: React.ReactNode
  className?: string
}) {
  return (
    <div className={cn('min-w-0', className)}>
      <dt className="text-[11px] font-semibold uppercase tracking-wide text-stone-500">{rotulo}</dt>
      <dd className="mt-0.5 break-words text-sm text-stone-800">{children}</dd>
    </div>
  )
}

/** Botão contextual opcional de seção (ex.: ação futura), já estilizado. */
export function MesaAcao({
  children,
  onClick,
  disabled,
  title,
}: {
  children: React.ReactNode
  onClick?: () => void
  disabled?: boolean
  title?: string
}) {
  return (
    <Button variant="outline" size="sm" onClick={onClick} disabled={disabled} title={title}>
      {children}
    </Button>
  )
}
