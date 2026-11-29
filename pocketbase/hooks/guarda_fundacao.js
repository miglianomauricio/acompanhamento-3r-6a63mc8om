/**
 * guarda_fundacao.js — PERMANENTE (Bloco 1D — Proteção da consistência).
 *
 * Bloqueia, nos eventos de REQUISIÇÃO, escritas diretas que contornem o
 * mecanismo canônico de consistência da fundação cadastral ("Universo de
 * Relações — Metanoia"):
 *
 *   • person_companies: create, update e delete via requisição são BLOQUEADOS.
 *     A fonte canônica dos vínculos pessoa–obra é escrita exclusivamente pelo
 *     mecanismo centralizado (person_companies_projection.js), que grava via
 *     $app.save/$app.delete DENTRO da transação da escrita legada em
 *     participants — e $app.* NÃO dispara hooks de requisição (propriedade já
 *     explorada pelos próprios hooks do mecanismo para evitar recursão).
 *     Portanto nenhum caminho HTTP, nem mesmo autenticado como Master, produz
 *     vínculo fora do mecanismo; e o mecanismo centralizado continua
 *     funcionando intacto, sem nenhum sinal de bypass (nada transita em
 *     headers, nada depende de segredo de ambiente).
 *   • profile_assignments: create, update e delete via requisição são
 *     BLOQUEADOS — o histórico de atribuição de perfil é escrito
 *     exclusivamente pelo hook dedicado metanoia_profile_assignment.js
 *     (também via $app.save, dentro da transação da escrita legada em
 *     participants). O caminho alternativo que geraria divergência entre o
 *     perfil atual (participants.metanoia_profile_id) e o histórico
 *     (profile_assignments) fica assim fechado.
 *   • participants.metanoia_profile_id: a escrita legada via requisição É o
 *     caminho canônico de atribuição de perfil (o hook dedicado registra a
 *     atribuição na MESMA transação) — por isso NÃO é bloqueada aqui.
 *     Bloqueá-la quebraria a atribuição legítima de perfil pelo cadastro.
 *   • O delete de person_companies já era bloqueado por
 *     validate_person_companies.js (vínculos nunca são excluídos; apenas
 *     encerrados com relationship_type 'historico' + end_date) — a guarda
 *     mantém o bloqueio de forma redundante e explícita.
 *
 * O usuário Master, quando precisar manipular a fundação cadastral
 * manualmente, deve usar os mecanismos do aplicativo (cadastro de
 * participantes e atribuição de perfil), não a API direta.
 *
 * RESTRIÇÃO DO RUNTIME (JSVM): lógica inline nos callbacks; sem require().
 */

// ---------- Guarda: person_companies ----------

onRecordCreateRequest((e) => {
  throw new BadRequestError(
    'Escrita direta em person_companies não é permitida. Os vínculos pessoa–obra são gerenciados automaticamente pelo cadastro de participantes e pelo mecanismo canônico de vínculos (Bloco 1D).',
  )
}, 'person_companies')

onRecordUpdateRequest((e) => {
  throw new BadRequestError(
    'Escrita direta em person_companies não é permitida. Os vínculos pessoa–obra são gerenciados automaticamente pelo cadastro de participantes e pelo mecanismo canônico de vínculos (Bloco 1D).',
  )
}, 'person_companies')

onRecordDeleteRequest((e) => {
  // Sem bypass: vínculos nunca são excluídos — apenas encerrados.
  throw new BadRequestError(
    'Exclusão de vínculos empresa-pessoa não é permitida. Encerre o vínculo definindo situação "historico" com data de encerramento — o histórico é sempre preservado.',
  )
}, 'person_companies')

// ---------- Guarda: profile_assignments ----------

onRecordCreateRequest((e) => {
  throw new BadRequestError(
    'Escrita direta em profile_assignments não é permitida. O histórico de perfis Metanoia é gerenciado automaticamente pela atribuição de perfil no cadastro (Bloco 1D).',
  )
}, 'profile_assignments')

onRecordUpdateRequest((e) => {
  throw new BadRequestError(
    'Escrita direta em profile_assignments não é permitida. O histórico de perfis Metanoia é gerenciado automaticamente pela atribuição de perfil no cadastro (Bloco 1D).',
  )
}, 'profile_assignments')

onRecordDeleteRequest((e) => {
  // Histórico de atribuição nunca é excluído (preservação do histórico).
  throw new BadRequestError(
    'Exclusão de registros de histórico de perfil Metanoia não é permitida — o histórico de atribuições é sempre preservado (Bloco 1D).',
  )
}, 'profile_assignments')
