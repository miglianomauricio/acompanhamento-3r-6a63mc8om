import { GraduationCap, UserRound } from 'lucide-react'
import { Link } from 'react-router-dom'
import { MesaSecao, MesaSecaoVazia, MesaVazio } from '@/components/mesa/MesaPadrao'
import { SituacaoVinculoBadge, SituacaoProcessoBadge } from '@/components/mesa/MesaSituacoes'
import type { MesaObraProcesso, MesaObraVinculo } from '@/services/mesa-obra'

/**
 * MesaObraPessoas (Bloco 3.4c, Entrega 2) — reorganização das pessoas da Mesa
 * da Obra em TRÊS seções, exclusivamente perspectiva de visualização:
 *
 *   1. Pessoas vinculadas — agrupadas pelos perfis Metanoia EFETIVAMENTE
 *      conquistados e REGISTRADOS (participants.metanoia_profile_id, nome em
 *      metanoia_profiles). Nada é presumido a partir do programa cursado e
 *      nenhuma categoria nova é criada.
 *   2. Pessoas em processo — agrupadas pelos PROGRAMAS EDUCATIVOS ATIVOS
 *      (participant_programs.status = 'ativo'), com programa, educador
 *      responsável e início da participação.
 *   3. Outras relações — pessoas vinculadas que NÃO têm perfil conquistado E
 *      NÃO têm participação educativa ativa.
 *
 * Regras de classificação (nada é inferido ou duplicado):
 *   • pessoa sem perfil em processo → aparece SOMENTE em Pessoas em processo;
 *   • pessoa com perfil cursando outro programa → pode aparecer nos DOIS
 *     contextos (perfil + processo);
 *   • conclusão da participação a retira do agrupamento de processos ativos;
 *     inclusão no agrupamento por perfil depende da atribuição oficial.
 *
 * Ausência real (sem perfil, sem data, sem educador) é exibida como "—".
 */

function dataBR(iso: string): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (isNaN(d.getTime())) return ''
  return d.toLocaleDateString('pt-BR')
}

/** Nome da pessoa é link direto para a Mesa da Pessoa dela. */
function LinkPessoa({ id, nome }: { id: string; nome: string }) {
  if (!id) {
    return <span className="truncate font-medium text-stone-800">{nome || <MesaVazio />}</span>
  }
  return (
    <Link
      to={`/universo-de-pessoas/${id}`}
      className="truncate rounded-md font-medium text-emerald-900 underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      {nome || 'Pessoa sem nome'}
    </Link>
  )
}

/** Um agrupamento por perfil Metanoia: quantas pessoas e quais os nomes. */
function GrupoPerfil({ perfil, pessoas }: { perfil: string; pessoas: MesaObraVinculo[] }) {
  return (
    <li className="py-3 first:pt-0 last:pb-0">
      <div className="flex items-baseline gap-2">
        <span className="font-serif text-base font-semibold text-emerald-950">{perfil}</span>
        <span className="text-sm text-stone-500">
          {pessoas.length} pessoa{pessoas.length === 1 ? '' : 's'}
        </span>
      </div>
      <ul className="mt-1.5 divide-y divide-emerald-900/10">
        {pessoas.map((v) => (
          <li
            key={v.id}
            className="flex flex-col gap-1 py-2 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
          >
            <span className="flex min-w-0 items-center gap-2.5">
              <UserRound className="h-4 w-4 shrink-0 text-stone-400" aria-hidden="true" />
              <LinkPessoa id={v.pessoa_id} nome={v.pessoa_nome} />
              <SituacaoVinculoBadge situacao={v.situacao_vinculo} />
            </span>
            <span className="shrink-0 text-sm text-stone-600">
              {v.role ? v.role : <MesaVazio />}
              {v.cargo && v.role ? ' · ' : ''}
              {v.cargo}
            </span>
          </li>
        ))}
      </ul>
    </li>
  )
}

/** Uma pessoa em processo educativo ativo: programa, educador e início. */
function LinhaProcesso({ p }: { p: MesaObraProcesso }) {
  return (
    <li className="flex flex-col gap-1 py-2.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
        <GraduationCap className="h-4 w-4 shrink-0 text-stone-400" aria-hidden="true" />
        <span className="font-medium text-emerald-950">{p.programa_nome || <MesaVazio />}</span>
        <span className="text-sm text-stone-600">
          · <LinkPessoa id={p.pessoa_id} nome={p.pessoa_nome} />
        </span>
      </div>
      <span className="shrink-0 text-sm text-stone-600">
        {p.educador_nome ? `Educador: ${p.educador_nome}` : <MesaVazio />}
        {p.data_inicio ? ` · desde ${dataBR(p.data_inicio)}` : ''}
      </span>
    </li>
  )
}

export function MesaObraPessoas({
  vinculos,
  processos,
}: {
  vinculos: MesaObraVinculo[]
  processos: MesaObraProcesso[]
}) {
  // ── 1. Pessoas vinculadas, agrupadas pelo perfil registrado ──
  const porPerfil = new Map<string, MesaObraVinculo[]>()
  const comPerfil = new Set<string>()
  for (const v of vinculos) {
    if (!v.perfil_id) continue
    comPerfil.add(v.pessoa_id)
    const grupo = porPerfil.get(v.perfil_id) || []
    grupo.push(v)
    porPerfil.set(v.perfil_id, grupo)
  }
  const perfisOrdenados = Array.from(porPerfil.keys()).sort((a, b) => a.localeCompare(b, 'pt-BR'))

  // ── 2. Pessoas em processo — SOMENTE participações educativas ativas ──
  const processosAtivos = processos.filter((p) => p.status === 'ativo')

  // ── 3. Outras relações — sem perfil conquistado E sem processo ativo ──
  const emProcessoAtivo = new Set(processosAtivos.map((p) => p.pessoa_id))
  const outras = vinculos.filter(
    (v) => !comPerfil.has(v.pessoa_id) && !emProcessoAtivo.has(v.pessoa_id),
  )

  const totalVinculos = vinculos.length

  return (
    <>
      {/* ── 1. Pessoas vinculadas (por perfil Metanoia conquistado) ── */}
      <MesaSecao
        id="pessoas"
        titulo="Pessoas vinculadas"
        resumo={
          perfisOrdenados.length === 0
            ? 'Nenhum perfil Metanoia registrado'
            : `${perfisOrdenados.length} perfil${perfisOrdenados.length === 1 ? '' : 'is'} · ${totalVinculos} vínculo${totalVinculos === 1 ? '' : 's'}`
        }
      >
        {perfisOrdenados.length === 0 ? (
          <MesaSecaoVazia mensagem="Nenhuma pessoa vinculada a esta obra tem perfil Metanoia registrado." />
        ) : (
          <ul className="divide-y divide-emerald-900/10">
            {perfisOrdenados.map((perfil) => (
              <GrupoPerfil key={perfil} perfil={perfil} pessoas={porPerfil.get(perfil) || []} />
            ))}
          </ul>
        )}
      </MesaSecao>

      {/* ── 2. Pessoas em processo (programas educativos ativos) ── */}
      <MesaSecao
        id="processos"
        titulo="Pessoas em processo"
        resumo={
          processosAtivos.length === 0
            ? 'Nenhum registrado'
            : `${processosAtivos.length} participaç${processosAtivos.length === 1 ? 'ão' : 'ões'} ativa${processosAtivos.length === 1 ? '' : 's'}`
        }
      >
        {processosAtivos.length === 0 ? (
          <MesaSecaoVazia mensagem="Nenhum processo educativo ativo para as pessoas vinculadas a esta obra." />
        ) : (
          <ul className="divide-y divide-emerald-900/10">
            {processosAtivos.map((p) => (
              <LinhaProcesso key={p.id} p={p} />
            ))}
          </ul>
        )}
      </MesaSecao>

      {/* ── 3. Outras relações — sem perfil conquistado e sem processo ativo ── */}
      <MesaSecao
        id="outras"
        titulo="Outras relações"
        resumo={`${outras.length} vínculo${outras.length === 1 ? '' : 's'} sem perfil e sem processo ativo`}
      >
        {outras.length === 0 ? (
          <MesaSecaoVazia mensagem="Todas as pessoas vinculadas têm perfil Metanoia registrado ou participação educativa ativa." />
        ) : (
          <ul className="divide-y divide-emerald-900/10">
            {outras.map((v) => (
              <li
                key={v.id}
                className="flex flex-col gap-1 py-2.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <UserRound className="h-4 w-4 shrink-0 text-stone-400" aria-hidden="true" />
                  <LinkPessoa id={v.pessoa_id} nome={v.pessoa_nome} />
                  <SituacaoVinculoBadge situacao={v.situacao_vinculo} />
                </span>
                <span className="shrink-0 text-sm text-stone-600">
                  {v.role ? v.role : <MesaVazio />}
                  {v.cargo && v.role ? ' · ' : ''}
                  {v.cargo}
                </span>
              </li>
            ))}
          </ul>
        )}
      </MesaSecao>
    </>
  )
}
