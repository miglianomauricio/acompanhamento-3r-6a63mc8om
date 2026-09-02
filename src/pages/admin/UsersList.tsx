import { useEffect, useMemo, useState } from 'react'
import pb from '@/lib/pocketbase/client'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { UserCog } from 'lucide-react'

type ListUser = {
  id: string
  email: string
  name: string
  role: string
  created: string
}

export default function UsersList() {
  const [loginUsers, setLoginUsers] = useState<ListUser[]>([])
  const [participants, setParticipants] = useState<ListUser[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false

    async function load() {
      try {
        const [usersResult, participantsResult] = await Promise.all([
          pb.collection('users').getFullList<ListUser>({ sort: '-created' }),
          pb.collection('participants').getFullList<ListUser>({ sort: '-created' }),
        ])

        if (cancelled) return

        // União de users + participants, deduplicada por e-mail (minúsculas).
        const byEmail = new Map<string, ListUser>()

        for (const user of usersResult) {
          byEmail.set(user.email.toLowerCase(), user)
        }

        for (const participant of participantsResult) {
          const key = participant.email.toLowerCase()
          const existing = byEmail.get(key)

          if (existing) {
            // Mesma pessoa em ambas as coleções: mantém a conta de login
            // e enriquece com os dados que só existem em participants.
            byEmail.set(key, {
              ...existing,
              ...participant,
              email: existing.email,
              role: existing.role,
            })
          } else {
            byEmail.set(participant.email.toLowerCase(), participant)
          }
        }

        if (!cancelled) {
          setPeople(Array.from(byEmail.values()))
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Erro ao carregar usuários')
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    load()

    return () => {
      cancelled = true
    }
  }, [])

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase()
    if (!query) return people
    return people.filter(
      (p) =>
        p.name.toLowerCase().includes(query) ||
        p.email.toLowerCase().includes(query),
    )
  }, [people, search])

  if (error) return <p role="alert">{error}</p>
  if (loading) return <Skeleton className="h-64 w-full" />

  return (
    <ul>
      {filtered.map((person) => (
        <li key={person.id}>
          {person.name} — {person.email}
        </li>
      ))}
    </ul>
  )
}
