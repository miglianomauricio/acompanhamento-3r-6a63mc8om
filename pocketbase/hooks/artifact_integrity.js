/**
 * artifact_integrity.js — Integridade dos Alicerces da Obra (Bloco 3.4c.1).
 *
 * Aplica-se a TODA gravação em educational_artifacts (create e update),
 * vindo de qualquer caminho (API direta, serviço do educador, hook, painel):
 * nada presume que is_current e changelog, isolados, garantam unicidade.
 * Três proteções, todas com erro claro (400) e sem tocar em histórico:
 *
 *   1. ANO OBRIGATÓRIO por tipo: reference_year é obrigatório para os três
 *      alicerces anuais (desafio_empresa, codigo_nobreza e trama) e OPCIONAL
 *      para proposito e para todos os demais tipos existentes da coleção —
 *      que são preservados exatamente como estão.
 *   2. UNICIDADE DE VIGÊNCIA (complementa os índices únicos parciais da
 *      migração 0234, que devolvem erro genérico de constraint):
 *        • um único Propósito vigente por obra — não pode existir outro
 *          registro type='proposito' com is_current=true na mesma company_id;
 *        • uma única versão vigente por obra + tipo + ano para os três
 *          alicerces anuais — não pode existir outro registro do mesmo tipo,
 *          mesma company_id e mesmo reference_year com is_current=true.
 *      A verificação é real: consulta a coleção ANTES de gravar e nega a
 *      operação com mensagem explícita, em vez de deixar estourar o índice.
 *   3. HISTÓRICO PRESERVADO: um update não pode rebaixar nem zerar a versão
 *      de um artefato existente — a rastreabilidade (changelog, versões
 *      anteriores) nunca é sobrescrita nem apagada.
 *
 * Nenhuma migração; nenhuma permissão ampliada; AUTHZ_ENABLED intocado.
 * Padrões do projeto: sem require(); TODA a lógica inline em cada callback
 * (o JSVM do PocketBase não expõe declarações de topo aos callbacks).
 */

routerAdd(
  'POST',
  '/backend/v1/__noop_artifact_integrity',
  (e) => {
    // Handler vazio: este arquivo registra apenas os gatilhos de coleção
    // abaixo. Nenhuma rota HTTP é exposta por este hook. (O Skip Cloud
    // exige que todo arquivo pb_hooks tenha ao menos um handler válido.)
    return e.json(204, {})
  },
  $apis.requireAuth(),
)

onRecordCreateRequest((e) => {
  const rec = e.record
  const anuais = ['desafio_empresa', 'codigo_nobreza', 'trama']
  const tipo = rec.getString('type')
  const companyId = rec.getString('company_id')
  const ano = rec.getInt('reference_year')
  const isCurrent = rec.getBool('is_current')

  // 1. Ano obrigatório para os três alicerces anuais; opcional nos demais.
  if (anuais.indexOf(tipo) !== -1 && ano <= 0) {
    return e.json(400, {
      error:
        'Ano de referência obrigatório para ' +
        tipo +
        ': informe o ano a que este alicerce se refere (campo reference_year, independente de created e version).',
    })
  }

  // 2. Unicidade de vigência — consulta real antes de gravar.
  if (isCurrent && companyId) {
    if (tipo === 'proposito') {
      const existentes = $app.findRecordsByFilter(
        'educational_artifacts',
        "company_id = '" +
          companyId.replace(/'/g, "''") +
          "' && type = 'proposito' && is_current = true",
        '',
        0,
        0,
      )
      if (existentes.length > 0) {
        return e.json(400, {
          error:
            'Já existe um Propósito vigente para esta obra. Para registrar um novo, desative o vigente (is_current=false) preservando o histórico — nunca sobrescreva nem apague.',
        })
      }
    } else if (anuais.indexOf(tipo) !== -1 && ano > 0) {
      const existentes = $app.findRecordsByFilter(
        'educational_artifacts',
        "company_id = '" +
          companyId.replace(/'/g, "''") +
          "' && type = '" +
          tipo +
          "' && reference_year = " +
          ano +
          ' && is_current = true',
        '',
        0,
        0,
      )
      if (existentes.length > 0) {
        return e.json(400, {
          error:
            'Já existe uma versão vigente de ' +
            tipo +
            ' para o ano ' +
            ano +
            ' nesta obra. Registre como nova versão (is_current=false no anterior) ou use outro ano de referência.',
        })
      }
    }
  }

  return e.next()
}, 'educational_artifacts')

onRecordUpdateRequest((e) => {
  const rec = e.record
  const anuais = ['desafio_empresa', 'codigo_nobreza', 'trama']
  const tipo = rec.getString('type')
  const companyId = rec.getString('company_id')
  const ano = rec.getInt('reference_year')

  // 3. Histórico preservado: um update não rebaixa nem zera a versão de um
  //    registro existente — nada de sobrescrever ou apagar o rastro.
  const anterior = rec.original()
  if (anterior.id !== '' && anterior.getInt('version') > 0) {
    if (rec.getInt('version') < anterior.getInt('version')) {
      return e.json(400, {
        error:
          'Não é permitido rebaixar ou zerar a versão de um registro existente: o histórico de versões é preservado.',
      })
    }
  }

  // 1 e 2 também valem no update (ex.: ativar is_current de um registro).
  if (anuais.indexOf(tipo) !== -1 && ano <= 0) {
    return e.json(400, {
      error:
        'Ano de referência obrigatório para ' +
        tipo +
        ': informe o ano a que este alicerce se refere (campo reference_year, independente de created e version).',
    })
  }
  if (rec.getBool('is_current') && companyId) {
    if (tipo === 'proposito') {
      const existentes = $app.findRecordsByFilter(
        'educational_artifacts',
        "company_id = '" +
          companyId.replace(/'/g, "''") +
          "' && type = 'proposito' && is_current = true",
        '',
        0,
        0,
      )
      for (const ex of existentes) {
        if (ex.id !== rec.id) {
          return e.json(400, {
            error:
              'Já existe um Propósito vigente para esta obra. Para trocar o vigente, desative o anterior (is_current=false) preservando o histórico — nunca sobrescreva nem apague.',
          })
        }
      }
    } else if (anuais.indexOf(tipo) !== -1 && ano > 0) {
      const existentes = $app.findRecordsByFilter(
        'educational_artifacts',
        "company_id = '" +
          companyId.replace(/'/g, "''") +
          "' && type = '" +
          tipo +
          "' && reference_year = " +
          ano +
          ' && is_current = true',
        '',
        0,
        0,
      )
      for (const ex of existentes) {
        if (ex.id !== rec.id) {
          return e.json(400, {
            error:
              'Já existe uma versão vigente de ' +
              tipo +
              ' para o ano ' +
              ano +
              ' nesta obra. Registre como nova versão (is_current=false no anterior) ou use outro ano de referência.',
          })
        }
      }
    }
  }

  return e.next()
}, 'educational_artifacts')
