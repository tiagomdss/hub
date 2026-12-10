# Beta no DC

Publicado em https://beta.ntl.com.br, com Deployment `beta` e Service
`beta-service.srv.svc.cluster.local:80`, namespace `srv`, worker `.23`.
O proxy NPM 156 usa o certificado NTL 81 e HTTPS obrigatorio; o proxy do
Nextcloud `hub.ntl.com.br` permanece intacto. Configuracao anterior do beta
salva no volume do NPM em `/data/beta-deploy-20261022/host156-before.json`.

MySQL: `mysql-storage` (hostAlias para `172.20.10.51`), porta 3306,
banco `hub_ntl`, usuario exclusivo de aplicacao e TLS com cadeia e identidade
verificadas. CA montada em `/run/beta-trust/mysql-ca.pem`.
UDM: CA em `/run/beta-trust/ucs-ca.pem`. Credenciais somente nos Secrets.

Recursos de configuracao: `beta-config`, `beta-private`, `beta-trust`.
Login por e-mail e senha e individual pelo Carbonio, para qualquer dominio
hospedado nele, sem exigir cadastro no diretorio. Apenas o SSO exige conta
ativa no ID NTL/LDAP;
Keycloak possui uma opcao adicional de entrada, documentada em
`keycloak-login.md`, sem substituir LDAP/IMAP/SMTP ou o login direto.
Chat, chamadas, Arquivos e PST permanecem
desativados por padrao, sem apagar os modulos. Os flags sao
`NUXT_PUBLIC_MODULES_CHAT`, `NUXT_PUBLIC_MODULES_CALLS`,
`NUXT_PUBLIC_MODULES_FILES` e `NUXT_PUBLIC_MODULES_PST`.
O flag de Arquivos tambem bloqueia `/api/files`, `/api/office-local` e o agente
de processamento SMB. Nao montar SMB nem iniciar Collabora nesta entrega.
O titulo e a marca principal da interface usam Beta. Identificadores internos
historicos e o nome do banco foram preservados para evitar migracoes desnecessarias.

As orientacoes abaixo descrevem o procedimento original; para o beta publicado,
substituir referencias antigas `hub-ntl*` pelos nomes `beta*` acima.

O manifesto `deploy/kubernetes.yaml` cria apenas `hub-ntl` e
`hub-ntl-service` no namespace `srv`, fixados no worker `k8s-worker-003`.
Nao substitui Nextcloud, o portal existente, GitLab ou seus volumes.

## Antes de aplicar

- Construir `Dockerfile` em Linux fora do worker de execucao.
- Importar a imagem no containerd do .23 e substituir a referencia de imagem
  do manifesto. A politica Never impede baixar outra versao por engano.
- Criar banco e usuario exclusivos no MySQL do storage. Aplicar migracoes
  conforme o escopo instalado, com conta administrativa temporaria e backup.
- Importar as preferencias locais somente para um banco novo e vazio, apos
  backup consistente. Nunca importar dumps sobre bancos de outros sistemas.
- Criar `hub-ntl-config`, `hub-ntl-private` e `hub-ntl-trust`. Nao incluir
  valores privados no Git nem em argumentos de linha de comando.
- Confirmar dominio e proxy HTTPS antes de definir a origem publica. Nao
  substituir um host existente sem autorizacao especifica.

## Configuracao

`hub-ntl-config`: URL Carbonio, rota interna opcional, host/porta/nome MySQL,
origem publica, restricao LDAP, URL UDM e caminho de CA
`NUXT_UDM_CA_FILE=/run/hub-trust/ucs-ca.pem`. Manter chat e chamadas false.

`hub-ntl-private`: usuario e senha MySQL, usuario e senha UDM. A conta MySQL
de execucao usa somente SELECT, INSERT, UPDATE e DELETE no banco do Hub.

`hub-ntl-trust`: certificado publico da CA do UCS como `ucs-ca.pem`; nunca
adicionar chave privada. TLS upstream continua sendo verificado.

Se o MySQL nao oferecer TLS, restringir a rede de origem e resolver a protecao
do transporte antes de considerar a instalacao pronta para producao.

## Validacao e reversao

Os probes GET `/api/health/live` e `/api/health/ready` retornam apenas estado
generico. Readiness verifica uma consulta MySQL; falha nao reinicia o pod.
Conferir rollout, endpoints, localizacao no .23 e respostas 401 sem sessao.

Sessoes ficam na memoria: recriar o pod exige novo login. Usar uma replica
ate implementar armazenamento compartilhado de sessoes.

Reversao de uma atualizacao: `kubectl rollout undo deployment/hub-ntl -n srv`,
desde que a imagem anterior continue importada. ConfigMaps e Secrets precisam
de backups privados proprios. Nao remover banco, PVCs ou outros aplicativos.
