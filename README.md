# Ariana NB 12721

Site que abre a planta em DXF, mede as áreas e monta os quadros da ABNT NBR 12721 em Excel ou PDF.
Funciona no celular e no computador. O arquivo é lido no próprio aparelho e não é enviado.

## Uso

1. **Planta**: abra o DXF, confira a escala com *Distância* e toque em *Detectar* ou em cada ambiente. Se faltar uma linha, use *Contornar*.
2. **Áreas**: confira nome, tipo, coeficiente e pavimento. Vaga e sacada usam o nome da unidade a que pertencem.
3. **Dados**: digite empreendimento, incorporador, responsável técnico, CUB, terreno, custos e acabamentos. Dá para trazer esses dados de uma planilha já preenchida no mesmo modelo.
4. **Quadros**: confira os quadros I a VIII na tela e baixe o Excel editável (com fórmulas) e o PDF, que saem iguais.

*Projeto > Salvar projeto* guarda tudo em um arquivo. As áreas também ficam salvas no navegador, por planta.

## O que é calculado

- Área real e equivalente por pavimento (Quadro I) e por unidade (Quadro II).
- Áreas privativas, comuns proporcionais e de divisão não proporcional, como vagas.
- Coeficiente de proporcionalidade, parte do terreno e custo global e por unidade (Quadros III, IV-A e IV-B), com sub-rogação.
- Avisos: soma que não fecha, medida diferente da escrita na planta, área sem nome, vaga sem unidade.

Os coeficientes sugeridos são as faixas usuais do item 5.7.3. Confira na edição da norma em uso.
Os custos fora do CUB só entram se forem preenchidos em Dados. Os quadros devem ser conferidos e assinados pelo responsável técnico.

## Código

Site estático, sem etapa de compilação: basta abrir `index.html`.

- `nucleo.js`: leitura do DXF, fechamento de áreas e cálculos, sem depender da tela.
- `modelo.js`: modelo em branco das folhas (textos, fórmulas e formatação).
- `quadros.js`: preenche o modelo, calcula as fórmulas, gera o Excel, o PDF e as folhas para tela e impressão.
- `app.js` e `estilo.css`: tela.
- `test/`: testes do núcleo e dos quadros, com `npm test` (Node 20 ou mais novo).
- Ao mudar um arquivo `.js` ou `.css`, aumente o `?v=` em `index.html` para o navegador não misturar versões.
- `vendor/`: leitura de planilha (xlsx-js-style) e fonte (Schibsted Grotesk), com as licenças.
