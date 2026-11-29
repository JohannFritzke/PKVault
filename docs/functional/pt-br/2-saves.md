# Saves

A tela **Saves** mostra os arquivos de save que o PKVault gerencia, agrupados por geração. O PKVault lê os saves **no lugar onde eles estão**: ele não copia nem move os arquivos.

<img src="../img/saves.png" alt="Tela Saves" />

## Encontrar saves

- **Procurar saves**: o PKVault procura nos emuladores instalados (por exemplo mGBA, melonDS, DeSmuME, Citra, Azahar, RetroArch) e lista os saves encontrados. Marque os que quer e clique em **Adicionar selecionados**.
  - **Já adicionado**: o save já está na lista.
  - **Save duplicado**: é uma cópia de um save que já está na lista.
- **Procurar em uma pasta**: escolha a pasta dos seus saves ou do emulador. Pastas muito grandes, a raiz de um disco e pastas do sistema não são aceitas: escolha uma pasta mais específica.
- **Enviar arquivo de save**: arraste os arquivos para a janela ou clique para escolher. Eles são copiados para a pasta `saves-uploads` do app.
- Em **Configurações → Principal → Pastas e arquivos de save** dá para adicionar ou remover pastas e arquivos à mão.

## O card do save

Cada card mostra o jogo, o treinador (nome, gênero e TID), quantos pokémon há no save, o tempo de jogo e o caminho do arquivo. Clique no card para abri-lo no **Armazenamento**.

No menu do card:

- **Abrir no Armazenamento**
- **Abrir a pasta do arquivo**
- **Baixar uma cópia do arquivo**
- **Excluir o arquivo do save**: apaga o arquivo do disco. Não dá para desfazer, mas os pokémon que já estão no armazenamento do PKVault continuam lá. Só funciona sem ações pendentes.

## Quando o jogo e o PKVault usam o mesmo save

O PKVault só grava no save quando você clica em **Salvar**. Para não perder progresso:

- não jogue e use o PKVault com o mesmo save ao mesmo tempo;
- depois de salvar no jogo, clique em **Recarregar dados** (no topo) para o PKVault ler o save de novo.

Se o arquivo mudar enquanto o PKVault está aberto, um aviso aparece em **Agora**, no sino de notificações.
