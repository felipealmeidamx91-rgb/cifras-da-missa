/* lit.js — calendário litúrgico do Brasil (rito romano), calculado sem internet.
   Uso: litInfo(data) com Date, 'AAAA-MM-DD' ou 'DD/MM/AAAA'.
   Não inclui memórias/festas de santos nem calendário diocesano. */
(function (raiz) {
  'use strict';

  var DIA_MS = 86400000;
  var DIAS = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira',
    'Quinta-feira', 'Sexta-feira', 'Sábado'];

  // Datas viram "número do dia" (dias desde 1970 em UTC): sem fuso nem horário de verão.
  function dn(ano, mes, dia) { return Math.round(Date.UTC(ano, mes - 1, dia) / DIA_MS); }
  function dsem(n) { return (((n + 4) % 7) + 7) % 7; } // 0 = domingo
  function partes(n) {
    var t = new Date(n * DIA_MS);
    return { a: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() };
  }
  function doisDig(v) { return (v < 10 ? '0' : '') + v; }
  function iso(n) { var p = partes(n); return p.a + '-' + doisDig(p.m) + '-' + doisDig(p.d); }
  function domingoAPartir(n) { return n + ((7 - dsem(n)) % 7); }

  // Páscoa — algoritmo de Meeus/Jones/Butcher (calendário gregoriano).
  function pascoa(ano) {
    var a = ano % 19, b = Math.floor(ano / 100), c = ano % 100;
    var d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
    var g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
    var i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7;
    var m = Math.floor((a + 11 * h + 22 * l) / 451);
    var mes = Math.floor((h + l - 7 * m + 114) / 31);
    var dia = ((h + l - 7 * m + 114) % 31) + 1;
    return dn(ano, mes, dia);
  }

  // 1º Domingo do Advento: 4º domingo antes do Natal (entre 27/11 e 3/12).
  function advento1(ano) { var n = dn(ano, 12, 3); return n - dsem(n); }
  // Epifania: domingo entre 2 e 8 de janeiro.
  function epifania(ano) { return domingoAPartir(dn(ano, 1, 2)); }
  // Batismo: domingo seguinte; na segunda-feira se a Epifania cair em 7 ou 8.
  function batismo(ano) { var e = epifania(ano); return partes(e).d >= 7 ? e + 1 : e + 7; }

  // Celebrações próprias do ano civil (solenidades e festas do Senhor), por número do dia.
  var cacheProprias = {};
  function proprias(ano) {
    if (cacheProprias[ano]) return cacheProprias[ano];
    var p = pascoa(ano), adv = advento1(ano), natal = dn(ano, 12, 25), mapa = {};

    function por(n, nome, cor, extra) {
      var c = { nome: nome, cor: cor, grau: 'solenidade' }, k;
      for (k in (extra || {})) c[k] = extra[k];
      if (!mapa[n]) mapa[n] = c;
    }
    // Solenidade de data fixa, com as regras de transferência.
    function fixa(mes, dia, nome, cor) {
      var n = dn(ano, mes, dia), original = n;
      if (n >= p - 7 && n <= p + 7) {
        n = p + 8; // Semana Santa ou Oitava: segunda-feira após a Oitava
      } else if (dsem(n) === 0 &&
          ((n >= adv && n < natal) || (n >= p - 46 && n <= p + 49))) {
        n = n + 1; // domingo do Advento, Quaresma ou Páscoa: segunda-feira
      }
      while (mapa[n]) n = (n === p + 68) ? n - 1 : n + 1; // dia já ocupado
      por(n, nome, cor, { transferida: n !== original });
    }

    // Solenidades do Senhor no Tempo Comum
    por(p + 56, 'Santíssima Trindade', 'branco');
    por(p + 60, 'Corpus Christi — Santíssimo Corpo e Sangue de Cristo', 'branco',
      { sequenciaNome: 'Lauda Sion (facultativa)' });
    por(p + 68, 'Sagrado Coração de Jesus', 'branco');
    por(adv - 7, 'Cristo Rei do Universo', 'branco');

    // Transferidas para o domingo no Brasil
    por(domingoAPartir(dn(ano, 6, 28)), 'São Pedro e São Paulo, Apóstolos', 'vermelho');
    por(domingoAPartir(dn(ano, 8, 15)), 'Assunção de Nossa Senhora', 'branco');
    var santos = domingoAPartir(dn(ano, 11, 1));
    if (partes(santos).d === 2) santos = dn(ano, 11, 1); // domingo é Finados
    por(santos, 'Todos os Santos', 'branco');
    por(dn(ano, 11, 2), 'Finados — Comemoração de Todos os Fiéis Defuntos', 'roxo',
      { grau: 'comemoracao', gloria: false });

    // Solenidades fixas
    fixa(3, 25, 'Anunciação do Senhor', 'branco');
    fixa(3, 19, 'São José, Esposo de Nossa Senhora', 'branco');
    fixa(6, 24, 'Natividade de São João Batista', 'branco');
    fixa(10, 12, 'Nossa Senhora Aparecida, Padroeira do Brasil', 'branco');
    fixa(12, 8, 'Imaculada Conceição de Nossa Senhora', 'branco');

    // Festas do Senhor (prevalecem sobre os domingos do Tempo Comum)
    por(dn(ano, 2, 2), 'Apresentação do Senhor', 'branco', { grau: 'festa' });
    por(dn(ano, 8, 6), 'Transfiguração do Senhor', 'branco', { grau: 'festa' });
    por(dn(ano, 9, 14), 'Exaltação da Santa Cruz', 'vermelho', { grau: 'festa' });
    por(dn(ano, 11, 9), 'Dedicação da Basílica do Latrão', 'branco', { grau: 'festa' });

    cacheProprias[ano] = mapa;
    return mapa;
  }

  function feria(n, semana, doQue) {
    return DIAS[dsem(n)] + ' da ' + semana + 'ª semana ' + doQue;
  }

  // Dia "do tempo": domingo ou dia de semana, sem as celebrações próprias.
  function doTempo(n, ano) {
    var ds = dsem(n), dom = ds === 0, p = pascoa(ano);
    var adv = advento1(ano), natal = dn(ano, 12, 25), s;
    var r = { tempo: 'comum', cor: 'verde', grau: dom ? 'domingo' : 'feria',
      gloria: dom, aleluia: true, semana: null, sequenciaNome: null };

    if (n >= natal) { // Natal (dezembro)
      r.tempo = 'natal'; r.cor = 'branco'; r.gloria = true;
      var sf = dsem(natal) === 0 ? natal + 5 : domingoAPartir(natal + 1);
      if (n === natal) { r.nome = 'Natal do Senhor'; r.grau = 'solenidade'; }
      else if (n === sf) { r.nome = 'Sagrada Família de Jesus, Maria e José'; r.grau = 'festa'; }
      else { r.nome = (n - natal + 1) + 'º dia da Oitava do Natal'; r.grau = 'oitava'; }
      return r;
    }
    if (n >= adv) { // Advento
      s = Math.floor((n - adv) / 7) + 1;
      r.tempo = 'advento'; r.cor = 'roxo'; r.gloria = false; r.semana = s;
      if (dom) { r.nome = s + 'º Domingo do Advento'; if (s === 3) r.cor = 'rosa'; }
      else r.nome = feria(n, s, 'do Advento');
      return r;
    }
    var epi = epifania(ano), bat = batismo(ano);
    if (n <= bat) { // Natal (janeiro)
      r.tempo = 'natal'; r.cor = 'branco';
      if (n === dn(ano, 1, 1)) { r.nome = 'Santa Maria, Mãe de Deus'; r.grau = 'solenidade'; r.gloria = true; }
      else if (n === epi) { r.nome = 'Epifania do Senhor'; r.grau = 'solenidade'; r.gloria = true; }
      else if (n === bat) { r.nome = 'Batismo do Senhor'; r.grau = 'festa'; r.gloria = true; }
      else if (n < epi) r.nome = DIAS[ds] + ' do Tempo do Natal';
      else r.nome = DIAS[ds] + ' depois da Epifania';
      return r;
    }
    var cinzas = p - 46, pent = p + 49;
    if (n < cinzas) { // Tempo Comum, 1ª parte
      s = Math.floor((n - (bat - dsem(bat))) / 7) + 1;
      r.semana = s;
      r.nome = dom ? s + 'º Domingo do Tempo Comum' : feria(n, s, 'do Tempo Comum');
      return r;
    }
    if (n < p) { // Quaresma e Semana Santa
      r.tempo = 'quaresma'; r.cor = 'roxo'; r.gloria = false; r.aleluia = false;
      if (n === cinzas) r.nome = 'Quarta-feira de Cinzas';
      else if (n < p - 42) r.nome = DIAS[ds] + ' depois das Cinzas';
      else if (n >= p - 7) {
        r.grau = 'semana-santa';
        if (dom) { r.nome = 'Domingo de Ramos e da Paixão do Senhor'; r.cor = 'vermelho'; }
        else if (ds === 4) { r.nome = 'Quinta-feira Santa — Ceia do Senhor'; r.cor = 'branco'; r.gloria = true; }
        else if (ds === 5) { r.nome = 'Sexta-feira da Paixão do Senhor'; r.cor = 'vermelho'; }
        else if (ds === 6) {
          r.nome = 'Sábado Santo — Vigília Pascal'; r.cor = 'branco';
          r.tempo = 'pascoa'; r.gloria = true; r.aleluia = true;
        }
        else r.nome = DIAS[ds] + ' da Semana Santa';
      } else {
        s = Math.floor((n - (p - 42)) / 7) + 1;
        r.semana = s;
        if (dom) { r.nome = s + 'º Domingo da Quaresma'; if (s === 4) r.cor = 'rosa'; }
        else r.nome = feria(n, s, 'da Quaresma');
      }
      return r;
    }
    if (n <= pent) { // Tempo Pascal
      s = Math.floor((n - p) / 7) + 1;
      r.tempo = 'pascoa'; r.cor = 'branco'; r.semana = s;
      if (n === p) {
        r.nome = 'Domingo da Páscoa — Ressurreição do Senhor'; r.grau = 'solenidade';
        r.sequenciaNome = 'Victimae paschali laudes';
      } else if (n < p + 7) {
        r.nome = DIAS[ds] + ' da Oitava da Páscoa'; r.grau = 'oitava'; r.gloria = true;
        r.sequenciaNome = 'Victimae paschali laudes (facultativa)';
      } else if (n === p + 42) { r.nome = 'Ascensão do Senhor'; r.grau = 'solenidade'; }
      else if (n === pent) {
        r.nome = 'Domingo de Pentecostes'; r.grau = 'solenidade'; r.cor = 'vermelho';
        r.sequenciaNome = 'Veni Sancte Spiritus';
      } else if (dom) {
        r.nome = s + 'º Domingo da Páscoa' + (s === 2 ? ' (Divina Misericórdia)' : '');
      } else r.nome = feria(n, s, 'da Páscoa');
      return r;
    }
    // Tempo Comum, 2ª parte: conta para trás a partir da 34ª semana (Cristo Rei).
    s = 34 - Math.floor((adv - 1 - n) / 7);
    r.semana = s;
    r.nome = dom ? s + 'º Domingo do Tempo Comum' : feria(n, s, 'do Tempo Comum');
    return r;
  }

  function paraNumero(data) {
    var m;
    if (data instanceof Date) return dn(data.getFullYear(), data.getMonth() + 1, data.getDate());
    if (typeof data === 'string') {
      if ((m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(data))) return dn(+m[1], +m[2], +m[3]);
      if ((m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(data))) return dn(+m[3], +m[2], +m[1]);
    }
    throw new Error('litInfo: data inválida: ' + data);
  }

  function litInfo(data) {
    var n = paraNumero(data), ano = partes(n).a;
    var r = doTempo(n, ano), c = proprias(ano)[n];
    if (c) {
      r.nome = c.nome; r.cor = c.cor; r.grau = c.grau;
      r.gloria = c.gloria !== false;
      r.sequenciaNome = c.sequenciaNome || null;
      r.semana = null;
    }
    // O ano litúrgico começa no 1º Domingo do Advento e leva o número do ano civil em que termina.
    var anoLit = n >= advento1(ano) ? ano + 1 : ano;
    return {
      data: iso(n),
      diaSemana: dsem(n),
      nome: r.nome,
      grau: r.grau,
      tempo: r.tempo,
      cor: r.cor,
      semana: r.semana,
      anoDomingo: ['C', 'A', 'B'][anoLit % 3],
      anoSemana: anoLit % 2 === 1 ? 'I' : 'II',
      gloria: r.gloria,
      aleluia: r.aleluia,
      sequencia: !!r.sequenciaNome,
      sequenciaNome: r.sequenciaNome,
      transferida: !!(c && c.transferida)
    };
  }

  raiz.litInfo = litInfo;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { litInfo: litInfo, pascoa: function (a) { return iso(pascoa(a)); } };
  }
})(typeof window !== 'undefined' ? window : globalThis);
