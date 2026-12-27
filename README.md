# Ariana NB 12721

Site que abre a planta em DXF, mede as áreas e monta os quadros da ABNT NBR 12721 em Excel ou PDF.
Funciona no celular e no computador. O arquivo é lido no próprio aparelho e não é enviado.

## Uso

1. **Planta**: abra o DXF, confira a escala com *Distância* e toque em *Detectar* ou em cada ambiente. Se faltar uma linha, use *Contornar*.
2. **Áreas**: confira nome, tipo, coeficiente e pavimento. Vaga e sacada usam o nome da unidade a que pertencem.
3. **Quadros**: informe CUB e terreno e baixe o Excel (com fórmulas) ou o PDF.

*Projeto > Salvar projeto* guarda tudo em um arquivo. As áreas também ficam salvas no navegador, por planta.

## O que é calculado

- Área real e equivalente por pavimento (Quadro I) e por unidade (Quadro II).
- Áreas privativas, comuns proporcionais e de divisão não proporcional, como vagas.
- Coeficiente de proporcionalidade, parte do terreno e custo básico pelo CUB.
- Avisos: soma que não fecha, medida diferente da escrita na planta, área sem nome, vaga sem unidade.

Os coeficientes sugeridos são as faixas usuais do item 5.7.3. Confira na edição da norma em uso.
O custo não inclui os outros itens do Quadro III. Os quadros devem ser conferidos e assinados pelo responsável técnico.

## Código

Site estático, sem etapa de compilação: basta abrir `index.html`.

- `nucleo.js`: leitura do DXF, fechamento de áreas e cálculos, sem depender da tela.
- `app.js` e `estilo.css`: tela.
- `test/`: testes do núcleo, com `npm test` (Node 20 ou mais novo).
- `vendor/`: planilha (xlsx-js-style) e fonte (Schibsted Grotesk), com as licenças.
