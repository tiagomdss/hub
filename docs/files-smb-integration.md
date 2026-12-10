# SMB real e lista unificada - desenvolvimento local

Autorizado pelo usuario em 23/10/2026: listar o SMB real e abrir/salvar documentos
pelo Beta local, sem publicar nem alterar configuracoes dos servidores.

## Origem e identidade

O mapeamento Windows Z: foi confirmado como `\\a.ntl.com.br\arquivos`.
O caminho fixo fica em `server/utils/files-root.ts`, sem credenciais.
O adaptador usa a sessao SMB ja autenticada no Windows e continua restrito
a Tiago no host local. NAO e delegacao de identidade para outros usuarios.
Os outros usuarios nao podem reutilizar a sessao Windows de Tiago.

`/api/files/unified` reune itens pessoais locais e a raiz SMB em uma lista.
Entrar em uma pasta lista seus filhos, sem copiar ou indexar recursivamente
todo o compartilhamento. Erros no SMB sao mostrados, nao convertidos em pasta
vazia. Pastas da empresa e um filtro sobre o mesmo navegador.

## Abertura e salvamento

DOCX/XLSX/PPTX: o Beta valida identidade e permissao, le o original e prepara
um cache local identificado pelo hash do caminho relativo. O Collabora usa
WOPI na rede Docker privada; o SMB nao e montado no container.

Para salvar, o bridge cria uma requisicao privada de filesystem. O agente Nuxt
revalida a sessao e a permissao, confere os hashes e executa o gravador com
journal e auditoria no MySQL local. O WOPI somente confirma sucesso depois do
acknowledgement do agente. Uma falha conserva o ultimo payload em
`.data/office-local/documents/.smb-recovery`.

Cache: ate oito documentos de 25 MB, com sessoes de 30 minutos. O agente remove
somente suas folhas de cache expiradas. Copias de recuperacao exigem revisao
manual, nao sao apagadas automaticamente. O cache nao e uma segunda biblioteca.

Textos UTF-8 usam o editor simples. Outros formatos oferecem detalhes e download,
sem fingir que podem ser editados pelo Collabora. O lapis significa Renomear.

## Seguranca de arquivos Windows

Versoes e lixeira ficam em `.beta-internal` no compartilhamento. Cada registro
novo recebe uma pasta privada antes de receber conteudo. Substituicoes Windows
usam File.Replace com preservacao de metadados habilitada e reaplicacao/verificacao
da DACL original no destino. O descriptor original e preservado no registro de
recuperacao. Falha de seguranca ou conflito recusa a operacao.

Referencia: https://learn.microsoft.com/en-us/windows/win32/api/winbase/nf-winbase-replacefilew

A permissao de leitura/escrita efetiva continua sujeita ao Windows/SMB. O painel
nao oferece alterar ACLs reais do servidor. Comentarios e favoritos do SMB ficam
no PC; o historico de operacoes fica no MySQL local. Links SMB atuais usam o
caminho relativo: uma renomeacao externa pode invalidar um link antigo.

## Validacao e limites

Foram conferidos os nomes das pastas da raiz real sem modificar documentos.
Testes de gravacao usam copias descartaveis LOCAIS, nao documentos corporativos.

```powershell
npm.cmd test
npm.cmd run typecheck
node --experimental-strip-types scripts/verify-office-smb-local.mjs
```

O ultimo teste percorre bridge WOPI, fila, agente e gravador com uma origem
temporaria local, verificando versao, acknowledgement, revogacao e recuperacao.
O teste de ACL confere igualdade da DACL antes/depois em arquivos temporarios.
Uma edicao real no SMB ainda deve ser validada pelo usuario com documento de
teste. Coedicao entre usuarios distintos exige autenticao SMB individual, ainda
nao implementada. Nao publicar este adaptador local como servico multiusuario.
