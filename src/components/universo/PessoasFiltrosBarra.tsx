import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { List, LayoutGrid, Search, X } from 'lucide-react'
import type { FiltrosPessoas, OpcoesFiltro, OrdenacaoPessoas } from '@/services/universo-pessoas'
import { ORDENACOES, ROTULO_ORDENACAO, ROTULOS_SITUACAO_COMPLETOS } from './PessoasListagem'

export type ViewPessoas = 'lista' | 'cartoes'

interface PessoasFiltrosProps {
  busca: string
  onBuscaChange: (valor: string) => void
  onBuscaAplicar: () => void
  filtros: FiltrosPessoas
  onFiltroChange: (chave: keyof FiltrosPessoas, valor: string | undefined) => void
  ordenacao: OrdenacaoPessoas
  onOrdenacaoChange: (valor: OrdenacaoPessoas) => void
  opcoes: OpcoesFiltro | null
  temFiltro: boolean
  onLimpar: () => void
}

export function PessoasFiltrosBarra({
  busca,
  onBuscaChange,
  onBuscaAplicar,
  filtros,
  onFiltroChange,
  ordenacao,
  onOrdenacaoChange,
  opcoes,
  temFiltro,
  onLimpar,
}: PessoasFiltrosProps) {
  return (
    <div className="rounded-xl border border-emerald-900/10 bg-white p-4 shadow-sm">
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <div className="xl:col-span-2">
          <Label htmlFor="busca-pessoa">Pesquisar por nome, e-mail, obra, perfil ou cuidador</Label>
          <div className="relative mt-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
            <Input
              id="busca-pessoa"
              type="search"
              value={busca}
              onChange={(ev) => onBuscaChange(ev.target.value)}
              onKeyDown={(ev) => {
                if (ev.key === 'Enter') onBuscaAplicar()
              }}
              placeholder="Ex.: parte do nome…"
              autoComplete="off"
              className="pl-9"
            />
          </div>
        </div>

        <div>
          <Label htmlFor="filtro-perfil">Perfil Metanoia</Label>
          <Select
            value={filtros.perfil ?? 'todos'}
            onValueChange={(v) => onFiltroChange('perfil', v === 'todos' ? undefined : v)}
          >
            <SelectTrigger
              id="filtro-perfil"
              aria-label="Filtrar por perfil Metanoia"
              className="mt-1"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="todos">Todos os perfis</SelectItem>
              <SelectItem value="sem_perfil">Sem perfil</SelectItem>
              {(opcoes?.perfis ?? []).map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  {p.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div>
          <Label htmlFor="filtro-conta">Conta de acesso</Label>
          <Select
            value={filtros.conta ?? 'todas'}
            onValueChange={(v) => onFiltroChange('conta', v === 'todas' ? undefined : v)}
          >
            <SelectTrigger
              id="filtro-conta"
              aria-label="Filtrar por conta de acesso"
              className="mt-1"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="todas">Todas</SelectItem>
              <SelectItem value="com">Com conta</SelectItem>
              <SelectItem value="sem">Sem conta</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div>
          <Label htmlFor="filtro-situacao">Situação cadastral</Label>
          <Select
            value={filtros.situacao ?? 'todas'}
            onValueChange={(v) => onFiltroChange('situacao', v === 'todas' ? undefined : v)}
          >
            <SelectTrigger
              id="filtro-situacao"
              aria-label="Filtrar por situação cadastral"
              className="mt-1"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="todas">Todas</SelectItem>
              {Object.entries(ROTULOS_SITUACAO_COMPLETOS).map(([valor, rotulo]) => (
                <SelectItem key={valor} value={valor}>
                  {rotulo}
                </SelectItem>
              ))}
              <SelectItem value="sem_situacao">Sem situação</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div>
          <Label htmlFor="filtro-obra">Obra primária</Label>
          <Select
            value={filtros.obra ?? 'todas'}
            onValueChange={(v) => onFiltroChange('obra', v === 'todas' ? undefined : v)}
          >
            <SelectTrigger id="filtro-obra" aria-label="Filtrar por obra primária" className="mt-1">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="todas">Todas as obras</SelectItem>
              <SelectItem value="sem_obra">Sem obra</SelectItem>
              {(opcoes?.obras ?? []).map((o) => (
                <SelectItem key={o.id} value={o.id}>
                  {o.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div>
          <Label htmlFor="ordenacao-pessoas">Ordenação</Label>
          <Select value={ordenacao} onValueChange={(v) => onOrdenacaoChange(v as OrdenacaoPessoas)}>
            <SelectTrigger id="ordenacao-pessoas" aria-label="Ordenar listagem" className="mt-1">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {ORDENACOES.map((o) => (
                <SelectItem key={o} value={o}>
                  {ROTULO_ORDENACAO[o]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {temFiltro && (
        <div className="mt-3">
          <Button variant="ghost" size="sm" onClick={onLimpar}>
            <X className="h-4 w-4" />
            Limpar filtros
          </Button>
        </div>
      )}
    </div>
  )
}

/** Contagem atual + alternância lista ⇄ cartões. */
export function PessoasBarraView({
  view,
  onViewChange,
  totalItems,
  carregando,
}: {
  view: ViewPessoas
  onViewChange: (v: ViewPessoas) => void
  totalItems: number
  carregando: boolean
}) {
  return (
    <div className="flex items-center justify-between gap-2">
      <p className="text-sm text-stone-600" aria-live="polite">
        {carregando
          ? 'Carregando…'
          : `${totalItems.toLocaleString('pt-BR')} ${totalItems === 1 ? 'pessoa' : 'pessoas'} no filtro atual`}
      </p>
      <div className="flex items-center gap-1" role="group" aria-label="Formato de exibição">
        <Button
          variant={view === 'lista' ? 'secondary' : 'ghost'}
          size="sm"
          onClick={() => onViewChange('lista')}
          aria-pressed={view === 'lista'}
        >
          <List className="h-4 w-4" />
          Lista
        </Button>
        <Button
          variant={view === 'cartoes' ? 'secondary' : 'ghost'}
          size="sm"
          onClick={() => onViewChange('cartoes')}
          aria-pressed={view === 'cartoes'}
        >
          <LayoutGrid className="h-4 w-4" />
          Cartões
        </Button>
      </div>
    </div>
  )
}
