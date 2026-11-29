> **ARQUIVO MOVIDO PARA FORA DO DIRETÓRIO DE MIGRAÇÕES ATIVAS — NÃO EXECUTAR.**
>
> `pocketbase/migrations_disabled/0228_bloco2c_fase32b_provisionamento.js`
> (esta pasta) não é lida pelo PocketBase: nada aqui roda, nem no deploy, nem
> no `run_qa`, nem na inicialização da instância.
>
> Estado em que este arquivo ficou (rodada anterior à Fase 3.2b.1, v0.0.289):
>
> - Era uma tentativa de PROVISIONAMENTO de responsabilidades e autorizações
>   (Fase 3.2b, doc. 16 + decisões H1–H4), datadriven a partir de
>   `participant_programs` ativas — nunca passou por QA e o commit anterior
>   foi bloqueado por erro de sintaxe (`Expected "]" but found
>   "skip_placeholder_id"`, linha 230), entre outros trechos corrompidos.
> - O erro de sintaxe foi a razão de ele ter sido ISOLADO aqui nesta rodada
>   (3.2b.1), a pedido do usuário: o essencial é que não rode e não quebre o
>   QA/deploy. NÃO foi corrigido para execução — a próxima rodada
>   (Fase 3.2b.2, provisionamento) deve REESCREVÊ-LO do zero, partindo do
>   estado pós-3.2b.1 (0227 aplicada, base ainda vazia), e movê-lo de volta
>   para `pocketbase/migrations/` somente quando estiver pronto para rodar.
> - O que JÁ foi entregue nesta rodada (3.2b.1) e é PRÉ-REQUISITO dele:
>   migração `0227_bloco2c_fase32b_vigencia_grants.js` (vigência própria e
>   opcional `start_date`/`end_date` em `authorization_grants`) + patch de
>   vigência composta restritiva em `pocketbase/hooks/authorization_core.js`
>   (interseção grant × responsabilidade — o grant não pode estender o prazo
>   da responsabilidade que o fundamenta).
>
> Nada neste arquivo deve ser tratado como específicação executável sem
> revisão: os IDs de usuários/participações citados (ex.: IBRAFER — Júlia
> `ollfqvssgvexgu2`, participação `58y8z2ivegso7sr`, Maurício Migliano
> `ur6iutdvifla85g`, Mauricio M. `pt33guxnk039xrr`, Karine `ejg03824l76k7j1`)
> vêm do doc. 16 e precisam ser reconfirmados contra o live antes do
> provisionamento (a rodada anterior já divergiu sobre a grafia do ID da
> participação — havia `58y8z2ivegco7sr` no código versus `58y8z2ivegso7sr`
> na documentação).
