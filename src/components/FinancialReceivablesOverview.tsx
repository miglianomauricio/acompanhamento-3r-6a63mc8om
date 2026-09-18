import { Link } from 'react-router-dom'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  DollarSign,
  CheckCircle2,
  Clock,
  AlertCircle,
  Building2,
  Calendar,
  ChevronRight,
  TrendingUp,
} from 'lucide-react'
import { formatCurrencyBRL, formatDateBR } from '@/lib/fiscal-utils'
import type { FinancialOverviewSummary } from '@/services/contracts'

interface FinancialReceivablesOverviewProps {
  data: FinancialOverviewSummary | null
  loading: boolean
}

export function FinancialReceivablesOverview({ data, loading }: FinancialReceivablesOverviewProps) {
  if (loading) {
    return (
      <Card className="border shadow-sm">
        <CardHeader className="pb-3 border-b">
          <CardTitle className="text-base font-semibold flex items-center gap-2">
            <DollarSign className="w-5 h-5 text-emerald-600" />
            Recebíveis das Obras
          </CardTitle>
        </CardHeader>
        <CardContent className="p-6 text-center text-sm text-muted-foreground">
          Carregando dados financeiros e recebíveis...
        </CardContent>
      </Card>
    )
  }

  const summary = data || {
    totalContracted: 0,
    totalPaid: 0,
    totalPending: 0,
    totalOverdue: 0,
    upcomingInstallments: [],
    overdueInstallments: [],
  }

  const hasContracts = summary.totalContracted > 0

  return (
    <Card className="border shadow-sm overflow-hidden">
      <CardHeader className="pb-3 border-b bg-stone-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <CardTitle className="text-base font-semibold flex items-center gap-2 text-stone-900">
            <DollarSign className="w-5 h-5 text-emerald-600" />
            Recebíveis das Obras
          </CardTitle>
          <p className="text-xs text-muted-foreground mt-0.5">
            Degrau 1 financeiro: consolidado global de contratos, recebimentos e parcelas a vencer
          </p>
        </div>
        <Button variant="outline" size="sm" asChild className="h-8 text-xs shrink-0">
          <Link to="/obras">
            Ver todas as obras <ChevronRight className="w-3.5 h-3.5 ml-1" />
          </Link>
        </Button>
      </CardHeader>

      <CardContent className="p-5 space-y-6">
        {/* Métricas Principais (4 cards) */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {/* 1. Total Contratado */}
          <div className="p-3.5 rounded-lg border bg-stone-50/50 border-stone-200 space-y-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-stone-500 flex items-center gap-1">
              <TrendingUp className="w-3.5 h-3.5 text-stone-700" /> Total Contratado
            </span>
            <div className="text-xl font-bold font-serif text-stone-900">
              {formatCurrencyBRL(summary.totalContracted)}
            </div>
            <p className="text-[11px] text-stone-500">Carteira ativa</p>
          </div>

          {/* 2. Total Recebido */}
          <div className="p-3.5 rounded-lg border bg-emerald-50/40 border-emerald-200 space-y-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700 flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Total Recebido
            </span>
            <div className="text-xl font-bold font-serif text-emerald-700">
              {formatCurrencyBRL(summary.totalPaid)}
            </div>
            <p className="text-[11px] text-emerald-600">
              {summary.totalContracted > 0
                ? `${Math.round((summary.totalPaid / summary.totalContracted) * 100)}% liquidado`
                : 'Pagos registrados'}
            </p>
          </div>

          {/* 3. A Receber (Pendente) */}
          <div className="p-3.5 rounded-lg border bg-amber-50/40 border-amber-200 space-y-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-amber-700 flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-amber-600" /> A Receber (Pendente)
            </span>
            <div className="text-xl font-bold font-serif text-amber-700">
              {formatCurrencyBRL(summary.totalPending)}
            </div>
            <p className="text-[11px] text-amber-600">No prazo</p>
          </div>

          {/* 4. Vencido */}
          <div className="p-3.5 rounded-lg border bg-red-50/40 border-red-200 space-y-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-red-700 flex items-center gap-1">
              <AlertCircle className="w-3.5 h-3.5 text-red-600" /> Vencido
            </span>
            <div className="text-xl font-bold font-serif text-red-700">
              {formatCurrencyBRL(summary.totalOverdue)}
            </div>
            <p className="text-[11px] text-red-600">Cobrança pendente</p>
          </div>
        </div>

        {/* Listas Curtas: Próximas a Vencer e Vencidas */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Próximas Parcelas a Vencer */}
          <div className="border rounded-lg p-4 bg-white space-y-3">
            <div className="flex items-center justify-between border-b pb-2">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-amber-800 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-amber-600" /> Próximas a Vencer
              </h4>
              <Badge variant="secondary" className="text-[10px] bg-amber-50 text-amber-800">
                {summary.upcomingInstallments.length} próximas
              </Badge>
            </div>

            {summary.upcomingInstallments.length === 0 ? (
              <p className="text-xs text-muted-foreground py-4 text-center">
                {hasContracts ? 'Nenhuma parcela pendente próxima.' : 'Nenhum contrato cadastrado.'}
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
                        <span className="text-stone-600 truncate">#{inst.installment_number}</span>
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
              <h4 className="text-xs font-semibold uppercase tracking-wider text-red-800 flex items-center gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 text-red-600" /> Parcelas Vencidas
              </h4>
              <Badge
                variant="secondary"
                className={`text-[10px] ${
                  summary.overdueInstallments.length > 0
                    ? 'bg-red-50 text-red-800'
                    : 'bg-stone-100 text-stone-600'
                }`}
              >
                {summary.overdueInstallments.length} pendentes
              </Badge>
            </div>

            {summary.overdueInstallments.length === 0 ? (
              <div className="text-xs text-muted-foreground py-4 text-center flex flex-col items-center justify-center">
                <CheckCircle2 className="w-5 h-5 text-emerald-500 mb-1" />
                <span className="text-emerald-700 font-medium">Nenhuma parcela vencida!</span>
                <span className="text-[11px] text-stone-400">Todos os recebimentos em dia.</span>
              </div>
            ) : (
              <div className="space-y-2">
                {summary.overdueInstallments.map((inst) => (
                  <div
                    key={inst.id}
                    className="p-2.5 rounded-md border border-red-100 bg-red-50/30 flex items-center justify-between text-xs"
                  >
                    <div className="min-w-0 flex-1 pr-2">
                      <div className="flex items-center gap-1.5">
                        <Building2 className="w-3 h-3 text-red-600 shrink-0" />
                        <span className="font-semibold text-stone-900 truncate">
                          {inst.companyName}
                        </span>
                        <span className="text-stone-400">•</span>
                        <span className="text-stone-600 truncate">#{inst.installment_number}</span>
                      </div>
                      <div className="text-[11px] text-red-600 font-medium mt-0.5 flex items-center gap-1">
                        <AlertCircle className="w-3 h-3" />
                        Venceu em: {formatDateBR(inst.due_date)}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="font-bold text-red-700 text-sm">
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
  )
}
