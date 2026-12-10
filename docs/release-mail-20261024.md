# Refinamento do correio - 24/10/2026

Escopo publicado: correio, calendario e contatos. Chat/chamadas, Arquivos e PST
ficam guardados no codigo e desabilitados por configuracao, inclusive rotas
diretas, APIs de arquivos e processamento SMB em segundo plano.

Inclui correcoes acumuladas de preferencias por conta, movimento reduzido sem
ocultar a interface, destinatarios na pasta Enviados, contatos LDAP somente
leitura com fotos, ajuste das colunas do correio e notificacoes.

Refinamento desta entrega: texto MIME com charset; navegacao opcional protegida;
alvos de toque, campos de busca sem zoom automatico e contatos em coluna unica
ate 760px; animacoes finitas de entrada e feedback na navegacao, respeitando
as preferencias de acessibilidade e sem bloquear a interface.

Nuxt atualizado para 4.6.2. A auditoria npm ainda aponta node-forge 1.4.0
na cadeia de desenvolvimento listhen/Nitro, sem versao corrigida disponivel
no registro no momento da verificacao. Nao aplicar o downgrade sugerido pelo
audit automaticamente. Verificar que node-forge/listhen nao sejam incluidos
no runtime produzido antes da publicacao.

Publicacao altera somente a imagem e os flags opcionais do Deployment beta
existente, namespace srv, worker k8s-worker-003 (.23). Sem migracoes SQL,
sem modificar Nextcloud, DNS, proxy, Secrets ou documentos corporativos.
O rollout encerra sessoes em memoria e exige novo login.

Validacao automatizada: npm test e npm run typecheck. Conferir rollout,
readiness, origem publica e HTTP 404 das APIs desativadas. Teste autenticado
de envio/convites nao deve enviar mensagens reais sem uma validacao explicita.

## Publicacao validada

Imagem `docker.io/library/beta:a70997b`, Deployment beta, namespace srv,
worker k8s-worker-003 (.23). Imagem anterior preservada para reversao.
211 testes passaram e um teste de fixture PST ficou desabilitado sem arquivo
de entrada. Typecheck com Node 24 aprovado; build Linux concluido.
Inspecao do runtime nao encontrou node-forge nem listhen.
HTTP publico: pagina inicial/live/ready 200; files/unified, office-local e chat
404; mail/session sem autenticacao 401. O readiness confirmou acesso ao MySQL.
Sem envio de e-mails ou convites reais e sem alteracao de documentos corporativos.
Fluxos autenticados e teste visual em aparelho mobile continuam dependentes da
sessao e validacao do usuario, nao foram substituidos pelos testes automatizados.
