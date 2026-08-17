import { Search, X } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { ProgramName } from '@/components/ProgramName'

interface ListFiltersProps {
  search: string
  onSearchChange: (value: string) => void
  programs: { id: string; name: string }[]
  selectedProgram: string
  onProgramChange: (value: string) => void
  dateFrom: string
  dateTo: string
  onDateFromChange: (value: string) => void
  onDateToChange: (value: string) => void
  onClear: () => void
  searchPlaceholder?: string
  dateLabel?: string
}

export function ListFilters({
  search,
  onSearchChange,
  programs,
  selectedProgram,
  onProgramChange,
  dateFrom,
  dateTo,
  onDateFromChange,
  onDateToChange,
  onClear,
  searchPlaceholder = 'Buscar...',
  dateLabel = 'Período',
}: ListFiltersProps) {
  const hasActiveFilters = search || selectedProgram !== 'all' || dateFrom || dateTo

  return (
    <div className="space-y-3">
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground w-4 h-4" />
          <Input
            placeholder={searchPlaceholder}
            className="pl-9 bg-white"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
          />
        </div>
        <Select value={selectedProgram} onValueChange={onProgramChange}>
          <SelectTrigger className="sm:w-[220px] bg-white">
            <SelectValue placeholder="Programa" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos os programas</SelectItem>
            {programs.map((p) => (
              <SelectItem key={p.id} value={p.id}>
                <ProgramName name={p.name} display={false} />
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="flex flex-col sm:flex-row gap-2 items-start sm:items-center">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-sm text-muted-foreground whitespace-nowrap">{dateLabel}:</span>
          <Input
            type="date"
            className="bg-white w-[150px]"
            value={dateFrom}
            onChange={(e) => onDateFromChange(e.target.value)}
          />
          <span className="text-sm text-muted-foreground">até</span>
          <Input
            type="date"
            className="bg-white w-[150px]"
            value={dateTo}
            onChange={(e) => onDateToChange(e.target.value)}
          />
        </div>
        {hasActiveFilters && (
          <Button variant="ghost" size="sm" onClick={onClear} className="text-muted-foreground">
            <X className="w-3.5 h-3.5 mr-1" /> Limpar filtros
          </Button>
        )}
      </div>
    </div>
  )
}
