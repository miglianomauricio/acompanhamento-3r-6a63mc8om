// ============================================================================
// Harness LOCAL (node) dos cenários de proteção do mecanismo central de
// autorização — Fase 3.2c.2 (encerramento).
//
// O que este teste FAZ:
//   • Carrega os ARQUIVOS REAIS de pocketbase/hooks/ (authorization_core.js,
//     authorization_adapters.js, authorization_journey_gate.js e
//     journey_educator_activity.js) e os executa com $app/routerAdd/$apis
//     simulados e fixtures 100% EM MEMÓRIA.
//   • Exercita cenários positivos e negativos (T1..T12) contra o código real
//     do core e dos gates — inclusive a rota journey/activity de ponta a
//     ponta (handler capturado via routerAdd simulado).
//
// O que este teste NÃO faz (garantias):
//   • NADA é criado ou alterado no live (nenhuma rede; $app é memória).
//   • AUTHZ_ENABLED no CÓDIGO permanece false — o override da flag existe
//     apenas dentro deste processo de teste, por instância isolada.
//
// Rode com: node scripts/authz-gate.test.mjs (ou scripts/run-authz-tests.sh).
// O QA da plataforma NÃO executa a suíte do projeto — este harness roda em
// execução LOCAL de QA (node), provando o comportamento do código real em
// runtime, sem tocar no live.
// ============================================================================
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const HOOKS = path.join(here, '..', 'pocketbase', 'hooks')
const FILES = [
  'authorization_core.js',
  'authorization_adapters.js',
  'authorization_journey_gate.js',
  'journey_educator_activity.js',
]

// ── asserções ───────────────────────────────────────────────────────────────
let passed = 0
let failed = 0
function assert(cond, msg) {
  if (cond) {
    passed++
    console.log('ok: ' + msg)
  } else {
    failed++
    process.exitCode = 1
    console.error('FALHOU: ' + msg)
  }
}
function scenario(name) {
  console.log('\n— ' + name)
}

// ── simulador de $app (memória) ─────────────────────────────────────────────
function filterMatches(rec, filter) {
  const clauses = String(filter || '').split('&&')
  for (const raw of clauses) {
    const c = raw.trim()
    if (!c) continue
    const m = c.match(/^([A-Za-z_][\w.]*)\s*(=|!=|~)\s*(.*)$/)
    if (!m) throw new Error('filtro não suportado pelo harness: ' + c)
    const field = m[1]
    const op = m[2]
    let val = m[3].trim()
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1)
    }
    const cur = rec[field] == null ? '' : String(rec[field])
    if (op === '=' && cur !== val) return false
    if (op === '!=' && cur === val) return false
    if (op === '~' && !cur.includes(val)) return false
  }
  return true
}

function mkRec(col, data) {
  return Object.assign(
    {
      id: data.id,
      __col: col,
      __sets: [],
      getString(k) {
        return this[k] == null ? '' : String(this[k])
      },
      set(k, v) {
        this[k] = v
        this.__sets.push(k)
        return this
      },
    },
    data,
  )
}

function makeApp() {
  const store = {
    users: [],
    participants: [],
    participant_programs: [],
    responsibility_assignments: [],
    authorization_grants: [],
  }
  const log = []
  return {
    store,
    log,
    findRecordsByFilter(col, filter, sort, limit, offset) {
      log.push({ op: 'findRecordsByFilter', col, filter })
      const all = store[col] || []
      const rows = all.filter((r) => filterMatches(r, filter))
      const off = offset || 0
      const lim = limit || rows.length
      return rows.slice(off, off + lim)
    },
    findRecordById(col, id) {
      log.push({ op: 'findRecordById', col, id })
      const r = (store[col] || []).find((x) => x.id === id)
      if (!r) throw new Error('registro não encontrado: ' + col + '/' + id)
      return r
    },
    findCollectionByNameOrId(col) {
      log.push({ op: 'findCollectionByNameOrId', col })
      return { name: col }
    },
    save(rec) {
      log.push({ op: 'save', col: rec.__col || '?', id: rec.id })
      return rec
    },
    // consultas AO MECANISMO (coleções de autorização) — para T12
    mechanismQueries() {
      return log.filter(
        (l) => l.col === 'authorization_grants' || l.col === 'responsibility_assignments',
      ).length
    },
  }
}

// ── carregador dos hooks REAIS (escopo isolado por instância) ───────────────
function loadHooks(flagOverride) {
  const handlers = {}
  const routerAdd = (method, url, handler) => {
    handlers[method + ' ' + url] = handler
  }
  const apis = { requireAuth: () => '__requireAuth__' }
  class ForbiddenError extends Error {
    constructor(msg) {
      super(msg)
      this.name = 'ForbiddenError'
    }
  }
  const app = makeApp()
  const src = FILES.map((f) => readFileSync(path.join(HOOKS, f), 'utf8')).join('\n;\n')
  const factory = new Function(
    '$app',
    'routerAdd',
    '$apis',
    'ForbiddenError',
    '__flagOverride',
    '__handlers',
    src +
      '\n;if (typeof __flagOverride === "boolean") { AUTHZ_ENABLED = __flagOverride }' +
      '\n;return {' +
      ' check: authzCheck,' +
      ' setup: setupAuthorizationCore,' +
      ' gateActivity: authzCheckJourneyActivity,' +
      ' gateMyEducator: authzCheckJourneyMyEducator,' +
      ' fieldAllowed: authzJourneyActivityFieldAllowed,' +
      ' requireAuthorization: requireAuthorization,' +
      ' handlers: __handlers' +
      '}',
  )
  const api = factory(app, routerAdd, apis, ForbiddenError, flagOverride, handlers)
  return { app, api, handlers }
}

// ── mock do contexto de rota (e) ────────────────────────────────────────────
function makeE(auth, body) {
  const responses = []
  return {
    auth,
    state: responses,
    requestInfo: () => ({ body: body || {} }),
    json: (code, data) => {
      const r = { code, data }
      responses.push(r)
      return r
    },
    badRequestError: (msg) => {
      const r = { code: 400, error: msg }
      responses.push(r)
      return r
    },
  }
}

// ── fixtures (somente memória; ids fictícios, nenhum dado real) ─────────────
function buildFixtures(app) {
  const s = app.store
  s.users.push(
    mkRec('users', {
      id: 'u-part',
      role: 'participante',
      email: 'p1@metanoia.test',
      name: 'Participante Um',
    }),
    mkRec('users', {
      id: 'u-outro',
      role: 'participante',
      email: 'p2@metanoia.test',
      name: 'Participante Dois',
    }),
    mkRec('users', {
      id: 'u-coed',
      role: 'educador',
      email: 'coed@metanoia.test',
      name: 'Coeducador',
      celular: '(11) 90000-0000',
    }),
    mkRec('users', {
      id: 'u-master',
      role: 'admin',
      email: 'master@metanoia.test',
      name: 'Master',
    }),
    mkRec('users', {
      id: 'u-sem',
      role: 'participante',
      email: 'sem@metanoia.test',
      name: 'Sem Grants',
    }),
  )
  s.participants.push(
    mkRec('participants', { id: 'ficha-1', user_id: 'u-part', email: 'p1@metanoia.test' }),
    mkRec('participants', { id: 'ficha-2', user_id: 'u-outro', email: 'p2@metanoia.test' }),
    mkRec('participants', { id: 'ficha-3', user_id: 'u-part', email: 'p1@metanoia.test' }),
  )
  s.participant_programs.push(
    mkRec('participant_programs', {
      id: 'pp-1',
      status: 'ativo',
      participant_id: 'ficha-1',
      educador_id: 'u-coed',
    }),
    mkRec('participant_programs', {
      id: 'pp-2',
      status: 'ativo',
      participant_id: 'ficha-2',
      educador_id: 'u-coed',
    }),
    mkRec('participant_programs', {
      id: 'pp-3',
      status: 'ativo',
      participant_id: 'ficha-3',
      educador_id: 'u-coed',
    }),
  )
  s.responsibility_assignments.push(
    // D-14: atuação compartilhada (coeducador) na participação pp-1
    mkRec('responsibility_assignments', {
      id: 'resp-coed',
      user_id: 'u-coed',
      responsibility_type: 'coeducador',
      target_type: 'participant',
      target_id: 'ficha-1',
      territory: 'construcao',
      status: 'ativa',
      participant_program_id: 'pp-1',
      start_date: '',
      end_date: '',
    }),
    // responsabilidade EXPIRADA (para vigência composta)
    mkRec('responsibility_assignments', {
      id: 'resp-exp',
      user_id: 'u-ext',
      responsibility_type: 'educador',
      target_type: 'participant',
      target_id: 'ficha-1',
      territory: 'construcao',
      status: 'ativa',
      participant_program_id: 'pp-1',
      start_date: '',
      end_date: '2020-01-01 00:00:00.000Z',
    }),
  )
  s.authorization_grants.push(
    // T1: padrão [prov-0233] — G-C próprio do participante na própria participação
    mkRec('authorization_grants', {
      id: 'g-233',
      user_id: 'u-part',
      territory: 'construcao',
      resource: 'participants',
      operation: 'atualizar',
      scope: 'proprio',
      participant_program_id: 'pp-1',
      responsibility_id: '',
      status: 'ativa',
      start_date: '',
      end_date: '',
    }),
    // T3: grant de OUTRA participação do alvo (não vale para pp-1)
    mkRec('authorization_grants', {
      id: 'g-outra',
      user_id: 'u-outro',
      territory: 'construcao',
      resource: 'participants',
      operation: 'atualizar',
      scope: 'proprio',
      participant_program_id: 'pp-2',
      responsibility_id: '',
      status: 'ativa',
      start_date: '',
      end_date: '',
    }),
    // T5a: vigência própria expirada
    mkRec('authorization_grants', {
      id: 'g-venc',
      user_id: 'u-outro',
      territory: 'construcao',
      resource: 'participants',
      operation: 'atualizar',
      scope: 'proprio',
      participant_program_id: 'pp-1',
      responsibility_id: '',
      status: 'ativa',
      start_date: '',
      end_date: '2020-01-01 00:00:00.000Z',
    }),
    // T5b: vigência própria ainda não iniciada
    mkRec('authorization_grants', {
      id: 'g-fut',
      user_id: 'u-outro',
      territory: 'construcao',
      resource: 'participants',
      operation: 'atualizar',
      scope: 'proprio',
      participant_program_id: 'pp-1',
      responsibility_id: '',
      status: 'ativa',
      start_date: '2030-01-01 00:00:00.000Z',
      end_date: '',
    }),
    // T5c: grant não pode ESTENDER responsabilidade expirada (composição cumulativa)
    mkRec('authorization_grants', {
      id: 'g-ext',
      user_id: 'u-ext',
      territory: 'construcao',
      resource: 'participants',
      operation: 'visualizar',
      scope: 'vinculados',
      participant_program_id: 'pp-1',
      responsibility_id: 'resp-exp',
      status: 'ativa',
      start_date: '',
      end_date: '2030-01-01 00:00:00.000Z',
    }),
    // T6: D-14 — coeducador com G-A vinculados ligado à responsabilidade compartilhada
    mkRec('authorization_grants', {
      id: 'g-coed',
      user_id: 'u-coed',
      territory: 'construcao',
      resource: 'participants',
      operation: 'visualizar',
      scope: 'vinculados',
      participant_program_id: 'pp-1',
      responsibility_id: 'resp-coed',
      status: 'ativa',
      start_date: '',
      end_date: '',
    }),
    // T8a: my-educator — grant users/visualizar/proprio (só para u-part)
    mkRec('authorization_grants', {
      id: 'g-myedu',
      user_id: 'u-part',
      territory: 'construcao',
      resource: 'users',
      operation: 'visualizar',
      scope: 'proprio',
      participant_program_id: 'pp-1',
      responsibility_id: '',
      status: 'ativa',
      start_date: '',
      end_date: '',
    }),
  )
}

// instância com fixtures prontas
function freshInstance(flagOverride) {
  const inst = loadHooks(flagOverride)
  buildFixtures(inst.app)
  return inst
}

// auth record para o handler
function authOf(inst, userId) {
  return inst.app.store.users.find((u) => u.id === userId)
}

// ════════════════════════════════════════════════════════════════════════════
// CENÁRIOS
// ════════════════════════════════════════════════════════════════════════════

// ── T12/T9: AUTHZ_ENABLED = false (estado do código, preservado) ───────────
scenario(
  'T12/T9 — AUTHZ_ENABLED=false: gate inerte, zero consultas ao mecanismo, resposta idêntica',
)
{
  const inst = freshInstance(null) // flag do CÓDIGO (false)
  const gate = inst.api
  assert(gate.handlers['POST /backend/v1/journey/activity'], 'handler activity registrado')
  assert(gate.handlers['GET /backend/v1/journey/my-educator'], 'handler my-educator registrado')

  // gates retornam true imediatamente, SEM consultar o mecanismo
  const authPart = authOf(inst, 'u-part')
  const antes = inst.app.mechanismQueries()
  assert(
    gate.gateActivity(authPart, {
      participantId: 'ficha-1',
      ownByUser: true,
      participantProgramId: 'pp-1',
    }) === true,
    'gate activity retorna true com flag false (inerte)',
  )
  assert(
    gate.gateMyEducator(authPart, { participantId: 'ficha-1' }) === true,
    'gate my-educator retorna true com flag false (inerte)',
  )
  assert(inst.app.mechanismQueries() === antes, 'nenhuma consulta ao mecanismo com flag false')

  // respostas idênticas ao comportamento pré-integração
  const r1 = gate.handlers['POST /backend/v1/journey/activity'](
    makeE(authPart, { participant_id: 'ficha-1' }),
  )
  assert(
    r1 && r1.code === 200 && r1.data && r1.data.ok === true,
    'activity → 200 {ok:true} (comportamento preservado)',
  )
  const r2 = gate.handlers['GET /backend/v1/journey/my-educator'](makeE(authPart, {}))
  assert(
    r2 && r2.code === 200 && r2.data && r2.data.educator && r2.data.educator.id === 'u-coed',
    'my-educator → 200 com dados públicos do educador (comportamento preservado)',
  )
  const r3 = gate.handlers['GET /backend/v1/journey/my-educator'](
    makeE(authOf(inst, 'u-outro'), {}),
  )
  assert(
    r3 && r3.code === 200,
    'my-educator → 200 também para participante SEM grant (gate inerte)',
  )

  // negação MESMO com flag false quando a guarda de identidade legada nega
  const r4 = gate.handlers['POST /backend/v1/journey/activity'](
    makeE(authPart, { participant_id: 'ficha-2' }),
  )
  assert(
    r4 && r4.code === 403,
    'activity para ficha alheia → 403 (guarda de identidade legada, flag false)',
  )
}

// ── T1: acesso autorizado (flag true) ───────────────────────────────────────
scenario(
  'T1 — Acesso autorizado: participante com grant [padrão 0233] registra atividade na própria ficha',
)
{
  const inst = freshInstance(true)
  const e = makeE(authOf(inst, 'u-part'), { participant_id: 'ficha-1' })
  const r = inst.handlers['POST /backend/v1/journey/activity'](e)
  assert(
    r && r.code === 200 && r.data && r.data.ok === true,
    'activity → 200 com grant participants/atualizar/proprio pp-1',
  )
  const ficha = inst.app.store.participants.find((f) => f.id === 'ficha-1')
  assert(
    ficha.__sets.length === 1 && ficha.__sets[0] === 'last_active_at',
    'único campo tocado na ficha: last_active_at',
  )
}

// ── T2: negação por padrão ──────────────────────────────────────────────────
scenario('T2 — Negação por padrão: usuário sem nenhum grant é negado')
{
  const inst = freshInstance(true)
  const r = inst.api.check({
    userId: 'u-sem',
    isMaster: false,
    territory: 'construcao',
    resource: 'participants',
    operation: 'atualizar',
    requiredScope: 'proprio',
    targetType: 'participant',
    targetId: 'ficha-1',
    participantProgramId: 'pp-1',
  })
  assert(r.allowed === false, 'usuário sem grants → negado')
  assert(
    /nenhuma autorização vigente/.test(r.reason),
    'motivo: nenhuma autorização vigente (' + r.reason + ')',
  )
  const e = makeE(authOf(inst, 'u-sem'), { participant_id: 'ficha-1' })
  const rr = inst.handlers['POST /backend/v1/journey/activity'](e)
  assert(rr && rr.code === 403, 'rota activity → 403 para usuário sem grants (flag true)')
}

// ── T3: acesso fora da abrangência ──────────────────────────────────────────
scenario('T3 — Acesso fora da abrangência: grant válido não abre ficha/participação alheia')
{
  const inst = freshInstance(true)
  // u-outro TEM grant (para a própria pp-2) mas tenta a ficha de outro → guarda de identidade
  const e = makeE(authOf(inst, 'u-outro'), { participant_id: 'ficha-1' })
  const r = inst.handlers['POST /backend/v1/journey/activity'](e)
  assert(
    r && r.code === 403,
    'activity na ficha alheia → 403 (guarda de identidade), mesmo com grant próprio',
  )
  // checagem 7c isolada: grant ligado a OUTRA participação não vale para o alvo
  const c = inst.api.check({
    userId: 'u-outro',
    isMaster: false,
    territory: 'construcao',
    resource: 'participants',
    operation: 'atualizar',
    requiredScope: 'proprio',
    targetType: 'participant',
    targetId: 'ficha-1',
    participantProgramId: 'pp-1',
  })
  assert(c.allowed === false, 'grant de outra participação (pp-2) não autoriza pp-1 (checagem 7c)')
}

// ── T4: participação não autorizada ─────────────────────────────────────────
scenario('T4 — Participação não autorizada: mesma pessoa, participação errada é negada')
{
  const inst = freshInstance(true)
  // u-part tem grants; simula alvo dirigido a participação onde NÃO há grant dele
  const c = inst.api.check({
    userId: 'u-outro',
    isMaster: false,
    territory: 'construcao',
    resource: 'participants',
    operation: 'visualizar',
    requiredScope: 'vinculados',
    targetType: 'participant',
    targetId: 'ficha-1',
    participantProgramId: 'pp-1',
  })
  assert(c.allowed === false, 'grant inexistente para a participação alvo → negado')
}

// ── T5: vigência inválida ───────────────────────────────────────────────────
scenario(
  'T5 — Vigência inválida: expirado, futuro e composição cumulativa (grant não estende responsabilidade)',
)
{
  const inst = freshInstance(true)
  const mk = (userId, op, scope) => ({
    userId,
    isMaster: false,
    territory: 'construcao',
    resource: 'participants',
    operation: op || 'atualizar',
    requiredScope: scope || 'proprio',
    targetType: 'participant',
    targetId: 'ficha-1',
    participantProgramId: 'pp-1',
  })
  // g-venc (end 2020) + g-fut (start 2030) + g-outra (outra participação):
  // nenhum vale → negação com motivo de vigência/abrangência
  const a = inst.api.check(mk('u-outro'))
  assert(
    a.allowed === false && /nenhum grant vigente/.test(a.reason),
    'grants expirado/futuro/de outra participação → negado (' + a.reason + ')',
  )
  // g-ext (visualizar/vinculados) ligado a responsabilidade expirada, com
  // vigência própria 2030: a composição é CUMULATIVA (grant ⊆ responsabilidade)
  const c = inst.api.check(mk('u-ext', 'visualizar', 'vinculados'))
  assert(
    c.allowed === false,
    'grant ligado a responsabilidade expirada (mesmo com vigência própria 2030) → negado',
  )
  assert(
    /nenhum grant vigente/.test(c.reason),
    'motivo: composição cumulativa rejeitou (' + c.reason + ')',
  )
}

// ── T6: atuação compartilhada (D-14) SEM bypass administrativo ──────────────
scenario('T6 — D-14: coeducador avaliado com isMaster=false (privilégio admin NÃO usado)')
{
  const inst = freshInstance(true)
  const authz = inst.api.setup()
  const r = authz.check({
    userId: 'u-coed',
    isMaster: false,
    territory: 'construcao',
    resource: 'participants',
    operation: 'visualizar',
    requiredScope: 'vinculados',
    targetType: 'participant',
    targetId: 'ficha-1',
    participantProgramId: 'pp-1',
  })
  assert(
    r.allowed === true,
    'coeducador (isMaster=false) com G-A vinculados ligado à responsabilidade compartilhada → AUTORIZADO',
  )
  assert(
    /grant g-coed/.test(r.reason),
    'autorizado pelo grant da atuação compartilhada (' + r.reason + ')',
  )
  // a mesma atuação NÃO alcança outra participação
  const r2 = authz.check({
    userId: 'u-coed',
    isMaster: false,
    territory: 'construcao',
    resource: 'participants',
    operation: 'visualizar',
    requiredScope: 'vinculados',
    targetType: 'participant',
    targetId: 'ficha-2',
    participantProgramId: 'pp-2',
  })
  assert(
    r2.allowed === false,
    'coeducador NÃO alcança participação fora da abrangência compartilhada',
  )
  // e a rota activity do próprio não é atalho da atuação compartilhada
  const e = makeE(authOf(inst, 'u-coed'), { participant_id: 'ficha-1' })
  const rr = inst.handlers['POST /backend/v1/journey/activity'](e)
  assert(
    rr && rr.code === 403,
    'rota activity continua negando quem não é o próprio (D-14 não vira atalho)',
  )
  // o papel do coeducador não é admin — o gate não passa por bypass
  assert(authz.isMasterRole('educador') === false, 'papel educador não é Master (sem bypass)')
}

// ── T7: atividade do próprio limitada a last_active_at ──────────────────────
scenario('T7 — G-C próprio limitado a last_active_at (allowlist + handler real)')
{
  const inst = freshInstance(true)
  assert(inst.api.fieldAllowed('last_active_at') === true, 'allowlist aceita last_active_at')
  assert(inst.api.fieldAllowed('telefone') === false, 'allowlist NEGADAS para telefone')
  assert(inst.api.fieldAllowed('name') === false, 'allowlist NEGADAS para name')
  assert(inst.api.fieldAllowed('role') === false, 'allowlist NEGADAS para role')
  // handler real: único set na ficha é last_active_at (T1 já cobre; reforço aqui)
  const e = makeE(authOf(inst, 'u-part'), { participant_id: 'ficha-1' })
  inst.handlers['POST /backend/v1/journey/activity'](e)
  const ficha = inst.app.store.participants.find((f) => f.id === 'ficha-1')
  assert(
    ficha.__sets.every((k) => k === 'last_active_at'),
    'nenhum campo fora da allowlist foi tocado',
  )
}

// ── T8: tentativa de atualização de campo/registro não permitido → negar ───
scenario(
  'T8 — Atualização não permitida: G-C próprio NÃO abre PATCH genérico (adapters exigem requireResp)',
)
{
  const inst = freshInstance(true)
  const authz = inst.api.setup()
  let threw = null
  try {
    inst.api.requireAuthorization({ auth: authOf(inst, 'u-part') }, authz, {
      territory: 'construcao',
      resource: 'participants',
      operation: 'atualizar',
      requiredScope: 'proprio',
      requireResp: true,
      targetType: 'participant',
      targetId: 'ficha-1',
      participantProgramId: 'pp-1',
    })
  } catch (err) {
    threw = err
  }
  assert(
    threw !== null && threw.name === 'ForbiddenError',
    'escrita genérica pelo próprio participante → ForbiddenError (grant G-C não vale fora da rota)',
  )
  // e sem responsabilidade, o caminho genérico nega mesmo para educador
  let threw2 = null
  try {
    inst.api.requireAuthorization({ auth: authOf(inst, 'u-coed') }, authz, {
      territory: 'construcao',
      resource: 'participants',
      operation: 'atualizar',
      requiredScope: 'vinculados',
      requireResp: true,
      targetType: 'participant',
      targetId: 'ficha-1',
      participantProgramId: 'pp-1',
    })
  } catch (err) {
    threw2 = err
  }
  assert(
    threw2 !== null && threw2.name === 'ForbiddenError',
    'escrita genérica pelo coeducador (sem responsabilidade que a fundamente) → ForbiddenError',
  )
}

// ── T10/T11: my-educator com flag true ──────────────────────────────────────
scenario(
  'T10/T11 — my-educator com flag true: com grant → 200; sem grant → 403 (negação por padrão)',
)
{
  const inst = freshInstance(true)
  const r1 = inst.handlers['GET /backend/v1/journey/my-educator'](makeE(authOf(inst, 'u-part'), {}))
  assert(
    r1 && r1.code === 200 && r1.data.educator.id === 'u-coed',
    'com grant users/visualizar/proprio → 200 com apenas nome/email/celular/avatar',
  )
  assert(
    !('role' in r1.data.educator) && !('verified' in r1.data.educator),
    'resposta não expõe campos de governança',
  )
  const r2 = inst.handlers['GET /backend/v1/journey/my-educator'](
    makeE(authOf(inst, 'u-outro'), {}),
  )
  assert(r2 && r2.code === 403, 'sem grant users/visualizar → 403 (negação por padrão)')
  // Master passa por bypass estrutural
  const r3 = inst.api.gateMyEducator(authOf(inst, 'u-master'), { participantId: 'ficha-1' })
  assert(r3 === true, 'Master (role admin) passa por bypass do mecanismo')
}

// ── T13: anomalias de entrada → negar ───────────────────────────────────────
scenario('T13 — Anomalias de entrada: sem auth, sem participant_id, ficha inexistente')
{
  const inst = freshInstance(true)
  const noAuth = makeE(null, { participant_id: 'ficha-1' })
  const r1 = inst.handlers['POST /backend/v1/journey/activity'](noAuth)
  assert(r1 && r1.code === 401, 'activity sem auth → 401')
  const noBody = makeE(authOf(inst, 'u-part'), {})
  const r2 = inst.handlers['POST /backend/v1/journey/activity'](noBody)
  assert(r2 && r2.code === 400, 'activity sem participant_id → 400')
  const ghost = makeE(authOf(inst, 'u-part'), { participant_id: 'ficha-fantasma' })
  const r3 = inst.handlers['POST /backend/v1/journey/activity'](ghost)
  assert(
    r3 && r3.code === 500,
    'activity com ficha inexistente → 500 (negação por falha, sem caminho alternativo)',
  )
  const noAuth2 = makeE(null, {})
  const r4 = inst.handlers['GET /backend/v1/journey/my-educator'](noAuth2)
  assert(r4 && r4.code === 401, 'my-educator sem auth → 401')
}

// ════════════════════════════════════════════════════════════════════════════
console.log(
  '\n' +
    (failed === 0
      ? 'TODOS OS CENÁRIOS DE PROTEÇÃO PASSARAM (' + passed + ' asserções)'
      : 'TESTES FALHARAM: ' + failed + ' de ' + (passed + failed) + ' asserções'),
)
