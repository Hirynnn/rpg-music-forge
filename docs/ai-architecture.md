# Arquitetura de IA

## Provedores, chaves e chamadas

O app oferece Google Gemini, Claude e Groq. O renderer não recebe nenhuma chave salva: a tela Configurações a envia ao processo principal por IPC, e `safeStorage` criptografa cada segredo usando o sistema operacional. A chave Google existente permanece em `gemini-key.json`; Claude e Groq são salvos em arquivos separados. Quando o mecanismo seguro não está disponível, a gravação falha com uma mensagem explícita. Erros de geração passam por redação de padrões comuns de chave.

As requisições usam o SDK Google, a Messages API do Claude e o endpoint de chat completions compatível com OpenAI da Groq. O app envia apenas os dados da geração e a chave do provedor selecionado. Modelos e provedor ativo são persistidos nas configurações locais; teste de conexão valida autenticação antes do uso.

## Serviços e prompts

`electron/services/geminiService.ts` concentra prompts e adaptadores dos três provedores. O provedor e modelo são selecionados em Configurações. As operações incluem teste de conexão, análise musical, geração de ficha, talentos, edição de seção e análise de consistência de campanha.

As respostas estruturadas são extraídas e validadas com Zod antes de voltar ao IPC. A ficha gerada é complementada com cálculos determinísticos do motor de regras; talentos passam pela validação local de usos e efeitos de alto impacto.

Se a resposta omitir raça/espécie, classe ou antecedente, o serviço pede ao provedor uma conclusão curta baseada no conceito, nas escolhas e na campanha. Se os campos continuarem vazios, a interface recebe uma orientação explícita para tentar novamente ou preenchê-los no passo de regras, sem salvar uma ficha incompleta.

Na forja, a análise musical e a ficha narrativa são solicitadas em paralelo: a ficha usa a prévia determinística dos metadados, enquanto a análise da IA completa o perfil usado nos talentos e na ficha salva. Talentos são gerados depois da ficha. Erros temporários 500/502/503/504 são repetidos até duas vezes com espera crescente; a interface recebe atualizações de progresso e indica quando o modelo pede nova tentativa.

## Limites

IA requer internet e uma chave válida do provedor selecionado. O comportamento offline permite consultar e editar dados persistidos, mas não gerar nem alterar conteúdo com IA. Modelos podem mudar ou ser descontinuados; a lista do aplicativo deve ser revista antes de releases usando a documentação oficial de [modelos Gemini](https://ai.google.dev/gemini-api/docs/models), [modelos Claude](https://docs.anthropic.com/en/docs/about-claude/models) e [modelos Groq](https://console.groq.com/docs/models).
