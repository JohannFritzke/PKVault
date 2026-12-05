# Nuvem e backups

## Backups neste PC

Antes de cada **Salvar**, o PKVault cria sozinho um backup em `.zip` com o armazenamento do PKVault e todos os saves. Os backups ficam em **Configurações → Backups**.

- **Criar backup agora** cria um backup manual.
- **Restaurar** volta o PKVault e os saves para como estavam naquele backup. Antes de restaurar, um novo backup é criado.
- Os arquivos `.zip` podem ser abertos fora do PKVault.

<img src="../img/backups.png" alt="Backups neste PC" />

## Conta na nuvem

A nuvem é opcional. Ela guarda uma cópia a mais dos seus dados no servidor do grupo e libera amigos e trocas.

1. Clique no seu avatar, no canto superior direito, e em **Conectar a nuvem**. Ou abra **Configurações → Nuvem**.
2. Escolha **Entrar com Google** ou **Entrar com GitHub** e termine o login no navegador. Use sempre a mesma opção: a outra cria uma conta separada.
3. A conta fica **Aguardando aprovação** até o administrador do servidor aprovar. Enquanto isso, tudo funciona neste PC.

O servidor é particular. O administrador pode recusar ou bloquear contas. Os dados guardados e quem pode vê-los estão na política de privacidade do servidor.

<img src="../img/cloud.png" alt="Configurações da nuvem" />

## Sincronização

Com a conta aprovada, o PKVault sincroniza o **Armazenamento** e os **saves** entre os seus computadores. Ele confere ao abrir o app, a cada 2 minutos e depois de cada **Salvar**. Só você vê os seus dados.

- **Save**: sempre que o jogo grava o arquivo, o PKVault envia uma versão nova. Nos outros computadores, o arquivo é atualizado no lugar onde ele está.
- **Armazenamento**: um **Salvar** envia o Armazenamento junto com os saves que ele mudou. Nos outros computadores, os dois chegam juntos, então nenhum pokémon some nem aparece em dobro.
- Antes de trocar qualquer coisa neste PC, o PKVault cria um backup local (**before_cloud_sync**). A nuvem guarda as 5 últimas versões de cada save.
- Com ações pendentes, nada é baixado: o save fica **Esperando** até você salvar ou desfazer.

### Conflitos

Se o mesmo save mudou **neste PC e em outro** desde a última sincronização, o PKVault não escolhe sozinho. O card fica âmbar, com **Resolver**. O modal mostra as duas versões (tempo de jogo, data, pokémon e quem mudou) e você escolhe qual fica. A outra vai para os backups.

Também viram conflito:

- um save com **menos tempo de jogo** que a versão da nuvem (por exemplo, um backup antigo restaurado);
- a **primeira sincronização** de um save que já existe neste PC e é diferente do da nuvem;
- o **Armazenamento** salvo nos dois computadores.

Enquanto o save está em conflito, ele fica **somente leitura**. Se o conflito envolve o Armazenamento, o **Salvar** fica bloqueado até você resolver.

### Saves que vêm de outro computador

Se um save está na nuvem e não neste PC, o PKVault procura nos emuladores deste PC. Se encontrar, ele pergunta **Usar esse arquivo?**. Se não encontrar, coloca o save na pasta `PKVault/saves` e avisa. Para jogar, aponte o emulador para lá ou mova o arquivo.

### Ligar e desligar

Todo save começa ligado. Clique na nuvem do card para ver o estado ou **Parar de enviar para a nuvem**. Desligar só para os envios: as versões na nuvem ficam. Com o save desligado, o balão mostra **Apagar cópias da nuvem…**.

Apagar um save neste PC **não** apaga a cópia da nuvem: com a nuvem ligada, ele volta na próxima sincronização. Para tirá-lo de vez, desligue a nuvem dele e depois exclua o arquivo.

**Sincronizar agora** força a verificação na hora. Os backups deste PC continuam iguais: a nuvem é uma cópia a mais.

## Notificações

O sino, no topo, reúne:

- **Agora**: avisos deste computador, como um save alterado fora do PKVault;
- trocas, pedidos de amizade, falhas de backup ou sincronização e versões novas do app.

As notificações ficam lidas quando aparecem na lista. Clique numa delas para ir à tela certa. O sino guarda as últimas 50.

<img src="../img/notifications.png" alt="Notificações" />

## Atualizações do app

Quando sai uma versão nova, ela aparece no sino. No Windows, **Atualizar** baixa a versão nova, fecha o app e o abre de novo já atualizado. O botão fica bloqueado enquanto houver ações pendentes.
