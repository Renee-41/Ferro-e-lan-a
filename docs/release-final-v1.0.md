# FERRO & LANÇA — V1.0 · ALÉM DA RACHADURA · RELEASE-FINAL

Encerramento do desenvolvimento da expansão. Gameplay congelado no estado homologado no QA-17. Abertura congelada no INTRO-FIX-04; aprovação artística e auditiva com Enzo.

| Item | Valor |
| --- | --- |
| Branch | `feature/alem-da-rachadura` |
| Checkpoint de código | `473bc4d97aed4eec247a3d369f4df812e18fd0d3` (árvore `96df718e756082c83feccc26a3dd816eb4d4c91e`) |
| Build | `adr-rc2-intro-fix04` |
| Main preservada | `82ff0f50b8bebe49e6ebe3490f7a57b1ca38ee07` (árvore `34d8fe49ed6dc6039ae9419a004b21798e5069b0`) |
| Último deploy do GitHub Pages | ref `main`, SHA `82ff0f5`, ambiente `github-pages`, sucesso em 2026-12-08T04:57:23Z |
| Variante corretiva proposta | branch `release/adr-fix01` (RELEASE-FIX-01, ver §4) — aguarda decisão de Enzo |

Este documento substitui o checklist de liberação de [rc2-distribuicao.md](rc2-distribuicao.md). O commit que o adiciona altera somente `docs/`, `scripts/` e `tests/`; os bytes do jogo empacotado são idênticos aos de `473bc4d` (exceto `release-notes.md`, gerado de `docs/notas-alem-da-rachadura.md`).

## 1. Registro INTRO-FIX

| Correção | Commit | Build | Conteúdo |
| --- | --- | --- | --- |
| INTRO-FIX-01 | sem commit próprio | — | O histórico passa de `adr-rc2` (`5f87164`, `51f65a8`) direto para `adr-rc2-intro-fix02`. Não há build `intro-fix01`. **Confirmar com Enzo** se o 01 foi diagnóstico, se foi absorvido pelo 02 ou se ficou fora da branch. |
| INTRO-FIX-02 | `de74562` | `adr-rc2-intro-fix02` | Movimento reduzido deixa de pular direto para a revelação: preserva as etapas e só suprime feixe, faíscas e tremor. Cria `tests/intro-opening.test.cjs`. |
| INTRO-FIX-03 | `07fc416` | `adr-rc2-intro-fix03` | Restaura o relógio da abertura original: cartões RACHADURA STUDIOS / FORJA COLETIVA / RENEE41, clímax no tempo da música (`CLIMAX_AT`), PRESS START após 2,4 s. Pular leva ao clímax (`manual`) sem confirmar PRESS START. Volume da abertura volta ao controle único. |
| INTRO-FIX-04 | `473bc4d` | `adr-rc2-intro-fix04` | Restaura a identidade visual original (título, rachadura, brilho de fundo aos 0,7 s, tremor). Fissura violeta discreta em `#intro-violet-fissure` e subtítulo `além da rachadura` aos 1,3 s. Remove os elementos do RC0 (`intro-impact`, `intro-reveal`, cargas de corrupção). |

Abertura congelada. Qualquer alteração depende de pedido explícito de Enzo.

## 2. Regressão executada (checkpoint `473bc4d`)

| Suíte | Resultado | Observação |
| --- | --- | --- |
| `node --test tests/*.test.cjs` (9 arquivos) | **33/33** | Inclui abertura, migração, snapshots, placar somente leitura, Ruptura, corrupção 1x/2x. |
| `node --check js/*.js` | OK | 33 módulos. |
| `tests/arena-corrompida-browser.cjs` | **PASS** | 61 tiles, 198 draw calls. |
| `tests/arena-scene-browser.cjs` | **FALHA** | Fluxo 3D normal, corrompido e fallback 2D passam; falha nos erros de console: a CSP `connect-src 'self'` bloqueia os `blob:` que o GLTFLoader usa para as texturas embutidas. Ver §4, impedimento I-1. |
| `tests/package-smoke-browser.cjs` (novo) | **PASS** | Mesma origem: pacote oficial → migração de cópias → abertura → Pular → PRESS START → menu com “Continuar partida · Onda 7 · 164 moedas” → recarga → rollback seguro → retorno. Chaves legadas byte a byte iguais em todas as fases; chaves `_ADR` sobrevivem ao rollback; nenhuma escrita no Firestore. |

QA-01 a QA-17 não foram repetidos. Ambiente: Chrome for Testing 158 headless, Linux; Three 0.180.0 local para os testes 3D; hosts externos abortados.

## 3. RELEASE-GATE-01 · situação definitiva

| Requisito | Situação | Evidência / condição |
| --- | --- | --- |
| Histórico do placar na origem oficial | **Depende da publicação** | Ensaiado em origem isolada (24 registros, duas ordenações, curtidas desativadas). A origem `renee-41.github.io` não é acessível deste ambiente. Executar a verificação V-3 (§7) logo após o deploy. Interromper se a leitura falhar: o jogo continua jogável; decidir entre manter o aviso “indisponível” (adiável) ou rollback (só se houver erro além do placar). |
| Suspensão de publicações e curtidas | **Cliente: feito. Backend: pendente (Renee)** | O pacote oficial não contém `js/firebase.js`; o leitor faz só GET, limitado a 30 registros. Clientes V1.0 abertos ou em cache continuam com permissão de escrita enquanto as regras do Firestore permitirem. Ação obrigatória antes do deploy: regras do projeto `ferro-lanca` com `allow read` e `allow write: if false` nas coleções do placar, testadas no simulador. |
| Artefato anterior efetivamente distribuído | **Identificado** | Deployment `8369229994`, ref `main`, SHA `82ff0f5`, sucesso 2026-12-08T04:57:23Z. Pages publica a raiz da branch (sem workflow próprio, com Jekyll). Pacote reconstruído: `rollback-exact-82ff0f5` (125 arquivos, = árvore `34d8fe4`). Os bytes servidos não puderam ser baixados daqui; comparar com V-0 (§7). |
| Variante segura de rollback | **Pronta** | `rollback-safe-82ff0f5`: árvore de `82ff0f5` com `js/firebase.js` trocado por `window.__lb = { ready:false }`. `index.html` intacto; `game.js` já protege todas as chamadas do placar. Ensaiada no smoke: boot sem erros, zero requisições ao Firebase, chaves legadas e `_ADR` intactas. |
| Preservação dos saves legados e ADR | **Ensaiada** | Testes Node + smoke em navegador na mesma origem (§2). Sem downgrade: progresso feito na ADR não aparece na V1.0 durante um rollback e volta ao reaplicar a ADR. |
| Gatilhos de publicação | **Confirmados — atenção** | Todo push na `main` republica o site (Pages “deploy from branch”). Os 4 workflows do repositório só disparam em `ui/ux-teste-visual-mecanicas` e `refactor/split-files`. **Um merge simples publicaria o `index.html` bruto, que roda em modo experimental (namespace isolado, sem migração, sem placar).** O pacote oficial precisa ser o que o Pages serve. Ver §6. |
| Verificação após o deploy | **Procedimento pronto** | §7. |

## 4. Impedimentos reais × melhorias adiáveis

### Impedimentos reais

| ID | Descrição | Tratamento |
| --- | --- | --- |
| I-1 | **Texturas da arena 3D não carregam no pacote oficial.** A CSP `connect-src 'self'` (introduzida em `ae546f9`) bloqueia `blob:`. A arena aparece com hexágonos lisos, sem textura. A V1.0 publicada não tem CSP e mostra as texturas. Não afeta regras, combate ou saves. | RELEASE-FIX-01a na branch `release/adr-fix01`: `connect-src 'self' blob:`. Uma linha em `index.html`. Com ela, `arena-scene-browser` fica sem erros de CSP. Precisa de aprovação de Enzo e do reteste focal (§5, passo 10). Alternativa: publicar com o defeito registrado como conhecido. |
| I-2 | **Publicação por merge direto serve a build experimental.** | Procedimento de §6 (branch de publicação com o pacote oficial). Decisão operacional, sem mudança de código. |
| I-3 | **Escritas no Firestore ainda permitidas no backend.** | Regras `write: false` antes do deploy (Renee, console do Firebase). |
| I-4 | **Autorização de Enzo** para merge e publicação, e aprovação artística/auditiva da abertura (QA-18). | Pendente. |

### Melhorias adiáveis

| ID | Descrição | Proposta |
| --- | --- | --- |
| A-1 | Cabeçalho público mostra o build interno: “V1.0 · Além da Rachadura · adr-rc2-intro-fix04”. | RELEASE-FIX-01b na mesma branch corretiva: omitir o build na distribuição oficial (continua no manifesto e nos relatórios JSON). Se rejeitado, não bloqueia. |
| A-2 | `version.json` continua `1.0`: quem estiver com a V1.0 aberta não recebe o aviso de atualização. | Manter (decisão do RC2). Próximas atualizações incrementais podem usar `1.1`. |
| A-3 | `tests/arena-scene-browser.cjs` depende de `esm.sh`; `arena-corrompida-browser.cjs` tem caminho do Edge fixo (sobrescrevível por `FERRO_BROWSER`). | Harmonizar o roteamento local do Three nos dois testes. |
| A-4 | Arte final de Vulkan, Nymara e Kairo; decisão de prêmio da Ruptura; equivalência 1x/2x geral; teste físico mobile de áudio. | Ciclo incremental pós-lançamento. |
| A-5 | Placar competitivo com autenticação e regras versionadas. | Fora do V1.0 · ADR. |

## 5. Pacotes, manifesto e hashes

Gerados com `scripts/build-experimental-preview.py --official` e `scripts/build-rollback.py`; conferidos com `scripts/verify-manifest.py` (falha em arquivo ausente, divergente ou não listado). O digest é o SHA-256 do mapa `sha256` do manifesto ordenado.

| Pacote | Origem | Arquivos | Digest do manifesto |
| --- | --- | ---: | --- |
| `official-473bc4d` | `473bc4d`, árvore `96df718` | 79 | registrado no relatório de entrega |
| `rollback-exact-82ff0f5` | `82ff0f5`, árvore `34d8fe4` | 125 | `d683d7abf4ce087e49b859162a77b060c53116c5e78a534f580599a9cccc7783` |
| `rollback-safe-82ff0f5` | `82ff0f5` + stub do placar | 125 | `d2d415fe230cbc1b3e4a2ac7b548d52da38611f4a6fa5f83217eea8b5ac84f0c` |

Reprodução:

```sh
git checkout <checkpoint>
python3 scripts/build-experimental-preview.py out/official --official --source $(git rev-parse HEAD)
python3 scripts/build-rollback.py out/rollback-safe --source 82ff0f50b8bebe49e6ebe3490f7a57b1ca38ee07 --variant safe
python3 scripts/build-rollback.py out/rollback-exact --source 82ff0f50b8bebe49e6ebe3490f7a57b1ca38ee07 --variant exact
python3 scripts/verify-manifest.py out/official
```

O preview experimental continua separado: `preview-v1/` e os parâmetros de laboratório ficam fora do pacote oficial; o `index.html` bruto da branch segue como laboratório.

## 6. Procedimento de merge e publicação (somente após autorização de Enzo)

Modelo: o Pages passa a servir uma branch só de publicação, `pages/live`, que contém pacotes prontos. A `main` volta a ser apenas fonte. Rollback = novo commit em `pages/live`.

0. **Congelar.** Ninguém faz push na `main` até o passo 5.
1. **Arquivar o servido.** Baixar o site atual (V-0) e guardar com o deployment `8369229994`.
2. **Backend.** Publicar as regras `write: false` do placar (I-3). Confirmar no simulador: leitura permitida, criação/atualização negadas.
3. **Preparar `pages/live` sem mudança visível.** Branch órfã com o conteúdo de `rollback-exact-82ff0f5`, sem `.nojekyll` (mesmo processamento Jekyll do deploy atual). Push.
4. **Trocar a fonte do Pages** (Settings → Pages → Branch `pages/live`, `/`). O site republica com os mesmos bytes da V1.0. Rodar V-1. Se algo mudar, voltar a fonte para `main`.
5. **Publicar a ADR.** Commit em `pages/live` substituindo o conteúdo pelo pacote oficial do checkpoint aprovado (`official-473bc4d` ou o da `release/adr-fix01`), com `build-manifest.json`. Push. Rodar V-1 a V-5.
6. **Merge da fonte.** PR `feature/alem-da-rachadura` (ou `release/adr-fix01`) → `main`, merge commit. Com o Pages em `pages/live`, isso não republica.
7. **Tag.** `v1.0-alem-da-rachadura` no commit do merge; release do GitHub com as notas e os três pacotes zipados.

**Interromper** em qualquer verificação falha dos passos 4–5. **Reverter:** commit em `pages/live` com `rollback-safe-82ff0f5` (preferido enquanto o placar estiver suspenso) ou `rollback-exact-82ff0f5` (só com as regras do backend já bloqueando escrita). Rodar V-1 e V-4. Não restaurar backups sobre chaves ativas.

**Alternativa sem trocar a fonte:** commitar o pacote oficial na raiz da `main`. Mistura pacote gerado com fonte e dificulta as atualizações incrementais; não recomendado.

## 7. Verificação após o deploy

| ID | Verificação |
| --- | --- |
| V-0 | Antes de tudo: `wget -r -np` do site atual; `sha256sum` de `index.html`, `js/game.js`, `js/firebase.js` comparado com `rollback-exact-82ff0f5/rollback-manifest.json`. |
| V-1 | Após cada deploy: baixar `index.html`, `js/game.js`, `build-manifest.json` (ou `rollback-manifest.json`) do site e conferir os SHA-256 com o manifesto do pacote. Aba anônima, cache desativado. |
| V-2 | Cabeçalho e abertura: identificação, fissura violeta, PRESS START, menu (roteiro QA-18 resumido). |
| V-3 | Placar: abrir, alternar “recentes” e “maiores recordes”, conferir datas e equipes. DevTools → Rede: só GET em `firestore.googleapis.com`; nenhum `js/firebase.js`. Curtir e publicar indisponíveis com aviso. |
| V-4 | Perfil real de um jogador da V1.0 (Renee/Enzo): “Continuar partida” com a onda e moedas esperadas; `ferroLancaSave_v1` intacto no Application → Local Storage. |
| V-5 | Celular físico: abertura com toque para som, uma onda completa, retomada entre ondas. |

## 8. Checklist GO/NO-GO

| # | Critério | Estado |
| --- | --- | --- |
| 1 | Suíte Node 33/33 e smoke de pacote PASS no checkpoint escolhido | ✅ (`473bc4d`; repetir em `release/adr-fix01` — ver relatório) |
| 2 | Pacote oficial gerado do checkpoint e manifesto conferido | ✅ |
| 3 | Rollback exato e seguro gerados e ensaiados na mesma origem | ✅ |
| 4 | Decisão sobre I-1 (aplicar RELEASE-FIX-01 ou publicar com defeito conhecido) | ⏳ Enzo |
| 5 | QA-18 da abertura aprovado (artístico e auditivo) | ⏳ Enzo |
| 6 | Regras do Firestore com escrita negada | ⏳ Renee |
| 7 | V-0 executado e site atual arquivado | ⏳ Renee |
| 8 | Fonte do Pages em `pages/live` com V1.0 idêntica (passo 4) | ⏳ Renee |
| 9 | Autorização explícita de Enzo para merge e publicação | ⏳ Enzo |

**GO** somente com 1–9 verdes. Hoje: **NO-GO** (pendências 4–9, nenhuma técnica aberta além da decisão I-1).

## 9. Depois do lançamento

Ciclo de pequenas atualizações incrementais: uma correção por branch a partir da `main`, suíte + smoke, pacote oficial novo, commit em `pages/live`, `version.json` incrementado (1.1, 1.2…) para disparar o aviso de recarga. A versão oficial anterior continua disponível como último commit de `pages/live` até a nova passar em V-1 a V-4.
