/// <reference path="../pb_data/types.d.ts" />
migrate(
  (app) => {
    // 1. Criar a coleção 'companies'
    // Regras de acesso: educador/admin leem e escrevem tudo; clientes sem acesso.
    let companies
    try {
      companies = app.findCollectionByNameOrId('companies')
    } catch (_) {
      companies = new Collection({
        name: 'companies',
        type: 'base',
        listRule: "@request.auth.role = 'admin' || @request.auth.role = 'educador'",
        viewRule: "@request.auth.role = 'admin' || @request.auth.role = 'educador'",
        createRule: "@request.auth.role = 'admin' || @request.auth.role = 'educador'",
        updateRule: "@request.auth.role = 'admin' || @request.auth.role = 'educador'",
        deleteRule: "@request.auth.role = 'admin' || @request.auth.role = 'educador'",
        fields: [
          {
            name: 'name',
            type: 'text',
            required: true,
          },
          {
            name: 'contact',
            type: 'text',
            required: false,
          },
          {
            name: 'notes',
            type: 'text',
            required: false,
          },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: ['CREATE UNIQUE INDEX idx_companies_name ON companies (name)'],
      })
      app.save(companies)
    }

    // 2. Adicionar relation field company_id na coleção participants apontando para companies
    const participants = app.findCollectionByNameOrId('participants')
    if (!participants.fields.getByName('company_id')) {
      participants.fields.add(
        new RelationField({
          name: 'company_id',
          collectionId: companies.id,
          required: false,
          maxSelect: 1,
          cascadeDelete: false,
        }),
      )
      participants.addIndex('idx_participants_company_id', false, 'company_id', '')
      app.save(participants)
    }

    // 3. Mapear empresas existentes a partir de participants.company e unificar variações
    // Conforme instrução: unificar variações de Smart Fit para "Smart Fit", manter nomes preservados quando em dúvida
    // Mapeamento:
    // 'Smart Fit', 'Smart Fit - BR 06', 'Smart Fit BR08', 'Smart Fit - Beon', 'Smart Fit Talent' -> 'Smart Fit'
    // 'Benassi SP' -> 'Benassi SP'
    // 'DAG Brasil' -> 'DAG Brasil'
    // 'Grupo Fast' -> 'Grupo Fast'
    // 'Muskinha' -> 'Muskinha'
    // 'Bio Ritmo e Nation' -> 'Bio Ritmo e Nation'
    // 'Kanban Pastelaria' -> 'Kanban Pastelaria'
    // 'IBRAFER' -> 'IBRAFER'
    // 'MK Tintas' -> 'MK Tintas'
    // 'MDF Móveis' -> 'MDF Móveis'
    // 'Novos Ideais' -> 'Novos Ideais'
    // 'Padaria Nova Granada' -> 'Padaria Nova Granada'
    // 'Prosperar Marketing' -> 'Prosperar Marketing'
    // 'High Copy' -> 'High Copy'
    // 'Postos Zenith' -> 'Postos Zenith'
    // 'Santa Helena Padaria' -> 'Santa Helena Padaria'
    // 'Wellness' -> 'Wellness'
    // 'Tatiana Loureiro' -> 'Tatiana Loureiro'
    // 'Associação Comercial de Sorocaba' -> 'Associação Comercial de Sorocaba'
    // 'Elastin e Kaiton' -> 'Elastin e Kaiton'

    const companyNameMap = {
      'Smart Fit - BR 06': 'Smart Fit',
      'Smart Fit BR08': 'Smart Fit',
      'Smart Fit - Beon': 'Smart Fit',
      'Smart Fit Talent': 'Smart Fit',
      'Smart Fit': 'Smart Fit',
    }

    // Buscar todos os participantes atuais que têm company preenchido
    const allParticipants = app.findRecordsByFilter('participants', "company != ''", 'name', 500, 0)
    const companyCache = {} // name -> Record

    for (let i = 0; i < allParticipants.length; i++) {
      const p = allParticipants[i]
      const rawCompany = (p.get('company') || '').trim()
      if (!rawCompany) continue

      const canonicalName = companyNameMap[rawCompany] || rawCompany

      let companyRecord = companyCache[canonicalName]
      if (!companyRecord) {
        try {
          companyRecord = app.findFirstRecordByData('companies', 'name', canonicalName)
        } catch (_) {
          companyRecord = new Record(companies)
          companyRecord.set('name', canonicalName)
          companyRecord.set('contact', '')
          companyRecord.set('notes', '')
          app.save(companyRecord)
        }
        companyCache[canonicalName] = companyRecord
      }

      // Atualiza o participante com o company_id e sincroniza o campo company para o nome padronizado
      p.set('company_id', companyRecord.id)
      p.set('company', canonicalName)
      app.save(p)
    }
  },
  (app) => {
    try {
      const participants = app.findCollectionByNameOrId('participants')
      if (participants.fields.getByName('company_id')) {
        participants.removeIndex('idx_participants_company_id')
        participants.fields.removeByName('company_id')
        app.save(participants)
      }
    } catch (_) {}

    try {
      const companies = app.findCollectionByNameOrId('companies')
      app.delete(companies)
    } catch (_) {}
  },
)
