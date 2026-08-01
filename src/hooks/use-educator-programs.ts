import { useEffect, useState } from 'react'
import { useAuth } from '@/hooks/use-auth'
import { getProgramsForEducator } from '@/services/educator-programs'

export function useEducatorPrograms() {
  const { user } = useAuth()
  const [programIds, setProgramIds] = useState<string[]>([])

  useEffect(() => {
    if (user?.role === 'educador') {
      getProgramsForEducator(user.id)
        .then((eps) => setProgramIds(eps.map((ep: any) => ep.program_id)))
        .catch(() => {})
    } else {
      setProgramIds([])
    }
  }, [user?.id, user?.role])

  return programIds
}
