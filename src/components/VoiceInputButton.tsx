import React, { useRef, useState, useCallback, useEffect } from 'react'
import { Mic, MicOff, Square, X, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useToast } from '@/hooks/use-toast'

export interface VoiceInputButtonProps {
  /**
   * Chamado quando o texto for transcrito.
   * Se targetRef for fornecido, também tenta inserir na posição do cursor do elemento HTML.
   */
  onTranscript: (text: string) => void
  /**
   * Ref opcional para o textarea/input HTML para permitir inserção precisa na posição do cursor.
   */
  targetRef?: React.RefObject<HTMLTextAreaElement | HTMLInputElement | null>
  /**
   * Texto atual do campo (para mesclagem quando targetRef não tiver selectionRange).
   */
  currentValue?: string
  /**
   * Setter opcional do estado pai caso queira que o componente atualize diretamente.
   */
  onValueChange?: (value: string) => void
  /**
   * Classes adicionais no botão
   */
  className?: string
  /**
   * Variante do botão: 'ghost' | 'outline' | 'default' | 'secondary'
   */
  variant?: 'ghost' | 'outline' | 'default' | 'secondary'
  /**
   * Tamanho: 'sm' | 'default' | 'icon'
   */
  size?: 'sm' | 'default' | 'icon'
  /**
   * Rótulo de texto opcional ao lado do ícone (ex: "Ditar")
   */
  showLabel?: boolean
  /**
   * Desabilitado
   */
  disabled?: boolean
  /**
   * Título/tooltip customizado
   */
  title?: string
}

/**
 * Componente reutilizável de entrada por voz como alternativa à digitação.
 *
 * Características essenciais:
 * - Transcrição fiel ao que foi dito via Web Speech API nativa em 'pt-BR' (sem nenhuma IA interpretando/resumindo/classificando)
 * - Inicia captação somente sob clique explícito (nenhuma gravação automática)
 * - Permite concluir a captação (stop) ou cancelar (cancel) sem alterar o texto anterior
 * - Insere a transcrição diretamente no campo na posição do cursor quando disponível, ou ao final preservando o conteúdo existente
 * - Erros de permissão/microfone comunicados via toast claro e amigável sem apagar conteúdo
 * - Áudio não é armazenado permanentemente (descartado imediatamente pelo navegador)
 * - Não aciona publicação nem conclusão automática de nenhum formulário
 */
export function VoiceInputButton({
  onTranscript,
  targetRef,
  currentValue = '',
  onValueChange,
  className = '',
  variant = 'ghost',
  size = 'sm',
  showLabel = false,
  disabled = false,
  title = 'Ditar por voz (pt-BR)',
}: VoiceInputButtonProps) {
  const { toast } = useToast()
  const [listening, setListening] = useState(false)
  const [interimText, setInterimText] = useState('')
  const recognitionRef = useRef<any>(null)
  const isCancelledRef = useRef(false)
  const capturedTextRef = useRef('')

  // Verifica suporte à Web Speech API
  const isSupported =
    typeof window !== 'undefined' &&
    Boolean((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition)

  const stopRecognition = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop()
      } catch {
        /* noop */
      }
    }
    setListening(false)
    setInterimText('')
  }, [])

  const cancelRecognition = useCallback(() => {
    isCancelledRef.current = true
    capturedTextRef.current = ''
    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort()
      } catch {
        /* noop */
      }
    }
    setListening(false)
    setInterimText('')
    toast({
      description: 'Ditado cancelado. Seu texto original foi preservado.',
    })
  }, [toast])

  const applyTranscription = useCallback(
    (textToInsert: string) => {
      const trimmed = textToInsert.trim()
      if (!trimmed) return

      // Tenta inserção na posição do cursor se targetRef estiver disponível
      const el = targetRef?.current
      if (el && typeof el.selectionStart === 'number' && typeof el.selectionEnd === 'number') {
        const start = el.selectionStart
        const end = el.selectionEnd
        const rawVal = el.value || currentValue || ''
        const before = rawVal.substring(0, start)
        const after = rawVal.substring(end)

        // Adiciona espaçamento inteligente
        const needLeadingSpace =
          before.length > 0 && !before.endsWith(' ') && !before.endsWith('\n')
        const needTrailingSpace =
          after.length > 0 && !after.startsWith(' ') && !after.startsWith('\n')

        const inserted = `${needLeadingSpace ? ' ' : ''}${trimmed}${needTrailingSpace ? ' ' : ''}`
        const nextValue = `${before}${inserted}${after}`

        if (onValueChange) {
          onValueChange(nextValue)
        } else {
          onTranscript(inserted)
        }

        // Reposiciona o cursor após a inserção
        setTimeout(() => {
          try {
            el.focus()
            const newPos = start + inserted.length
            el.setSelectionRange(newPos, newPos)
          } catch {
            /* noop */
          }
        }, 20)
        return
      }

      // Fallback: se não há cursor acessível, insere preservando o conteúdo existente ao final
      if (onValueChange) {
        const base = (currentValue || '').trim()
        const nextValue = base ? `${base} ${trimmed}` : trimmed
        onValueChange(nextValue)
      } else {
        onTranscript(trimmed)
      }
    },
    [targetRef, currentValue, onValueChange, onTranscript],
  )

  const startRecognition = useCallback(() => {
    if (!isSupported) {
      toast({
        title: 'Reconhecimento de voz não suportado',
        description:
          'Seu navegador não possui suporte ao ditado de voz nativo (Web Speech API). Digite normalmente.',
        variant: 'destructive',
      })
      return
    }

    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
    if (!SpeechRecognition) return

    try {
      const rec = new SpeechRecognition()
      rec.lang = 'pt-BR'
      rec.continuous = true
      rec.interimResults = true

      isCancelledRef.current = false
      capturedTextRef.current = ''
      setInterimText('')

      rec.onstart = () => {
        setListening(true)
      }

      rec.onresult = (event: any) => {
        if (isCancelledRef.current) return

        let finalTranscript = ''
        let currentInterim = ''

        for (let i = 0; i < event.results.length; i++) {
          const item = event.results[i]
          const piece = item[0]?.transcript || ''
          if (item.isFinal) {
            finalTranscript += (finalTranscript ? ' ' : '') + piece.trim()
          } else {
            currentInterim += (currentInterim ? ' ' : '') + piece.trim()
          }
        }

        if (finalTranscript) {
          capturedTextRef.current = finalTranscript
        }
        setInterimText(currentInterim || finalTranscript)
      }

      rec.onerror = (event: any) => {
        console.warn('[VoiceInputButton error]', event)
        setListening(false)
        setInterimText('')

        if (isCancelledRef.current) return

        if (event.error === 'not-allowed' || event.error === 'permission-denied') {
          toast({
            title: 'Permissão de microfone negada',
            description:
              'Por favor, libere o acesso ao microfone no navegador para usar o ditado por voz. Seu texto anterior está intacto.',
            variant: 'destructive',
          })
        } else if (event.error === 'no-speech') {
          // Apenas silêncio — encerra sem alarme
        } else if (event.error !== 'aborted') {
          toast({
            title: 'Não foi possível captar o áudio',
            description: `Ocorreu uma instabilidade na captação (${event.error || 'erro desconhecido'}). Seu texto existente foi preservado.`,
            variant: 'destructive',
          })
        }
      }

      rec.onend = () => {
        setListening(false)
        setInterimText('')
        if (!isCancelledRef.current && capturedTextRef.current.trim()) {
          applyTranscription(capturedTextRef.current)
          capturedTextRef.current = ''
        }
      }

      recognitionRef.current = rec
      rec.start()
    } catch (err) {
      console.error('[VoiceInputButton start error]', err)
      setListening(false)
      toast({
        title: 'Erro ao iniciar microfone',
        description: 'Não foi possível ativar o microfone. Verifique suas permissões.',
        variant: 'destructive',
      })
    }
  }, [isSupported, toast, applyTranscription])

  // Cleanup ao desmontar
  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort()
        } catch {
          /* noop */
        }
      }
    }
  }, [])

  if (!isSupported) {
    return null
  }

  if (listening) {
    return (
      <div className="inline-flex items-center gap-1 bg-red-50/90 text-red-700 border border-red-200 rounded-md px-2 py-0.5 text-xs animate-pulse">
        <span className="relative flex h-2 w-2">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75" />
          <span className="relative inline-flex rounded-full h-2 w-2 bg-red-600" />
        </span>
        <span className="font-medium text-[11px] truncate max-w-[120px]">
          {interimText ? interimText : 'Ouvindo...'}
        </span>

        {/* Concluir ditado */}
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={(e) => {
            e.preventDefault()
            e.stopPropagation()
            stopRecognition()
          }}
          className="h-5 px-1 text-red-800 hover:bg-red-100 hover:text-red-900 ml-1"
          title="Concluir e inserir fala no campo"
        >
          <Square className="h-2.5 w-2.5 fill-current mr-0.5" />
          <span className="text-[10px]">Concluir</span>
        </Button>

        {/* Cancelar sem alterar texto */}
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={(e) => {
            e.preventDefault()
            e.stopPropagation()
            cancelRecognition()
          }}
          className="h-5 w-5 p-0 text-red-600 hover:bg-red-100 hover:text-red-900"
          title="Cancelar ditado (preserva o texto anterior)"
        >
          <X className="h-3 w-3" />
        </Button>
      </div>
    )
  }

  return (
    <Button
      type="button"
      variant={variant}
      size={size}
      disabled={disabled}
      onClick={(e) => {
        e.preventDefault()
        e.stopPropagation()
        startRecognition()
      }}
      className={`text-slate-600 hover:text-slate-900 hover:bg-slate-100 ${className}`}
      title={title}
    >
      <Mic className="h-3.5 w-3.5" />
      {showLabel && <span className="ml-1 text-xs">Ditar</span>}
    </Button>
  )
}
