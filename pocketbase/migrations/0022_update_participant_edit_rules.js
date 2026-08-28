migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('participants')
    // Leitura pública/para todos os autenticados (educador pode olhar todos os clientes)
    col.listRule = "@request.auth.id != ''"
    col.viewRule = "@request.auth.id != ''"
    // Criação: admin/lider ou educador em programas vinculados
    col.createRule =
      "@request.auth.role = 'admin' || @request.auth.role = 'lider' || (@request.auth.role = 'educador' && @collection.educator_programs.educador_id ?= @request.auth.id && @collection.educator_programs.program_id ?= program_id)"
    // Edição (update): admin/lider ou educador em programas vinculados
    col.updateRule =
      "@request.auth.role = 'admin' || @request.auth.role = 'lider' || (@request.auth.role = 'educador' && @collection.educator_programs.educador_id ?= @request.auth.id && @collection.educator_programs.program_id ?= program_id)"
    // Deleção: admin/lider ou educador em programas vinculados
    col.deleteRule =
      "@request.auth.role = 'admin' || @request.auth.role = 'lider' || (@request.auth.role = 'educador' && @collection.educator_programs.educador_id ?= @request.auth.id && @collection.educator_programs.program_id ?= program_id)"
    app.save(col)
  },
  (app) => {
    const col = app.findCollectionByNameOrId('participants')
    col.listRule = "@request.auth.id != ''"
    col.viewRule = "@request.auth.id != ''"
    col.createRule = "@request.auth.id != ''"
    col.updateRule = "@request.auth.id != ''"
    col.deleteRule = "@request.auth.id != ''"
    app.save(col)
  },
)
