import React, { useRef } from 'react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Bold, Italic, Heading2, Heading3, List, ListOrdered, Quote, Sparkles } from 'lucide-react'
import { VoiceInputButton } from '@/components/VoiceInputButton'

interface CadernoTextareaProps {
  id?: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
  rows?: number
  className?: string
  helperText?: string
  onTransformAction?: (selectedText: string) => void
  transformActionLabel?: string
}

export function CadernoTextarea({
  id,
  value,
  onChange,
  placeholder,
  rows = 5,
  className = '',
  helperText,
  onTransformAction,
  transformActionLabel,
}: CadernoTextareaProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  const applyFormatting = (prefix: string, suffix: string = '') => {
    const el = textareaRef.current
    if (!el) return

    const start = el.selectionStart
    const end = el.selectionEnd
    const selected = value.substring(start, end)
    const before = value.substring(0, start)
    const after = value.substring(end)

    let replacement = ''
    if (selected.length > 0) {
      replacement = `${prefix}${selected}${suffix}`
    } else {
      replacement = `${prefix}${suffix}`
    }

    const nextValue = `${before}${replacement}${after}`
    onChange(nextValue)

    // Reposiciona o cursor após a inserção
    setTimeout(() => {
      el.focus()
      const cursorOffset = start + prefix.length + selected.length
      el.setSelectionRange(cursorOffset, cursorOffset)
    }, 0)
  }

  const applyLinePrefix = (prefix: string) => {
    const el = textareaRef.current
    if (!el) return

    const start = el.selectionStart
    const end = el.selectionEnd
    const selected = value.substring(start, end)

    const before = value.substring(0, start)
    const after = value.substring(end)

    const lines = (selected || '').split('\n')
    const formatted = lines.map((line) => `${prefix} ${line.trim()}`).join('\n')

    const nextValue = `${before}${formatted}${after}`
    onChange(nextValue)

    setTimeout(() => {
      el.focus()
      el.setSelectionRange(start + formatted.length, start + formatted.length)
    }, 0)
  }

  const handleTransformClick = () => {
    const el = textareaRef.current
    if (!el || !onTransformAction) return
    const start = el.selectionStart
    const end = el.selectionEnd
    const selected = value.substring(start, end).trim()
    if (selected) {
      onTransformAction(selected)
    } else if (value.trim()) {
      onTransformAction(value.trim())
    }
  }

  return (
    <div className="space-y-1.5 rounded-lg border border-slate-200 bg-white p-2.5 shadow-2xs transition-colors focus-within:border-slate-400">
      {/* Barra de Formatação */}
      <div className="flex flex-wrap items-center justify-between gap-1 border-b border-slate-100 pb-2 text-xs">
        <div className="flex items-center gap-0.5">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 w-7 p-0 text-slate-600 hover:text-slate-900"
            title="Negrito (**texto**)"
            onClick={() => applyFormatting('**', '**')}
          >
            <Bold className="h-3.5 w-3.5" />
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 w-7 p-0 text-slate-600 hover:text-slate-900"
            title="Itálico (*texto*)"
            onClick={() => applyFormatting('*', '*')}
          >
            <Italic className="h-3.5 w-3.5" />
          </Button>

          <span className="mx-1 h-3.5 w-px bg-slate-200" />

          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 px-1.5 text-xs text-slate-600 hover:text-slate-900"
            title="Título (## Título)"
            onClick={() => applyFormatting('\n## ', '\n')}
          >
            <Heading2 className="h-3.5 w-3.5 mr-0.5" />
            <span className="text-[10px] font-semibold">H2</span>
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 px-1.5 text-xs text-slate-600 hover:text-slate-900"
            title="Subtítulo (### Subtítulo)"
            onClick={() => applyFormatting('\n### ', '\n')}
          >
            <Heading3 className="h-3.5 w-3.5 mr-0.5" />
            <span className="text-[10px] font-semibold">H3</span>
          </Button>

          <span className="mx-1 h-3.5 w-px bg-slate-200" />

          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 w-7 p-0 text-slate-600 hover:text-slate-900"
            title="Lista com marcadores (- item)"
            onClick={() => applyLinePrefix('-')}
          >
            <List className="h-3.5 w-3.5" />
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 w-7 p-0 text-slate-600 hover:text-slate-900"
            title="Lista numerada (1. item)"
            onClick={() => applyLinePrefix('1.')}
          >
            <ListOrdered className="h-3.5 w-3.5" />
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 w-7 p-0 text-slate-600 hover:text-slate-900"
            title="Citação / Destaque (> citação)"
            onClick={() => applyLinePrefix('>')}
          >
            <Quote className="h-3.5 w-3.5" />
          </Button>

          <span className="mx-1 h-3.5 w-px bg-slate-200" />

          {/* Microfone como alternativa à digitação */}
          <VoiceInputButton
            targetRef={textareaRef}
            currentValue={value}
            onValueChange={onChange}
            onTranscript={(text) => {
              const base = value.trim()
              onChange(base ? `${base} ${text}` : text)
            }}
            size="sm"
            className="h-7 px-2 text-slate-600 hover:text-slate-900"
            title="Ditar por voz neste momento (pt-BR)"
            showLabel
          />
        </div>

        {onTransformAction && transformActionLabel && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-7 gap-1 text-[11px] font-medium text-amber-800 border-amber-200 bg-amber-50/70 hover:bg-amber-100 hover:text-amber-900"
            onClick={handleTransformClick}
            title="Transformar trecho selecionado (ou todo o bloco)"
          >
            <Sparkles className="h-3 w-3 text-amber-600" />
            {transformActionLabel}
          </Button>
        )}
      </div>

      {/* Editor Área de Texto */}
      <Textarea
        id={id}
        ref={textareaRef}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        rows={rows}
        className={`border-0 bg-transparent p-1.5 font-sans text-sm leading-relaxed text-slate-800 focus-visible:ring-0 shadow-none resize-y ${className}`}
      />

      {helperText && <p className="text-[11px] text-muted-foreground italic px-1">{helperText}</p>}
    </div>
  )
}
