# Hub NTL: próxima versão

O topo pertence ao Hub: marca NTL, seletor de aplicativos, aplicativo ativo e conta.
A área de trabalho pertence ao aplicativo. Correio, Calendário e Contatos mantêm
seus controles e sua navegação; não há dependência do layout de Correio nos outros
módulos. A troca de aplicativo não precisa baixar toda a interface de novo.

## Novos aplicativos

- Registre nome, ícone, endereço e disponibilidade no catálogo do seletor.
- Para módulos grandes, carregue código e dados só quando forem abertos. Teste
  também acesso direto ao endereço e navegação do histórico.
- Controle visibilidade conforme módulos habilitados; a autorização de cada
  operação continua no servidor. Não introduza credenciais, URL livre, iframe
  obrigatório ou uma nova conta só para o seletor.
- Se for um serviço independente, a próxima etapa é integrar identidade e
  permissões com o ID NTL, com homologação própria antes de promover o acesso.

## Validação do correio

- Teste o layout em 1280×720 e 1366×768 (100% e 125% de zoom); abaixo disso, o
  leitor pode ocupar o lugar da lista, sem perder o acesso às pastas.
- Teste janela, densidade compacta e agrupamento separadamente e combinados. Não
  redefina as preferências salvas nem altere a estrutura do MySQL para este layout.
- Use uma caixa fictícia grande e compare, antes/depois, o número de requisições e
  o p50/p95 do tempo de abrir mensagem, trocar pasta e pesquisar. Teste leitura
  fria e repetida, mudanças de pasta em sequência e mensagens agrupadas.
- O rodapé deve usar a unidade correta: mensagem ou conversa. Quando não há
  total confirmado pelo servidor para a seleção atual, mostre só o intervalo.
- Verifique a assinatura padrão de mensagens novas e de respostas, troca só no
  e-mail atual e rascunhos reabertos sem reinserção.
- Para homologar a assinatura, use os mesmos dados fictícios no gerador e
  compare a prévia com os dois caminhos de entrada: colar o conteúdo rico e
  salvar o HTML nas preferências da conta. Confira a escrita, o rascunho
  reaberto e o e-mail recebido. Guias de tabela exclusivas de um editor
  não contam como bordas da mensagem.
- Em telas estreitas, confira que uma assinatura longa não encobre o rodapé
  da escrita e que abrir modelos ou formatação extra não reduz permanentemente
  a área de digitação. Um modelo deve inserir o texto sem duplicar a assinatura.
- Em **Escrever**, o modo integrado usa a área inteira do Correio, sem a lista
  de mensagens. Ao fechar, a lista e o estado de leitura retornam. A preferência
  **Janela** continua abrindo um editor flutuante, com a caixa ao fundo.

### Regressão da assinatura no beta

- Teste com o formato atual do gerador: tabela de apresentação de até 560 px,
  faixa de 4 px à esquerda e divisor de 1 px na célula do logotipo. O navegador
  pode reescrever as bordas em três propriedades CSS agrupadas; valide que
  ambas sobrevivem a importar/colar, salvar, reabrir e gerar a mensagem.
- Use a mesma ficha fictícia em todas as etapas. Uma assinatura salva antes
  da correção, já sem as bordas no conteúdo gravado, deve ser reimportada do
  HTML original. Não altere históricos nem rascunhos para tentar recuperá-la.
- Se o serviço de pastas falhar, a lista de mensagens ainda deve carregar.
  O botão Atualizar deve repetir a consulta às pastas além da lista.
