import pb from '@/lib/pocketbase/client'

export interface Program {
  id: string
  name: string
  description: string
}

export const getPrograms = () => pb.collection('programs').getFullList<Program>({ sort: 'name' })

export const getProgram = (id: string) => pb.collection('programs').getOne<Program>(id)
