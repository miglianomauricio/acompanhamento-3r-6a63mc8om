import { useEffect, useState, useMemo } from 'react'
import { Link } from 'react-router-dom'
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
  ArrowRight,
  BookOpen,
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
import pb from '@/lib/pocketbase/client'

export default function Companies() {
  const { user } = useAuth()
  const { toast } = useToast()

  const [companies, setCompanies] = useState<CompanyRecord[]>([])
  const [participantsCountByCompany, setParticipantsCountByCompany] = useState<Map<string, number>>(
    new Map(),
  )
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')

  // Empresa selecionada para ver membros e indicadores
  const [selectedCompany, setSelectedCompany] = useState<CompanyRecord | null>(null)
  const [members, setMembers] = useState<CompanyMemberMetrics[]>([])
  const [loadingMembers, setLoadingMembers] = useState(false)

  // Modal de criação / edição de empresa
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingCompany, setEditingCompany] = useState<CompanyRecord | null>(null)
  const [formName, setFormName] = useState('')
  const [formContact, setFormContact] = useState('')
  const [formNotes, setFormNotes] = useState('')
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

      // Contagem de participantes por company_id ou por nome da empresa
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

      // Se havia uma selecionada, recarrega seus membros
      if (selectedCompany) {
        const stillExists = comps.find((c) => c.id === selectedCompany.id)
        if (stillExists) {
          setSelectedCompany(stillExists)
        }
      }
    } catch (err) {
      console.error(err)
      toast({ description: 'Erro ao carregar lista de empresas.', variant: 'destructive' })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadCompaniesData()
  }, [])

  // Carregar membros quando a empresa selecionada mudar
  useEffect(() => {
    if (!selectedCompany) {
      setMembers([])
      return
    }

    let cancelled = false
    setLoadingMembers(true)

    getCompanyMembersWithMetrics(selectedCompany.id, selectedCompany.name)
      .then((data) => {
        if (!cancelled) setMembers(data)
      })
      .catch((err) => {
        console.error(err)
        if (!cancelled) {
          toast({ description: 'Erro ao carregar membros da empresa.', variant: 'destructive' })
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingMembers(false)
      })

    return () => {
      cancelled = true
    }
  }, [selectedCompany])

  // Filtro de busca de empresas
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
    setDialogOpen(true)
  }

  const openEditDialog = (c: CompanyRecord, e: React.MouseEvent) => {
    e.stopPropagation()
    setEditingCompany(c)
    setFormName(c.name)
    setFormContact(c.contact || '')
    setFormNotes(c.notes || '')
    setDialogOpen(true)
  }

  const handleSaveCompany = async () => {
    const trimmed = formName.trim()
    if (!trimmed) {
      toast({ description: 'O nome da empresa é obrigatório.', variant: 'destructive' })
      return
    }

    setSaving(true)
    try {
      if (editingCompany) {
        const updated = await updateCompany(editingCompany.id, {
          name: trimmed,
          contact: formContact.trim(),
          notes: formNotes.trim(),
        })
        toast({ description: 'Empresa atualizada com sucesso.' })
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
        })
        toast({ description: 'Empresa cadastrada com sucesso!' })
        setCompanies((prev) =>
          [...prev, created].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')),
        )
        setSelectedCompany(created)
      }
      setDialogOpen(false)
    } catch (err: any) {
      console.error(err)
      toast({
        description: err?.message || 'Erro ao salvar empresa.',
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
      toast({ description: 'Empresa excluída com sucesso.' })
      setCompanies((prev) => prev.filter((c) => c.id !== companyId))
      if (selectedCompany?.id === companyId) {
        setSelectedCompany(null)
      }
    } catch (err: any) {
      console.error(err)
      toast({
        description: err?.message || 'Erro ao excluir empresa.',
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
            <Building2 className="w-8 h-8 text-primary" /> Empresas
          </h1>
          <p className="text-muted-foreground mt-0.5">
            Cadastro institucional, carteira corporativa e acompanhamento lado a lado dos membros da
            equipe
          </p>
        </div>
        {isEducatorOrAdmin && (
          <Button onClick={openCreateDialog} className="bg-primary hover:bg-primary/90 font-medium">
            <Plus className="w-4 h-4 mr-2" /> Nova Empresa
          </Button>
        )}
      </div>

      {/* Grid Principal: Lista de Empresas (Esquerda) + Membros & Indicadores Lado a Lado (Direita) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Painel Esquerdo: Lista de Empresas */}
        <div className="lg:col-span-5 space-y-4">
          <Card className="shadow-sm">
            <CardHeader className="pb-3 border-b">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base font-semibold">Organizações Cadastradas</CardTitle>
                <Badge variant="secondary" className="font-mono text-xs">
                  {companies.length} {companies.length === 1 ? 'empresa' : 'empresas'}
                </Badge>
              </div>
              <div className="relative pt-2">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar empresa por nome ou contato..."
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
                  Nenhuma empresa encontrada.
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
                              title="Editar empresa"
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
                                  title="Excluir empresa"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </Button>
                              </AlertDialogTrigger>
                              <AlertDialogContent onClick={(e) => e.stopPropagation()}>
                                <AlertDialogHeader>
                                  <AlertDialogTitle>Excluir Empresa</AlertDialogTitle>
                                  <AlertDialogDescription>
                                    Tem certeza que deseja excluir o cadastro de{' '}
                                    <strong>{comp.name}</strong>? Os clientes continuarão no
                                    sistema, mas o vínculo com a empresa será desassociado.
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

        {/* Painel Direito: Detalhe da Empresa + Membros com Indicadores Lado a Lado */}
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
                    {selectedCompany.contact && (
                      <p className="text-xs text-muted-foreground mt-1">
                        <span className="font-medium text-stone-700">Contato:</span>{' '}
                        {selectedCompany.contact}
                      </p>
                    )}
                    {selectedCompany.notes && (
                      <p className="text-xs text-stone-600 mt-1 italic whitespace-pre-wrap">
                        {selectedCompany.notes}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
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

              <CardContent className="pt-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold text-sm flex items-center gap-2 text-stone-900">
                    <Users className="w-4 h-4 text-primary" /> Membros da Equipe ({members.length})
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
                    <p className="font-medium">Nenhum membro vinculado a esta empresa ainda.</p>
                    <p className="text-xs text-stone-500 mt-1">
                      Edite o cadastro de uma pessoa em "Nossas pessoas" e selecione esta empresa no
                      dropdown.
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
                              <MessageCircle className="w-3 h-3 text-metanoia-orange" /> Conversas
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
                                    ({member.contentsAccessedCount}/{member.contentsTotalAvailable})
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
                          <Button variant="ghost" size="sm" asChild className="h-8 px-2 text-xs">
                            <Link
                              to={`/participants/${member.participantId}/relatorio`}
                              title="Ver relatório completo"
                            >
                              <BookOpen className="w-3.5 h-3.5 mr-1 text-primary" /> Relatório
                            </Link>
                          </Button>
                          <Button variant="outline" size="sm" asChild className="h-8 px-2 text-xs">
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
              </CardContent>
            </Card>
          ) : (
            <Card className="shadow-sm border-dashed">
              <CardContent className="py-20 text-center text-muted-foreground flex flex-col items-center justify-center">
                <Building2 className="w-12 h-12 text-stone-300 mb-3" />
                <h3 className="text-lg font-serif font-semibold text-stone-800">
                  Nenhuma empresa selecionada
                </h3>
                <p className="text-sm text-stone-500 max-w-sm mt-1">
                  Clique em uma empresa à esquerda para ver seus dados institucionais e os membros
                  da equipe com seus indicadores lado a lado.
                </p>
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      {/* Modal de Criação / Edição de Empresa */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-[480px]">
          <DialogHeader>
            <DialogTitle>
              {editingCompany ? 'Editar Empresa' : 'Cadastrar Nova Empresa'}
            </DialogTitle>
            <DialogDescription>
              {editingCompany
                ? 'Atualize os dados institucionais da empresa.'
                : 'Adicione uma nova empresa à carteira do Acompanhamento 3R.'}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="form-company-name">Nome da Empresa *</Label>
              <Input
                id="form-company-name"
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                placeholder="Ex: Smart Fit, Benassi SP, Metanoia..."
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="form-company-contact">Contato / Responsável Institucional</Label>
              <Input
                id="form-company-contact"
                value={formContact}
                onChange={(e) => setFormContact(e.target.value)}
                placeholder="Nome, cargo, e-mail ou telefone institucional"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="form-company-notes">Observações</Label>
              <Textarea
                id="form-company-notes"
                rows={3}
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
              {editingCompany ? 'Salvar Alterações' : 'Cadastrar Empresa'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
