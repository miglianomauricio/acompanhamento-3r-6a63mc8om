/**
 * authorization_core.js — MECANISMO CENTRAL DE AUTORIZAÇÃO (Fase 3.1).
 *
 * Universo de Relações — Metanoia. Consome exclusivamente as coleções
 * `responsibility_assignments` e `authorization_grants` (migrações 0221/0226),
 * com NEGAÇÃO POR PADRÃO: sem registro vigente que autorize, a resposta é
 * negar. Base vazia ⇒ toda checagem para usuário não-Master é negada.
 *
 * Princípios (decisões aprovadas D-1..D-14):
 *  • NÃO é autorização: perfil Metanoia, igualdade de e-mail, vínculo de
 *    cuidador isolado (person_companies). Nada disso é consultado aqui.
 *  • Educador responsável e coeducador têm vigências e permissões
 *    INDEPENDENTES (D-14): cada linha de responsibility_assignments e de
 *    authorization_grants é avaliada isoladamente; a atuação compartilhada
 *    não exige permissões idênticas; a autoria individual é preservada
 *    (o mecanismo nunca atribui nem reescreve autoria — granted_by é de
 *    quem concede, user_id de quem recebe).
 *  • Autorização por participação específica (participant_program_id)
 *    NÃO concede acesso a outras participações da mesma pessoa: só vale
 *    para a participant_program_id anotada no grant/responsabilidade.
 *  • Confidencialidade nunca é concedida implicitamente por abrangência
 *    pessoa/obra (ver CONFIDENTIALITY em checkAuthorization).
 *
 * VIGÊNCIA COMPOSTA E RESTRITIVA (Fase 3.2b — migração 0227 + doc. 16 §5):
 *  • authorization_grants pode ter vigência PRÓPRIA OPCIONAL
 *    (start_date/end_date, campos criados pela 0227 — vazios = sem vigência
 *    própria);
 *  • a vigência efetiva do grant é a INTERSEÇÃO da vigência própria do grant
 *    com a vigência da responsabilidade a que se liga (responsibility_id);
 *  • os campos do grant, quando preenchidos, só podem ENCURTAR (nunca
 *    estender) o prazo da responsabilidade: o grant não pode outorgar mais
 *    do que a responsabilidade que o fundamenta (D-14);
 *  • grant sem responsabilidade e sem datas próprias vale enquanto
 *    status = 'ativa' (retrocompatível com o comportamento pós-0226);
 *  • grant ligado a responsabilidade encerrada, expirada ou inexistente é
 *    negado MESMO COM vigência própria preenchida (a composição é
 *    cumulativa: grant válido ⊆ responsabilidade vigente).
 *
 * RESTRIÇÃO DE RUNTIME (JSVM/PocketBase): hooks não podem usar require()
 * nem executar código fora do handler. Este arquivo define apenas a função
 * `setupAuthorizationCore()`, chamada no TOPO de cada handler que usa o
 * mecanismo; nada roda no boot do arquivo. Uso:
 *
 *   routerAdd('GET', '/caminho', (e) => {
 *     const authz = setupAuthorizationCore()
 *     const r = authz.check({ userId: e.auth.id, ... })
 *     ...
 *   }, $apis.requireAuth())
 *
 * A avaliação lê as coleções via $app.findRecordsByFilter (não passa pelas
 * API rules REST; dentro do mecanismo o app é sempre "$app" global do
 * PocketBase, sem bypass além da leitura dessas duas coleções Master-only).
 *
 * Semântica dos parâmetros de check (objeto único):
 *  userId        — identidade autenticada (auth.id); '' ⇒ negar.
 *                  JAMAIS confundir com e-mail: igualdade de e-mail NÃO é
 *                  autorização (decisão da Fase 1, 0224). O chamador resolve
 *                  user_id pela ficha antes de chamar, quando aplicável.
 *  isMaster      — bool: papel 'admin' em users. Bypass estrutural DO
 *                  MECANISMO apenas: as API rules vigentes das coleções
 *                  continuam valendo; o mecanismo só autoriza quando é
 *                  consultado por uma rota/custom code que o invoca.
 *  territory     — oportunidades|construcao|consolidacao|cultivo
 *  resource      — string canônica do recurso (ex.: 'participants',
 *                  'conversations', 'conversations.confidential_notes').
 *  operation     — visualizar|cadastrar|atualizar|administrar|importar|exportar.
 *                  'administrar' NÃO implica as demais (domínios distintos).
 *  requiredScope — abrangência exigida pelo contexto:
 *                  'proprio' (alvo é o próprio usuário / alvo direto),
 *                  'vinculados' (alvo é pessoa/obra sob responsabilidade),
 *                  'todos' (alvo é a base inteira). O grant precisa SER ou
 *                  EXCEDER a exigida (todos ⊇ vinculados ⊇ próprio).
 *  requireResp   — bool: operação exige responsabilidade vigente compatível
 *                  (ex.: escritas educativas, administrar). Quando true, um
 *                  grant só vale se houver responsibility_assignments ATIVA
 *                  correspondente (mesma pessoa-alvo e, quando aplicável,
 *                  mesma participação educativa), dentro da vigência dela.
 *  targetType    — participant|company|program|institution
 *  targetId      — id do alvo ('' quando a checagem não é dirigida).
 *  participantProgramId — participação educativa específica (D-14). Quando
 *                  informada, só autoriza com grant/responsabilidade ligada
 *                  a ESSA participação; participa de outra da mesma pessoa
 *                  não autoriza.
 *  confidential  — bool: recurso confidencial (notas confidenciais do
 *                  educador, territórios internos metodológicos). NUNCA é
 *                  concedido por abrangência pessoa/obra: exige grant com
 *                  participant_program_id preenchido ou scope 'todos'.
 *
 * Retorno { allowed: bool, reason: string } — `reason` é diagnóstico
 * legível em pt-BR, para logs e para a rota Master-only de sondagem; nunca
 * deve ser exposto a não-Master.
 */

var AUTHZ_TERRITORIES = ['oportunidades', 'construcao', 'consolidacao', 'cultivo']

var AUTHZ_OPERATIONS = [
  'visualizar',
  'cadastrar',
  'atualizar',
  'administrar',
  'importar',
  'exportar',
]

var AUTHZ_TARGET_TYPES = ['participant', 'company', 'program', 'institution']

// Hierarquia de abrangência: índice maior engloba o menor.
var AUTHZ_SCOPE_RANK = { proprio: 0, vinculados: 1, todos: 2 }

function authzScopeSufficient(grantScope, requiredScope) {
  var g = AUTHZ_SCOPE_RANK[grantScope]
  var r = AUTHZ_SCOPE_RANK[requiredScope]
  if (g === undefined || r === undefined) return false
  return g >= r
}

function authzValidDate(value) {
  return typeof value === 'string' && value !== ''
}

// Vigência: start/end opcionais; se presentes, "agora" precisa estar dentro.
function authzWithinValidity(startDate, endDate, nowIso) {
  if (authzValidDate(startDate) && nowIso < startDate) return false
  if (authzValidDate(endDate) && nowIso > endDate) return false
  return true
}

function authzIsMasterRole(role) {
  return role === 'admin'
}

function authzDeny(reason) {
  return { allowed: false, reason: reason }
}

/**
 * Interseção restritiva de duas vigências (Fase 3.2b): o resultado é a
 * janela efetiva = o início MAIS TARDE e o fim MAIS Cedo. Cada uma das
 * janelas pode ser vazia ('' = ilimitada naquele lado). Se o início efetivo
 * ficar depois do fim efetivo, a janela é VAZIA (o grant nunca vale).
 */
function authzIntersectValidity(aStart, aEnd, bStart, bEnd) {
  var outStart = aStart
  if (bStart && (!outStart || bStart > outStart)) outStart = bStart
  var outEnd = aEnd
  if (bEnd && (!outEnd || bEnd < outEnd)) outEnd = bEnd
  if (authzValidDate(outStart) && authzValidDate(outEnd) && outStart > outEnd) {
    return { start: '', end: '', empty: true } // interseção vazia ⇒ negar
  }
  return { start: outStart, end: outEnd, empty: false }
}

/**
 * Carrega grants ATIVOS do usuário para território+recurso+operação.
 * Retorna array de { id, scope, participant_program_id, responsibility_id,
 * start_date, end_date, resp_status, resp_start, resp_end, resp_target_type,
 * resp_target_id, resp_ppid, resp_missing }.
 */
function authzLoadGrants(app, userId, territory, resource, operation) {
  var filter =
    'user_id = "' +
    userId +
    '" && territory = "' +
    territory +
    '" && ' +
    'resource = "' +
    resource +
    '" && operation = "' +
    operation +
    '" && ' +
    'status = "ativa"'
  var records = []
  try {
    records = $app.findRecordsByFilter('authorization_grants', filter, '', 50, 0)
  } catch (err) {
    return [] // negação por padrão diante de qualquer falha de leitura
  }
  var out = []
  for (var i = 0; i < records.length; i++) {
    var rec = records[i]
    var grant = {
      id: rec.id,
      scope: rec.getString('scope'),
      participant_program_id: rec.getString('participant_program_id') || '',
      responsibility_id: rec.getString('responsibility_id') || '',
      start_date: rec.getString('start_date') || '',
      end_date: rec.getString('end_date') || '',
      resp_missing: false,
    }
    // Vigência PRÓPRIA do grant: campos start_date/end_date (migração 0227,
    // opcionais — vazios = sem vigência própria). A vigência efetiva do grant
    // é a INTERSEÇÃO com a vigência da responsabilidade a que se liga
    // (responsibility_id), avaliada em authzCheck (7a). Sem ligação e
    // sem datas, vale enquanto status = 'ativa'.
    if (grant.responsibility_id) {
      try {
        var resp = $app.findRecordById('responsibility_assignments', grant.responsibility_id)
        grant.resp_status = resp.getString('status')
        grant.resp_start = resp.getString('start_date') || ''
        grant.resp_end = resp.getString('end_date') || ''
        grant.resp_target_type = resp.getString('target_type')
        grant.resp_target_id = resp.getString('target_id') || ''
        grant.resp_ppid = resp.getString('participant_program_id') || ''
      } catch (err) {
        // Responsabilidade inexistente (ex.: apagada) ⇒ sem fundamento: o
        // grant não vale, mesmo com vigência própria preenchida.
        grant.resp_missing = true
        grant.resp_status = 'encerrada'
        grant.resp_start = ''
        grant.resp_end = ''
      }
    } else {
      grant.resp_status = ''
      grant.resp_start = ''
      grant.resp_end = ''
      grant.resp_target_type = ''
      grant.resp_target_id = ''
      grant.resp_ppid = ''
    }
    out.push(grant)
  }
  return out
}

/**
 * Carrega responsabilidades ATIVAS do usuário, com filtros opcionais.
 * Retorna array de { id, type, target_type, target_id, territory,
 * participant_program_id, start_date, end_date }.
 */
function authzLoadResponsibilities(app, userId, options) {
  var opt = options || {}
  var filter = 'user_id = "' + userId + '" && status = "ativa"'
  if (opt.responsibilityType) {
    filter += ' && responsibility_type = "' + opt.responsibilityType + '"'
  }
  if (opt.territory) {
    filter += ' && territory = "' + opt.territory + '"'
  }
  if (opt.targetType) {
    filter += ' && target_type = "' + opt.targetType + '"'
  }
  var records = []
  try {
    records = $app.findRecordsByFilter('responsibility_assignments', filter, '', 50, 0)
  } catch (err) {
    return []
  }
  var out = []
  for (var i = 0; i < records.length; i++) {
    var rec = records[i]
    out.push({
      id: rec.id,
      type: rec.getString('responsibility_type'),
      target_type: rec.getString('target_type'),
      target_id: rec.getString('target_id') || '',
      territory: rec.getString('territory') || '',
      participant_program_id: rec.getString('participant_program_id') || '',
      start_date: rec.getString('start_date') || '',
      end_date: rec.getString('end_date') || '',
    })
  }
  return out
}

/**
 * PONTO ÚNICO DE AVALIAÇÃO.
 * Ver cabeçalho para a semântica dos parâmetros. Negação por padrão.
 */
function authzCheck(request) {
  var nowIso = new Date().toISOString()
  var q = request || {}

  // 0) Parâmetro nulo/malformado ⇒ negar.
  if (typeof q !== 'object' || q === null) return authzDeny('pedido malformado')

  // 1) Identidade autenticada é OBRIGATÓRIA.
  var userId = q.userId || ''
  if (!userId) return authzDeny('não autenticado')

  // 2) Parâmetros inválidos ⇒ negar (nada é inferido).
  if (AUTHZ_TERRITORIES.indexOf(q.territory) === -1) {
    return authzDeny('território inválido ou ausente')
  }
  if (!q.resource || typeof q.resource !== 'string') {
    return authzDeny('recurso inválido ou ausente')
  }
  if (AUTHZ_OPERATIONS.indexOf(q.operation) === -1) {
    return authzDeny('operação inválida ou ausente')
  }
  if (AUTHZ_SCOPE_RANK[q.requiredScope || ''] === undefined) {
    return authzDeny('abrangência exigida inválida ou ausente')
  }
  if (q.targetType && AUTHZ_TARGET_TYPES.indexOf(q.targetType) === -1) {
    return authzDeny('tipo de alvo inválido')
  }

  // 3) Master (papel 'admin') — bypass estrutural do MECANISMO, não das API
  //    rules vigentes das coleções (que continuam valendo para o REST).
  if (q.isMaster === true) {
    return { allowed: true, reason: 'Master (admin): bypass do mecanismo' }
  }

  // 4) Negação por padrão: sem registros vigentes que autorizem, negar.
  var grants = authzLoadGrants($app, userId, q.territory, q.resource, q.operation)
  if (grants.length === 0) {
    return authzDeny('nenhuma autorização vigente para território/recurso/operação')
  }

  // 5) Responsabilidade correspondente, quando exigida.
  var responsibilities = []
  if (q.requireResp === true) {
    responsibilities = authzLoadResponsibilities($app, userId, {
      territory: q.territory,
      responsibilityType: q.responsibilityType || '',
      targetType: q.targetType || '',
    })
    if (responsibilities.length === 0) {
      return authzDeny('operação exige responsabilidade ativa e nenhuma foi encontrada')
    }
  }

  // 6) Confidencialidade: nunca concedida implicitamente por abrangência
  //    pessoa/obra. Exige grant com participação específica (D-14) ou scope
  //    'todos'.
  if (q.confidential === true) {
    var hasConfidentialGrant = false
    for (var g0 = 0; g0 < grants.length; g0++) {
      if (
        grants[g0].scope === 'todos' ||
        (q.participantProgramId && grants[g0].participant_program_id === q.participantProgramId)
      ) {
        hasConfidentialGrant = true
      }
    }
    if (!hasConfidentialGrant) {
      return authzDeny('recurso confidencial exige participação específica ou abrangência todos')
    }
  }

  // 7) Avaliação conjunto-de-grants: pelo menos um grant vigente, dentro da
  //    abrangência exigida, alinhado ao alvo/participação específica.
  for (var gi = 0; gi < grants.length; gi++) {
    var grant = grants[gi]

    // 7a. Vigência da AUTORIZAÇÃO — COMPOSTA E RESTRITIVA (Fase 3.2b, mig.
    //     0227; doc. 16 §5): vigência efetiva = interseção da vigência
    //     PRÓPRIA do grant (start_date/end_date, opcionais) com a vigência da
    //     responsabilidade a que se liga. Os campos do grant, quando
    //     preenchidos, só podem ENCURTAR (nunca estender) o prazo da
    //     responsabilidade: o grant não pode outorgar mais do que a
    //     responsabilidade que o fundamenta (D-14).
    if (grant.responsibility_id) {
      // Responsabilidade encerrada, fora da vigência dela ou inexistente
      // invalida o grant MESMO COM vigência própria preenchida — a
      // composição é cumulativa (grant ⊆ responsabilidade fundamentante):
      // sem responsabilidade vigente, não há o que outorgar.
      if (grant.resp_missing || grant.resp_status !== 'ativa') continue
      if (!authzWithinValidity(grant.resp_start, grant.resp_end, nowIso)) continue
    }
    var eff = authzIntersectValidity(
      grant.start_date,
      grant.end_date,
      grant.resp_start,
      grant.resp_end,
    )
    if (eff.empty) continue // interseção vazia ⇒ este grant não vale
    if (!authzWithinValidity(eff.start, eff.end, nowIso)) continue

    // 7b. Abrangência.
    if (!authzScopeSufficient(grant.scope, q.requiredScope)) continue

    // 7c. Participação educativa específica (D-14). Se a checagem é
    //     dirigida a uma participação, o grant precisa estar ligado a ELA
    //     (ou ter abrangência 'todos'); um grant de outra participação da
    //     mesma pessoa NÃO vale.
    if (q.participantProgramId) {
      if (grant.scope !== 'todos' && grant.participant_program_id !== q.participantProgramId) {
        continue
      }
    }

    // 7d. Quando a responsabilidade é exigida, precisa existir uma ATIVA e
    //     dentro da vigência, com correspondência de alvo/participação.
    if (q.requireResp === true) {
      var matched = false
      for (var ri = 0; ri < responsibilities.length; ri++) {
        var resp = responsibilities[ri]
        if (!authzWithinValidity(resp.start_date, resp.end_date, nowIso)) continue
        // Correspondência de participação específica quando a checagem é
        // dirigida a uma: a responsabilidade precisa ser da MESMA
        // participação (nunca de outra da mesma pessoa).
        if (q.participantProgramId) {
          if (resp.participant_program_id === q.participantProgramId) {
            matched = true
            break
          }
        } else if (q.targetId) {
          if (resp.target_id === q.targetId) {
            matched = true
            break
          }
        } else {
          // Checagem não dirigida: qualquer responsabilidade ativa vigente
          // no território é suficiente.
          matched = true
          break
        }
      }
      if (!matched) continue
    }

    // Grant vigente e compatível encontrado.
    return { allowed: true, reason: 'grant ' + grant.id + ' vigente' }
  }

  return authzDeny('nenhum grant vigente satisfez abrangência/alvo/vigência')
}

/**
 * Instala o mecanismo e devolve a API para uso dentro do handler.
 * CHAMAR NO TOPO DO HANDLER (nunca no boot do arquivo — JSVM).
 */
function setupAuthorizationCore() {
  return {
    check: authzCheck,
    loadGrants: function (userId, territory, resource, operation) {
      return authzLoadGrants($app, userId, territory, resource, operation)
    },
    loadResponsibilities: function (userId, options) {
      return authzLoadResponsibilities($app, userId, options)
    },
    scopeSufficient: authzScopeSufficient,
    withinValidity: authzWithinValidity,
    intersectValidity: authzIntersectValidity,
    isMasterRole: authzIsMasterRole,
    territories: AUTHZ_TERRITORIES,
    operations: AUTHZ_OPERATIONS,
  }
}
