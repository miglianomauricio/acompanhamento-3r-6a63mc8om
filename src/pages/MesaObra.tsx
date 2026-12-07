import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  Building2,
  CalendarDays,
  ExternalLink,
  GraduationCap,
  History,
  MapPin,
  Phone,
  ScrollText,
  UserRound,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import {
  MesaCabecalho,
  MesaSecao,
  MesaSecaoVazia,
  MesaSecaoCampo,
  MesaVazio,
} from '@/components/mesa/MesaPadrao'
import { loadMesaObra } from '@/services/mesa-obra'
import type {
  MesaObraDados,
  MesaObraEstado,
  MesaObraProcesso,
  MesaObraSituacao,
  MesaObraVinculo,
} from '@/services/mesa-obra'
import { MesaObraAlicercesSecao } from '@/components/mesa/MesaObraAlicerces'
import { CLASSE_SITUACAO } from '@/components/universo/ObrasListagem'
import { SituacaoVinculoBadge, SituacaoProcessoBadge } from '@/components/mesa/MesaSituacoes'

const ROTULO_SITUACAO_CADASTRO: Record<string, string> = {
  ativa: 'Ativa',
  historica: 'Somente histórico',
  sem_vinculos: 'Sem vínculos',
}

function dataBR(iso: string): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (isNaN(d.getTime())) return ''
  return d.toLocaleDateString('pt-BR')
}

/** Linha de pessoa vinculada — nome é link direto para a Mesa da Pessoa dela. */
function LinhaPessoa({ v }: { v: MesaObraVinculo }) {
  return (
    <li className="flex flex-col gap-1 py-2.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 items-center gap-2.5">
        <UserRound className="h-4 w-4 shrink-0 text-stone-400" aria-hidden="true" />
        {v.pessoa_id ? (
          <Link
            to={`/universo-de-pessoas/${v.pessoa_id}`}
            className="truncate font-medium text-emerald-900 underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-md"
          >
            {v.pessoa_nome || 'Pessoa sem nome'}
          </Link>
        ) : (
          <span className="truncate font-medium text-stone-800">
            {v.pessoa_nome || <MesaVazio />}
          </span>
        )}
        <SituacaoVinculoBadge situacao={v.situacao_vinculo} />
      </div>
      <span className="shrink-0 text-sm text-stone-600">
        {v.role ? v.role : <MesaVazio />}
        {v.cargo && v.role ? ' · ' : ''}
        {v.cargo}
      </span>
    </li>
  )
}

/** Linha de processo educativo — pessoa é link para a Mesa da Pessoa dela. */
function LinhaProcesso({ p }: { p: MesaObraProcesso }) {
  return (
    <li className="flex flex-col gap-1 py-2.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
        <GraduationCap className="h-4 w-4 shrink-0 text-stone-400" aria-hidden="true" />
        <span className="font-medium text-emerald-950">{p.programa_nome || <MesaVazio />}</span>
        <SituacaoProcessoBadge status={p.status} />
        <span className="text-sm text-stone-600">
          ·{' '}
          {p.pessoa_id ? (
            <Link
              to={`/universo-de-pessoas/${p.pessoa_id}`}
              className="text-emerald-900 underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-md"
            >
              {p.pessoa_nome || 'Pessoa sem nome'}
            </Link>
          ) : (
            <MesaVazio />
          )}
        </span>
      </div>
      <span className="shrink-0 text-sm text-stone-600">
        {p.educador_nome ? `Educador: ${p.educador_nome}` : <MesaVazio />}
        {p.data_inicio ? ` · desde ${dataBR(p.data_inicio)}` : ''}
      </span>
    </li>
  )
}

export default function MesaObra() {
  const { id } = useParams<{ id: string }>()
  const [estado, setEstado] = useState<MesaObraEstado>({ kind: 'carregando' })

  useEffect(() => {
    let ativo = true
    setEstado({ kind: 'carregando' })
    if (!id) return
    loadMesaObra(id).then((e) => {
      if (ativo) setEstado(e)
    })
    return () => {
      ativo = false
    }
  }, [id])

  if (estado.kind === 'carregando') {
    return <div className="p-8 text-center text-sm text-stone-500">Carregando Mesa da Obra…</div>
  }

  if (estado.kind === 'nao_encontrada') {
    return (
      <div className="p-8 text-center text-sm text-stone-500">
        Obra não encontrada.{' '}
        <Link to="/universo-de-obras" className="text-emerald-900 underline">
          Voltar ao Universo de Obras
        </Link>
      </div>
    )
  }

  if (estado.kind === 'indisponivel') {
    return (
      <div className="p-8 text-center text-sm text-stone-500">
        Não foi possível carregar a Mesa da Obra.{' '}
        <Link to="/universo-de-obras" className="text-emerald-900 underline">
          Voltar ao Universo de Obras
        </Link>
      </div>
    )
  }

  const { dados, situacao } = estado
  const ficha = dados.ficha
  const vinculosAtuais = dados.vinculos.filter((v) => v.situacao_vinculo === 'atual')
  const vinculosHistoricos = dados.vinculos.filter((v) => v.situacao_vinculo === 'historica')
  const processosAtivos = dados.processos.filter((p) => p.status === 'ativo')
  const processosConcluidos = dados.processos.filter((p) => p.status !== 'ativo' && p.status !== '')
  const semProcessos = dados.processos.length === 0

  return (
    <div className="mx-auto w-full max-w-6xl space-y-3 px-4 py-6 md:px-6" data-testid="mesa-obra">
      <MesaCabecalho
        identidade={{
          id: ficha.id,
          nome: ficha.name,
          situacaoRotulo: ROTULO_SITUACAO_CADASTRO[situacao.cadastro] || undefined,
          situacaoTono:
            situacao.cadastro === 'ativa'
              ? 'ativa'
              : situacao.cadastro === 'historica'
                ? 'registro'
                : 'neutra',
        }}
        voltoPara="/universo-de-obras"
        rotuloRetorno="Voltar ao Universo de Obras"
        territorio="Patrimônio · Obras"
        extra={
          <div className="mt-4 flex flex-wrap items-center gap-2 text-sm text-stone-700">
            <span className="inline-flex items-center gap-1.5">
              <UserRound className="h-4 w-4 text-stone-400" aria-hidden="true" />
              {dados.cuidador ? (
                <span>
                  Cuidador: <span className="font-medium">{dados.cuidador.name}</span>
                </span>
              ) : (
                <MesaVazio />
              )}
            </span>
            {ficha.contact && (
              <span className="inline-flex items-center gap-1.5">
                <Phone className="h-4 w-4 text-stone-400" aria-hidden="true" />
                {ficha.contact}
              </span>
            )}
            {ficha.cnpj && <span className="text-stone-600">CNPJ: {ficha.cnpj}</span>}
          </div>
        }
      />

      {/* ── Alicerces da Obra (Bloco 3.4c) — imediatamente abaixo do
          cabeçalho, acima de "Pessoas vinculadas"; aberta por padrão. ── */}
      <MesaObraAlicercesSecao alicerces={dados.alicerces} />

      {/* ── Pessoas vinculadas ── */}
      <MesaSecao
        id="pessoas"
        titulo="Pessoas vinculadas"
        resumo={`${vinculosAtuais.length} atual${vinculosAtuais.length === 1 ? '' : 'is'} · ${vinculosHistoricos.length} históric${vinculosHistoricos.length === 1 ? 'a' : 'as'}`}
      >
        {dados.vinculos.length === 0 ? (
          <MesaSecaoVazia mensagem="Nenhuma pessoa vinculada a esta obra no cadastro." />
        ) : (
          <ul className="divide-y divide-emerald-900/10">
            {dados.vinculos.map((v) => (
              <LinhaPessoa key={v.id} v={v} />
            ))}
          </ul>
        )}
      </MesaSecao>

      {/* ── Processos educativos ── */}
      <MesaSecao
        id="processos"
        titulo="Processos educativos"
        resumo={
          semProcessos
            ? 'Nenhum registrado'
            : `${processosAtivos.length} ativo${processosAtivos.length === 1 ? '' : 's'} · ${processosConcluidos.length} concluído${processosConcluidos.length === 1 ? '' : 's'}`
        }
      >
        {semProcessos ? (
          <MesaSecaoVazia mensagem="Nenhum processo educativo registrado para as pessoas vinculadas a esta obra." />
        ) : (
          <ul className="divide-y divide-emerald-900/10">
            {dados.processos.map((p) => (
              <LinhaProcesso key={p.id} p={p} />
            ))}
          </ul>
        )}
      </MesaSecao>

      {/* ── História da relação ── */}
      <MesaSecao id="historia" titulo="História da relação" abertaPadrao={false}>
        {dados.historia.length === 0 ? (
          <MesaSecaoVazia mensagem="Sem histórico de interações registrado para esta obra ainda." />
        ) : (
          <p className="text-sm text-stone-700">{/* reservado para entregas futuras */}</p>
        )}
      </MesaSecao>

      {/* ── Dados cadastrais complementares ── */}
      <MesaSecao id="cadastrais" titulo="Dados cadastrais complementares" abertaPadrao={false}>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-3 md:grid-cols-3">
          <MesaSecaoCampo rotulo="Razão social">
            {ficha.razao_social ? ficha.razao_social : <MesaVazio />}
          </MesaSecaoCampo>
          <MesaSecaoCampo rotulo="CNPJ">{ficha.cnpj ? ficha.cnpj : <MesaVazio />}</MesaSecaoCampo>
          <MesaSecaoCampo rotulo="Contato">
            {ficha.contact ? ficha.contact : <MesaVazio />}
          </MesaSecaoCampo>
          <MesaSecaoCampo rotulo="Endereço de cobrança">
            {ficha.billing_address ? ficha.billing_address : <MesaVazio />}
          </MesaSecaoCampo>
          <MesaSecaoCampo rotulo="Responsável financeiro">
            {ficha.financial_contact_name ? ficha.financial_contact_name : <MesaVazio />}
          </MesaSecaoCampo>
          <MesaSecaoCampo rotulo="E-mail financeiro">
            {ficha.financial_contact_email ? ficha.financial_contact_email : <MesaVazio />}
          </MesaSecaoCampo>
          <MesaSecaoCampo rotulo="Telefone financeiro">
            {ficha.financial_contact_phone ? ficha.financial_contact_phone : <MesaVazio />}
          </MesaSecaoCampo>
          <MesaSecaoCampo rotulo="Condições de pagamento">
            {ficha.payment_terms ? ficha.payment_terms : <MesaVazio />}
          </MesaSecaoCampo>
          <MesaSecaoCampo rotulo="Origem do cadastro">
            {ficha.cadastro_origem ? ficha.cadastro_origem : <MesaVazio />}
          </MesaSecaoCampo>
          <MesaSecaoCampo rotulo="ID externo / sistema">
            {ficha.external_id ? (
              `${ficha.external_id}${ficha.source_system ? ' (' + ficha.source_system + ')' : ''}`
            ) : (
              <MesaVazio />
            )}
          </MesaSecaoCampo>
        </dl>
      </MesaSecao>
    </div>
  )
}
