# Rodada 0.1 "Casa Comum" — Registro de decisão de vocabulário

Rodada: v0.0.333 (commit c617238), rodada 0.1 "Casa Comum" do projeto Acompanhamento 3R.

Natureza da rodada: EXCLUSIVA de renomeação e vocabulário na camada de apresentação. Nenhuma funcionalidade nova, nenhuma alteração de estrutura, nenhuma migração, nenhuma mudança de backend ou de código.

## 1. Substituições aplicadas na camada de apresentação

Duas substituições de vocabulário foram aplicadas apenas em texto visível na interface (labels, títulos, descrições, placeholders, mensagens):

- "território" → "espaço"
- "pegada" / "pegadas" → "registro" ou "histórico", conforme o sentido da frase

### Arquivos efetivamente alterados na rodada 0.1 (commit c617238)

- index.html
- README.md
- src/pages/Login.tsx
- src/components/Layout.tsx
- src/components/ReportCover.tsx
- src/components/ReportFooter.tsx
- src/components/CommitmentFormDialog.tsx
- src/components/universo/MemoriaFiltrosBarra.tsx
- src/pages/UniversoRelacoes.tsx
- src/components/MasterSidebarNav.tsx
- src/pages/MesaPessoa.tsx
- src/components/universo/MemoriaListagem.tsx
- src/components/mesa/MesaPadrao.tsx
- src/components/universo/TerritorioCards.tsx

## 2. Decisão: manter os termos técnicos em inglês no código

A renomeação é APENAS de vocabulário visível na interface. Identificadores técnicos permanecem intactos, mesmo quando carregam o termo antigo:

- prop `territorio`
- componente `TerritorioCard`
- constantes `TERRITORIOS_MEMORIA` e `CLASSE_TERRITORIO`
- campo `territory`
- nomes de coleções, campos, hooks, rotas, migrações, pastas e funções

Motivo: renomear identificadores técnicos exigiria migrações e refatoração de código com risco de regressão, sem nenhum ganho para a pessoa usuária — o termo antigo só aparece em texto renderizado na tela.

## 3. Notas honestas (limitações da rodada)

- **package.json não foi alterado**: o arquivo é bloqueado por preventAI no `.skip.config.json`. A renomeação do campo `"name"` para `"casa-comum"` exige ação manual do dono do projeto (sugestão registrada aqui).
- **favicon não alterado**: é um arquivo binário; substituí-lo exigiria a entrega de um novo asset, fora do escopo desta rodada de texto.
