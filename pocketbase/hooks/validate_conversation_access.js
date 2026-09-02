onRecordCreateRequest((e) => {
  var auth = e.auth
  if (!auth) {
    throw new BadRequestError('Autenticação necessária')
  }
  var role = auth.getString('role')
  if (role === 'admin' || role === 'educador') {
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
  if (role === 'admin' || role === 'educador') {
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
  if (role === 'admin' || role === 'educador') {
    return e.next()
  }
  throw new ForbiddenError('Acesso não autorizado')
}, 'conversations')
