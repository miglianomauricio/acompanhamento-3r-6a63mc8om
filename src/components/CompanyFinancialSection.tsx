import { useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Textarea } from '@/components/ui/textarea'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from '@/components/ui/dialog'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import {
  Plus,
  FileText,
  DollarSign,
  Calendar,
  CheckCircle2,
  Clock,
  AlertCircle,
  Pencil,
  Trash2,
  RotateCcw,
  ChevronDown,
  ChevronUp,
  Receipt,
  Loader2,
  Wallet,
} from 'lucide-react'
import { formatCurrencyBRL, formatDateBR } from '@/lib/fiscal-utils'
import {
  type ContractWithInstallments,
  type ContractInstallmentRecord,
  createContractWithInstallments,
  updateContract,
  deleteContract,
  markInstallmentAsPaid,
  unmarkInstallmentAsPaid,
  getEffectiveInstallmentStatus,
} from '@/services/contracts'
import { useToast } from '@/hooks/use-toast'

interface CompanyFinancialSectionProps {
  companyId: string
  companyName: string
  contracts: ContractWithInstallments[]
  loading: boolean
  isEducatorOrAdmin: boolean
  onRefresh: () => void
}

export function CompanyFinancialSection({
  companyId,
  companyName,
  contracts,
  loading,
  isEducatorOrAdmin,
  onRefresh,
}: CompanyFinancialSectionProps) {
  const { toast } = useToast()

  // Estado para expandir/recolher contratos
  const [expandedContractIds, setExpandedContractIds] = useState<Set<string>>(new Set())

  // Diálogo de Criar / Editar Contrato
  const [contractDialogOpen, setContractDialogOpen] = useState(false)
  const [editingContractId, setEditingContractId] = useState<string | null>(null)
  const [title, setTitle] = useState('')
  const [totalAmount, setTotalAmount] = useState<string>('')
  const [installmentsCount, setInstallmentsCount] = useState<string>('1')
  const [startDate, setStartDate] = useState<string>('')
  const [notes, setNotes] = useState('')
  const [savingContract, setSavingContract] = useState(false)

  // Diálogo para marcar parcela como paga com detalhes opcionais
  const [payDialogOpen, setPayDialogOpen] = useState(false)
  const [selectedInstallment, setSelectedInstallment] = useState<ContractInstallmentRecord | null>(
    null,
  )
  const [paymentDate, setPaymentDate] = useState<string>('')
  const [paymentMethod, setPaymentMethod] = useState<string>('Transferência / PIX')
  const [markingPaid, setMarkingPaid] = useState(false)

  // Ação de exclusão de contrato
  const [deletingContractId, setDeletingContractId] = useState<string | null>(null)

  // Totais agregados da obra
  const totals = contracts.reduce(
    (acc, c) => {
      acc.contracted += c.metrics.totalContracted
      acc.paid += c.metrics.totalPaid
      acc.pending += c.metrics.totalPending
      acc.overdue += c.metrics.totalOverdue
      return acc
    },
    { contracted: 0, paid: 0, pending: 0, overdue: 0 },
  )

  const toggleExpand = (id: string) => {
    setExpandedContractIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const openCreateContractDialog = () => {
    setEditingContractId(null)
    setTitle(`Contrato - ${companyName}`)
    setTotalAmount('')
    setInstallmentsCount('1')
    setStartDate(new Date().toISOString().slice(0, 10))
    setNotes('')
    setContractDialogOpen(true)
  }

  const openEditContractDialog = (contract: ContractWithInstallments) => {
    setEditingContractId(contract.id)
    setTitle(contract.title || '')
    setTotalAmount(contract.total_amount ? String(contract.total_amount) : '')
    setInstallmentsCount(contract.installments_count ? String(contract.installments_count) : '1')
    setStartDate(contract.start_date ? contract.start_date.slice(0, 10) : '')
    setNotes(contract.notes || '')
    setContractDialogOpen(true)
  }

  const handleSaveContract = async () => {
    const numAmount = parseFloat(totalAmount.replace(',', '.'))
    if (isNaN(numAmount) || numAmount < 0) {
      toast({ description: 'Informe um valor total válido.', variant: 'destructive' })
      return
    }

    const numInstallments = parseInt(installmentsCount, 10)
    if (isNaN(numInstallments) || numInstallments < 1) {
      toast({ description: 'O número de parcelas deve ser pelo menos 1.', variant: 'destructive' })
      return
    }

    setSavingContract(true)
    try {
      if (editingContractId) {
        await updateContract(editingContractId, {
          title: title.trim() || undefined,
          total_amount: numAmount,
          installments_count: numInstallments,
          start_date: startDate || undefined,
          notes: notes.trim(),
        })
        toast({ description: 'Contrato atualizado com sucesso.' })
      } else {
        await createContractWithInstallments({
          company_id: companyId,
          title: title.trim() || undefined,
          total_amount: numAmount,
          installments_count: numInstallments,
          start_date: startDate || undefined,
          notes: notes.trim(),
        })
        toast({ description: 'Contrato e parcelas gerados com sucesso!' })
      }
      setContractDialogOpen(false)
      onRefresh()
    } catch (err: any) {
      console.error(err)
      toast({
        description: err?.message || 'Erro ao salvar contrato.',
        variant: 'destructive',
      })
    } finally {
      setSavingContract(false)
    }
  }

  const handleDeleteContract = async (id: string) => {
    setDeletingContractId(id)
    try {
      await deleteContract(id)
      toast({ description: 'Contrato excluído com sucesso.' })
      onRefresh()
    } catch (err: any) {
      console.error(err)
      toast({
        description: err?.message || 'Erro ao excluir contrato.',
        variant: 'destructive',
      })
    } finally {
      setDeletingContractId(null)
    }
  }

  const openMarkPaidDialog = (inst: ContractInstallmentRecord) => {
    setSelectedInstallment(inst)
    setPaymentDate(new Date().toISOString().slice(0, 10))
    setPaymentMethod('Transferência / PIX')
    setPayDialogOpen(true)
  }

  const handleConfirmPaid = async () => {
    if (!selectedInstallment) return
    setMarkingPaid(true)
    try {
      await markInstallmentAsPaid(selectedInstallment.id, paymentDate, paymentMethod)
      toast({
        description: `Parcela #${selectedInstallment.installment_number} marcada como paga.`,
      })
      setPayDialogOpen(false)
      setSelectedInstallment(null)
      onRefresh()
    } catch (err: any) {
      console.error(err)
      toast({
        description: err?.message || 'Erro ao marcar parcela como paga.',
        variant: 'destructive',
      })
    } finally {
      setMarkingPaid(false)
    }
  }

  const handleUnmarkPaid = async (inst: ContractInstallmentRecord) => {
    try {
      await unmarkInstallmentAsPaid(inst.id, inst.due_date)
      toast({ description: `Pagamento da parcela #${inst.installment_number} desfeito.` })
      onRefresh()
    } catch (err: any) {
      console.error(err)
      toast({
        description: err?.message || 'Erro ao desfazer pagamento.',
        variant: 'destructive',
      })
    }
  }

  return (
    <div className="space-y-4">
      {/* Resumo Financeiro da Obra Selecionada */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Card className="border border-stone-200 shadow-none bg-stone-50/60">
          <CardContent className="p-3.5 space-y-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-stone-500 flex items-center gap-1">
              <DollarSign className="w-3.5 h-3.5 text-stone-700" /> Total Contratado
            </span>
            <div className="text-lg sm:text-xl font-bold font-serif text-stone-900">
              {formatCurrencyBRL(totals.contracted)}
            </div>
            <p className="text-[11px] text-stone-500">
              {contracts.length} {contracts.length === 1 ? 'contrato' : 'contratos'}
            </p>
          </CardContent>
        </Card>

        <Card className="border border-emerald-200 shadow-none bg-emerald-50/40">
          <CardContent className="p-3.5 space-y-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700 flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Total Pago
            </span>
            <div className="text-lg sm:text-xl font-bold font-serif text-emerald-700">
              {formatCurrencyBRL(totals.paid)}
            </div>
            <p className="text-[11px] text-emerald-600">
              {totals.contracted > 0
                ? `${Math.round((totals.paid / totals.contracted) * 100)}% do total`
                : 'Recebido'}
            </p>
          </CardContent>
        </Card>

        <Card className="border border-amber-200 shadow-none bg-amber-50/40">
          <CardContent className="p-3.5 space-y-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-amber-700 flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-amber-600" /> Pendente
            </span>
            <div className="text-lg sm:text-xl font-bold font-serif text-amber-700">
              {formatCurrencyBRL(totals.pending)}
            </div>
            <p className="text-[11px] text-amber-600">A vencer no prazo</p>
          </CardContent>
        </Card>

        <Card className="border border-red-200 shadow-none bg-red-50/40">
          <CardContent className="p-3.5 space-y-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-red-700 flex items-center gap-1">
              <AlertCircle className="w-3.5 h-3.5 text-red-600" /> Vencido
            </span>
            <div className="text-lg sm:text-xl font-bold font-serif text-red-700">
              {formatCurrencyBRL(totals.overdue)}
            </div>
            <p className="text-[11px] text-red-600">Cobrança pendente</p>
          </CardContent>
        </Card>
      </div>

      {/* Cabeçalho da Lista de Contratos */}
      <div className="flex items-center justify-between pt-1">
        <div>
          <h3 className="font-semibold text-sm flex items-center gap-2 text-stone-900">
            <Receipt className="w-4 h-4 text-primary" /> Contratos da Obra ({contracts.length})
          </h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            Gestão de parcelas e controle manual de recebimento
          </p>
        </div>
        {isEducatorOrAdmin && (
          <Button
            size="sm"
            onClick={openCreateContractDialog}
            className="bg-primary hover:bg-primary/90 text-white font-medium h-8"
          >
            <Plus className="w-3.5 h-3.5 mr-1.5" /> Novo Contrato
          </Button>
        )}
      </div>

      {/* Lista de Contratos */}
      {loading ? (
        <div className="py-12 flex flex-col items-center justify-center text-muted-foreground text-sm">
          <Loader2 className="w-6 h-6 animate-spin mb-2 text-primary" />
          Carregando dados financeiros da obra...
        </div>
      ) : contracts.length === 0 ? (
        <div className="text-center py-10 border rounded-lg bg-stone-50/50 text-muted-foreground text-sm">
          <Receipt className="w-8 h-8 text-stone-400 mx-auto mb-2" />
          <p className="font-medium text-stone-700">Nenhum contrato cadastrado para esta obra.</p>
          <p className="text-xs text-stone-500 mt-1 max-w-sm mx-auto">
            Cadastre um contrato com o valor total e número de parcelas para acompanhar os
            recebíveis desta obra.
          </p>
          {isEducatorOrAdmin && (
            <Button
              size="sm"
              variant="outline"
              onClick={openCreateContractDialog}
              className="mt-3 text-xs"
            >
              <Plus className="w-3.5 h-3.5 mr-1" /> Criar Primeiro Contrato
            </Button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {contracts.map((contract) => {
            const isExpanded = expandedContractIds.has(contract.id)
            return (
              <div
                key={contract.id}
                className="border rounded-lg bg-white overflow-hidden shadow-sm transition-all hover:border-stone-300"
              >
                {/* Header do Contrato */}
                <div
                  className="p-4 bg-stone-50/70 border-b flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer select-none"
                  onClick={() => toggleExpand(contract.id)}
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-stone-900 text-sm truncate">
                        {contract.title || 'Contrato'}
                      </span>
                      {contract.start_date && (
                        <span className="text-xs text-muted-foreground flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          Início: {formatDateBR(contract.start_date)}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-semibold text-stone-800">
                        Total: {formatCurrencyBRL(contract.total_amount)}
                      </span>
                      <span>•</span>
                      <span className="text-stone-600">
                        {contract.installments_count || contract.installments.length} parcelas
                      </span>
                      <span>•</span>
                      <span className="text-emerald-700 font-medium">
                        Pago: {formatCurrencyBRL(contract.metrics.totalPaid)}
                      </span>
                      {contract.metrics.totalOverdue > 0 && (
                        <>
                          <span>•</span>
                          <span className="text-red-700 font-medium">
                            Vencido: {formatCurrencyBRL(contract.metrics.totalOverdue)}
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  <div
                    className="flex items-center gap-2 shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {isEducatorOrAdmin && (
                      <>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-stone-500 hover:text-stone-900"
                          onClick={() => openEditContractDialog(contract)}
                          title="Editar contrato"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </Button>
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7 text-stone-400 hover:text-red-600"
                              title="Excluir contrato"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>Excluir Contrato</AlertDialogTitle>
                              <AlertDialogDescription>
                                Tem certeza que deseja excluir o contrato{' '}
                                <strong>{contract.title || 'selecionado'}</strong>? Todas as suas
                                parcelas vinculadas também serão removidas.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Cancelar</AlertDialogCancel>
                              <AlertDialogAction
                                onClick={() => handleDeleteContract(contract.id)}
                                className="bg-red-600 hover:bg-red-700"
                                disabled={deletingContractId === contract.id}
                              >
                                {deletingContractId === contract.id && (
                                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                                )}
                                Confirmar Exclusão
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      </>
                    )}
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 px-2 text-xs text-stone-600"
                      onClick={() => toggleExpand(contract.id)}
                    >
                      {isExpanded ? (
                        <>
                          Ocultar parcelas <ChevronUp className="w-3.5 h-3.5 ml-1" />
                        </>
                      ) : (
                        <>
                          Ver parcelas ({contract.installments.length}){' '}
                          <ChevronDown className="w-3.5 h-3.5 ml-1" />
                        </>
                      )}
                    </Button>
                  </div>
                </div>

                {/* Observações do contrato, se houver */}
                {contract.notes && (
                  <div className="px-4 py-2 bg-stone-50/30 text-xs text-stone-600 border-b italic">
                    {contract.notes}
                  </div>
                )}

                {/* Parcelas do Contrato */}
                {isExpanded && (
                  <div className="p-3 sm:p-4 bg-white space-y-2">
                    <div className="text-xs font-semibold uppercase text-stone-500 tracking-wider mb-2 flex items-center justify-between">
                      <span>Parcelas e Cronograma</span>
                      <span className="font-normal text-stone-400 normal-case">
                        Registro manual de recebimento
                      </span>
                    </div>

                    {contract.installments.length === 0 ? (
                      <p className="text-xs text-muted-foreground py-2 text-center">
                        Nenhuma parcela registrada neste contrato.
                      </p>
                    ) : (
                      <div className="divide-y border rounded-lg overflow-hidden">
                        {contract.installments.map((inst) => {
                          const effStatus = getEffectiveInstallmentStatus(inst)
                          const isPaid = effStatus === 'pago'
                          const isOverdue = effStatus === 'vencido'

                          return (
                            <div
                              key={inst.id}
                              className={`p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs transition-colors ${
                                isPaid
                                  ? 'bg-emerald-50/20'
                                  : isOverdue
                                    ? 'bg-red-50/20'
                                    : 'bg-white'
                              }`}
                            >
                              {/* Identificação da Parcela */}
                              <div className="flex items-center gap-3">
                                <div className="w-7 h-7 rounded-full bg-stone-100 flex items-center justify-center font-bold text-stone-700 text-xs shrink-0">
                                  #{inst.installment_number}
                                </div>
                                <div>
                                  <div className="font-semibold text-stone-900 text-sm">
                                    {formatCurrencyBRL(inst.amount)}
                                  </div>
                                  <div className="flex items-center gap-2 text-stone-500 mt-0.5">
                                    <span>Vencimento: {formatDateBR(inst.due_date)}</span>
                                    {inst.paid_date && (
                                      <>
                                        <span>•</span>
                                        <span className="text-emerald-700 font-medium">
                                          Recebido em: {formatDateBR(inst.paid_date)}
                                        </span>
                                      </>
                                    )}
                                  </div>
                                </div>
                              </div>

                              {/* Status e Forma de Pagamento */}
                              <div className="flex flex-wrap items-center gap-2">
                                {isPaid ? (
                                  <Badge className="bg-emerald-600 hover:bg-emerald-700 text-white font-medium py-0.5 px-2 text-[11px] flex items-center gap-1">
                                    <CheckCircle2 className="w-3 h-3" /> Pago
                                  </Badge>
                                ) : isOverdue ? (
                                  <Badge className="bg-red-600 hover:bg-red-700 text-white font-medium py-0.5 px-2 text-[11px] flex items-center gap-1">
                                    <AlertCircle className="w-3 h-3" /> Vencido
                                  </Badge>
                                ) : (
                                  <Badge
                                    variant="secondary"
                                    className="bg-amber-100 text-amber-800 font-medium py-0.5 px-2 text-[11px] flex items-center gap-1"
                                  >
                                    <Clock className="w-3 h-3" /> Pendente
                                  </Badge>
                                )}

                                {inst.payment_method && (
                                  <span className="text-stone-500 text-[11px] bg-stone-100 px-2 py-0.5 rounded">
                                    {inst.payment_method}
                                  </span>
                                )}

                                {/* Ações de Pagamento */}
                                {isEducatorOrAdmin && (
                                  <div className="flex items-center gap-1.5 ml-auto sm:ml-2">
                                    {isPaid ? (
                                      <Button
                                        variant="outline"
                                        size="sm"
                                        className="h-7 px-2 text-[11px] text-stone-600 hover:text-stone-900 border-stone-300"
                                        onClick={() => handleUnmarkPaid(inst)}
                                        title="Desfazer marcação de recebimento"
                                      >
                                        <RotateCcw className="w-3 h-3 mr-1" /> Desfazer
                                      </Button>
                                    ) : (
                                      <Button
                                        size="sm"
                                        className="h-7 px-2.5 text-[11px] bg-emerald-700 hover:bg-emerald-800 text-white font-medium"
                                        onClick={() => openMarkPaidDialog(inst)}
                                      >
                                        <CheckCircle2 className="w-3 h-3 mr-1" /> Marcar Pago
                                      </Button>
                                    )}
                                  </div>
                                )}
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {/* Modal de Criação / Edição de Contrato */}
      <Dialog open={contractDialogOpen} onOpenChange={setContractDialogOpen}>
        <DialogContent className="sm:max-w-[480px]">
          <DialogHeader>
            <DialogTitle>
              {editingContractId ? 'Editar Contrato da Obra' : 'Novo Contrato da Obra'}
            </DialogTitle>
            <DialogDescription>
              {editingContractId
                ? 'Atualize os dados deste contrato.'
                : `Registre o contrato da obra ${companyName} e gere as parcelas automaticamente.`}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="contract-title">Título / Identificação do Contrato</Label>
              <Input
                id="contract-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={`Ex: Contrato Anual 2025 - ${companyName}`}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="contract-total">Valor Total (R$) *</Label>
                <Input
                  id="contract-total"
                  type="number"
                  step="0.01"
                  min="0"
                  value={totalAmount}
                  onChange={(e) => setTotalAmount(e.target.value)}
                  placeholder="Ex: 12000.00"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="contract-installments">Nº de Parcelas *</Label>
                <Input
                  id="contract-installments"
                  type="number"
                  min="1"
                  max="120"
                  value={installmentsCount}
                  onChange={(e) => setInstallmentsCount(e.target.value)}
                  placeholder="Ex: 12"
                  disabled={Boolean(editingContractId)}
                />
                {editingContractId && (
                  <p className="text-[10px] text-muted-foreground">
                    Parcelas geradas na criação do contrato.
                  </p>
                )}
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="contract-start">Data de Início / 1º Vencimento</Label>
              <Input
                id="contract-start"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
              {!editingContractId && (
                <p className="text-[11px] text-muted-foreground">
                  As parcelas mensais serão distribuídas a partir desta data inicial.
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="contract-notes">Observações do Contrato</Label>
              <Textarea
                id="contract-notes"
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Condições especiais, escopo, número de empenho ou protocolo..."
              />
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setContractDialogOpen(false)}
              disabled={savingContract}
            >
              Cancelar
            </Button>
            <Button
              onClick={handleSaveContract}
              disabled={savingContract}
              className="bg-primary hover:bg-primary/90 text-white"
            >
              {savingContract && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {editingContractId ? 'Salvar Alterações' : 'Criar Contrato e Gerar Parcelas'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal para Marcar Parcela como Paga (Registro Manual) */}
      <Dialog open={payDialogOpen} onOpenChange={setPayDialogOpen}>
        <DialogContent className="sm:max-w-[420px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Wallet className="w-5 h-5 text-emerald-600" /> Confirmar Recebimento Manual
            </DialogTitle>
            <DialogDescription>
              {selectedInstallment && (
                <span>
                  Parcela <strong>#{selectedInstallment.installment_number}</strong> no valor de{' '}
                  <strong className="text-emerald-700">
                    {formatCurrencyBRL(selectedInstallment.amount)}
                  </strong>
                </span>
              )}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="pay-date">Data do Recebimento</Label>
              <Input
                id="pay-date"
                type="date"
                value={paymentDate}
                onChange={(e) => setPaymentDate(e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="pay-method">Forma de Pagamento (opcional)</Label>
              <Input
                id="pay-method"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                placeholder="Ex: PIX, Boleto bancário, Transferência..."
              />
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setPayDialogOpen(false)}
              disabled={markingPaid}
            >
              Cancelar
            </Button>
            <Button
              onClick={handleConfirmPaid}
              disabled={markingPaid}
              className="bg-emerald-700 hover:bg-emerald-800 text-white font-medium"
            >
              {markingPaid && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Confirmar Recebimento
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
