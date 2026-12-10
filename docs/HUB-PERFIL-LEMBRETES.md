# Perfil e lembretes do Hub

## Lembretes

Componente global montado enquanto a sessao esta conectada, independente do app.
Consulta eventos dos proximos 31 dias a cada 2 minutos; verifica o cache a cada
15 segundos e ao retornar a aba. Usa o nextAlarm da ocorrencia quando informado
pelo servidor. Se ha alarme configurado mas sem horario retornado, nao inventa
um disparo. Sem alarme configurado, usa a antecedencia local (padrao: 10 minutos),
exceto eventos de dia inteiro. Cancelados e recusados nao geram alertas.

Popup persistente com fechar, adiar por 5 minutos e abrir calendario. Ate tres
alertas por vez; os demais ficam na fila. Deduplicacao e adiamento locais por
conta, guardando somente identificador e prazos, nao titulo ou participantes.
Nao modifica alarmes, nao envia e-mails e nao confirma presenca no servidor.

Notificacao do sistema exige ativacao explicita e permissao do navegador.
Nenhuma garantia com navegador fechado, computador suspenso, rede indisponivel,
grandes periodos de throttling ou eventos fora da janela consultada. Multiplas
abas podem disputar o armazenamento local; nao equivale a push ou fila central.
Ainda precisa de teste real com compromisso futuro e computador em uso.

## Perfil e configuracoes

O cabecalho consulta GetInfo da propria conta. Usa displayName ou givenName/sn;
sem esses atributos, usa a parte local do login. Aceita jpegPhoto apenas se
exposta pelo servidor e com assinatura JPEG/PNG; do contrario, usa iniciais.
NAO ha conexao direta LDAP, endpoint do LDAP Manager nem credencial de admin.
Foto existente somente no LDAP continua dependendo dessa integracao.

Menu do perfil: Configuracoes do Hub e Sair. Configuracoes organizadas por app;
Correio incorpora as configuracoes anteriores; Calendario controla lembretes;
Aparencia compartilha tema entre aplicativos. Preferencias de lembretes sao
locais ao navegador e nao modificam o calendario do servidor.
