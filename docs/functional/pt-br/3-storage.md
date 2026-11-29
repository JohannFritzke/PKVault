# Armazenamento

O **Armazenamento** tem dois painéis lado a lado. Cada um mostra o armazenamento do PKVault ou um dos seus saves. Use a lista no topo de cada painel para escolher o que aparece. Clique num pokémon para abrir os detalhes dele numa janela.

<img src="../img/storage.png" alt="Armazenamento com dois painéis" />

## Bancos e caixas

- **Bancos** ficam no topo da tela e servem para organizar as caixas. Cada banco guarda uma **visualização**: quais caixas e saves aparecem quando ele é escolhido. O banco marcado como **padrão** abre junto com o app.
- **Caixas** guardam os pokémon, como nos jogos. Você pode criar, renomear, reordenar, mudar a quantidade de vagas e apagar caixas. O tipo da caixa (Box, Equipe, Daycare…) é só informativo.
- Bancos de **arquivos externos** são criados sozinhos a partir das pastas de arquivos `.pk3`, `.pk4`… e não podem ser editados (veja [Configurações](./7-settings.md)).

Apagar um banco ou uma caixa apaga também os pokémon dentro dele.

## Um pokémon num lugar só

Cada pokémon fica **ou** num save **ou** no armazenamento do PKVault, nunca nos dois. Mover de um save para o PKVault tira o pokémon do save, e mover do PKVault para um save tira o pokémon do armazenamento.

## Variantes

O armazenamento do PKVault não depende de uma geração. Quando você move um pokémon para um save de **geração mais nova**, o PKVault cria sozinho uma **variante** dele para aquela geração. Mover para uma geração **mais antiga** não é permitido, porque dados do pokémon se perderiam.

- Cada pokémon pode ter uma variante por geração, e uma delas é a **principal** (**Definir como principal**, nos detalhes).
- As variantes compartilham experiência, nível e EVs.
- A conversão pode não ser perfeita e às vezes gera um pokémon ilegal. Os problemas aparecem nos detalhes, em **Legalidade (PKHeX)**, e podem ser corrigidos no PKHeX.

## Ações

Abra um pokémon e escolha uma ação no rodapé da janela de detalhes:

- **Mover**: dentro da caixa, entre caixas, do PKVault para um save, de um save para o PKVault ou entre saves. Se a vaga de destino estiver ocupada, os dois trocam de lugar. Quando o destino é de uma geração mais nova, o PKVault cria a variante certa.
- **Editar**: apelido, golpes e EVs. Com **Ocultar cheats** ligado, as opções que geram pokémon ilegais ficam escondidas.
- **Evoluir**: para pokémon que evoluem por troca. Se a evolução precisa de item, o pokémon tem que estar segurando o item.
- **Soltar**: apaga o pokémon. Numa variante, apaga só aquela variante.
- **Oferecer em troca**: propõe uma troca ou dá o pokémon de presente para um amigo (veja [Trocas](./4-trades.md)).

<img src="../img/details.png" alt="Detalhes de um pokémon" />

Ações das caixas, no menu de cada caixa:

- **Ordenar pokémons**: ordena pela Pokédex nacional, com opção de deixar vagas para as espécies que faltam. Cria caixas novas se faltar espaço.
- **Sincronizar Pokédex**: copia o que foi visto e capturado entre as Pokédex dos saves escolhidos, considerando formas, gênero e shiny.

## Seleção múltipla

Selecione vários pokémon para agir em todos de uma vez, por exemplo para mover uma caixa inteira.

<img src="../img/multi-select.png" alt="Seleção múltipla" />

## Ações pendentes e Salvar

Nada é gravado na hora. Cada ação entra na lista de **ações pendentes**, embaixo da tela:

- **Desfazer** cancela a última ação;
- **Salvar** cria um backup e grava tudo no armazenamento e nos saves.

Algumas coisas (trocas, excluir um save, atualizar o app) pedem que não haja ações pendentes. Salve ou descarte antes.
