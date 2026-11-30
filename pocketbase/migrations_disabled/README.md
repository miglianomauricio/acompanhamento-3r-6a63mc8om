# migrations_disabled — aposentadoria da cadeia 0229–0232 (Fase 3.2c.1)

**Decisão institucional do usuário (2026-11-30):** a cadeia corretiva 0229–0232
está **APOSENTADA**. O mecanismo de migrações do PocketBase não executa nada
nesta pasta — os arquivos ficam aqui apenas como histórico verbatim.

## Por que a cadeia foi aposentada

- A premissa que motivou as corretivas (540 autorizações G-A faltantes do
  educador-Master Mauricio M., `pt33guxnk039xrr`) foi **REFUTADA** pela
  reconciliação integral do live: Mauricio M. **já tem** grants G-A
  `[prov-0228]` cobrindo todas as suas participações ativas.
- A divergência "30 responsabilidades × 31 participações" era um **falso
  positivo de contagem**: o live tem exatamente **30** participações ativas do
  educador-Master (`participant_programs.educador_id = pt33guxnk039xrr &&
  status='ativo'`), todas com responsabilidade `educador` ativa e cobertura
  integral de 18 G-A `[prov-0228]` cada — 30×18 = 540 grants G-A presentes.
- A linha de coeducador D-14/IBRAFER de Maurício Migliano
  (`ur6iutdvifla85g`, resp `af2irkjd90ldamb`) **sempre existiu** no live com
  seus 18 grants — o "sumiço" também era falso positivo.
- Renata, Alexandre e Carlos: zero responsabilidades (H4 confirmado).

## Registros no banco (PRESERVADOS — não editar, não apagar, não reexecutar)

- `0229`, `0230`, `0231` constam aplicadas na tabela `_migrations` do live e
  PERMANECEM lá, verbatim, sem qualquer alteração.
- `0232` nunca foi aplicada (nunca saiu desta pasta).

## Arquivos nesta pasta (verbatim, sem alteração de lógica)

- `0229_bloco2c_fase32c_pendencias_autorizacao.js` — pendência 1 (G-A do educador-Master) + pendência 2 (journey/activity)
- `0230_bloco2c_fase32c1_corretiva_ga_educador_master.js` — corretiva 1
- `0231_bloco2c_fase32c1_corretiva2_ga_educador_master.js` — corretiva 2
- `0232_bloco2c_fase32c1_reativar_coeducador_ibrafer.js` — intervenção isolada (nunca aplicada)
- `README-0232.md` — nota original da intervenção isolada 0232
- `2311040000_disabled_0232_README_marker.js` — marcador da aposentadoria original da 0232

## Condição de retorno

**Cadeia aposentada por decisão institucional — premissa dos 540 refutada.**
Só reativar (movendo de volta para `pocketbase/migrations/`) se um novo
diagnóstico, com evidência real no live, voltar a apontar G-A faltantes que a
0228 não provisionou. Antes disso, preferir migrações novas com numeração a
partir de 0233.

## Pendências ativas da fase (fora desta aposentadoria)

- `journey/activity` (pendência 2 da 0229): resolvida nesta rodada por
  **titularidade no adapter** (`src/pocketbase/hooks/authorization_adapters.js`)
  + selo em `app_settings`, e não por grants G-C. Ver
  `docs/chamado-tecnico-skip-cloud-3.2c1.md`.
- Validação HTTP autenticada ponta a ponta do mecanismo central segue
  pendente (herdada de 3.1/3.2a — requer credenciais reais).
