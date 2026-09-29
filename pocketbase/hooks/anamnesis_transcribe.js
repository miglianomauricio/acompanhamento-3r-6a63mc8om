/**
 * Transcrição de Áudio STT (Speech-to-Text) com OpenAI
 *
 * Requisitos contratuais:
 * - Ordem segura obrigatória:
 *   1. Participante grava
 *   2. Áudio original salvo
 *   3. Registro persistido com status='pendente'
 *   4. Chamada STT (OpenAI Whisper / gpt-4o-audio ou configurado via secret/env)
 *   5. Se falha: áudio preservado, status='falha', mensagem humana clara, retry disponível, NUNCA alucinar texto.
 *   6. Se sucesso: transcrição salva em transcription_raw, status='concluida', autoria preservada.
 * - Provider e modelo configuráveis via env (STT_PROVIDER, STT_MODEL, OPENAI_API_KEY).
 * - Se não houver chave OpenAI configurada, reporta e mantém estado seguro sem quebrar.
 */

routerAdd(
  'POST',
  '/backend/v1/anamnesis/transcribe',
  (e) => {
    const body = e.requestInfo().body || {}
    const messageId = body.message_id
    const auth = e.auth

    if (!messageId) {
      return e.badRequestError('message_id é obrigatório')
    }

    let msgRec
    try {
      msgRec = $app.findRecordById('anamnesis_messages', messageId)
    } catch (_) {
      return e.notFoundError('Mensagem não encontrada')
    }

    const participantId = msgRec.getString('participant_id')

    // Validar autorização
    if (auth && auth.getString('role') === 'participante') {
      const pRec = $app.findRecordById('participants', participantId)
      if (
        pRec.getString('user_id') !== auth.id &&
        pRec.getString('email') !== auth.getString('email')
      ) {
        return e.forbiddenError('Acesso não autorizado')
      }
    }

    const audioFile = msgRec.getString('audio_file')
    if (!audioFile) {
      return e.badRequestError('Mensagem não possui arquivo de áudio associado')
    }

    // Configurações do serviço de STT
    const openaiApiKey = $os.getenv('OPENAI_API_KEY') || $secrets.get('OPENAI_API_KEY') || ''
    const sttModel = $os.getenv('STT_MODEL') || 'whisper-1'

    if (!openaiApiKey) {
      // Registrar falha controlada e humana
      msgRec.set('transcription_status', 'falha')
      msgRec.set(
        'transcription_error',
        'Serviço de transcrição automática não configurado (chave OpenAI ausente). O áudio original permanece salvo e você pode editar o texto manualmente.',
      )
      $app.save(msgRec)

      return e.json(200, {
        status: 'falha',
        error:
          'Chave de transcrição OpenAI não configurada no backend. O áudio está preservado com segurança e você pode digitar ou editar sua resposta.',
        is_configured: false,
      })
    }

    try {
      // Obter URL ou bytes do arquivo de áudio no PocketBase
      const instanceUrl = $os.getenv('PB_INSTANCE_URL') || 'http://127.0.0.1:8090'
      const audioUrl = `${instanceUrl}/api/files/anamnesis_messages/${msgRec.id}/${audioFile}`

      // Download dos bytes do arquivo via $http.send
      const fileRes = $http.send({
        url: audioUrl,
        method: 'GET',
      })

      if (fileRes.statusCode !== 200) {
        msgRec.set('transcription_status', 'falha')
        msgRec.set('transcription_error', 'Não foi possível ler o arquivo de áudio salvo')
        $app.save(msgRec)
        return e.badRequestError('Erro ao recuperar arquivo de áudio')
      }

      // Enviar para a API OpenAI Audio Transcriptions
      // PocketBase $http suporta multipart/form-data via form data ou body
      const sttRes = $http.send({
        url: 'https://api.openai.com/v1/audio/transcriptions',
        method: 'POST',
        headers: {
          Authorization: `Bearer ${openaiApiKey}`,
        },
        // Envio do arquivo e parâmetros do Whisper
        data: {
          model: sttModel,
          language: 'pt',
          response_format: 'json',
          prompt: 'Transcrição de fala livre em português brasileiro sobre negócios e liderança.',
        },
        files: {
          file: {
            name: audioFile,
            bytes: fileRes.raw,
          },
        },
      })

      if (sttRes.statusCode !== 200) {
        const errDetail = sttRes.json ? JSON.stringify(sttRes.json) : sttRes.raw
        console.error('[OpenAI STT error]', sttRes.statusCode, errDetail)
        msgRec.set('transcription_status', 'falha')
        msgRec.set('transcription_error', `Falha no provedor de transcrição (${sttRes.statusCode})`)
        $app.save(msgRec)

        return e.json(200, {
          status: 'falha',
          error:
            'Falha temporária ao transcrever áudio. Seu áudio está salvo; tente novamente ou digite.',
        })
      }

      const transcriptionText = (sttRes.json && sttRes.json.text) || ''

      msgRec.set('transcription_status', 'concluida')
      msgRec.set('transcription_raw', transcriptionText)
      // Se não havia texto ainda, atribuir o texto transcrito
      if (!msgRec.getString('text')) {
        msgRec.set('text', transcriptionText)
      }
      $app.save(msgRec)

      return e.json(200, {
        status: 'concluida',
        text: transcriptionText,
        message_id: msgRec.id,
      })
    } catch (err) {
      console.error('[STT exception]', err)
      msgRec.set('transcription_status', 'falha')
      msgRec.set('transcription_error', err.message || 'Erro inesperado na transcrição')
      $app.save(msgRec)

      return e.json(200, {
        status: 'falha',
        error: 'Erro ao processar o áudio. Tente novamente ou use a digitação.',
      })
    }
  },
  $apis.requireAuth(),
)
