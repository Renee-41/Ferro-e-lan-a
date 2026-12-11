# Firestore · suspensão competitiva do placar

Projeto `ferro-lanca`, banco `(default)`. Proposta preparada; **não aplicada**. Aplicação depende de autorização separada de Enzo e é feita pelo proprietário do projeto Firebase.

## Regras atuais

**Não acessíveis deste ambiente** (sem credenciais nem rede para o Firebase). O repositório nunca versionou regras. Antes de aplicar, o proprietário copia as regras publicadas (Console → Firestore Database → Regras) para `firebase/firestore.rules.atual` e gera o diff (abaixo).

## Escopo: o que escreve no placar

| Cliente | Operação | Caminho |
| --- | --- | --- |
| V1.0 publicada (`82ff0f5`) | `runTransaction` com `tx.set` (criar recorde com ID estável) | `leaderboard/{id}` |
| V1.0 publicada | `updateDoc(…, {likes: increment(1)})` | `leaderboard/{id}` |
| Versões anteriores (antes de `1f688e5`, 2026-12-08) | `addDoc(collection(db,'leaderboard'), …)` | `leaderboard/{auto}` |
| ADR oficial e preview | só GET REST `documents/leaderboard?pageSize=30&orderBy=…&mask.fieldPaths=…` | `leaderboard` (list) |

Coleção afetada: **somente `leaderboard`**. Nenhuma outra coleção é usada pelo jogo.

## Regras propostas

Arquivo: [`firebase/firestore.rules`](../firebase/firestore.rules).

```
match /leaderboard/{entryId} {
  allow get, list: if true;
  allow create, update, delete: if false;
}
```

`if false` vale para qualquer cliente, autenticado ou não, inclusive abas antigas e versões em cache. Regras não apagam dados: registros e curtidas históricos ficam intactos e continuam legíveis.

## Diff e regras sobrepostas

No Firestore, permissões se somam: se **qualquer** `allow` que casar com o caminho for verdadeiro, a operação passa. Então a mudança só funciona se nenhuma outra regra ainda conceder escrita em `leaderboard`.

```sh
cd firebase
diff -u firestore.rules.atual firestore.rules
grep -nE "match +/\{[a-zA-Z_]+=\*\*\}|match +/leaderboard|allow .*(write|create|update|delete)" firestore.rules.atual
```

Ao mesclar:

1. Remover ou trocar por `if false` todo `allow write|create|update|delete` dentro de `match /leaderboard/...`.
2. Se existir `match /{document=**}` (ou `/{path=**}`) com escrita permitida, restringir ou excluir o `leaderboard` dele; senão continua liberando gravações.
3. Manter como estão os `match` de outras coleções, se existirem.
4. Leitura: manter `get` e `list` (o leitor usa list com `orderBy`).

## Testes no emulador (isolado, projeto `demo-ferro-lanca`)

[`firebase/rules.test.mjs`](../firebase/rules.test.mjs), executados pelo proprietário (Node 20+ e Java 11+):

```sh
cd firebase
npm install
npm run test:rules
```

Cobertura: leitura `get`, list nas duas ordenações com limite 30 e GET REST igual ao `leaderboard-read.js` permitidos; transação da V1.0, `setDoc`, `addDoc`, curtida com `increment`, edição, sobrescrita e exclusão recusadas, anônimo e autenticado; histórico intacto depois das tentativas.

**Neste ambiente os testes não rodaram:** o download do emulador (`storage.googleapis.com`) é bloqueado pela rede da sessão. O arquivo passou só na checagem de sintaxe. Rodar antes de aplicar e anexar a saída ao registro.

Se as regras reais tiverem outros `match`, copiar o resultado da mesclagem para `firestore.rules` antes de rodar os testes; eles validam o arquivo que vai para produção.

## Aplicação (após autorização de Enzo)

1. Copiar as regras atuais para `firestore.rules.atual` e guardar com data (é o backup de reversão).
2. Mesclar, rodar os testes, revisar o diff.
3. Console → Firestore Database → Regras → colar → **Publicar** (ou `npx firebase deploy --only firestore:rules --project ferro-lanca`).
4. Simulador de regras do console: `get` e `list` em `/leaderboard` permitidos; `create` e `update` negados.
5. Abrir a V1.0 publicada em aba anônima: placar carrega; publicar mostra “O Firebase recusou a publicação (permissão negada).”; curtir não incrementa (o botão volta a ficar ativo e o console registra `permission-denied`). Nada novo aparece no histórico.

## Reversão

Colar `firestore.rules.atual` (o backup do passo 1) e publicar. Volta exatamente ao estado anterior. Reverter só se a suspensão precisar ser encerrada; um rollback do jogo **não** exige reverter as regras (a variante segura nem carrega o Firebase).
