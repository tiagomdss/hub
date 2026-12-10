# Apps externos por perfil: piloto de homologação

O menu de nove pontos pode incluir atalhos para sistemas de outro endereço. O catálogo chega do servidor **depois do login**, já filtrado pela conta. Não é preciso alterar o LDAP, o banco de dados nem os aplicativos nativos. O piloto começa desligado, sem conta e sem destino.

## Cadastrar um primeiro sistema

1. Confirme com o responsável pelo piloto o **e-mail completo e canônico da sessão do Hub** e o endereço HTTPS fixo da página inicial do aplicativo. Não use nome de exibição, login sem domínio, curinga nem apenas o domínio. Ser administrador no LDAP não habilita esta função por si só.
2. Na configuração **privada do serviço de homologação**, defina as origens e o catálogo abaixo. Não use variáveis `NUXT_PUBLIC_*`, não versione valores de usuários e não coloque informações confidenciais na URL.
3. Comece em nova aba. Para usar a área central do Hub, confirme com a equipe do sistema que o app aceita incorporação na **origem exata do Hub** e funciona dentro do iframe restrito. O próprio sistema continua responsável pelo login e pelas permissões. Liberar o atalho no Hub não concede acesso no destino.

Exemplo inteiramente fictício (os domínios `.test` não representam os serviços da empresa):

```dotenv
NUXT_HUB_EXTERNAL_APPS_ENABLED=true
NUXT_HUB_EXTERNAL_APPS_ACCOUNTS=piloto@empresa.example.test
NUXT_HUB_EXTERNAL_APPS_ORIGINS=https://catalogo.example.test
NUXT_HUB_EXTERNAL_APPS_CATALOG='[{"id":"catalogo","label":"Catálogo","description":"Consultar o catálogo de teste","url":"https://catalogo.example.test/inicio","mode":"new-tab","icon":"book"}]'
```

Para solicitar abertura interna, mude o `mode` desse item para `embed` e configure `NUXT_HUB_EXTERNAL_APPS_EMBED_ORIGINS=https://catalogo.example.test`. O servidor também precisa conhecer a origem HTTPS canônica do próprio Hub. Se o gateway existente já define `NUXT_PILOT_PUBLIC_ORIGIN`, ela é usada automaticamente: **não altere o gateway, a autenticação nem o LDAP para acomodar um aplicativo**. Sem esse gateway, use a variável privada e independente `NUXT_HUB_EXTERNAL_APPS_HUB_ORIGIN=https://hub.example.test`. Se ambas estiverem configuradas, precisam coincidir.

Sem a origem canônica, sem autorização específica para o destino ou se a origem do app coincidir com a do Hub, o servidor só libera a abertura em nova aba. Ter a origem aprovada no Hub **não** remove uma proibição de iframe do destino. A saída é a nova aba, não um proxy ou a remoção de proteções. Não há detecção automática de bloqueio de iframe.

**Contrato do cadastro:**

- `id`: até 48 caracteres; comece com letra minúscula, use letras minúsculas, números e hífens entre palavras. IDs nativos e duplicados não aparecem.
- `label`: até 70 caracteres. `description`: opcional, até 180. Ambos são texto, não HTML.
- `url`: entrada HTTPS estática, em origem aprovada (protocolo + domínio + porta). Não aceite URLs de redirecionamento, credenciais, parâmetros, fragmentos, tokens nem caminhos dinâmicos. O piloto aceita caminhos simples com letras ASCII, dígitos, hífen, ponto, barra, sublinhado e til. O Hub não busca a URL no servidor nem injeta uma identidade nela.
- `mode`: `new-tab` (padrão) ou `embed`. `icon`: `globe` (padrão), `pen`, `book`, `briefcase` ou `users`.
- `accounts`: lista opcional de e-mails completos **para restringir somente esse aplicativo**. Sem essa chave, vale a lista privada geral. Uma lista vazia não libera ninguém. A conta precisa sempre estar também na lista geral.
- As listas de origens e contas nas variáveis usam vírgulas; as origens não incluem caminho nem curinga. Um item malformado em uma lista de permissão invalida essa lista. Entradas de catálogo inválidas ou com campos desconhecidos são omitidas. Não há cadastro feito pelo navegador.

## Verificação antes de habilitar

Depois de aplicar o ambiente **na homologação**, teste com uma conta permitida e outra não permitida. A segunda não deve ver nenhum item restrito, inclusive por link direto. Confira o acesso pelo menu, o retorno ao Correio e o comportamento da nova aba se o destino bloquear incorporação. No navegador, abra como usuário comum, não apenas como administrador. Teste também o logout e a troca de usuário no mesmo navegador.

A API `GET /api/hub/external-apps` responde `401` sem sessão, `{"apps":[]}` para uma sessão não habilitada e apenas as entradas liberadas para a conta elegível. A consulta `?id=<id>` revalida a sessão e a permissão, com `404` tanto para um ID desconhecido quanto para um item não liberado. Nenhuma dessas respostas contém a lista de contas.

**Desativar:** defina `NUXT_HUB_EXTERNAL_APPS_ENABLED=false` e reaplique o ambiente ao serviço conforme seu processo normal. Novas consultas deixam de listar e abrir os aplicativos; isso não encerra sessões nem revoga acessos em abas já abertas do sistema externo.
