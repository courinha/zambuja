# Línguas do site (en, de, fr)

O português é sempre a fonte: `index.html`, `ar.html` e os ficheiros `js/*.hash.js`.
As outras línguas são **geradas** a partir deles — nunca se editam à mão:

| Página | Ficheiro gerado |
|---|---|
| zambujeira.pt/en · /de · /fr | `en.html` · `de.html` · `fr.html` |
| céu em realidade aumentada | `ar-en.html` · `ar-de.html` · `ar-fr.html` |
| scripts traduzidos | `js/<nome>.<língua>.<hash>.js` |

O mesmo comando também atualiza `sw.js` (modo sem rede) e `sitemap.xml`.

## Em cada atualização do site

1. Fazer as alterações em português, como sempre.
2. Correr:

   ```
   cd i18n && npm install && node build.js
   ```

3. O script mostra quantos textos ficaram por traduzir em cada língua e lista-os em
   `i18n/falta-en.json`, `falta-de.json` e `falta-fr.json`. Juntar a tradução de cada um
   a `en.json`, `de.json` e `fr.json` e correr `node build.js` outra vez, até a coluna
   «falta» ficar a 0. Os textos em falta aparecem em português nas outras línguas, por isso
   nada se parte, mas não se deve publicar assim.
4. Publicar tudo junto (português + ficheiros gerados).

## Dicionários

`en.json`, `de.json` e `fr.json` têm como chave o texto em português, exatamente como está
no código, e como valor a tradução:

- texto simples: `"Maré alta": "High tide"`
- texto que deve ficar igual (nomes de praias, nomes científicos): valor igual à chave
- blocos com marcação: `{"r": [["pedaço em português", "tradução"], …]}` troca só esses pedaços
- `{0}`, `{1}`… são os valores calculados pelo site; podem mudar de ordem na tradução.
  `{1!}` usa-se quando o português precisa de um valor que a outra língua dispensa (ex. o «s» do plural)

Regras fixas: «maré alta / maré baixa» = high tide / low tide · Hochwasser / Niedrigwasser ·
pleine mer / basse mer. Nomes de praias, ruas e restaurantes não se traduzem.
Alemão em «du», francês em «vous».

## Como a língua é escolhida

Na página principal (`/`), um script no `<head>` abre a língua guardada da última escolha,
ou a língua do aparelho (pt, en, de, fr; qualquer outra vai para inglês). Os motores de
busca não são redirecionados. Nas páginas /en, /de e /fr não há redirecionamento.
O seletor ao lado da data no cabeçalho e os links no rodapé guardam a escolha.
