# Etapa 3 experimental

`?stacks=1` disponibiliza os protótipos no catálogo e na loja, sob namespace de save experimental. Pode ser combinado com `specials=1` e `rupture=1`. A invasão continua opt-in. `?stackLab=ima`, `vulkan`, `nymara`, `kairo` ou `combined` oferece equipes prontas na primeira onda de invasão. Selecione um dos cartões para confirmar a equipe. O laboratório reutiliza o isolamento de progresso da invasão e inclui inimigos com especiais. A preparação da Nymara contém um aliado sob controle. Os retratos usam o fallback do jogo.

| Usuário | HP | ATK | Alcance | Velocidade | Custo |
|---|---:|---:|---:|---:|---:|
| Vulkan | 155 | 10 | 1 | 0,9 | 90 |
| Nymara | 135 | 8 | 2 | 0,9 | 90 |
| Kairo | 165 | 14 | 1 | 1,1 | 100 |

- **Ímã.** Em PvE experimental, o domínio substitui a ativação magnética cíclica. A aura metálica original continua no combate da arena. O duelo ocorre até cinco segundos de simulação, com golpes básicos e temporizadores individuais. O alcance provisório de captura é cinco hexágonos. Prioriza tanques identificados por provocação ou Couraça, depois corpo a corpo e distância. Exclui chefes, discípulos, invocações, corrompidos e passivas emprestadas. Transfere 30% de ATK, velocidade e redução de dano. A vitória conserva esses ganhos e copia a última especial compatível. Ganhos de atributos acumulam até o fim da onda. Expiração ou derrota reverte o ganho da captura atual. A arena reserva os hexágonos e aguarda o duelo antes de encerrar a onda.
- **Vulkan.** A cada seis segundos procura até três hexágonos de distância por um aliado cujo equipamento conceda ATK, velocidade ou defesa. Prioriza quem ainda não recebeu Têmpera. Reforça em 25% esses bônus por seis segundos. Não há empilhamento simultâneo nem alteração de inventário.
- **Nymara.** Até três hexágonos, prioriza menor proporção de HP entre aliados sob controle. Limpa atrasos registrados na fila de controle e lentidões elétrica e de choque. Preserva o tempo base da próxima ação. Por quatro segundos, reduz novos atrasos de ação à metade após resistência elemental. Recarga de seis segundos, gasta somente quando há alvo.
- **Kairo.** Até três hexágonos, cancela Lança, Perfuração, Rajada, Congelamento ou Cura no golpe que completaria o ciclo. Cura só é elegível com outro aliado ferido. O ciclo é consumido e o golpe básico é mantido. Recarga de 6,5 segundos. Chefes e portadores de passivas emprestadas ficam fora dessa interrupção.

Todos os parâmetros deste documento são provisórios. A comparação de balanceamento deve usar a campanha experimental, sem os preparos do laboratório.

## QA-11

A reserva do Domínio é de três capturas por onda. Ferrha só aumenta o contador legado. O cronômetro de ação do duelo volta para a unidade ao sair do domínio. Durante o duelo, reforços ainda podem entrar dentro do limite, mas o desfecho da onda aguarda o retorno dos duelistas.

- `?stackLab=ima&fixture=domain&cap=6` e `?stackLab=imaSolo&fixture=domain&cap=6`: o teste restringe ataques normais e põe pelo menos quatro alvos perto da Ímã. Procure os usos restantes 2, 1 e 0 no Registro e repita a 2×. O cenário dá ataque alto à Ímã para garantir a conclusão dos duelos e não serve para avaliar balanceamento.
- `?stackLab=nyx`: após abate, confira avanço de um passo legal até um alvo acessível em raio quatro, menor proporção de HP primeiro. O próximo golpe recebe 35% de dano adicional. Intervalo experimental de 1,8 s.
- `?stackLab=pyra`: ataques renovam três segundos de combustão. Cada tick usa 18% do ATK e a explosão por morte usa 45%. Mortes causadas pela explosão não disparam outra explosão imediatamente.
- `?stackLab=zeph`: até quatro passos com um disparo por passo, mantendo ou aumentando a distância sem sair do alcance. Disparo em movimento usa 20% de velocidade adicional. Recuperação de uma carga por 1,2 s parada após intervalo de 1,8 s.
- `?stackLab=raio`: golpe final usa multiplicador 5×. Ao concluir o combo, Raio recupera até 60% do HP máximo e entra por cinco segundos em recuperação vulnerável, sem ações.
- `?stackLab=voltra`: o puxão dos pulsos e da onda final considera até cinco hexágonos. Dano e controle da onda mantêm o escopo anterior.
- `?stackLab=vulkan`, `?stackLab=nymara`, `?stackLab=kairo` e `?stackLab=combined`: confira equipamentos elegíveis, perda de controles sem alterar o relógio básico e consumo de carga interrompida. Em relatórios, `stackEvents` guarda até 200 eventos por onda ou encontro de Ruptura, separados dos totais.

Valores de Nyx, Pyra, Zeph e Raio são experimentais. O máximo de três capturas e o alcance de cinco do puxão são regras aprovadas.
