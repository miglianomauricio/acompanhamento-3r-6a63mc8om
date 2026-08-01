import pb from '@/lib/pocketbase/client'

export const getConversations = (filter?: string) =>
  pb.collection('conversations').getFullList({
    sort: '-date',
    filter: filter || '',
    expand: 'participant_id',
  })

export const getConversation = (id: string) =>
  pb.collection('conversations').getOne(id, { expand: 'participant_id' })

export const createConversation = (data: Record<string, any>) =>
  pb.collection('conversations').create(data)

export const updateConversation = (id: string, data: Record<string, any>) =>
  pb.collection('conversations').update(id, data)

export const deleteConversation = (id: string) => pb.collection('conversations').delete(id)
