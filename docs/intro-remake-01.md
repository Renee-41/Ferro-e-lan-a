# INTRO-REMAKE-01 · nova abertura com o relógio da original

Branch `release/adr-intro-remake01`, a partir do candidato `91a2fc2` (RELEASE-FIX-01). Build `adr-rc2-intro-remake01`. Substitui a abertura do INTRO-FIX-04, reprovada artisticamente. Escopo: só a abertura (`index.html` da abertura, regras `#intro-*` do `css/style.css`, bloco da abertura no `js/game.js` e `tests/intro-opening.test.cjs`). Gameplay, arenas, saves, placar, Ruptura e personagens intactos. A trilha é a mesma, tocada do mesmo ponto (0 s no toque).

## Tempos: original (V1.0, `82ff0f5`) × remake

Tempos contados a partir do toque inicial, que libera o áudio e inicia o relógio.

| Marco | Original V1.0 | INTRO-REMAKE-01 |
| --- | --- | --- |
| Trilha | 0 s, rampa de volume 10 % → 95 % até 24 s, 95 % até 30 s, depois 35 % | **igual** (mesmo código) |
| Cartão 1 | 1–7 s · RACHADURA STUDIOS | 1–5,4 s · RACHADURA STUDIOS |
| Cartão 2 | 8–14 s · em parceria com FORJA COLETIVA | 6–10,4 s · em parceria com FORJA COLETIVA |
| Cartão 3 | — | 11–16,4 s · jogo original criado por **ENZO D. JESUS** (destaque) |
| Cartão 4 | 15–21 s · RENEE41 apresenta | 17–21 s · RENEE41 apresenta |
| Fim dos créditos | 21 s | **21 s** |
| Prenúncio | — | 21,6 s: fio violeta discreto onde a rachadura vai abrir |
| **Clímax** | **24 s** | **24 s** (mesma constante `CLIMAX_AT`; o relógio verifica a cada 200 ms, como na original) |
| Feixe de luz, tremor, flash, batalha de fundo | +0 s | **+0 s** |
| FERRO / LANÇA / & | +0,15 / +0,55 / +0,9 s | **igual** |
| Brilho de fundo | +0,7 s | **+0,7 s** |
| Rachadura | — | +0,9 s: abre do centro para as bordas em 0,42 s, com tranco curto do título; halo violeta +1,0 s; ramificações +1,12 s; partículas corrompidas +1,05 s |
| Subtítulo | +1,3 s | **+1,3 s**: ALÉM DA RACHADURA nasce da rachadura (condensa o espaçamento, brilho violeta) |
| PRESS START | +2,4 s (26,4 s) | **+2,4 s (26,4 s)** |
| Pular | vai ao clímax, música em 24 s | **igual** |

Os créditos foram redistribuídos dentro da mesma janela da original (1–21 s) para caber o cartão do Enzo. O relógio, a música, o clímax e tudo depois dele ficaram nos mesmos segundos.

## O que mudou

- **Créditos.** Quatro cartões, um de cada vez, com fade de 1 s, foco que vai de levemente desfocado a nítido e leve aproximação. Fios dourados se abrem ao lado dos nomes. Os nomes vêm todos do projeto: RACHADURA STUDIOS, FORJA COLETIVA, RENEE41 e a assinatura oficial do rodapé do jogo, “jogo original criado por Enzo D. Jesus”. O nome do Enzo vem maior e com um brilho de metal que atravessa as letras uma vez.
- **Fundo vivo antes do clímax.** Brasas do canvas original, mais névoa em duas camadas lentas, raios de luz oscilando, vinheta e o horizonte em brasa, que cresce até o clímax.
- **Finalização.** Na ordem: título, impacto, rachadura, energia violeta, ALÉM DA RACHADURA e PRESS START. A rachadura passa por baixo do título, na largura da tela, fina e com halo controlado, sem cobrir FERRO & LANÇA.
- **Movimento reduzido.** Mesma sequência e mesmos tempos. Os cartões só fazem fade. Sem tremor, flash, feixe, desfoque nem partículas. O título e a rachadura entram por fade suave.
- **Removido:** a fissura do INTRO-FIX-04 e o texto único trocado no lugar.

## Evidências

- `abertura-intro-remake01-normal.mp4` e `abertura-intro-remake01-reduced.mp4`: gravação de 30 s do Chrome headless, 1280×720, com a trilha da abertura sobreposta na mesma rampa de volume e alinhada ao quadro do clímax. O toque acontece em 1,0 s do vídeo. Serve só como prévia: o sincronismo final se avalia no navegador.
- `abertura-intro-remake01-quadros.png`: quadros nos marcos (desktop, celular 390×844, movimento reduzido).
- Testes: `tests/intro-opening.test.cjs` cobre os quatro cartões nos segundos acima, o prenúncio, o clímax aos 24 s, o brilho em +0,7 s, o PRESS START em +2,4 s, o Pular e o movimento reduzido. Suíte Node 33/33.

## Reteste para Enzo (preview, desktop com som e celular)

1. Tocar para entrar e não tocar em mais nada. Conferir os quatro cartões, a legibilidade e o nome do Enzo em destaque.
2. Conferir o fundo vivo (névoa, brasas, horizonte crescendo) e o fio violeta pouco antes do clímax.
3. No clímax, conferir se o impacto cai no ponto alto da música, como na V1.0.
4. Conferir a sequência: FERRO & LANÇA, a rachadura abrindo, ALÉM DA RACHADURA e PRESS START cerca de 2,4 s depois.
5. Nova aba: tocar em Pular cerca de 3 s depois de entrar. Deve ir direto ao clímax, com a música no ponto alto, e o PRESS START não pode se confirmar sozinho.
6. Repetir com “reduzir movimento” ativado no sistema: mesma sequência, sem tremor ou flash.
7. Ligar e desligar o Auto entre ondas e recarregar: a abertura sempre espera o PRESS START.
8. Apertar PRESS START: o menu abre e a música da abertura encerra.

Resultado: aprovado, ajustes (indicar o segundo e o elemento) ou reprovado.
