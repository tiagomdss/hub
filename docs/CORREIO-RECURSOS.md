# Recursos adicionais do correio

## Contatos pessoais

Contatos com qualquer endereco @ntl.com.br (principal ou secundario) aparecem
apenas no grupo Contatos do ID NTL, como somente leitura. Os demais ficam em
Contatos de e-mail. A classificacao nao copia registros para LDAP; a fonte desta
etapa continua sendo a conta de e-mail, informada na interface.

Aplicativo Contatos na lateral do Hub, em /#contatos. Busca paginada de 50 itens na pasta pessoal padrao
(ID 7), criacao e edicao de nome, e-mail, celular e empresa. Nao modifica LDAP,
GAL, grupos nem pastas compartilhadas. Demais atributos do contato sao mantidos
na edicao (replace=0). A versao lida e conferida antes da gravacao; isso nao
constitui uma transacao atomica contra clientes concorrentes.

Gravacoes exigem confirmacao, origem valida, sessao individual e identificador
de operacao. Resultado incerto bloqueia repeticao ate atualizar a lista.
Criacao/edicao reais ainda precisam de homologacao controlada.

## Modelos

Dentro do editor, expandir Modelos de mensagem. Ate 20 modelos por conta neste
navegador, em localStorage. Persistem assunto e texto simples, incluindo texto
citado e assinatura que esteja na mensagem. Nao guardam anexos nem HTML.
Inserir acrescenta o texto no inicio, preservando o corpo; o assunto so e
aplicado se estiver vazio. Nenhum envio e realizado ao inserir um modelo.
Nao ha sincronizacao entre dispositivos, criptografia local ou exportacao.
Nao armazenar segredos em modelos num computador compartilhado.

## Armazenamento

GetInfoRequest (sections=mbox,attrs), apenas com token da propria conta.
Exibe uso, limite e percentual quando fornecidos. Ausencia de limite e diferente
de quota zero (sem limite definido). Atualizacao manual, sem sondagem constante.
O consumo foi exibido no navegador em 2026-10-16; o limite pode nao ser exposto
pela configuracao do servidor.

Referencias:
- https://docs.zextras.com/apidoc/api-reference/zimbraAccount/GetInfo.html
- https://docs.zextras.com/apidoc/api-reference/zimbraMail/CreateContact.html
- https://docs.zextras.com/apidoc/api-reference/zimbraMail/ModifyContact.html
