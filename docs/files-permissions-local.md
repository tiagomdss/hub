# Permissoes de arquivos no ambiente local

## Implementado

- Identidade ativa e inequivoca por e-mail de sessao e UUID do UDM.
- Concessoes por usuario em pastas ou arquivos: read, write, manage.
- Heranca por limites de caminho; concessao especifica prevalece sobre herdada.
- A remocao de concessao especifica pode revelar novamente a herdada.
- Gestao de acesso somente com manage; escrita nao permite delegacao.
- Alteracoes confirmadas, controle de concorrencia, concessao e auditoria na mesma
  transacao MySQL. Historico com UUIDs, emails, pasta, valor anterior e novo.
- Protecao do proprietario local e bloqueio de movimentos e renomeacao de itens
  com concessoes proprias ou em descendentes ate existir migracao segura.
- Backend valida leitura, escrita, destino de movimentos e caminho real dos
  registros preservados antes de restauracao ou exclusao definitiva.

## Limites de seguranca

Esta camada NAO administra ACLs SMB/POSIX/NFS4 e NAO autentica cada usuario no
SMB. A conexao de arquivos continua sendo a sessao Windows previamente usada
por Tiago no compartilhamento beta-arquivos-teste. Por isso somente a identidade
local de Tiago pode usar o provider. Wagner continua reconhecido como administrador
da lixeira, mas isso nao lhe concede uma conexao SMB nesta instalacao.

Conceder uma permissao a outra pessoa registra a politica do Beta, mas nao libera
essa pessoa enquanto faltar transporte individual seguro e intersecao com ACLs
do storage. A interface informa esse limite antes de salvar.

Nao foram modificadas ACLs ou usuarios do storage. Nao ha suporte a concessoes
por grupo nesta etapa. A lista de pessoas vem dos contatos ativos UDM com e-mail;
ela nao inclui necessariamente contas tecnicas sem e-mail.

## Proxima etapa

Implementar e validar um provider que opere com a identidade AD individual
(por exemplo, credenciais delegadas Kerberos com politica adequada), sem enviar
senhas ou tokens Carbonio ao SMB. Depois integrar grupos e ACLs efetivas,
filtrar listagens, historico, versoes e lixeira por usuario e retirar a restricao
do provider apenas apos testes de isolamento positivos e negativos.

Nao usar uma conta administrativa SSH ou SMB como substituto da identidade do
usuario. Nao habilitar outros usuarios apenas retirando o bloqueio de email.

## Dados

Migracao 011_files_permissions.sql aplicada somente no MySQL local em
127.0.0.1:3307 no schema hub_ntl. A propriedade inicial da raiz e atribuida
somente ao UUID ativo de tiago.martins@ntl.com.br. Outras contas nao recebem
acesso automatico por serem administradoras.
