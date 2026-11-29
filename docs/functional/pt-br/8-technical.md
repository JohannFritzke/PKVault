# Técnico

## Requisitos

- Windows 10 ou 11, 64 bits, com o WebView2 (já vem no Windows 11).
- Tela de pelo menos 1280x800. Mouse e teclado ou gamepad.

A versão deste fork é lançada só para Windows. O projeto original também tem versões para Linux, macOS, Steam Deck, Android e Docker.

## Arquivos e pastas

No Windows, o PKVault guarda os próprios arquivos na mesma pasta do `PKVault.exe`:

- `config/pkvault.json`: as configurações;
- `config/notifications.json`: as notificações deste computador;
- `storage/`: os arquivos dos pokémon guardados (por exemplo `storage/3/0132 - DITTO - xxxxx.pk3`);
- `db/`: o banco de dados do PKVault;
- `backup/`: os backups em `.zip`;
- `logs/`: registros, úteis para investigar problemas.

Os caminhos de cada pasta aparecem em **Configurações → Sobre**. Além desses arquivos, o PKVault só mexe nos saves que você adicionou, e só ao clicar em **Salvar**.

## O que é enviado para fora

- Sem conta: nada dos seus dados. O app só consulta o GitHub para saber se há uma versão nova, e carrega dele as fotos de perfil da tela **Sobre**.
- Com a conta da nuvem: as cópias de backup, os pokémon em troca e o seu nome para os amigos, tudo no servidor do grupo.

## Problemas e sugestões

Use as [issues do repositório](https://github.com/JohannFritzke/PKVault/issues) ou fale com o administrador do grupo.
