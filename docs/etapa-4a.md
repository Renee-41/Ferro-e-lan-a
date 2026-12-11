# Etapa 4A · QA-13

Build `adr-etapa4a-qa13`. O QA-12 deu aceite focal a Nyx, Raio, Ímã (expiração e derrota), Kairo (Congelamento) e ambas as variantes de Pyra. O aceite anterior de Vulkan segue válido. Três Domínios por onda permanecem ratificados. O aceite integrado continua pendente.

## Campanha

O laboratório de 50 entradas, 30 HP/1 ATK por inimigo e até seis ativos foi usado como abertura para um único recruta. O QA-12 teve zero vitórias em oito tentativas legítimas. A abertura voltou ao gerador regular de dois inimigos, com 50% do HP base e 12% do ATK base antes de arredondamento, 120 moedas iniciais e prêmio de 30 na primeira vitória.

| Ondas candidatas | Total | Capacidade | Atributos | Recompensa |
| --- | ---: | ---: | --- | --- |
| 6 e 11 | 6 | 3 | Escala regular da onda e da expansão do time | Regra regular da onda |
| 16, 21 e 26 | 10 | 4 | Mesma escala, modificadores de estrelas, impulso e especiais | Regra regular da onda |
| 31, 36, 41 e seguintes, a cada cinco ondas | 14 | 6 | Mesma escala regular | Regra regular, inclusive penalidade tardia quando aplicável |

Ondas candidatas que coincidam com chefes são regulares. As ondas 21 e 36, por exemplo, são de chefes. Configuração provisória, sujeita à aprovação de Enzo. Reforços não pagam prêmio de conclusão por lote. O laboratório permanece acessível com `?invasion=1&cap=6`.

A Loja e Itens já permaneciam inacessíveis no posicionamento e utilizáveis em batalha. Compras alteram elenco e inventário da partida. A montagem da próxima onda usa essa configuração e seus equipamentos. As telas agora explicam isso quando a batalha está ativa.

## Cura e Vínculo

O teste determinístico reproduziu 37 no acumulado e 13 no fechamento por meio de 24 HP curados no fim de um ciclo, usando o módulo de suporte real. A mudança deslocou a consolidação para depois dos wrappers da atualização. Com a mesma entrada, o teste verificou 37 nos dois lugares e 30 moedas entregues uma vez. A reprodução confirma o mecanismo. A fonte exata dos 24 HP na partida histórica ainda não é identificável por aquele JSON.

O Vínculo é aplicado na montagem do time experimental. O teste usa 100 HP máximo, 20 ATK e velocidade 1 para Ímã, que se tornam 115, 25 e 1,18. Ferrha tem oito pontos percentuais adicionais de redução, limitada a 80%. Os mesmos marcadores usados pelo módulo legado impedem reaplicação e o contador continua em três. A verificação visual dos bônus no preview final segue no QA-13.

## Paridade

`index.html` carrega `camera-controls.js`, que injeta os módulos de combate e `gameplay-polish.js`. Este injeta os módulos de rework, suporte e QA. `qa-patchnotes.js` injeta `raio-balance.js`. O candidato local mostrou essa cadeia no DOM. O empacotamento seleciona arquivos rastreados do SHA raiz. `preview-v1` não é a origem do site publicado. O manifesto em `/build-manifest.json` registra SHA, árvore, build, ordem dos carregadores e hashes. Para reproduzir, rode `python3 scripts/build-experimental-preview.py /caminho/para/dist --source <SHA>` a partir do checkpoint correspondente.

O teste estático `unit marker missing` expôs a ausência do identificador que a cena usa para associar o SVG a cada unidade. O marcador e a chamada de renderização da cena foram restaurados no ciclo já existente, inclusive na cópia de referência. A suíte passou sem desabilitar asserções. A diferença de desempenho ainda precisa de medição.

## Roteiro focal

1. Abra `?campaign=unified`, escolha Frosk e use o posicionamento sugerido. Em Chrome local, venceu a onda 1, passou ao nível 2, recebeu 30 moedas e retomou na onda 2 com saldo 150 após recarga. A primeira tentativa venceu até a onda 3. Uma execução posterior chegou à onda 6 com Frosk, registrou o plano de seis inimigos e teto três, e terminou em derrota legítima. A Loja foi verificada durante o combate, com o aviso de aplicação na rodada seguinte. A entrada efetiva da compra em batalha ainda precisa de confirmação.
2. Recrute, compre um equipamento e configure uma postura na preparação. Recarregue e compare elenco, nível, itens, postura, saldo e estatísticas. Confirme que compras em batalha só entram no próximo combate.
3. Passe pelo chefe 5, vença a primeira invasão na onda 6 e confirme seis entradas, teto de três, prêmio único e onda 7 regular. A invasão de 50 deve continuar disponível no laboratório.
4. Confira o Vínculo com Ímã e Ferrha em batalha, inclusive defesa no teto e três Domínios. Confirme o manifesto e compare ondas e acumulado da Voltra. Exporte a Ruptura para conferir seu bloco separado.
5. Reteste bordas específicas de Ímã, Zeph, Voltra, Nymara e Kairo quando houver cenário que as isole. Preserve os dois perfis de Pyra até ratificação.

Testes automatizados: `node --test tests/etapa4a.test.cjs tests/etapa3c.test.cjs tests/arena-scene.test.cjs`. Pendências preservadas: artes dos novos Stack Users, apresentação do Domínio, áudio, mobile físico, Firebase e placar oficial, desempenho, métricas e balanceamento da Ruptura.
