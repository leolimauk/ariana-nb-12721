# Ariana NB 12721

Aplicativo web para levantar áreas a partir de plantas em DXF e montar os quadros da ABNT NBR 12721 (Quadros I, II e IV).

## Como usar

1. Abra o `index.html` no navegador (ou acesse a versão publicada no GitHub Pages).
2. Toque em **Abrir DXF** e escolha a planta exportada do AutoCAD/ArchiCAD em DXF. O arquivo é processado no próprio navegador e não é enviado para nenhum servidor.
3. Use **Próximo desenho** se o arquivo tiver mais de uma planta e **Ajustar** para enquadrar.
4. **Tocar para medir**: toque dentro de um lote ou ambiente para fechar a área pelas linhas do desenho. **Detectar áreas na tela** fecha todas as áreas visíveis que têm texto dentro e compara com a área escrita.
5. Classifique cada área (privativa coberta, terraço/descoberta, comum coberta, comum descoberta), informe o pavimento e o número de pavimentos iguais.
6. Ajuste coeficientes, CUB e área do terreno e toque em **Baixar quadros (.xlsx)**.

## Observações

- A escala do desenho é detectada pelo tamanho das linhas; confira no seletor "Unidade do desenho".
- As áreas são fechadas pelas linhas das camadas marcadas. Para área privativa real com paredes até o eixo, marque as camadas de eixo ou de face externa das paredes.
- Os quadros devem ser conferidos e assinados pelo responsável técnico.
