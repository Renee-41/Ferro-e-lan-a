# FERRO & LANÇA — V1.0 · ALÉM DA RACHADURA · RELEASE-FINAL

Gameplay congelado no estado homologado no QA-17. Abertura congelada no INTRO-FIX-04. RELEASE-FIX-01 adotado. ARENA-FIX-01 cancelado: a arena normal e a corrompida já existiam; o defeito era só a CSP bloqueando as texturas. Aprovação artística e auditiva: Enzo.

| Item | Valor |
| --- | --- |
| Candidato | branch `release/adr-fix01` |
| Código do candidato | `0a7f575605414755d52148c1b827860f62a3aa82` (RELEASE-FIX-01) |
| Checkpoint final | `HEAD` de `release/adr-fix01`: commit só de docs, scripts, testes e `firebase/` sobre `0a7f575`; SHA completo no relatório de entrega. Os bytes do jogo empacotado são idênticos aos de `0a7f575`. |
| Build | `adr-rc2-release-fix01` |
| Identificação pública | Ferro & Lança V1.0 · Além da Rachadura |
| Abertura | INTRO-FIX-04 (`473bc4d`), sem alterações posteriores |
| Linha anterior | `feature/alem-da-rachadura` em `0845498` (sem RELEASE-FIX-01), mantida para referência |
| Main preservada | `82ff0f50b8bebe49e6ebe3490f7a57b1ca38ee07` (árvore `34d8fe49ed6dc6039ae9419a004b21798e5069b0`) |
| Último deploy do Pages | deployment `8369229994`, ref `main`, SHA `82ff0f5`, sucesso 2026-12-08T04:57:23Z |

Documentos: [QA-18](qa-18-abertura.md) · [preview](preview-homologacao.md) · [Firestore](firestore-suspensao.md) · [notas](notas-alem-da-rachadura.md) · histórico do RC2 em [rc2-distribuicao.md](rc2-distribuicao.md).

## 1. Registro de correções

| Correção | Commit | Build | Conteúdo |
| --- | --- | --- | --- |
| INTRO-FIX-01 | sem commit próprio | — | O histórico passa de `adr-rc2` direto a `adr-rc2-intro-fix02`. Confirmar com Enzo se foi diagnóstico ou se foi absorvido pelo 02. |
| INTRO-FIX-02 | `de74562` | `adr-rc2-intro-fix02` | Movimento reduzido preserva as etapas; suprime só feixe, faíscas e tremor. Cria `tests/intro-opening.test.cjs`. |
| INTRO-FIX-03 | `07fc416` | `adr-rc2-intro-fix03` | Relógio da abertura original: cartões, clímax aos 24 s, PRESS START 2,4 s depois. Pular leva ao clímax sem confirmar. |
| INTRO-FIX-04 | `473bc4d` | `adr-rc2-intro-fix04` | Identidade visual original restaurada; fissura violeta discreta; subtítulo aos 1,3 s. |
| RELEASE-FIX-01a | `0a7f575` | `adr-rc2-release-fix01` | CSP `connect-src 'self' blob:` (entrada oficial: `'self' https://firestore.googleapis.com blob:`). Libera só os `blob:` que o GLTFLoader cria para as texturas embutidas nos GLB. `script-src`, `img-src` e demais diretivas inalteradas (o documento só define `connect-src`). |
| RELEASE-FIX-01b | `0a7f575` | idem | Distribuição oficial exibe “V1.0 · Além da Rachadura” sem o build interno. Laboratório mantém o build. |

## 2. Testes automatizados

| Suíte | `0845498` | `0a7f575` / checkpoint final |
| --- | --- | --- |
| `node --test tests/*.test.cjs` | 33/33 | **33/33** |
| `node --check js/*.js` | OK | **OK** |
| `tests/arena-corrompida-browser.cjs` | PASS | **PASS** (61 tiles, 198 calls, 9070 triângulos) |
| `tests/arena-scene-browser.cjs`, entrada `/` | FALHA: 14 erros de CSP, texturas não carregam | **sem erros de CSP**; 3D normal, corrompido e fallback 2D OK. A rota `/preview-v1/` do mesmo teste falha por 404 do servidor de teste (A-3), fora do pacote |
| `tests/package-arena-browser.cjs` (novo; pacote servido em `/ferro-lanca-preview/`) | FALHA (CSP) | **PASS**: normal 191 calls/8734 tri; corrompida 193/8878; fallback `radius-8-svg-fallback`; zero 404 no subcaminho; zero erros de CSP |
| `tests/package-smoke-browser.cjs` | PASS | **PASS**: migração de cópias, abertura → Pular → PRESS START → menu, recarga, rollback seguro, retorno |
| `firebase/rules.test.mjs` | — | **não executado aqui** (download do emulador bloqueado pela rede da sessão); só sintaxe. Rodar conforme [Firestore](firestore-suspensao.md) |

Ambiente: Chrome for Testing 158 headless/Linux, Three 0.180.0 local, hosts externos abortados ou respondidos vazios. Áudio, toque, celular físico e Firestore real não são cobertos por automação: ficam no QA-18.

## 3. Arenas

Nenhum asset criado ou alterado. Mapeamento real (`setupArenaForRound` e `arena-scene.js`):

| Ondas | Bioma | Arena |
| --- | --- | --- |
| 1–9 | Campo Verde | 3D `assets/arenas/hexagonal/Arena_Hexagonal.glb` |
| 10–15 | Terreno Corrompido | 3D `assets/arenas/corrupted/Arena_Hexagonal.glb` (mesma geometria, texturas corrompidas) |
| 16+ | Terreno Corrompido, raio 8 | 2D SVG (fallback automático) |
| sem WebGL | ambos | 2D SVG: Campo Verde com árvores (“floresta”) e Corrompido |

Capturas: `qa18-arenas-pacote.png` (4 estados × antes/depois, pacote oficial servido em subcaminho).

## 4. RELEASE-GATE-01 · situação

| Requisito | Situação |
| --- | --- |
| Histórico do placar na origem oficial | Depende da publicação (V-3). Primeira leitura real possível no preview (QA-18 C6), em outra origem. |
| Suspensão de publicações e curtidas | Cliente ADR: sem conector de escrita. Backend: regras prontas em `firebase/firestore.rules`, **não aplicadas**; aguardam autorização de Enzo. |
| Artefato anterior | Deployment `8369229994` (`82ff0f5`). Reconstruído em `rollback-exact-82ff0f5`; comparar com o servido no V-0. |
| Rollback seguro | `rollback-safe-82ff0f5` ensaiado (zero requisições ao Firebase). Não reabre publicações nem curtidas mesmo antes das regras. |
| Saves legados, ADR e recibos | Ensaiados em navegador, mesma origem: chaves legadas byte a byte iguais; `_ADR` e recibos sobrevivem a rollback e retorno; sem reimportação. |
| Gatilhos de publicação | Push na `main` republica o site oficial. Workflows do repo não tocam a `main`. Merge direto publicaria o laboratório: proibido. |
| Verificação pós-deploy | §7, com `scripts/verify-served.py`. |
| **Ensaio isolado × execução real** | Tudo acima foi ensaiado localmente. Nada foi executado no GitHub Pages oficial, no preview ou no Firebase. |

## 5. Impedimentos e adiáveis

| ID | Tipo | Situação |
| --- | --- | --- |
| I-1 | Impedimento | Texturas bloqueadas pela CSP: **resolvido** no RELEASE-FIX-01 (adotado). Falta o visto visual do Enzo (QA-18 B). |
| I-2 | Impedimento | Publicar só o pacote oficial: estratégia `pages/live` (§6). |
| I-3 | Impedimento | Regras do Firestore: prontas, aguardam autorização e aplicação. |
| I-4 | Impedimento | QA-18 aprovado e autorização final de Enzo. |
| I-5 | Condição do preview | Preview gratuito é público e **não pode** ficar em `renee-41.github.io` (mesma origem do site oficial; ver [preview](preview-homologacao.md)). |
| A-2 | Adiável | `version.json` continua 1.0: abas abertas da V1.0 não recebem aviso de atualização. |
| A-3 | Adiável | `arena-scene-browser.cjs` depende de `esm.sh` e falha em `/preview-v1/` (404 do servidor de teste). |
| A-4 | Adiável | Arte final de Vulkan, Nymara e Kairo; prêmio da Ruptura; equivalência 1x/2x; mobile físico do áudio. |
| A-5 | Adiável | Placar competitivo autenticado. |
| A-6 | Adiável | Chave da API do Firebase pode ter restrição de referenciador: conferir se o histórico carrega no preview e, no lançamento, na origem oficial. |

## 6. Publicação: separação fonte × pacote

A `main` passa a ser só fonte. O Pages oficial passa a servir `pages/live`, uma branch órfã que contém apenas pacotes prontos, um commit por publicação. Rollback é um novo commit nessa branch. O preview usa o mesmo pacote, em outro repositório e outra origem.

**Preparar `pages/live` agora (não muda nada no site oficial; o Pages continua apontando para `main`):**

```sh
cd Ferro-e-lan-a
git fetch origin
python3 scripts/build-rollback.py ../live-v10 --source 82ff0f50b8bebe49e6ebe3490f7a57b1ca38ee07 --variant exact
python3 scripts/verify-manifest.py ../live-v10
git worktree add --detach ../pages-live
cd ../pages-live
git checkout --orphan pages/live
git rm -rq --cached . && git clean -fdxq
cp -a ../live-v10/. .
git add -A
git commit -m "pages/live: V1.0 exata (82ff0f5), sem mudança visível"
git push -u origin pages/live          # cria a branch; não há force push
cd ../Ferro-e-lan-a
```

O conteúdo de V1.0 vai **sem** `.nojekyll`, como no deploy atual. A partir da ADR, cada pacote vai **com** `.nojekyll`, para o site servir exatamente os bytes do manifesto (inclusive `release-notes.md`).

**Publicar (somente após GO, §8):**

1. V-0: arquivar o site atual e comparar com `rollback-exact-82ff0f5`.
2. Regras do Firestore aplicadas e testadas ([Firestore](firestore-suspensao.md)).
3. Settings → Pages → Branch `pages/live` `/ (root)`. O site republica com os bytes da V1.0. V-1 com `rollback-manifest.json`. Divergência: voltar a fonte para `main`.
4. Pacote ADR em `pages/live`:

```sh
cd Ferro-e-lan-a && git checkout release/adr-fix01
python3 scripts/build-experimental-preview.py ../live-adr --official --source $(git rev-parse HEAD)
python3 scripts/verify-manifest.py ../live-adr
cd ../pages-live && git checkout pages/live && git pull --ff-only
git rm -rq . && git clean -fdxq
cp -a ../live-adr/. . && touch .nojekyll
git add -A && git commit -m "pages/live: V1.0 · Além da Rachadura ($(cd ../Ferro-e-lan-a && git rev-parse --short HEAD))"
git push
```

5. V-1 a V-5 (§7).
6. PR `release/adr-fix01` → `main`, merge commit (com o Pages em `pages/live`, não republica). Tag `v1.0-alem-da-rachadura`.

**Interromper** em qualquer falha de 3–5.

**Rollback real no provedor:**

```sh
cd pages-live && git checkout pages/live && git pull --ff-only
git rm -rq . && git clean -fdxq
cp -a ../rollback-safe/. .               # gerado antes: (cd ../Ferro-e-lan-a && python3 scripts/build-rollback.py ../rollback-safe --source 82ff0f50b8bebe49e6ebe3490f7a57b1ca38ee07 --variant safe)
git add -A && git commit -m "pages/live: rollback seguro para V1.0 (82ff0f5, placar desligado)"
git push
python3 ../Ferro-e-lan-a/scripts/verify-served.py https://renee-41.github.io/Ferro-e-lan-a/ rollback-manifest.json
```

Variante segura por padrão: não carrega o Firebase, então não reabre escrita nem se as regras forem revertidas. A variante exata só com as regras bloqueando escrita. Saves: nenhuma ação; a V1.0 lê suas chaves originais e as `_ADR` ficam guardadas para o retorno. Não restaurar backups sobre chaves ativas. Para voltar à ADR: `git revert` do commit de rollback e push.

## 7. Verificação após cada deploy

| ID | Verificação |
| --- | --- |
| V-0 | Antes de tudo: `python3 scripts/verify-served.py https://renee-41.github.io/Ferro-e-lan-a/ ../live-v10/rollback-manifest.json` (manifesto local da V1.0 exata). Esperado: tudo OK menos os `.md`, que o Jekyll do deploy atual converte em HTML. Qualquer outra divergência: parar e investigar antes de publicar. Arquivar a saída. |
| V-1 | `verify-served.py` no endereço publicado: `OK`, digest igual ao do pacote. |
| V-2 | Cabeçalho, abertura e menu (QA-18 A1, A5, A9, C1). |
| V-3 | Placar: duas ordenações, só GET, sem `js/firebase.js` (QA-18 C6). |
| V-4 | Perfil real de um jogador V1.0: “Continuar partida” correta; `ferroLancaSave_v1` intacto. |
| V-5 | Celular físico: abertura com som, uma onda, retomada entre ondas. |

## 8. GO/NO-GO

| # | Critério | Estado |
| --- | --- | --- |
| 1 | Suítes automatizadas do checkpoint final (§2) | ✅ |
| 2 | Pacote oficial gerado do checkpoint final, manifesto conferido | ✅ |
| 3 | Rollback exato e seguro gerados e ensaiados | ✅ (ensaio isolado) |
| 4 | RELEASE-FIX-01 adotado | ✅ |
| 5 | Preview publicado em origem separada e `verify-served.py` OK | ⏳ Enzo/Renee |
| 6 | QA-18 aprovado: A e B (Enzo), B5 e C (DOT) | ⏳ |
| 7 | Testes das regras no emulador executados e regras aplicadas | ⏳ autorização de Enzo |
| 8 | `pages/live` criada com V1.0 exata; V-0 arquivado | ⏳ Renee |
| 9 | Autorização explícita de Enzo para publicar | ⏳ |

Hoje: **NO-GO**, sem impedimento técnico aberto no código. Pendências 5–9 são operacionais ou de aprovação.

## 9. Depois do lançamento

Uma correção por branch a partir da `main`, suítes, pacote oficial, preview, commit em `pages/live`, `version.json` incrementado (1.1, 1.2…). A versão anterior continua servida até a nova passar em V-1 a V-4.

## 10. Importar os commits (GitHub App sem escrita)

O bundle contém `feature/alem-da-rachadura` (`0845498`) e `release/adr-fix01` (checkpoint final), ambos descendentes de `473bc4d` (o `HEAD` remoto atual de `feature/alem-da-rachadura`). No clone autenticado:

```sh
cd Ferro-e-lan-a
git fetch origin
git bundle verify ~/Downloads/ferro-lanca-release-final.bundle
git fetch ~/Downloads/ferro-lanca-release-final.bundle \
  'refs/heads/*:refs/remotes/bundle/*'          # não toca branches locais
git rev-parse bundle/feature/alem-da-rachadura bundle/release/adr-fix01
git merge-base --is-ancestor origin/feature/alem-da-rachadura bundle/feature/alem-da-rachadura && echo ff-ok
git merge-base --is-ancestor bundle/feature/alem-da-rachadura bundle/release/adr-fix01 && echo cadeia-ok
git push origin bundle/feature/alem-da-rachadura:refs/heads/feature/alem-da-rachadura
git push origin bundle/release/adr-fix01:refs/heads/release/adr-fix01
```

Os SHAs impressos devem ser os do relatório. Sem `--force`: se o remoto tiver mudado, o push é recusado e nada é sobrescrito; parar e avisar. `release/adr-fix01` é branch nova no remoto.
