# Calendario do Hub

Aplicativo separado em /#calendario. Correio em /#correio. Os aplicativos usam
a mesma sessao individual, mas possuem navegacao e interfaces proprias.
O editor de correio permanece montado e oculto ao trocar de aplicativo.

## Implementado

- Calendarios pessoais acessiveis pelo token da conta (pastas numericas).
- SearchRequest appointment com expansao de recorrencias por periodo.
- Mes, semana e dia; filtros por calendario e painel de agenda/detalhes.
- Horarios de Brasilia, America/Sao_Paulo. Limites diarios UTC-03:00, para datas
  desde 2020; nao suporta zonas selecionaveis nem datas anteriores a 2020.
- Consultas de ate 63 dias e ate 1000 resultados; avisa ao atingir paginacao.
- Criacao de compromissos com titulo, descricao, local, link HTTPS de reuniao,
  participantes, dia inteiro, lembrete e repeticao diaria/semanal (ate 52 vezes).
- Confirmacao antes de gravar, com destinatarios dos convites explicitos.
- Detalhes mostram organizador e status de cada participante (aguardando,
  confirmado, recusado ou provisorio), conforme informado pelo servidor.
- Convidados podem aceitar, recusar ou responder como provisorio em eventos
  pessoais sem recorrencia. Resposta exige confirmacao, sessao, verificacao de
  versao e idempotencia; resultado incerto bloqueia novas tentativas.
- Convites solicitam RSVP. O HTML orienta responder pelo aplicativo de calendario;
  nao ha links publicos que alterem presenca sem autenticacao.
- Edicao limitada a eventos simples do proprio organizador criados pelo Hub,
  sem recorrencia, HTML, anexos ou recursos especiais. Participantes e calendario
  ficam bloqueados durante a edicao; eventos nao suportados ficam somente leitura.
- Validacao de versao e identificador de operacao para evitar sobrescrita
  concorrente e repeticao de gravacoes com resultado incerto.
- Lembretes enquanto o Hub estiver aberto, com adiamento e notificacoes do
  navegador opcionais. Meu Dia resume a agenda ao entrar.

## Validacao

Testes automatizados cobrem validacao e montagem das requisicoes. Gravacoes
reais e entrega de convites ainda precisam de homologacao com evento de teste
autorizado. Nao considerar os testes unitarios prova de entrega de e-mails.

## Proximas etapas, ainda nao implementadas

- Homologacao de cancelamento e respostas reais; consulta de disponibilidade.
- Edicao de series recorrentes, mudanca de participantes e criacao de calendarios.
- Calendarios compartilhados (IDs qualificados) e sincronizacao em segundo plano.
- Semana e dia com posicionamento por hora e tratamento visual de sobreposicoes.
- Alertas com o navegador fechado e fusos horarios selecionaveis.

Referencia: https://docs.zextras.com/apidoc/api-reference/zimbraMail/Search.html
