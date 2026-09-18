import pb from '@/lib/pocketbase/client'

export interface CompanyRecord {
  id: string
  name: string
  contact?: string
  notes?: string
  razao_social?: string
  cnpj?: string
  billing_address?: string
  financial_contact_name?: string
  financial_contact_email?: string
  financial_contact_phone?: string
  payment_terms?: string
  created?: string
  updated?: string
}

export interface CompanyMemberMetrics {
  participantId: string
  name: string
  role?: string
  email?: string
  avatar?: string
  status?: string
  stage?: string
  programName?: string
  conversationsCount: number
  discoveriesCount: number
  contentsAccessedCount: number
  contentsTotalAvailable: number
  contentsPercentage: number | null
}

export const getCompanies = async (): Promise<CompanyRecord[]> => {
  return await pb.collection('companies').getFullList<CompanyRecord>({
    sort: 'name',
  })
}

export const getCompany = async (id: string): Promise<CompanyRecord> => {
  return await pb.collection('companies').getOne<CompanyRecord>(id)
}

export const createCompany = async (data: {
  name: string
  contact?: string
  notes?: string
  razao_social?: string
  cnpj?: string
  billing_address?: string
  financial_contact_name?: string
  financial_contact_email?: string
  financial_contact_phone?: string
  payment_terms?: string
}): Promise<CompanyRecord> => {
  return await pb.collection('companies').create<CompanyRecord>(data)
}

export const updateCompany = async (
  id: string,
  data: {
    name?: string
    contact?: string
    notes?: string
    razao_social?: string
    cnpj?: string
    billing_address?: string
    financial_contact_name?: string
    financial_contact_email?: string
    financial_contact_phone?: string
    payment_terms?: string
  },
): Promise<CompanyRecord> => {
  return await pb.collection('companies').update<CompanyRecord>(id, data)
}

export const deleteCompany = async (id: string): Promise<boolean> => {
  return await pb.collection('companies').delete(id)
}

/**
 * Carrega todos os membros da empresa com indicadores calculados lado a lado:
 * - Conversas realizadas (status = 'realizada')
 * - Descobertas registradas (discoveries)
 * - Estágio / progresso da jornada (stage ou status)
 * - % e contagem de conteúdos acessados (content_access)
 */
export const getCompanyMembersWithMetrics = async (
  companyId: string,
  companyName?: string,
): Promise<CompanyMemberMetrics[]> => {
  if (!companyId && !companyName) return []

  // 1. Buscar participantes associados a esta empresa (por company_id ou pelo nome de fallback)
  const filter = companyId
    ? `company_id = "${companyId}"${companyName ? ` || company = "${companyName.replace(/"/g, '\\"')}"` : ''}`
    : `company = "${companyName!.replace(/"/g, '\\"')}"`

  const participants = await pb.collection('participants').getFullList({
    filter,
    sort: 'name',
    expand: 'program_id,educador_id',
  })

  if (participants.length === 0) return []

  const participantIds = participants.map((p) => p.id)

  // 2. Buscar conversas realizadas desses participantes
  // PocketBase filtro: participant_id in (id1, id2, ...) ou buscar e filtrar em memória
  // Como são dezenas de membros no máximo por empresa, buscar conversas realizadas
  const [conversations, discoveries, contentAccesses, allContents] = await Promise.all([
    pb
      .collection('conversations')
      .getFullList({
        filter: "status = 'realizada'",
        sort: '-date',
      })
      .catch(() => []),
    pb
      .collection('discoveries')
      .getFullList({
        sort: '-created',
      })
      .catch(() => []),
    pb
      .collection('content_access')
      .getFullList({
        sort: '-accessed_at',
      })
      .catch(() => []),
    pb
      .collection('contents')
      .getFullList({
        sort: 'title',
      })
      .catch(() => []),
  ])

  // Indexar contagens por participant_id
  const convCountMap = new Map<string, number>()
  for (const c of conversations) {
    if (participantIds.includes(c.participant_id)) {
      convCountMap.set(c.participant_id, (convCountMap.get(c.participant_id) || 0) + 1)
    }
  }

  const discCountMap = new Map<string, number>()
  for (const d of discoveries) {
    if (participantIds.includes(d.participant_id)) {
      discCountMap.set(d.participant_id, (discCountMap.get(d.participant_id) || 0) + 1)
    }
  }

  // Conjunto de conteúdos acessados por participante
  const accessedMap = new Map<string, Set<string>>()
  for (const ca of contentAccesses) {
    if (participantIds.includes(ca.participant_id)) {
      const set = accessedMap.get(ca.participant_id) || new Set<string>()
      if (ca.content_id) set.add(ca.content_id)
      accessedMap.set(ca.participant_id, set)
    }
  }

  return participants.map((p) => {
    const progId = p.program_id
    const relevantContents = progId
      ? allContents.filter((c: any) => !c.program_id || c.program_id === progId)
      : allContents

    const userAccessedSet = accessedMap.get(p.id) || new Set<string>()
    const totalAvailable = relevantContents.length
    const accessedCount = userAccessedSet.size
    const percentage =
      totalAvailable > 0 ? Math.round((accessedCount / totalAvailable) * 100) : null

    return {
      participantId: p.id,
      name: p.name,
      role: p.role,
      email: p.email,
      avatar: p.avatar,
      status: p.status,
      stage: p.stage,
      programName: (p.expand?.program_id as any)?.name,
      conversationsCount: convCountMap.get(p.id) || 0,
      discoveriesCount: discCountMap.get(p.id) || 0,
      contentsAccessedCount: accessedCount,
      contentsTotalAvailable: totalAvailable,
      contentsPercentage: percentage,
    }
  })
}
