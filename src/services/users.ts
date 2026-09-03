import pb from '@/lib/pocketbase/client'

export const getEducators = () =>
  pb.collection('users').getFullList({
    filter: 'role = "educador"',
    sort: 'name',
  })

export const getUsers = (filter?: string) =>
  pb.collection('users').getFullList({
    filter: filter || '',
    sort: 'name',
  })

export const getUser = (id: string) => pb.collection('users').getOne(id)

export const createEducator = (data: { name: string; email: string; password: string }) =>
  pb.collection('users').create({
    name: data.name,
    email: data.email,
    password: data.password,
    passwordConfirm: data.password,
    role: 'educador',
  })

export const updateUser = (id: string, data: Record<string, any>) =>
  pb.collection('users').update(id, data)

export const deleteUser = (id: string) => pb.collection('users').delete(id)

/**
 * Define (ou redefine) a senha de acesso de um usuário cliente.
 * O PocketBase exige que password e passwordConfirm sejam enviados juntos
 * ao atualizar a credencial de um auth record.
 */
export const setClientPassword = (id: string, password: string) =>
  pb.collection('users').update(id, {
    password,
    passwordConfirm: password,
  })
