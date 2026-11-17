import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  getStructuredInstrument,
  saveStructuredInstrument,
  publishStructuredInstrument,
  StructuredAnswerType,
  StructuredSectionData,
  STRUCTURED_ANSWER_TYPE_LABELS,
} from '@/services/structured-surveys'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import { useToast } from '@/hooks/use-toast'
import { extractFieldErrors } from '@/lib/pocketbase/errors'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  ArrowLeft,
  ArrowDown,
  ArrowUp,
  Plus,
  Trash2,
  Eye,
  Save,
  Send,
  ChevronDown,
  ChevronUp,
} from 'lucide-react'

const ANSWER_TYPES = Object.keys(STRUCTURED_ANSWER_TYPE_LABELS) as StructuredAnswerType[]

/** Validação client-side espelhando os campos required do banco (evita 400 genérico). */
function validateStructure(sections: StructuredSectionData[]): string | null {
  let globalQ = 1
  for (let s = 0; s < sections.length; s++) {
    const sec = sections[s]
    if (!sec.title.trim()) return `Informe o título da Seção ${s + 1}.`
    for (const q of sec.questions) {
      if (!q.text.trim()) return `Informe o enunciado da pergunta ${globalQ}.`
      if (q.answer_type === 'escolha_unica') {
        if (q.options.length === 0)
          return `A pergunta ${globalQ} (escolha única) precisa de pelo menos uma alternativa.`
        for (let o = 0; o < q.options.length; o++) {
          if (!q.options[o].text.trim())
            return `Informe o texto da alternativa ${o + 1} da pergunta ${globalQ}.`
        }
      }
      globalQ++
    }
  }
  return null
}

function describeError(err: any): string {
  const fieldErrors = extractFieldErrors(err)
  const first = Object.values(fieldErrors)[0]
  if (first) return String(first)
  return String(err?.message ?? err)
}

function emptyQuestion(): StructuredSectionData['questions'][number] {
  return {
    text: '',
    complementary_text: '',
    answer_type: 'texto_longo',
    required: false,
    order: 0,
    options: [],
  }
}

function emptySection(): StructuredSectionData {
  return { title: '', order: 0, questions: [] }
}

export default function InstrumentBuilder() {
  const { id, mode } = useParams()
  const navigate = useNavigate()
  const { toast } = useToast()
  const isNew = !id

  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [welcomeText, setWelcomeText] = useState('')
  const [sections, setSections] = useState<StructuredSectionData[]>([])
  const [status, setStatus] = useState<'rascunho' | 'publicado'>('rascunho')
  const [currentVersion, setCurrentVersion] = useState(0)
  const [loading, setLoading] = useState(!isNew)
  const [saving, setSaving] = useState(false)
  const [previewOpen, setPreviewOpen] = useState(false)
  const [publishOpen, setPublishOpen] = useState(false)

  useEffect(() => {
    if (!id) return
    getStructuredInstrument(id)
      .then((full) => {
        if (!full) {
          toast({ title: 'Instrumento não encontrado', variant: 'destructive' })
          navigate('/pesquisas')
          return
        }
        setTitle(full.title)
        setDescription(full.description)
        setWelcomeText(full.welcome_text)
        setSections(full.sections)
        setStatus(full.status)
        setCurrentVersion(full.current_version)
      })
      .catch((err) => {
        toast({
          title: 'Erro ao carregar instrumento',
          description: String(err?.message ?? err),
          variant: 'destructive',
        })
        navigate('/pesquisas')
      })
      .finally(() => setLoading(false))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  const locked = currentVersion > 0
  const structureEditable = !locked

  const updateSection = (sIdx: number, patch: Partial<StructuredSectionData>) => {
    setSections((prev) => prev.map((s, i) => (i === sIdx ? { ...s, ...patch } : s)))
  }

  const updateQuestion = (
    sIdx: number,
    qIdx: number,
    patch: Partial<StructuredSectionData['questions'][number]>,
  ) => {
    setSections((prev) =>
      prev.map((s, i) =>
        i === sIdx
          ? {
              ...s,
              questions: s.questions.map((q, j) => (j === qIdx ? { ...q, ...patch } : q)),
            }
          : s,
      ),
    )
  }

  const moveSection = (sIdx: number, dir: -1 | 1) => {
    setSections((prev) => {
      const next = [...prev]
      const target = sIdx + dir
      if (target < 0 || target >= next.length) return prev
      ;[next[sIdx], next[target]] = [next[target], next[sIdx]]
      return next
    })
  }

  const moveQuestion = (sIdx: number, qIdx: number, dir: -1 | 1) => {
    setSections((prev) => {
      const next = [...prev]
      const qs = [...next[sIdx].questions]
      const target = qIdx + dir
      if (target < 0 || target >= qs.length) return prev
      ;[qs[qIdx], qs[target]] = [qs[target], qs[qIdx]]
      next[sIdx] = { ...next[sIdx], questions: qs }
      return next
    })
  }

  const totalQuestions = useMemo(
    () => sections.reduce((acc, s) => acc + s.questions.length, 0),
    [sections],
  )

  const handleSave = async () => {
    if (!title.trim()) {
      toast({ title: 'Informe o título do instrumento', variant: 'destructive' })
      return
    }
    if (totalQuestions === 0) {
      toast({
        title: 'Adicione pelo menos uma pergunta',
        description: 'Crie uma seção e inclua perguntas nela.',
        variant: 'destructive',
      })
      return
    }
    const structureError = validateStructure(sections)
    if (structureError) {
      toast({ title: structureError, variant: 'destructive' })
      return
    }
    setSaving(true)
    try {
      const res = await saveStructuredInstrument({
        id,
        title: title.trim(),
        description: description.trim(),
        welcome_text: welcomeText,
        status,
        current_version: currentVersion,
        sections,
      })
      toast({ title: 'Rascunho salvo' })
      if (isNew) navigate(`/pesquisas/${res.id}/editar`, { replace: true })
      else setSections((prev) => prev) // already saved
    } catch (err: any) {
      toast({
        title: 'Erro ao salvar',
        description: describeError(err),
        variant: 'destructive',
      })
    } finally {
      setSaving(false)
    }
  }

  const handlePublish = async () => {
    let instrumentId: string | undefined = id
    if (!title.trim()) {
      toast({ title: 'Informe o título do instrumento', variant: 'destructive' })
      return
    }
    if (totalQuestions === 0) {
      toast({
        title: 'Adicione pelo menos uma pergunta',
        description: 'Crie uma seção e inclua perguntas nela.',
        variant: 'destructive',
      })
      return
    }
    const structureError = validateStructure(sections)
    if (structureError) {
      toast({ title: structureError, variant: 'destructive' })
      return
    }
    // Sempre grava a estrutura corrente antes de congelar o snapshot: sem isso,
    // editar um rascunho e publicar direto publicaria a versão antiga do banco.
    setSaving(true)
    try {
      const res = await saveStructuredInstrument({
        id,
        title: title.trim(),
        description: description.trim(),
        welcome_text: welcomeText,
        status: 'rascunho',
        current_version: 0,
        sections,
      })
      instrumentId = res.id
    } catch (err: any) {
      toast({
        title: 'Erro ao salvar antes de publicar',
        description: describeError(err),
        variant: 'destructive',
      })
      setSaving(false)
      return
    }
    try {
      const ver = await publishStructuredInstrument(instrumentId!)
      setCurrentVersion(ver)
      setStatus('publicado')
      setPublishOpen(false)
      toast({ title: `Versão ${ver} publicada` })
      if (isNew) navigate(`/pesquisas/${instrumentId}/editar`, { replace: true })
      else window.location.reload()
    } catch (err: any) {
      toast({
        title: 'Erro ao publicar',
        description: describeError(err),
        variant: 'destructive',
      })
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="space-y-6 max-w-4xl mx-auto">
        <Skeleton className="h-9 w-72" />
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    )
  }

  return (
    <div className="space-y-6 max-w-4xl mx-auto animate-in fade-in duration-300">
      <div className="flex items-center gap-3">
        <Button asChild variant="ghost" size="sm" className="gap-1.5">
          <Link to="/pesquisas">
            <ArrowLeft className="w-4 h-4" />
            Pesquisas
          </Link>
        </Button>
        {locked && (
          <Badge variant="outline" className="bg-amber-50 text-amber-800 border-amber-200">
            Publicado v{currentVersion} — estrutura imutável
          </Badge>
        )}
      </div>

      <div>
        <h1 className="text-2xl font-serif font-bold text-stone-900 tracking-tight">
          {isNew ? 'Nova pesquisa' : 'Editar instrumento'}
        </h1>
        <p className="text-sm text-stone-600 mt-1">
          Estruture o instrumento em seções e perguntas. Salve como rascunho, visualize a prévia e
          publique a versão quando estiver pronto.
        </p>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="font-serif text-lg">Identificação</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="title">Título</Label>
            <Input
              id="title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              disabled={locked}
              placeholder="Ex.: Balanço do Desafio — Ibrafer | Ciclo 2"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="description">Descrição</Label>
            <Textarea
              id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              disabled={locked}
              rows={2}
              placeholder="Para que serve este instrumento e quem responde."
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="welcome">Texto de acolhimento (mensagem inicial)</Label>
            <Textarea
              id="welcome"
              value={welcomeText}
              onChange={(e) => setWelcomeText(e.target.value)}
              disabled={locked}
              rows={6}
              placeholder="Mensagem que o respondente verá ao abrir a pesquisa."
            />
          </div>
        </CardContent>
      </Card>

      {sections.map((section, sIdx) => (
        <Card key={sIdx}>
          <CardHeader className="pb-2 flex flex-row items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-primary bg-primary/10 rounded px-2 py-0.5">
                Seção {sIdx + 1}
              </span>
              <Input
                value={section.title}
                onChange={(e) => updateSection(sIdx, { title: e.target.value })}
                disabled={locked}
                placeholder="Título da seção"
                className="font-serif font-semibold border-none px-1 focus-visible:ring-0"
              />
            </div>
            <div className="flex items-center gap-1">
              <Button
                size="icon"
                variant="ghost"
                className="h-7 w-7"
                disabled={locked || sIdx === 0}
                onClick={() => moveSection(sIdx, -1)}
              >
                <ChevronUp className="w-4 h-4" />
              </Button>
              <Button
                size="icon"
                variant="ghost"
                className="h-7 w-7"
                disabled={locked || sIdx === sections.length - 1}
                onClick={() => moveSection(sIdx, 1)}
              >
                <ChevronDown className="w-4 h-4" />
              </Button>
              <Button
                size="icon"
                variant="ghost"
                className="h-7 w-7 text-red-600"
                disabled={locked}
                onClick={() => setSections((prev) => prev.filter((_, i) => i !== sIdx))}
              >
                <Trash2 className="w-4 h-4" />
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {section.questions.map((q, qIdx) => (
              <div
                key={qIdx}
                className="border border-stone-200 rounded-lg p-3 bg-stone-50/50 space-y-3"
              >
                <div className="flex items-start gap-2">
                  <span className="text-xs font-semibold text-stone-500 mt-2.5 shrink-0">
                    {qIdx + 1}.
                  </span>
                  <Textarea
                    value={q.text}
                    onChange={(e) => updateQuestion(sIdx, qIdx, { text: e.target.value })}
                    disabled={locked}
                    rows={2}
                    placeholder="Enunciado da pergunta"
                  />
                  <div className="flex flex-col gap-0.5 shrink-0">
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-6 w-6"
                      disabled={locked || qIdx === 0}
                      onClick={() => moveQuestion(sIdx, qIdx, -1)}
                    >
                      <ArrowUp className="w-3 h-3" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-6 w-6"
                      disabled={locked || qIdx === section.questions.length - 1}
                      onClick={() => moveQuestion(sIdx, qIdx, 1)}
                    >
                      <ArrowDown className="w-3 h-3" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-6 w-6 text-red-600"
                      disabled={locked}
                      onClick={() =>
                        updateSection(sIdx, {
                          questions: section.questions.filter((_, j) => j !== qIdx),
                        })
                      }
                    >
                      <Trash2 className="w-3 h-3" />
                    </Button>
                  </div>
                </div>
                <div className="flex flex-wrap items-end gap-3 pl-6">
                  <div className="space-y-1 w-48">
                    <Label className="text-xs text-stone-500">Tipo de resposta</Label>
                    <select
                      className="w-full h-9 rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs"
                      value={q.answer_type}
                      disabled={locked}
                      onChange={(e) =>
                        updateQuestion(sIdx, qIdx, {
                          answer_type: e.target.value as StructuredAnswerType,
                          options:
                            e.target.value === 'escolha_unica' && q.options.length === 0
                              ? [{ text: '', order: 1 }]
                              : q.answer_type === 'escolha_unica' &&
                                  e.target.value !== 'escolha_unica'
                                ? []
                                : q.options,
                        })
                      }
                    >
                      {ANSWER_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {STRUCTURED_ANSWER_TYPE_LABELS[t]}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex items-center gap-2 pb-1.5">
                    <Switch
                      id={`req-${sIdx}-${qIdx}`}
                      checked={q.required}
                      disabled={locked}
                      onCheckedChange={(v) => updateQuestion(sIdx, qIdx, { required: v })}
                    />
                    <Label htmlFor={`req-${sIdx}-${qIdx}`} className="text-xs text-stone-600">
                      Obrigatória
                    </Label>
                  </div>
                </div>
                {(q.answer_type === 'texto_longo' || q.answer_type === 'texto_ou_audio') && (
                  <div className="pl-6 space-y-1">
                    <Label className="text-xs text-stone-500">Texto complementar (opcional)</Label>
                    <Input
                      value={q.complementary_text}
                      onChange={(e) =>
                        updateQuestion(sIdx, qIdx, { complementary_text: e.target.value })
                      }
                      disabled={locked}
                      placeholder="Ex.: (Considere as riquezas esperadas no corpo, na mente e na alma)"
                    />
                  </div>
                )}
                {q.answer_type === 'escolha_unica' && (
                  <div className="pl-6 space-y-1.5">
                    <Label className="text-xs text-stone-500">
                      Alternativas (na ordem de exibição)
                    </Label>
                    {q.options.map((opt, oIdx) => (
                      <div key={oIdx} className="flex items-center gap-1.5">
                        <Input
                          value={opt.text}
                          onChange={(e) =>
                            updateQuestion(sIdx, qIdx, {
                              options: q.options.map((o, i) =>
                                i === oIdx ? { ...o, text: e.target.value } : o,
                              ),
                            })
                          }
                          disabled={locked}
                          placeholder={`Alternativa ${oIdx + 1}`}
                        />
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-8 w-8 text-red-600 shrink-0"
                          disabled={locked}
                          onClick={() =>
                            updateQuestion(sIdx, qIdx, {
                              options: q.options.filter((_, i) => i !== oIdx),
                            })
                          }
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    ))}
                    <Button
                      size="sm"
                      variant="outline"
                      className="gap-1"
                      disabled={locked}
                      onClick={() =>
                        updateQuestion(sIdx, qIdx, {
                          options: [...q.options, { text: '', order: q.options.length + 1 }],
                        })
                      }
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Alternativa
                    </Button>
                  </div>
                )}
              </div>
            ))}
            <Button
              size="sm"
              variant="outline"
              className="gap-1.5"
              disabled={locked}
              onClick={() =>
                updateSection(sIdx, { questions: [...section.questions, emptyQuestion()] })
              }
            >
              <Plus className="w-3.5 h-3.5" />
              Pergunta
            </Button>
          </CardContent>
        </Card>
      ))}

      <Button
        variant="outline"
        className="gap-1.5"
        disabled={locked}
        onClick={() => setSections((prev) => [...prev, emptySection()])}
      >
        <Plus className="w-4 h-4" />
        Nova seção
      </Button>

      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-stone-200">
        <Button onClick={handleSave} disabled={saving || locked} className="gap-1.5">
          <Save className="w-4 h-4" />
          {saving ? 'Salvando…' : 'Salvar rascunho'}
        </Button>
        <Button
          variant="outline"
          className="gap-1.5"
          onClick={() => setPreviewOpen(true)}
          disabled={totalQuestions === 0}
        >
          <Eye className="w-4 h-4" />
          Prévia
        </Button>
        {structureEditable && (
          <Button
            variant="default"
            className="gap-1.5 bg-emerald-700 hover:bg-emerald-800 text-white"
            disabled={saving || totalQuestions === 0}
            onClick={() => setPublishOpen(true)}
          >
            <Send className="w-4 h-4" />
            Publicar versão
          </Button>
        )}
      </div>

      {/* Prévia */}
      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-serif">{title || 'Prévia do instrumento'}</DialogTitle>
            <DialogDescription>{description}</DialogDescription>
          </DialogHeader>
          {welcomeText && (
            <div className="bg-stone-50 border border-stone-200 rounded-lg p-4 text-sm text-stone-700 whitespace-pre-wrap">
              {welcomeText}
            </div>
          )}
          <div className="space-y-4">
            {sections.map((s, si) => (
              <div key={si}>
                <h3 className="font-serif font-semibold text-stone-800 text-sm mb-2">
                  {s.title || `Seção ${si + 1}`}
                </h3>
                <div className="space-y-2">
                  {s.questions.map((q, qi) => (
                    <div
                      key={qi}
                      className="border border-stone-200 rounded-lg p-3 bg-white space-y-1.5"
                    >
                      <p className="text-sm font-medium text-stone-800">
                        {qi + 1}. {q.text || '—'}{' '}
                        {q.required && <span className="text-red-500">*</span>}
                      </p>
                      {q.complementary_text && (
                        <p className="text-xs text-stone-500 italic">{q.complementary_text}</p>
                      )}
                      {q.answer_type === 'escolha_unica' && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {q.options.map((o, oi) => (
                            <Badge
                              key={oi}
                              variant="outline"
                              className="text-xs border-stone-300 text-stone-600"
                            >
                              {o.text || `Opção ${oi + 1}`}
                            </Badge>
                          ))}
                        </div>
                      )}
                      {q.answer_type === 'texto_curto' && (
                        <div className="h-8 rounded-md border border-stone-200 bg-stone-50" />
                      )}
                      {(q.answer_type === 'texto_longo' || q.answer_type === 'texto_ou_audio') && (
                        <div className="h-16 rounded-md border border-stone-200 bg-stone-50 flex items-center justify-center text-xs text-stone-400">
                          {q.answer_type === 'texto_ou_audio'
                            ? 'Texto ou gravação de áudio'
                            : 'Texto'}
                        </div>
                      )}
                      {q.answer_type === 'ordenacao' && (
                        <div className="h-8 rounded-md border border-dashed border-stone-300 bg-stone-50 flex items-center justify-center text-xs text-stone-400">
                          Ordenação
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>

      {/* Confirmar publicação */}
      <Dialog open={publishOpen} onOpenChange={setPublishOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Publicar versão {currentVersion + 1}?</DialogTitle>
            <DialogDescription>
              A versão publicada vira snapshot imutável: as seções, perguntas e alternativas não
              poderão mais ser alteradas retroativamente por este instrumento. Ainda não cria
              aplicação por Obra (Bloco 2).
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPublishOpen(false)}>
              Cancelar
            </Button>
            <Button
              className="bg-emerald-700 hover:bg-emerald-800 text-white"
              onClick={handlePublish}
              disabled={saving}
            >
              {saving ? 'Publicando…' : 'Publicar'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
