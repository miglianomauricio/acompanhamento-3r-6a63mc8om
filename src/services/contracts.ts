import pb from '@/lib/pocketbase/client'

export interface ContractRecord {
  id: string
  company_id: string
  title?: string
  total_amount?: number
  installments_count?: number
  start_date?: string
  notes?: string
  created?: string
  updated?: string
  expand?: {
    company_id?: {
      id: string
      name: string
      [key: string]: any
    }
  }
}

export type InstallmentStatus = 'pago' | 'pendente' | 'vencido'

export interface ContractInstallmentRecord {
  id: string
  contract_id: string
  installment_number: number
  amount: number
  due_date: string
  status: InstallmentStatus
  paid_date?: string
  payment_method?: string
  notes?: string
  created?: string
  updated?: string
  expand?: {
    contract_id?: ContractRecord
  }
}

export interface ContractWithInstallments extends ContractRecord {
  installments: ContractInstallmentRecord[]
  metrics: {
    totalContracted: number
    totalPaid: number
    totalPending: number
    totalOverdue: number
    paidCount: number
    pendingCount: number
    overdueCount: number
  }
}

export interface FinancialOverviewSummary {
  totalContracted: number
  totalPaid: number
  totalPending: number
  totalOverdue: number
  paidCurrentYear: number
  currentYear: number
  upcomingInstallments: (ContractInstallmentRecord & {
    companyName?: string
    contractTitle?: string
  })[]
  overdueInstallments: (ContractInstallmentRecord & {
    companyName?: string
    contractTitle?: string
  })[]
}

/**
 * Calcula se a parcela está efetivamente vencida com base na data de hoje
 */
export function getEffectiveInstallmentStatus(installment: {
  status: InstallmentStatus
  due_date: string
}): InstallmentStatus {
  if (installment.status === 'pago') return 'pago'
  if (!installment.due_date) return installment.status

  const dueDate = installment.due_date.slice(0, 10)
  const today = new Date().toISOString().slice(0, 10)
  if (dueDate < today) {
    return 'vencido'
  }
  return 'pendente'
}

/**
 * Busca todos os contratos de uma obra
 */
export const getContractsByCompany = async (companyId: string): Promise<ContractRecord[]> => {
  return await pb.collection('contracts').getFullList<ContractRecord>({
    filter: `company_id = "${companyId}"`,
    sort: '-created',
  })
}

/**
 * Busca todas as parcelas de um contrato
 */
export const getInstallmentsByContract = async (
  contractId: string,
): Promise<ContractInstallmentRecord[]> => {
  return await pb.collection('contract_installments').getFullList<ContractInstallmentRecord>({
    filter: `contract_id = "${contractId}"`,
    sort: 'installment_number',
  })
}

/**
 * Busca contratos da obra com parcelas agregadas e métricas financeiras
 */
export const getContractsWithInstallmentsByCompany = async (
  companyId: string,
): Promise<ContractWithInstallments[]> => {
  const contracts = await getContractsByCompany(companyId)
  if (contracts.length === 0) return []

  const contractIds = contracts.map((c) => c.id)
  // PocketBase filtro com OR ou busca geral filtrada por lista de IDs
  const allInstallments = await pb
    .collection('contract_installments')
    .getFullList<ContractInstallmentRecord>({
      sort: 'installment_number',
    })

  const installmentsByContract = new Map<string, ContractInstallmentRecord[]>()
  for (const inst of allInstallments) {
    if (contractIds.includes(inst.contract_id)) {
      const arr = installmentsByContract.get(inst.contract_id) || []
      arr.push(inst)
      installmentsByContract.set(inst.contract_id, arr)
    }
  }

  return contracts.map((c) => {
    const installments = (installmentsByContract.get(c.id) || []).sort(
      (a, b) => a.installment_number - b.installment_number,
    )

    let totalPaid = 0
    let totalPending = 0
    let totalOverdue = 0
    let paidCount = 0
    let pendingCount = 0
    let overdueCount = 0

    installments.forEach((inst) => {
      const effStatus = getEffectiveInstallmentStatus(inst)
      const amt = Number(inst.amount) || 0
      if (effStatus === 'pago') {
        totalPaid += amt
        paidCount++
      } else if (effStatus === 'vencido') {
        totalOverdue += amt
        overdueCount++
      } else {
        totalPending += amt
        pendingCount++
      }
    })

    const totalContracted = Number(c.total_amount) || totalPaid + totalPending + totalOverdue

    return {
      ...c,
      installments,
      metrics: {
        totalContracted,
        totalPaid,
        totalPending,
        totalOverdue,
        paidCount,
        pendingCount,
        overdueCount,
      },
    }
  })
}

/**
 * Criação de contrato com geração automática inicial de parcelas mensais
 */
export interface CreateContractParams {
  company_id: string
  title?: string
  total_amount: number
  installments_count: number
  start_date?: string
  notes?: string
  customInstallments?: {
    installment_number: number
    amount: number
    due_date: string
  }[]
}

export const createContractWithInstallments = async (
  params: CreateContractParams,
): Promise<ContractRecord> => {
  const contract = await pb.collection('contracts').create<ContractRecord>({
    company_id: params.company_id,
    title: params.title || `Contrato - ${new Date().toLocaleDateString('pt-BR')}`,
    total_amount: params.total_amount,
    installments_count: params.installments_count,
    start_date: params.start_date || undefined,
    notes: params.notes || '',
  })

  // Gerar parcelas
  const count = Math.max(1, params.installments_count || 1)
  const total = Number(params.total_amount) || 0
  const installmentAmount = Math.round((total / count) * 100) / 100
  // Para ajustar eventuais dízimas na última parcela:
  const lastInstallmentAmount = Math.round((total - installmentAmount * (count - 1)) * 100) / 100

  const startDate = params.start_date ? new Date(params.start_date + 'T12:00:00Z') : new Date()

  const installmentsToCreate =
    params.customInstallments && params.customInstallments.length === count
      ? params.customInstallments
      : Array.from({ length: count }).map((_, idx) => {
          const dueDate = new Date(startDate)
          dueDate.setMonth(dueDate.getMonth() + idx)
          const isLast = idx === count - 1
          return {
            installment_number: idx + 1,
            amount: isLast ? lastInstallmentAmount : installmentAmount,
            due_date: dueDate.toISOString().slice(0, 10),
          }
        })

  for (const item of installmentsToCreate) {
    await pb.collection('contract_installments').create({
      contract_id: contract.id,
      installment_number: item.installment_number,
      amount: item.amount,
      due_date: item.due_date,
      status: 'pendente',
    })
  }

  return contract
}

/**
 * Atualizar contrato
 */
export const updateContract = async (
  id: string,
  data: Partial<
    Pick<ContractRecord, 'title' | 'total_amount' | 'installments_count' | 'start_date' | 'notes'>
  >,
): Promise<ContractRecord> => {
  return await pb.collection('contracts').update<ContractRecord>(id, data)
}

/**
 * Excluir contrato (PocketBase fará cascade delete das parcelas devido a cascadeDelete: true)
 */
export const deleteContract = async (id: string): Promise<boolean> => {
  return await pb.collection('contracts').delete(id)
}

/**
 * Atualizar uma parcela (ex: marcar paga / pendente, data, forma de pagamento, valor, vencimento)
 */
export const updateInstallment = async (
  installmentId: string,
  data: Partial<
    Pick<
      ContractInstallmentRecord,
      'amount' | 'due_date' | 'status' | 'paid_date' | 'payment_method' | 'notes'
    >
  >,
): Promise<ContractInstallmentRecord> => {
  return await pb
    .collection('contract_installments')
    .update<ContractInstallmentRecord>(installmentId, data)
}

/**
 * Marca uma parcela como paga com registro manual
 */
export const markInstallmentAsPaid = async (
  installmentId: string,
  paidDate?: string,
  paymentMethod?: string,
): Promise<ContractInstallmentRecord> => {
  const today = new Date().toISOString().slice(0, 10)
  return await pb
    .collection('contract_installments')
    .update<ContractInstallmentRecord>(installmentId, {
      status: 'pago',
      paid_date: paidDate || today,
      payment_method: paymentMethod || 'Transferência / PIX',
    })
}

/**
 * Desfaz o pagamento de uma parcela (volta para pendente ou vencido)
 */
export const unmarkInstallmentAsPaid = async (
  installmentId: string,
  dueDate: string,
): Promise<ContractInstallmentRecord> => {
  const today = new Date().toISOString().slice(0, 10)
  const isOverdue = dueDate && dueDate.slice(0, 10) < today
  return await pb
    .collection('contract_installments')
    .update<ContractInstallmentRecord>(installmentId, {
      status: isOverdue ? 'vencido' : 'pendente',
      paid_date: '',
      payment_method: '',
    })
}

/**
 * Resumo global de recebíveis para o Dashboard / Visão Geral
 */
export const getFinancialOverview = async (): Promise<FinancialOverviewSummary> => {
  const [contracts, installments, companies] = await Promise.all([
    pb.collection('contracts').getFullList<ContractRecord>({ sort: '-created' }),
    pb
      .collection('contract_installments')
      .getFullList<ContractInstallmentRecord>({ sort: 'due_date' }),
    pb.collection('companies').getFullList<{ id: string; name: string }>({ fields: 'id,name' }),
  ])

  const companyMap = new Map<string, string>()
  companies.forEach((c) => companyMap.set(c.id, c.name))

  const contractMap = new Map<string, ContractRecord>()
  contracts.forEach((c) => contractMap.set(c.id, c))

  let totalPaid = 0
  let totalPending = 0
  let totalOverdue = 0
  let paidCurrentYear = 0
  const currentYear = new Date().getFullYear()

  const enrichedInstallments: (ContractInstallmentRecord & {
    companyName?: string
    contractTitle?: string
    effectiveStatus: InstallmentStatus
  })[] = []

  for (const inst of installments) {
    const effStatus = getEffectiveInstallmentStatus(inst)
    const amt = Number(inst.amount) || 0
    if (effStatus === 'pago') {
      totalPaid += amt
      // Verificar se o pagamento (paid_date ou due_date) pertence ao ano corrente
      const paymentDate = inst.paid_date || inst.due_date
      if (paymentDate && paymentDate.startsWith(String(currentYear))) {
        paidCurrentYear += amt
      }
    } else if (effStatus === 'vencido') {
      totalOverdue += amt
    } else {
      totalPending += amt
    }

    const parentContract = contractMap.get(inst.contract_id)
    const companyName = parentContract
      ? companyMap.get(parentContract.company_id) || 'Obra'
      : 'Obra'

    enrichedInstallments.push({
      ...inst,
      effectiveStatus: effStatus,
      companyName,
      contractTitle: parentContract?.title || `Contrato #${inst.installment_number}`,
    })
  }

  // Total contratado a partir dos contratos ou soma das parcelas
  const totalFromContracts = contracts.reduce((acc, c) => acc + (Number(c.total_amount) || 0), 0)
  const totalContracted =
    totalFromContracts > 0 ? totalFromContracts : totalPaid + totalPending + totalOverdue

  // Próximas parcelas a vencer (status pendente, ordenadas por vencimento asc)
  const upcomingInstallments = enrichedInstallments
    .filter((i) => i.effectiveStatus === 'pendente')
    .sort((a, b) => a.due_date.localeCompare(b.due_date))
    .slice(0, 5)

  // Parcelas vencidas (status vencido, ordenadas da mais atrasada para a mais recente)
  const overdueInstallments = enrichedInstallments
    .filter((i) => i.effectiveStatus === 'vencido')
    .sort((a, b) => a.due_date.localeCompare(b.due_date))
    .slice(0, 5)

  return {
    totalContracted,
    totalPaid,
    totalPending,
    totalOverdue,
    paidCurrentYear,
    currentYear,
    upcomingInstallments,
    overdueInstallments,
  }
}
