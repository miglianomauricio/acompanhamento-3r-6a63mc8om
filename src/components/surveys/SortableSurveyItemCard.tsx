import React from 'react'
import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { Button } from '@/components/ui/button'
import { GripVertical, ChevronUp, ChevronDown } from 'lucide-react'
import { cn } from '@/lib/utils'
import { SurveyItemRecord } from '@/services/surveys'

interface SortableSurveyItemCardProps {
  id: string // stable_id
  item: SurveyItemRecord
  position: number // 1 to 12
  isFirst: boolean
  isLast: boolean
  disabled?: boolean
  onMoveUp: () => void
  onMoveDown: () => void
}

export const SortableSurveyItemCard: React.FC<SortableSurveyItemCardProps> = ({
  id,
  item,
  position,
  isFirst,
  isLast,
  disabled,
  onMoveUp,
  onMoveDown,
}) => {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id,
    disabled,
  })

  const style: React.CSSProperties = {
    transform: CSS.Translate.toString(transform),
    transition,
    zIndex: isDragging ? 50 : undefined,
  }

  // Cores de ênfase visual sutil para os primeiros e últimos
  const isTopThree = position <= 3
  const isBottomThree = position >= 10

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        'group relative flex items-center gap-3 p-3.5 sm:p-4 rounded-xl border bg-white transition-all',
        isDragging
          ? 'shadow-xl border-primary ring-2 ring-primary/20 scale-[1.01] opacity-95 bg-amber-50/30'
          : 'border-stone-200/90 shadow-2xs hover:border-stone-300 hover:shadow-xs',
        isTopThree && !isDragging && 'border-primary/25 bg-primary/[0.02]',
        isBottomThree && !isDragging && 'opacity-90',
      )}
    >
      {/* Botão de arrastar (drag handle) com touch-action: none */}
      <div
        {...attributes}
        {...listeners}
        title="Arrastar para reorganizar"
        aria-label="Arrastar para reorganizar"
        className={cn(
          'flex items-center justify-center cursor-grab active:cursor-grabbing touch-none select-none p-1.5 -ml-1 text-stone-400 hover:text-stone-700 transition-colors',
          disabled && 'cursor-default opacity-40',
        )}
      >
        <GripVertical className="w-5 h-5" />
      </div>

      {/* Número da Posição Atual (1..12) */}
      <div
        className={cn(
          'w-8 h-8 sm:w-9 sm:h-9 shrink-0 rounded-full flex items-center justify-center font-serif font-bold text-sm sm:text-base border transition-colors',
          isTopThree
            ? 'bg-primary text-primary-foreground border-primary shadow-xs'
            : isBottomThree
              ? 'bg-stone-100 text-stone-500 border-stone-200'
              : 'bg-stone-50 text-stone-700 border-stone-300',
        )}
      >
        {position}
      </div>

      {/* Texto da Afirmação */}
      <div className="flex-1 min-w-0 pr-1">
        <p className="text-sm sm:text-base font-medium text-stone-800 leading-snug select-none">
          {item.texto}
        </p>
        <div className="mt-0.5 flex items-center gap-2 text-[11px] text-stone-400">
          {position === 1 && (
            <span className="text-primary font-semibold">★ Situação mais valorizada</span>
          )}
          {position === 12 && <span className="text-stone-500">Situação menos valorizada</span>}
        </div>
      </div>

      {/* Botões Acessíveis de Subir / Descer */}
      {!disabled && (
        <div className="flex flex-col gap-0.5 shrink-0 pl-1 border-l border-stone-100">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={onMoveUp}
            disabled={isFirst}
            title="Subir posição"
            aria-label={`Mover situação para cima (atualmente posição ${position})`}
            className="h-7 w-7 text-stone-500 hover:text-stone-900 disabled:opacity-20 hover:bg-stone-100 rounded-md"
          >
            <ChevronUp className="w-4 h-4" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={onMoveDown}
            disabled={isLast}
            title="Descer posição"
            aria-label={`Mover situação para baixo (atualmente posição ${position})`}
            className="h-7 w-7 text-stone-500 hover:text-stone-900 disabled:opacity-20 hover:bg-stone-100 rounded-md"
          >
            <ChevronDown className="w-4 h-4" />
          </Button>
        </div>
      )}
    </div>
  )
}
