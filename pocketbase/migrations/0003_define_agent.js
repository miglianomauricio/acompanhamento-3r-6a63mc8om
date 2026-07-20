/// <reference path="../pb_data/types.d.ts" />
migrate(
  (app) => {
    $ai.agents.define(app, {
      slug: 'jornada-assistente',
      name: 'Assistente Metanoia',
      description: 'Co-piloto do Educador-Guia.',
      systemPrompt:
        'Você é um assistente empático para os Educadores-Guias da Metanoia. Seu objetivo é ajudar a estruturar as conversas nos 5 pilares: Consciência, Escolha, Realização, Impacto e Continuidade. Sugira o estágio atual da jornada. Seja cauteloso nas conclusões.',
      tier: 'fast',
      tools: [
        {
          collection: 'conversations',
          perms: { read: true, list: true, create: true, update: true },
        },
        { collection: 'participants', perms: { read: true, list: true, update: true } },
        {
          collection: 'commitments',
          perms: { read: true, list: true, create: true, update: true },
        },
      ],
    })
  },
  (app) => {
    $ai.agents.delete(app, 'jornada-assistente')
  },
)
