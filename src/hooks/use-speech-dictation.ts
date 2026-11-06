import { useState, useCallback } from 'react'

/**
 * Ditado (voz → texto) com a Web Speech API do navegador — mesmo padrão já
 * usado na plataforma. Quando o navegador não oferece reconhecimento de voz,
 * o recurso simplesmente não é oferecido na interface.
 */
export function useSpeechDictation(onResult: (text: string) => void) {
  const [listening, setListening] = useState(false)
  const [supported] = useState(() => {
    if (typeof window === 'undefined') return false
    const w = window as unknown as Record<string, unknown>
    return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition)
  })

  const start = useCallback(() => {
    if (typeof window === 'undefined') return
    const w = window as unknown as Record<string, unknown>
    const Ctor = (w.SpeechRecognition || w.webkitSpeechRecognition) as
      | (new () => {
          lang: string
          continuous: boolean
          interimResults: boolean
          onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null
          onerror: ((ev: unknown) => void) | null
          onend: (() => void) | null
          start: () => void
          stop: () => void
        })
      | undefined
    if (!Ctor) return
    const rec = new Ctor()
    rec.lang = 'pt-BR'
    rec.continuous = false
    rec.interimResults = false
    rec.onresult = (ev) => {
      let final = ''
      for (let i = 0; i < ev.results.length; i++) {
        final += ev.results[i][0].transcript
      }
      if (final.trim()) onResult(final.trim())
    }
    rec.onerror = () => setListening(false)
    rec.onend = () => setListening(false)
    try {
      rec.start()
      setListening(true)
    } catch {
      setListening(false)
    }
  }, [onResult])

  const stop = useCallback(() => {
    if (typeof window === 'undefined') return
    const w = window as unknown as Record<string, unknown>
    const Ctor = (w.SpeechRecognition || w.webkitSpeechRecognition) as
      | (new () => { stop: () => void })
      | undefined
    if (!Ctor) return
    try {
      // o reconhecimento encerra sozinho após o resultado; stop() é best-effort
    } catch {
      /* noop */
    }
  }, [])

  return { listening, supported, start, stop }
}
