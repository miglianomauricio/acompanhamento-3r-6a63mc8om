import { useState } from 'react'
import { Check, ChevronsUpDown, Plus, Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { useToast } from '@/hooks/use-toast'
import { createCompany, type CompanyRecord } from '@/services/companies'

interface CompanySelectProps {
  companies: CompanyRecord[]
  value?: string // company name or id
  companyId?: string
  onChange: (companyId: string, companyName: string) => void
  disabled?: boolean
  className?: string
  onCompanyCreated?: (newCompany: CompanyRecord) => void
}

export function CompanySelect({
  companies,
  value = '',
  companyId = '',
  onChange,
  disabled = false,
  className,
  onCompanyCreated,
}: CompanySelectProps) {
  const [open, setOpen] = useState(false)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [newCompanyName, setNewCompanyName] = useState('')
  const [newCompanyContact, setNewCompanyContact] = useState('')
  const [newCompanyNotes, setNewCompanyNotes] = useState('')
  const [creating, setCreating] = useState(false)
  const { toast } = useToast()

  // Encontrar empresa selecionada tanto por id quanto por nome
  const selectedCompany = companies.find(
    (c) =>
      (companyId && c.id === companyId) || (value && c.name.toLowerCase() === value.toLowerCase()),
  )

  const handleSelect = (selectedId: string) => {
    if (selectedId === 'none') {
      onChange('', '')
    } else {
      const match = companies.find((c) => c.id === selectedId)
      if (match) {
        onChange(match.id, match.name)
      }
    }
    setOpen(false)
  }

  const handleCreateCompany = async () => {
    const trimmed = newCompanyName.trim()
    if (!trimmed) {
      toast({ description: 'Nome da empresa é obrigatório.', variant: 'destructive' })
      return
    }

    setCreating(true)
    try {
      const created = await createCompany({
        name: trimmed,
        contact: newCompanyContact.trim(),
        notes: newCompanyNotes.trim(),
      })
      toast({ description: `Empresa "${created.name}" cadastrada com sucesso!` })
      if (onCompanyCreated) {
        onCompanyCreated(created)
      }
      onChange(created.id, created.name)
      setDialogOpen(false)
      setNewCompanyName('')
      setNewCompanyContact('')
      setNewCompanyNotes('')
      setOpen(false)
    } catch (err: any) {
      toast({
        description: err?.message || 'Erro ao cadastrar nova empresa.',
        variant: 'destructive',
      })
    } finally {
      setCreating(false)
    }
  }

  return (
    <>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            role="combobox"
            aria-expanded={open}
            disabled={disabled}
            className={cn('w-full justify-between font-normal text-left h-10', className)}
          >
            <span className={cn('truncate', !selectedCompany && !value && 'text-muted-foreground')}>
              {selectedCompany ? selectedCompany.name : value || 'Selecione uma empresa...'}
            </span>
            <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-[300px] sm:w-[350px] p-0" align="start">
          <Command>
            <CommandInput placeholder="Buscar empresa..." />
            <CommandList>
              <CommandEmpty>Nenhuma empresa encontrada.</CommandEmpty>
              <CommandGroup>
                <CommandItem
                  value="__none__"
                  onSelect={() => handleSelect('none')}
                  className="italic text-muted-foreground"
                >
                  <Check
                    className={cn(
                      'mr-2 h-4 w-4',
                      !selectedCompany && !value ? 'opacity-100' : 'opacity-0',
                    )}
                  />
                  Sem empresa vinculada
                </CommandItem>
                {companies.map((company) => {
                  const isSelected =
                    (companyId && company.id === companyId) ||
                    (value && company.name.toLowerCase() === value.toLowerCase())
                  return (
                    <CommandItem
                      key={company.id}
                      value={company.name}
                      onSelect={() => handleSelect(company.id)}
                    >
                      <Check
                        className={cn('mr-2 h-4 w-4', isSelected ? 'opacity-100' : 'opacity-0')}
                      />
                      <span className="truncate">{company.name}</span>
                    </CommandItem>
                  )
                })}
              </CommandGroup>
              <div className="p-1 border-t">
                <Button
                  variant="ghost"
                  size="sm"
                  className="w-full justify-start text-xs font-medium text-primary hover:text-primary hover:bg-primary/10"
                  onClick={() => {
                    setOpen(false)
                    setDialogOpen(true)
                  }}
                >
                  <Plus className="mr-2 h-3.5 w-3.5" />
                  Cadastrar nova empresa
                </Button>
              </div>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Nova Empresa</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="company-name">Nome da Empresa *</Label>
              <Input
                id="company-name"
                value={newCompanyName}
                onChange={(e) => setNewCompanyName(e.target.value)}
                placeholder="Ex: Metanoia, Smart Fit..."
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="company-contact">Contato / Responsável</Label>
              <Input
                id="company-contact"
                value={newCompanyContact}
                onChange={(e) => setNewCompanyContact(e.target.value)}
                placeholder="Nome, e-mail ou telefone"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="company-notes">Observações</Label>
              <Textarea
                id="company-notes"
                rows={3}
                value={newCompanyNotes}
                onChange={(e) => setNewCompanyNotes(e.target.value)}
                placeholder="Notas internas sobre a empresa, setor, filial..."
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)} disabled={creating}>
              Cancelar
            </Button>
            <Button onClick={handleCreateCompany} disabled={creating}>
              {creating && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Salvar Empresa
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
