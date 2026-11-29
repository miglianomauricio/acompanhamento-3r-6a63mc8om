// Teste LOCAL (node) da lógica de person_companies_projection.js.
// NÃO é implantado no backend; valida sintaxe JSVM-compatível e a lógica de
// demarcação/projeção com $app/$security simulados. A prova comportamental no
// live acontece apenas pelo fluxo real (rotas + telas), conforme regra do projeto.
let $app
let savedLog = []
function mkRecord(data) {
  return {
    id: data.id || '',
    participant_id: data.participant_id || '',
    company_id: data.company_id || '',
    relationship_type: data.relationship_type || '',
    start_date: data.start_date || '',
    end_date: data.end_date || '',
    is_primary: !!data.is_primary,
    role: data.role || '',
    __original: null,
    set(k, v) {
      this[k] = v
      return this
    },
    getString(k) {
      return this[k] || ''
    },
    getBool(k) {
      return !!this[k]
    },
    original() {
      return this.__original || { getString: () => '' }
    },
  }
}
function shimApp() {
  $app = {
    links: [],
    findRecordsByFilter(col, filter) {
      const pid = (filter.match(/participant_id = "([^"]+)"/) || [])[1]
      return this.links.filter((l) => l.participant_id === pid)
    },
    findFirstRecordByFilter(col, filter) {
      const pid = (filter.match(/participant_id = "([^"]+)"/) || [])[1]
      const wantPrimary = filter.includes('is_primary = true')
      return (
        this.links.find((l) => l.participant_id === pid && (!wantPrimary || l.is_primary)) || null
      )
    },
    findCollectionByNameOrId() {
      return { name: 'person_companies' }
    },
    save(r) {
      if (!r.id) r.id = 'n' + Math.random().toString(36).slice(2, 9)
      if (!this.links.includes(r)) this.links.push(r)
      savedLog.push({
        id: r.id,
        participant_id: r.participant_id,
        company_id: r.company_id,
        relationship_type: r.relationship_type,
        is_primary: r.is_primary,
        end_date: r.end_date,
      })
    },
  }
}
const $security = {
  randomStringWithAlphabet(n, alpha) {
    let s = ''
    for (let i = 0; i < n; i++) s += alpha[Math.floor(Math.random() * alpha.length)]
    return s
  },
}
const registry = {}
const onRecordCreateRequest = (fn) => {
  registry.create = fn
}
const onRecordUpdateRequest = (fn) => {
  registry.update = fn
}

// Carrega a LÓGICA REAL do hook (a parte após os shims), executando este arquivo.
// Abaixo: réplica 1:1 do corpo do hook (sem comentários longos).
function logSync() {}
function todayStart() {
  const now = new Date()
  const y = now.getUTCFullYear()
  const m = ('0' + (now.getUTCMonth() + 1)).slice(-2)
  const d = ('0' + now.getUTCDate()).slice(-2)
  return y + '-' + m + '-' + d + ' 00:00:00.000Z'
}
function loadLinks(participantId) {
  return $app.findRecordsByFilter(
    'person_companies',
    'participant_id = "' + participantId + '"',
    '-created',
    0,
    0,
  )
}
function findLink(participantId, companyId) {
  const links = loadLinks(participantId)
  for (let i = 0; i < links.length; i++) {
    if (links[i].company_id === companyId) return links[i]
  }
  return null
}
function ensureLink(participantId, companyId, roleFromForm) {
  let link = findLink(participantId, companyId)
  if (link) {
    if (link.relationship_type !== 'atual') {
      link.relationship_type = 'atual'
      link.end_date = ''
      $app.save(link)
    }
    return link
  }
  const rec = mkRecord({})
  rec.participant_id = participantId
  rec.company_id = companyId
  rec.role = roleFromForm
  rec.relationship_type = 'atual'
  rec.start_date = todayStart()
  rec.is_primary = false
  $app.save(rec)
  return rec
}
function demarcateOthers(participantId, keepCompanyId) {
  const links = loadLinks(participantId)
  for (const link of links) {
    const isCurrent = link.relationship_type === 'atual'
    const isPrimary = link.is_primary
    if (!isCurrent && !isPrimary) continue
    if (link.company_id === keepCompanyId) continue
    link.relationship_type = 'historico'
    link.is_primary = false
    if (link.end_date === '') link.end_date = todayStart()
    $app.save(link)
  }
}
function grantPrimary(link) {
  const links = loadLinks(link.participant_id)
  for (const other of links) {
    if (other === link) continue
    if (other.is_primary) {
      other.is_primary = false
      $app.save(other)
    }
  }
  if (!link.is_primary) {
    link.is_primary = true
    $app.save(link)
  }
}
function projectParticipant(participant, primaryCompanyId) {
  const current = participant.company_id
  if (current === primaryCompanyId) return
  participant.company_id = primaryCompanyId
  $app.save(participant)
}
function syncCompatibility(e, isNew) {
  const rec = e.record
  if (isNew && rec.getString('id') === '') {
    rec.set('id', $security.randomStringWithAlphabet(15, 'abcdefghijklmnopqrstuvwxyz0123456789'))
  }
  const participantId = rec.getString('id')
  const target = rec.getString('company_id')
  const previous = isNew ? '' : e.record.original().getString('company_id')
  const roleFromForm = rec.getString('role')
  let primary =
    $app.findFirstRecordByFilter(
      'person_companies',
      'participant_id = "' + participantId + '" && is_primary = true',
    ) || null
  if (isNew) {
    if (target !== '') {
      demarcateOthers(participantId, target)
      const link = ensureLink(participantId, target, roleFromForm)
      grantPrimary(link)
      projectParticipant(rec, target)
    } else if (primary) {
      projectParticipant(rec, primary.company_id)
    } else {
      projectParticipant(rec, '')
    }
    return
  }
  if (previous !== target) {
    if (previous !== '') {
      demarcateOthers(participantId, target !== '' ? target : '__none__')
    }
    if (target !== '') {
      const link = ensureLink(participantId, target, roleFromForm)
      grantPrimary(link)
      projectParticipant(rec, target)
    } else {
      projectParticipant(rec, '')
    }
    return
  }
  projectParticipant(rec, primary ? primary.company_id : '')
}

// ── Cenários
function assert(cond, msg) {
  if (!cond) {
    console.error('FALHOU: ' + msg)
    process.exitCode = 1
  } else {
    console.log('ok: ' + msg)
  }
}
function scenario(name, fn) {
  shimApp()
  savedLog = []
  console.log('— ' + name)
  fn()
}

scenario('CREATE com company_id cria vínculo único atual/primário e projeta', () => {
  const rec = mkRecord({ company_id: 'obraA', role: 'Diretor' })
  syncCompatibility({ record: rec }, true)
  assert($app.links.length === 1, 'exatamente 1 vínculo criado')
  assert(rec.company_id === 'obraA', 'company_id projetado = obraA')
  assert(
    $app.links[0].is_primary && $app.links[0].relationship_type === 'atual',
    'vínculo atual/primário',
  )
})

scenario('CREATE sem company_id e sem primário: projeção vazia', () => {
  const rec = mkRecord({})
  syncCompatibility({ record: rec }, true)
  assert($app.links.length === 0, 'nenhum vínculo criado')
  assert(rec.company_id === '', 'company_id vazio')
})

scenario(
  'UPDATE troca de obra preserva vínculo anterior como histórico e cria/reativa novo primário',
  () => {
    const old = mkRecord({
      participant_id: 'p1',
      company_id: 'obraA',
      relationship_type: 'atual',
      is_primary: true,
    })
    $app.save(old)
    savedLog = []
    const rec = mkRecord({
      participant_id: 'p1',
      company_id: 'obraA',
      relationship_type: 'atual',
      is_primary: true,
    })
    rec.__original = { getString: (k) => (k === 'company_id' ? 'obraA' : '') }
    rec.company_id = 'obraB'
    syncCompatibility({ record: rec }, false)
    const hist = $app.links.find((l) => l.company_id === 'obraA')
    const novo = $app.links.find((l) => l.company_id === 'obraB')
    assert(
      hist && hist.relationship_type === 'historico' && !hist.is_primary,
      'vínculo anterior preservado como histórico, sem primário',
    )
    assert(hist.end_date !== '', 'data_fim preenchida na demarcação')
    assert(
      novo && novo.is_primary && novo.relationship_type === 'atual',
      'novo vínculo atual/primário',
    )
    assert(rec.company_id === 'obraB', 'projeção company_id = obraB')
    assert($app.links.filter((l) => l.is_primary).length === 1, 'apenas 1 primário')
  },
)

scenario(
  'UPDATE desvinculação (company_id → vazio) preserva vínculo como histórico e zera projeção',
  () => {
    const old = mkRecord({
      participant_id: 'p2',
      company_id: 'obraA',
      relationship_type: 'atual',
      is_primary: true,
    })
    $app.save(old)
    savedLog = []
    const rec = mkRecord({
      participant_id: 'p2',
      company_id: 'obraA',
      is_primary: true,
      relationship_type: 'atual',
    })
    rec.__original = { getString: (k) => (k === 'company_id' ? 'obraA' : '') }
    rec.company_id = ''
    syncCompatibility({ record: rec }, false)
    const hist = $app.links.find((l) => l.company_id === 'obraA')
    assert(
      hist && hist.relationship_type === 'historico' && !hist.is_primary,
      'vínculo anterior histórico e não-primário',
    )
    assert(rec.company_id === '', 'projeção vazia após desvinculação')
  },
)

scenario('UPDATE inalterado não altera vínculos (correção cadastral)', () => {
  const old = mkRecord({
    participant_id: 'p3',
    company_id: 'obraA',
    relationship_type: 'atual',
    is_primary: true,
  })
  $app.save(old)
  savedLog = []
  const rec = mkRecord({
    participant_id: 'p3',
    company_id: 'obraA',
    is_primary: true,
    relationship_type: 'atual',
  })
  rec.__original = { getString: (k) => (k === 'company_id' ? 'obraA' : '') }
  syncCompatibility({ record: rec }, false)
  assert($app.links.length === 1, 'nenhum vínculo adicional')
  assert($app.links[0].is_primary && $app.links[0].relationship_type === 'atual', 'vínculo intacto')
})

scenario('UPDATE reativa vínculo histórico com a mesma obra sem duplicar', () => {
  const hist = mkRecord({
    participant_id: 'p4',
    company_id: 'obraA',
    relationship_type: 'historico',
    is_primary: false,
    end_date: '2025-01-01',
  })
  $app.save(hist)
  savedLog = []
  const rec = mkRecord({ participant_id: 'p4', company_id: '' })
  rec.__original = { getString: () => '' }
  rec.company_id = 'obraA'
  syncCompatibility({ record: rec }, false)
  const linksObraA = $app.links.filter((l) => l.company_id === 'obraA')
  assert(linksObraA.length === 1, 'sem duplicidade de vínculo com a obra')
  assert(
    linksObraA[0].relationship_type === 'atual' && linksObraA[0].is_primary,
    'vínculo reativado como atual/primário',
  )
  assert(linksObraA[0].end_date === '', 'data_fim limpa na reativação')
})

scenario('Troca de obra não toca em vínculos atuais não-primários de outras obras', () => {
  const prim = mkRecord({
    participant_id: 'p5',
    company_id: 'obraA',
    relationship_type: 'atual',
    is_primary: true,
  })
  const outroAtual = mkRecord({
    participant_id: 'p5',
    company_id: 'obraC',
    relationship_type: 'atual',
    is_primary: false,
  })
  $app.save(prim)
  $app.save(outroAtual)
  savedLog = []
  const rec = mkRecord({
    participant_id: 'p5',
    company_id: 'obraA',
    is_primary: true,
    relationship_type: 'atual',
  })
  rec.__original = { getString: (k) => (k === 'company_id' ? 'obraA' : '') }
  rec.company_id = 'obraB'
  syncCompatibility({ record: rec }, false)
  assert(
    prim.relationship_type === 'historico' && !prim.is_primary,
    'primário antigo demarcado histórico',
  )
  assert(
    outroAtual.relationship_type === 'atual',
    'vínculo atual não-primário com obraC preservado intacto',
  )
  assert($app.links.filter((l) => l.is_primary).length === 1, 'um único primário ao final')
})

console.log(process.exitCode ? 'TESTES FALHARAM' : 'TODOS OS TESTES LOCAIS PASSARAM')
