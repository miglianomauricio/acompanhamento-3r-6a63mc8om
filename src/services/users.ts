import pb from '@/lib/pocketbase/client'

export const getEducators = () =>
  pb.collection('users').getFullList({
    filter: 'role = "educador"',
    sort: 'name',
  })

export const getUsers = () => pb.collection('users').getFullList({ sort: 'name' })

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
