# Cifras da Missa

App web instalável (PWA) para um músico tocar na missa: repertório com cifras, roteiro
da missa por dia, leituras do dia e calendário litúrgico do Brasil. Usuário: um senhor,
em tablet e celular Android. Tudo grande e de alto contraste.

## Stack
HTML + CSS + JS puro. Sem framework, sem build, sem npm no app. Só caminhos relativos
(publica no GitHub Pages, na raiz da `main`).

## Arquivos
- `index.html`: marcação e todo o CSS. Visual moderno (03/12/2026, a pedido do Felipe): fundo
  branco, #111, vermelho #B00020, cantos arredondados, blocos em fundo suave e o cartão da
  celebração inteiro na cor litúrgica. Letra grande e alto contraste continuam obrigatórios.
- `app.js`: telas e lógica. No topo ficam as funções puras de cifra (testáveis em Node).
- `lit.js`: calendário litúrgico. `litInfo(data)` devolve nome, tempo, cor, anos, Glória,
  Aleluia e Sequência. Funciona sem internet.
- `sw.js`: guarda o app para abrir sem internet. `manifest.webmanifest` e `icones/`: PWA.
- `vendor/`: mammoth (.docx) e pdf.js (.pdf), copiados do npm. Não editar.
- `teste/`: testes em Node e arquivos de teste de importação.

Rotas: `#hoje`, `#musicas`, `#leituras`, `#ajustes`, mais `#editar/ID`, `#tocar/ID`, `#lote`.

Dados: tudo só no aparelho, em IndexedDB (`musicas`, `dados` = roteiros por data,
`leituras` = dias já buscados), com fallback para localStorage. Preferências (tema,
sustenidos/bemóis, tamanho da letra) em localStorage.

## Como testar
```
node --check app.js && node --check lit.js && node --check sw.js
node teste/lit.teste.js
node teste/cifra.teste.js
python -m http.server 8765      # abrir http://localhost:8765 em 390px e 800px
```
Em localhost o `sw.js` busca primeiro na rede (as mudanças aparecem ao recarregar).
Publicado, ele serve primeiro o que está guardado.

## Publicar
1. Subir `VERSAO` em `sw.js` (ex.: `cifras-v2`). Sem isso os aparelhos ficam na versão antiga.
2. Arquivo novo do app? Acrescentar em `ARQUIVOS` no `sw.js`.
3. Enviar para a `main` (só com autorização do Felipe).
4. GitHub Pages: ativar uma única vez em Settings > Pages (branch `main`, pasta raiz `/`).
   O `.nojekyll` já está na raiz.

## Não fazer
- Não usar framework, build nem dependência de npm no app.
- Não usar `alert`, `confirm` ou `prompt`; usar `aviso()`, `confirmar()` e `dialogo()` do app.js.
- Não incluir letra nem cifra de música protegida no repositório. Exemplos só de domínio
  público (Tantum Ergo e Adeste Fideles, em latim, marcados como "exemplo").
- Não buscar nem raspar cifras de sites. Não enviar dados do usuário a nenhum servidor.
- Não gravar textos das leituras no repositório; só buscar em tempo de uso.
- Não criar login, servidor nem sincronização.
- Não incluir memórias de santos nem calendário diocesano no `lit.js`.
- No Android, ler o arquivo inteiro (`arrayBuffer`) antes de limpar o campo de arquivo.

## Estado atual (03/12/2026)
- Prompts 1, 2 e 3 implementados e testados no navegador do computador (390px e 800px).
- Repositório público: https://github.com/felipealmeidamx91-rgb/cifras-da-missa (`main` enviada
  em 03/12/2026). O GitHub Pages ainda precisa ser ativado em Settings > Pages.
- Falta conferir num Android de verdade: instalar o app, modo avião, "Colar cifra",
  tela sempre acesa e importação de arquivos. Lighthouse ainda não foi rodado.
- O ícone é provisório (cruz branca em fundo vermelho).
- Leituras: API pública `https://liturgia.up.railway.app/v2/` (terceiro; pode sair do ar).
  Com o dia guardado ou com internet, nome e cor do cartão vêm dela; senão, do `lit.js`.
