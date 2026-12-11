# Preview de homologação · GitHub Pages separado

Objetivo: Enzo (desktop e celular) e DOT (navegador na nuvem) jogarem o **pacote oficial** do candidato por HTTPS, sem tocar a `main`, o site oficial ou o Firestore.

## Antes de criar: duas condições

1. **O preview será público.** No plano gratuito, o GitHub Pages só publica a partir de repositório público, e o site gerado é sempre público (controle de acesso ao site só existe no Enterprise Cloud). Proteção possível: endereço não divulgado. Quem tiver o link joga, lê o histórico do placar e baixa os arquivos.
2. **Não usar a conta `Renee-41`.** `https://renee-41.github.io/ferro-lanca-preview/` teria a **mesma origem** do site oficial (`https://renee-41.github.io/Ferro-e-lan-a/`). O `localStorage` é por origem: abrir o preview migraria o save real da V1.0 desse navegador para as chaves `_ADR` e gravaria os recibos `ferroLanca*Migration_ADR_v1` na origem de produção. No lançamento, esse navegador não reimportaria o progresso feito na V1.0 depois do teste. Recomendado: **uma organização gratuita do GitHub** criada por Renee (ex.: `ferro-lanca-qa`), ou a conta pessoal do Enzo. Origem resultante: `https://<OWNER>.github.io`, isolada.

O placar do preview lê o Firestore real (somente GET, até 30 registros). Se a chave da API tiver restrição por referenciador HTTP, o histórico só funciona após incluir `https://<OWNER>.github.io/*` nas restrições, ou fica indisponível no preview (jogo continua). Nada é publicado: o pacote oficial não contém o conector de escrita.

## Passo a passo (Enzo ou Renee, no computador com git autenticado)

0. Importar os commits (ver [release-final-v1.0.md §10](release-final-v1.0.md)) e fazer checkout do checkpoint:

```sh
cd Ferro-e-lan-a
git checkout release/adr-fix01
CHECKPOINT=$(git rev-parse HEAD)          # deve ser o SHA do relatório de entrega
```

1. Gerar e conferir o pacote oficial (Python 3, sem dependências):

```sh
rm -rf ../preview-pkg
python3 scripts/build-experimental-preview.py ../preview-pkg --official --source "$CHECKPOINT"
python3 scripts/verify-manifest.py ../preview-pkg     # deve terminar sem FALHA e com o digest do relatório
```

2. Criar a organização (github.com → Your organizations → New organization → plano Free) e o repositório **público** vazio `ferro-lanca-preview` dentro dela, sem README.

3. Publicar o pacote no repositório de preview (troque `OWNER`):

```sh
OWNER=ferro-lanca-qa
cd ../preview-pkg
touch .nojekyll                        # serve os bytes exatos, inclusive release-notes.md
git init -b main
git add -A
git commit -m "Preview $(python3 -c "import json;m=json.load(open('build-manifest.json'));print(m['build'],m['source'])")"
git remote add origin "https://github.com/$OWNER/ferro-lanca-preview.git"
git push -u origin main
```

4. Ativar o Pages: repositório → Settings → Pages → Build and deployment → Source **Deploy from a branch** → Branch `main`, pasta `/ (root)` → Save. Aguardar o deploy (aba Actions, “pages build and deployment”, verde). O endereço aparece no topo da página Settings → Pages; para esse nome de repositório ele segue o padrão `https://OWNER.github.io/ferro-lanca-preview/`.

5. Verificar o que está sendo servido, antes de passar o link (lê o manifesto do site e baixa cada um dos 79 arquivos):

```sh
python3 scripts/verify-served.py "https://$OWNER.github.io/ferro-lanca-preview/"
```

Só divulgar o link com resultado `OK` e o mesmo `source` e digest do relatório.

## Links para o QA-18 (válidos depois do passo 5)

| Uso | Endereço |
| --- | --- |
| Jogo (entrada oficial) | `https://OWNER.github.io/ferro-lanca-preview/` |
| Manifesto da build | `https://OWNER.github.io/ferro-lanca-preview/build-manifest.json` |
| Notas de lançamento | `https://OWNER.github.io/ferro-lanca-preview/release-notes.md` |
| Versão | `https://OWNER.github.io/ferro-lanca-preview/version.json` |

Não existe `release.html` nem `candidate.html` no pacote oficial: a raiz já é a entrada oficial.

## Atualizar ou retirar

- Novo candidato: repetir 1, apagar o conteúdo do clone de preview (menos `.git`), copiar o pacote novo, `touch .nojekyll`, commit, push, passo 5.
- Retirar: Settings → Pages → Unpublish site, ou apagar o repositório. Não afeta nada do repositório oficial.
