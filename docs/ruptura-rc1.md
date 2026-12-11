# Além da Rachadura · RC1

## Notas do candidato

- A vitória na Ruptura concede automaticamente **Soberania da Rachadura** até o fim da partida. Ela aparece entre as bênçãos ativas e beneficia também Stack Users recrutados depois.
- A derrota devolve o jogador à preparação da onda prevista e aplica **A Rachadura Consumiu Você**. A fuga segue sem prêmio, penalidade ou consumo das relíquias.
- As conquistas de descoberta, vitória e derrota ficam no perfil local correspondente. O formato atual guarda IDs, sem data de desbloqueio.
- O candidato inclui a abertura com a rachadura violeta. Mantém Pyra Direct, calendário de invasões, três Domínios da Ímã e o perfil isolado com placar histórico sem publicação.

## Regras verificáveis

A primeira fonte aliada elegível que causar perda de HP e deixar o alvo vivo recebe a autoria da Corrupção. Inimigos comuns e criaturas corrompidas recebem 5% do HP máximo efetivo a cada segundo de simulação. Chefes recebem 2%. Cura e novos ataques deixam o temporizador intacto. Imunidade e invulnerabilidade bloqueiam o tick, escudos de absorção podem consumi-lo e a cadência segue em qualquer desses casos. Armadura, esquiva, elemento, crítico e amplificadores ofensivos não alteram o dano percentual. A Corrupção não aciona efeitos ofensivos de acerto. A morte conserva a resolução normal do alvo e o crédito fica com o aplicador original, inclusive após sua morte. Dano e abates de Corrupção são subconjuntos dos totais gerais.

A maldição multiplica HP por 2,5 e ATK por 2 depois da escala efetiva. A recuperação após atacar usa cadência ×1,5 sem acelerar os movimentos. O critério é o elemento corrompido em uma unidade hostil recém-criada, incluindo Devoradores, Fragmentos e o Eco da Rachadura. Os parâmetros continuam experimentais.

O checkpoint de preparação só é invalidado após montagem válida do confronto. Vitória e derrota gravam a resolução e retomam a onda seguinte à última vitória normal. O relatório mantém a Ruptura separada das ondas. Checkpoints históricos podem ser lidos com campos ausentes. Recompensas históricas não são reprocessadas. Mantêm-se a estratégia de migração e o ensaio de rollback documentados na [auditoria do candidato](auditoria-release-candidate.md).

## Roteiro focal do DOT

Abra o preview com `?campaign=unified&relics=equipped&ruptureFixture=CASO`, vença a abertura e confirme a formação para a onda 2. Cada caso tem namespace próprio. Use `candidate.html` para conferir que parâmetros de laboratório são ignorados.

| Caso | Verificação |
| --- | --- |
| `flee` | Descoberta ao abrir a decisão. Recarregue antes de escolher. Fuja e confira o JSON baixado, relíquias, próxima onda e ausência de prêmio ou maldição. |
| `win` | Escolha Enfrentar. Confira 20 entradas e a revelação. Recarregue na preparação. Confira a bênção e uma única ocorrência, com nível, XP, moedas e itens preservados. |
| `loss` | Escolha Enfrentar. Confira a derrota com reforços pendentes, o retorno à preparação e ausência de XP ou prêmio. Recarregue e confira a maldição. |
| `corruption` | Após vencer, entre na onda 2. Observe alvo comum e chefe com 400 HP máximos. Compare ticks de 20 e 8, uma aplicação por alvo e a autoria no JSON. |
| `curse` | Após perder, entre na onda 2. Confira o Devorador marcado e os demais inimigos com a escala normal da onda. |

Faça um ensaio descartável recarregando **durante** o combate da Ruptura. O jogo deve ir ao menu sem ponto de retomada nem conquista de resolução. Valide os três desbloqueios nas respectivas fixtures e repita o desfecho no mesmo perfil para conferir que a notificação não se repete.

## Checklist para homologação

- Conferir build e SHA no manifesto e na interface.
- Conferir revelação, indicadores violetas, números e legibilidade no desktop e mobile.
- Reconciliar dano e abates de Corrupção por personagem, onda e acumulado.
- Conferir isolamento entre laboratórios, preview experimental, candidato e perfil de controle.
- Manter o checklist de lançamento e rollback do candidato. O placar competitivo continua fora desta homologação.
