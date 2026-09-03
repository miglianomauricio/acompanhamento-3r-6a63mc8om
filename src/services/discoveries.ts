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
  /** Data informada da descoberta (pode ser retroativa). Fallback: created */
  discovery_date?: string
  /** Arquivo anexado (imagem ou PDF) armazenado pelo PocketBase */
  attachment?: string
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

export const DISCOVERY_MAX_FILE_SIZE = 10 * 1024 * 1024 // 10 MB

export const getDiscoveries = (filter?: string) =>
  pb.collection('discoveries').getFullList<DiscoveryRecord>({
    sort: '-discovery_date,-created',
    filter: filter || '',
    expand: 'participant_id.program_id,program_id',
  })

export const getDiscoveriesByParticipant = (participantId: string) =>
  pb.collection('discoveries').getFullList<DiscoveryRecord>({
    sort: '-discovery_date,-created',
    filter: `participant_id = "${participantId}"`,
    expand: 'participant_id,program_id',
  })

export const getDiscovery = (id: string) =>
  pb.collection('discoveries').getOne<DiscoveryRecord>(id, {
    expand: 'participant_id.program_id,program_id',
  })

export const createDiscovery = (data: Partial<DiscoveryRecord> | FormData) =>
  pb.collection('discoveries').create<DiscoveryRecord>(data)

export const updateDiscovery = (id: string, data: Partial<DiscoveryRecord> | FormData) =>
  pb.collection('discoveries').update<DiscoveryRecord>(id, data)

export const deleteDiscovery = (id: string) => pb.collection('discoveries').delete(id)

/** URL do arquivo anexado (imagem ou PDF) de uma descoberta. */
export const getDiscoveryAttachmentUrl = (record: any, filename?: string) =>
  filename ? pb.files.getUrl(record, filename) : null

/** Detecta se o anexo é um PDF (pelo nome do arquivo armazenado). */
export const isPdfAttachment = (filename?: string) =>
  !!filename && filename.toLowerCase().endsWith('.pdf')
