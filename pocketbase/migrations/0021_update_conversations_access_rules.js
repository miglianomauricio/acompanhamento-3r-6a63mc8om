migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('conversations')
    col.listRule =
      "@request.auth.role = 'admin' || @request.auth.role = 'lider' || (@request.auth.role = 'educador' && @collection.educator_programs.educador_id ?= @request.auth.id && @collection.educator_programs.program_id ?= participant_id.program_id)"
    col.viewRule =
      "@request.auth.role = 'admin' || @request.auth.role = 'lider' || (@request.auth.role = 'educador' && @collection.educator_programs.educador_id ?= @request.auth.id && @collection.educator_programs.program_id ?= participant_id.program_id)"
    col.createRule =
      "@request.auth.role = 'admin' || @request.auth.role = 'lider' || (@request.auth.role = 'educador' && @collection.educator_programs.educador_id ?= @request.auth.id && @collection.educator_programs.program_id ?= participant_id.program_id)"
    col.updateRule =
      "@request.auth.role = 'admin' || @request.auth.role = 'lider' || (@request.auth.role = 'educador' && @collection.educator_programs.educador_id ?= @request.auth.id && @collection.educator_programs.program_id ?= participant_id.program_id)"
    col.deleteRule =
      "@request.auth.role = 'admin' || @request.auth.role = 'lider' || (@request.auth.role = 'educador' && @collection.educator_programs.educador_id ?= @request.auth.id && @collection.educator_programs.program_id ?= participant_id.program_id)"
    app.save(col)
  },
  (app) => {
    const col = app.findCollectionByNameOrId('conversations')
    col.listRule = "@request.auth.id != ''"
    col.viewRule = "@request.auth.id != ''"
    col.createRule = "@request.auth.id != ''"
    col.updateRule = "@request.auth.id != ''"
    col.deleteRule = "@request.auth.id != ''"
    app.save(col)
  },
)
