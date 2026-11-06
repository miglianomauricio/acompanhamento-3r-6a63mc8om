import { useEffect, useState, useMemo } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useAuth } from '@/hooks/use-auth'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Label } from '@/components/ui/label'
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
  Building2,
  Search,
  Plus,
  Users,
  MessageCircle,
  Lightbulb,
  Sparkles,
  ChevronRight,
  Pencil,
  Trash2,
  ExternalLink,
  Loader2,
  Building,
  Target,
  BookOpen,
  DollarSign,
  FileSpreadsheet,
  Mail,
  Phone,
  MapPin,
  ArrowRight,
} from 'lucide-react'
import { ParticipantAvatar } from '@/components/ParticipantAvatar'
import { useToast } from '@/hooks/use-toast'
import {
  getCompanies,
  createCompany,
  updateCompany,
  deleteCompany,
  getCompanyMembersWithMetrics,
  type CompanyRecord,
  type CompanyMemberMetrics,
} from '@/services/companies'
import {
  getContractsWithInstallmentsByCompany,
  type ContractWithInstallments,
} from '@/services/contracts'
import { CompanyFinancialSection } from '@/components/CompanyFinancialSection'
import { formatCNPJ, isValidCNPJ } from '@/lib/fiscal-utils'
import pb from '@/lib/pocketbase/client'

export default function Companies() {
  const { user } = useAuth()
  const { toast } = useToast()
  const [searchParams, setSearchParams] = useSearchParams()

  const [companies, setCompanies] = useState<CompanyRecord[]>([])
  const [participantsCountByCompany, setParticipantsCountByCompany] = useState<Map<string, number>>(
    new Map(),
  )
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')

  // Obra selecionada para ver membros e indicadores
  const [selectedCompany, setSelectedCompany] = useState<CompanyRecord | null>(null)
  const [members, setMembers] = useState<CompanyMemberMetrics[]>([])
  const [loadingMembers, setLoadingMembers] = useState(false)

  // Contratos & Financeiro da Obra selecionada
  const [contracts, setContracts] = useState<ContractWithInstallments[]>([])
  const [loadingContracts, setLoadingContracts] = useState(false)
  const [activeTab, setActiveTab] = useState<'membros' | 'financeiro'>('membros')

  // Modal de criação / edição de obra
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingCompany, setEditingCompany] = useState<CompanyRecord | null>(null)
  const [formName, setFormName] = useState('')
  const [formContact, setFormContact] = useState('')
  const [formNotes, setFormNotes] = useState('')

  // Campos fiscais & financeiros
  const [formRazaoSocial, setFormRazaoSocial] = useState('')
  const [formCnpj, setFormCnpj] = useState('')
  const [formBillingAddress, setFormBillingAddress] = useState('')
  const [formFinancialContactName, setFormFinancialContactName] = useState('')
  const [formFinancialContactEmail, setFormFinancialContactEmail] = useState('')
  const [formFinancialContactPhone, setFormFinancialContactPhone] = useState('')
  const [formPaymentTerms, setFormPaymentTerms] = useState('')
  const [cnpjError, setCnpjError] = useState<string | null>(null)

  const [saving, setSaving] = useState(false)

  // Exclusão
  const [deletingId, setDeletingId] = useState<string | null>(null)

  const isEducatorOrAdmin = user?.role === 'educador' || user?.role === 'admin'

  const loadCompaniesData = async () => {
    try {
      setLoading(true)
      const [comps, allParticipants] = await Promise.all([
        getCompanies(),
        pb.collection('participants').getFullList({ fields: 'id,company,company_id' }),
      ])

      // Contagem de participantes por company_id ou por nome da obra
      const countMap = new Map<string, number>()
      for (const p of allParticipants) {
        if (p.company_id) {
          countMap.set(p.company_id, (countMap.get(p.company_id) || 0) + 1)
        } else if (p.company) {
          // Fallback por nome
          const matched = comps.find((c) => c.name.toLowerCase() === p.company.toLowerCase())
          if (matched) {
            countMap.set(matched.id, (countMap.get(matched.id) || 0) + 1)
          }
        }
      }

      setCompanies(comps)
      setParticipantsCountByCompany(countMap)

      // Se houver companyId na query string ou se havia uma selecionada
      const queryCompanyId = searchParams.get('id')
      if (queryCompanyId) {
        const fromQuery = comps.find((c) => c.id === queryCompanyId)
        if (fromQuery) {
          setSelectedCompany(fromQuery)
        }
      } else if (selectedCompany) {
        const stillExists = comps.find((c) => c.id === selectedCompany.id)
        if (stillExists) {
          setSelectedCompany(stillExists)
        }
      }
    } catch (err) {
      console.error(err)
      toast({ description: 'Erro ao carregar lista de obras.', variant: 'destructive' })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadCompaniesData()
  }, [])

  const loadContractsData = async (companyId: string) => {
    try {
      setLoadingContracts(true)
      const data = await getContractsWithInstallmentsByCompany(companyId)
      setContracts(data)
    } catch (err) {
      console.error(err)
      toast({ description: 'Erro ao carregar dados financeiros da obra.', variant: 'destructive' })
    } finally {
      setLoadingContracts(false)
    }
  }

  // Carregar membros e contratos quando a obra selecionada mudar
  useEffect(() => {
    if (!selectedCompany) {
      setMembers([])
      setContracts([])
      return
    }

    let cancelled = false
    setLoadingMembers(true)
    setLoadingContracts(true)

    Promise.allSettled([
      getCompanyMembersWithMetrics(selectedCompany.id, selectedCompany.name),
      getContractsWithInstallmentsByCompany(selectedCompany.id),
    ]).then(([membersRes, contractsRes]) => {
      if (cancelled) return
      if (membersRes.status === 'fulfilled') {
        setMembers(membersRes.value)
      } else {
        console.error(membersRes.reason)
        toast({ description: 'Erro ao carregar membros da obra.', variant: 'destructive' })
      }

      if (contractsRes.status === 'fulfilled') {
        setContracts(contractsRes.value)
      } else {
        console.error(contractsRes.reason)
      }

      setLoadingMembers(false)
      setLoadingContracts(false)
    })

    return () => {
      cancelled = true
    }
  }, [selectedCompany])

  // Filtro de busca de obras
  const filteredCompanies = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return companies
    return companies.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        (c.contact && c.contact.toLowerCase().includes(q)) ||
        (c.notes && c.notes.toLowerCase().includes(q)),
    )
  }, [companies, search])

  const openCreateDialog = () => {
    setEditingCompany(null)
    setFormName('')
    setFormContact('')
    setFormNotes('')
    setFormRazaoSocial('')
    setFormCnpj('')
    setFormBillingAddress('')
    setFormFinancialContactName('')
    setFormFinancialContactEmail('')
    setFormFinancialContactPhone('')
    setFormPaymentTerms('')
    setCnpjError(null)
    setDialogOpen(true)
  }

  const openEditDialog = (c: CompanyRecord, e: React.MouseEvent) => {
    e.stopPropagation()
    setEditingCompany(c)
    setFormName(c.name)
    setFormContact(c.contact || '')
    setFormNotes(c.notes || '')
    setFormRazaoSocial(c.razao_social || '')
    setFormCnpj(c.cnpj || '')
    setFormBillingAddress(c.billing_address || '')
    setFormFinancialContactName(c.financial_contact_name || '')
    setFormFinancialContactEmail(c.financial_contact_email || '')
    setFormFinancialContactPhone(c.financial_contact_phone || '')
    setFormPaymentTerms(c.payment_terms || '')
    setCnpjError(null)
    setDialogOpen(true)
  }

  const handleCnpjChange = (val: string) => {
    const formatted = formatCNPJ(val)
    setFormCnpj(formatted)
    const digits = formatted.replace(/\D/g, '')
    if (digits.length > 0 && digits.length < 14) {
      setCnpjError('CNPJ incompleto (14 dígitos)')
    } else if (digits.length === 14 && !isValidCNPJ(digits)) {
      setCnpjError('CNPJ inválido (dígitos verificadores)')
    } else {
      setCnpjError(null)
    }
  }

  const handleSaveCompany = async () => {
    const trimmed = formName.trim()
    if (!trimmed) {
      toast({ description: 'O nome da obra é obrigatório.', variant: 'destructive' })
      return
    }

    if (formCnpj.trim()) {
      const digits = formCnpj.replace(/\D/g, '')
      if (digits.length === 14 && !isValidCNPJ(digits)) {
        toast({
          description: 'Atenção: O CNPJ informado parece inválido. Verifique os dígitos.',
          variant: 'destructive',
        })
      }
    }

    setSaving(true)
    try {
      if (editingCompany) {
        const updated = await updateCompany(editingCompany.id, {
          name: trimmed,
          contact: formContact.trim(),
          notes: formNotes.trim(),
          razao_social: formRazaoSocial.trim() || undefined,
          cnpj: formCnpj.trim() || undefined,
          billing_address: formBillingAddress.trim() || undefined,
          financial_contact_name: formFinancialContactName.trim() || undefined,
          financial_contact_email: formFinancialContactEmail.trim() || undefined,
          financial_contact_phone: formFinancialContactPhone.trim() || undefined,
          payment_terms: formPaymentTerms.trim() || undefined,
        })
        toast({ description: 'Obra atualizada com sucesso.' })
        setCompanies((prev) =>
          prev
            .map((c) => (c.id === updated.id ? updated : c))
            .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')),
        )
        if (selectedCompany?.id === updated.id) {
          setSelectedCompany(updated)
        }
      } else {
        const created = await createCompany({
          name: trimmed,
          contact: formContact.trim(),
          notes: formNotes.trim(),
          razao_social: formRazaoSocial.trim() || undefined,
          cnpj: formCnpj.trim() || undefined,
          billing_address: formBillingAddress.trim() || undefined,
          financial_contact_name: formFinancialContactName.trim() || undefined,
          financial_contact_email: formFinancialContactEmail.trim() || undefined,
          financial_contact_phone: formFinancialContactPhone.trim() || undefined,
          payment_terms: formPaymentTerms.trim() || undefined,
        })
        toast({ description: 'Obra cadastrada com sucesso!' })
        setCompanies((prev) =>
          [...prev, created].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')),
        )
        setSelectedCompany(created)
      }
      setDialogOpen(false)
    } catch (err: any) {
      console.error(err)
      toast({
        description: err?.message || 'Erro ao salvar obra.',
        variant: 'destructive',
      })
    } finally {
      setSaving(false)
    }
  }

  const handleDeleteCompany = async (companyId: string) => {
    setDeletingId(companyId)
    try {
      await deleteCompany(companyId)
      toast({ description: 'Obra excluída com sucesso.' })
      setCompanies((prev) => prev.filter((c) => c.id !== companyId))
      if (selectedCompany?.id === companyId) {
        setSelectedCompany(null)
      }
    } catch (err: any) {
      console.error(err)
      toast({
        description: err?.message || 'Erro ao excluir obra.',
        variant: 'destructive',
      })
    } finally {
      setDeletingId(null)
    }
  }

  const formatStageLabel = (stage?: string) => {
    if (!stage || stage === 'sem_aplicacao') return 'Inicial'
    switch (stage) {
      case 'consciencia':
        return 'Consciência'
      case 'escolha':
        return 'Escolha'
      case 'experimentacao':
        return 'Experimentação'
      case 'realizacao':
        return 'Realização'
      case 'impacto':
        return 'Impacto'
      case 'evidencia':
        return 'Evidência'
      case 'expansao':
        return 'Expansão'
      default:
        return stage
    }
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-serif font-bold text-primary flex items-center gap-2.5">
            <Building2 className="w-8 h-8 text-primary" /> Obras
          </h1>
          <p className="text-muted-foreground mt-0.5">
            Cadastro institucional, carteira corporativa e acompanhamento lado a lado dos membros da
            equipe
          </p>
        </div>
        {isEducatorOrAdmin && (
          <Button onClick={openCreateDialog} className="bg-primary hover:bg-primary/90 font-medium">
            <Plus className="w-4 h-4 mr-2" /> Nova Obra
          </Button>
        )}
      </div>

      {/* Grid Principal: Lista de Obras (Esquerda) + Membros & Indicadores Lado a Lado (Direita) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Painel Esquerdo: Lista de Obras */}
        <div className="lg:col-span-5 space-y-4">
          <Card className="shadow-sm">
            <CardHeader className="pb-3 border-b">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base font-semibold">Organizações Cadastradas</CardTitle>
                <Badge variant="secondary" className="font-mono text-xs">
                  {companies.length} {companies.length === 1 ? 'obra' : 'obras'}
                </Badge>
              </div>
              <div className="relative pt-2">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar obra por nome ou contato..."
                  className="pl-9 h-9 text-sm"
                />
              </div>
            </CardHeader>
            <CardContent className="p-2 space-y-1 max-h-[calc(100vh-280px)] overflow-y-auto">
              {loading ? (
                <div className="p-3 space-y-2">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Skeleton key={i} className="h-16 w-full rounded-md" />
                  ))}
                </div>
              ) : filteredCompanies.length === 0 ? (
                <div className="text-center py-12 text-sm text-muted-foreground">
                  Nenhuma obra encontrada.
                </div>
              ) : (
                filteredCompanies.map((comp) => {
                  const isSelected = selectedCompany?.id === comp.id
                  const memberCount = participantsCountByCompany.get(comp.id) || 0
                  return (
                    <div
                      key={comp.id}
                      onClick={() => setSelectedCompany(comp)}
                      className={`group p-3 rounded-lg border transition-all cursor-pointer flex items-center justify-between gap-2 ${
                        isSelected
                          ? 'bg-primary/10 border-primary/40 shadow-sm'
                          : 'hover:bg-stone-50 border-transparent hover:border-stone-200'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span
                            className={`font-semibold text-sm truncate ${
                              isSelected
                                ? 'text-primary'
                                : 'text-stone-900 group-hover:text-primary'
                            }`}
                          >
                            {comp.name}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 text-xs text-muted-foreground mt-0.5">
                          <span className="flex items-center gap-1 font-medium text-stone-700">
                            <Users className="w-3 h-3" />
                            {memberCount} {memberCount === 1 ? 'membro' : 'membros'}
                          </span>
                          {comp.contact && (
                            <>
                              <span>•</span>
                              <span className="truncate">{comp.contact}</span>
                            </>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        {isEducatorOrAdmin && (
                          <>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7 text-stone-500 hover:text-stone-900"
                              onClick={(e) => openEditDialog(comp, e)}
                              title="Editar obra"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </Button>
                            <AlertDialog>
                              <AlertDialogTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-7 w-7 text-stone-400 hover:text-red-600"
                                  onClick={(e) => e.stopPropagation()}
                                  title="Excluir obra"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </Button>
                              </AlertDialogTrigger>
                              <AlertDialogContent onClick={(e) => e.stopPropagation()}>
                                <AlertDialogHeader>
                                  <AlertDialogTitle>Excluir Obra</AlertDialogTitle>
                                  <AlertDialogDescription>
                                    Tem certeza que deseja excluir o cadastro de{' '}
                                    <strong>{comp.name}</strong>? Os clientes continuarão no
                                    sistema, mas o vínculo com a obra será desassociado.
                                  </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                  <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                  <AlertDialogAction
                                    onClick={() => handleDeleteCompany(comp.id)}
                                    className="bg-red-600 hover:bg-red-700"
                                    disabled={deletingId === comp.id}
                                  >
                                    {deletingId === comp.id && (
                                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                                    )}
                                    Confirmar Exclusão
                                  </AlertDialogAction>
                                </AlertDialogFooter>
                              </AlertDialogContent>
                            </AlertDialog>
                          </>
                        )}
                        <ChevronRight
                          className={`w-4 h-4 transition-transform ${
                            isSelected ? 'text-primary translate-x-0.5' : 'text-stone-300'
                          }`}
                        />
                      </div>
                    </div>
                  )
                })
              )}
            </CardContent>
          </Card>
        </div>

        {/* Painel Direito: Detalhe da Obra + Membros com Indicadores Lado a Lado */}
        <div className="lg:col-span-7 space-y-4">
          {selectedCompany ? (
            <Card className="shadow-sm">
              <CardHeader className="pb-4 border-b bg-stone-50/50">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <CardTitle className="text-2xl font-serif font-bold text-gray-900">
                        {selectedCompany.name}
                      </CardTitle>
                    </div>
                    {/* Detalhes Fiscais e de Contato na Cabeçalho */}
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground mt-1.5">
                      {selectedCompany.razao_social && (
                        <span>
                          <strong className="text-stone-700">Razão Social:</strong>{' '}
                          {selectedCompany.razao_social}
                        </span>
                      )}
                      {selectedCompany.cnpj && (
                        <span>
                          <strong className="text-stone-700">CNPJ:</strong> {selectedCompany.cnpj}
                        </span>
                      )}
                      {selectedCompany.contact && (
                        <span>
                          <strong className="text-stone-700">Contato:</strong>{' '}
                          {selectedCompany.contact}
                        </span>
                      )}
                    </div>

                    {(selectedCompany.financial_contact_name ||
                      selectedCompany.financial_contact_email ||
                      selectedCompany.financial_contact_phone ||
                      selectedCompany.payment_terms ||
                      selectedCompany.billing_address) && (
                      <div className="mt-2 pt-2 border-t border-stone-200/60 grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1 text-xs text-stone-600">
                        {(selectedCompany.financial_contact_name ||
                          selectedCompany.financial_contact_email ||
                          selectedCompany.financial_contact_phone) && (
                          <div className="flex items-center gap-1.5">
                            <span className="font-medium text-stone-700 shrink-0">Financeiro:</span>
                            <span className="truncate">
                              {[
                                selectedCompany.financial_contact_name,
                                selectedCompany.financial_contact_email,
                                selectedCompany.financial_contact_phone,
                              ]
                                .filter(Boolean)
                                .join(' • ')}
                            </span>
                          </div>
                        )}
                        {selectedCompany.payment_terms && (
                          <div className="flex items-center gap-1.5">
                            <span className="font-medium text-stone-700 shrink-0">Condições:</span>
                            <span className="truncate">{selectedCompany.payment_terms}</span>
                          </div>
                        )}
                        {selectedCompany.billing_address && (
                          <div className="flex items-center gap-1.5 sm:col-span-2">
                            <MapPin className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                            <span className="truncate">{selectedCompany.billing_address}</span>
                          </div>
                        )}
                      </div>
                    )}

                    {selectedCompany.notes && (
                      <p className="text-xs text-stone-600 mt-2 italic whitespace-pre-wrap">
                        {selectedCompany.notes}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <Link to={`/mesa/empresa/${selectedCompany.id}`}>
                      <Button
                        size="sm"
                        className="bg-emerald-800 hover:bg-emerald-900 text-white font-medium shadow-sm"
                      >
                        Mesa de Trabalho <ArrowRight className="w-3.5 h-3.5 ml-1.5" />
                      </Button>
                    </Link>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={(e) => openEditDialog(selectedCompany, e)}
                    >
                      <Pencil className="w-3.5 h-3.5 mr-1.5" /> Editar Dados
                    </Button>
                  </div>
                </div>
              </CardHeader>

              <CardContent className="pt-4 space-y-4">
                {/* Abas: Membros da Equipe vs. Financeiro */}
                <div className="flex border-b">
                  <button
                    type="button"
                    onClick={() => setActiveTab('membros')}
                    className={`pb-2.5 px-4 text-sm font-semibold border-b-2 flex items-center gap-2 transition-colors ${
                      activeTab === 'membros'
                        ? 'border-primary text-primary'
                        : 'border-transparent text-stone-500 hover:text-stone-800'
                    }`}
                  >
                    <Users className="w-4 h-4" />
                    Membros da Equipe ({members.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('financeiro')}
                    className={`pb-2.5 px-4 text-sm font-semibold border-b-2 flex items-center gap-2 transition-colors ${
                      activeTab === 'financeiro'
                        ? 'border-primary text-primary'
                        : 'border-transparent text-stone-500 hover:text-stone-800'
                    }`}
                  >
                    <DollarSign className="w-4 h-4" />
                    Financeiro & Contratos ({contracts.length})
                  </button>
                </div>

                {activeTab === 'membros' ? (
                  <>
                    <div className="flex items-center justify-between">
                      <h3 className="font-semibold text-sm flex items-center gap-2 text-stone-900">
                        <Users className="w-4 h-4 text-primary" /> Membros da Equipe (
                        {members.length})
                      </h3>
                      <span className="text-xs text-muted-foreground">
                        Indicadores lado a lado por pessoa
                      </span>
                    </div>

                    {loadingMembers ? (
                      <div className="py-12 flex flex-col items-center justify-center text-muted-foreground text-sm">
                        <Loader2 className="w-6 h-6 animate-spin mb-2 text-primary" />
                        Carregando membros e calculando indicadores...
                      </div>
                    ) : members.length === 0 ? (
                      <div className="text-center py-12 border rounded-lg bg-stone-50/50 text-muted-foreground text-sm">
                        <Building className="w-8 h-8 text-stone-400 mx-auto mb-2" />
                        <p className="font-medium">Nenhum membro vinculado a esta obra ainda.</p>
                        <p className="text-xs text-stone-500 mt-1">
                          Edite o cadastro de uma pessoa em "Nossas pessoas" e selecione esta obra
                          no dropdown.
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {members.map((member) => (
                          <div
                            key={member.participantId}
                            className="p-4 rounded-lg border bg-white hover:border-primary/40 transition-all flex flex-col md:flex-row md:items-center justify-between gap-4"
                          >
                            {/* Identificação do Membro */}
                            <div className="flex items-center gap-3 min-w-[200px]">
                              <ParticipantAvatar
                                name={member.name}
                                avatarUrl={member.avatar}
                                size="sm"
                              />
                              <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                  <h4 className="font-semibold text-sm text-stone-900 truncate">
                                    {member.name}
                                  </h4>
                                  {member.status === 'ativo' ? (
                                    <Badge
                                      variant="secondary"
                                      className="bg-emerald-50 text-emerald-700 text-[10px] py-0 px-1.5"
                                    >
                                      Ativo
                                    </Badge>
                                  ) : (
                                    <Badge
                                      variant="secondary"
                                      className="bg-stone-100 text-stone-600 text-[10px] py-0 px-1.5"
                                    >
                                      {member.status || 'Pausado'}
                                    </Badge>
                                  )}
                                </div>
                                <div className="flex items-center gap-1.5 text-xs text-muted-foreground mt-0.5 truncate">
                                  {member.role && <span className="truncate">{member.role}</span>}
                                  {member.role && member.programName && <span>•</span>}
                                  {member.programName && (
                                    <span className="font-medium text-primary truncate">
                                      {member.programName}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>

                            {/* Indicadores Lado a Lado */}
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 py-2 px-3 bg-stone-50/70 rounded-md border border-stone-100 flex-1">
                              {/* 1. Conversas Realizadas */}
                              <div className="text-center sm:text-left space-y-0.5">
                                <span className="text-[10px] uppercase font-semibold text-stone-500 flex items-center gap-1 justify-center sm:justify-start">
                                  <MessageCircle className="w-3 h-3 text-metanoia-orange" />{' '}
                                  Conversas
                                </span>
                                <div className="font-serif font-bold text-base text-stone-900">
                                  {member.conversationsCount}
                                  <span className="text-xs text-stone-500 font-sans font-normal ml-1">
                                    {member.conversationsCount === 1 ? 'feita' : 'feitas'}
                                  </span>
                                </div>
                              </div>

                              {/* 2. Descobertas Registradas */}
                              <div className="text-center sm:text-left space-y-0.5">
                                <span className="text-[10px] uppercase font-semibold text-stone-500 flex items-center gap-1 justify-center sm:justify-start">
                                  <Lightbulb className="w-3 h-3 text-amber-500" /> Descobertas
                                </span>
                                <div className="font-serif font-bold text-base text-stone-900">
                                  {member.discoveriesCount}
                                  <span className="text-xs text-stone-500 font-sans font-normal ml-1">
                                    {member.discoveriesCount === 1 ? 'reg.' : 'reg.'}
                                  </span>
                                </div>
                              </div>

                              {/* 3. Estágio / Progresso */}
                              <div className="text-center sm:text-left space-y-0.5">
                                <span className="text-[10px] uppercase font-semibold text-stone-500 flex items-center gap-1 justify-center sm:justify-start">
                                  <Target className="w-3 h-3 text-primary" /> Estágio
                                </span>
                                <div className="font-medium text-xs text-stone-800 truncate pt-0.5">
                                  {formatStageLabel(member.stage)}
                                </div>
                              </div>

                              {/* 4. % de Conteúdos Acessados */}
                              <div className="text-center sm:text-left space-y-0.5">
                                <span className="text-[10px] uppercase font-semibold text-stone-500 flex items-center gap-1 justify-center sm:justify-start">
                                  <Sparkles className="w-3 h-3 text-purple-600" /> Conteúdos
                                </span>
                                <div className="font-serif font-bold text-base text-stone-900">
                                  {member.contentsPercentage !== null ? (
                                    <>
                                      {member.contentsPercentage}%
                                      <span className="text-[11px] text-stone-400 font-sans font-normal ml-1">
                                        ({member.contentsAccessedCount}/
                                        {member.contentsTotalAvailable})
                                      </span>
                                    </>
                                  ) : (
                                    <span className="text-xs text-stone-400 font-sans">N/D</span>
                                  )}
                                </div>
                              </div>
                            </div>

                            {/* Ações / Links rápidos */}
                            <div className="flex items-center gap-2 justify-end shrink-0">
                              <Button
                                variant="ghost"
                                size="sm"
                                asChild
                                className="h-8 px-2 text-xs"
                              >
                                <Link
                                  to={`/participants/${member.participantId}/relatorio`}
                                  title="Ver relatório completo"
                                >
                                  <BookOpen className="w-3.5 h-3.5 mr-1 text-primary" /> Relatório
                                </Link>
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                asChild
                                className="h-8 px-2 text-xs"
                              >
                                <Link
                                  to={`/usuarios/${member.participantId}`}
                                  title="Abrir cadastro da pessoa"
                                >
                                  <ExternalLink className="w-3.5 h-3.5" />
                                </Link>
                              </Button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </>
                ) : (
                  <CompanyFinancialSection
                    companyId={selectedCompany.id}
                    companyName={selectedCompany.name}
                    contracts={contracts}
                    loading={loadingContracts}
                    isEducatorOrAdmin={isEducatorOrAdmin}
                    onRefresh={() => loadContractsData(selectedCompany.id)}
                  />
                )}
              </CardContent>
            </Card>
          ) : (
            <Card className="shadow-sm border-dashed">
              <CardContent className="py-20 text-center text-muted-foreground flex flex-col items-center justify-center">
                <Building2 className="w-12 h-12 text-stone-300 mb-3" />
                <h3 className="text-lg font-serif font-semibold text-stone-800">
                  Nenhuma obra selecionada
                </h3>
                <p className="text-sm text-stone-500 max-w-sm mt-1">
                  Clique em uma obra à esquerda para ver seus dados institucionais e os membros da
                  equipe com seus indicadores lado a lado.
                </p>
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      {/* Modal de Criação / Edição de Obra */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-[620px] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingCompany ? 'Editar Obra' : 'Cadastrar Nova Obra'}</DialogTitle>
            <DialogDescription>
              {editingCompany
                ? 'Atualize os dados institucionais, fiscais e financeiros da obra.'
                : 'Adicione uma nova obra à carteira com seus dados institucionais e fiscais.'}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-5 py-2">
            {/* Seção 1: Dados Institucionais */}
            <div className="space-y-3">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-stone-500 flex items-center gap-1.5 border-b pb-1">
                <Building2 className="w-3.5 h-3.5 text-primary" /> Identificação da Obra
              </h4>
              <div className="space-y-2">
                <Label htmlFor="form-company-name">Nome da Obra *</Label>
                <Input
                  id="form-company-name"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="Ex: Smart Fit, Benassi SP, Metanoia..."
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="form-company-contact">Contato / Responsável Geral</Label>
                <Input
                  id="form-company-contact"
                  value={formContact}
                  onChange={(e) => setFormContact(e.target.value)}
                  placeholder="Nome, cargo ou contato geral"
                />
              </div>
            </div>

            {/* Seção 2: Dados Fiscais & Financeiros */}
            <div className="space-y-3">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-stone-500 flex items-center gap-1.5 border-b pb-1">
                <DollarSign className="w-3.5 h-3.5 text-emerald-600" /> Dados Fiscais & Financeiros
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label htmlFor="form-company-razao">Razão Social</Label>
                  <Input
                    id="form-company-razao"
                    value={formRazaoSocial}
                    onChange={(e) => setFormRazaoSocial(e.target.value)}
                    placeholder="Ex: Smart Fit Escola de Ginástica S/A"
                  />
                </div>
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="form-company-cnpj">CNPJ</Label>
                    {cnpjError && (
                      <span className="text-[11px] text-red-500 font-medium">{cnpjError}</span>
                    )}
                  </div>
                  <Input
                    id="form-company-cnpj"
                    value={formCnpj}
                    onChange={(e) => handleCnpjChange(e.target.value)}
                    placeholder="00.000.000/0000-00"
                    maxLength={18}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="form-company-billing">Endereço de Faturamento</Label>
                <Input
                  id="form-company-billing"
                  value={formBillingAddress}
                  onChange={(e) => setFormBillingAddress(e.target.value)}
                  placeholder="Logradouro, nº, complemento, bairro, cidade - UF, CEP"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-2">
                  <Label htmlFor="form-company-fin-name">Contato Financeiro (Nome)</Label>
                  <Input
                    id="form-company-fin-name"
                    value={formFinancialContactName}
                    onChange={(e) => setFormFinancialContactName(e.target.value)}
                    placeholder="Nome do responsável"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="form-company-fin-email">E-mail Financeiro</Label>
                  <Input
                    id="form-company-fin-email"
                    type="email"
                    value={formFinancialContactEmail}
                    onChange={(e) => setFormFinancialContactEmail(e.target.value)}
                    placeholder="financeiro@empresa.com.br"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="form-company-fin-phone">Telefone Financeiro</Label>
                  <Input
                    id="form-company-fin-phone"
                    value={formFinancialContactPhone}
                    onChange={(e) => setFormFinancialContactPhone(e.target.value)}
                    placeholder="(11) 99999-9999"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="form-company-terms">Condições de Pagamento</Label>
                <Input
                  id="form-company-terms"
                  value={formPaymentTerms}
                  onChange={(e) => setFormPaymentTerms(e.target.value)}
                  placeholder="Ex: 30 dias após emissão da NF / Todo dia 10 via PIX"
                />
              </div>
            </div>

            {/* Seção 3: Observações */}
            <div className="space-y-2">
              <Label htmlFor="form-company-notes">Observações Internas</Label>
              <Textarea
                id="form-company-notes"
                rows={2}
                value={formNotes}
                onChange={(e) => setFormNotes(e.target.value)}
                placeholder="Notas internas, segmento, histórico corporativo..."
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)} disabled={saving}>
              Cancelar
            </Button>
            <Button onClick={handleSaveCompany} disabled={saving}>
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {editingCompany ? 'Salvar Alterações' : 'Cadastrar Obra'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
