import pb from '@/lib/pocketbase/client'

export interface AppSettingRecord {
  id: string
  key: string
  value: string
  created: string
  updated: string
}

/**
 * Busca uma configuração por chave
 */
export async function getAppSetting(key: string): Promise<string | null> {
  try {
    const record = await pb
      .collection('app_settings')
      .getFirstListItem<AppSettingRecord>(`key = "${key}"`)
    return record.value
  } catch (err: any) {
    if (err?.status === 404) {
      return null
    }
    // Se a coleção ainda não existir ou outro erro silencioso
    return null
  }
}

/**
 * Salva ou atualiza uma configuração por chave
 */
export async function setAppSetting(key: string, value: string): Promise<AppSettingRecord> {
  try {
    const existing = await pb
      .collection('app_settings')
      .getFirstListItem<AppSettingRecord>(`key = "${key}"`)
    return await pb.collection('app_settings').update<AppSettingRecord>(existing.id, { value })
  } catch (err: any) {
    if (err?.status === 404) {
      return await pb.collection('app_settings').create<AppSettingRecord>({ key, value })
    }
    throw err
  }
}

/**
 * Obtém a projeção anual para um determinado ano (padrão: ano corrente)
 */
export async function getAnnualProjection(year = new Date().getFullYear()): Promise<number | null> {
  const raw = await getAppSetting(`financial_annual_projection_${year}`)
  if (!raw) return null
  const num = parseFloat(raw)
  return isNaN(num) ? null : num
}

/**
 * Salva a projeção anual para um determinado ano (padrão: ano corrente)
 */
export async function setAnnualProjection(
  amount: number,
  year = new Date().getFullYear(),
): Promise<void> {
  await setAppSetting(`financial_annual_projection_${year}`, String(amount))
}
