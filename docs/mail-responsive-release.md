# Correio responsivo e movimento

- Acima de 1360 px: painel de pastas, lista e leitura; divisores continuam ajustaveis.
- Ate 1360 px: pastas abrem sob demanda, liberando espaco para lista e leitura.
- Ate 1000 px: abrir a mensagem substitui a lista; Voltar retorna a caixa.
- Celular: navegacao inferior preservada e acoes com alvos de pelo menos 44 px.
- Movimento: entrada da mensagem, itens da lista, pastas e controles com transicoes curtas.
- Reduzir movimento do sistema e da conta continuam respeitados; nenhum conteudo depende de uma animacao para ficar visivel.
- Migracao 012 restaura uma unica vez o campo animations das preferencias de correio, preserva uma copia das linhas modificadas e incrementa a versao para invalidar caches. Nao altera preferencias de acessibilidade. Pode-se desligar as animacoes novamente depois.
- Arrastar uma conversa resolve ate 30 mensagens apenas na pasta de origem. Conversas maiores sao recusadas sem movimentacao parcial. Todas as movimentacoes continuam exigindo confirmacao.
- No celular e por teclado, o botao Mover e uma alternativa ao arrastar nativo do navegador.

## Validacao e limites

Executar testes, typecheck e build antes da publicacao. Confirmar visualmente com contas agrupadas e nao agrupadas, temas claro/escuro e reduzir movimento. Nao usar e-mails reais para testar exclusao ou movimentacao sem autorizacao especifica.

## Reversao

Reverter apenas a imagem do Deployment beta para a imagem anterior. A migracao nao exclui preferencias ou mensagens. Para reverter preferencias, comparar a versao atual com a versao salva + 1 e restaurar somente as linhas que nao foram editadas depois, incrementando novamente a versao. Nunca restaurar toda a tabela de preferencias.
