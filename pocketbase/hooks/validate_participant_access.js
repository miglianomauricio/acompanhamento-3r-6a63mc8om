onRecordCreateRequest((e) => {
  var auth = e.auth
  if (!auth) {
    throw new BadRequestError('Autenticação necessária')
  }
  var role = auth.getString('role')
  if (role === 'admin' || role === 'lider') {
    return e.next()
  }
  if (role === 'educador') {
    var userId = auth.id
    var progId = e.record.getString('program_id')
    if (!progId) {
      throw new BadRequestError('Programa não informado')
    }
    var mappings = $app.findRecordsByFilter(
      'educator_programs',
      'educador_id = "' + userId + '" && program_id = "' + progId + '"',
      '',
      1,
      0,
    )
    if (!mappings || mappings.length === 0) {
      throw new ForbiddenError('Você não tem permissão para cadastrar participantes neste programa')
    }
    return e.next()
  }
  throw new ForbiddenError('Acesso não autorizado')
}, 'participants')

onRecordUpdateRequest((e) => {
  var auth = e.auth
  if (!auth) {
    throw new BadRequestError('Autenticação necessária')
  }
  var role = auth.getString('role')
  if (role === 'admin' || role === 'lider') {
    return e.next()
  }
  if (role === 'educador') {
    var userId = auth.id
    var progId = e.record.getString('program_id')
    if (!progId) {
      var existing = $app.findRecordById('participants', e.record.id)
      progId = existing ? existing.getString('program_id') : ''
    }
    if (!progId) {
      throw new ForbiddenError('Participante não vinculado a nenhum programa')
    }
    var mappings = $app.findRecordsByFilter(
      'educator_programs',
      'educador_id = "' + userId + '" && program_id = "' + progId + '"',
      '',
      1,
      0,
    )
    if (!mappings || mappings.length === 0) {
      throw new ForbiddenError('Você não tem permissão para editar participantes deste programa')
    }
    return e.next()
  }
  throw new ForbiddenError('Acesso não autorizado')
}, 'participants')

onRecordDeleteRequest((e) => {
  var auth = e.auth
  if (!auth) {
    throw new BadRequestError('Autenticação necessária')
  }
  var role = auth.getString('role')
  if (role === 'admin' || role === 'lider') {
    return e.next()
  }
  if (role === 'educador') {
    var userId = auth.id
    var progId = e.record.getString('program_id')
    if (!progId) {
      var existing = $app.findRecordById('participants', e.record.id)
      progId = existing ? existing.getString('program_id') : ''
    }
    if (!progId) {
      throw new ForbiddenError('Participante não vinculado a nenhum programa')
    }
    var mappings = $app.findRecordsByFilter(
      'educator_programs',
      'educador_id = "' + userId + '" && program_id = "' + progId + '"',
      '',
      1,
      0,
    )
    if (!mappings || mappings.length === 0) {
      throw new ForbiddenError('Você não tem permissão para excluir participantes deste programa')
    }
    return e.next()
  }
  throw new ForbiddenError('Acesso não autorizado')
}, 'participants')
