/// <reference path="../pb_data/types.d.ts" />
migrate(
  (app) => {
    let appSettings
    try {
      appSettings = app.findCollectionByNameOrId('app_settings')
    } catch (_) {
      appSettings = new Collection({
        name: 'app_settings',
        type: 'base',
        // listRule e viewRule: acessível para admin (e educador se precisar consultar)
        listRule: "@request.auth.role = 'admin'",
        viewRule: "@request.auth.role = 'admin'",
        createRule: "@request.auth.role = 'admin'",
        updateRule: "@request.auth.role = 'admin'",
        deleteRule: "@request.auth.role = 'admin'",
        fields: [
          {
            name: 'key',
            type: 'text',
            required: true,
          },
          {
            name: 'value',
            type: 'text',
            required: false,
          },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: ['CREATE UNIQUE INDEX idx_app_settings_key ON app_settings (key)'],
      })
      app.save(appSettings)
    }
  },
  (app) => {
    try {
      const appSettings = app.findCollectionByNameOrId('app_settings')
      app.delete(appSettings)
    } catch (_) {}
  },
)
