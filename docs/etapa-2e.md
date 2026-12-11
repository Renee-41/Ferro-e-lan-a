# A Ruptura experimental

Com `?rupture=1`, o jogo avalia as três relíquias ao confirmar posições da onda seguinte a uma vitória, inclusive ao continuar um checkpoint de preparação. Só contam três IDs distintos equipados em campeões válidos do time ativo. A escolha pendente é salva antes de abrir o diálogo.

Estados versionados: `idle` → `pending` → `fled` ou `started` → `victory` / `defeat`. A escolha pendente sobrevive à recarga. Fugir segue para a onda prevista. Iniciar qualquer combate consome o ponto seguro. Uma vitória na Ruptura abre nova preparação na mesma onda prevista e salva o evento resolvido. A derrota encerra a tentativa. O confronto não concede moedas, XP de abates, novas relíquias ou mutações. As relíquias equipadas permanecem com os campeões.

O protótipo usa 20 entradas, cap de seis, rotação de lados e plano de especiais calculado de uma vez. Seu resultado e métricas ficam em `rupture.encounter`, separados das ondas normais. `rupture.carriers` identifica relíquias e portadores; `choice`, `status` e `reward` registram a decisão e o crédito. O modo legado mantém a Forja, as mutações e seu gatilho por onda fora do cenário experimental.

## QA-08

- `?rupture=1&relics=equipped`. Vença a onda 1 e confirme posições da onda 2. Recarregue no diálogo, clique em Continuar e escolha Fugir ou Enfrentar.
- Use `none`, `one`, `two`, `inventory`, `outside`, `repeated` ou `resolved` no parâmetro `relics` para testar casos sem abertura. Cada caso prepara os equipamentos após a primeira vitória e usa a validação normal.
- Após Enfrentar, teste recarga durante combate e durante a preparação após vencer. Confira que o primeiro caso encerra a tentativa e que o segundo preserva a resolução. A onda normal deve distribuir sua própria recompensa uma vez.
- `?invasion=1&specials=1&fixture=heal` prepara Cura próxima ao primeiro ciclo e aliado ferido. `heal-full` começa sem esse ferimento. Confira HP anterior, posterior e cura aplicada em `enemySpecials.introduced[].heals`.
- `?invasion=1&fixture=win&specials=1` prepara um campeão mais resistente e com ataque aumentado só para QA. Use o mesmo link sem `specials=1` como controle da composição. Compare 1× e 2× com `profile=1`.
