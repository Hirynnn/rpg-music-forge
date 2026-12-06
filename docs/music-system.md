# Catálogo e identidade musical

## Provedor

`electron/services/musicCatalog.ts` implementa a interface `MusicCatalogProvider` com MusicBrainz para artistas e gravações e Cover Art Archive para capas. Em indisponibilidade temporária do MusicBrainz, a busca alterna para a Apple Search API, sem exigir conta do jogador ou chave privada. A Apple limita a API a aproximadamente 20 chamadas por minuto; a fila usa intervalo de 3,1 s. São exibidos links para as páginas de catálogo retornadas, e imagens Apple não são usadas. Consulte a [documentação MusicBrainz](https://musicbrainz.org/doc/MusicBrainz_API), a [política de limitação MusicBrainz](https://musicbrainz.org/doc/MusicBrainz_API/Rate_Limiting) e a [documentação Apple Search API](https://performance-partners.apple.com/search-api).

Resultados são armazenados na tabela local `music_cache`, com chaves separadas por provedor, tipo e consulta normalizada. Respostas temporárias do MusicBrainz (429, 5xx) e falhas de conexão são tentadas novamente uma vez, respeitando o intervalo mínimo e o cabeçalho `Retry-After` quando aplicável. Se o MusicBrainz continuar indisponível, ele entra em pausa por 30 segundos para evitar chamadas repetidas e as buscas usam a Apple. Se ambos estiverem indisponíveis, a interface apresenta o erro e oferece nova tentativa, sem tratar falha como ausência de resultados. Sem internet, seleções já salvas e resultados em cache continuam disponíveis.

## Escolhas manuais

O assistente limita a seleção a seis artistas e sete faixas, impede itens duplicados pela identidade do provedor e salva metadados retornados pelo catálogo. O aplicativo não importa histórico de streaming nem autentica jogadores.

## Perfil musical

`buildDeterministicMusicPreview` produz uma prévia baseada em gêneros e tags retornados pelo catálogo. A análise narrativa posterior usa o Gemini e valida a resposta com schema Zod antes de persistir. A interpretação deve tratar os metadados como pistas criativas; eles não determinam classe, espécie ou alinhamento.

## Atribuição e políticas

MusicBrainz fornece dados abertos sob CC0. O Cover Art Archive hospeda imagens de capas associadas aos lançamentos; a disponibilidade depende do catálogo. A tela de Configurações exibe o provedor, a ausência de login, o limite de consulta e os links de documentação.
