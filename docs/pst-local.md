# Leitor PST local

Acesso: `http://127.0.0.1:8772/#pst` ou icone Arquivo PST na navegacao.
Nao requer login no correio. Selecione uma copia do arquivo pelo botao Abrir PST.

- Leitura em blocos via File/Blob num Web Worker. Sem upload, API, banco ou copia no storage.
- Pastas e subpastas com navegacao Voltar; 40 mensagens por pagina.
- Busca por assunto, remetente e destinatario apenas na pagina visivel, nao no PST inteiro.
- Corpo em texto, com alternativa de extracao textual do HTML. Sem scripts, imagens remotas ou HTML ativo.
- Download explicito de anexos convencionais ate 25 MB, sem executar ou abrir automaticamente.
- Sem envio, exclusao, edicao, importacao ou alteracao de flags do PST.
- Fechar, atualizar ou trocar de modulo libera o worker. Selecione o arquivo novamente ao retornar.

Dependencia: @hiraokahypertools/pst-extractor 0.5.0-alpha.2 (MIT), versao preliminar.
Arquivos danificados, criptografia nao suportada, objetos OLE e mensagens anexadas podem nao abrir.
Nao ha garantia de desempenho para PSTs de muitos GB: embora a leitura seja em blocos,
a biblioteca mantem indices e objetos visitados em memoria. Testar primeiro com uma copia.

Validacao: `npm run typecheck`, `node --experimental-strip-types --test tests/pst-local.test.ts`.
Para integracao com fixture publico, definir PST_TEST_FILE com caminho local de um PST
do repositorio oficial HiraokaHyperTools/pst-extractor antes do teste. Nao usar PST corporativo em CI.
