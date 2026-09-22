import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import {
  CheckCircle2,
  Clock,
  AlertCircle,
  Building2,
  Calendar,
  ChevronRight,
  TrendingUp,
  Pencil,
  Loader2,
} from 'lucide-react'
import { formatCurrencyBRL, formatDateBR } from '@/lib/fiscal-utils'
import type { FinancialOverviewSummary } from '@/services/contracts'
import { getAnnualProjection, setAnnualProjection } from '@/services/app-settings'
import { useToast } from '@/hooks/use-toast'

interface FinancialReceivablesOverviewProps {
  data: FinancialOverviewSummary | null
  loading: boolean
  isAdmin?: boolean
}

export function FinancialReceivablesOverview({
  data,
  loading,
  isAdmin = false,
}: FinancialReceivablesOverviewProps) {
  const { toast } = useToast()
  const currentYear = data?.currentYear || new Date().getFullYear()

  const [annualProjection, setAnnualProjectionState] = useState<number | null>(null)
  const [loadingProjection, setLoadingProjection] = useState(true)
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [inputProjection, setInputProjection] = useState('')
  const [savingProjection, setSavingProjection] = useState(false)

  // Carregar projeção anual do backend
  useEffect(() => {
    let isMounted = true
    const loadProjection = async () => {
      try {
        const val = await getAnnualProjection(currentYear)
        if (isMounted) {
          setAnnualProjectionState(val)
        }
      } catch (err) {
        console.error('Erro ao carregar projeção anual:', err)
      } finally {
        if (isMounted) {
          setLoadingProjection(false)
        }
      }
    }
    loadProjection()
    return () => {
      isMounted = false
    }
  }, [currentYear])

  const handleOpenDialog = () => {
    setInputProjection(annualProjection !== null ? String(annualProjection) : '')
    setIsDialogOpen(true)
  }

  const handleSaveProjection = async (e?: React.FormEvent) => {
    if (e) e.preventDefault()
    if (!isAdmin) return

    const parsed = parseFloat(inputProjection.replace(/\./g, '').replace(',', '.'))
    if (isNaN(parsed) || parsed < 0) {
      toast({
        title: 'Valor inválido',
        description: 'Informe um valor numérico válido para a projeção anual.',
        variant: 'destructive',
      })
      return
    }

    try {
      setSavingProjection(true)
      await setAnnualProjection(parsed, currentYear)
      setAnnualProjectionState(parsed)
      setIsDialogOpen(false)
      toast({
        title: 'Projeção atualizada',
        description: `Projeção anual de ${currentYear} salva: ${formatCurrencyBRL(parsed)}.`,
      })
    } catch (err) {
      console.error('Erro ao salvar projeção anual:', err)
      toast({
        title: 'Erro ao salvar',
        description: 'Não foi possível salvar a projeção anual. Tente novamente.',
        variant: 'destructive',
      })
    } finally {
      setSavingProjection(false)
    }
  }

  if (loading) {
    return (
      <Card className="border shadow-sm">
        <CardHeader className="pb-3 border-b">
          <CardTitle className="text-base font-semibold flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-metanoia-green-500" />
            Recebíveis das Obras
          </CardTitle>
        </CardHeader>
        <CardContent className="p-6 text-center text-sm text-muted-foreground">
          Carregando indicadores financeiros e recebíveis...
        </CardContent>
      </Card>
    )
  }

  const summary = data || {
    totalContracted: 0,
    totalPaid: 0,
    totalPending: 0,
    totalOverdue: 0,
    paidCurrentYear: 0,
    currentYear,
    upcomingInstallments: [],
    overdueInstallments: [],
  }

  const hasContracts = summary.totalContracted > 0

  // 1. % do ano: soma recebida no ano corrente ÷ projeção anual
  const paidYear = summary.paidCurrentYear ?? summary.totalPaid
  const hasProjection = annualProjection !== null && annualProjection > 0
  const yearPct = hasProjection ? (paidYear / annualProjection) * 100 : null
  const yearDisplay = yearPct !== null ? `${Math.round(yearPct)}%` : null
  const yearClampedProgress = yearPct !== null ? Math.min(100, Math.max(0, yearPct)) : 0

  // 2. % recebido: pago ÷ total contratado
  const receivedPct = hasContracts ? (summary.totalPaid / summary.totalContracted) * 100 : null
  const receivedDisplay = receivedPct !== null ? `${Math.round(receivedPct)}%` : '—'
  const receivedClampedProgress = receivedPct !== null ? Math.min(100, Math.max(0, receivedPct)) : 0

  // 3. % pendente: a vencer ÷ total contratado
  const pendingPct = hasContracts ? (summary.totalPending / summary.totalContracted) * 100 : null
  const pendingDisplay = pendingPct !== null ? `${Math.round(pendingPct)}%` : '—'
  const pendingClampedProgress = pendingPct !== null ? Math.min(100, Math.max(0, pendingPct)) : 0

  // 4. % atrasado: vencido ÷ total contratado
  const overduePct = hasContracts ? (summary.totalOverdue / summary.totalContracted) * 100 : null
  const overdueDisplay = overduePct !== null ? `${Math.round(overduePct)}%` : '—'
  const overdueClampedProgress = overduePct !== null ? Math.min(100, Math.max(0, overduePct)) : 0

  return (
    <>
      <Card className="border shadow-sm overflow-hidden">
        <CardHeader className="pb-3 border-b bg-stone-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <CardTitle className="text-base font-semibold flex items-center gap-2 text-stone-900">
              <TrendingUp className="w-5 h-5 text-metanoia-green-500" />
              Recebíveis das Obras
            </CardTitle>
            <p className="text-xs text-muted-foreground mt-0.5">
              Consolidado de metas, liquidação e parcelas das obras em andamento
            </p>
          </div>
          <Button variant="outline" size="sm" asChild className="h-8 text-xs shrink-0">
            <Link to="/obras">
              Ver todas as obras <ChevronRight className="w-3.5 h-3.5 ml-1" />
            </Link>
          </Button>
        </CardHeader>

        <CardContent className="p-5 space-y-6">
          {/* Métricas Principais em % (4 cards com barras de progresso nas cores Metanoia) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {/* 1. % do ano */}
            <div className="p-3.5 rounded-lg border bg-stone-50/60 border-stone-200 flex flex-col justify-between space-y-2.5">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-stone-600 flex items-center gap-1 truncate">
                  <TrendingUp className="w-3.5 h-3.5 text-metanoia-green-500 shrink-0" />% do ano (
                  {currentYear})
                </span>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={handleOpenDialog}
                    title="Definir / editar projeção anual"
                    className="p-1 rounded text-stone-400 hover:text-stone-700 hover:bg-stone-200/60 transition-colors"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div>
                {loadingProjection ? (
                  <div className="h-7 flex items-center text-xs text-stone-400">
                    <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" /> Carregando...
                  </div>
                ) : yearDisplay !== null ? (
                  <div className="text-2xl font-bold font-serif text-stone-900 leading-tight">
                    {yearDisplay}
                  </div>
                ) : (
                  <div>
                    {isAdmin ? (
                      <button
                        type="button"
                        onClick={handleOpenDialog}
                        className="text-xs font-semibold text-metanoia-orange-500 hover:underline flex items-center gap-1 py-1"
                      >
                        <Pencil className="w-3 h-3" /> Definir projeção
                      </button>
                    ) : (
                      <span className="text-xs font-medium text-stone-400 italic">
                        Definir projeção
                      </span>
                    )}
                  </div>
                )}
              </div>

              <div className="space-y-1">
                {/* Barra de progresso com cor Metanoia Verde (#004538) */}
                <div className="w-full h-1.5 bg-stone-200/80 rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${yearClampedProgress}%`,
                      backgroundColor: '#004538',
                    }}
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] text-stone-500">
                  <span className="truncate">
                    {hasProjection
                      ? `Meta: ${formatCurrencyBRL(annualProjection!)}`
                      : 'Sem projeção anual'}
                  </span>
                  {hasProjection && (
                    <span className="shrink-0 font-medium text-stone-600">
                      {Math.round(yearPct ?? 0)}%
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* 2. % recebido */}
            <div className="p-3.5 rounded-lg border bg-stone-50/60 border-stone-200 flex flex-col justify-between space-y-2.5">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-800 flex items-center gap-1 truncate">
                  <CheckCircle2 className="w-3.5 h-3.5 text-metanoia-green-500 shrink-0" />%
                  recebido
                </span>
              </div>

              <div>
                <div className="text-2xl font-bold font-serif text-stone-900 leading-tight">
                  {receivedDisplay}
                </div>
              </div>

              <div className="space-y-1">
                {/* Barra de progresso Metanoia Verde (#004538) */}
                <div className="w-full h-1.5 bg-stone-200/80 rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${receivedClampedProgress}%`,
                      backgroundColor: '#004538',
                    }}
                  />
                </div>
                <p className="text-[11px] text-stone-500">
                  {hasContracts ? 'Do total contratado' : 'Sem contratos'}
                </p>
              </div>
            </div>

            {/* 3. % pendente */}
            <div className="p-3.5 rounded-lg border bg-stone-50/60 border-stone-200 flex flex-col justify-between space-y-2.5">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-stone-600 flex items-center gap-1 truncate">
                  <Clock className="w-3.5 h-3.5 text-stone-500 shrink-0" />% pendente
                </span>
              </div>

              <div>
                <div className="text-2xl font-bold font-serif text-stone-900 leading-tight">
                  {pendingDisplay}
                </div>
              </div>

              <div className="space-y-1">
                {/* Barra de progresso neutra / stone */}
                <div className="w-full h-1.5 bg-stone-200/80 rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full bg-stone-400 transition-all duration-500"
                    style={{ width: `${pendingClampedProgress}%` }}
                  />
                </div>
                <p className="text-[11px] text-stone-500">A vencer (no prazo)</p>
              </div>
            </div>

            {/* 4. % atrasado */}
            <div className="p-3.5 rounded-lg border bg-stone-50/60 border-stone-200 flex flex-col justify-between space-y-2.5">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-metanoia-orange-700 flex items-center gap-1 truncate">
                  <AlertCircle className="w-3.5 h-3.5 text-metanoia-orange-500 shrink-0" />%
                  atrasado
                </span>
              </div>

              <div>
                <div className="text-2xl font-bold font-serif text-stone-900 leading-tight">
                  {overdueDisplay}
                </div>
              </div>

              <div className="space-y-1">
                {/* Barra de progresso Metanoia Laranja (#D76B00) */}
                <div className="w-full h-1.5 bg-stone-200/80 rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${overdueClampedProgress}%`,
                      backgroundColor: '#D76B00',
                    }}
                  />
                </div>
                <p className="text-[11px] text-stone-500">Vencido (cobrança)</p>
              </div>
            </div>
          </div>

          {/* Listas Curtas: Próximas a Vencer e Vencidas (MANTÊM o valor absoluto da parcela individual) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Próximas Parcelas a Vencer */}
            <div className="border rounded-lg p-4 bg-white space-y-3">
              <div className="flex items-center justify-between border-b pb-2">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-stone-700 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-stone-500" /> Próximas a Vencer
                </h4>
                <Badge variant="secondary" className="text-[10px] bg-stone-100 text-stone-700">
                  {summary.upcomingInstallments.length} próximas
                </Badge>
              </div>

              {summary.upcomingInstallments.length === 0 ? (
                <p className="text-xs text-muted-foreground py-4 text-center">
                  {hasContracts
                    ? 'Nenhuma parcela pendente próxima.'
                    : 'Nenhum contrato cadastrado.'}
                </p>
              ) : (
                <div className="space-y-2">
                  {summary.upcomingInstallments.map((inst) => (
                    <div
                      key={inst.id}
                      className="p-2.5 rounded-md border border-stone-100 bg-stone-50/50 flex items-center justify-between text-xs"
                    >
                      <div className="min-w-0 flex-1 pr-2">
                        <div className="flex items-center gap-1.5">
                          <Building2 className="w-3 h-3 text-stone-500 shrink-0" />
                          <span className="font-semibold text-stone-900 truncate">
                            {inst.companyName}
                          </span>
                          <span className="text-stone-400">•</span>
                          <span className="text-stone-600 truncate">
                            #{inst.installment_number}
                          </span>
                        </div>
                        <div className="text-[11px] text-stone-500 mt-0.5 flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          Vencimento: {formatDateBR(inst.due_date)}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="font-semibold text-stone-900 text-sm">
                          {formatCurrencyBRL(inst.amount)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Parcelas Vencidas */}
            <div className="border rounded-lg p-4 bg-white space-y-3">
              <div className="flex items-center justify-between border-b pb-2">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-metanoia-orange-700 flex items-center gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5 text-metanoia-orange-500" /> Parcelas Vencidas
                </h4>
                <Badge
                  variant="secondary"
                  className={`text-[10px] ${
                    summary.overdueInstallments.length > 0
                      ? 'bg-orange-50 text-metanoia-orange-700 border border-orange-200'
                      : 'bg-stone-100 text-stone-600'
                  }`}
                >
                  {summary.overdueInstallments.length} pendentes
                </Badge>
              </div>

              {summary.overdueInstallments.length === 0 ? (
                <div className="text-xs text-muted-foreground py-4 text-center flex flex-col items-center justify-center">
                  <CheckCircle2 className="w-5 h-5 text-metanoia-green-500 mb-1" />
                  <span className="text-metanoia-green-700 font-medium">
                    Nenhuma parcela vencida!
                  </span>
                  <span className="text-[11px] text-stone-400">Todos os recebimentos em dia.</span>
                </div>
              ) : (
                <div className="space-y-2">
                  {summary.overdueInstallments.map((inst) => (
                    <div
                      key={inst.id}
                      className="p-2.5 rounded-md border border-orange-200/60 bg-orange-50/30 flex items-center justify-between text-xs"
                    >
                      <div className="min-w-0 flex-1 pr-2">
                        <div className="flex items-center gap-1.5">
                          <Building2 className="w-3 h-3 text-metanoia-orange-600 shrink-0" />
                          <span className="font-semibold text-stone-900 truncate">
                            {inst.companyName}
                          </span>
                          <span className="text-stone-400">•</span>
                          <span className="text-stone-600 truncate">
                            #{inst.installment_number}
                          </span>
                        </div>
                        <div className="text-[11px] text-metanoia-orange-700 font-medium mt-0.5 flex items-center gap-1">
                          <AlertCircle className="w-3 h-3" />
                          Venceu em: {formatDateBR(inst.due_date)}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="font-bold text-metanoia-orange-700 text-sm">
                          {formatCurrencyBRL(inst.amount)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Modal para Edição da Projeção Anual (exclusivo admin) */}
      {isAdmin && (
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="text-base font-semibold">
                Definir Projeção Anual ({currentYear})
              </DialogTitle>
              <DialogDescription className="text-xs">
                Informe o valor monetário estimado de recebimentos para o ano corrente. Esse valor
                será a base para o cálculo do indicador &quot;% do ano&quot;.
              </DialogDescription>
            </DialogHeader>

            <form onSubmit={handleSaveProjection} className="space-y-4 pt-2">
              <div className="space-y-1.5">
                <Label htmlFor="projectionAmount" className="text-xs font-medium">
                  Valor da projeção (R$)
                </Label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-stone-500">
                    R$
                  </span>
                  <Input
                    id="projectionAmount"
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="Ex: 500000"
                    value={inputProjection}
                    onChange={(e) => setInputProjection(e.target.value)}
                    className="pl-9 text-sm"
                    autoFocus
                  />
                </div>
                {annualProjection !== null && (
                  <p className="text-[11px] text-muted-foreground">
                    Projeção atual cadastrada: {formatCurrencyBRL(annualProjection)}
                  </p>
                )}
              </div>

              <DialogFooter className="gap-2 sm:gap-0">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setIsDialogOpen(false)}
                  disabled={savingProjection}
                >
                  Cancelar
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  className="bg-metanoia-green-500 hover:bg-metanoia-green-600 text-white"
                  disabled={savingProjection}
                >
                  {savingProjection ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" /> Salvando...
                    </>
                  ) : (
                    'Salvar projeção'
                  )}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      )}
    </>
  )
}
