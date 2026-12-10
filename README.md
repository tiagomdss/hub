# Hub NTL - correio (Nuxt 4 + Nitro + TypeScript)

## Estado atual

Hub com correio Carbonio, calendario, contatos UDM e preferencias por conta no
MySQL. Chat e chamadas sao modulos opcionais, desativados por padrao. Inclui
interface mobile, assinaturas HTML e controles de acessibilidade.

Copie os nomes de variaveis de `.env.example` para sua configuracao privada.
Nunca publique `.env`, credenciais de servico, certificados privados ou dumps.
As credenciais do correio sao fornecidas pelo proprio usuario no login.

```sh
npm ci --legacy-peer-deps
npm run typecheck
npm test
npm run dev
```

Para producao, use `npm run build` e `node .output/server/index.mjs`, com as
variaveis de ambiente injetadas pelo servidor e HTTPS no proxy reverso. O
piloto externo usa origem HTTPS fixa e restricao a contas ativas do diretorio;
nao substitui a homologacao de producao. Keycloak ainda nao esta integrado ao
login do Hub. Sessoes ficam na memoria de uma instancia e expiram ao reiniciar.
Configuracao de modulos, banco e chat esta detalhada em `docs/`.

## Notas historicas do desenvolvimento

As secoes abaixo registram o escopo original e etapas anteriores do piloto;
algumas limitacoes ja foram implementadas e nao representam o estado atual.

Piloto local separado do prototipo visual. Os demais modulos nao estao expostos.

## Executar

1. Node 22.22.3+ compativel com Nuxt 4.6.1; `npm install --legacy-peer-deps`.
2. Configure `NUXT_CARBONIO_URL` com o hostname HTTPS verificado do Carbonio.
   Opcionalmente `NUXT_CARBONIO_ADDRESS=172.20.10.125` para rotear internamente,
   preservando Host, SNI e verificacao do certificado contra o hostname HTTPS.
3. `npm run dev` (somente 127.0.0.1:8772).
4. Conecte uma caixa expressamente autorizada pelo titular.

Nenhuma credencial de infraestrutura e utilizada automaticamente para abrir caixas.
Nao inserir senha ou token em `.env`, Git, URL ou armazenamento do navegador.

## Escopo e seguranca

- SOAP: AuthRequest, GetFolderRequest, SearchRequest, GetMsgRequest,
  SendMsgRequest e SaveDraftRequest. Escrita apenas no endpoint compose POST,
  com verificacao de Origin, sessao individual e confirmed=true.
- Abrir mensagem usa POST /api/mail/open com Origin e sessao, GetMsg read=1.
  Consultas GET de imagens/conteudo mantem read=0. Nao marca respostas recolhidas.
  O status pode voltar a nao lido pelas acoes da selecao por checkbox.
  GetMsg usa html=1, neuter=1. HTML passa por sanitize-html e iframe
  com sandbox/CSP, sem scripts, formularios, fontes ou CSS externo.
- Imagens CID raster usam rota autenticada limitada a 5 MB. SVG nao permitido.
- Imagens externas HTTPS bloqueadas por padrao; usuario confirma a liberacao
  apenas para a mensagem aberta. Podem expor IP e abertura ao remetente.
- Alternancia entre leitura formatada e texto simples.
- Detalhes de De, Para, Cc, Reply-To, data, pasta, tamanho e Message-ID.
- Anexos listados com nome/tipo/tamanho e download autenticado (ate 25 MB).
  Parte MIME e conferida via SOAP na caixa do usuario antes de obter o arquivo.
  Preview (ate 5 MB) apenas de imagens raster validadas e texto simples.
  PDFs, SVG, Office, HTML e demais formatos nao executam em preview.
  Downloads usam Content-Disposition attachment e application/octet-stream.
  Preview de texto exibe no maximo 200 mil caracteres; download conserva o arquivo.
- Pastas de sistema traduzidas por ID; nomes de pastas personalizadas preservados.
- Navegacao prioriza Caixa de entrada e Enviados; pastas pessoais em arvore,
  busca local, favoritas e ordenacao A-Z. Preferencias apenas durante a sessao.
- Pasta de sistema Chats removida da navegacao; sem mudanca no servidor.
- Organizacao visual nao cria, renomeia ou move pastas no Carbonio.
- Barra de pesquisa no servidor por nome/e-mail (De e Para), assunto ou conteudo,
  restrita a pasta selecionada. Painel avancado combina De, Para, assunto,
  conteudo, datas, nao lidos e anexos. Enter ou lupa aplica; Limpar restaura a
  listagem. Paginacao conserva os filtros. Cada entrada literal tem limite de
  200 caracteres. Data final (Antes de) exclusiva; intervalo validado no servidor.
- Editor de texto simples: escrever, responder, responder a todos e encaminhar.
  Janela minimizavel/expansivel, preservada ao navegar entre mensagens.
- Envio real exige clique em Enviar e confirmacao de conta/destinatarios/assunto.
  Sem envio de teste executado pelo agente. Integracao de envio/rascunho pendente
  de homologacao real autorizada com o Carbonio instalado.
- Rascunhos gravados apenas pelo botao Salvar rascunho; sem autosave remoto.
  Reabrir rascunhos em outra sessao ainda nao implementado.
- Ate 10 arquivos locais / 10 MB; upload ao Carbonio apenas ao enviar ou salvar.
  Encaminhamentos referenciam anexos originais depois de validar acesso a mensagem.
- Idempotencia na sessao local e suid no envio; sem retry automatico. Resultado
  incerto bloqueia repeticao, exigindo conferir Enviados/Rascunhos.
- Assinatura: botao no topo abre configuracoes da conta Carbonio, usando
  GetSignatures/GetPrefs. Criacao/edicao de texto e padroes de novas mensagens e
  respostas usam CreateSignature/ModifySignature/ModifyPrefs apenas ao salvar.
  Nenhuma assinatura ou preferencia foi gravada nos testes do agente.
  HTML existente nao e sobrescrito: edicao gera copia de texto com novo ID.
  Editor insere assinatura acima da citacao e preserva texto alterado pelo usuario.
  Imagens/logotipos e formatacao rica ainda nao sao enviados na assinatura.
- Gerenciamento explicito via MsgActionRequest: lida/nao lida, favorito,
  mover, lixeira, spam/nao spam. Ate 30 IDs, confirmacao, Origin e sessao.
  Nao ha exclusao permanente. Arquivar depende de pasta existente.
  Resultado incerto nao e repetido automaticamente; recarregue e confira.
  Selecao em lote apenas no modo individual; conversas tem acoes por resposta.
  Nenhuma mutacao real de mensagens foi feita nos testes do agente.
- Token de usuario em memoria no servidor; cookie opaco HttpOnly / SameSite Strict.
- HTTPS upstream obrigatorio com verificacao de certificado; redirecionamentos bloqueados.
- Autenticacao cria uma sessao no Carbonio e pode gerar registros de acesso normais.
- Logout descarta a sessao local. Token remoto expira segundo a politica do Carbonio.
- TTL local de no maximo uma hora, limitado pela validade informada pelo upstream.
- Respostas de erro nao incluem corpo SOAP, tokens ou credenciais.
- Sem cache persistente de mensagens. `Cache-Control: no-store` nas APIs.
- Mutacoes de sessao verificam Origin; tentativas de login limitadas no piloto local.

Este piloto NAO esta pronto para publicacao: faltam SSO/delegacao homologada,
armazenamento de sessao para multiplas instancias, limites por identidade/IP,
auditoria, testes reais autorizados e revisao de seguranca. Nao expor na rede.
Nao desabilitar TLS nem usar token administrativo como atalho.

## Verificacao

Pastas: Organizar pastas inclui criar pastas/subpastas e renomear pastas pessoais.
Nao aceita excluir, esvaziar, mover ou alterar compartilhamentos. Pastas de sistema
ficam protegidas. Confirma nome atual e destino antes de gravar, limita corpo e
operacoes por sessao e bloqueia repeticao quando o resultado e incerto.
Nenhuma pasta real foi criada/renomeada nos testes do agente.

Diretorio corporativo futuro: server/types/contact-provider.ts define o contrato
CorporateContactProvider, com identidade issuer/subject proveniente de uma sessao
SSO validada. Ainda NAO ha conector LDAP, bind, consulta LDAP ou login Keycloak.
Ao implementar: validar emissor/audiencia da sessao, aplicar escopo de empresa e
ACL no backend, bind somente leitura, retornar apenas nome/email, cache curto
por identidade/empresa e deduplicar junto dos contatos pessoais. Nunca baixar
todo o LDAP para o navegador nem aceitar subject/tenant enviados pelo cliente.

Destinatarios: Para/Cc/Cco consultam AutoCompleteRequest com o token da propria
conta (contatos e diretorio permitido). Minimo 2 caracteres, debounce 300 ms,
cancelamento de consultas antigas, ate 8 sugestoes e limite de 60 consultas/minuto
por sessao. Nenhuma persistencia local de contatos. Teclado: setas, Enter e Escape.
Enderecos manuais seguem disponiveis e continuam validados antes de gravar/enviar.

Rascunhos: clicar na pasta de sistema Rascunhos abre o editor com o ID existente,
Para/Cc/Cco e anexos referenciados no servidor. Nao reinsere assinatura automatica.
O endpoint de leitura nao marca como lido e valida a flag de rascunho. Antes de
atualizar/enviar um draftId, o backend confirma novamente que e um rascunho.
Editor inclui imagens, tabelas e estilos inline seguros. Imagens CID usam a rota
autenticada apenas na edicao e voltam ao CID na serializacao de envio/rascunho.
Scripts, formularios e estilos executaveis continuam removidos. Fidelidade de
layouts externos complexos precisa de validacao; nao promete equivalencia pixel a pixel.
Autosave aguarda 15 segundos de edicao; anexos locais exigem salvar.
Gravacao e reabertura reais validadas em 2026-10-16 com o rascunho autorizado
TESTE HUB NTL. Nenhum envio foi confirmado durante esse teste.

Configuracoes > Aparencia permite agrupar mensagens por conversa. A preferencia
fica no navegador; SearchRequest usa types=conversation e SearchConvRequest lista
as respostas com paginacao, sem marcar leitura. Nao agrupa pelo assunto no cliente.
Abrir uma conversa inclui mensagens de outras pastas da mesma conta.

Editor HTML com negrito, italico, sublinhado, listas, links e desfazer/refazer.
Envio e rascunhos incluem multipart/alternative com HTML sanitizado e texto simples.
Scripts, formularios e estilos executaveis sao removidos do HTML de composicao.
Imagens raster incorporadas e tabelas sao suportadas; o envio real de imagens
incorporadas ainda precisa de validacao controlada.
Leitura HTML continua isolada; imagens externas carregam por padrao, com opcao
de bloqueio nas preferencias de privacidade.
Nenhum envio real foi executado durante a validacao do editor.

Atualizacao automatica consulta a caixa a cada 30 segundos enquanto a aba esta
visivel, com pausa durante selecao e operacoes. Notificacoes dependem de permissao
explicita do navegador. Configuracoes incluem assinaturas HTML, ferias e filtros.
Ferias e filtros usam controle de versao e confirmacao; nao foram ativados na
conta durante a validacao. Arrastar mensagens para pastas e acoes rapidas usam
os mesmos endpoints autenticados e confirmacao antes de alterar mensagens.

`npm test`, `npm run typecheck`, `npm run build`.

Consultado via SSH somente leitura: mail.srv.ntl.com.br; carbonio-webui
4.5.14-1noble; carbonio-appserver-conf 4.27.13-1noble (2026-10-16).
Versoes de componentes nao equivalem ao numero global da distribuicao.
Certificado servido: *.ntl.com.br e ntl.com.br. mail.srv.ntl.com.br nao e coberto.
Endpoint https://imap.ntl.com.br/service/soap respondeu HTTP 422 sem autenticacao
em teste no proprio servidor, com TLS validado e resolucao local para 127.0.0.1.
O mesmo hostname expira via DNS deste PC, mas com resolucao apenas da requisicao
para 172.20.10.125 respondeu HTTP 422, tambem com TLS validado. A opcao de endereco
interno evita alterar DNS ou certificados. Nenhuma caixa foi aberta.
