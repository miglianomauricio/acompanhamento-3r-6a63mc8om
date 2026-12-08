/**
 * 0235_bloco35b_memoria_eventos.js — Bloco 3.5b: Memória da Metanoia.
 *
 * Criação EXCLUSIVA da estrutura persistente da Memória: a coleção
 * `memoria_eventos`, guardiã dos acontecimentos da relação com Pessoas e
 * Obras nos 4 territórios. Nesta rodada NÃO há página, interface, seed,
 * importação, sugestão, publicação nem edição — só a estrutura e suas
 * proteções no backend. Nenhuma coleção de origem é alterada (encontros,
 * balanços, person_companies etc. intocados). AUTHZ_ENABLED permanece false.
 *
 * Campos (nenhum conteúdo de origem é copiado — título/descrição curados):
 *   title              texto, obrigatório — título institucional;
 *   description        texto — descrição institucional;
 *   event_date         date — data REAL do acontecimento (nunca created);
 *   territorio         select — Oportunidades, Construção, Consolidação, Cultivo;
 *   natureza           select — EXATAMENTE 8: Conexão, Encontro, Construção,
 *                      Desenvolvimento, Conquista, Reconhecimento, Balanço,
 *                      Relacionamento ("marco significativo" NÃO é natureza —
 *                      é a característica is_marco, abaixo);
 *   is_marco           bool — marco significativo, aplicável a qualquer natureza;
 *   pessoas            relation → participants, multi (opcional);
 *   obras              relation → companies, multi (opcional);
 *   participation_id   relation → participant_programs (opcional) — o nome
 *                      canônico do projeto para participação educativa
 *                      (mesma grafia de participant_program_id usada em
 *                      responsibility_assignments/authorization_grants);
 *   source_collection  texto — coleção de origem (referência, sem conteúdo);
 *   source_id          texto — registro de origem (a referência NÃO concede
 *                      novas permissões de acesso);
 *   modalidade         select — automatico, sugerido, intencional;
 *   estado             select — rascunho, validado, publicado; default rascunho.
 *                      Eventos vindos de encontros (is_authorized do encontro)
 *                      nascem SEMPRE rascunho: a publicação na Memória é um
 *                      ato humano separado, nunca automático;
 *   criado_por         relation → users (opcional);
 *   origem             texto — rastreabilidade livre do criador/canal;
 *   created/updated    autodate.
 *
 * PROTEÇÃO CONTRA DUPLICIDADE (mesma combinação de educational_artifacts):
 *   índice UNIQUE PARCIAL no SQLite (source_collection + source_id + natureza,
 *   somente quando source_id não vazio — eventos manuais sem origem não são
 *   afetados), complementado pelo hook memoria_eventos_guard.js, que consulta
 *   ANTES de gravar e devolve 400 claro.
 *
 * SEGURANÇA: as 5 API rules exigem papel Master ('admin' em users) — anônimo
 * é negado por @request.auth.id != '', educador/participante/líder por role.
 */
migrate(
  (app) => {
    const participantsId = app.findCollectionByNameOrId('participants').id
    const companiesId = app.findCollectionByNameOrId('companies').id
    const participantProgramsId = app.findCollectionByNameOrId('participant_programs').id

    const collection = new Collection({
      name: 'memoria_eventos',
      type: 'base',
      listRule: "@request.auth.id != '' && @request.auth.role = 'admin'",
      viewRule: "@request.auth.id != '' && @request.auth.role = 'admin'",
      createRule: "@request.auth.id != '' && @request.auth.role = 'admin'",
      updateRule: "@request.auth.id != '' && @request.auth.role = 'admin'",
      deleteRule: "@request.auth.id != '' && @request.auth.role = 'admin'",
      fields: [
        { name: 'title', type: 'text', required: true, min: 1, max: 300 },
        { name: 'description', type: 'text', max: 2000 },
        { name: 'event_date', type: 'date' },
        {
          name: 'territorio',
          type: 'select',
          maxSelect: 1,
          values: ['Oportunidades', 'Construção', 'Consolidação', 'Cultivo'],
        },
        {
          name: 'natureza',
          type: 'select',
          maxSelect: 1,
          values: [
            'Conexão',
            'Encontro',
            'Construção',
            'Desenvolvimento',
            'Conquista',
            'Reconhecimento',
            'Balanço',
            'Relacionamento',
          ],
        },
        { name: 'is_marco', type: 'bool' },
        {
          name: 'pessoas',
          type: 'relation',
          collectionId: participantsId,
          maxSelect: 99,
          cascadeDelete: false,
        },
        {
          name: 'obras',
          type: 'relation',
          collectionId: companiesId,
          maxSelect: 99,
          cascadeDelete: false,
        },
        {
          name: 'participation_id',
          type: 'relation',
          collectionId: participantProgramsId,
          maxSelect: 1,
          cascadeDelete: false,
        },
        { name: 'source_collection', type: 'text', max: 100 },
        { name: 'source_id', type: 'text', max: 100 },
        {
          name: 'modalidade',
          type: 'select',
          maxSelect: 1,
          values: ['automatico', 'sugerido', 'intencional'],
        },
        {
          name: 'estado',
          type: 'select',
          maxSelect: 1,
          values: ['rascunho', 'validado', 'publicado'],
        },
        {
          name: 'criado_por',
          type: 'relation',
          collectionId: '_pb_users_auth_',
          maxSelect: 1,
          cascadeDelete: false,
        },
        { name: 'origem', type: 'text', max: 300 },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: [
        'CREATE INDEX idx_memoria_eventos_territorio ON memoria_eventos (territorio)',
        'CREATE INDEX idx_memoria_eventos_natureza ON memoria_eventos (natureza)',
        'CREATE INDEX idx_memoria_eventos_event_date ON memoria_eventos (event_date)',
        'CREATE INDEX idx_memoria_eventos_pessoas ON memoria_eventos (pessoas)',
        'CREATE INDEX idx_memoria_eventos_obras ON memoria_eventos (obras)',
        'CREATE INDEX idx_memoria_eventos_participation ON memoria_eventos (participation_id)',
        "CREATE UNIQUE INDEX idx_memoria_eventos_origem_natureza ON memoria_eventos (source_collection, source_id, natureza) WHERE source_id != ''",
      ],
    })
    app.save(collection)
  },
  (app) => {
    const collection = app.findCollectionByNameOrId('memoria_eventos')
    app.delete(collection)
  },
)
