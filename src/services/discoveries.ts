import pb from '@/lib/pocketbase/client'

export interface DiscoveryRecord {
  id: string
  participant_id: string
  personal_history?: string
  company_name?: string
  company_business?: string
  company_challenge?: string
  personal_challenge?: string
  indispensable?: string
  desires?: string
  health_restrictions?: string
  created?: string
  updated?: string
  expand?: {
    participant_id?: {
      id: string
      name: string
      company?: string
      role?: string
      program_id?: string
      avatar?: string
      expand?: {
        program_id?: {
          id: string
          name: string
        }
      }
    }
  }
}

export const getDiscoveries = (filter?: string) =>
  pb.collection('discoveries').getFullList<DiscoveryRecord>({
    sort: '-created',
    filter: filter || '',
    expand: 'participant_id.program_id',
  })

export const getDiscoveriesByParticipant = (participantId: string) =>
  pb.collection('discoveries').getFullList<DiscoveryRecord>({
    sort: '-created',
    filter: `participant_id = "${participantId}"`,
    expand: 'participant_id',
  })

export const getDiscovery = (id: string) =>
  pb.collection('discoveries').getOne<DiscoveryRecord>(id, {
    expand: 'participant_id.program_id',
  })

export const createDiscovery = (data: Partial<DiscoveryRecord>) =>
  pb.collection('discoveries').create<DiscoveryRecord>(data)

export const updateDiscovery = (id: string, data: Partial<DiscoveryRecord>) =>
  pb.collection('discoveries').update<DiscoveryRecord>(id, data)

export const deleteDiscovery = (id: string) => pb.collection('discoveries').delete(id)
