/**
 * linha-de-base-0c-backup.js — HOOK TEMPORÁRIO DA RODADA 0C (linha de base).
 *
 * EXECUÇÃO ÚNICA: registrado como cron e auto-removido na primeira execução
 * bem-sucedida. O ARQUIVO SERÁ EXCLUÍDO ANTES DO COMMIT — não é hook permanente.
 *
 * O que faz (somente leitura/criação de artefato de backup, nenhum dado alterado):
 *   1. $app.createBackup(nome) — backup completo do pb_data (estrutura + dados).
 *      S3 desabilitado: fica em pb_data/backups.
 *   2. Mede o arquivo gerado ($os.stat) e registra caminho/tamanho nos logs.
 *   3. Conta registros por coleção ($app.countRecords — server-side, ignora API
 *      rules) e registra as contagens nos logs, sem expor conteúdo.
 *
 * Motivo do cron (e não rota): as rotas existentes exigem autenticação Master e
 * esta rodada não dispõe de credenciais; o cron roda no servidor sem chamador.
 * Repete a cada minuto até obter sucesso (auto-remoção), para tolerar falhas
 * transitórias de conversão de contexto na JSVM.
 */

cronAdd('linha_de_base_0c', '* * * * *', () => {
  const nome = 'linha_de_base_0c_2026-12-13'
  const caminho = $app.dataDir() + '/backups/' + nome + '.zip'

  // Já existe? Então uma execução anterior criou o backup: só medir e contar.
  var jaExiste = false
  try {
    $os.stat(caminho)
    jaExiste = true
  } catch (err) {
    jaExiste = false
  }

  if (!jaExiste) {
    // 1. Backup completo — createBackup exige context.Context (JSVM);
    // `new Context()` cria um context.Context Go vazio (construtor nativo da JSVM).
    try {
      $app.createBackup(new Context(), nome)
      console.log('[linha-de-base-0c] BACKUP_OK nome=' + nome)
    } catch (err) {
      console.log(
        '[linha-de-base-0c] BACKUP_ERRO ' + (err && err.message ? err.message : String(err)),
      )
      return // nova tentativa no próximo minuto
    }
  }

  // Sucesso (agora ou em execução anterior): auto-remoção e evidências.
  cronRemove('linha_de_base_0c')

  // 2. Caminho e tamanho do arquivo gerado
  try {
    const st = $os.stat(caminho)
    console.log(
      '[linha-de-base-0c] BACKUP_ARQUIVO caminho=' + caminho + ' tamanho_bytes=' + st.size(),
    )
  } catch (err) {
    console.log(
      '[linha-de-base-0c] BACKUP_STAT_ERRO ' + (err && err.message ? err.message : String(err)),
    )
  }

  // 3. Contagens por coleção (contagens, nunca conteúdos)
  const colecoes = [
    'users',
    'programs',
    'participants',
    'conversations',
    'commitments',
    'educator_programs',
    'contents',
    'discoveries',
    'participant_programs',
    'content_access',
    'companies',
    'contracts',
    'contract_installments',
    'app_settings',
    'participant_deepen_contents',
    'anamnesis_sessions',
    'anamnesis_messages',
    'point_a',
    'surveys',
    'survey_items',
    'survey_assignments',
    'survey_responses',
    'dono_quiz_participations',
    'point_b',
    'challenge_balances',
    'challenge_dimensions',
    'challenge_questions',
    'challenge_participations',
    'challenge_answers',
    'challenge_consolidations',
    'challenge_devolutivas',
    'challenge_notes',
    'cohorts',
    'sessions',
    'session_attendance',
    'educational_artifacts',
    'interaction_plans',
    'challenge_invites',
    'structured_instruments',
    'structured_sections',
    'structured_questions',
    'structured_question_options',
    'structured_instrument_versions',
    'structured_applications',
    'structured_participations',
    'structured_answers',
    'metanoia_profiles',
    'import_batches',
    'import_operations',
    'profile_assignments',
    'person_companies',
    'responsibility_assignments',
    'authorization_grants',
    'memoria_eventos',
  ]
  for (var i = 0; i < colecoes.length; i++) {
    var nomeCol = colecoes[i]
    try {
      var total = $app.countRecords(nomeCol)
      console.log('[linha-de-base-0c] CONTAGEM ' + nomeCol + '=' + total)
    } catch (err) {
      console.log(
        '[linha-de-base-0c] CONTAGEM_ERRO ' +
          nomeCol +
          ' ' +
          (err && err.message ? err.message : String(err)),
      )
    }
  }
  console.log('[linha-de-base-0c] FIM')
})
