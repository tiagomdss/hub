# MySQL local do Hub

Instancia exclusiva: 127.0.0.1:3307, banco hub_ntl. Nao abrir firewall.
MySQL e instalado pelo pacote oficial Oracle.MySQL do winget.
Dados, configuracao e credenciais ficam em %LOCALAPPDATA%/HubNTL/mysql,
fora do OneDrive e do repositorio. A pasta tem ACL restrita.

Depois da instalacao, executar uma unica vez:

    node scripts/setup-local-mysql.mjs

Esse bootstrap inicializa uma base nova; nunca deve ser usado para apagar ou
reinicializar uma base existente. Ele gera senhas aleatorias, configura entrega
somente local, aplica database/migrations/001_preferences.sql e adiciona as
credenciais privadas ao .env existente. O usuario hub_app tem apenas
SELECT/INSERT/UPDATE/DELETE no banco hub_ntl. Nao e administrador.

Reiniciar o backend Nuxt apos configurar o .env. O start.ps1 na pasta privada
inicia o servidor em janela oculta. O inicio automatico fica registrado para
este usuario em HKCU/Software/Microsoft/Windows/CurrentVersion/Run/HubNTLMySQL.
Verificar conectividade depois do proximo login. Nao e um servico de sistema.

Validar conexao sem deixar dados de teste:

    node --env-file=.env scripts/verify-local-mysql.mjs

Backup logico na pasta privada (nao no Git):

    node scripts/backup-local-mysql.mjs

## Persistencia

As preferencias de correio usam /api/preferences/mail autenticada. A identidade
e derivada no backend da conta autenticada, nunca de um email enviado no corpo.
O banco guarda um hash da identidade, namespace, JSON e versao para evitar
sobrescrever alteracoes de outra janela. Se o banco estiver indisponivel, a
copia local permanece e a interface informa que nao houve sincronizacao.
Tema, acessibilidade, calendario, organizacao/favoritos de pastas, modelos de
mensagem e estados de lembretes usam /api/preferences/hub no namespace hub.
As duas APIs exigem sessao, origem valida na escrita, payload limitado e
validacao de tipos. A identidade e sempre derivada no backend; o campo account
no corpo apenas impede gravacoes de uma tela antiga depois da troca de conta.
Ha verificacao otimista de versao para nao sobrescrever outra janela.

No primeiro login sem registro no banco, as configuracoes antigas sao
importadas sem apagar a fonte no navegador. Configuracoes existentes no banco
tem prioridade. Modelos sao importados somente da chave da propria conta.
Copias locais sao cache/recuperacao, nao a fonte principal. Falhas de escrita
preservam uma copia :unsynced. A permissao de notificacoes do sistema e o aviso
de resumo ja visto na sessao permanecem especificos do navegador.
Encaminhamento, ferias e filtros continuam no Carbonio.

## Transferencia posterior

Antes de migrar, fazer dump consistente com mysqldump e --single-transaction,
usando --defaults-extra-file com credenciais em arquivo protegido, nunca na
linha de comando. Tratar o dump como dado privado. No servidor criar usuario
proprio, aplicar as migracoes e importar o dump. Configurar NUXT_MYSQL_HOST,
NUXT_MYSQL_PORT, NUXT_MYSQL_DATABASE, NUXT_MYSQL_USER e NUXT_MYSQL_PASSWORD no
backend. Exigir rede privada e TLS verificado quando a conexao nao for local.
Nao copiar a pasta fisica de dados entre sistemas nem mover root.cnf/credenciais
locais para producao. Fazer backup e testar a restauracao antes de trocar.
