onRecordDelete((e) => {
  const participantId = e.record.id

  try {
    var conversations = $app.findRecordsByFilter(
      'conversations',
      'participant_id = "' + participantId + '"',
      '',
      0,
      0,
    )
    for (var i = 0; i < conversations.length; i++) {
      try {
        $app.delete(conversations[i])
      } catch (err) {}
    }
  } catch (err) {
    console.log('Failed to find conversations for participant ' + participantId)
  }

  try {
    var commitments = $app.findRecordsByFilter(
      'commitments',
      'participant_id = "' + participantId + '"',
      '',
      0,
      0,
    )
    for (var j = 0; j < commitments.length; j++) {
      try {
        $app.delete(commitments[j])
      } catch (err) {}
    }
  } catch (err) {
    console.log('Failed to find commitments for participant ' + participantId)
  }

  e.next()
}, 'participants')
