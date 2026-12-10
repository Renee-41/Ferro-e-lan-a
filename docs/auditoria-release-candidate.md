# Além da Rachadura · auditoria do candidato RC0

**Base oficial:** 82ff0f5. **Base homologada:** 051d100a92fb4379f10aa26424bf0d2e79dc4927 (QA-14). **Candidato:** adr-rc0, distribuição experimental para o DOT e pacote candidato isolado para ensaio. A ativação oficial permanece pendente.

## Aceite independente de referência

O DOT encerrou o P0 do QA-13. A recuperação de preparação preservou equipamentos, nível, estrelas e XP. A campanha normal venceu a invasão 6 com 6/6 entradas, teto observado de três, um crédito, recarga e vitória na 7 regular. O Colosso caiu na 15, a invasão 16 foi vencida e a tentativa terminou com 17 vitórias e derrota legítima na 18. Campanha 40/40 e fixture 24/24 reconciliações. O save normal foi preservado. Este aceite se refere ao QA-14 no preview, não ao perfil oficial ou ao novo candidato.

## Arquitetura comparada com a main

| Caminho | Módulos efetivos e contratos |
| --- | --- |
| Boot e carregamento | index.html carrega save-compat, game, game-version, camera-controls e arena-scene. camera-controls injeta a fila clássica com async=false; gameplay-polish carrega reworks, suporte, QA e interface; qa-patchnotes injeta raio-balance. Manifesto registra referências ordenadas e arquivos, não garante tempo de resposta de dependências externas. |
| Simulação | game.js mantém estado, buildTeams monta unidades, loop atualiza câmera e resolve combate. time-controls dilata comandos e temporizadores. Impacto & Surpresa adia o primeiro ciclo durante o reveal. O fechamento vem depois de updateBattleLogic e seus wrappers, para incluir curas tardias do ciclo. Cinêmaticas podem adiar checkVictory. |
| Dano e efeitos | applyDamage é estendido por módulos de feedback, itens, reworks, Ruptura e suporte. Habilidades usam hitCount, estados de controle, efeitos de dano no tempo e cooldowns. O JavaScript principal trata HP, morte e métricas. Módulos de suporte e legados acrescentam cura, mitigação, ações e efeitos. A clínica de dano/cura do QA-14 não cobre todos os emparelhamentos possíveis. |
| Seleção, movimento e postura | nearestEnemy e findPathStep recebem intervenções de gameplay-reworks. Posturas atuam durante doAction. Portais e criaturas neutras seguem seu fluxo próprio. Ímã isola um par, marca ocupação e devolve unidades no fim. domainUsesLeft é separado de imaUsesLeft e começa em três a cada onda. |
| Ondas, XP e invasões | randomEnemyWave gera o plano. Impacto & Surpresa mantém o Colosso na 15 e Ruptura escala bênçãos. Ambos repassam todos os argumentos. fillInvasion impõe o cap, incluindo unidades no Domínio. checkVictory encerra uma vez por battleActive; concede XP, prêmio e preparação. A regra do Colosso tem crédito separado com guarda por unidade. |
| Equipamentos e personagens | CHAMPION_CATALOG/ITEM_CATALOG, computeUnitStats, inventário e montagem separam progresso persistido de unidades ativas. Wrappers de itens e suporte acrescentam efeitos. Postura, equipamento, nível e XP entram no snapshot. Vulkan, Nymara e Kairo estão jogáveis no perfil integrado, com arte final pendente. |
| Ruptura | Encontro da campanha usa três relíquias, escolha e estado persistido, relatório separado e uma ocorrência. rupture-endgame também carrega mecânicas legadas de bênçãos e forja, e seu gatilho legado de ondas altas é suprimido quando a Ruptura integrada está ativa. |
| Persistência, relatórios | PREP_SAVE_KEY por perfil, pagehide grava somente preparação segura, transição consome o ponto seguro antes da batalha. loadGameSnapshot valida antes de restaurar. O relatório por onda usa diferenças do acumulado; a Ruptura é registrada separadamente. |
| Áudio | Introdução e efeitos usam WebAudio; trilha da partida, volume e mini-player compartilham o elemento battle-music. Eventos timeupdate, playing, pause e troca de faixa sincronizam controles. Testes de clique não substituem escuta física. |
| Desktop e mobile | Interface SVG, camada 3D opcional, CSS responsivo, mobile-ui e camera-controls tratam menus, toque, zoom e câmera. Renderização da arena tem fallback 2D. O painel e a prancheta de posicionamento são separados da batalha. |
| Placar e publicação | A main referencia firebase.js; os dois pacotes de homologação excluem o conector e rejeitam toda escrita. O perfil experimental permite dados simulados e mantém as duas ordenações. A fonte inclui assets, CSS e módulos do root; preview-v1 é uma referência separada. |

## Achados por gravidade

| Gravidade e estado | Evidência e impacto | Correção ou condição |
| --- | --- | --- |
| **Bloqueador do placar oficial, aberto** | postMyResult monta pontuação e elenco no cliente. O ID estável e a transação protegem reenvio do mesmo documento, sem estabelecer autoria ou validade da partida. Curtidas têm marca local por navegador. Não há regras Firestore versionadas nem inspeção autorizada da produção nesta rodada. | Manter gravações desabilitadas. Se o placar entrar no lançamento, exigir autenticação, validação de forma e autoridade para resultado, prova de elegibilidade do perfil, idempotência por partida e curtida única por usuário em regras testadas no emulador. Confirmar leitura e regras reais por inspeção autorizada, sem publicar testes. |
| **Alta, mitigada no RC0** | Um snapshot com itemIds objeto, estrelas fora de 1–4 ou inventário inválido passava pela guarda superficial e podia quebrar o posicionamento ou consumir o ponto seguro. | Validação antes da restauração. Identificadores de equipamento desconhecidos impedem a retomada com aviso e conservam o original. Rejeições são exercitadas em cópias. |
| **Alta, mitigada no RC0** | A separação do conector no pacote era a única barreira para os caminhos de publicação e curtidas do cliente. | Guardas explícitas para fila, envio e curtidas. Mock com conector presente fez zero escritas. Mantidas consultas simuladas e ordenações. A barreira do cliente é defesa adicional; autorização real pertence às regras/backend. |
| **Alta, bloqueador de ativação** | A main salva ao iniciar uma onda. O formato oficial v1 não tem lastWonWave, estatísticas por onda ou estado de Ruptura. O perfil candidato não usa chaves oficiais. | Validar um importador de cópias, registro de migração e política para usuários que retornam à versão anterior. Dados ausentes não são inventados. O lançamento aguarda ensaio completo por navegador e decisão de compatibilidade. |
| **Média, corrigida** | A arena continuava reconstruindo o SVG após resolução, com Loja aberta. Profiler registrou um redesenho por quadro. | Ativar guarda padrão quando batalha e tela da arena estão inativas. A renderização ativa e a prancheta têm seus fluxos preservados. renderHidden=1 fica como controle no preview. |
| **Média, corrigida** | O módulo QA de avanço automático tinha chave integralmente compartilhada com o ensaio candidato. | Namespace candidato separado, com cache revisto. Preferências de áudio e saves já seguem namespace próprio. |
| **Média, aberta** | time-controls combina delta escalado, ajuste de relógio e timers marcados; passagem do vencimento de um efeito pode depender da cadência real. Inclusão de efeitos setTimeout e eventos do áudio difere da simulação. | Comparar resultados com seed e condições iniciais controladas a 1x/2x. O teste atual não estabelece equivalência geral, e nenhuma alteração de regra de tempo foi aplicada. |
| **Média, investigativa** | Wrappers reatribuem doAction, applyDamage, updateBattleLogic, updateComboState e checkVictory, com catch vazio em diversos caminhos. Algumas assinaturas explícitas correspondem aos contratos atuais; cinematic-combat usa arguments ao repassar dano. A correção de randomEnemyWave do QA-14 segue coberta. | Preservar ordem e medir combinações de passivas novas, controles, itens, morte e cura. Instrumentar falhas com contexto em QA. Não foi comprovado novo descarte de argumento nos caminhos executados. |
| **Média, investigativa** | A reconstrução do SVG dispara observador subtree de QA; a atualização de HUD de qa-run-flow roda a cada 250 ms. Logs visíveis são limitados a seis ondas, profiler a 600 quadros e stackEvents a 200 por onda. waveReports acumula a partida inteira. | Medir retenção em partidas longas e separar DOM do HUD da arena. Limites são observações de código, sem prova de vazamento. Medir antes de alterar listeners, registros ou efeitos. |
| **Baixa, comprovada** | arena-scene aparece tanto no HTML quanto no loader. Há guarda de inicialização, então a referência dupla não comprova duplicação de listeners ou renderização. queueMyResult não tem consumidor ativo dentro do root examinado, enquanto a lista de pendências chama postMyResult. | Preservar os caminhos até decidir o escopo do placar e garantir preferência de cache. Retirar o duplicado em alteração isolada quando houver cobertura de boot para rotas e fallback 2D. |
| **Baixa, empacotamento corrigido** | O empacotador aceitava SHA de procedência sem verificar a árvore de um checkout local. | Conferência do commit ou árvore equivalente verificada quando o objeto remoto não existe no clone. Manifesto calcula SHA-256 após transformações do candidato. |
| **Aberta, dependências e UI** | URLs externas carregam fontes, estatísticas e biblioteca 3D. A versão 3D é fixada, a medição humana de áudio/mobile não foi feita. | Confirmar dependências mínimas, fallback offline e layout em aparelhos. Verificar bytes efetivamente servidos antes da distribuição oficial. |

## Desempenho

Chrome 156/Linux em nuvem, mesma fixture de três campeões, Loja aberta, batalha encerrada e preparação pausada. O cenário antes foi pós-onda 5 e o depois pós-onda 6, portanto o conteúdo retido do SVG e as janelas não eram idênticos. Mede custo de redesenho em tela oculta, sem demonstrar ganho de FPS ou efeito em batalha.

| Métrica | QA-14 (271 quadros) | RC0 (254 quadros) |
| --- | ---: | ---: |
| FPS médio | 59,79 | 59,08 |
| Quadro médio, ms | 16,72 | 16,93 |
| P95 / P99, ms | 16,7 / 16,8 | 16,8 / 33,3 |
| Trabalho médio, ms | 2,73 | 0,02 |
| Render médio, ms | 2,71 | 0,00 |
| Redesenhos de arena por quadro | 1 | 0 |
| Alvos / pathfinding, ms | 0 / 0 | 0 / 0 |
| Nós SVG retidos | 381 | 361 |

A diferença de P99 não foi isolada. As amostras não cobrem seleção ou pathfinding em combate ativo. Falta medir mesmo plano em combates 1x e 2x, pós-batalha na tela Batalha, memória no início e no fim de uma sessão longa e perfil de aparelho físico. Efeitos e regras de combate não foram reduzidos para melhorar os números.

## Plano de migração e rollback

1. Antes da distribuição, guardar o pacote oficial anterior, registrar o SHA e exportar cópia das chaves oficiais. Preservar a fronteira de origem: ferroLancaSave_v1, recordes, conquistas, áudio e perfil oficiais. Excluir todo namespace experimental, fixtures, outbox, recordes de QA e atributos artificiais. Preservar histórico do Firebase sem copiar registros.
2. Validar em cópia o formato oficial v1. A onda registrada é a onda que já estava prestes a jogar ou foi iniciada; a conversão representa esse ponto como preparação, infere a última onda vencida como anterior e conserva moedas, inventário, níveis, estrelas e XP. Não inventar relatórios históricos. Se a partida legada permitir replay ao recarregar, a migração não deve adicionar recompensas nem reabrir o checkpoint após a primeira retomada válida.
3. Saves intermediários oficiais: inventariar formatos realmente entregues antes de criar adaptadores. Saves pré-versão sem chave conhecida: preservar perfil e oferecer nova partida se não houver preparação validável. Saves v2 experimentais continuam nas chaves atuais, sem promoção. Personagens novos, posturas e métricas são lidos pelo próprio v2, sem downgrade para v1. Invalidar um candidato só após guardar cópia; falha de leitura ou escrita deixa a fonte intacta.
4. Preservar preferências por allowlist. Planejar importação separada para conquistas, recordes pessoais, nome, volume e áudio; não copiar curtidas e outbox para reenviar novamente. Não ativar migração automática até ensaiar deduplicação e consumo da origem com recibo persistido. Uma falha entre escrita e recibo exige retomada idempotente.
5. Ensaio realizado em cópias Node: conversão v1 → v2, rejeição de dados inválidos, leitura v2 com personagem novo, postura e estatísticas, falha simulada de gravação e retorno à chave antiga preservaram os bytes originais. O candidato pode operar sem ler a chave antiga. Reverter o pacote da main deixaria o progresso novo guardado no namespace candidato, porém indisponível na versão antiga. Não existe mesclagem reversa.
6. No ensaio local de troca de pacotes, o preview voltou ao QA-14, cujo cartão recuperou a onda 7 com três Stack Users e 206 moedas. Ao restaurar o candidato, o mesmo navegador exibiu seu perfil separado. Rollback em serviço oficial e migração de saves reais ainda pendentes: ensaiar voltar os bytes do serviço de distribuição, validar o digest do pacote anterior, abrir a onda antiga usando só a chave oficial, religar o candidato e confirmar progresso novo separado. Em incidente, interromper novos rollouts, reapontar o artefato autorizado, validar o cartão de continuação e manter cópias até resolver a migração.

## Propostas de produto para decisão

| Frente | Estado | Proposta e consequência |
| --- | --- | --- |
| Pyra | Direct e splash continuam no QA. O candidato de ensaio executa o baseline direct. | Para o primeiro lançamento, escolher explicitamente direct como baseline de menor mudança ou ratificar splash após reteste de aplicação/renovação. Preservar 3 s, 18% por tick e 45% na explosão, sem cascata. |
| Ruptura | Uma ocorrência com três relíquias, decisão e relatório separados, prêmio definitivo pendente. | Comparar a base atual de prêmio adicional zero com uma recompensa única explícita em decisão posterior. Zero preserva a economia atual e deixa o encontro sobretudo como desafio; qualquer prêmio requer teste de uso único e de impacto no saldo. Não criar recorrência agora. |
| Invasões | 6/3, 10/4, 14/6, com chefes excluídos da agenda regular. | Usar os números do QA-14 como referência do próximo aceite, com 3 partidas completas no mínimo como amostra inicial de comparação, registrando sobrevivência, duração e recompensas. Não confundir amostra com balanceamento definitivo. |
| Arte e sinergias | Vulkan, Nymara e Kairo jogáveis; arte final, apresentação do Domínio e sinergias extras pendem. | Autorizar os assets atuais para o primeiro lançamento ou condicionar publicação às três artes. Manter sinergias existentes e o limite de três Domínios; listar sinergias novas para depois, sem implementá-las. |
| Métricas, áudio e mobile | Métricas do QA-14 reconciliadas e mini-player operacional em desktop. | Aceitar apenas os campos confrontados com resultados e rodada. Fazer sessão física com efeitos, trilha, pausa, volume, retomada e toque. Sem equivalência 1x/2x até teste dirigido. |
| Placar | Mock e ordenações verificados, escrituras fechadas. | Preferir lançamento sem gravação competitiva, com decisão sobre leitura oficial separada. Habilitar gravação só depois de auditoria de regras, emulador e autoridade do resultado. |

## Checklist para autorização de merge

- [x] Registrar QA-14 sem repetir a homologação histórica inteira.
- [x] Gerar preview experimental e candidato isolado com manifesto. A entrada candidate.html do preview testa a campanha sem flags, com chaves isoladas. O pacote independente --candidate usa o mesmo perfil no index.html. As fixtures continuam disponíveis apenas na entrada experimental.
- [x] Executar testes Node, prova local de rota de entrada e benchmark de arena oculta. O perfil candidato foi aberto no Chrome com flags de fixture e apresentou a seleção regular. Os dois scripts Playwright da arena foram chamados, mas o Chromium local falhou antes dos testes por ausência do executável real. O Chrome pela interface cobriu os fluxos focais descritos.
- [ ] O DOT abre candidate.html sem parâmetros, tenta flags de QA e confirma isolamento. No preview experimental, testa save atual com equipamento, postura, nível, XP e cura; uma retomada e uma rejeição de cópia inválida bastam para a regressão. Conferir o limite da Ímã e a transição 6 → 7 somente se a build se afastar do aceite existente.
- [ ] Retestar mobile físico, escuta, equivalência 1x/2x e sessão longa. Se houver regressão, registrar quadro e fase, com relatório da campanha.
- [ ] Ratificar regras de Pyra, Ruptura, invasões, arte e escopo do placar. Confirmar a versão pública e as notas correspondentes. Rascunho: campanha integrada, três Stack Users, posturas, invasões, Ruptura, relatórios, trilha e proteção de preparação, condicionado às decisões acima.
- [ ] Ensaiar migração e rollback operacional em ambiente separado com chaves de origem, sem saves reais. Verificar bytes servidos e os limites de distribuição no ambiente autorizado.
- [ ] Autorizar explicitamente merge e depois publicação. A etapa atual mantém a main em 82ff0f5 e a produção intocada.
