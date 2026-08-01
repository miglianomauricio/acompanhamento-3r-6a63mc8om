onRecordDelete((e) => {
  const conversationId = e.record.id

  try {
    var commitments = $app.findRecordsByFilter(
      'commitments',
      'conversation_id = "' + conversationId + '"',
      '',
      0,
      0,
    )
    for (var i = 0; i < commitments.length; i++) {
      try {
        $app.delete(commitments[i])
      } catch (err) {}
    }
  } catch (err) {
    console.log('Failed to find commitments for conversation ' + conversationId)
  }

  e.next()
}, 'conversations')
