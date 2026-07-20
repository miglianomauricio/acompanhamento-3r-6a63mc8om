onRecordAfterCreateSuccess((e) => {
  const text = [
    e.record.getString('synthesis'),
    e.record.getString('realizacao'),
    e.record.getString('impacto'),
  ]
    .join('\n')
    .trim()
  if (!text) return e.next()
  try {
    const res = $ai.embed({ input: text })
    const record = $app.findRecordById('conversations', e.record.id)
    record.set('vector', res.data[0].embedding)
    $app.save(record)
  } catch (err) {
    console.log('Embedding failed for conv ' + e.record.id, err.message)
  }
  return e.next()
}, 'conversations')

onRecordAfterUpdateSuccess((e) => {
  const sChanged = e.record.getString('synthesis') !== e.record.original().getString('synthesis')
  const rChanged = e.record.getString('realizacao') !== e.record.original().getString('realizacao')
  const iChanged = e.record.getString('impacto') !== e.record.original().getString('impacto')
  if (!sChanged && !rChanged && !iChanged) return e.next()

  const text = [
    e.record.getString('synthesis'),
    e.record.getString('realizacao'),
    e.record.getString('impacto'),
  ]
    .join('\n')
    .trim()
  if (!text) return e.next()
  try {
    const res = $ai.embed({ input: text })
    const record = $app.findRecordById('conversations', e.record.id)
    record.set('vector', res.data[0].embedding)
    $app.save(record)
  } catch (err) {
    console.log('Embedding failed for conv ' + e.record.id, err.message)
  }
  return e.next()
}, 'conversations')
