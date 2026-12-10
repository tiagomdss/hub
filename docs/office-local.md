# Office local

Ambiente de desenvolvimento nesta maquina, sem publicar em beta.ntl.com.br
nem alterar o Nextcloud. A biblioteca pessoal usa arquivos locais. O adaptador
SMB autorizado pode listar e editar documentos da empresa pela sessao Windows
de Tiago; detalhes e limites em `files-smb-integration.md`.

## Inicializacao

Na raiz de hub-ntl:

```powershell
node scripts/setup-office-local.mjs
# Requer python-docx, openpyxl e python-pptx no Python utilizado:
python scripts/seed-office-local.py
docker compose --env-file .data/office-local/compose.env -f deploy/office-local.compose.yaml --profile collabora up -d
npm.cmd run dev
```

Em Arquivos, a biblioteca local usa **Todos os arquivos**, **Meus arquivos** e
as demais visualizacoes na lateral. Todos os arquivos reune a biblioteca pessoal
e o SMB; Pastas da empresa filtra essa mesma lista. Enviar um DOCX, XLSX ou PPTX do computador e
clicar no nome abre diretamente o Collabora. Documentos de mesmo nome recebem
identificadores diferentes: o upload nunca sobrescreve um documento existente.
O nome original aparece na listagem e no editor; o identificador interno seguro
permanece o mesmo para todas as sessoes do documento.

Os seis documentos de exemplo ficam em
`.data/office-local/documents`, sem montar compartilhamentos corporativos.
O acesso pelo Beta exige sessao local autorizada. As chaves sao geradas no
arquivo ignorado `.data/office-local/compose.env`; nao enviar esse arquivo ao Git.

Portas utilizadas somente em loopback: 8781 Collabora e 8782 bridge.
O container ONLYOFFICE foi parado, com os volumes preservados. O editor conversa com o bridge pela rede Docker privada.

```powershell
node scripts/verify-office-local.mjs
docker compose --env-file .data/office-local/compose.env -f deploy/office-local.compose.yaml --profile collabora stop
```

O Collabora pode consumir varios GB de RAM. O aplicativo usa apenas Collabora. Nao usar `down -v`: removeria volumes persistentes.

Veja `files-library-local.md` para as permissoes, comentarios, atividades,
retencao e limites da nova biblioteca.

## Limites da integracao

- DOCX, XLSX e PPTX locais, ate 25 MB; sessoes expiram em 30 minutos.
- Salvamentos preservam ate duas versoes anteriores distintas em `.versions`.
- Um documento nao pode ser aberto nos dois motores simultaneamente.
- Sessoes e locks ficam em memoria; reiniciar o bridge exige reabrir o editor.
- E um laboratorio local, nao uma implementacao completa de WOPI para producao.
- O teste de disponibilidade e das paginas de inicializacao nao comprova edicao
  colaborativa. Validar no navegador: editar, salvar, fechar e reabrir cada formato.
- As portas continuam restritas ao loopback. Outra maquina nao acessa esse
  laboratorio; colaboracao entre computadores exige um ambiente posterior.
- O adaptador SMB revalida a sessao e permissoes antes de salvar e registra as
  operacoes do Beta. Nao altera ACLs corporativas nem audita edicoes externas.
- Coedicao entre pessoas diferentes no SMB ainda exige autenticacao individual;
  nao reutilizar a sessao Windows de Tiago para outros usuarios.

## Limpeza do Twake

Foram removidos 41 containers do projeto Twake identificado pelo diretorio
Compose `/home/tiago/twake-workplace-docker`. Volumes, imagens e arquivos foram
preservados; nenhuma exclusao de dados persistentes foi executada.
