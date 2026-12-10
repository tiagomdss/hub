# Correio: fechamento da etapa local

Keycloak e diretorio LDAP ficam para uma etapa posterior. O piloto continua
restrito a localhost; build bem-sucedido nao significa publicacao ou homologacao.

## Verificado

- Testes automatizados de destinatarios, anexos, HTML, busca, operacoes e preferencias.
- Gravacao e reabertura do rascunho autorizado TESTE HUB NTL em 2026-10-16.
- Nenhum envio real confirmado nessa validacao.

## Roteiro ponta a ponta pendente

Usar somente mensagens de teste identificadas; nunca mensagens existentes.
Antes de repetir um envio incerto, conferir Enviados e a caixa de destino.

- Confirmar destinatario, enviar TESTE HUB NTL e conferir recebimento e Enviados.
- Responder e responder a todos, conferindo destinatarios e ausencia de duplicatas.
- Encaminhar teste com anexo e conferir nome, tamanho e conteudo no destino.
- Enviar imagem incorporada e tabela; conferir recebimento e reabertura de rascunho.
- Cancelar modal de movimentacao: confirmar que a mensagem permanece na origem.
- Mover teste para pasta e lixeira; recuperar o teste sem exclusao permanente.
- Verificar assinatura HTML em nova mensagem e resposta sem mudar os padroes existentes.
- Validar ferias e filtros em conta de homologacao, com leitura anterior e restauracao
  dos valores originais; nao ativar em conta operacional sem aprovacao especifica.
- Conferir teclado, temas e telas de 390, 768 e 1440 pixels no navegador.
- Medir busca e paginacao com caixa grande; registrar tempos, nao presumir desempenho.

## Antes de producao

- Implementar e validar armazenamento de sessoes compartilhado entre replicas.
- Configurar segredos, observabilidade sem conteudo de mensagens e alertas.
- Definir hospedagem, TLS e limites do proxy para anexos.
- Concluir o roteiro acima e registrar resultados antes de liberar para usuarios.

As alteracoes de imagens bloqueiam URLs literais locais/privadas conhecidas,
mas nao equivalem a protecao contra rastreamento: imagens externas sao carregadas
pelo navegador e podem informar ao remetente que a mensagem foi aberta.
O bloqueio de imagens externas permanece disponivel nas preferencias.
