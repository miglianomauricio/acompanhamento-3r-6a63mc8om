/**
 * metanoia_profile_assignment.js — PERMANENTE (Bloco 1D — Consistência do perfil
 * Metanoia entre participants.metanoia_profile_id e profile_assignments).
 *
 * Regras (decisões do Bloco 1D):
 *   • Alteração EFETIVA de perfil em participants (create com perfil, ou update
 *     que MUDA o perfil) cria UM registro novo em profile_assignments com
 *     procedência: assignment_type='reconhecido', assignment_origin=
 *     'participants:<operacao>', assignment_date = HOJE da operação (data de
 *     REGISTRO — nunca data histórica inferida).
 *   • Perfil inalterado (create sem perfil; update que regrava o mesmo perfil;
 *     update que APAGA o perfil) NÃO cria registro nenhum (sem duplicar; sem
 *     inventar desligamento de perfil — o histórico anterior é preservado).
 *   • O histórico anterior NUNCA é alterado nem excluído por este hook.
 *   • Reatribuição do MESMO perfil (voltar a um perfil anterior) cria registro
 *     novo de 'reconhecido' (a atribuição anterior permanece no histórico).
 *   • Nenhum participante existente é classificado automaticamente (o hook só
 *     reage à escrita legada; não há backfill nem cron).
 *
 * Sem recursão: o registro em profile_assignments é gravado via $app direto
 * (dentro da transação da requisição — nenhum evento Request dispara). Falha
 * ao gravar a atribuição ABORTA a escrita legada (consistência transacional:
 * participants.metanoia_profile_id nunca fica sem registro correspondente).
 *
 * RESTRIÇÃO DO RUNTIME (JSVM): lógica inline no corpo de cada callback — código
 * top-level não é visível dentro dele.
 */

onRecordCreateRequest((e) => {
  try {
    const rec = e.record
    const participantId = rec.getString('id')
    const profileId = rec.getString('metanoia_profile_id')

    if (participantId !== '' && profileId !== '') {
      const now = new Date()
      const today =
        now.getUTCFullYear() +
        '-' +
        ('0' + (now.getUTCMonth() + 1)).slice(-2) +
        '-' +
        ('0' + now.getUTCDate()).slice(-2) +
        ' 00:00:00.000Z'

      const assignment = new Record($app.findCollectionByNameOrId('profile_assignments'))
      assignment.set('participant_id', participantId)
      assignment.set('profile_id', profileId)
      assignment.set('assignment_type', 'reconhecido')
      assignment.set('assignment_date', today)
      assignment.set('assignment_origin', 'participants:create')
      const auth = e.auth
      if (auth) {
        assignment.set('assigned_by', auth.id)
      }
      $app.save(assignment)
      console.log(
        '[metanoia_profile_assignment] atribuição registrada ' + participantId + ' -> ' + profileId,
      )
    }
  } catch (err) {
    throw new Error(
      '[metanoia_profile_assignment] ' + (err && err.message ? err.message : String(err)),
    )
  }
  e.next()
}, 'participants')

onRecordUpdateRequest((e) => {
  try {
    const rec = e.record
    const original = rec.original()
    const participantId = rec.id
    const profileId = rec.getString('metanoia_profile_id')
    const previous = original.getString('metanoia_profile_id')

    // Apenas alteração EFETIVA de perfil cria registro (sem duplicar quando o
    // perfil permanece; sem registrar "remoção" ao apagar o campo).
    if (profileId !== '' && profileId !== previous) {
      const now = new Date()
      const today =
        now.getUTCFullYear() +
        '-' +
        ('0' + (now.getUTCMonth() + 1)).slice(-2) +
        '-' +
        ('0' + now.getUTCDate()).slice(-2) +
        ' 00:00:00.000Z'

      const assignment = new Record($app.findCollectionByNameOrId('profile_assignments'))
      assignment.set('participant_id', participantId)
      assignment.set('profile_id', profileId)
      assignment.set('assignment_type', 'reconhecido')
      assignment.set('assignment_date', today)
      assignment.set('assignment_origin', 'participants:update')
      const auth = e.auth
      if (auth) {
        assignment.set('assigned_by', auth.id)
      }
      $app.save(assignment)
      console.log(
        '[metanoia_profile_assignment] atribuição registrada ' + participantId + ' -> ' + profileId,
      )
    }
  } catch (err) {
    throw new Error(
      '[metanoia_profile_assignment] ' + (err && err.message ? err.message : String(err)),
    )
  }
  e.next()
}, 'participants')
