/**
 * authorization_self_guard.js — Guarda de identidade do próprio (Fase 3.2c).
 *
 * Resposta à Anomalia 2 (fase 1, 0224): a cláusula de e-mail foi removida das
 * API rules; a identidade "é a minha ficha" é resolvida AQUI, em código, com
 * guarda de autenticação explícita (auth.id != '' SEMPRE avaliada antes).
 *
 * RESTRIÇÃO DE RUNTIME (JSVM): apenas funções, nada no boot do arquivo.
 */

/**
 * A ficha pertence ao próprio autenticado?
 * Regras (na ordem):
 *  1. auth obrigatório (auth.id != '') — sem auth, false (não é "anônimo");
 *  2. ficha.user_id === auth.id (caminho canônico);
 *  3. fallback legado por e-mail, APENAS com auth presente e e-mail da ficha
 *     igual ao e-mail da conta autenticada (nunca por parâmetro externo).
 */
function participantBelongsToAuth(auth, ficha) {
  if (!auth || !auth.id || auth.id === '') return false
  if (!ficha) return false
  if (ficha.getString('user_id') === auth.id) return true
  var fichaEmail = ficha.getString('email') || ''
  if (fichaEmail !== '' && auth.email && fichaEmail === auth.email) return true
  return false
}

/**
 * Resolve o user_id canônico de uma ficha, para checagens dirigidas do
 * mecanismo (o mecanismo nunca confia em e-mail — ver authorization_core.js).
 */
function participantCanonicalUserId(ficha) {
  if (!ficha) return ''
  return ficha.getString('user_id') || ''
}

/**
 * A participação educativa pertence ao próprio autenticado?
 * participant_programs é a fonte canônica (educador_id canônico).
 */
function participantProgramBelongsToAuth(app, auth, participantProgramId) {
  if (!auth || !auth.id || auth.id === '') return false
  if (!participantProgramId) return false
  try {
    var pp = $app.findRecordById('participant_programs', participantProgramId)
    return pp.getString('participant_id') === auth.id
  } catch (err) {
    return false
  }
}
