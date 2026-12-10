# SMB de desenvolvimento do modulo Arquivos

Criado em 2026-10-22 no TrueNAS br-gyn-st01 (172.20.10.51).

- Compartilhamento: `\\172.20.10.51\beta-arquivos-teste`
- Dataset isolado: `excelsa/svc/beta-arquivos-teste`
- Caminho: `/mnt/excelsa/svc/beta-arquivos-teste`
- Limite de dados ativos (refquota): 1 GiB.
- Compartilhamento SMB ID 6, somente leitura, enumeracao baseada em acesso.
- Usuario AD `NTL\tiago.martins`: leitura no SMB e ACL NFSv4 herdavel.
- Administracao preservada para root; ACL de compartilhamento inclui BUILTIN Administrators.
- Nenhuma permissao para Everyone foi adicionada.
- Arquivo de exemplo criado: `LEIA-ME.txt`; nenhum arquivo da empresa copiado.
- Definicoes dos quatro compartilhamentos existentes comparadas antes/depois: iguais.

Registro de provisionamento, configuracao e ACLs (sem senhas):
`/root/beta-arquivos-teste-provision.json` no storage, root 0600.

## Desativacao reversivel

Executar no storage para ocultar e desabilitar somente o compartilhamento novo:

```sh
midclt call sharing.smb.update 6 '{"enabled":false}'
```

Para reativar:

```sh
midclt call sharing.smb.update 6 '{"enabled":true}'
```

Nao excluir o dataset para reverter um teste. Os arquivos permanecem preservados
quando o compartilhamento e desativado.
Nao houve deploy no Beta publicado nem alteracoes no banco do storage.

## Modulo local

Disponivel em `http://127.0.0.1:8772/#arquivos`, apos login no Beta.
Implementados: listagem (ate 500 entradas), navegacao, busca de nomes na pasta,
detalhes, downloads de ate 25 MB e historico administrativo das operacoes.
Nao implementados: upload, edicao, exclusao e versionamento dos arquivos.

O adaptador usa a sessao SMB JA autenticada no Windows deste computador.
Nao pede, captura, armazena ou reaproveita a senha do correio. O aplicativo
nao faz delegacao Kerberos nem autenticacao SMB individual para outros usuarios.
Por isso, o backend restringe este espaco a `tiago.martins@ntl.com.br`, Windows
e origem local, e recusa execucao com origem publica configurada.
Nao publicar este adaptador como solucao multiusuario.

A tabela nova `hub_file_audit` foi criada SOMENTE no MySQL local. Registra
ator autenticado no Beta, acao, caminho relativo, resultado e horario.
`download_requested` significa conteudo preparado para envio, nao download
concluido. O painel nao permite editar/remover registros; isto nao e um log
imutavel ou independente do administrador do banco. Mudancas pelo Explorer
nao sao capturadas e precisam de auditoria separada no servidor SMB.
O login Windows autentica o acesso, mas nao prova que toda operacao e auditada.

Validacao local do leitor sem imprimir o conteudo do arquivo:

```sh
node --experimental-strip-types scripts/verify-files-local.mjs
```

Para reverter o modulo, remover a navegacao/componente e os endpoints novos.
Nao apagar a tabela de auditoria nem o dataset: podem ser preservados.
# Nota de atualizacao

Este documento registra a pasta de teste isolada original. A partir da
autorizacao de 23/10/2026 o adaptador local usa o SMB real mapeado em Z:.
Veja `files-smb-integration.md`. O compartilhamento de teste anterior nao foi
removido nem reconfigurado.

