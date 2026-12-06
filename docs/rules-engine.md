# Motor de regras

`electron/services/rulesEngine.ts` concentra cálculos determinísticos; a IA não decide valores derivados da ficha.

## Cálculos implementados

- Modificador de atributo: `floor((valor - 10) / 2)`.
- Bônus de proficiência: níveis 1–4 `+2`, 5–8 `+3`, 9–12 `+4`, 13–16 `+5`, 17–20 `+6`.
- Compra por pontos: tabela 5e padrão, atributos entre 8 e 15, orçamento de 27 pontos.
- Rolagem: quatro d6, descartando o menor, para cada atributo.
- PV: valor máximo do dado de vida no nível 1; média arredondada para cima nos níveis seguintes; modificador de Constituição por nível.
- CA sem armadura: fórmula base `10 + DES`, com fórmulas de Defesa sem Armadura para bárbaro e monge.
- Talentos musicais: limites determinísticos de usos, campos de limitação obrigatórios e avisos de efeitos de alto impacto.

## Limites atuais

As listas de opções SRD são referências para o assistente, mas a aplicação ainda não implementa cada característica de classe, espécie, antecedente e regra opcional das edições 2014/2024. Valores derivados podem ser ajustados manualmente na ficha. A pontuação de equilíbrio é um indicador de revisão, não uma prova matemática de balanceamento.

## Verificação

Os testes em `electron/services/rulesEngine.test.ts` cobrem modificadores, faixas de proficiência, compra por pontos, intervalo de rolagem, PV, CA e limites de talentos.
