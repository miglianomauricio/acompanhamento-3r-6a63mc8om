import { Globe, Download, Calendar } from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu'
import { Button } from '@/components/ui/button'
import { buildGoogleCalendarUrl, buildIcsContent, downloadIcsFile } from '@/lib/calendar-utils'

interface CalendarExportProps {
  title: string
  description: string
  startDate: Date
  durationMinutes?: number
}

export function CalendarExport({
  title,
  description,
  startDate,
  durationMinutes = 60,
}: CalendarExportProps) {
  const handleGoogle = () => {
    const url = buildGoogleCalendarUrl({ title, description, start: startDate, durationMinutes })
    window.open(url, '_blank')
  }

  const handleIcal = () => {
    const content = buildIcsContent({ title, description, start: startDate, durationMinutes })
    downloadIcsFile(content, `reuniao-${startDate.getTime()}.ics`)
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm">
          <Calendar className="w-4 h-4 mr-2" />
          Adicionar à Agenda
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel>Escolher calendário</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={handleGoogle}>
          <Globe className="w-4 h-4 mr-2" />
          Adicionar ao Google Agenda
        </DropdownMenuItem>
        <DropdownMenuItem onClick={handleIcal}>
          <Download className="w-4 h-4 mr-2" />
          Adicionar ao iOS/Apple Calendar
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
