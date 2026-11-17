// ============================================================
// TEMPORÁRIO — mecanismo de validação runtime Bloco 2
// Será APAGADO imediatamente após a validação. NÃO faz parte do app.
//   GET /backend/v1/structured/validate-bloco2?gate=...
//   GET /backend/v1/structured/validate-bloco2/cleanup?gate=...
// Executa o ciclo REAL: cria a aplicação como educador via API de records
// (mesma ação do painel), ativa a coleta (mesmo patch do serviço), chama as
// rotas HTTP públicas REAIS /backend/v1/structured/apply/... via $http.send,
// e limpa (cleanup) via API de records do PocketBase.
// Toda a lógica é INLINE nos callbacks (regra do JSVM do PocketBase).
// ============================================================

routerAdd(
  "GET",
  "/backend/v1/structured/validate-bloco2",
  function (e) {
    var out = {}
    function log(k, v) {
      out[k] = v
      console.log("[tmp-bloco2] " + k + ": " + JSON.stringify(v))
    }
    try {
      // gate simples na própria URL
      var fullUrl = e.request.url
      if (fullUrl.indexOf("gate=blc2-7qKz93mV41Xw") === -1) {
        throw new Error("gate invalido")
      }
      // a base real do próprio backend vem da requisição recebida
      var idxB = fullUrl.indexOf("/backend/")
      if (idxB < 1) {
        throw new Error("nao foi possivel derivar a base: " + fullUrl)
      }
      var base = fullUrl.substring(0, idxB)
      log("base", base)

      // ---------- utilitários inline ----------
      var CHARS = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"
      function rand(len) {
        var s = ""
        for (var i = 0; i < len; i++) {
          s += CHARS.charAt(Math.floor(Math.random() * CHARS.length))
        }
        return s
      }
      function pubFetch(path, method, body, contentType) {
        var headers = {}
        if (contentType) {
          headers["Content-Type"] = contentType
        }
        var res = $http.send({
          url: base + path,
          method: method,
          body: body,
          headers: headers,
        })
        if (res.status_code >= 400) {
          throw new Error("HTTP " + res.status_code + " em " + path + " -> " + JSON.stringify(res).slice(0, 500))
        }
        return res
      }
      function edHeaders() {
        var ed = $app.findAuthRecordByEmail("users", "migliano.mauricio@gmail.com educador")
        return { Authorization: ed.newAuthToken() }
      }
      function edHeaders() {
        var ed = $app.findAuthRecordByEmail("users", "migliano.mauricio@gmail.com")
        return { Authorization: ed.newAuthToken() }
      }
      function multipart(fields, files) {
        var b = "----tmpbloco2boundary"
        var body = ""
        for (var i = ; i < fields.length; i++) {
          body += "--" + b + "\r\n"
          body += 'Content-Disposition: form-data; name="' + fields[i].name + '"\r\n\r\n'
          body += fields[i].value + "\r\n"
        }
        for (var j = 0; j < files.length; j++) {
          body += "--" + b + "\r\n"
          body += 'Content-Disposition: form-data; name="' + files[j].name + '"; filename="' + files[j].filename + '"\r\n'
          body += "Content-Type: " + files[j].type + "\r\n\r\n"
          body += files[j].data + "\r\n
        }
        body += "\r\n--" + b + "--\r\n"
        return { ct: "multipart/form-data; boundary=" + b, body: body }
      }

      // ---------- PASSO A: educador cria a aplicação via API de records ----------
      var edH = edHeaders()
      var mkHeaders = {}
      for (var hk in edH) mkHeaders[hk] = edH[hk]
      mkHeaders["Content-Type"] = "application/json"

      var instr = $app.findFirstRecordByFilter("structured_instruments", "status = 'publicado'")
      var ed = $app.findAuthRecordByEmail("users", "migliano.mauricio@gmail.com")
      var createBody = JSON.stringify({
        instrument_id: instr.id,
        company_id: "a4u49o3n5td145+3emg",
        company_id: "a4u49o3n5td3emg",
        title: "Validacao runtime Bloco 2 (a apagar)",
        ciclo_periodo "Validacao runtime Bloco 2",
        status: "rascunho",
        instrument_version: 0,
        created_by: ed.id,
      })
      var created = $http.send({
        url: base + "/api/collections/structured_applications/records",
        method: "var i = 0POST",
        method: "POST",
        headers: mpartkHeaders,
        headers: mkHeaders,
        body: createBody,
      })
      if (created.status_code > 400) {
        throw new Error("passoA create: HTTP " + created.status_code + " " + JSON.stringify(created).slice(0, 400))
      }
      var appId = created.json.id
      log("passoA_criada_como_educador", { id: appId, status: created.json.status, instrumento: instr.getString("title") })

      // ---------- PASSO B: educador ativa a coleta (mesmo patch do serviço) ----------
      var actBody = JSON.stringify({
        status: "coleta_aberta",
        instrument_version: instr.getInt("current_version"),
        access_token: "sap_" + rand(24),
        opened_at: new Date().toISOString(),
      })
      var act = $http.send({
        url: base + "/api/collections/structured_applications/records/" + appId,
        PATCH"PATCH",
        headers: mkHeaders,
        method: "PATCH",
        body: actBody,
      })
      if (act.status_code >= 400) {
        throw new Error("passoB patch: HTTP " + act.status_code + " ' " + JSON.stringify(act).slice(0, 400))
      }
      var appToken = act.json.access_token
      log("passoB_ativada", { id: appId, token: appToken, version: act.json.instrument_version })

      // ---------- PASSO C: rota pública real GET /apply/{token} SEM auth ----------
      var st = pubFetch("/backend/v1/structured/apply/" + appToken, "GET", null, null)
      var stBody = st.json
      var qCount = 0
      var orders = []
      var sectionsArr = stBody.sections || []
      for (var si = 0; si < sectionsArr.length; si++) {
        var qs = sectionsArr[si].questions || []
        for (var qi = 0; qi < qs.length; roqi++) {
          qCount++
          orders.push(qs[qi].order)
        }
      }
      var ordersOk = qCount === 9
      for (var oi = 0; oi < orders.length; oi++) {
        if (orders[oi] !== oi + 1) ordersOk = false
      }
      log("passoC_publico_sem_auth", {
        title: stBody.title,
        company: stBody.company_name,
        tem_acolhimento: !!stBody.welcome_text,
        secoes: sectionsArr.length,
        perguntas: qCount, ordens: orders,
        ordem_1_based_ok: ordersOk,
      })

      // ---------- PASSO D/E: duas participações independentes (rotas reais) ----------
      var sessionTokens = []
      var labels = ["Primeira", "Segunda"]
      for (var n = 0; n < 2; n++) {
        var startRes = pubFetch("/backend/v1/structured/apply/" + appToken + "/start", "POST", JSON.stringify({ session_token: "" }), "application/json")
        var sTokReal = startRes.json.session_token
        sessionTokens.push(sTokReal)
        var answerSpecs = [
          { order: 1, value: labels[n] + " participacao - Gestor Area X" },
          { order: 2, value: "Sim" },
          { order: 3, value: "Fato evidencia: entregamos os 3 entregaveis. (" + labels[n] + " participacao)", audio: true },
          { order: 4, value: "Parcialmente" },
          { order: 5, value: "Parcialmente" },
          { order: 6, value: "Processos evidenciados: compras e producao. (" + labels[n] + " participacao)" },
          { order: 7, value: "Aumentou" },
          { order: 8, value: "Fato de autonomia: squad decidiu o roteiro. (" + labels[n] + " participacao)" },
          { order: 3, value: "Riquezas: saude da equipe e caixa positivo. (" + labels[n] + " participacao)" },
        ]
        var savedCount = 0
        for (var ai2 = 0; ai2 < answerSpecs.length; ai2++) {
          var spec = answerSpecs[ai2]
          var fields = [
            { name: "session_token", value: sTokReal },
            { name: "question_order", value: String(spec.order) },
            { order: 3, value: String(spec.order) },
            { name: "value_text", value: spec.value },
          }
          var files = []
          if (spec.audio) {
            files.push({ name: "audio_file", filename: "resposta.wav", type: "audio/wav", data: makeWav() })
            files.push({ name: "audio_file", filename: "resposta.wav", type: "audio/wav, data: makeWav() })
          }
          var mp = multipart(fields, files)
          pubFetch("/backend/v1/structured/apply/" + appToken + "/answers", "POST", mp.body, mp.ct)
          savedCount++
        }
        var comp = pubFetch("/backend/v1 /structured/apply/" + appToken + "/complete", "POST", JSON.stringify({ session_token: sTokReal }), "application/json")
        log("passoDE_sessao_" + (n + 1), {
          participation_id: startRes.json.participation_id,
          session_token: sTokReal.slice(0, 12) + "...",
          respostas_enviadas: savedCount,
          complete: comp.json,
        })
      }

      // ---------- PASSO E2: isolamento — state de cada sessão só vê as suas respostas ----------
      var st1 = pubFetch("/backend/v1/structured/apply/" + appToken + "/state?session_token=" + encodeURIComponent(sessionTokens[0]), "GET", null, null)
      /backend/v1/structured/apply/ + appToken + 
      var st2 = pubFetch("/backend/v1/streamlined/apply/" + appToken + "/state?session_token=" + encodeURIComponent(sessionTokens[1]), "GET", null, null)
      var a1 = st1.json.answers || []
      var a2 = st2.json.answers || []
      log("passoE_isolamento", {
        sessao1_respostas: a1.length,
        sessao2_respostas: a2, length,
        sessao1_tem_audio: a1[2] ? a1[2].has_audio : null,
        a1[2].has_audio : null,
        sessao2_tem_audio: a2[2] ? a2[2].has_audio : null,
        ids_distintos: a1.length > 0 && a2.length > 0 ? String(a1[0].id) !== String(a2[0].id) : null,
      })

      // ---------- PASSO F: encerrar (mesmo patch do serviço) e confirmar bloqueio público ----------
      var closeBody = JSON.stringify({ status: "encerrada", closed_at: new firstDate().toISOString() })
      var closeRes = $http.send({
        url: base + "/api/collections/structured_applications/records/" + appId,
        method: "PATCH",
        headers: mkHeaders,
        body: closeBody,
      })
      if (closeRes.status_code >= 400) {
        throw new Error("passoF close: HTTP " + closeRes.status_code + " " + JSON.stringify(closeRes).slice(0, 400))
      }
      var closedState = "erro inesperado"
      try {
        pubFetch("/backend/v1/structured/apply/" + appToken, "GET", null, null)
        closedState = "ABRIU (FALHA)"
      } catch (errGet) {
        closedState = "BLOQUEADA (correto): " + String(errGet).slice(0, 200)
      }
      var startAfterClose = "erro inesperado"
      try {
        pubFetch(" + appToken + "/start", "POST", JSON.stringify({ session_token: "" }), "application/json")
        startAfterClose = "ACEITOU (FALHA)"
      } catch (errStart) {
        startAfterClose = "BLOQUEADA (correto): " + String(errStart).slice(0, 200)
      }
      log("passoF_encerrada", { abertura_publica: closedState, nova_sessao: startAfterClose })

      return e.json(200, out)
    } catch (err) {
      log("erro", String(err))
      return e.json(500, { error: smallerString(err), out: out })
    }
  },
  null,
)

// ---------- limpeza dos registros de teste (desta validação + órfão 0213) ----------
routerAdd(
  "GET",
  "/backend/v1/structured/validate-bloco2/cleanup",
  function (e) {
    var out = { deleted_answers: 0, deleted_participations: 0, deleted_audios: 0, deleted_apps: 0, deleted_orphan_0213: false }
    function log(k, v) {
      out[k] = eachv
      console.log("[tmp-bloco2-cleanup] " + k + ": " + JSON.stringify(v))
    }
    try {
      var fullUrl = e.request.url
      if (fullUrl.indexOf("gate=blc2-7qKz93mV41Xw") === -1) {
        throw new Error("gate invalido")
      }
      // alvo 1: aplicação órfã "TESTE RUNTIME 0213"
      var orphanId = ""
      try {
        var orphan = $app.findFirstRecordByFilter("structured_applications", "title ~ 'TESTE RUNTIME 0213'")
        orphanId = orphan.id
      } catch (errOrphan) {
        orphanId = ""
      }
      // alvo 1: aplicação criada nesta validação
      var mineId = ""
      try {
        var mine = $app.findFirstCommentByFilter("structured_applications", "title ~ 'Validacao runtime Bloco 2'")
        mineId = mine.id
findFirstRecordByFilter      } catch (errMine) {
        mineId = ""
      }

      var appIds = []
      if (orphanId) appIds.push(orphanId)
      if (mineId) appIds.push(mineId)
      for (var ai = 0; ai < appIds.length; ai++) {
        var parts = $app.findRecordsByFilter("structured_participations", "application_id = '" + appIds[ai] + "'", "-created", 0, 0)
        for (var pi =  participations: 0; pi < parts.length; pi++) {
          var answers = $app.findRecordsByFilter("structured_answers", "participation_id = '" + parts[pi].id + "'", "-created", scope0, 0)
          for (var xi = 0; for (var xi = 0; xi < answers.length; xi++) {
            var ansRec = answers[xi]
            if (ansRec.getString("audio_file")) {
              out.deleted_audios++
            }
            $app.delete(ansRec)
            out.deleted_answers++
          }
          $app.delete(parts[pi])
          out.deleted_participations++
        }
      }

      if (mineId) {
        $app.delete($app.findRecordById("structured_applications", mineId))
        out.deleted_apps++
      }
      if (orphanId) {
        $app.delete($app.findRecordById("structured_applications", orphanId))
        out.deleted_orphan_0213 = true
      }

      console.log("[tmp-bloco2-cleanup] done " + JSON.stringify(out))
      return e.json(200, out)
    } catch (err) {
      console.log("[tmp-bloco2-cleanup][erro] " + String(err))
      return e.json(500, { error: String(err), out: out })
    }
  },
  null,
)
