# Etapa 3C · QA-12

Build `adr-etapa3c-qa12`. O QA-11 encerrou o P1 do limite da Ímã. A sequência 2 → 1 → 0 já foi observada com e sem Ferrha em 1x e 2x.

## Roteiro focal

Abra o preview experimental com os parâmetros abaixo e inicie Contra Bot.

| Parâmetros | Verificação |
| --- | --- |
| `?stackLab=nyx&fixture=burst&cap=6` | Rajada preparada com o bônus ativo. A primeira aplicação recebe o bônus e a segunda usa o dano normal. Distância, resistência e outras regras afetam os números da arena. |
| `?stackLab=pyra&fixture=combustion&cap=6` | Controle com alvo adjacente previamente queimando. Compare o JSON com a variante abaixo. |
| `?stackLab=pyra&fixture=combustion&cap=6&combustion=splash` | Procure `pyra-combustion`, origem `native-explosion` e ação `refresh`. Confira os eventos de ticks e de explosão por morte. |
| `?stackLab=raio&fixture=overload&cap=6` | Combo pré-ativado com alvo de HP alto. Confira a fase vulnerável e reconcilie `raio-overload.heal` com `selfHealing` por onda e acumulada. |
| `?stackLab=imaSolo&fixture=expire&cap=6` | Duelo não letal com alvo de HP elevado. Confira expiração, retorno e ausência de ganhos retidos. |
| `?stackLab=imaSolo&fixture=duel-defeat&cap=6` | Ímã inicia com 1 HP. Confira derrota no Domínio e encerramento correto. |
| `?stackLab=voltra&fixture=magnet&cap=6` | Compare inimigos inicialmente a 4, 5 e 6 hexágonos. Controle e movimento podem mudar as distâncias antes do puxão. |
| `?stackLab=kairo&fixture=freeze&cap=6` | Congelamento carregado. Confira a especial interrompida, o ataque comum e a recarga de 6,5 s. |
| `?stackLab=nymara&cap=6` | Controle inicial em um aliado. Verifique duração removida e resistência aplicada. |
| `?stackLab=zeph&cap=6` | Observe a barra azul, consumo durante disparos em movimento e recuperação parada. |
| `?campaign=unified` | Invasão inicial, preparação, recarga, progressão normal e Ruptura usando as três relíquias. |

Os presets são pontos de partida, com posicionamento condicionado a hexágonos válidos. Casos de caminho bloqueado, quinto passo, destino indisponível, Metal, temporizadores da Ímã e reforços durante o duelo ainda precisam de montagem focal para homologação. Os laboratórios não retomam partidas e seus valores servem para observação funcional.

## Regras e integração

- Raio entra em Sobrecarga quando o oitavo golpe resolve ou quando seu próprio golpe encerra o alvo após produzir efeito. Se o alvo já estiver morto ou ausente antes da resolução, o código pode transferir o combo para outro alvo pelo caminho existente de 30%. Se o combo for cancelado por falta de alvo, não há Sobrecarga nesse caminho. As regras foram preservadas para decisão de produto.
- Pyra mantém 3 s, 18% de ATK por tick e 45% na explosão por morte. O parâmetro `combustion=splash` só funciona no perfil experimental e identifica o relatório e as chaves de armazenamento. O limite de eventos por onda continua vigente.
- A campanha unificada usa a invasão de abertura de 50 inimigos, limite seis e especiais de acordo com a distribuição da onda. As ondas seguintes mantêm o gerador regular e os chefes. A opção usa armazenamento próprio. Para integrar invasões recorrentes ainda é necessário decidir frequência e elegibilidade por onda, total, capacidade simultânea, escala de HP/ATK, cotas de especiais e recompensas. O primeiro teste conserva a recompensa normal da onda.
- O código legado do Vínculo Ferromagnético prevê bônus de HP, ataque, velocidade e defesa e aumenta apenas o contador da magnetização legada. O HTML do preview não carrega esse módulo. Ativar o conjunto de regras legadas alteraria o ambiente homologado. A ativação focal do Vínculo fica para confirmação antes de integrar a campanha. Rajada, itens e posturas continuam coexistindo com Instinto Predatório, com um único impacto bonificado. Têmpera não empilha e reforça apenas os bônus elegíveis do equipamento. Resistência de Metal e Maré Serena precisam do reteste de composição. Chefes e habilidades emprestadas seguem excluídos do contra-ataque de Kairo. Nenhuma nova sinergia foi introduzida.
- Faltam retratos e representações definitivas de arena para Vulkan, Nymara e Kairo. Para o Domínio, falta revisar legibilidade das paredes, rastros e retorno à arena em tela pequena. As artes atuais foram preservadas.

Os três testes de `node --test tests/etapa3c.test.cjs` passaram. O teste legado de arena falha com `unit marker missing` também no checkpoint-base. Áudio, mobile físico, Firebase real, desempenho, métricas restantes e auditoria final continuam pendentes.
