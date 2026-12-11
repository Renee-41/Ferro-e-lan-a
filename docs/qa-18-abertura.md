# QA-18 · Homologação focal do candidato final

Candidato: branch `release/adr-fix01`, build `adr-rc2-release-fix01` (abertura INTRO-FIX-04 + RELEASE-FIX-01). Gameplay homologado no QA-17 fica fora: não repetir QA-01 a QA-17. Aprovação artística e auditiva: Enzo. Execução técnica: DOT.

**Links** (substituir `OWNER` pelo dono do repositório de preview, depois do passo 5 de [preview-homologacao.md](preview-homologacao.md)):

- Jogo: `https://OWNER.github.io/ferro-lanca-preview/`
- Manifesto: `https://OWNER.github.io/ferro-lanca-preview/build-manifest.json`

Registrar cada item como OK / falha, com print ou vídeo curto. Usar aba anônima nova a cada bloco, salvo indicação. Desktop com som; repetir A e B no celular físico.

## A · Abertura (INTRO-FIX-04)

| # | Item | Como | Esperado |
| --- | --- | --- | --- |
| A1 | Sequência natural | Tocar para entrar e não tocar em mais nada até PRESS START. | Música desde o início. Cartões RACHADURA STUDIOS → em parceria com FORJA COLETIVA → RENEE41 apresenta. Clímax aos 24 s. |
| A2 | Identidade original | Observar o clímax. | FERRO, & e LANÇA com suas animações individuais; batalha de fundo, brasas, feixe de luz e tremor; brilho de fundo ~0,7 s depois. |
| A3 | Fissura e subtítulo | Após o clímax. | Fissura violeta discreta, sem competir com o título; “além da rachadura” ~1,3 s depois do clímax. |
| A4 | Sincronização musical | Ouvir A1 inteiro. | Clímax visual no ponto alto da música; sem salto de volume nem reinício da faixa. |
| A5 | Pular manual | Nova aba; entrar e tocar em Pular ~1 s depois. | Vai ao clímax com a música no ponto alto; PRESS START habilita ~2,4 s depois, recebe foco e **não** se confirma sozinho. |
| A6 | Auto ligado | Jogar uma onda, ligar Auto no intervalo, recarregar. | Abertura completa; PRESS START espera o jogador. |
| A7 | Auto desligado | Desligar Auto, recarregar. | Mesmo comportamento de A6. |
| A8 | Movimento reduzido | Ativar “reduzir movimento” no sistema; repetir A1 e A5. | Mesmas etapas e tempos, sem tremor, feixe e faíscas; subtítulo aparece sem animação. |
| A9 | PRESS START → menu | Clicar, tocar ou Enter. | Abertura some, menu aparece, música da abertura encerra. |

## B · Arenas

Referência: `qa18-arenas-pacote.png` (mesmo pacote, servido em subcaminho como no Pages). Onde aparece cada uma no jogo real:

| Ondas (Contra Bot) | Bioma | Arena |
| --- | --- | --- |
| 1–9 | Campo Verde (`grama`) | 3D normal: `assets/arenas/hexagonal/Arena_Hexagonal.glb`, hexágonos de terra e musgo, cristais azuis |
| 10–15 | Terreno Corrompido (`rachadura`) | 3D corrompida: `assets/arenas/corrupted/Arena_Hexagonal.glb`, mesma geometria, pedra e terra violeta, veios e cristais magenta |
| 16+ | Terreno Corrompido, arena expandida (+4 de raio) | 2D (SVG) corrompida: fallback automático do raio 8 |
| sem WebGL ou 3D oculto | Campo Verde / Corrompido | 2D (SVG): “floresta” verde com árvores / violeta com rachaduras |

A “arena de floresta” é o tabuleiro 2D (SVG) do Campo Verde. Não existe outro modelo de floresta: as variantes disponíveis são Campo Verde 2D e Corrompido 2D.

| # | Item | Como | Esperado |
| --- | --- | --- | --- |
| B1 | Campo Verde 3D | Nova partida Contra Bot, onda 1. | Hexágonos texturizados (terra/musgo), não lisos. Leitura dos tiles e personagens. |
| B2 | Corrompida 3D | Continuar até a onda 10. | Mesma arena, texturas violetas e veios. |
| B3 | Transições | Preparação ↔ combate em B1 e B2; troca de onda 9 → 10. | Sem piscar para hexágonos lisos; arena reaparece igual após cada combate. |
| B4 | Fallback 2D | Onda 16+ (arena expandida) ou aparelho sem WebGL. | Tabuleiro SVG legível, sem buraco preto. |
| B5 | CSP | DevTools → Console durante B1–B4. | Nenhum “Content Security Policy” e nenhum “Couldn't load texture”. |

Atalho opcional para B2–B4 sem jogar até a onda 10: usar um save de cópia em perfil isolado. Não usar parâmetros de laboratório: o pacote oficial os ignora.

## C · Distribuição

| # | Item | Como | Esperado |
| --- | --- | --- | --- |
| C1 | Identificação | Cabeçalho do jogo e `build-manifest.json`. | Cabeçalho “Ferro & Lança V1.0 · Além da Rachadura”, sem build interno. Manifesto: `"build": "adr-rc2-release-fix01"`, `"distribution": "official"`, `source` = checkpoint do relatório. |
| C2 | Expansão ativa | Loja e Meu Time. | Vulkan, Nymara e Kairo disponíveis; Ruptura e invasões na campanha. |
| C3 | Sem vantagens de laboratório | Abrir o jogo com `?invasion=1&stackLab=1&rupture=1&ruptureFixture=win&relics=equipped&transitionQA=1`. | Mesmo catálogo, moedas e onda de uma abertura sem parâmetros; nenhum painel de QA. |
| C4 | Persistência | Jogar até a preparação da onda 3, recarregar. | “Continuar partida” com a onda, moedas, equipe e itens corretos. Recarregar **durante** o combate encerra a tentativa (regra homologada). |
| C5 | Exportação JSON | Relatório da partida → exportar. | Arquivo baixa; contém `build: adr-rc2-release-fix01`. |
| C6 | Placar somente leitura | Placar → recentes e maiores recordes. DevTools → Rede. | Histórico carrega (ou aviso de indisponível, se a chave da API restringir a origem do preview). Só GET em `firestore.googleapis.com`; nenhum `js/firebase.js`; publicar e curtir indisponíveis com aviso. |
| C7 | Integridade | `python3 scripts/verify-served.py https://OWNER.github.io/ferro-lanca-preview/` | `OK`, 79 arquivos, mesmo digest do relatório. |

## Resultado

Aprovado / aprovado com ressalvas / reprovado, com data, assinatura de Enzo (A e B, estética e áudio) e do DOT (B5, C), e o `source` do manifesto testado.
