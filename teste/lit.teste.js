// Teste do calendário. Rodar: node teste/lit.teste.js
'use strict';
var litInfo = require('../lit.js').litInfo;

var casos = [
  ['02/12/2026', { nome: 'Quarta-feira da 1ª semana do Advento', cor: 'roxo', anoDomingo: 'B', gloria: false, tempo: 'advento' }],
  ['13/12/2026', { nome: '3º Domingo do Advento', cor: 'rosa' }],
  ['03/01/2027', { nome: /Epifania/, tempo: 'natal' }],
  ['10/01/2027', { nome: /Batismo do Senhor/ }],
  ['10/02/2027', { nome: 'Quarta-feira de Cinzas', aleluia: false, tempo: 'quaresma' }],
  ['28/03/2027', { nome: /Páscoa/, cor: 'branco', sequencia: true, grau: 'solenidade' }],
  ['05/04/2027', { nome: /Anunciação/, transferida: true, gloria: true }],
  ['16/05/2027', { nome: /Pentecostes/, cor: 'vermelho', sequencia: true }],
  ['17/05/2027', { nome: /7ª semana do Tempo Comum/, cor: 'verde', tempo: 'comum' }],
  ['27/05/2027', { nome: /Corpus Christi/, cor: 'branco' }],
  ['21/11/2027', { nome: /Cristo Rei/ }],
  ['28/11/2027', { nome: '1º Domingo do Advento', anoDomingo: 'C' }],
  ['09/12/2024', { nome: /Imaculada Conceição/, transferida: true }],
  // Extras
  ['08/12/2024', { nome: '2º Domingo do Advento' }],
  ['25/03/2027', { nome: /Quinta-feira Santa/ }],
  ['07/03/2027', { nome: '4º Domingo da Quaresma', cor: 'rosa', gloria: false }],
  ['09/05/2027', { nome: 'Ascensão do Senhor' }],
  ['28/06/2026', { nome: /São Pedro e São Paulo/, cor: 'vermelho' }],
  ['16/08/2026', { nome: /Assunção/ }],
  ['01/11/2026', { nome: 'Todos os Santos' }],
  ['01/11/2025', { nome: 'Todos os Santos' }],
  ['02/11/2025', { nome: /Finados/ }],
  ['12/10/2026', { nome: /Aparecida/, gloria: true }],
  ['25/12/2026', { nome: 'Natal do Senhor', anoDomingo: 'B' }],
  ['27/12/2026', { nome: /Sagrada Família/ }],
  ['08/01/2024', { nome: /Batismo do Senhor/ }],
  ['09/01/2024', { nome: 'Terça-feira da 1ª semana do Tempo Comum', anoSemana: 'II' }],
  ['14/01/2024', { nome: '2º Domingo do Tempo Comum', gloria: true }],
  ['19/03/2027', { nome: /São José/, aleluia: false, gloria: true }]
];

var falhas = 0;
casos.forEach(function (caso) {
  var info = litInfo(caso[0]), esperado = caso[1], erros = [];
  Object.keys(esperado).forEach(function (k) {
    var e = esperado[k], ok = e instanceof RegExp ? e.test(info[k]) : info[k] === e;
    if (!ok) erros.push(k + ': esperado ' + e + ', veio ' + info[k]);
  });
  if (erros.length) { falhas++; console.log('FALHOU ' + caso[0] + ' -> ' + erros.join('; ')); }
  else console.log('ok     ' + caso[0] + '  ' + info.nome + ' (' + info.cor + ')');
});

// Varredura: nenhum dia de 2000 a 2100 pode quebrar ou ficar sem nome.
var d = new Date(2000, 0, 1), total = 0;
while (d.getFullYear() <= 2100) {
  var i = litInfo(d);
  if (!i.nome || !i.cor || !i.tempo || /NaN|undefined/.test(i.nome)) {
    falhas++; console.log('FALHOU varredura em ' + i.data);
  }
  total++; d.setDate(d.getDate() + 1);
}
console.log('Varredura: ' + total + ' dias.');
console.log(falhas ? falhas + ' falha(s).' : 'Tudo certo.');
process.exit(falhas ? 1 : 0);
