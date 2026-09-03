import pb from '@/lib/pocketbase/client'

export const getCommitments = (filter?: string) =>
  pb.collection('commitments').getFullList({
    sort: 'deadline',
    filter: filter || '',
    expand: 'participant_id,conversation_id,program_id',
  })

export const createCommitment = (data: Record<string, any>) =>
  pb.collection('commitments').create(data)

export const updateCommitment = (id: string, data: Record<string, any>) =>
  pb.collection('commitments').update(id, data)

export const deleteCommitment = (id: string) => pb.collection('commitments').delete(id)
