onRecordAfterCreateSuccess((e) => {
  const text = (
    e.record.getString('name') +
    '\n' +
    e.record.getString('goals') +
    '\n' +
    e.record.getString('company')
  ).trim()
  if (!text) return e.next()
  try {
    const res = $ai.embed({ input: text })
    const record = $app.findRecordById('participants', e.record.id)
    record.set('vector', res.data[0].embedding)
    $app.save(record)
  } catch (err) {
    console.log('Embedding failed for participant ' + e.record.id, err.message)
  }
  return e.next()
}, 'participants')

onRecordAfterUpdateSuccess((e) => {
  const nameChanged = e.record.getString('name') !== e.record.original().getString('name')
  const goalsChanged = e.record.getString('goals') !== e.record.original().getString('goals')
  const companyChanged = e.record.getString('company') !== e.record.original().getString('company')
  if (!nameChanged && !goalsChanged && !companyChanged) return e.next()

  const text = (
    e.record.getString('name') +
    '\n' +
    e.record.getString('goals') +
    '\n' +
    e.record.getString('company')
  ).trim()
  if (!text) return e.next()
  try {
    const res = $ai.embed({ input: text })
    const record = $app.findRecordById('participants', e.record.id)
    record.set('vector', res.data[0].embedding)
    $app.save(record)
  } catch (err) {
    console.log('Embedding failed for participant ' + e.record.id, err.message)
  }
  return e.next()
}, 'participants')
