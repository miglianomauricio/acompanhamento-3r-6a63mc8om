import { useEffect, useState } from 'react'
import { useAuth } from '@/hooks/use-auth'
import { getCurrentParticipant } from '@/services/journey'
import { balancoState } from '@/services/balanco'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Alert, AlertDescription } from '@/components/ui/alert'
import BalancoLeaderConversation from '@/components/journey/BalancoLeaderConversation'
import { Users, MessageSquareQuote } from 'lucide-react'

interface DevolutivaBlockLite {
  type: string
  text?: string
  url?: string
  caption?: string
}

interface LeaderBalance {
  id: string
  challenge_text: string
  transformation_pretendida: string
  ciclo: string
  status: string
  link_token: string
  counts: { total: number; concluidas: number }
  minha_participacao: { id: string; status: string } | null
  devolutiva: { blocks: DevolutivaBlockLite[]; published_at: string } | null
}

export default function JourneyBalanco() {
  const { user } = useAuth()
  const [balances, setBalances] = useState<LeaderBalance[] | null>(null)
  const [participantName, setParticipantName] = useState('')
  const [companyName, setCompanyName] = useState('')
  const [error, setError] = useState('')
  const [activeId, setActiveId] = useState<string | null>(null)

  useEffect(() => {
    let alive = true
    ;(async () => {
      try {
        const participant = await getCurrentParticipant(user?.id, user?.email)
        if (!alive) return
        if (participant) {
          setParticipantName(participant.name || '')
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          setCompanyName(participant.expand?.company_id?.name || (participant as any).company || '')
        }
        const res = await balancoState({})
        if (!alive) return
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const list = ((res as any)?.balances || []) as LeaderBalance[]
        setBalances(list)
        const open = list.find((b) => b.status === 'coleta_em_andamento')
        if (open) setActiveId(open.id)
      } catch {
        if (alive) setError('Não foi possível carregar o Balanço do Desafio.')
      }
    })()
    return () => {
      alive = false
    }
  }, [user?.id, user?.email])

  if (error) {
    return (
      <Alert variant="destructive">
        <AlertDescription>{error}</AlertDescription>
      </Alert>
    )
  }

  if (!balances) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-48 w-full" />
      </div>
    )
  }

  if (balances.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Balanço do Desafio</CardTitle>
          <CardDescription>
            {participantName
              ? `${participantName}, ainda não há um Balanço do Desafio aberto para a sua empresa.`
              : 'Ainda não há um Balanço do Desafio aberto para a sua empresa.'}
          </CardDescription>
        </CardHeader>
      </Card>
    )
  }

  return (
    <div className="space-y-4">
      {balances.map((b) => (
        <Card key={b.id}>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="text-base">Desafio do ciclo</CardTitle>
              <Badge variant="outline">
                {b.status === 'coleta_em_andamento'
                  ? 'Coleta em andamento'
                  : b.status === 'devolutiva_publicada'
                    ? 'Devolutiva publicada'
                    : 'Em análise pela Metanoia'}
              </Badge>
            </div>
            <CardDescription className="text-sm font-medium text-foreground">
              "{b.challenge_text}"
            </CardDescription>
            {b.transformation_pretendida ? (
              <CardDescription className="text-xs">{b.transformation_pretendida}</CardDescription>
            ) : null}
          </CardHeader>
          <CardContent className="space-y-3">
            {b.status === 'coleta_em_andamento' ? (
              <>
                {activeId === b.id ? (
                  <BalancoLeaderConversation
                    balanceId={b.id}
                    challengeText={b.challenge_text}
                    transformation={b.transformation_pretendida}
                    company={companyName || 'Sua empresa'}
                  />
                ) : (
                  <button
                    className="text-sm font-medium text-primary underline-offset-4 hover:underline"
                    onClick={() => setActiveId(b.id)}
                  >
                    Abrir minha avaliação
                  </button>
                )}
                {/* Convite aos colaboradores: link copiável */}
                <InviteCollaboratorsBox linkToken={b.link_token} />
              </>
            ) : b.status === 'devolutiva_publicada' && b.devolutiva ? (
              <div className="space-y-3">
                <p className="flex items-center gap-2 text-sm font-medium">
                  <MessageSquareQuote className="h-4 w-4" /> Devolutiva da Metanoia
                </p>
                <DevolutivaView blocks={b.devolutiva.blocks} />
              </div>
            ) : (
              <p className="text-sm text-muted-foreground flex items-center gap-2">
                <Users className="h-4 w-4" /> Em análise pela Metanoia — a devolutiva será publicada
                aqui.
              </p>
            )}
            {/* Andamento por CONTAGEM APENAS */}
            <p className="text-xs text-muted-foreground">
              Participações: {b.counts.total} · concluídas: {b.counts.concluidas}
            </p>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}

function InviteCollaboratorsBox({ linkToken }: { linkToken: string }) {
  const [copied, setCopied] = useState(false)
  const link =
    linkToken && typeof window !== 'undefined'
      ? `${window.location.origin}/balanco/${linkToken}`
      : ''

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2500)
    } catch {
      // fallback silencioso
    }
  }

  if (!link) return null
  return (
    <div className="rounded-md border bg-muted/40 p-3">
      <p className="text-sm font-medium">Convidar colaboradores</p>
      <p className="mt-1 text-xs text-muted-foreground">
        Compartilhe o link abaixo com os colaboradores da empresa. Eles respondem sem cadastro, pelo
        celular.
      </p>
      <div className="mt-2 flex items-center gap-2">
        <code className="flex-1 truncate rounded bg-background px-2 py-1 text-xs">{link}</code>
        <button
          onClick={copy}
          className="text-xs font-medium text-primary underline-offset-4 hover:underline"
        >
          {copied ? 'Copiado!' : 'Copiar'}
        </button>
      </div>
    </div>
  )
}

function DevolutivaView({ blocks }: { blocks: DevolutivaBlockLite[] }) {
  if (!blocks || blocks.length === 0) {
    return <p className="text-sm text-muted-foreground">A devolutiva publicada está vazia.</p>
  }
  return (
    <div className="space-y-2 rounded-md border p-3">
      {blocks.map((block, i) => {
        if (block.type === 'titulo')
          return (
            <h3 key={i} className="text-lg font-semibold">
              {block.text}
            </h3>
          )
        if (block.type === 'subtitulo')
          return (
            <h4 key={i} className="text-sm font-semibold">
              {block.text}
            </h4>
          )
        if (block.type === 'negrito')
          return (
            <p key={i} className="font-semibold">
              {block.text}
            </p>
          )
        if (block.type === 'imagem')
          return (
            <figure key={i}>
              <img
                src={block.url}
                alt={block.caption || ''}
                className="max-h-72 rounded-md object-contain"
              />
              {block.caption ? (
                <figcaption className="text-xs text-muted-foreground">{block.caption}</figcaption>
              ) : null}
            </figure>
          )
        if (block.type === 'grafico')
          return (
            <div
              key={i}
              className="rounded-lg border bg-card p-3 my-2 text-card-foreground shadow-sm"
            >
              <div className="flex items-center gap-2 mb-1">
                <span className="text-xs font-semibold uppercase tracking-wider text-primary">
                  Gráfico da Consolidação
                </span>
              </div>
              <p className="text-sm font-medium">{block.text}</p>
            </div>
          )
        return (
          <p key={i} className="text-sm whitespace-pre-line">
            {block.text}
          </p>
        )
      })}
    </div>
  )
}
