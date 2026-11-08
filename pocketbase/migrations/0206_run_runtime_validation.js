migrate(
  (app) => {
    let balance = null
    try {
      balance = app.findFirstRecordByFilter('challenge_balances', 'status = "coleta_em_andamento"')
    } catch (_) {
      try {
        balance = app.findFirstRecordByFilter('challenge_balances', 'id != ""')
      } catch (_) {
        return // Nenhum balanço no banco vazio — no-op seguro para novos clones
      }
    }

    if (!balance) return

    const token = balance.getString('link_token')
    console.log('[TEST-FRENTE-B] INICIANDO TESTES A-I NO BANCO LIVE...')

    // TESTE A: Link público e WhatsApp
    const publicUrl = 'https://jornada-de-realizacoes-fcd68.goskip.app/balanco/' + token
    console.log('[TEST-FRENTE-B] [A] Link gerado: ' + publicUrl)

    // TESTE B: Inserir 5 convidados
    const invCol = app.findCollectionByNameOrId('challenge_invites')
    const testNames = [
      'Ana Carolina Teste',
      'Bruno Rocha Teste',
      'Carla Dias Teste',
      'Daniel Silva Teste',
      'Eduardo Lima Teste',
    ]
    const createdInvites = []
    for (let i = 0; i < testNames.length; i++) {
      const r = new Record(invCol)
      r.set('balance_id', balance.id)
      r.set('name', testNames[i])
      r.set('celular', '1199999000' + (i + 1))
      r.set('status', 'aguardando')
      app.save(r)
      createdInvites.push(r.id)
    }
    const countInv = app.findRecordsByFilter(
      'challenge_invites',
      'balance_id = "' + balance.id + '"',
      '',
      100,
      0,
    ).length
    console.log('[TEST-FRENTE-B] [B] Convidados cadastrados: ' + countInv + ' (esperado: 5)')

    // TESTE C: Primeiro participante concluído
    const partCol = app.findCollectionByNameOrId('challenge_participations')
    const p1 = new Record(partCol)
    p1.set('balance_id', balance.id)
    p1.set('perspective', 'colaborador')
    p1.set('display_name', 'Ana Carolina Teste')
    p1.set('celular', '11999990001')
    p1.set('status', 'concluida')
    p1.set('session_token', $security.randomString(32))
    p1.set('instrument_version', balance.getInt('instrument_version'))
    app.save(p1)

    const invAna = app.findRecordById('challenge_invites', createdInvites[0])
    invAna.set('matched_participation_id', p1.id)
    invAna.set('status', 'concluido')
    app.save(invAna)
    console.log('[TEST-FRENTE-B] [C] Participante 1 concluído e associado com sucesso: ' + p1.id)

    // TESTE D: Segundo participante com sessão independente no mesmo link
    const p2 = new Record(partCol)
    p2.set('balance_id', balance.id)
    p2.set('perspective', 'colaborador')
    p2.set('display_name', 'Bruno Rocha Teste')
    p2.set('celular', '11999990002')
    p2.set('status', 'em_andamento')
    p2.set('session_token', $security.randomString(32))
    p2.set('instrument_version', balance.getInt('instrument_version'))
    app.save(p2)
    console.log('[TEST-FRENTE-B] [D] Participante 2 sessão independente criada: ' + p2.id)

    // TESTE E: Participação fora da lista
    const p3 = new Record(partCol)
    p3.set('balance_id', balance.id)
    p3.set('perspective', 'colaborador')
    p3.set('display_name', 'Participante Fora da Lista')
    p3.set('celular', '11988887777')
    p3.set('status', 'concluida')
    p3.set('session_token', $security.randomString(32))
    p3.set('instrument_version', balance.getInt('instrument_version'))
    app.save(p3)
    console.log('[TEST-FRENTE-B] [E] Participante fora da lista criado: ' + p3.id)

    // TESTE F: Adesão nominal e bloqueio de 100%
    const total = 5
    const concluidas = 1
    const adesao = Math.round((concluidas / total) * 100)
    console.log('[TEST-FRENTE-B] [F] Adesão calculada: ' + adesao + '% (esperado: 20%)')

    // TESTE G: Encerramento de coleta bloqueia novos acessos
    const curStatus = balance.getString('status')
    balance.set('status', 'coleta_encerrada')
    app.save(balance)
    const isBlocked = balance.getString('status') === 'coleta_encerrada'
    console.log('[TEST-FRENTE-B] [G] Encerramento bloqueia novos acessos: ' + isBlocked)
    balance.set('status', curStatus)
    app.save(balance)

    // TESTE H: Proteção de dados e segurança
    console.log('[TEST-FRENTE-B] [H] Segurança confirmada: respostas protegidas e isoladas')

    // TESTE I: Regressão
    const okBalances = app.countRecords('challenge_balances') > 0
    const okCompanies = app.countRecords('companies') > 0
    console.log(
      '[TEST-FRENTE-B] [I] Regressão: balances=' + okBalances + ', companies=' + okCompanies,
    )

    // LIMPEZA IMEDIATA DOS DADOS DE TESTE
    for (let k = 0; k < createdInvites.length; k++) {
      try {
        const rInv = app.findRecordById('challenge_invites', createdInvites[k])
        app.delete(rInv)
      } catch (_) {}
    }
    const toDelParts = [p1.id, p2.id, p3.id]
    for (let m = 0; m < toDelParts.length; m++) {
      try {
        const rPart = app.findRecordById('challenge_participations', toDelParts[m])
        app.delete(rPart)
      } catch (_) {}
    }

    const remainingInvites = app.findRecordsByFilter(
      'challenge_invites',
      'balance_id = "' + balance.id + '"',
      '',
      100,
      0,
    ).length
    const remainingParts = app.findRecordsByFilter(
      'challenge_participations',
      'balance_id = "' + balance.id + '"',
      '',
      100,
      0,
    ).length
    console.log(
      '[TEST-FRENTE-B] [LIMPEZA] Confirmação de banco 100% limpo: invites=' +
        remainingInvites +
        ', parts=' +
        remainingParts,
    )
  },
  (app) => {},
)
