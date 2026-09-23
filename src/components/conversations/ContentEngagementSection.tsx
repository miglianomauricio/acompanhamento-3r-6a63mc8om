import { useEffect, useState } from 'react'
import pb from '@/lib/pocketbase/client'
import { Card } from '@/components/ui/card'
import { BookOpen, CheckCircle, Eye, Users, UserX } from 'lucide-react'

export interface ContentEngagementMetrics {
  totalProvided: number
  accessRate: number // % (0 a 100)
  totalAccesses: number
  last30DaysAccesses: number
  engagedClientsRate: number // % (0 a 100)
  engagedClientsCount: number
  activeClientsCount: number
}

export interface TopContentItem {
  id: string
  title: string
  accessCount: number
  category?: string
}

export interface InactiveParticipantItem {
  id: string
  name: string
  company?: string
  educatorName: string
}

export function ContentEngagementSection() {
  const [loading, setLoading] = useState(true)
  const [metrics, setMetrics] = useState<ContentEngagementMetrics>({
    totalProvided: 0,
    accessRate: 0,
    totalAccesses: 0,
    last30DaysAccesses: 0,
    engagedClientsRate: 0,
    engagedClientsCount: 0,
    activeClientsCount: 0,
  })
  const [topContents, setTopContents] = useState<TopContentItem[]>([])
  const [unaccessedParticipants, setUnaccessedParticipants] = useState<InactiveParticipantItem[]>(
    [],
  )

  useEffect(() => {
    let cancelled = false

    async function loadEngagementData() {
      setLoading(true)
      try {
        const [providedRecords, accessRecords, activeParticipants, allContents, allUsers] =
          await Promise.all([
            // 1. participant_deepen_contents
            pb
              .collection('participant_deepen_contents')
              .getFullList({
                fields: 'id,participant_id,content_id,created',
              })
              .catch(() => []),
            // 2. content_access
            pb
              .collection('content_access')
              .getFullList({
                fields: 'id,participant_id,content_id,accessed_at,created',
              })
              .catch(() => []),
            // 3. participants ativos
            pb
              .collection('participants')
              .getFullList({
                filter: "status = 'ativo'",
                fields: 'id,name,company,educador_id,status',
                expand: 'educador_id',
              })
              .catch(() => []),
            // 4. contents
            pb
              .collection('contents')
              .getFullList({
                fields: 'id,title,category',
              })
              .catch(() => []),
            // 5. users (para mapear nome do educador com garantia de fallback)
            pb
              .collection('users')
              .getFullList({
                fields: 'id,name,email',
              })
              .catch(() => []),
          ])

        if (cancelled) return

        // Map de users por ID
        const usersMap = new Map<string, string>()
        allUsers.forEach((u: any) => {
          usersMap.set(u.id, u.name || u.email || 'Educador')
        })

        // Map de contents por ID
        const contentsMap = new Map<string, { title: string; category?: string }>()
        allContents.forEach((c: any) => {
          contentsMap.set(c.id, { title: c.title || 'Conteúdo sem título', category: c.category })
        })

        // 1. Total de vínculos disponibilizados
        const totalProvided = providedRecords.length

        // Conjunto de content_ids com ao menos 1 registro em content_access
        const accessedContentIds = new Set<string>()
        const thirtyDaysAgo = new Date()
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30)
        const thirtyDaysAgoMs = thirtyDaysAgo.getTime()

        let totalAccesses = accessRecords.length
        let last30DaysAccesses = 0

        // Contagem de acessos por content_id para o Top 5
        const accessCountByContent = new Map<string, number>()
        // Participantes ativos com acesso nos últimos 30 dias
        const recentAccessedParticipants = new Set<string>()
        // Todos os participantes com ao menos 1 acesso na história
        const allAccessedParticipants = new Set<string>()

        accessRecords.forEach((acc: any) => {
          if (acc.content_id) {
            accessedContentIds.add(acc.content_id)
            accessCountByContent.set(
              acc.content_id,
              (accessCountByContent.get(acc.content_id) || 0) + 1,
            )
          }

          const rawDate = acc.accessed_at || acc.created
          const dateMs = rawDate ? new Date(rawDate).getTime() : 0
          if (dateMs >= thirtyDaysAgoMs) {
            last30DaysAccesses++
            if (acc.participant_id) {
              recentAccessedParticipants.add(acc.participant_id)
            }
          }

          if (acc.participant_id) {
            allAccessedParticipants.add(acc.participant_id)
          }
        })

        // Taxa de acesso: % dos conteúdos disponibilizados que têm ao menos 1 registro em content_access
        // Cada vínculo em participant_deepen_contents aponta para um content_id.
        // Um vínculo é considerado acessado se o content_id tiver pelo menos 1 registro em content_access
        let accessedProvidedCount = 0
        providedRecords.forEach((p: any) => {
          if (accessedContentIds.has(p.content_id)) {
            accessedProvidedCount++
          }
        })
        const accessRate =
          totalProvided > 0 ? Math.round((accessedProvidedCount / totalProvided) * 100) : 0

        // Clientes engajados: % de participants ativos com >= 1 acesso em content_access nos últimos 30 dias
        const activeParticipantsCount = activeParticipants.length
        let engagedActiveCount = 0
        activeParticipants.forEach((part: any) => {
          if (recentAccessedParticipants.has(part.id)) {
            engagedActiveCount++
          }
        })
        const engagedClientsRate =
          activeParticipantsCount > 0
            ? Math.round((engagedActiveCount / activeParticipantsCount) * 100)
            : 0

        setMetrics({
          totalProvided,
          accessRate,
          totalAccesses,
          last30DaysAccesses,
          engagedClientsRate,
          engagedClientsCount: engagedActiveCount,
          activeClientsCount: activeParticipantsCount,
        })

        // Top 5 conteúdos mais acessados
        const sortedContents: TopContentItem[] = Array.from(accessCountByContent.entries())
          .map(([cId, count]) => {
            const meta = contentsMap.get(cId)
            return {
              id: cId,
              title: meta?.title || 'Conteúdo não identificado',
              category: meta?.category,
              accessCount: count,
            }
          })
          .sort((a, b) => b.accessCount - a.accessCount)
          .slice(0, 5)

        setTopContents(sortedContents)

        // Clientes ativos sem nenhum acesso registrado em content_access
        const noAccessList: InactiveParticipantItem[] = activeParticipants
          .filter((part: any) => !allAccessedParticipants.has(part.id))
          .map((part: any) => {
            const educatorName =
              part.expand?.educador_id?.name ||
              (part.educador_id ? usersMap.get(part.educador_id) : '') ||
              'Não atribuído'

            return {
              id: part.id,
              name: part.name || 'Cliente sem nome',
              company: part.company,
              educatorName,
            }
          })

        setUnaccessedParticipants(noAccessList)
      } catch (err) {
        console.error('Erro ao calcular indicadores de engajamento de conteúdos:', err)
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    loadEngagementData()

    return () => {
      cancelled = true
    }
  }, [])

  return (
    <div className="space-y-6 pt-2">
      {/* 4 Cartões de Indicadores de Engajamento */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Conteúdos disponibilizados */}
        <div className="bg-white rounded-3xl border border-stone-200/90 shadow-2xs p-5 sm:p-6 flex flex-col justify-between space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-stone-500">
              Conteúdos disponibilizados
            </span>
            <div className="w-9 h-9 rounded-full bg-stone-100 text-stone-700 flex items-center justify-center shrink-0">
              <BookOpen className="w-4 h-4" />
            </div>
          </div>
          <div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-3xl sm:text-4xl font-serif font-bold text-stone-900">
                {loading ? '—' : metrics.totalProvided}
              </span>
              <span className="text-xs text-stone-500 font-medium">recomendações</span>
            </div>
            <p className="text-xs text-stone-500 mt-1">
              Vínculos ativos recomendados por educadores
            </p>
          </div>
        </div>

        {/* Card 2: Taxa de acesso */}
        <div className="bg-white rounded-3xl border border-stone-200/90 shadow-2xs p-5 sm:p-6 flex flex-col justify-between space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-stone-500">
              Taxa de acesso
            </span>
            <div className="w-9 h-9 rounded-full bg-emerald-50 text-[#004538] flex items-center justify-center shrink-0">
              <CheckCircle className="w-4 h-4" />
            </div>
          </div>
          <div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-3xl sm:text-4xl font-serif font-bold text-[#004538]">
                {loading ? '—' : `${metrics.accessRate}%`}
              </span>
            </div>
            <p className="text-xs text-[#004538]/80 mt-1">
              Dos conteúdos disponibilizados tiveram acessos
            </p>
          </div>
        </div>

        {/* Card 3: Acessos totais */}
        <div className="bg-white rounded-3xl border border-stone-200/90 shadow-2xs p-5 sm:p-6 flex flex-col justify-between space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-stone-500">
              Acessos totais
            </span>
            <div className="w-9 h-9 rounded-full bg-sky-50 text-sky-700 flex items-center justify-center shrink-0">
              <Eye className="w-4 h-4" />
            </div>
          </div>
          <div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-3xl sm:text-4xl font-serif font-bold text-stone-900">
                {loading ? '—' : metrics.totalAccesses}
              </span>
              <span className="text-xs text-stone-500 font-medium">registros</span>
            </div>
            <p className="text-xs text-stone-500 mt-1">
              <strong className="text-sky-800 font-semibold">{metrics.last30DaysAccesses}</strong>{' '}
              nos últimos 30 dias
            </p>
          </div>
        </div>

        {/* Card 4: Clientes engajados */}
        <div className="bg-white rounded-3xl border border-stone-200/90 shadow-2xs p-5 sm:p-6 flex flex-col justify-between space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-stone-500">
              Clientes engajados
            </span>
            <div className="w-9 h-9 rounded-full bg-amber-50 text-[#D76B00] flex items-center justify-center shrink-0">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-3xl sm:text-4xl font-serif font-bold text-[#D76B00]">
                {loading ? '—' : `${metrics.engagedClientsRate}%`}
              </span>
            </div>
            <p className="text-xs text-[#D76B00] mt-1">
              {metrics.engagedClientsCount} de {metrics.activeClientsCount} ativos com acesso
              recente (30d)
            </p>
          </div>
        </div>
      </div>

      {/* 2 Listas Curtas: Conteúdos mais acessados & Sem acesso */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Lista 1: Conteúdos mais acessados */}
        <Card className="bg-white rounded-3xl border border-stone-200/90 shadow-2xs p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between border-b pb-3">
            <div>
              <h3 className="font-serif font-bold text-base text-stone-900">
                Conteúdos mais acessados
              </h3>
              <p className="text-xs text-stone-500">Top 5 conteúdos por número de acessos</p>
            </div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-stone-400 font-mono">
              Top 5
            </span>
          </div>

          {loading ? (
            <div className="py-8 text-center text-xs text-stone-400">
              Carregando conteúdos mais acessados...
            </div>
          ) : topContents.length === 0 ? (
            <div className="py-8 text-center text-xs text-stone-400 bg-stone-50/60 rounded-xl border border-dashed">
              Nenhum acesso registrado ainda.
            </div>
          ) : (
            <div className="space-y-2.5">
              {topContents.map((item, idx) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-stone-50/70 hover:bg-stone-50 transition-colors border border-stone-100"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-6 h-6 rounded-full bg-white border border-stone-200 flex items-center justify-center text-xs font-serif font-bold text-stone-700 shrink-0">
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-stone-900 truncate">{item.title}</p>
                      {item.category && (
                        <span className="text-[11px] uppercase tracking-wider text-stone-500 font-mono">
                          {item.category}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-white border border-stone-200 text-stone-800">
                      {item.accessCount} {item.accessCount === 1 ? 'acesso' : 'acessos'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Lista 2: Sem acesso */}
        <Card className="bg-white rounded-3xl border border-stone-200/90 shadow-2xs p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between border-b pb-3">
            <div>
              <h3 className="font-serif font-bold text-base text-stone-900">Sem acesso</h3>
              <p className="text-xs text-stone-500">Clientes ativos sem nenhum acesso registrado</p>
            </div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-amber-700 font-mono bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
              {unaccessedParticipants.length}{' '}
              {unaccessedParticipants.length === 1 ? 'cliente' : 'clientes'}
            </span>
          </div>

          {loading ? (
            <div className="py-8 text-center text-xs text-stone-400">
              Carregando clientes sem acesso...
            </div>
          ) : unaccessedParticipants.length === 0 ? (
            <div className="py-8 text-center text-xs text-stone-400 bg-stone-50/60 rounded-xl border border-dashed">
              Nenhum acesso registrado ainda.
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[300px] overflow-y-auto pr-1">
              {unaccessedParticipants.map((part) => (
                <div
                  key={part.id}
                  className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-stone-50/70 hover:bg-stone-50 transition-colors border border-stone-100"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-7 h-7 rounded-full bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
                      <UserX className="w-3.5 h-3.5" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-stone-900 truncate">{part.name}</p>
                      {part.company && (
                        <p className="text-xs text-stone-500 truncate">{part.company}</p>
                      )}
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <span className="text-xs text-stone-600 block">
                      Educador: <strong className="text-stone-800">{part.educatorName}</strong>
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  )
}
