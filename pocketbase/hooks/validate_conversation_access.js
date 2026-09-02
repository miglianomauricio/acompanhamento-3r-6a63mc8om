onRecordCreateRequest((e) => {
  var auth = e.auth
  if (!auth) {
    throw new BadRequestError('Autenticação necessária')
  }
  var role = auth.getString('role')
  if (role === 'admin') {
    return e.next()
  }
  if (role === 'educador') {
    var userId = auth.id
    var participantId = e.record.getString('participant_id')
    if (!participantId) {
      throw new BadRequestError('Participante inválido ou não informado')
    }
    var participant = $app.findRecordById('participants', participantId)
    if (!participant) {
      throw new BadRequestError('Participante não encontrado')
    }
    var progId = participant.getString('program_id')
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
      throw new ForbiddenError(
        'Você não tem permissão para acessar ou alterar conversas deste programa',
      )
    }
    return e.next()
  }
  throw new ForbiddenError('Acesso não autorizado')
}, 'conversations')

onRecordUpdateRequest((e) => {
  var auth = e.auth
  if (!auth) {
    throw new BadRequestError('Autenticação necessária')
  }
  var role = auth.getString('role')
  if (role === 'admin') {
    return e.next()
  }
  if (role === 'educador') {
    var userId = auth.id
    var participantId = e.record.getString('participant_id')
    if (!participantId && e.record.id) {
      try {
        var existingConv = $app.findRecordById('conversations', e.record.id)
        if (existingConv) {
          participantId = existingConv.getString('participant_id')
        }
      } catch (_) {}
    }
    if (!participantId) {
      throw new BadRequestError('Participante inválido ou não informado')
    }
    var participant
    try {
      participant = $app.findRecordById('participants', participantId)
    } catch (_) {}
    if (!participant) {
      throw new BadRequestError('Participante não encontrado')
    }
    var progId = participant.getString('program_id')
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
      throw new ForbiddenError(
        'Você não tem permissão para acessar ou alterar conversas deste programa',
      )
    }
    return e.next()
  }
  throw new ForbiddenError('Acesso não autorizado')
}, 'conversations')

onRecordDeleteRequest((e) => {
  var auth = e.auth
  if (!auth) {
    throw new BadRequestError('Autenticação necessária')
  }
  var role = auth.getString('role')
  if (role === 'admin') {
    return e.next()
  }
  if (role === 'educador') {
    var userId = auth.id
    var participantId = e.record.getString('participant_id')
    if (!participantId && e.record.id) {
      try {
        var existingConv = $app.findRecordById('conversations', e.record.id)
        if (existingConv) {
          participantId = existingConv.getString('participant_id')
        }
      } catch (_) {}
    }
    if (!participantId) {
      throw new BadRequestError('Participante inválido ou não informado')
    }
    var participant
    try {
      participant = $app.findRecordById('participants', participantId)
    } catch (_) {}
    if (!participant) {
      throw new BadRequestError('Participante não encontrado')
    }
    var progId = participant.getString('program_id')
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
      throw new ForbiddenError(
        'Você não tem permissão para acessar ou alterar conversas deste programa',
      )
    }
    return e.next()
  }
  throw new ForbiddenError('Acesso não autorizado')
}, 'conversations')
