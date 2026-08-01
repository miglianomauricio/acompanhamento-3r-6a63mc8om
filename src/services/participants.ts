import pb from '@/lib/pocketbase/client'

export const getParticipants = (filter?: string) =>
  pb.collection('participants').getFullList({
    sort: '-created',
    filter: filter || '',
    expand: 'program_id,educador_id',
  })

export const getParticipant = (id: string) =>
  pb.collection('participants').getOne(id, { expand: 'program_id,educador_id' })

export const createParticipant = (data: Record<string, any>) =>
  pb.collection('participants').create(data)

export const updateParticipant = (id: string, data: Record<string, any>) =>
  pb.collection('participants').update(id, data)

export const deleteParticipant = (id: string) => pb.collection('participants').delete(id)
