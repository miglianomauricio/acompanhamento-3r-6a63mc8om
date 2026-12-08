import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Textarea } from '@/components/ui/textarea'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Loader2, ShieldCheck } from 'lucide-react'
import { MesaVazio } from '@/components/mesa/MesaPadrao'
import {
  atribuirPerfilMetanoia,
  getPerfisEHistorico,
  type HistoricoAtribuicao,
  type PerfilMetanoiaOpcao,
} from '@/services/perfil-metanoia'

const ROTULO_TIPO: Record<string, string> = {
  importado: 'Importado',
  reconhecido: 'Reconhecido',
}

type Etapa = 'formulario' | 'confirmacao' | 'gravando' | 'concluido'
type Erro =
  | { kind: 'duplicado'; message: string }
  | { kind: 'negado'; message: string }
  | { kind: 'erro'; message: string }

function dataBR(iso: string): string {
  if (!iso) return '—'
  const d = new Date(iso + 'T00:00:00')
  if (isNaN(d.getTime())) return iso
  return d.toLocaleDateString('pt-BR')
}

/**
 * AtribuirPerfilMetanoiaDialog — Bloco 3.4d. Atribuição individual do perfil
 * Metanoia (Master-only; gravação pela rota protegida no backend).
 *
 * Fluxo: seleção dos 13 perfis oficiais, data real da conquista, tipo
 * (importado | reconhecido), origem, observações opcionais → diálogo de
 * CONFIRMAÇÃO antes de gravar. Após gravar, o histórico da pessoa é recarregado
 * e o responsável (usuário Master logado) é registrado no backend.
 */
export function AtribuirPerfilMetanoiaDialog({
  open,
  onOpenChange,
  participantId,
  participantName,
  perfilVigenteId,
  usuarioNome,
  onAtribuido,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  participantId: string
  participantName: string
  perfilVigenteId: string
  usuarioNome: string
  onAtribuido: (perfil: PerfilMetanoiaOpcao) => void
}) {
  const [perfis, setPerfis] = useState<PerfilMetanoiaOpcao[]>([])
  const [historico, setHistorico] = useState<HistoricoAtribuicao[]>([])
  const [carregando, setCarregando] = useState(false)
  const [etapa, setEtapa] = useState<Etapa>('formulario')
  const [erro, setErro] = useState<Erro | null>(null)

  const [profileId, setProfileId] = useState('')
  const [data, setData] = useState('')
  const [tipo, setTipo] = useState<'importado' | 'reconhecido'>('reconhecido')
  const [origem, setOrigem] = useState('')
  const [notas, setNotas] = useState('')

  const abortRef = useRef(false)

  const carregar = useCallback(async () => {
    if (!participantId) return
    setCarregando(true)
    abortRef.current = false
    try {
      const res = await getPerfisEHistorico(participantId)
      if (abortRef.current) return
      setPerfis(res.perfis || [])
      setHistorico(res.historico || [])
    } catch {
      if (!abortRef.current) {
        setErro({ kind: 'erro', message: 'Não foi possível carregar os perfis oficiais.' })
      }
    } finally {
      if (!abortRef.current) setCarregando(false)
    }
  }, [participantId])

  useEffect(() => {
    if (open) {
      setEtapa('formulario')
      setErro(null)
      setProfileId('')
      setData('')
      setTipo('reconhecido')
      setOrigem('')
      setNotas('')
      carregar()
    } else {
      abortRef.current = true
    }
  }, [open, carregar])

  const perfilSelecionado = useMemo(
    () => perfis.find((p) => p.id === profileId) || null,
    [perfis, profileId],
  )

  const formularioValido = Boolean(profileId && data && tipo && origem.trim() !== '')

  async function confirmar() {
    if (!formularioValido || !perfilSelecionado) return
    setEtapa('gravando')
    setErro(null)
    const res = await atribuirPerfilMetanoia({
      participant_id: participantId,
      profile_id: profileId,
      assignment_type: tipo,
      assignment_date: data,
      assignment_origin: origem.trim(),
      notes: notas.trim() !== '' ? notas.trim() : undefined,
    })
    if (res.kind === 'ok') {
      setEtapa('concluido')
      await carregar()
      onAtribuido(res.perfil)
      return
    }
    if (res.kind === 'duplicado') {
      setErro({ kind: 'duplicado', message: res.message })
      setEtapa('formulario')
      return
    }
    if (res.kind === 'negado') {
      setErro({
        kind: 'negado',
        message:
          res.status === 403
            ? 'Somente o Master pode atribuir perfis Metanoia.'
            : 'Sessão expirada — entre novamente.',
      })
      setEtapa('formulario')
      return
    }
    setErro({ kind: 'erro', message: res.message })
    setEtapa('formulario')
  }

  const etapaGravando = etapa === 'gravando'

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!etapaGravando) onOpenChange(o)
      }}
    >
      <DialogContent
        className="max-h-[85dvh] overflow-y-auto sm:max-w-lg"
        aria-describedby={undefined}
      >
        <DialogHeader>
          <DialogTitle className="font-serif text-emerald-950">
            Perfil Metanoia — {participantName || 'pessoa'}
          </DialogTitle>
          <DialogDescription>
            {etapa === 'confirmacao'
              ? 'Revise os dados antes de gravar a atribuição.'
              : 'Atribuição oficial do perfil — gravada com data, tipo e origem.'}
          </DialogDescription>
        </DialogHeader>

        {/* ── Formulário / confirmação ─────────────────────────────────── */}
        {(etapa === 'formulario' || etapa === 'confirmacao' || etapaGravando) && (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="perfil-metanoia-select">Perfil conquistado</Label>
              <Select
                value={profileId}
                onValueChange={setProfileId}
                disabled={etapa !== 'formulario' || carregando}
              >
                <SelectTrigger id="perfil-metanoia-select" aria-label="Perfil conquistado">
                  <SelectValue
                    placeholder={carregando ? 'Carregando perfis…' : 'Selecione o perfil'}
                  />
                </SelectTrigger>
                <SelectContent>
                  {perfis.map((p) => (
                    <SelectItem key={p.id} value={p.id} disabled={p.id === perfilVigenteId}>
                      {p.name}
                      {p.id === perfilVigenteId ? ' (vigente)' : ''}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {perfilSelecionado?.description && (
                <p className="text-xs text-stone-500">{perfilSelecionado.description}</p>
              )}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="perfil-data">Data real da conquista</Label>
                <Input
                  id="perfil-data"
                  type="date"
                  value={data}
                  onChange={(e) => setData(e.target.value)}
                  max={new Date().toISOString().slice(0, 10)}
                  disabled={etapa !== 'formulario'}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="perfil-tipo">Tipo de atribuição</Label>
                <Select
                  value={tipo}
                  onValueChange={(v) => setTipo(v as 'importado' | 'reconhecido')}
                  disabled={etapa !== 'formulario'}
                >
                  <SelectTrigger id="perfil-tipo" aria-label="Tipo de atribuição">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="reconhecido">Reconhecido</SelectItem>
                    <SelectItem value="importado">Importado</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="perfil-origem">Origem da atribuição</Label>
              <Input
                id="perfil-origem"
                value={origem}
                onChange={(e) => setOrigem(e.target.value)}
                placeholder="Ex.: Encontro de formatura, balanço do Desafio…"
                disabled={etapa !== 'formulario'}
                maxLength={200}
              />
              <p className="text-xs text-stone-500">
                De onde vem o reconhecimento (encontro, processo, balanço…).
              </p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="perfil-notas">Observações (opcional)</Label>
              <Textarea
                id="perfil-notas"
                value={notas}
                onChange={(e) => setNotas(e.target.value)}
                rows={3}
                disabled={etapa !== 'formulario'}
                maxLength={500}
              />
            </div>

            {etapa === 'confirmacao' && (
              <div className="rounded-lg border border-amber-600/30 bg-amber-50 p-3 text-sm text-amber-900">
                <p className="flex items-center gap-1.5 font-semibold">
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  Confirmar a atribuição
                </p>
                <ul className="mt-2 space-y-0.5 text-sm">
                  <li>
                    Perfil: <strong>{perfilSelecionado?.name}</strong>
                  </li>
                  <li>
                    Data da conquista: <strong>{dataBR(data)}</strong>
                  </li>
                  <li>
                    Tipo: <strong>{ROTULO_TIPO[tipo]}</strong> · Origem: <strong>{origem}</strong>
                  </li>
                  <li>
                    Responsável: <strong>{usuarioNome || 'Master logado'}</strong>
                  </li>
                </ul>
                <p className="mt-2 text-xs">
                  Será gravado um registro no histórico E o perfil vigente da pessoa — juntos, sem
                  gravação parcial. Atribuições anteriores são preservadas.
                </p>
              </div>
            )}

            {erro && (
              <div
                role="alert"
                className="rounded-lg border border-red-700/30 bg-red-50 p-3 text-sm text-red-900"
              >
                {erro.message}
              </div>
            )}
          </div>
        )}

        {/* ── Concluído ────────────────────────────────────────────────── */}
        {etapa === 'concluido' && (
          <div className="rounded-lg border border-emerald-700/30 bg-emerald-50 p-4 text-sm text-emerald-900">
            <p className="font-semibold">Perfil atribuído com sucesso.</p>
            <p className="mt-1">
              {perfilSelecionado?.name} — o perfil vigente da pessoa e o histórico foram
              atualizados.
            </p>
          </div>
        )}

        {/* ── Histórico das atribuições anteriores ─────────────────────── */}
        {!etapaGravando && (
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">
              Histórico de atribuições
            </p>
            {historico.length === 0 ? (
              <p className="rounded-lg border border-dashed border-stone-300 bg-stone-50/70 px-4 py-3 text-sm text-stone-500">
                Nenhuma atribuição registrada para esta pessoa.
              </p>
            ) : (
              <ul className="divide-y divide-stone-100 rounded-lg border border-stone-200">
                {historico.map((h) => (
                  <li
                    key={h.id}
                    className="flex flex-wrap items-baseline gap-x-2 px-3 py-2 text-sm"
                  >
                    <span className="font-medium text-emerald-950">
                      {h.perfil_nome || <MesaVazio />}
                    </span>
                    <Badge
                      variant="outline"
                      className="border-stone-300 bg-stone-50 text-[10px] text-stone-600"
                    >
                      {ROTULO_TIPO[h.assignment_type] ?? h.assignment_type}
                    </Badge>
                    <span className="text-stone-600">{dataBR(h.assignment_date)}</span>
                    {h.assigned_by_nome && (
                      <span className="text-xs text-stone-500">· por {h.assigned_by_nome}</span>
                    )}
                    {h.assignment_origin && (
                      <span className="text-xs text-stone-500">· {h.assignment_origin}</span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        <DialogFooter>
          {etapa === 'formulario' && (
            <>
              <Button variant="outline" onClick={() => onOpenChange(false)} disabled={carregando}>
                Cancelar
              </Button>
              <Button
                onClick={() => setEtapa('confirmacao')}
                disabled={!formularioValido || carregando}
              >
                Confirmar atribuição
              </Button>
            </>
          )}
          {etapa === 'confirmacao' && (
            <>
              <Button
                variant="outline"
                onClick={() => setEtapa('formulario')}
                disabled={etapaGravando}
              >
                Voltar e revisar
              </Button>
              <Button
                onClick={confirmar}
                disabled={etapaGravando}
                className="bg-emerald-800 hover:bg-emerald-900 text-white"
              >
                {etapaGravando ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Gravando…
                  </>
                ) : (
                  'Gravar atribuição'
                )}
              </Button>
            </>
          )}
          {etapa === 'concluido' && <Button onClick={() => onOpenChange(false)}>Fechar</Button>}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
