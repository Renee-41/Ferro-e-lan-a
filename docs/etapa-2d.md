# Habilidades inimigas experimentais

Use `?specials=1` para ativar a distribuição progressiva. Sem esse parâmetro, a geração segue as regras anteriores. Em ondas comuns, a cota é o teto da população elegível multiplicada pela proporção, com mínimo de um a partir da onda 6. Especiais cíclicas legadas contam para a cota e são preservadas mesmo quando a excedem. A distribuição preenche vagas sem especial nem passiva emprestada e não escreve atributos nem estrelas. Chefes e discípulos ficam de fora.

| Ondas | Proporção |
|---|---:|
| 1–5 | 0% adicional |
| 6–10 | 10% |
| 11–20 | 20% |
| 21–30 | 30% |
| 31–50 | 40% |
| 51+ | 50% |

| Especial | Ativa a cada | Efeito e alcance | Distribuição nova |
|---|---:|---|---|
| Lança | 3 ataques | Golpe de 1,8× ao alcance do ataque | Corpo a corpo |
| Perfuração | 4 ataques | Golpe de 1,6× que ignora a defesa no caminho de dano existente | Distância |
| Rajada | 3 ataques | Segundo golpe no mesmo alvo se sobreviver ao primeiro | Distância |
| Congelamento | 5 ataques genéricos | Golpe ao alcance e atraso de ação de 500 ms se o alvo sobreviver. Frosk tem regra própria | Ambos |
| Cura | 4 ataques | Cura até 25% do HP máximo do aliado vivo ferido com menor percentual, sem limite de distância no motor atual | Ambos |
| Ímã | 4 ataques e cargas disponíveis | Puxa o alvo e empurra outros inimigos | Legada. Excluída da nova distribuição pelo deslocamento amplo |
| Fúria | 4 ataques | Golpe reforçado e dano dependente da vida faltante e de estado exclusivo | Legada |
| Couraça | 4 ataques | Golpe reforçado, autocura e caminho passivo de mitigação | Legada |
| Explosão | 3 ataques | Dano adicional a outro inimigo até um hexágono do alvo | Legada |
| Chuva | 4 ataques | Disparo adicional contra outro inimigo vivo | Legada |

As passivas emprestadas de Kael, Ferrha, Terrus e Raio ficam no caminho legado. Dependem de limiares de vida, barreiras, invulnerabilidade ou estados exclusivos de combo. Chefes e o Eco mantêm suas rotinas e imunidades existentes. O controle central aplica 50% da duração a alvos de metal contra fontes não elétricas e 75% contra elétricas. A distribuição não adiciona resistência universal.

## Futuras integrações

- **Nymara.** O relatório registra origem por unidade e habilidade, alvo e atraso de congelamento solicitado e efetivamente aplicado. Atualmente o congelamento é somado ao temporizador de ação. Esse valor não expõe uma duração restante purificável isolada. Lentidão elétrica tem prazo próprio e deve ser tratada separadamente de atraso de ação. Barreira, espectro, invocações e estado de combo ficam fora de uma futura purificação genérica.
- **Kairo.** A especial cíclica é identificada por unidade, usa o contador individual de ataques e reaproveita `SPECIAL_CHARGE_THRESHOLD`. A ativação atual resolve no golpe que completa o ciclo. Uma interrupção futura precisa decidir como afetar o carregamento antes desse golpe e como aplicar alcance, validade do alvo e exceções de chefes. Passivas e ataques comuns ficam fora dessa elegibilidade.

## QA-07

- Use `?invasion=1&cap=6&specials=1&specialWave=20`. A primeira batalha usa um plano de 50 entradas alternando Ktul e Sylv, com cota de dez especiais. A onda efetiva continua sendo a primeira.
- Repita com `specialWave=1` (zero), `specialWave=6` (cinco) e `specialWave=51` (25). As proporções e a ordem planejada são reproduzíveis. O combate inteiro ainda usa aleatoriedade.
- Compare com a campanha sem parâmetros. As habilidades experimentais são identificadas pela barra de carga, pelo título no SVG após revelar a unidade e pelo registro quando ativadas.
- Confira no JSON por onda a quantidade planejada, as unidades realmente introduzidas, ativações, cura efetiva e controles observados. A derrota pode encerrar a batalha com parte do plano pendente. Dano por habilidade ainda não tem lançamento próprio.
