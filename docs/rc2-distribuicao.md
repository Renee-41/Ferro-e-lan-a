# RC2 · Distribuição e homologação

Build `adr-rc2`. Referência da campanha homologada no QA-16: `fe5892b0c59d0d7eeae3794a5085ade4b8e3bdf4`. Referência da versão pública anterior: `82ff0f50b8bebe49e6ebe3490f7a57b1ca38ee07`, árvore `34d8fe49ed6dc6039ae9419a004b21798e5069b0`.

## Artefatos

- Execute `python3 scripts/build-experimental-preview.py CAMINHO --official --source SHA` a partir do checkout correspondente. O `index.html` resultante ativa automaticamente a expansão e ignora os parâmetros que expõem ferramentas ou vantagens de QA. O histórico usa um leitor GET limitado a 30 registros e aos campos exibidos. O conector antigo, que também escreve, fica fora do pacote.
- O build sem `--official` mantém o laboratório no índice e oferece `release.html` para validar a entrada oficial em outra origem. `candidate.html` mantém o namespace isolado usado durante os RCs anteriores.
- `build-manifest.json` identifica SHA, árvore, modo de entrada, cadeia de scripts e SHA-256 por arquivo. `release-notes.md` contém a proposta editorial. A nota de versão não muda `version.json`.

## Migração e rollback

1. Antes da publicação, arquive o pacote servido da versão anterior e confirme o SHA do deploy. A reprodução em checkout usa o conteúdo rastreado de `82ff0f5`. Guarde o manifesto do artefato exato servido, se houver transformações da hospedagem. Retenha o pacote e o manifesto do RC2 também.
2. Na mesma origem, preserve um backup local dos bytes de `ferroLancaSave_v1`, das chaves oficiais de perfil e das chaves `*_ADR` e recibos de migração, quando existirem. Evite copiar dados de jogadores para sistemas externos. Saves históricos de outra origem ficam fora do alcance normal do navegador.
3. O candidato lê apenas as chaves legadas canônicas. Converte a onda do save v1 para a próxima onda com `lastWonWave = wave - 1`, sem fabricar telemetria. O destino recebe sufixo `_ADR`. Os recibos ficam em `ferroLancaProfileMigration_ADR_v1` e `ferroLancaSnapshotMigration_ADR_v1`. Uma recarga reaproveita o destino já escrito se a gravação do recibo falhar, e o recibo impede reimportação depois que um combate válido consome o save convertido.
4. O ensaio automatizado usa cópias com elenco, equipamento, XP, moedas, áudio, recordes e conquistas. Simula falha do recibo, consumo do destino, mais progresso no RC2 e leitura das chaves legadas após o retorno. A origem permaneceu byte a byte igual nos testes. O Auto legado usava uma chave compartilhada com QA, então a preferência nova começa desligada e passa a persistir separadamente.
5. Se precisar voltar, sirva o artefato anterior pelo mesmo endereço e confirme seu SHA. A versão anterior lê suas chaves originais. Preserve as chaves e recibos ADR para retornar à expansão. Não restaure um backup sobre uma chave ativa sem comparar versões. O menu do artefato reconstruído de 82ff0f5 não mostrou opção de continuar a onda no ensaio. Os bytes legados permaneceram íntegros e o RC2 voltou a oferecer a onda 7 ao retornar. As duas linhas de progresso podem divergir e não há downgrade automático de personagens, estatísticas, saves ou conquistas novas. O retorno ao binário anterior também pode reexpor os controles de escrita legados. Se a suspensão do placar continuar obrigatória, ensaie um rollback com o conector legado desabilitado e registre essa variante separadamente.

## Checklist de liberação

> Encerrado. Situação definitiva, GO/NO-GO e procedimento de publicação em [release-final-v1.0.md](release-final-v1.0.md). Itens abaixo mantidos como histórico do RC2.

- [x] Suíte de regressão e testes focais de Auto, migração, snapshots, isenção de fixtures, histórico somente leitura e conquistas.
- [x] Reprodução das entradas e manifesto com hashes para checagem antes da publicação.
- [x] **Ensaio do histórico real.** No navegador isolado, a mesma entrada do pacote oficial carregou 24 registros em cada ordenação e deixou os 24 botões de curtida desativados. O cliente usa GET sem publicar nem curtir.
- [ ] **Bloqueador de verificação na origem final.** Confirmar as duas ordenações com o pacote servido na origem oficial autorizada. Se a leitura direta falhar nessa origem, decidir entre snapshot autorizado e datado do histórico ou intermediário com acesso estritamente de leitura.
- [ ] **Bloqueador.** Confirmar o artefato anterior exato no provedor e decidir como manter a suspensão das publicações durante um rollback. As proteções do navegador não revogam permissões do backend.
- [ ] **Bloqueador de homologação.** Rodar o roteiro focal QA-17. Obter autorização de merge e distribuição oficial.
- [ ] **Adiável.** Confirmar a identificação editorial definitiva da versão. Manter o esquema atual até decisão.

## QA-17 · Roteiro curto

1. **Desktop, abertura.** Ative Auto no intervalo. Recarregue. Verifique que a rachadura violeta completa, a música e PRESS START aguardam o jogador. Use Pular manualmente. Volte ao combate e confira avanço de intervalo e confirmação de posições. Desative o Auto, recarregue e repita. Benção e decisão da Ruptura devem aguardar escolha explícita.
2. **Perfil oficial.** Abra `release.html` direto e depois com parâmetros de laboratório. Compare catálogo, moedas e ausência de fixture. Em origem isolada e usando cópias, ensaie importação do v1, prepare uma onda, recarregue e confira equipamentos, moedas, níveis e estatísticas. Repita com um campo de estatística não numérico e confirme que os bytes de origem ficam íntegros. Use o checkpoint da preparação para distinguir um save rejeitado de uma recarga durante combate.
3. **Placar.** Na origem autorizada, compare partidas recentes e maiores recordes. Confira datas, equipes, curtidas históricas e aviso de suspensão. Verifique na rede que apenas leituras ocorreram. Nenhuma nova publicação ou curtida deve aparecer.
4. **Aparelho móvel físico.** Teste abertura, redução de movimento e acionamento da música por toque. Equipe um item e altere postura. Jogue uma onda, confira mini-player e relatório, alterne app e retome entre ondas. Verifique a conquista após recarga em perfil isolado.
5. **Rollback.** Na mesma origem de homologação, restaure o pacote anterior usando dados de cópia. Compare os bytes legados com o backup e confirme o menu da versão anterior. Retorne ao pacote RC2 e confira que a preparação e as conquistas novas continuam no namespace próprio.
