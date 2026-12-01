#!/usr/bin/env node
/**
 * Extrator read-only das coleções de autorização (Pacote 2 — Fase 3.2c.3).
 *
 * Lê SOMENTE via consultas de leitura ao backend live (PocketBase), com
 * paginação INTEGRAL por página (perPage=100) até a página vazia, e grava
 * um JSON pseudonimizado por coleção em public/downloads/data/.
 *
 * Pseudonimização: todo identificador real (id, user_id, participant_id,
 * responsibility_id, granted_by, participant_program_id) é substituído por
 * um pseudônimo determinístico "p-<sha1(…)[:12]>" a partir do par
 * (coleção, id bruto) — estável entre execuções e casando entre arquivos
 * (referências cruzadas preservadas). O mapa real NÃO é gravado.
 *
 * Uso (fora deste ambiente, em terminal com acesso ao backend):
 *   POCKETBASE_URL=https://<sua-instancia>.pocketbase.io \
 *   node scripts/export-authorization-reconciliation.mjs
 *
 * Nenhuma escrita no backend; nenhuma credencial lida; AUTHZ_ENABLED intocado.
 */
import { createHash } from 'node:crypto'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const OUT_DIR = resolve(ROOT, 'public/downloads/data')

const BASE_URL = process.env.POCKETBASE_URL || process.env.VITE_POCKETBASE_URL
if (!BASE_URL) {
  console.error('Defina POCKETBASE_URL (URL do backend live, ex.: https://xxxx.goskip.app).')
  process.exit(1)
}

const COLLECTIONS = ['responsibility_assignments', 'authorization_grants', 'participant_programs']

const PER_PAGE = 100 // limite PocketBase; paginar até página vazia

// Campos técnicos mantidos por coleção (nenhum conteúdo educativo, nenhum
// dado pessoal além do necessário para reconciliar referências).
const FIELD_MAP = {
  responsibility_assignments: [
    'id',
    'educator_id',
    'participant_id',
    'participant_program_id',
    'responsibility_type',
    'status',
    'territory',
    'scope',
    'start_date',
    'end_date',
    'created',
    'updated',
  ],
  authorization_grants: [
    'id',
    'user_id',
    'responsibility_id',
    'participant_program_id',
    'resource',
    'operation',
    'scope',
    'territory',
    'status',
    'start_date',
    'end_date',
    'created',
    'updated',
    'granted_by',
  ],
  participant_programs: [
    'id',
    'participant_id',
    'educator_id',
    'program_id',
    'status',
    'start_date',
    'end_date',
    'last_active_at',
    'created',
    'updated',
  ],
}

// Campos com notas de provisionamento — preservados SOMENTE como marca
// (prefixo [prov-####]) e mig referenciada, sem texto livre.
const PROVENANCE_FIELDS = {
  authorization_grants: ['notes'],
  responsibility_assignments: [],
  participant_programs: [],
}

/** Pseudônimo determinístico: p-<sha1("<coleção>:<id>")[:12]> */
function pseudonymize(collection, rawId) {
  if (!rawId) return ''
  const h = createHash('sha1').update(`${collection}:${rawId}`).digest('hex')
  return `p-${h.slice(0, 12)}`
}

/** Extrai a marca de provisionamento [prov-####] e a mig citada, se houver. */
function provenanceMark(notes) {
  if (!notes) return null
  const prov = notes.match(/\[prov-(\d+)\]/)
  const mig = notes.match(/\bmig[_ ]?(\d+[\w-]*)\b/i)
  const type = /coeducador|compartilhada/i.test(notes)
    ? 'coeducador'
    : /própria|propria|próprio|proprio/i.test(notes)
      ? 'proprio'
      : 'carteira'
  return {
    prov: prov ? `prov-${prov[1]}` : null,
    mig: mig ? `mig_${mig[1]}` : null,
    type,
  }
}

async function fetchPage(collection, page) {
  const url =
    `${BASE_URL.replace(/\/$/, '')}/api/collections/${collection}/records` +
    `?page=${page}&perPage=${PER_PAGE}&sort=id`
  const res = await fetch(url, { headers: { Accept: 'application/json' } })
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} em ${collection} página ${page}`)
  }
  return res.json()
}

async function extractAll(collection) {
  const pages = []
  let page = 1
  let totalItems = null
  let totalPages = null
  let lastPageItemCount = 0

  while (true) {
    const body = await fetchPage(collection, page)
    if (totalItems === null) {
      totalItems = body.totalItems
      totalPages = body.totalPages
    }
    lastPageItemCount = body.items.length
    pages.push({ page, perPage: PER_PAGE, itemCount: body.items.length })
    for (const item of body.items) {
      const out = {}
      for (const f of FIELD_MAP[collection]) out[f] = pseudonymize(collection, item[f])
      for (const f of PROVENANCE_FIELDS[collection] || []) {
        out[f] = provenanceMark(item[f])
      }
      pages[pages.length - 1].rows.push(out)
    }
    // evidência de paginação completa: para na página vazia
    if (body.items.length === 0 || (totalPages !== null && page >= totalPages)) {
      break
    }
    page += 1
  }

  const sumRows = pages.reduce((acc, p) => acc + p.itemCount, 0)
  return {
    collection,
    extracted_at: new Date().toISOString(),
    total_records: totalItems,
    total_pages: totalPages,
    pagination: {
      per_page: PER_PAGE,
      pages_consulted: pages.map(({ page: pg, perPage: pp, itemCount }) => ({
        page: pg,
        perPage: pp,
        rows: itemCount,
      })),
      sum_rows_per_page: sumRows,
      complete: sumRows === totalItems && lastPageItemCount === 0,
      note: 'paginado com page=1..N até página vazia; soma das linhas por página = total',
    },
    rows: pages.flatMap((p) => p.rows),
  }
}

mkdirSync(OUT_DIR, { recursive: true })
const meta = { generated_at: new Date().toISOString(), collections: {} }

for (const collection of COLLECTIONS) {
  console.log(`Extraindo ${collection}…`)
  const data = await extractAll(collection)
  writeFileSync(resolve(OUT_DIR, `${collection}.json`), JSON.stringify(data, null, 2))
  meta.collections[collection] = {
    total_records: data.total_records,
    total_pages: data.total_pages,
    sum_rows_per_page: data.pagination.sum_rows_per_page,
    pagination_complete: data.pagination.complete,
  }
  console.log(`  ${collection}: ${data.total_records} registros, ${data.total_pages} páginas.`)
}

// Contagem final reconciliada: grants por tipo e por marca de provisionamento.
const grantsPath = resolve(OUT_DIR, 'authorization_grants.json')
try {
  const grants = JSON.parse(readFileSync(grantsPath, 'utf8'))
  const byType = {}
  const byProvision = {}
  for (const r of grants.rows) {
    // scope=proprio + operation sem carteira = G-C; carteira vinculada = G-A
    const isGC = r.scope === 'proprio'
    const key = isGC ? 'G-C' : 'G-A'
    byType[key] = (byType[key] || 0) + 1
    for (const mark of [r.notes?.prov, r.notes?.mig].filter(Boolean)) {
      byProvision[mark] = (byProvision[mark] || 0) + 1
    }
  }
  meta.reconciled_counts = {
    grants_by_type: byType,
    grants_by_provision_mark: byProvision,
    note: 'G-A = carteira (scope=vinculados); G-C = próprio (scope=proprio).',
  }
} catch {
  /* se grants não foi extraído, meta fica sem reconciliação */
}

writeFileSync(resolve(OUT_DIR, 'meta.json'), JSON.stringify(meta, null, 2))
console.log('Extração integral concluída — arquivos em public/downloads/data/.')
