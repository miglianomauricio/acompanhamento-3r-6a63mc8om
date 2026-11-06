migrate(
  (app) => {
    // 1. Atualizar campos da coleção interaction_plans
    const plansCol = app.findCollectionByNameOrId('interaction_plans')

    // Campo de status expandido com os 5 estados solicitados:
    // 'em_preparacao' | 'planejado' | 'realizado' | 'em_acompanhamento' | 'concluido'
    // Mantemos compatibilidade com 'planejamento' e 'cancelado' se existirem
    const statusField = plansCol.fields.getByName('status')
    if (statusField) {
      statusField.values = [
        'em_preparacao',
        'planejado',
        'realizado',
        'em_acompanhamento',
        'concluido',
        'planejamento',
        'cancelado',
      ]
    }

    // Novos campos textuais e JSON para os 4 momentos e histórico de revisões
    if (!plansCol.fields.getByName('planned_questions')) {
      plansCol.fields.add(
        new TextField({
          name: 'planned_questions',
          required: false,
        }),
      )
    }

    if (!plansCol.fields.getByName('planned_experiences')) {
      plansCol.fields.add(
        new TextField({
          name: 'planned_experiences',
          required: false,
        }),
      )
    }

    if (!plansCol.fields.getByName('resources_materials')) {
      plansCol.fields.add(
        new TextField({
          name: 'resources_materials',
          required: false,
        }),
      )
    }

    if (!plansCol.fields.getByName('interaction_reactions')) {
      plansCol.fields.add(
        new TextField({
          name: 'interaction_reactions',
          required: false,
        }),
      )
    }

    if (!plansCol.fields.getByName('interaction_unexpected')) {
      plansCol.fields.add(
        new TextField({
          name: 'interaction_unexpected',
          required: false,
        }),
      )
    }

    if (!plansCol.fields.getByName('interaction_changes')) {
      plansCol.fields.add(
        new TextField({
          name: 'interaction_changes',
          required: false,
        }),
      )
    }

    if (!plansCol.fields.getByName('recognitions_learnings')) {
      plansCol.fields.add(
        new TextField({
          name: 'recognitions_learnings',
          required: false,
        }),
      )
    }

    if (!plansCol.fields.getByName('recognitions_hypotheses')) {
      plansCol.fields.add(
        new TextField({
          name: 'recognitions_hypotheses',
          required: false,
        }),
      )
    }

    if (!plansCol.fields.getByName('cultivate_next_questions')) {
      plansCol.fields.add(
        new TextField({
          name: 'cultivate_next_questions',
          required: false,
        }),
      )
    }

    if (!plansCol.fields.getByName('revisions')) {
      plansCol.fields.add(
        new JSONField({
          name: 'revisions',
          required: false,
          maxSize: 2000000,
        }),
      )
    }

    app.save(plansCol)

    // 2. Adicionar origin_plan_id nas coleções discoveries e commitments para rastreabilidade
    const discCol = app.findCollectionByNameOrId('discoveries')
    if (!discCol.fields.getByName('origin_plan_id')) {
      discCol.fields.add(
        new RelationField({
          name: 'origin_plan_id',
          collectionId: plansCol.id,
          cascadeDelete: false,
          maxSelect: 1,
          required: false,
        }),
      )
      app.save(discCol)
    }

    const commCol = app.findCollectionByNameOrId('commitments')
    if (!commCol.fields.getByName('origin_plan_id')) {
      commCol.fields.add(
        new RelationField({
          name: 'origin_plan_id',
          collectionId: plansCol.id,
          cascadeDelete: false,
          maxSelect: 1,
          required: false,
        }),
      )
      app.save(commCol)
    }
  },
  (app) => {
    // Reverter (opcional)
    try {
      const plansCol = app.findCollectionByNameOrId('interaction_plans')
      plansCol.fields.removeByName('planned_questions')
      plansCol.fields.removeByName('planned_experiences')
      plansCol.fields.removeByName('resources_materials')
      plansCol.fields.removeByName('interaction_reactions')
      plansCol.fields.removeByName('interaction_unexpected')
      plansCol.fields.removeByName('interaction_changes')
      plansCol.fields.removeByName('recognitions_learnings')
      plansCol.fields.removeByName('recognitions_hypotheses')
      plansCol.fields.removeByName('cultivate_next_questions')
      plansCol.fields.removeByName('revisions')
      app.save(plansCol)

      const discCol = app.findCollectionByNameOrId('discoveries')
      discCol.fields.removeByName('origin_plan_id')
      app.save(discCol)

      const commCol = app.findCollectionByNameOrId('commitments')
      commCol.fields.removeByName('origin_plan_id')
      app.save(commCol)
    } catch (_) {}
  },
)
