import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Phone } from 'lucide-react'
import {
  MesaCabecalho,
  MesaSecao,
  MesaSecaoVazia,
  MesaSecaoCampo,
  MesaVazio,
} from '@/components/mesa/MesaPadrao'
import { loadMesaObra } from '@/services/mesa-obra'
import type { MesaObraDados, MesaObraEstado, MesaObraSituacao } from '@/services/mesa-obra'
import { MesaObraAlicercesSecao } from '@/components/mesa/MesaObraAlicerces'
import { MesaObraPessoas } from '@/components/mesa/MesaObraPessoas'
import { CLASSE_SITUACAO } from '@/components/universo/ObrasListagem'

const ROTULO_SITUACAO_CADASTRO: Record<string, string> = {
  ativa: 'Ativa',
  historica: 'Somente histórico',
  sem_vinculos: 'Sem vínculos',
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
  const processosConcluidos = dados.processos.filter((p) => p.status !== 'ativo' && p.status !== '')

  return (
    <div className="mx-auto w-full max-w-6xl space-y-3 px-4 py-6 md:px-6" data-testid="mesa-obra">
      <MesaCabecalho
        identidade={{
          id: ficha.id,
          nome: ficha.name,
          cuidador: dados.cuidador?.name || '',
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

      {/* ── Pessoas da obra em TRÊS seções (Bloco 3.4c, Entrega 2):
          vinculadas por perfil conquistado, em processo por programa ativo
          e outras relações — reorganização exclusivamente visual. ── */}
      <MesaObraPessoas vinculos={dados.vinculos} processos={dados.processos} />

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
