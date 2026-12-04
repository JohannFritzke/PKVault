# Sincronização de saves na nuvem

Especificação da feature, aprovada com o Johann em 2026-12-03/04. Protótipo: prancha "11 · Saves na nuvem" do canvas de protótipos.

## Objetivo

O mesmo save fica igual em todos os PCs da mesma conta, sem o usuário precisar decidir nada no dia a dia. O app só pergunta quando não existe resposta certa: quando dois PCs mudaram o mesmo save, ou o mesmo banco, por caminhos diferentes. Nada some sem aviso. Toda versão substituída fica guardada.

Hoje a nuvem guarda um pacote único (banco + Armazenamento + saves) e o mais recente **pela data** vence. Esse modelo:

- sobrescreve um save que foi jogado no PC (o progresso vai só para o backup local);
- perde o que foi feito no banco de outro PC, se os dois mudaram.

Esta feature substitui esse modelo.

## Conceitos

| Termo | O que é |
|---|---|
| **Versão** | Um arquivo de save (ou de banco) enviado para o servidor, com sha256, tempo de jogo, PC de origem e a versão em que ele se baseou (`parent`). |
| **Cabeça** | A versão atual de um save (ou do banco) no servidor. |
| **Base** | A última versão que **este PC** sincronizou, guardada localmente para cada save e para o banco. |
| **Pacote** | Tudo o que um clique em **Salvar** do PKVault mudou: o banco e os saves mexidos. Sobe e é aplicado junto. |
| **Mudança local** | O arquivo do disco é diferente da base (hash). |
| **Mudança na nuvem** | A cabeça do servidor é diferente da base. |

## Regras

| # | Regra |
|---|---|
| R1 | **Três hashes.** Só o local mudou: envia. Só a nuvem mudou: baixa. Nenhum mudou: nada. Os dois mudaram: **conflito**, o usuário escolhe. Vale nas duas direções, não importa qual versão tem mais horas. |
| R2 | **O servidor só aceita uma versão feita sobre a cabeça atual** (`parent` = cabeça). Senão responde 409 e o app trata como conflito. |
| R3 | O PKVault só grava num save se o arquivo no disco ainda é o que ele leu. Não baixa nada enquanto houver ações não salvas (estado "esperando"). |
| R4 | **Tempo de jogo diminuiu** em relação à base: nunca envia sozinho, vira conflito. |
| R5 | Toda versão substituída fica guardada: backup local antes de gravar por cima, e as últimas **5 versões** de cada save no servidor (30 do banco, como hoje). |
| R6 | Transferência atômica e validada: baixa para um arquivo temporário, confere o sha256, abre com o PKHeX e confere o Id do save, e só então troca o arquivo. |
| R7 | Apagar nunca passa para a nuvem. |
| R8 | **Pacote do Salvar:** o banco e os saves mexidos por um Salvar sobem num único envio e são aplicados juntos (tudo ou nada). Mudanças feitas só pelo jogo sobem save por save. |
| R9 | O banco também usa os três hashes. Banco mudado nos dois PCs = conflito do banco. Fim do "mais recente pela data". |
| R10 | Um pacote que esbarra num save em conflito espera **inteiro** (banco incluído). Enquanto isso, o **Salvar fica bloqueado** em todo o app. |
| R11 | Só o arquivo **principal** de um save sincroniza. As cópias que o PKVault lista como duplicadas nunca são lidas nem gravadas pela sincronização. |
| R12 | **Primeiro contato** (este PC ainda não tem base daquele save): só local = envia; só nuvem = baixa (R13); iguais = só guarda a base; diferentes = pergunta uma vez (modal de primeira sincronização). |
| R13 | Antes de importar um save que não existe neste PC, procura nos emuladores (mesma busca do "Procurar saves") um arquivo com o mesmo Id. Achou: pergunta "Usar esse arquivo?" e segue a R12. Não achou: importa para `PKVault/saves` e avisa. |

### Decisões complementares

- **Identidade do save:** o Id do PKVault (jogo + treinador). Nunca o caminho ou o nome do arquivo.
- **Começar um jogo novo no mesmo arquivo** muda o Id: vira um save novo. O jogo antigo continua na nuvem.
- **Ligado / desligado é da conta, não do PC.** Desligar num PC desliga em todos.
  - Saves que já existem e saves novos começam **ligados**.
  - Desligar só para de enviar. A cópia da nuvem continua lá (R7).
  - Um save desligado não é importado em outro PC.
- **Save removido deste PC com a nuvem ligada:** o PKVault traz o save de volta (R13), mesmo que este PC já tivesse sincronizado aquele save. Apagar o arquivo local não apaga a cópia da nuvem. Para tirar o save de vez: desligar a nuvem e depois apagar no app.
- **Apagar da nuvem:** só com a nuvem do save desligada. O balão mostra o botão vermelho "Apagar cópias da nuvem…", que pede confirmação porque não dá para desfazer. Ele apaga todas as versões daquele save no servidor e não mexe nos arquivos locais de nenhum PC.
- **Downloads esperam qualquer ação pendente,** não só as daquele save: aplicar um download recarrega a sessão. Os envios continuam normais.
- **Momento:**
  - sincroniza ao abrir o app;
  - sincroniza enquanto ele está aberto: o ciclo de 2 minutos que já existe confere os hashes dos saves;
  - logo depois de um Salvar;
  - ao fechar, termina os envios pendentes.
- **Conflito:**
  - só o save em conflito para de sincronizar, os outros continuam;
  - o save em conflito fica **somente leitura** (não dá para mover pokémon para dentro ou para fora dele);
  - no conflito de pacote (R10) o Salvar inteiro fica bloqueado.
- **Fora do escopo:** detecção do emulador aberto, PKVault em segundo plano (bandeja) e botão "Jogar".

## Servidor (PocketBase)

### Coleções

**`vault_saves`**: uma linha por save da conta.

| Campo | Tipo |
|---|---|
| `owner` | relação users |
| `saveId` | texto (Id do PKVault) |
| `enabled` | bool |
| `head` | relação `vault_save_versions` |
| `version`, `generation`, `trainerName`, `tid` | dados para exibir |

Índice único: (`owner`, `saveId`).

**`vault_save_versions`**: uma linha por versão.

| Campo | Tipo |
|---|---|
| `owner` | relação users |
| `save` | relação `vault_saves` |
| `file` | arquivo protegido (até 32 MB) |
| `sha256` | texto |
| `playTime` | número (segundos) |
| `parent` | relação `vault_save_versions` |
| `package` | relação `vault_backups` (vazio = mudança só do jogo) |
| `device`, `appVersion` | texto |
| `created` | data |

**`vault_backups`** (já existe) passa a ser o **banco**:
- o zip deixa de levar os saves (só banco + arquivos do Armazenamento);
- novo campo `saves` (json): lista das versões de save que fazem parte do pacote.

Regras: listar e ver só o dono. Criar, alterar e apagar direto: **ninguém**. Tudo passa pelas rotas abaixo, que garantem a R2.

### Rotas

| Rota | O que faz |
|---|---|
| `GET /api/pokehome/vault/state` | Cabeça do banco (id, sha256, parent, device, created, membros) + todos os `vault_saves` com a versão cabeça. |
| `POST /api/pokehome/vault/commit` | Multipart: `manifest` (json) + arquivo `db` opcional + um arquivo por save. Numa transação: confere que cada `parent` é a cabeça atual (R2), cria as versões, atualiza as cabeças e liga as versões ao pacote. Se algum `parent` não bate, nada é gravado: responde **409** com a lista do que mudou. |
| `POST /api/pokehome/vault/saves/{saveId}/enabled` | Liga ou desliga a nuvem do save, para a conta inteira. |
| `DELETE /api/pokehome/vault/saves/{saveId}` | Apaga o save e todas as versões dele no servidor. Só aceita um save desligado. |

Depois de cada commit, o servidor apaga as versões além das 5 mais novas de cada save (sem apagar uma que seja cabeça) e mantém os 30 bancos de hoje. Os arquivos são baixados pela URL protegida com token, como hoje.

**Implantação:** o app 3.0.x envia direto para `vault_backups`, e a regra nova recusa esse envio. Por isso, implantar o servidor e lançar a versão nova no mesmo dia. O backup local continua funcionando enquanto isso.

## Core

- **Estado local** (`cloud.json`):
  - base do banco (já existe: `LastBackupRecordId`, `PendingLocalSaveAt`);
  - por save: `baseVersionId`, `baseSha256`, `basePlayTime`, e se a R13 está esperando resposta.
- **Motor:** função pura `Decide(local, base, head) → NOTHING | UPLOAD | DOWNLOAD | CONFLICT(kind) | FIRST_CONTACT | IMPORT | IGNORED`. Todos os casos das regras viram testes unitários.
- **Ciclo de sincronização** (no `CloudSyncService`, sem ações pendentes para baixar):
  1. `GET state`.
  2. **Banco:**
     - nuvem mudou e local não: baixa o pacote (banco + membros), confere todos e aplica junto;
     - um membro tem mudança local: conflito de pacote (R10);
     - os dois mudaram: conflito do banco (R9).
  3. **Cada save ligado** que não está num pacote pendente: aplica o motor.
  4. **Envios** de mudanças só do jogo: um commit por save, com `parent` = base.
- **Depois do Salvar:** o provedor envia o pacote. Os membros são os saves com `HasWritten` que estão ligados. Se vier 409, o pacote fica pendente e vira conflito.
- **Bloqueios:**
  - o backend recusa ações que mexem num save em conflito;
  - recusa o Salvar com conflito de pacote ou do banco;
  - o frontend desativa as mesmas coisas.
- **Gravação:** backup local antes de trocar qualquer save ou banco (R5). Arquivo temporário + validação + troca (R6). Depois, recarrega os saves e a sessão.
- **Notificações (sino):** save baixado de outro PC, conflito novo e erro de envio. Elas substituem o `CLOUD_PULLED` de hoje.
- **Código novo** em `PKVault.Core/cloud/save-sync/`. Os arquivos do upstream recebem só o registro de serviços e rotas.

## Frontend

Tudo como no protótipo aprovado.

- **Botão de nuvem no card do save.** Estados e cores:

  | Estado | Cor |
  |---|---|
  | na nuvem | verde |
  | desligado | cinza riscado |
  | enviando | pulsando |
  | esperando | cinza com pausa |
  | conflito | âmbar |
  | erro | vermelho |
  | achado no emulador | âmbar |

- **Balão** com os detalhes e "Parar de enviar para a nuvem".
- **Rodapé do card** com o estado escrito. Para conflito: "Alterações detectadas neste PC e em outro dispositivo."
- **Modal de escolha** com dois lados, NESTE PC e NA NUVEM: tempo de jogo, data, pokémon, quem mudou e o que acontece com cada escolha. São 3 variantes do protótipo (conflito do jogo, conflito de pacote, primeira sincronização) e mais 2 que seguem o mesmo modelo:
  - **tempo de jogo diminuiu (R4)**;
  - **conflito do banco (R9)**: "Manter o Armazenamento deste PC" ou "Usar o da nuvem".
- **Faixa do Salvar bloqueado:** "Atenção! Existem alterações conflitantes entre este PC e outro dispositivo. Resolva o conflito para continuar salvando."
- **Aviso de import:** save colocado em `PKVault/saves`.
- **Somente leitura no Armazenamento:** o save em conflito não aceita arrastar.
- **i18n** nos 8 idiomas.

## Testes

- **Core:** motor (todas as regras), ciclo com servidor falso (pacote, 409, primeiro contato, import, removido deste PC) e gravação atômica.
- **Servidor:** `deploy/oracle/test/server_test.py` cobre:
  - commit aceito;
  - 409 por cabeça desatualizada;
  - pacote atômico;
  - poda de 5 versões;
  - ligar e desligar;
  - envio direto recusado.
- **Manual:** dois "PCs" no devcopy, apontando para o PocketBase local, passando pelos cenários do protótipo.
