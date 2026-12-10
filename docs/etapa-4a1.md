# Etapa 4A.1 · QA-14

Build adr-etapa4a1-qa14. Os aceites focais do QA-13 continuam válidos. A aceitação da campanha inteira depende de um novo percurso sem fixture.

## Correções

- Impacto & Surpresa e Ruptura encaminham todos os argumentos do gerador. A montagem de equipes também encaminha a lista completa. Os wrappers de posicionamento e aplicação de atributos encaminhavam os parâmetros usados pelos contratos atuais. O Colosso mantém a rota especial da onda 15.
- O início valida tamanho e conteúdo do plano, inclusive posições vazias, e verifica o lote inicial antes de consumir o snapshot. Uma falha volta ao menu com a preparação disponível. O snapshot do perfil ativo é consumido antes do primeiro ciclo de um combate válido.
- As URLs dos módulos corrigidos receberam revisão de cache. O manifesto mantém SHA, ordem e hashes verificáveis.

## Evidência local

No Chrome, com a fixture e os carregadores reais, a onda 5 avançou com saldo 74 → 126. A falha artificial durante a montagem da onda 6 devolveu o menu com a preparação da onda 6, três integrantes e saldo 126. Continuar avançou para o combate e chegou à onda 7 regular. Recarregar durante a onda 7 encerrou a tentativa.

Em uma segunda execução da fixture, o Registro exibiu seis inimigos previstos, teto de três e vitória na onda 6 com um crédito de 80 moedas. Recarregar durante a preparação mostrou **onda 7, três integrantes, 206 moedas** (74 + 52 + 80). A fixture usa Frosk, Ferrha e Voss no nível 5 e duas estrelas. Ainda falta confirmar vitória na campanha sem fixture e medir continuamente o teto de inimigos.

A suíte Node cobre a cadeia dos dois wrappers reais, plano curto ou esparso, isolamento e consumo de checkpoint. A regra do Colosso foi verificada pelo teste do gerador.

## Roteiro para o DOT

1. Abra ?campaign=unified&transitionQA=1&failAssembly=1 e selecione **QA · Testar ondas 5 → 6 → 7**. Após a falha, confira o cartão da onda 6 com 126 moedas e use **Continuar partida** na mesma página. Para retomar após recarregar sem injetar de novo, retire failAssembly=1.
2. Em ?campaign=unified&transitionQA=1, desligue Auto. Vença o chefe 5 e a invasão 6. Compare seis entradas, teto de três, prêmio único e preparação da onda 7. Recarregue e confira o saldo. Avance para a onda regular 7 e verifique que recarregar durante o combate encerra a tentativa.
3. Em ?campaign=unified, confirme vitória na invasão com compras e progressão regulares. Verifique o Colosso na 15, o laboratório ?invasion=1&cap=6 e o isolamento dos saves.
4. Compare /build-manifest.json com este checkpoint. A fixture usa armazenamento separado e só inicia quando solicitada.

## Pendências para lançamento

| Classe | Pendências |
| --- | --- |
| **A · Bloqueadores** | Aceite da campanha sem fixture na 6, recompensa única e retomada até a 7. Balanceamento das invasões e decisão sobre regras e recompensa da Ruptura. Decidir variante padrão de Pyra. Definir ativação no perfil oficial e validar compatibilidade e migração de saves, rollback, áudio e mobile físico. Decidir se o placar integra o lançamento. Se integrar, verificar Firebase e isolamento em ambiente autorizado. Fazer auditoria completa dos caminhos alterados antes da decisão de liberar. |
| **B · Prometidas, ainda incompletas** | Artes definitivas de Vulkan, Nymara e Kairo, acabamento visual do Domínio, sinergias restantes e métricas prometidas sem evidência. Confirmar quais precisam estar no primeiro lançamento. |
| **C · Candidatas a atualização posterior** | Otimizações de desempenho além dos requisitos mínimos, refinamento adicional de telemetria e ajustes visuais adicionais. Regressões que impeçam jogar em mobile ou desktop entram em A. |

Rollback proposto: conservar SHA e pacote pré-lançamento, copiar os saves antes de migrar e ensaiar a restauração em ambiente separado. Em caso de regressão após autorização futura, reapontar para o artefato anterior e verificar um save anterior e um pós-migração antes de reabrir a distribuição. No preview, o controle anterior é adr-etapa4a-qa13, SHA 8b407b8e11e195d022b784a82ae3551b51b115d2. O procedimento não foi executado.
