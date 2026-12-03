// Teste das funções de cifra. Rodar: node teste/cifra.teste.js
'use strict';
var c = require('../app.js');
var falhas = 0;
function confere(nome, veio, esperado) {
  var ok = JSON.stringify(veio) === JSON.stringify(esperado);
  if (!ok) falhas++;
  console.log((ok ? 'ok     ' : 'FALHOU ') + nome + (ok ? '' : ' -> esperado ' + JSON.stringify(esperado) + ', veio ' + JSON.stringify(veio)));
}

confere('transpor +2', c.transporLinha('C  G  Am  F', 2, false), 'D  A  Bm  G');
confere('transpor +1 mantém colunas', c.transporLinha('C    G    Am', 1, false), 'C#   G#   A#m');
confere('transpor +1 bemóis', c.transporLinha('C    G    Am', 1, true), 'Db   Ab   Bbm');
confere('transpor -1 volta', c.transporLinha('C#   G#   A#m', -1, false), 'C#   G#   A#m'.replace('C# ', 'C  ').replace('G# ', 'G  ').replace('A#m', 'Am'));
confere('baixo e extensões', c.transporLinha('  D/F#   C#m7(b5)  G7M', 2, false), '  E/G#   D#m7(b5)  A7M');
confere('tom 0 não mexe', c.transporLinha('Bb  F', 0, false), 'Bb  F');
confere('rótulo fica', c.transporLinha('Intro: G  D', 2, false), 'Intro: A  E');

confere('"E a vida" não é acorde', c.ehLinhaDeAcordes('E a vida'), false);
confere('"A Deus" não é acorde', c.ehLinhaDeAcordes('A Deus'), false);
confere('"Em  Am" é acorde', c.ehLinhaDeAcordes('Em  Am'), true);
confere('"Em Belém" não é', c.ehLinhaDeAcordes('Em Belém'), false);
confere('acordes complexos', c.ehLinhaDeAcordes(' G7+  D/F#  Bm7(b5) | E7(9) (2x)'), true);
confere('linha vazia', c.ehLinhaDeAcordes('   '), false);
confere('Intro', c.ehLinhaDeAcordes('Intro: G D Em'), true);

confere('título sugerido', c.sugerirTitulo('Tom: G\n G   D\nSanto, Santo, Santo\noutra'), 'Santo, Santo, Santo');
confere('lista sem duplicar', c.titulosNovos('Glória\n  gloria \nSanto\n\nCordeiro', ['santo']), { novos: ['Glória', 'Cordeiro'], repetidos: 2 });

confere('pdf remonta colunas', c.linhasDoPdf([
  { str: 'Santo', x: 50, y: 700, w: 30, h: 10 }, { str: 'G', x: 50, y: 712, w: 6, h: 10 },
  { str: 'D', x: 110, y: 712, w: 6, h: 10 }, { str: 'Senhor', x: 110, y: 700, w: 36, h: 10 },
  { str: 'Fim', x: 50, y: 660, w: 18, h: 10 }]),
  'G         D\nSanto     Senhor\n\nFim');

console.log(falhas ? falhas + ' falha(s).' : 'Tudo certo.');
process.exit(falhas ? 1 : 0);
