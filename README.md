# Ferro & Lança

**Ferro & Lança** é um auto-battler tático em arena hexagonal, desenvolvido para navegador.

Monte sua equipe, posicione suas unidades, combine itens e sobreviva a ondas cada vez mais perigosas enquanto o campo de batalha muda com biomas, clima, chefes e modificadores de endgame.

## Jogar

**Versão atual:**  
https://renee-41.github.io/Ferro-e-lan-a/

---

## Sobre o jogo

O combate acontece automaticamente, mas as decisões acontecem antes e durante cada batalha.

O jogador precisa trabalhar com posicionamento, composição da equipe, alcance, equipamentos, economia e leitura do campo para sobreviver.

Entre os principais sistemas estão:

- arena tática hexagonal;
- posicionamento de unidades antes do combate;
- personagens com funções, alcance e passivas próprias;
- itens básicos e itens combinados;
- equipamentos especializados para personagens de longa distância;
- ondas progressivamente mais difíceis;
- chefes e recompensas especiais;
- biomas com efeitos próprios;
- clima dinâmico;
- câmera livre com zoom;
- controle de velocidade da batalha (`0x`, `0.5x`, `1x`, `2x`);
- feedback visual de dano, cura, alcance e alvos;
- cinematográficas para momentos importantes e ativações de passivas;
- sistema de Rupturas e modificadores de endgame;
- Forja da Ruptura como sistema de progressão e gasto de ouro em partidas avançadas;
- interface adaptada para desktop e dispositivos móveis.

## Endgame

Depois das fases mais avançadas, a partida começa a sofrer **Rupturas**.

Essas modificações alteram as regras da run e podem afetar personagens, inimigos, velocidade, dano, economia e outros aspectos do combate.

As Rupturas se acumulam, fazendo com que partidas longas se tornem progressivamente mais caóticas.

## Personagens

Cada personagem possui identidade própria, incluindo atributos, alcance, função em combate e habilidades/passivas específicas.

O objetivo não é apenas encontrar personagens mais fortes, mas criar uma composição que funcione bem em conjunto e se adapte às condições da partida.

## Itens

Os equipamentos podem alterar significativamente o comportamento de uma unidade.

Além de atributos básicos, alguns itens possuem mecânicas próprias, como:

- aumento de cadência;
- perfuração de defesa;
- dano crescente contra o mesmo alvo;
- dano em área;
- sobrevivência contra unidades corpo a corpo;
- efeitos ofensivos e defensivos especiais.

O jogo possui uma interface de inspeção que explica o efeito de cada item e indica personagens que podem aproveitar melhor seus atributos.

## Campo de batalha

O ambiente também faz parte do combate.

Biomas e condições climáticas podem modificar a batalha com efeitos como regeneração, terrenos instáveis, chuva, neve, tempestades de areia e vento.

A intenção é fazer com que o jogador precise adaptar sua estratégia ao campo, em vez de repetir sempre a mesma formação.

## Tecnologia

O projeto roda diretamente no navegador e utiliza principalmente:

`HTML` · `CSS` · `JavaScript` · `SVG`

O jogo foi estruturado em módulos independentes para sistemas como combate, câmera, itens, efeitos visuais, endgame, cinematográficas e interface mobile.

## Experimentos 3D

Também existem protótipos experimentais separados da versão principal.

Entre eles estão estudos de:

- arena tática 3D modular;
- personagens em GLB/Blender;
- animação esquelética;
- movimentação direcional;
- integração entre personagens 3D e o tabuleiro.

Esses experimentos não fazem parte da versão estável atual e são mantidos separadamente enquanto continuam sendo pesquisados e refinados.

## Estado do projeto

Ferro & Lança está em desenvolvimento.

Novos sistemas, personagens, itens, efeitos visuais, melhorias de interface e experimentos gráficos continuam sendo desenvolvidos e testados.

A branch `main` representa a versão pública estável do jogo.

### Versão pública

Ao preparar uma publicação, atualize a etiqueta `#game-version` nos dois arquivos `index.html` e o valor em `version.json`. A etiqueta identifica a versão carregada e o JSON informa a versão publicada. Atualize também os parâmetros de versão dos arquivos JavaScript e CSS que mudarem para que o navegador carregue a revisão nova.


## Desenvolvimento

Projeto criado e desenvolvido por **Renee-41**.

Ferro & Lança é um projeto independente criado como laboratório de game design, programação, sistemas de combate e experimentação visual.
