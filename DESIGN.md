# Design do Hub

O Hub deve ser legível, previsível e utilizável com mouse, toque e teclado. Preserve a identidade atual antes de criar variantes.

- Use os componentes Nuxt UI e os tokens do tema. Use Lucide para novas ações; ícones sem texto precisam de nome acessível.
- Reserve 44 × 44 px para ações de toque. Não esconda ações essenciais atrás de hover: ofereça foco no desktop e acesso visível no celular.
- Priorize título, conteúdo e ação principal nessa ordem. Use ao menos 12 px para textos auxiliares e preserve contraste nos temas claro e escuro.
- Permita quebra de linha em rótulos, nomes e endereços longos. Preserve o tamanho dos ícones e evite rolagem horizontal na página.
- Mostre seleção com mais de um sinal: contraste, peso ou indicador e estado acessível. No calendário, hoje e dia selecionado devem ser distinguíveis.
- Anime apenas a mudança que precisa ser percebida. Não remonte o menu ao trocar conteúdo e respeite Reduzir movimento.
- Antes de publicar, teste Correio, Calendário, Contatos e Configurações a 320, 390, 768 e 1440 px, nos dois temas, com zoom de 200%, teclado, textos longos e estados de erro e carregamento.
