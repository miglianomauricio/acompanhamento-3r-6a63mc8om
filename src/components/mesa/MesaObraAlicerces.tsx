import { useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { MesaSecaoVazia, MesaVazio } from '@/components/mesa/MesaPadrao'
import { cn } from '@/lib/utils'
import type { MesaObraAlicerces, MesaObraAlicerceRegistro } from '@/services/mesa-obra'

/**
 * MesaObraAlicerces (Bloco 3.4c) — seção expansível "Alicerces da Obra" da
 * Mesa da Obra, ABERTA por padrão, imediatamente abaixo do cabeçalho da obra
 * e acima de Pessoas vinculadas.
 *
 * Somente consulta: os registros vêm da rota Master-only (hook mesa_obra.js),
 * lendo educational_artifacts por company_id. Coleção vazia = estados vazios
 * explícitos, nunca conteúdo inventado. O HTML do campo editor (content) nunca
 * é renderizado — só o texto puro que o backend extrai.
 *
 * Estrutura definitiva (Bloco 3.4c.1, migração 0234): o ano exibido nas
 * tabelas "Ano | conteúdo" vem do campo numérico reference_year — independente
 * de created e de version; o Propósito vigente é o registro com is_current
 * (um único por obra, garantido no backend).
 */

const TITULO_ALICERCE: Record<string, string> = {
  desafio: 'Desafio da Obra',
  codigo_nobreza: 'Código de Nobreza',
  trama: 'Trama',
}

const COLUNA_VALOR: Record<string, string> = {
  desafio: 'Desafio',
  codigo_nobreza: 'Código de Nobreza',
  trama: 'Trama',
}

/**
 * Propósito vigente — destaque com fundo verde institucional e linha dourada
 * discreta à esquerda, tipografia elegante (font-serif).
 */
function Proposito({ registro }: { registro: MesaObraAlicerceRegistro | null }) {
  return (
    <div
      className="rounded-xl px-6 py-5"
      style={{ backgroundColor: '#00473E', borderLeft: '3px solid #BBA775' }}
    >
      <p
        className="text-[11px] font-semibold uppercase tracking-[0.22em]"
        style={{ color: '#BBA775' }}
      >
        Propósito
      </p>
      {registro ? (
        <>
          <p className="mt-2 font-serif text-lg leading-relaxed text-white md:text-xl">
            {registro.conteudo || <span className="text-white/60">—</span>}
          </p>
          {registro.changelog && (
            <p className="mt-2 text-xs text-white/70">
              {registro.ano ? `${registro.ano} · ` : ''}v{registro.versao} · {registro.changelog}
            </p>
          )}
        </>
      ) : (
        <p className="mt-2 text-sm text-white/70">
          Nenhum propósito registrado ainda para esta obra.
        </p>
      )}
    </div>
  )
}

/**
 * Tabela de duas colunas "Ano | {valor}" com o histórico completo de versões,
 * do mais recente para o mais antigo (ordem devolvida pelo backend).
 */
function TabelaAnual({
  chave,
  registros,
}: {
  chave: 'desafio' | 'codigo_nobreza' | 'trama'
  registros: MesaObraAlicerceRegistro[]
}) {
  return (
    <div>
      <h4 className="text-[11px] font-semibold uppercase tracking-wide text-stone-500">
        {TITULO_ALICERCE[chave]}
      </h4>
      {registros.length === 0 ? (
        <MesaSecaoVazia mensagem="Nenhum registro ainda para este alicerce." />
      ) : (
        <div className="overflow-hidden rounded-lg border border-emerald-900/10">
          <table className="w-full text-sm">
            <caption className="sr-only">
              Histórico de {TITULO_ALICERCE[chave]} por ano, do mais recente para o mais antigo
            </caption>
            <thead>
              <tr className="bg-stone-50 text-left">
                <th scope="col" className="w-20 px-3 py-2 text-xs font-semibold text-stone-500">
                  Ano
                </th>
                <th scope="col" className="px-3 py-2 text-xs font-semibold text-stone-500">
                  {COLUNA_VALOR[chave]}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-emerald-900/10 bg-white">
              {registros.map((r) => (
                <tr key={r.id}>
                  <td className="whitespace-nowrap px-3 py-2.5 align-top text-stone-600">
                    {r.ano || <MesaVazio />}
                  </td>
                  <td className="px-3 py-2.5 align-top text-stone-800">
                    <span className="whitespace-pre-line">{r.conteudo || <MesaVazio />}</span>
                    {r.titulo && (
                      <span className="mt-0.5 block text-xs text-stone-400">{r.titulo}</span>
                    )}
                    {r.versao > 1 && (
                      <span className="mt-0.5 block text-xs text-stone-400">
                        v{r.versao}
                        {r.vigente ? ' · vigente' : ''}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

export function MesaObraAlicercesSecao({ alicerces }: { alicerces: MesaObraAlicerces }) {
  const [aberta, setAberta] = useState(true) // aberta por padrão
  const vazia =
    !alicerces.proposito &&
    alicerces.desafio.length === 0 &&
    alicerces.codigo_nobreza.length === 0 &&
    alicerces.trama.length === 0

  return (
    <Collapsible open={aberta} onOpenChange={setAberta} className="mt-3 first:mt-0">
      <div
        className="overflow-hidden rounded-xl border border-emerald-900/10 bg-white shadow-sm"
        data-testid="alicerces-obra"
      >
        <CollapsibleTrigger asChild>
          <button
            type="button"
            aria-controls="mesa-secao-alicerces"
            aria-expanded={aberta}
            className="flex w-full items-center justify-between gap-3 px-5 py-3.5 text-left transition-colors hover:bg-stone-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
          >
            <span className="flex items-baseline gap-2.5">
              <span className="font-serif text-lg font-semibold text-emerald-950">
                Alicerces da Obra
              </span>
              {vazia && <span className="text-sm text-stone-500">Nada registrado ainda</span>}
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
        <CollapsibleContent id="mesa-secao-alicerces">
          <div className="space-y-5 border-t border-emerald-900/10 px-5 py-4">
            <Proposito registro={alicerces.proposito} />
            <TabelaAnual chave="desafio" registros={alicerces.desafio} />
            <TabelaAnual chave="codigo_nobreza" registros={alicerces.codigo_nobreza} />
            <TabelaAnual chave="trama" registros={alicerces.trama} />
          </div>
        </CollapsibleContent>
      </div>
    </Collapsible>
  )
}
