/// <reference path="../pb_data/types.d.ts" />

// TEMPORÁRIO — Bloco 1B.2: teste real de GET anônimo nas coleções novas
// (metanoia_profiles, profile_assignments) e contagem ao vivo de
// participants/companies (evidência de preservação). Usa o token de superuser
// SOMENTE para contagens internas via $app (não exposto); o GET anônimo real é
// via $http.send SEM header Authorization contra a própria instância
// (PB_INSTANCE_URL). Roda também por cron (a cada minuto) porque nesta rodada
// o host interno não é resolvível pelo fetch_url externo. REMOVE após a
// validação — não deixa rota permanente, não grava registros.
//
// JSVM: TODO o código deve ficar inline dentro de cada callback — funções de
// top-level não são acessíveis dentro de callbacks (pool de VMs separado).

routerAdd(
  'GET',
  '/backend/v1/b1b2-anon-check',
  (e) => {
    const base = $os.getenv('PB_INSTANCE_URL') || 'http://127.0.0.1:8090'

    const anon = {}
    for (const name of ['metanoia_profiles', 'profile_assignments', 'participants', 'companies']) {
      try {
        // GET anônimo REAL: nenhum header Authorization é enviado
        const res = $http.send({
          url: base + '/api/collections/' + name + '/records',
          method: 'GET',
          headers: { 'Content-Type': 'application/json' },
        })
        let parsed = {}
        try {
          parsed = JSON.parse(res.raw)
        } catch (_) {
          parsed = { parseFail: true }
        }
        anon[name] = {
          status: res.statusCode,
          totalItems: parsed.totalItems !== undefined ? parsed.totalItems : null,
        }
      } catch (err) {
        anon[name] = { error: String(err).slice(0, 200) }
      }
    }

    let counts = null
    try {
      counts = {
        participants: $app.countRecords('participants'),
        companies: $app.countRecords('companies'),
        metanoia_profiles: $app.countRecords('metanoia_profiles'),
        profile_assignments: $app.countRecords('profile_assignments'),
      }
    } catch (err) {
      counts = { error: String(err).slice(0, 200) }
    }

    let profileNames = []
    try {
      const recs = $app.findRecordsByFilter('metanoia_profiles', '', 'name', 100, 0)
      for (const r of recs) profileNames.push(r.getString('name'))
    } catch (err) {
      profileNames = ['ERRO: ' + String(err).slice(0, 150)]
    }

    console.log('[1B2-CHECK] anon=' + JSON.stringify(anon))
    console.log('[1B2-CHECK] counts=' + JSON.stringify(counts))
    console.log('[1B2-CHECK] profiles=' + JSON.stringify(profileNames))

    return e.json(200, { anon, counts, profileNames })
  },
  null,
)

cronAdd('1b2_anon_check', '* * * * *', () => {
  const base = $os.getenv('PB_INSTANCE_URL') || 'http://127.0.0.1:8090'
  const anon = {}
  for (const name of ['metanoia_profiles', 'profile_assignments']) {
    try {
      // GET anônimo REAL: nenhum header Authorization é enviado
      const res = $http.send({
        url: base + '/api/collections/' + name + '/records',
        method: 'GET',
        headers: { 'Content-Type': 'application/json' },
      })
      let parsed = {}
      try {
        parsed = JSON.parse(res.raw)
      } catch (_) {
        parsed = { parseFail: true }
      }
      anon[name] = {
        status: res.statusCode,
        totalItems: parsed.totalItems !== undefined ? parsed.totalItems : null,
      }
    } catch (err) {
      anon[name] = { error: String(err).slice(0, 200) }
    }
  }
  let counts = null
  try {
    counts = {
      participants: $app.countRecords('participants'),
      companies: $app.countRecords('companies'),
      metanoia_profiles: $app.countRecords('metanoia_profiles'),
      profile_assignments: $app.countRecords('profile_assignments'),
    }
  } catch (err) {
    counts = { error: String(err).slice(0, 200) }
  }
  console.log('[1B2-CHECK-cron] anon=' + JSON.stringify(anon))
  console.log('[1B2-CHECK-cron] counts=' + JSON.stringify(counts))
})
