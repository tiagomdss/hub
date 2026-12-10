# Biblioteca de documentos local

Atualizacao 23/10/2026: a listagem foi unificada com o SMB real por autorizacao
explicita do usuario. Consulte `files-smb-integration.md` para a implementacao
atual, identidade Windows, preservacao de ACL e limites do conector.
As secoes abaixo documentam a biblioteca pessoal local original.

Esta implementacao e um laboratorio exclusivo no PC de desenvolvimento.
Nao publica no Beta, nao altera Nextcloud e nao conecta o Collabora ao SMB.

## Implementado

- Navegacao lateral: todos, meus arquivos, recentes, favoritos, compartilhados
  comigo, compartilhados por mim, anexos do chat e lixeira.
- As visualizacoes locais referenciam os mesmos identificadores; nao duplicam
  os documentos para cada destinatario.
- Upload DOCX/XLSX/PPTX limitado a 25 MB, sem sobrescrever nomes iguais.
- Clique abre diretamente no Collabora; ONLYOFFICE nao e usado pelo aplicativo.
- Painel por documento: acesso, comentarios persistentes, atividades e versoes.
- Compartilhamento local entre as contas habilitadas Tiago e Wagner: leitura
  ou escrita. Quem tem escrita pode delegar leitura/escrita, sem alterar o dono.
- Favoritos individuais e links internos autenticados, sem acesso publico.
- Download do atual e de ate duas versoes anteriores distintas.
- Lixeira restauravel por 30 dias; limpeza de vencidos ao consultar a biblioteca.
- Exclusao definitiva manual exige administrador e permissao no arquivo.
- Revogacao de acesso e lixeira sao rechecadas pelo bridge a cada pedido WOPI;
  o token de uma sessao ja aberta nao ignora a revogacao.

## Persistencia local

Payloads e versoes: `.data/office-local/documents`.
Metadados privados, comentarios, permissoes e favoritos: `.data/office-local/catalog`.
Os metadados sao atualizados com arquivo temporario e rename, com serializacao
por documento no processo Nuxt. O bridge monta o catalogo somente para leitura.
Registros de salvamento do editor ficam em `documents/.activity`, limitados aos
ultimos 1000 eventos globais. O painel exibe ate 100 eventos por documento.
Os metadados de auditoria da exclusao definitiva permanecem no catalogo privado.

Apenas o documento original ocupa espaco para cada compartilhamento. Versoes,
temporarios e backups ainda consomem espaco adicional.

## O que nao esta integrado

- O filtro de anexos do chat informa que a vinculacao ainda nao foi ativada.
  Comentarios por arquivo nao sao uma integracao com as salas do chat geral.
- Grupos LDAP, fotos do diretorio, links publicos e compartilhamento externo.
- Copiar/mover entre storage e acervo local, pastas pessoais no storage e cotas.
- Restauracao de versao dentro de uma sessao ativa; atualmente ha download.
- Colaboracao entre computadores: as portas continuam restritas ao loopback.
- Rastreio de alteracoes feitas diretamente no SMB ou por programas externos.

A entrada Pastas da empresa mantem o modulo SMB anterior separado. A biblioteca
local nao consulta essa entrada automaticamente. O acervo local nao deve ser
incluido em imagens ou implantado no filesystem efemero de um worker. Para uma
implantacao futura, payloads, versoes e anexos devem ir para armazenamento
persistente apropriado; identidade, cotas e logs precisam da integracao central.

O historico WOPI identifica a sessao que entregou o salvamento; nao atribui cada
tecla ou trecho a um participante de uma edicao coletiva.

## Validacao

```powershell
npm.cmd test
npm.cmd run typecheck
node scripts/verify-office-local.mjs
node scripts/verify-office-library-local.mjs
```

O ultimo comando cria uma copia descartavel local, verifica leitura, escrita,
duas versoes, revogacao e lixeira, e remove somente seus arquivos gerados.
Esses testes nao substituem a validacao visual e a edicao simultanea pelo browser.
