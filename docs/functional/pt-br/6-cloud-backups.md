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

## Backup e sincronização

Com a conta aprovada:

- depois de cada **Salvar**, uma cópia do PKVault (armazenamento e saves) é enviada ao servidor. Só você vê as suas cópias;
- ao abrir o app, e a cada poucos minutos, o PKVault traz a versão mais nova salva em **outro computador**. Antes disso ele cria um backup local (**antes de sincronizar**);
- se houver ações pendentes, a sincronização espera você salvar ou descartar;
- saves que existem no outro computador mas não neste não são copiados.

**Sincronizar agora** força a verificação na hora. Os backups deste PC continuam iguais: a nuvem é uma cópia a mais.

## Notificações

O sino, no topo, reúne:

- **Agora**: avisos deste computador, como um save alterado fora do PKVault;
- trocas, pedidos de amizade, falhas de backup ou sincronização e versões novas do app.

As notificações ficam lidas quando aparecem na lista. Clique numa delas para ir à tela certa. O sino guarda as últimas 50.

<img src="../img/notifications.png" alt="Notificações" />

## Atualizações do app

Quando sai uma versão nova, ela aparece no sino. No Windows, **Atualizar** baixa a versão nova, fecha o app e o abre de novo já atualizado. O botão fica bloqueado enquanto houver ações pendentes.
