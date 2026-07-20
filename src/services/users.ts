import pb from '@/lib/pocketbase/client'

export const getEducators = () =>
  pb.collection('users').getFullList({
    filter: 'role = "educador"',
    sort: 'name',
  })

export const createEducator = (data: { name: string; email: string; password: string }) =>
  pb.collection('users').create({
    name: data.name,
    email: data.email,
    password: data.password,
    passwordConfirm: data.password,
    role: 'educador',
  })
