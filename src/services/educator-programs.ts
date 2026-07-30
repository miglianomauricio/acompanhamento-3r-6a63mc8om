import pb from '@/lib/pocketbase/client'

export const getEducatorPrograms = (educadorId?: string) =>
  pb.collection('educator_programs').getFullList({
    filter: educadorId ? `educador_id = "${educadorId}"` : '',
    expand: 'program_id,educador_id',
  })

export const createEducatorProgram = (educadorId: string, programId: string) =>
  pb.collection('educator_programs').create({
    educador_id: educadorId,
    program_id: programId,
  })

export const deleteEducatorProgramsByEducator = async (educadorId: string) => {
  const records = await pb
    .collection('educator_programs')
    .getFullList({ filter: `educador_id = "${educadorId}"` })
  await Promise.all(records.map((r) => pb.collection('educator_programs').delete(r.id)))
}

export const getProgramsForEducator = (educadorId: string) =>
  pb.collection('educator_programs').getFullList({
    filter: `educador_id = "${educadorId}"`,
    expand: 'program_id',
  })
