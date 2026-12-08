import { useCallback, useEffect, useState } from 'react'
import { Navigate, useParams, Link } from 'react-router-dom'
import { useAuth } from '@/hooks/use-auth'
import { Skeleton } from '@/components/ui/skeleton'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { loadMesaPessoa, type MesaPessoaEstado } from '@/services/mesa-pessoa'
import {
  MesaCabecalho,
  MesaSecao,
  MesaSecaoCampo,
  MesaSecaoVazia,
  MesaVazio,
} from '@/components/mesa/MesaPadrao'
import { MesaLiderTrajetoria } from '@/components/mesa/MesaLiderTrajetoria'
import { AtribuirPerfilMetanoiaDialog } from '@/components/mesa/AtribuirPerfilMetanoiaDialog'
import type { PerfilMetanoiaOpcao } from '@/services/perfil-metanoia'
import { Pencil } from 'lucide-react'

const ROTULO_SITUACAO: Record<string, string> = {
  ativo: 'Ativo',
  pausado: 'Pausado',
  concluido: 'Concluído',
}

const ROTULO_REGISTRO: Record<string, string> = {
  registrado: 'Registrado',
  em_validacao: 'Em validação',
  arquivado: 'Arquivado',
}

const ROTULO_RELACAO: Record<string, string> = {
  atual: 'Atual',
  historico: 'Histórico',
  nao_determinado: 'Não determinado',
}

const ROTULO_STATUS_PROCESSO: Record<string, string> = {
  ativo: 'Ativo',
  pausado: 'Pausado',
  concluido: 'Concluído',
}

/** Data ISO → formato brasileiro curto; vazio → "—". */
function dataBR(iso: string): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (isNaN(d.getTime())) return iso
  return d.toLocaleDateString('pt-BR')
}

export default function MesaPessoa() {
  const { user } = useAuth()
  const ehMaster = user?.role === 'admin'
  const { id } = useParams<{ id: string }>()
  const [estado, setEstado] = useState<MesaPessoaEstado>({ kind: 'carregando' })

  // Derivado antes de qualquer early return: os hooks abaixo dependem dele e
  // precisam existir em TODOS os renders, com a mesma ordem e quantidade.
  const perfil = estado.kind === 'dados' ? estado.dados.perfil : null

  // ── Bloco 3.4d: atribuição de perfil Metanoia (Master-only) ──
  // Hooks sempre no topo do componente, nunca após early returns nem em
  // blocos condicionais (regra dos Hooks do React).
  const [dialogPerfilAberto, setDialogPerfilAberto] = useState(false)
  const [perfilLocal, setPerfilLocal] = useState<PerfilMetanoiaOpcao | null>(perfil)

  useEffect(() => {
    setPerfilLocal(perfil)
  }, [perfil])

  const abrirDialogPerfil = useCallback(() => setDialogPerfilAberto(true), [])

  useEffect(() => {
    document.title = 'Mesa da Pessoa | Metanoia'
  }, [])

  useEffect(() => {
    if (!ehMaster || !id) return
    let active = true
    setEstado({ kind: 'carregando' })
    loadMesaPessoa(id).then((e) => {
      if (active) setEstado(e)
    })
    return () => {
      active = false
    }
  }, [ehMaster, id])

  if (!user) return <Navigate to="/login" replace />
  if (!ehMaster) return <Navigate to="/" replace />

  if (estado.kind === 'carregando') {
    return (
      <main className="mx-auto w-full max-w-5xl px-4 pb-12 pt-6 md:px-6">
        <Skeleton className="h-36 w-full rounded-xl" />
        <div className="mt-3 space-y-3">
          <Skeleton className="h-14 w-full rounded-xl" />
          <Skeleton className="h-14 w-full rounded-xl" />
          <Skeleton className="h-14 w-full rounded-xl" />
        </div>
      </main>
    )
  }

  if (estado.kind === 'nao_encontrada') {
    return (
      <main className="mx-auto w-full max-w-5xl px-4 pb-12 pt-6 md:px-6">
        <div className="rounded-xl border border-dashed border-stone-300 bg-white p-8 text-center">
          <p className="font-serif text-lg text-emerald-950">Pessoa não encontrada</p>
          <p className="mt-1 text-sm text-stone-600">
            O registro pode ter sido removido ou o endereço está incorreto.
          </p>
          <Link
            to="/universo-de-pessoas"
            className="mt-3 inline-block text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 rounded-md"
          >
            Voltar ao Universo de Pessoas
          </Link>
        </div>
      </main>
    )
  }

  if (estado.kind === 'indisponivel') {
    return (
      <main className="mx-auto w-full max-w-5xl px-4 pb-12 pt-6 md:px-6">
        <div className="rounded-xl border border-dashed border-stone-300 bg-white p-8 text-center">
          <p className="font-serif text-lg text-emerald-950">Dados indisponíveis</p>
          <p className="mt-1 text-sm text-stone-600">
            Não foi possível carregar a Mesa agora. Tente novamente em instantes.
          </p>
        </div>
      </main>
    )
  }

  const { ficha, cuidador, vinculos, processos } = estado.dados
  const primario = vinculos.find((v) => v.is_primary)
  const situacaoRotulo =
    ROTULO_SITUACAO[ficha.status] || ROTULO_REGISTRO[ficha.registry_status] || ''
  const situacaoTono =
    ficha.status === 'ativo' ? 'ativa' : ficha.registry_status ? 'registro' : 'neutra'

  const processosAtuais = processos.filter((p) => p.status === 'ativo')
  const processosHistoricos = processos.filter((p) => p.status !== 'ativo')
  const vinculosAtuais = vinculos.filter(
    (v) => !v.relationship_type || v.relationship_type === 'atual' || v.is_primary,
  )
  const vinculosHistoricos = vinculos.filter(
    (v) => v.relationship_type === 'historico' && !v.is_primary,
  )

  const formatter = new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })

  return (
    <main className="mx-auto w-full max-w-5xl px-4 pb-12 pt-6 md:px-6">
      {/* ── Cabeçalho: identidade essencial imediatamente visível ─────────── */}
      <MesaCabecalho
        territorio="Patrimônio · Pessoas"
        voltoPara="/universo-de-pessoas"
        rotuloRetorno="← Universo de Pessoas"
        identidade={{
          id: ficha.id,
          nome: ficha.name,
          cuidador: cuidador?.name,
          situacaoRotulo,
          situacaoTono,
        }}
        campos={[
          {
            rotulo: 'Perfil Metanoia',
            conteudo: ehMaster ? (
              <button
                type="button"
                onClick={abrirDialogPerfil}
                className="inline-flex items-center gap-1 rounded-sm text-left font-medium text-emerald-900 underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                aria-label={
                  perfilLocal
                    ? `Perfil Metanoia: ${perfilLocal.name}. Editar atribuição`
                    : 'Perfil Metanoia não atribuído. Atribuir perfil'
                }
              >
                {perfilLocal ? perfilLocal.name : <MesaVazio />}
                <Pencil className="h-3 w-3 opacity-60" aria-hidden="true" />
              </button>
            ) : (
              (perfilLocal?.name ?? <MesaVazio />)
            ),
          },
        ]}
        extra={
          <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
            {ehMaster && (
              <Button
                variant="outline"
                size="sm"
                onClick={abrirDialogPerfil}
                className="h-8 border-emerald-800/30 text-emerald-900 hover:bg-emerald-50"
              >
                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                Editar cadastro
              </Button>
            )}
            <div>
              <span className="text-stone-500">E-mail: </span>
              {ficha.email ? (
                <a
                  href={`mailto:${ficha.email}`}
                  className="text-emerald-900 underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 rounded-sm"
                >
                  {ficha.email}
                </a>
              ) : (
                <MesaVazio />
              )}
            </div>
            <div>
              <span className="text-stone-500">Celular: </span>
              {ficha.celular ? (
                <a
                  href={`tel:${ficha.celular.replace(/\D/g, '')}`}
                  className="text-emerald-900 underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 rounded-sm"
                >
                  {ficha.celular}
                </a>
              ) : (
                <MesaVazio />
              )}
            </div>
            <div>
              <span className="text-stone-500">Conta de acesso: </span>
              {ficha.user_id ? (
                <Badge
                  variant="outline"
                  className="border-emerald-700/30 bg-emerald-50 text-emerald-900"
                >
                  Com conta
                </Badge>
              ) : (
                <Badge variant="outline" className="border-stone-300 bg-stone-50 text-stone-500">
                  Sem conta
                </Badge>
              )}
            </div>
          </div>
        }
      />

      {/* ── Seções expansíveis: uma página, sem abas e sem páginas intermediárias ── */}
      <div className="mt-3 space-y-3">
        {/* Processos educativos — seção única (Bloco 3.3e): as participações
            (participant_programs, educador_id canônico) e os componentes
            educativos (mesma fonte agregada mesa-lider.ts, sem duplicar dados
            nem componentes) convivem aqui. Com apenas UMA participação ativa,
            os componentes aparecem dentro dela, já expandidos por padrão. */}
        <MesaSecao
          id="processos"
          titulo="Processos educativos"
          resumo={
            processos.length > 0
              ? `${processosAtuais.length} atual${processosAtuais.length === 1 ? '' : 'is'} · ${processosHistoricos.length} histórico${processosHistoricos.length === 1 ? '' : 's'}`
              : undefined
          }
        >
          {processos.length === 0 ? (
            <MesaSecaoVazia mensagem="Sem participações educativas registradas" />
          ) : (
            <div className="space-y-4">
              {processosAtuais.length > 0 && (
                <div>
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-stone-500">
                    Atuais
                  </p>
                  <ul className="space-y-2">
                    {processosAtuais.map((p) => (
                      <li
                        key={p.id}
                        className="rounded-lg border border-emerald-900/10 bg-stone-50/60 px-4 py-3"
                      >
                        <dl className="grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-4">
                          <MesaSecaoCampo rotulo="Programa">
                            {p.programa_nome || <MesaVazio />}
                          </MesaSecaoCampo>
                          <MesaSecaoCampo rotulo="Educador">
                            {p.educador_nome || <MesaVazio />}
                          </MesaSecaoCampo>
                          <MesaSecaoCampo rotulo="Situação">
                            <Badge
                              variant="outline"
                              className="border-emerald-700/30 bg-emerald-50 text-emerald-900"
                            >
                              {ROTULO_STATUS_PROCESSO[p.status] ?? p.status}
                            </Badge>
                          </MesaSecaoCampo>
                          <MesaSecaoCampo rotulo="Início">
                            {p.data_inicio ? dataBR(p.data_inicio) : <MesaVazio />}
                          </MesaSecaoCampo>
                        </dl>
                        {/* Única participação ativa: componentes educativos
                            dentro dela, já visíveis sem clique extra. */}
                        {processosAtuais.length === 1 && (
                          <div className="mt-3 border-t border-emerald-900/10 pt-3">
                            <MesaLiderTrajetoria participanteId={ficha.id} />
                          </div>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {processosHistoricos.length > 0 && (
                <div>
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-stone-500">
                    Históricos
                  </p>
                  <ul className="space-y-2">
                    {processosHistoricos.map((p) => (
                      <li
                        key={p.id}
                        className="rounded-lg border border-stone-200 bg-white px-4 py-3"
                      >
                        <dl className="grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-4">
                          <MesaSecaoCampo rotulo="Programa">
                            {p.programa_nome || <MesaVazio />}
                          </MesaSecaoCampo>
                          <MesaSecaoCampo rotulo="Educador">
                            {p.educador_nome || <MesaVazio />}
                          </MesaSecaoCampo>
                          <MesaSecaoCampo rotulo="Situação">
                            <Badge
                              variant="outline"
                              className="border-stone-300 bg-stone-50 text-stone-500"
                            >
                              {ROTULO_STATUS_PROCESSO[p.status] ?? p.status}
                            </Badge>
                          </MesaSecaoCampo>
                          <MesaSecaoCampo rotulo="Início">
                            {p.data_inicio ? dataBR(p.data_inicio) : <MesaVazio />}
                          </MesaSecaoCampo>
                        </dl>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
          {/* Várias (ou nenhuma) participações ativas: os componentes
              educativos aparecem uma única vez, ao final da seção. */}
          {processosAtuais.length !== 1 && (
            <div className="mt-4">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-stone-500">
                Contexto educativo
              </p>
              <MesaLiderTrajetoria participanteId={ficha.id} />
            </div>
          )}
        </MesaSecao>

        {/* Vínculos — person_companies (primário + demais) */}
        <MesaSecao
          id="vinculos"
          titulo="Vínculos com obras"
          resumo={
            vinculos.length > 0
              ? `${vinculosAtuais.length} atual${vinculosAtuais.length === 1 ? '' : 'is'} · ${vinculosHistoricos.length} histórico${vinculosHistoricos.length === 1 ? '' : 's'}`
              : undefined
          }
        >
          {vinculos.length === 0 ? (
            <MesaSecaoVazia mensagem="Sem vínculos registrados" />
          ) : (
            <div className="space-y-4">
              {vinculosAtuais.length > 0 && (
                <div>
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-stone-500">
                    Atuais
                  </p>
                  <ul className="space-y-2">
                    {vinculosAtuais.map((v) => (
                      <li
                        key={v.id}
                        className="rounded-lg border border-emerald-900/10 bg-stone-50/60 px-4 py-3"
                      >
                        <dl className="grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-4">
                          <MesaSecaoCampo rotulo="Obra">
                            <span className="flex items-center gap-2">
                              {v.obra && v.obra.id ? (
                                <Link
                                  to={`/universo-de-obras/${v.obra.id}`}
                                  className="text-emerald-900 underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 rounded-md"
                                  aria-label={`Abrir a Mesa da obra ${v.obra_nome}`}
                                >
                                  {v.obra_nome || 'Obra sem nome'}
                                </Link>
                              ) : (
                                v.obra_nome || <MesaVazio />
                              )}
                              {v.is_primary && (
                                <Badge
                                  variant="outline"
                                  className="border-primary/30 bg-primary/5 text-primary"
                                >
                                  Primária
                                </Badge>
                              )}
                            </span>
                          </MesaSecaoCampo>
                          <MesaSecaoCampo rotulo="Cargo no vínculo">
                            {v.role || <MesaVazio />}
                          </MesaSecaoCampo>
                          <MesaSecaoCampo rotulo="Tipo">
                            {v.relationship_type ? (
                              (ROTULO_RELACAO[v.relationship_type] ?? v.relationship_type)
                            ) : (
                              <MesaVazio />
                            )}
                          </MesaSecaoCampo>
                          <MesaSecaoCampo rotulo="Período">
                            {v.start_date || v.end_date ? (
                              <>
                                {v.start_date ? dataBR(v.start_date) : '—'}
                                {' → '}
                                {v.end_date ? dataBR(v.end_date) : 'atual'}
                              </>
                            ) : (
                              <MesaVazio />
                            )}
                          </MesaSecaoCampo>
                        </dl>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {vinculosHistoricos.length > 0 && (
                <div>
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-stone-500">
                    Históricos
                  </p>
                  <ul className="space-y-2">
                    {vinculosHistoricos.map((v) => (
                      <li
                        key={v.id}
                        className="rounded-lg border border-stone-200 bg-white px-4 py-3"
                      >
                        <dl className="grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-4">
                          <MesaSecaoCampo rotulo="Obra">
                            {v.obra && v.obra.id ? (
                              <Link
                                to={`/universo-de-obras/${v.obra.id}`}
                                className="text-emerald-900 underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 rounded-md"
                                aria-label={`Abrir a Mesa da obra ${v.obra_nome}`}
                              >
                                {v.obra_nome || 'Obra sem nome'}
                              </Link>
                            ) : (
                              v.obra_nome || <MesaVazio />
                            )}
                          </MesaSecaoCampo>
                          <MesaSecaoCampo rotulo="Cargo no vínculo">
                            {v.role || <MesaVazio />}
                          </MesaSecaoCampo>
                          <MesaSecaoCampo rotulo="Tipo">
                            {v.relationship_type ? (
                              (ROTULO_RELACAO[v.relationship_type] ?? v.relationship_type)
                            ) : (
                              <MesaVazio />
                            )}
                          </MesaSecaoCampo>
                          <MesaSecaoCampo rotulo="Período">
                            {v.start_date || v.end_date ? (
                              <>
                                {v.start_date ? dataBR(v.start_date) : '—'}
                                {' → '}
                                {v.end_date ? dataBR(v.end_date) : 'atual'}
                              </>
                            ) : (
                              <MesaVazio />
                            )}
                          </MesaSecaoCampo>
                        </dl>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </MesaSecao>

        {/* História da relação e pegadas — sem coleção/modelo nesta rodada */}
        <MesaSecao id="historia" titulo="História da relação e pegadas" abertaPadrao={false}>
          <MesaSecaoVazia mensagem="Em breve — ainda sem registros de pegadas nesta Mesa" />
        </MesaSecao>

        {/* Dados cadastrais complementares — somente campos existentes */}
        <MesaSecao id="cadastrais" titulo="Dados cadastrais complementares" abertaPadrao={false}>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
            <MesaSecaoCampo rotulo="Nascimento">
              {ficha.birth_date ? dataBR(ficha.birth_date) : <MesaVazio />}
            </MesaSecaoCampo>
            <MesaSecaoCampo rotulo="Cadastro em">
              {ficha.created ? formatter.format(new Date(ficha.created)) : <MesaVazio />}
            </MesaSecaoCampo>
            <MesaSecaoCampo rotulo="Atualizado em">
              {ficha.updated ? formatter.format(new Date(ficha.updated)) : <MesaVazio />}
            </MesaSecaoCampo>
            <MesaSecaoCampo rotulo="Equipe">{ficha.team || <MesaVazio />}</MesaSecaoCampo>
            <MesaSecaoCampo rotulo="Origem do cadastro">
              {ficha.cadastro_origem || <MesaVazio />}
            </MesaSecaoCampo>
            <MesaSecaoCampo rotulo="ID externo">
              {ficha.external_id || <MesaVazio />}
            </MesaSecaoCampo>
            <MesaSecaoCampo rotulo="Sistema de origem">
              {ficha.source_system || <MesaVazio />}
            </MesaSecaoCampo>
            <MesaSecaoCampo rotulo="Perfil Metanoia">
              {perfilLocal ? (
                perfilLocal.description ? (
                  `${perfilLocal.name} — ${perfilLocal.description}`
                ) : (
                  perfilLocal.name
                )
              ) : (
                <MesaVazio />
              )}
            </MesaSecaoCampo>
          </dl>
        </MesaSecao>
      </div>

      {/* ── Bloco 3.4d: diálogo de atribuição do perfil Metanoia ──
          Master-only (a página nega não-Master antes de qualquer render);
          o clique no campo "Perfil Metanoia" e em "Editar cadastro" abrem
          este mesmo diálogo. onAtribuido atualiza o perfil vigente em memória
          (perfilLocal), refletindo na Mesa SEM recarregar a página; as outras
          telas (Universo de Pessoas, Mesa da Obra) consultam o backend a cada
          entrada, e a atribuição gravada já aparece nelas. */}
      <AtribuirPerfilMetanoiaDialog
        open={dialogPerfilAberto}
        onOpenChange={setDialogPerfilAberto}
        participantId={ficha.id}
        participantName={ficha.name}
        perfilVigenteId={perfilLocal?.id ?? ''}
        usuarioNome={user?.name || user?.email || 'Master logado'}
        onAtribuido={setPerfilLocal}
      />
    </main>
  )
}
