# 08 — Migração 0214: regras antes/depois (Bloco 0B, 2026-11-27)

A migração `0213` (v0.0.262) corrigiu somente `participants`. A migração **`0214`** completou a correção nas 10 coleções restantes. Em todas as operações em que a regra antiga continha a cláusula de e-mail (`participant_id.email = @request.auth.email` ou `email = @request.auth.email`), ela foi substituída por `(@request.auth.id != '' && participant_id.user_id = @request.auth.id)` — atribuindo a **string completa** da regra nova por operação (a tentativa anterior de `rule.replace(...)` por substring falhou no JSVM e foi descartada).

Prioridade específica atendida: **commitments.updateRule** — agora `@request.auth.id != ''` com vínculo por user_id, sem casamento com vazio e sem e-mail (antes, anônimo podia ALTERAR compromissos de participantes sem conta, porque `email = ''` casava com registros de campo vazio).

Nenhuma conta foi associada automaticamente por e-mail; nenhuma coleção nova, registro, schema ou rota server-side pública (`/backend/v1/...` do quiz Donodependência, pesquisas por token e Balanço do Desafio) foi tocado — essas rotas não dependem de API rules.

## Verificação (o que foi provado)

- **Introspeção pós-apply** (`db_describe_object`) nas 11 coleções: nenhuma regra contém `@request.auth.email`; toda cláusula de vínculo tem a guarda `@request.auth.id != ''`.
- **GET anônimo por API real** em `/api/collections/<colecao>/records`: retorna 0 itens nas 11 coleções — `participants`, `conversations`, `commitments`, `discoveries`, `participant_programs`, `participant_deepen_contents`, `content_access`, `anamnesis_sessions`, `anamnesis_messages`, `point_a` (10 provadas por fetch_url direto) e `point_b` (provada via rota de leitura server-side temporária do backend, com resultado registrado em logs e hook removido antes do commit final).
- **NÃO provado aqui** (depende de rodada humana no navegador, doc 06): regressão com sessão real — educador vê as pessoas do processo, participante vê só o seu, participante conclui compromisso.

## Regras antes/depois por coleção

Convenção: `GUARDA` = `(@request.auth.id != '' && participant_id.user_id = @request.auth.id)`.

### conversations

- **listRule** — antes: `@request.auth.role = 'admin' || @request.auth.role = 'educador' || participant_id.email = @request.auth.email` · depois: `@request.auth.role = 'admin' || @request.auth.role = 'educador' || GUARDA`
- **viewRule** — antes: `@request.auth.role = 'admin' || @request.auth.role = 'educador' || participant_id.email = @request.auth.email` · depois: `@request.auth.role = 'admin' || @request.auth.role = 'educador' || GUARDA`

### commitments

- **listRule** — antes: `@request.auth.role = 'admin' || @request.auth.role = 'educador' || participant_id.email = @request.auth.email` · depois: `@request.auth.role = 'admin' || @request.auth.role = 'educador' || GUARDA`
- **viewRule** — antes: `@request.auth.role = 'admin' || @request.auth.role = 'educador' || participant_id.email = @request.auth.email` · depois: `@request.auth.role = 'admin' || @request.auth.role = 'educador' || GUARDA`
- **updateRule** — antes: `@request.auth.role = 'admin' || @request.auth.role = 'educador' || participant_id.email = @request.auth.email` · depois: `@request.auth.role = 'admin' || @request.auth.role = 'educador' || GUARDA`

### discoveries

- **listRule / viewRule** — antes: `admin || educador || participant_id.email = @request.auth.email` · depois: `admin || educador || GUARDA`

### participant_programs

- **listRule / viewRule** — antes: `admin || educador || participant_id.email = @request.auth.email` · depois: `admin || educador || GUARDA`

### participant_deepen_contents

- **listRule / viewRule** — antes: `admin || educador || participant_id.email = @request.auth.email` · depois: `admin || educador || GUARDA`

### content_access

- **listRule / viewRule / createRule** — antes: `admin || educador || participant_id.email = @request.auth.email` · depois: `admin || educador || GUARDA`

### anamnesis_sessions

- **listRule / viewRule** — antes: `admin || educador || participant_id.email = @request.auth.email` · depois: `admin || educador || GUARDA`
- **createRule** — antes: `admin || educador || participant_id.email = @request.auth.email` · depois: `admin || educador || GUARDA`

### anamnesis_messages

- **listRule / viewRule** — antes: `admin || educador || participant_id.email = @request.auth.email` · depois: `admin || educador || GUARDA`
- **createRule** — antes: `admin || educador || participant_id.email = @request.auth.email` · depois: `admin || educador || GUARDA`

### point_a

- **listRule / viewRule / createRule** — antes: `admin || educador || participant_id.email = @request.auth.email` · depois: `admin || educador || GUARDA`

### point_b

- **listRule / viewRule / createRule** — antes: `admin || educador || participant_id.email = @request.auth.email` · depois: `admin || educador || GUARDA`

### participants (referência — corrigido na 0213)

- **listRule / viewRule / updateRule** — antes: `admin || educador || participant_id.email = @request.auth.email` · depois: `admin || educador || GUARDA`

## Efeito colateral documentado (conciliação no Bloco 2)

Participante com e-mail mas sem user_id (ex.: Shuellen) deixa de ter autovínculo por e-mail: só volta a se ver pela API quando tiver conta vinculada (user_id). Nenhuma associação automática por e-mail foi feita — conciliação humana no Bloco 2.
