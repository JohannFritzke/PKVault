# Lançar uma versão (Windows)

O app instalado procura a última release do fork (`JohannFritzke/PKVault`) no GitHub. Quando ela é mais nova, aparece no sino a notificação "Nova versão X disponível" com o botão **Atualizar**. O botão baixa o `.exe`, troca o arquivo, fecha o app e abre de novo.

## Passo a passo

1. Suba a versão em `Directory.Build.props`. Os campos `Version`, `ApplicationDisplayVersion` e `ApplicationVersion` devem ter o mesmo valor (ex.: `3.0.1`). Faça commit e push no `dev`.
2. No GitHub, abra **Actions → "Release (fork, Windows)" → Run workflow**, escolha a branch `dev` e confirme.
   - Para testar só a compilação, marque `dry-run`. Nesse modo não é criada nem tag nem release, e o `.exe` fica nos artefatos do workflow.
3. O workflow cria a tag `v3.0.1` e a release com o arquivo `PKVault-3.0.1-x64.exe`. Não renomeie esse arquivo: o app procura exatamente esse nome.

O workflow recusa versões que já existem. Se ele falhar por isso, suba o número da versão.

## Como o app se atualiza

- O backend consulta `api.github.com/repos/JohannFritzke/PKVault/releases/latest` no máximo 1 vez por hora (`PKVault.Core/app-update/`).
- Só o app Windows instalado (`PKVault.exe`) se atualiza sozinho. As outras versões (dev, Docker) mostram um link para a página da release.
- O botão fica bloqueado enquanto houver ações não salvas.
- A troca do arquivo funciona assim:
  1. o app baixa o arquivo como `PKVault.exe.download` e confere o tamanho e o sha256 informados pelo GitHub;
  2. renomeia o `.exe` em uso para `PKVault.exe.old`;
  3. coloca o novo `.exe` no lugar;
  4. abre o novo `.exe` assim que o processo atual fecha.
  
  O arquivo `.old` é apagado na inicialização seguinte.
- A primeira versão do fork (3.0.0) precisa ser instalada à mão em cada PC, porque as versões antigas consultavam o repositório original.
