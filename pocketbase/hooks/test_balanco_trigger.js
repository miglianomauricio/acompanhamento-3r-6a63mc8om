// Invoca o runner diretamente ao salvar uma chave em app_settings
onRecordCreate((e) => {
  e.next()
  const rec = e.record
  if (rec.getString('key') === 'trigger_balanco_e2e') {
    console.log('[trigger_balanco_e2e] disparado!')
    try {
      const runner = require(`${__hooks}/test_balanco_runner.js`)
      // ou se for rota, chamamos via http
    } catch (_) {}
  }
}, 'app_settings')
