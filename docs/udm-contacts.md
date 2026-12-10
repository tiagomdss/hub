# Contatos corporativos via ID NTL / UDM

O grupo Contatos do ID NTL usa a API UDM diretamente, somente com GET.
Contatos pessoais permanecem no Carbonio. O autocomplete combina as fontes
quando o UDM esta configurado e remove emails duplicados.

Configuracao privada no backend: NUXT_UDM_URL, NUXT_UDM_USERNAME,
NUXT_UDM_PASSWORD, NUXT_UDM_CA_FILE e NUXT_UDM_POSITION (opcional).
Usar o endpoint HTTPS e a CA do ID NTL. Nunca desativar verificacao TLS.
Uma conta exclusiva com ACL de leitura e preferivel a reutilizar administrador.
Nao copiar credenciais de producao sem autorizacao explicita do responsavel.
Contas de correio autorizadas a consultar o diretorio sao limitadas por
NUXT_UDM_ALLOWED_DOMAINS (padrao ntl.com.br,neeo.com.br), alem da sessao valida.
A CA interna e adicionada as autoridades publicas do Node, nao as substitui.

Validacao somente leitura, sem exibir contatos nem segredos:

    node --experimental-strip-types --env-file=.env scripts/verify-udm.mjs

Links HAL sao limitados ao mesmo host e modulo users/user. Ha limites de
tamanho, paginacao, tempo e cache em memoria de 60 segundos. Nenhuma credencial,
senha, CPF, DN, foto ou atributo pessoal extra e devolvido ao navegador.
Campos retornados: UUID nativo, login, nome, email, telefone profissional,
empresa, departamento e cargo. Contatos sao somente leitura.
O parametro properties e repetido para cada campo permitido, de acordo com o
OpenAPI da instalacao. Fotos e dados pessoais extras nao sao solicitados.
Os parametros limit/page nao sao enviados: o OpenAPI local os marca como
Broken/Experimental. Links HAL, quando retornados, continuam validados.

UUID vem de object.uuid, nao de email/login/DN. Quando ausente, o objeto nao e
usado como identidade estavel. O uso em contatos nao muda os vinculos atuais
das preferencias. A associacao futura ao Keycloak requer validacao de identidade
e migracao explicita, nunca uma uniao automatica por email.
