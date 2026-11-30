> **ARQUIVO MOVIDO PARA FORA DO DIRETÓRIO DE MIGRAÇÕES ATIVAS — NÃO EXECUTAR.**
>
> `pocketbase/migrations_disabled/0232_bloco2c_fase32c1_intervencao_unica_ga_educador_master.js`
> (esta pasta) não é lida pelo PocketBase: nada aqui roda, nem no deploy, nem
> no `run_qa`, nem na inicialização da instância.
>
> Estado em que este arquivo ficou (Fase 3.2c.1, v0.0.296 → próximo):
>
> - Intervenção única da Doc. 18 para os grants G-A faltantes do educador-Master
>   `pt33guxnk039xrr` (31×18 = 558 pares G-A, dedupe, pré/pós-condições
>   transacionais, selo `mig_0232_selo_execucao` em `app_settings`, down
>   restritivo). O código foi **lido e executado de fato** pelo runtime (o
>   throw da pré-condição veio com números de linha do próprio up — a síndrome
>   de no-op da 0229/0230/0231 NÃO se repetiu para este arquivo).
> - A aplicação foi **INTERROMPIDA pela pré-condição**, exatamente como
>   projetada: o live atestou **30** responsabilidades 'educador' ativas do
>   educador-Master (todas `[prov-0228]`, ppid/alvo/território válidos), não as
>   31 esperadas pela Doc. 18 e pelo briefing da fase. O dump completo das 30
>   linhas veio na mensagem do throw. **Nenhum grant criado, nenhum selo
>   gravado, live intocado.**
> - Evidência adicional: o dump de TODAS as linhas do usuário (30, qualquer
>   tipo/status) mostra que a linha de **coeducador** (D-14/IBRAFER) também
>   **não existe mais** — e a contagem de G-C (31) segue intacta. O stream
>   `requests` não mostra nenhum write em `responsibility_assignments` na
>   janela investigada. Detalhes e cronologia: `docs/chamado-tecnico-skip-cloud-3.2c1.md`.
> - A pré-condição é o portão: ajustar `RESP_ALVO_ESPERADO` (31 → 30) e
>   `TOTAL_GA_ESPERADO` (558 → 540) só com decisão institucional registrada
>   (ou recriar a linha coeducador antes), nunca como atalho para "fazer a
>   migração passar". O arquivo está pronto para voltar a
>   `pocketbase/migrations/` assim que essa decisão existir e o suporte
>   responder sobre a Anomalia 1 (logs de boot JSVM + semântica do runner).
> - Logística do isolamento: nesta rodada a pasta só tem arquivos `.md` — o
>   arquivo `.js` da 0232 foi reescrito em `pocketbase/migrations/` como
>   `2311040000_disabled_0232_README_marker.js` (migration-âncora sem up
>   operacional) porque o runner aplica "every file in the batch" e um `.js`
>   solto aqui não é lido. Ver o README-0232 (item acima) para a condição de
>   retorno à pasta ativa.
