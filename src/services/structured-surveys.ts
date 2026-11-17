import pb from '@/lib/pocketbase/client'
import { extractFieldErrors } from '@/lib/pocketbase/errors'

export type StructuredAnswerType =
  | 'texto_curto'
  | 'texto_longo'
  | 'escolha_unica'
  | 'texto_ou_audio'
  | 'ordenacao'

export const STRUCTURED_ANSWER_TYPE_LABELS: Record<StructuredAnswerType, string> = {
  texto_curto: 'Texto curto',
  texto_longo: 'Texto longo',
  escolha_unica: 'Escolha única',
  texto_ou_audio: 'Texto longo OU áudio',
  ordenacao: 'Ordenação',
}

export interface StructuredInstrumentMeta {
  id: string
  title: string
  description: string
  welcome_text: string
  status: 'rascunho' | 'publicado'
  current_version: number
  created_by: string
  created: string
  updated: string
}

export interface StructuredOptionData {
  text: string
  order: number
}

export interface StructuredQuestionData {
  id?: string
  text: string
  complementary_text: string
  answer_type: StructuredAnswerType
  required: boolean
  order: number
  options: StructuredOptionData[]
}

export interface StructuredSectionData {
  id?: string
  title: string
  order: number
  questions: StructuredQuestionData[]
}

export interface StructuredInstrumentFull extends StructuredInstrumentMeta {
  sections: StructuredSectionData[]
}

const COLLECTION = 'structured_instruments'

function toMeta(r: any): StructuredInstrumentMeta {
  return {
    id: r.id,
    title: r.title ?? '',
    description: r.description ?? '',
    welcome_text: r.welcome_text ?? '',
    status: r.status === 'publicado' ? 'publicado' : 'rascunho',
    current_version: r.current_version ?? 0,
    created_by: r.created_by ?? '',
    created: r.created,
    updated: r.updated,
  }
}

export async function listStructuredInstruments(): Promise<StructuredInstrumentMeta[]> {
  const list = await pb.collection(COLLECTION).getFullList({
    sort: '-updated',
    filter: `created_by = "${pb.authStore.model?.id ?? ''}"`,
  })
  return list.map(toMeta)
}

export async function getStructuredInstrument(
  id: string,
): Promise<StructuredInstrumentFull | null> {
  const r = await pb.collection(COLLECTION).getOne(id)
  if (!r) return null
  const meta = toMeta(r)
  const sections = await pb
    .collection('structured_sections')
    .getFullList({ filter: `instrument_id = "${id}"`, sort: 'order' })
  const full: StructuredInstrumentFull = { ...meta, sections: [] }
  for (const sec of sections) {
    const questions = await pb
      .collection('structured_questions')
      .getFullList({ filter: `section_id = "${sec.id}"`, sort: 'order' })
    const qs: StructuredQuestionData[] = []
    for (const q of questions) {
      const opts = await pb
        .collection('structured_question_options')
        .getFullList({ filter: `question_id = "${q.id}"`, sort: 'order' })
      qs.push({
        id: q.id,
        text: q.text ?? '',
        complementary_text: q.complementary_text ?? '',
        answer_type: (q.answer_type ?? 'texto_longo') as StructuredAnswerType,
        required: !!q.required,
        order: q.order ?? 0,
        options: opts.map((o) => ({ text: o.text ?? '', order: o.order ?? 0 })),
      })
    }
    full.sections.push({
      id: sec.id,
      title: sec.title ?? '',
      order: sec.order ?? 0,
      questions: qs,
    })
  }
  return full
}

interface SavePayload {
  id?: string
  title: string
  description: string
  welcome_text: string
  status: 'rascunho' | 'publicado'
  current_version: number
  sections: StructuredSectionData[]
}

/** Salva o instrumento e reescreve completamente as seções/perguntas/alternativas. */
export async function saveStructuredInstrument(payload: SavePayload): Promise<{ id: string }> {
  const body = {
    title: payload.title,
    description: payload.description,
    welcome_text: payload.welcome_text,
    status: payload.status,
    current_version: payload.current_version,
  }
  let instrumentId = payload.id
  if (instrumentId) {
    await pb.collection(COLLECTION).update(instrumentId, body)
  } else {
    const created = await pb.collection(COLLECTION).create({
      ...body,
      created_by: pb.authStore.model?.id ?? '',
    })
    instrumentId = created.id
  }

  // Reescreve a estrutura (somente rascunho — o hook bloqueia em publicado v1+).
  const oldSections = await pb
    .collection('structured_sections')
    .getFullList({ filter: `instrument_id = "${instrumentId}"` })
  for (const old of oldSections) {
    const oldQuestions = await pb
      .collection('structured_questions')
      .getFullList({ filter: `section_id = "${old.id}"` })
    for (const q of oldQuestions) {
      const opts = await pb
        .collection('structured_question_options')
        .getFullList({ filter: `question_id = "${q.id}"` })
      for (const o of opts) {
        await pb.collection('structured_question_options').delete(o.id)
      }
      await pb.collection('structured_questions').delete(q.id)
    }
    await pb.collection('structured_sections').delete(old.id)
  }

  // A pergunta referencia a seção por section_id E o instrumento por instrument_id
  // (ambos required na coleção). A ordem é GLOBAL 1-based entre todas as seções —
  // é essa numeração que a aplicação pública e o Bloco 2 usam para referenciar
  // perguntas (contrato question_order global).
  const sectionIdByIndex: Record<number, string> = {}
  let sOrder = 1
  for (const sec of payload.sections) {
    const createdSection = await pb.collection('structured_sections').create({
      instrument_id: instrumentId,
      title: sec.title,
      order: sOrder,
    })
    sectionIdByIndex[sOrder - 1] = createdSection.id
    sOrder++
  }

  let globalOrder = 1
  for (let sIdx = 0; sIdx < payload.sections.length; sIdx++) {
    const sec = payload.sections[sIdx]
    let qOrder = 1
    for (const q of sec.questions) {
      const createdQuestion = await pb.collection('structured_questions').create({
        instrument_id: instrumentId,
        section_id: sectionIdByIndex[sIdx] ?? '',
        text: q.text,
        complementary_text: q.complementary_text,
        answer_type: q.answer_type,
        required: q.required,
        order: globalOrder,
      })
      globalOrder++
      let oOrder = 1
      for (const opt of q.options) {
        await pb.collection('structured_question_options').create({
          question_id: createdQuestion.id,
          text: opt.text,
          order: oOrder++,
        })
      }
    }
  }
  return { id: instrumentId }
}

/** Publica a próxima versão: incrementa current_version, grava o snapshot imutável
 *  em structured_instrument_versions e marca o instrumento como publicado. */
export async function publishStructuredInstrument(id: string): Promise<number> {
  const full = await getStructuredInstrument(id)
  if (!full) throw new Error('Instrumento não encontrado.')
  const nextVersion = (full.current_version ?? 0) + 1

  // Contrato do Bloco 2: as perguntas no snapshot carregam a ORDEM GLOBAL
  // 1-based (mesma numeração de structured_questions.order), é por ela que
  // as rotas públicas referenciam respostas — nunca por índice de seção.
  let globalQuestionOrder = 1
  const snapshotSections = full.sections.map((s, sIdx) => ({
    title: s.title,
    order: sIdx + 1,
    questions: s.questions.map((q) => ({
      text: q.text,
      complementary_text: q.complementary_text,
      answer_type: q.answer_type,
      required: q.required,
      order: globalQuestionOrder++,
      options: q.options.map((o, oIdx) => ({ text: o.text, order: oIdx + 1 })),
    })),
  }))

  await pb.collection('structured_instrument_versions').create({
    instrument_id: id,
    version: nextVersion,
    snapshot: {
      title: full.title,
      description: full.description,
      welcome_text: full.welcome_text,
      sections: snapshotSections,
    },
    published_at: new Date().toISOString(),
    published_by: pb.authStore.model?.id ?? '',
  })

  await pb.collection(COLLECTION).update(id, {
    status: 'publicado',
    current_version: nextVersion,
  })
  return nextVersion
}

export async function deleteStructuredInstrument(id: string): Promise<void> {
  const sections = await pb
    .collection('structured_sections')
    .getFullList({ filter: `instrument_id = "${id}"` })
  for (const sec of sections) {
    const questions = await pb
      .collection('structured_questions')
      .getFullList({ filter: `section_id = "${sec.id}"` })
    for (const q of questions) {
      const opts = await pb
        .collection('structured_question_options')
        .getFullList({ filter: `question_id = "${q.id}"` })
      for (const o of opts) {
        await pb.collection('structured_question_options').delete(o.id)
      }
      await pb.collection('structured_questions').delete(q.id)
    }
    await pb.collection('structured_sections').delete(sec.id)
  }
  await pb.collection(COLLECTION).delete(id)
}

export { extractFieldErrors }
