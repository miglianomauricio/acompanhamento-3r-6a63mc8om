export function displayProgramName(name: string): string {
  return name.toUpperCase().replace('METANOIA ', '').replace('JÁ É', 'DEVIR')
}

export function isMetanoiaProgram(name: string): boolean {
  const lower = name.toLowerCase()
  return (lower.includes('metanoia') && !lower.includes('liderança')) || lower === 'sing.'
}

export function isAltaPotenciaProgram(name?: string | null): boolean {
  if (!name) return false
  const lower = name.toLowerCase()
  return lower.includes('alta potência') || lower.includes('alta potencia')
}
