cronAdd('auto_update_commitments', '0 0 * * *', () => {
  try {
    var nowStr = new Date().toISOString().replace('T', ' ').substring(0, 19)

    var commitments = $app.findRecordsByFilter(
      'commitments',
      'status = "agendado" && deadline != "" && deadline < "' + nowStr + '"',
      '',
      0,
      0,
    )

    var nowDate = new Date().toISOString().split('T')[0]

    for (var i = 0; i < commitments.length; i++) {
      try {
        commitments[i].set('status', 'realizado')
        commitments[i].set('completion_date', nowDate)
        $app.save(commitments[i])
      } catch (err) {}
    }

    if (commitments.length > 0) {
      $app.logger().info('auto_update_commitments', 'updated', commitments.length)
    }
  } catch (err) {
    $app.logger().error('auto_update_commitments failed', 'error', err.message)
  }
})
