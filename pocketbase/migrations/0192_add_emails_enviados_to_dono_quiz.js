// Adiciona os campos de retorno à coleção dono_quiz_participations.
//
// `emails_enviados` registra as tentativas de envio da devolutiva por e-mail
// (select múltiplo): 'nao_solicitado', 'enviado', 'falhou'. O painel /admin/leads
// usa para conferir se o e-mail de conclusão partiu de verdade — "falhou"
// sinaliza problema de configuração/entrega (reenvio manual pelo painel).
migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('dono_quiz_participations')
    if (!col.fields.getByName('emails_enviados')) {
      col.fields.add(
        new SelectField({
          name: 'emails_enviados',
          maxSelect: 3,
          values: ['nao_solicitado', 'enviado', 'falhou'],
        }),
      )
    }
    app.save(col)
  },
  (app) => {
    const col = app.findCollectionByNameOrId('dono_quiz_participations')
    const f = col.fields.getByName('emails_enviados')
    if (f) {
      col.fields.removeByName('emails_enviados')
      app.save(col)
    }
  },
)
