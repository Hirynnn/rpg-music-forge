# RPG Music Forge

**Um grimório digital para criar campanhas e personagens de RPG com identidade musical.**

O RPG Music Forge é um aplicativo desktop para Windows que reúne organização de campanhas, criação guiada de personagens de D&D, integração com provedores de IA e fichas exportáveis em PDF.

![Biblioteca do mestre — painel inicial do RPG Music Forge](docs/assets/biblioteca.png)

## Visão geral

- Organize campanhas, mundos, lore, regras, jogadores e personagens.
- Crie personagens com um assistente dividido em etapas: campanha, conceito, regras, música, análise, tom e revisão.
- Use Google Gemini, Claude ou Groq para gerar histórias, interpretar seleções musicais e sugerir talentos homebrew.
- Edite fichas, acompanhe seu histórico e exporte personagens em PDF ou JSON.
- Mantenha campanhas e fichas localmente, com backup e restauração do banco de dados.

## Como funciona

### 1. Crie ou selecione uma campanha

Na **Biblioteca do Mestre**, crie uma campanha ou comece um personagem independente. Campanhas podem conter ambientação, narrativa, regras especiais e entradas de lore. Personagens vinculados recebem esse contexto durante a criação.

### 2. Percorra a Forja de Personagem

O assistente conduz a criação por etapas. Informe o conceito e a história, selecione a edição e o nível de D&D, defina atributos e escolhas de personagem, escolha músicas e artistas, e revise o resumo antes de gerar.

Se raça/espécie, classe ou antecedente ficarem em aberto, a IA pode sugeri-los. O catálogo musical pesquisa artistas e faixas; quando MusicBrainz está indisponível, a busca pode usar o catálogo da Apple como alternativa.

![Assistente guiado da Forja de Personagem](docs/assets/forja-de-personagem.png)

### 3. Configure uma IA

Em **Configurações → Inteligência Artificial**, escolha Google Gemini, Claude ou Groq, selecione um modelo e cole a chave correspondente. Os links oficiais para criar as chaves ficam nessa tela. Use **Testar conexão** antes de salvar.

As chaves são guardadas pelo processo principal do aplicativo, protegidas com `safeStorage` do sistema operacional. Não envie sua chave pelo chat. Para geração, o texto e o contexto necessários à solicitação são enviados ao provedor de IA selecionado; consulte os termos e as políticas desse provedor.

### 4. Revise e exporte a ficha

A geração combina os dados da campanha e do personagem com a interpretação estética das seleções musicais. A análise musical e a narrativa são solicitadas em paralelo; talentos homebrew são criados depois e passam por validações locais. Revise a ficha e os talentos com o mestre antes de usá-los na mesa.

![Ficha de Dudu aberta no aplicativo](docs/assets/ficha-dudu-na-aplicacao.png)

**Exemplo de ficha em PDF:** [Abrir ou baixar a ficha de Dudu](docs/assets/ficha-exemplo-dudu.pdf).

## Executáveis e iniciador no Windows

Na pasta `release`, os arquivos têm funções diferentes:

| Arquivo | Para que serve |
| --- | --- |
| `RPG Music Forge-1.0.0-Setup-x64.exe` | Instalador. Execute uma vez para instalar o aplicativo e criar atalhos. |
| `RPG Music Forge-1.0.0-Portable-x64.exe` | Versão portátil. Execute diretamente, sem instalação. |
| `win-unpacked/RPG Music Forge.exe` | Executável principal dentro da pasta descompactada; mantenha-o junto dos demais arquivos dessa pasta. |

Para iniciar a versão já empacotada no repositório, dê dois cliques em **[Iniciar-RPG-Music-Forge.bat](Iniciar-RPG-Music-Forge.bat)**. O iniciador abre primeiro `release/win-unpacked/RPG Music Forge.exe` e, se essa pasta não existir, procura o executável portátil. Se nenhum pacote estiver presente, use o instalador ou gere um pacote conforme as instruções abaixo.

> **Qual executável abrir?** Para instalar, escolha o arquivo `Setup-x64.exe`. Para usar sem instalar, escolha `Portable-x64.exe`. O `RPG Music Forge.exe` é o aplicativo principal da pasta `win-unpacked`; não copie esse arquivo sozinho para outro local.

Os executáveis deste projeto não têm assinatura Authenticode. O Windows pode exibir um aviso de segurança ao abri-los.

## Desenvolvimento e build

### Requisitos

- Windows 10 ou 11 de 64 bits para os pacotes desta distribuição.
- Node.js 22.12 ou superior e npm para desenvolvimento e build.
- Acesso à internet para baixar dependências, pesquisar músicas e usar APIs de IA.

### Instalar dependências e executar em desenvolvimento

```bash
npm install
npm run dev
```

### Validar e empacotar

```bash
npm test
npm run build
npm run package:win
```

Para criar apenas um tipo de pacote, use `npm run package:win:nsis` (instalador) ou `npm run package:win:portable` (portátil). Os arquivos são gerados em `release/`.

## Dados, privacidade e backups

O banco SQLite, os retratos, os arquivos de campanhas, os exports e os backups ficam no diretório local mostrado em **Configurações**. Use **Criar backup** antes de mover dados; a opção **Restaurar backup** cria uma cópia preventiva do banco atual.

A chave de IA fica protegida pelo armazenamento seguro do sistema operacional e não é disponibilizada ao renderer. A geração envia ao provedor escolhido o prompt e os dados de campanha/personagem necessários para produzir a resposta. O catálogo musical pode consultar serviços externos de busca.

## Solução de problemas

- **A chave da IA foi recusada (HTTP 401):** confirme que a chave está ativa e corresponde ao provedor selecionado. Cole a chave novamente em Configurações e teste a conexão.
- **Acesso negado (HTTP 403):** confira se a conta tem acesso ao modelo selecionado.
- **Limite de uso (HTTP 429):** aguarde a renovação do limite do provedor e tente de novo.
- **A IA não completou raça, classe ou antecedente:** tente gerar novamente ou selecione esses campos no passo **Regras de D&D**.
- **A chave não pode ser salva:** verifique se o armazenamento protegido do Windows está disponível.
- **Pesquisa musical indisponível:** confirme a conexão com a internet; a aplicação também pode recorrer à busca Apple quando MusicBrainz estiver fora do ar.

## Tecnologias

Electron, React, TypeScript, Vite, Tailwind CSS e SQLite via `sql.js`. O renderer usa uma API explícita no preload e não acessa diretamente o sistema de arquivos nem o banco.

## Documentação técnica

- [Arquitetura de IA](docs/ai-architecture.md)
- [Catálogo e identidade musical](docs/music-system.md)
- [Regras determinísticas](docs/rules-engine.md)
- [Compatibilidade do Windows](docs/windows-compatibility.md)
