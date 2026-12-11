# QA-18 · Reteste focal da abertura final

Escopo: somente a abertura do pacote oficial (`adr-rc2-intro-fix04`). Gameplay homologado no QA-17 fica fora. Avaliação estética e audiovisual: Enzo. Registrar cada item como OK / falha + print ou vídeo curto.

Preparação: servir o pacote oficial (`index.html` do pacote, não o da branch). Desktop com fone/caixa de som; repetir 1–9 no celular físico. Aba anônima para cada rodada.

| # | Item | Como testar | Esperado |
| --- | --- | --- | --- |
| 1 | Sequência original | Abrir, tocar em “entrar”. Não pular. | Cartões RACHADURA STUDIOS → em parceria com FORJA COLETIVA → RENEE41 apresenta, no ritmo da abertura da V1.0. |
| 2 | Animações do título | Observar o clímax. | FERRO & LANÇA entra como na V1.0; tremor e feixe; brilho de fundo ~0,7 s depois. |
| 3 | Fissura violeta | Observar o título após o clímax. | Fissura violeta discreta; não compete com o título nem com a rachadura em brasa. Subtítulo “além da rachadura” ~1,3 s após o clímax. |
| 4 | Sincronização musical | Ouvir do início ao PRESS START. | Clímax visual coincide com o ponto alto da música; volume sobe sem saltos; sem reinício da faixa. |
| 5 | Auto ligado | Em uma partida, ligar Auto no intervalo; recarregar. | Abertura completa e PRESS START esperam o jogador. Nada avança sozinho. |
| 6 | Auto desligado | Desligar Auto; recarregar; repetir 1. | Mesmo comportamento. |
| 7 | Pular manual | Entrar e tocar em Pular ~1 s depois. | Vai direto ao clímax com a música no ponto alto; PRESS START habilita ~2,4 s depois e recebe foco; não confirma sozinho. |
| 8 | Movimento reduzido | Ativar “reduzir movimento” no sistema; repetir 1 e 7. | Mesmas etapas e tempos, sem tremor, feixe e faíscas; subtítulo aparece por classe, sem animação. |
| 9 | PRESS START → menu | Clicar/tocar/Enter em PRESS START. | Abertura some, menu aparece; com save, “Continuar partida” mostra onda e moedas corretas; música da abertura encerra. |
| 10 | Arena (só se RELEASE-FIX-01 for aplicado) | Iniciar uma onda. | Hexágonos com textura (grama/terra/pedra), como na V1.0. |

Resultado: aprovado / aprovado com ressalvas / reprovado, assinado por Enzo, com data e SHA do pacote (`build-manifest.json`).
