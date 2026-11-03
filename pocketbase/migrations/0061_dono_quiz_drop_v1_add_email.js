/**
 * 0061 — Donodependência: fim do versionamento do instrumento + e-mail no cadastro.
 *
 * 1. Exclui TODAS as participações do instrumento antigo (v1) — ficando apenas
 *    a versão vigente (v2, 9 afirmativas todas diretas). Registros v1 eram
 *    dados de teste do próprio usuário.
 * 2. Remove o campo `quiz_version` (versionamento não existe mais: só há um
 *    instrumento) e a variação 'email' de `canal_contato` — o WhatsApp é o
 *    único canal de contato; o e-mail passa a ter campo próprio.
 * 3. Adiciona o campo `email` — e-mail coletado APENAS para cadastro
 *    ("Forneça seu e-mail para receber a conclusão do seu Índice de
 *    Donodependência"); o envio da devolutiva por e-mail fica para depois.
 */
migrate(
  (app) => {
    if (!app.hasTable('dono_quiz_participations')) {
      return
    }

    // 1. Exclui as participações do instrumento antigo (v1)
    var antigas = app.findRecordsByFilter(
      'dono_quiz_participations',
      'quiz_version != "v2" || quiz_version = ""',
      '',
      0,
      0,
    )
    for (var i = 0; i < antigas.length; i++) {
      app.delete(antigas[i])
    }

    // 2+3. Ajustes de campos na coleção
    const col = app.findCollectionByNameOrId('dono_quiz_participations')

    // `quiz_version` sai — não há mais mais de uma versão do instrumento
    try {
      col.fields.removeByName('quiz_version')
    } catch (_) {}

    // `canal_contato` passa a ter apenas 'whatsapp'
    try {
      const canal = col.fields.getByName('canal_contato')
      canal.values = ['whatsapp']
    } catch (_) {}

    // `email` entra — e-mail de cadastro (não é o canal de contato)
    if (!col.fields.getByName('email')) {
      col.fields.add(
        new TextField({
          name: 'email',
          max: 120,
        }),
      )
    }

    app.save(col)
  },
  (app) => {
    try {
      const col = app.findCollectionByNameOrId('dono_quiz_participations')
      if (!col.fields.getByName('email')) {
        col.fields.add(
          new TextField({
            name: 'email',
            max: 120,
          }),
        )
      }
      try {
        const canal = col.fields.getByName('canal_contato')
        canal.values = ['whatsapp', 'email']
      } catch (_) {}
      if (!col.fields.getByName('quiz_version')) {
        col.fields.add(
          new TextField({
            name: 'quiz_version',
            max: 20,
          }),
        )
      }
      app.save(col)
    } catch (_) {}
  },
)
