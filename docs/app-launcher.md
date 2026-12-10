# Aplicativos no Hub NTL

A grade de nove pontos no cabeçalho troca a área de trabalho inteira. Pastas, buscas e painéis internos continuam no aplicativo a que pertencem; a grade não é um segundo menu do Correio. Com a grade aberta, Tab ou as setas navegam, Enter ativa e Esc fecha.

Para acrescentar um aplicativo integrado:

1. Cadastre a opção em `shared/hub-apps.ts`: identificador, nome, hash estável e traçado SVG de 24 × 24. A marca e a navegação acessível são compartilhadas.
2. Inclua a disponibilidade em `shared/hub-modules.ts`; módulos opcionais começam desativados. A disponibilidade do menu não substitui autenticação nem autorização no servidor.
3. Adicione em `app/app.vue` o conteúdo independente da área de trabalho. Prefira um componente carregado sob demanda e só inicie buscas ou conexões quando necessárias.
4. Teste com o módulo habilitado e desabilitado, pelo menu, pelo endereço direto e pelo histórico. Os hashes anteriores continuam válidos.

Não coloque endereços externos ou credenciais nesse catálogo. As escolhas de visualização do Correio continuam nas preferências da conta.
