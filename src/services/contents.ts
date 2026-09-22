import pb from '@/lib/pocketbase/client'

export type ContentCategory = 'livrete' | 'audiobook' | 'podcast' | 'video' | 'filme'

export interface ContentRecord {
  id: string
  title: string
  category: ContentCategory
  description?: string
  cover_image?: string
  cover_url?: string
  link_url?: string
  audio_file?: string
  duration?: string
  theme?: string
  why_watch?: string
  program_id?: string
  stage?: string
  is_featured?: boolean
  is_available?: boolean
  recommendation_reason?: string
  created?: string
  updated?: string
  expand?: {
    program_id?: {
      id: string
      name: string
      description?: string
    }
  }
}

export const getContents = async (filter?: string, sort = '-created') => {
  return pb.collection('contents').getFullList<ContentRecord>({
    sort,
    filter: filter || '',
    expand: 'program_id',
  })
}

export const getContent = async (id: string) => {
  return pb.collection('contents').getOne<ContentRecord>(id, {
    expand: 'program_id',
  })
}

export const createContent = async (data: FormData | Record<string, any>) => {
  return pb.collection('contents').create<ContentRecord>(data)
}

export const updateContent = async (id: string, data: FormData | Record<string, any>) => {
  return pb.collection('contents').update<ContentRecord>(id, data)
}

export const deleteContent = async (id: string) => {
  return pb.collection('contents').delete(id)
}

export const getContentCoverUrl = (content: ContentRecord): string => {
  if (content.cover_image) {
    return pb.files.getUrl(content, content.cover_image)
  }
  if (content.cover_url) {
    return content.cover_url
  }
  // Default fallbacks based on category
  switch (content.category) {
    case 'livrete':
      return 'https://img.usecurling.com/p/400/550?q=book,minimal'
    case 'audiobook':
      return 'https://img.usecurling.com/p/400/400?q=audiobook,sound'
    case 'podcast':
      return 'https://img.usecurling.com/p/400/400?q=podcast,mic'
    case 'video':
      return 'https://img.usecurling.com/p/600/350?q=video,presentation'
    case 'filme':
      return 'https://img.usecurling.com/p/400/600?q=cinema,movie'
    default:
      return 'https://img.usecurling.com/p/400/400?q=learning'
  }
}
