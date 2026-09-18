/// <reference path="../pb_data/types.d.ts" />
migrate(
  (app) => {
    // 1. Estender a coleção 'companies' com os campos fiscais e financeiros
    const companies = app.findCollectionByNameOrId('companies')

    if (!companies.fields.getByName('razao_social')) {
      companies.fields.add(
        new TextField({
          name: 'razao_social',
          required: false,
        }),
      )
    }

    if (!companies.fields.getByName('cnpj')) {
      companies.fields.add(
        new TextField({
          name: 'cnpj',
          required: false,
        }),
      )
    }

    if (!companies.fields.getByName('billing_address')) {
      companies.fields.add(
        new TextField({
          name: 'billing_address',
          required: false,
        }),
      )
    }

    if (!companies.fields.getByName('financial_contact_name')) {
      companies.fields.add(
        new TextField({
          name: 'financial_contact_name',
          required: false,
        }),
      )
    }

    if (!companies.fields.getByName('financial_contact_email')) {
      companies.fields.add(
        new TextField({
          name: 'financial_contact_email',
          required: false,
        }),
      )
    }

    if (!companies.fields.getByName('financial_contact_phone')) {
      companies.fields.add(
        new TextField({
          name: 'financial_contact_phone',
          required: false,
        }),
      )
    }

    if (!companies.fields.getByName('payment_terms')) {
      companies.fields.add(
        new TextField({
          name: 'payment_terms',
          required: false,
        }),
      )
    }

    app.save(companies)

    // 2. Criar coleção 'contracts'
    // Regras de acesso: apenas educador/admin leem e escrevem contracts; clientes sem acesso.
    let contracts
    try {
      contracts = app.findCollectionByNameOrId('contracts')
    } catch (_) {
      contracts = new Collection({
        name: 'contracts',
        type: 'base',
        listRule: "@request.auth.role = 'admin' || @request.auth.role = 'educador'",
        viewRule: "@request.auth.role = 'admin' || @request.auth.role = 'educador'",
        createRule: "@request.auth.role = 'admin' || @request.auth.role = 'educador'",
        updateRule: "@request.auth.role = 'admin' || @request.auth.role = 'educador'",
        deleteRule: "@request.auth.role = 'admin' || @request.auth.role = 'educador'",
        fields: [
          {
            name: 'company_id',
            type: 'relation',
            required: true,
            collectionId: companies.id,
            cascadeDelete: true,
            maxSelect: 1,
          },
          {
            name: 'title',
            type: 'text',
            required: false,
          },
          {
            name: 'total_amount',
            type: 'number',
            required: false,
          },
          {
            name: 'installments_count',
            type: 'number',
            required: false,
            onlyInt: true,
          },
          {
            name: 'start_date',
            type: 'date',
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
        indexes: ['CREATE INDEX idx_contracts_company_id ON contracts (company_id)'],
      })
      app.save(contracts)
    }

    // 3. Criar coleção 'contract_installments'
    // Regras de acesso: apenas educador/admin leem e escrevem contract_installments; clientes sem acesso.
    let contractInstallments
    try {
      contractInstallments = app.findCollectionByNameOrId('contract_installments')
    } catch (_) {
      contractInstallments = new Collection({
        name: 'contract_installments',
        type: 'base',
        listRule: "@request.auth.role = 'admin' || @request.auth.role = 'educador'",
        viewRule: "@request.auth.role = 'admin' || @request.auth.role = 'educador'",
        createRule: "@request.auth.role = 'admin' || @request.auth.role = 'educador'",
        updateRule: "@request.auth.role = 'admin' || @request.auth.role = 'educador'",
        deleteRule: "@request.auth.role = 'admin' || @request.auth.role = 'educador'",
        fields: [
          {
            name: 'contract_id',
            type: 'relation',
            required: true,
            collectionId: contracts.id,
            cascadeDelete: true,
            maxSelect: 1,
          },
          {
            name: 'installment_number',
            type: 'number',
            required: true,
            onlyInt: true,
          },
          {
            name: 'amount',
            type: 'number',
            required: true,
          },
          {
            name: 'due_date',
            type: 'date',
            required: true,
          },
          {
            name: 'status',
            type: 'select',
            required: true,
            values: ['pago', 'pendente', 'vencido'],
            maxSelect: 1,
          },
          {
            name: 'paid_date',
            type: 'date',
            required: false,
          },
          {
            name: 'payment_method',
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
        indexes: [
          'CREATE INDEX idx_installments_contract_id ON contract_installments (contract_id)',
          'CREATE INDEX idx_installments_due_date ON contract_installments (due_date)',
          'CREATE INDEX idx_installments_status ON contract_installments (status)',
        ],
      })
      app.save(contractInstallments)
    }
  },
  (app) => {
    try {
      const contractInstallments = app.findCollectionByNameOrId('contract_installments')
      app.delete(contractInstallments)
    } catch (_) {}

    try {
      const contracts = app.findCollectionByNameOrId('contracts')
      app.delete(contracts)
    } catch (_) {}

    try {
      const companies = app.findCollectionByNameOrId('companies')
      const fieldsToRemove = [
        'razao_social',
        'cnpj',
        'billing_address',
        'financial_contact_name',
        'financial_contact_email',
        'financial_contact_phone',
        'payment_terms',
      ]
      for (let i = 0; i < fieldsToRemove.length; i++) {
        const f = fieldsToRemove[i]
        if (companies.fields.getByName(f)) {
          companies.fields.removeByName(f)
        }
      }
      app.save(companies)
    } catch (_) {}
  },
)
