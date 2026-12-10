# Entrada corporativa adicional - Beta

O login direto do correio continua disponivel. LDAP, IMAP, SMTP, senhas,
contas, Roundcube, Outlook, GitLab e Nextcloud nao sao reconfigurados.
Nao houve reinicio do Carbonio para ativar a chave adicional.

O formulario E-mail da caixa postal aceita contas validas de qualquer dominio
hospedado no Carbonio, inclusive contas sem cadastro no ID NTL. Somente o
Carbonio valida a senha; GetInfo confirma o endereco canonico da caixa.
Nao ha consulta ao UDM nesse login. Permissoes sobre o diretorio corporativo
continuam independentes: uma conta externa nao recebe acesso ao ID NTL.

## Fluxo

1. O usuario aciona Entrar com a conta NTL no Beta.
2. O backend cria transacao de cinco minutos, vinculada ao navegador por
   cookie HttpOnly, SameSite=Lax e Secure em HTTPS, com state, PKCE S256 e nonce.
3. O Keycloak autentica no realm ucs. O cliente confidencial exclusivo e
   beta-mail; grants por senha, fluxo implicito e service accounts nao sao usados.
4. O callback troca o code no backend e valida issuer, audience, assinatura,
   nonce, state e PKCE usando openid-client. UserInfo deve ter o mesmo sub.
5. O username deve corresponder a exatamente uma conta ativa do UDM. Se houver
   email no UserInfo, deve coincidir com o email do diretorio. Nenhum email
   fornecido por parametro de URL escolhe a caixa a abrir.
6. Dominios corporativos preparados: ntl.com.br, neeo.com.br e ativaar.com.br.
   O backend
   gera HMAC de uso imediato, obtem o token Carbonio, confere GetInfo e cria
   a mesma sessao HttpOnly ja usada pelo correio. Tokens ficam em memoria,
   nunca no localStorage ou no navegador. Nao ha copia de senha do Keycloak.

O unico redirect cadastrado no cliente e:
`https://beta.ntl.com.br/api/auth/callback`.
Web Origins vazios: nao ha chamadas OIDC do navegador diretamente ao token endpoint.

## Credenciais e configuracao

Secret exclusivo beta-sso-private no namespace srv:
NUXT_SSO_CLIENT_SECRET e NUXT_SSO_MAIL_KEYS (JSON privado dominio/chave).
A chave permite emitir sessoes das caixas do dominio; tratar como credencial
administrativa. Nunca colocar em ConfigMap, public runtimeConfig, Git, tickets
ou logs. A API options revela somente se o recurso esta disponivel.

Configuracoes nao privadas: NUXT_SSO_ENABLED, NUXT_SSO_ISSUER,
NUXT_SSO_ORIGIN e NUXT_SSO_CLIENT_ID. SSO e desativado por padrao no codigo
e no desenvolvimento local. Nao adicionar callback localhost ao cliente de
producao: usar cliente e chaves separados caso isso venha a ser necessario.

## Saida e disponibilidade

Sair no Beta encerra sua sessao local como antes. Nao encerra automaticamente
o SSO nem as sessoes dos outros aplicativos. Backchannel logout global ainda
nao esta implementado nesta opcao adicional. A sessao do correio continua
limitada a uma hora. Usar uma unica replica enquanto as transacoes e sessoes
forem em memoria; um rollout exige novo login e reinicia logins em andamento.

Se Keycloak estiver indisponivel, o formulario de senha continua funcional.
Cancelar um login ou falhar no callback retorna mensagem generica, sem trocar
ou encerrar uma sessao de correio ja existente.

## Verificacoes e reversao

- Testes de identidade unica, dominio, email divergente, PKCE/nonce/state,
  expiracao, vinculo ao navegador, replay e HMAC em tests/sso.test.ts.
- Preauth real validado com a conta Tiago e token de teste de ate 60 segundos:
  GetInfo coincidiu e EndSession encerrou somente o token de teste; nenhum
  conteudo de mensagem foi consultado. Os parametros LDAP permaneceram iguais.
- Confirmar o primeiro login interativo pelo Keycloak com o usuario antes de
  considerar a validacao ponta a ponta concluida. Nao enviar mensagens de teste
  para terceiros automaticamente.
- Desativar NUXT_SSO_ENABLED e fazer rollout apenas do Beta restaura a tela
  anterior. Isso nao altera LDAP/IMAP/SMTP nem a senha de nenhuma pessoa.
- Snapshot administrativo anterior da configuracao do dominio no servidor
  Carbonio: /root/beta-sso-before-20261024.json (root, modo 0600).
  Nao rotacionar/remover a chave durante uma recuperacao sem conferir se outros
  clientes passaram a utiliza-la. Nao excluir Secrets como forma de rollback.

Referencias:
https://docs.zextras.com/apidoc/api-reference/zimbraAccount/Auth.html
https://github.com/panva/openid-client

Publicacao em 24/10/2026: imagem beta:b4d79fe no worker .23, readiness 200.
216 testes passaram, um teste de fixture PST desabilitado por ausencia de arquivo,
typecheck Node 24 e build Linux aprovados. Testes HTTP comprovaram cookie seguro,
PKCE S256, protecao de origem, limpeza da transacao e falha de callback sem sessao.
O botao foi conferido no navegador e abriu o Keycloak oficial com client beta-mail.
Primeiro retorno interativo autenticado ainda aguardando o usuario.

Atualizacao 24/10/2026: beta:9086532 separa explicitamente os dois caminhos.
SSO exige identidade ativa UDM e dominio corporativo preparado; senha aceita
qualquer caixa Carbonio e usa o endereco canonico de GetInfo. A tentativa
externa synalplast@synalplast.com.br foi coberta por teste simulado, sem
solicitar ou tentar sua senha real. 220 testes passaram, um fixture PST ficou
desabilitado, typecheck e build aprovados; rollout e protecoes SSO revalidados.
Chaves adicionais de neeo.com.br e ativaar.com.br foram preparadas sem mudar
os parametros de autenticacao existentes, com snapshot administrativo privado.
