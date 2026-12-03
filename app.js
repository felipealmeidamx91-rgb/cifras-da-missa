/* app.js — telas do Cifras da Missa. JS puro, sem build. */
(function () {
  'use strict';

  // ===================== CIFRA (funções puras, testadas em Node) =====================
  var SUSTENIDOS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  var BEMOIS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
  var RE_ACORDE = /^\(?[A-G][#b]?(?:maj|min|dim|aug|sus|add|m|M|º|°|\+|-)?\d*(?:(?:maj|sus|add|dim|aug|M|m|\+|-|#|b)\d*)*(?:\([^)\s]*\))?(?:\/(?:[A-G][#b]?|\d+))?\)?$/;
  var RE_IGNORAR = /^(?:\|{1,2}|\|:|:\||\/|-|–|%|x\d+|\d+x|\(\d+x\)|\(x\d+\))$/i;

  // Linha de acordes: todas as palavras são acordes ("Em  Am" sim; "E a vida" e "A Deus" não).
  function ehLinhaDeAcordes(linha) {
    var t = String(linha).trim().split(/\s+/), n = 0, i;
    if (!t[0]) return false;
    if (/:$/.test(t[0]) && t.length > 1) t.shift(); // "Intro: G D"
    for (i = 0; i < t.length; i++) {
      if (RE_IGNORAR.test(t[i])) continue;
      if (!RE_ACORDE.test(t[i])) return false;
      n++;
    }
    return n > 0;
  }

  function transporAcorde(acorde, semitons, bemois) {
    return acorde.replace(/[A-G][#b]?/g, function (nota) {
      var i = SUSTENIDOS.indexOf(nota);
      if (i < 0) i = BEMOIS.indexOf(nota);
      if (i < 0) return nota;
      i = (((i + semitons) % 12) + 12) % 12;
      return (bemois ? BEMOIS : SUSTENIDOS)[i];
    });
  }

  // Transpõe uma linha de acordes mantendo cada acorde na coluna em que estava.
  function transporLinha(linha, semitons, bemois) {
    if (!(semitons % 12)) return linha;
    var saida = '', re = /\S+/g, m, novo;
    while ((m = re.exec(linha))) {
      novo = RE_ACORDE.test(m[0]) ? transporAcorde(m[0], semitons, bemois) : m[0];
      if (saida.length < m.index) saida += new Array(m.index - saida.length + 1).join(' ');
      else if (saida.length) saida += ' ';
      saida += novo;
    }
    return saida;
  }

  function normalizar(s) {
    return String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
      .replace(/\s+/g, ' ').trim();
  }

  function limparTexto(t) {
    return String(t).replace(/^﻿/, '').replace(/\r\n?/g, '\n').replace(/\t/g, '    ')
      .replace(/[  ]+$/gm, '').replace(/^\n+|\n+$/g, '');
  }

  // Título sugerido: primeira linha que não seja de acordes nem "Tom: G", "Intro: ...".
  function sugerirTitulo(texto) {
    var linhas = String(texto).split('\n'), i, l;
    for (i = 0; i < linhas.length; i++) {
      l = linhas[i].trim();
      if (!l || ehLinhaDeAcordes(l) || /^(tom|intro|introdução|capo|capotraste)\b/i.test(l)) continue;
      return l.replace(/\s+/g, ' ').slice(0, 80);
    }
    return '';
  }

  // Lista de títulos (um por linha) sem repetir os que já existem.
  function titulosNovos(texto, existentes) {
    var vistos = {}, novos = [], repetidos = 0;
    existentes.forEach(function (t) { vistos[normalizar(t)] = true; });
    String(texto).split('\n').forEach(function (l) {
      var t = l.replace(/\s+/g, ' ').trim(), k = normalizar(t);
      if (!k) return;
      if (vistos[k]) { repetidos++; return; }
      vistos[k] = true; novos.push(t);
    });
    return { novos: novos, repetidos: repetidos };
  }

  // PDF: remonta as linhas pela posição (x, y) de cada pedaço de texto,
  // para os acordes continuarem em cima da sílaba certa.
  function linhasDoPdf(itens) {
    function mediana(v, padrao) {
      v = v.filter(function (x) { return x > 0; }).sort(function (a, b) { return a - b; });
      return v.length ? v[Math.floor(v.length / 2)] : padrao;
    }
    var its = itens.filter(function (i) { return i.str && i.str.trim(); });
    if (!its.length) return '';
    var lc = mediana(its.map(function (i) { return i.w / i.str.length; }), 6); // largura de um caractere
    var alt = mediana(its.map(function (i) { return i.h; }), 10);
    var minX = Math.min.apply(null, its.map(function (i) { return i.x; }));
    its.sort(function (a, b) { return b.y - a.y || a.x - b.x; });
    var linhas = [], atual = null;
    its.forEach(function (i) {
      if (!atual || Math.abs(atual.y - i.y) > alt * 0.4) { atual = { y: i.y, itens: [] }; linhas.push(atual); }
      atual.itens.push(i);
    });
    var saida = [], yAnterior = null;
    linhas.forEach(function (l) {
      var texto = '', fim = null;
      l.itens.sort(function (a, b) { return a.x - b.x; });
      l.itens.forEach(function (i) {
        var col = Math.round((i.x - minX) / lc);
        if (texto.length < col) texto += new Array(col - texto.length + 1).join(' ');
        else if (fim !== null && i.x - fim > lc * 0.3 && !/\s$/.test(texto)) texto += ' ';
        texto += i.str;
        fim = i.x + i.w;
      });
      if (yAnterior !== null && yAnterior - l.y > alt * 2.2) saida.push('');
      saida.push(texto.replace(/\s+$/, ''));
      yAnterior = l.y;
    });
    return saida.join('\n');
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { ehLinhaDeAcordes: ehLinhaDeAcordes, transporAcorde: transporAcorde,
      transporLinha: transporLinha, sugerirTitulo: sugerirTitulo, titulosNovos: titulosNovos,
      linhasDoPdf: linhasDoPdf, normalizar: normalizar, limparTexto: limparTexto };
    return; // em Node (teste) paramos aqui: o resto precisa do navegador
  }

  // ===================== UTILITÁRIOS =====================
  function $(id) { return document.getElementById(id); }
  function el(tag, attrs, filhos) {
    var n = document.createElement(tag), k;
    for (k in (attrs || {})) {
      if (attrs[k] === null || attrs[k] === undefined || attrs[k] === false) continue;
      if (k === 'text') n.textContent = attrs[k];
      else if (k.slice(0, 2) === 'on') n.addEventListener(k.slice(2), attrs[k]);
      else n.setAttribute(k, attrs[k] === true ? '' : attrs[k]);
    }
    [].concat(filhos || []).forEach(function (f) {
      if (f) n.appendChild(typeof f === 'string' ? document.createTextNode(f) : f);
    });
    return n;
  }
  function limpar(no) { while (no.firstChild) no.removeChild(no.firstChild); return no; }
  function btn(texto, onclick, classe, attrs) {
    var a = { type: 'button', class: 'btn' + (classe ? ' ' + classe : ''), text: texto, onclick: onclick }, k;
    for (k in (attrs || {})) a[k] = attrs[k];
    return el('button', a);
  }
  function ir(hash) { if (location.hash === hash) navegar(); else location.hash = hash; }

  // Preferências simples (tema etc.) ficam no localStorage.
  var LS = 'cifras-da-missa:';
  function lerPref(chave, padrao) {
    try { var v = localStorage.getItem(LS + chave); return v === null ? padrao : v; }
    catch (e) { return padrao; }
  }
  function gravarPref(chave, valor) {
    try { localStorage.setItem(LS + chave, valor); } catch (e) { /* sem armazenamento */ }
  }
  function apagarPref(chave) { try { localStorage.removeItem(LS + chave); } catch (e) { /* idem */ } }

  var scripts = {};
  function carregarScript(src) {
    if (!scripts[src]) {
      scripts[src] = new Promise(function (ok, erro) {
        var s = el('script', { src: src });
        s.onload = function () { ok(); };
        s.onerror = function () { delete scripts[src]; erro(new Error('Não consegui carregar ' + src)); };
        document.head.appendChild(s);
      });
    }
    return scripts[src];
  }

  // ===================== AVISO E CONFIRMAÇÃO NA PÁGINA =====================
  var relogioAviso = null;
  function aviso(msg, erro) {
    var a = $('aviso');
    a.textContent = msg;
    a.className = erro ? 'erro' : '';
    a.hidden = false;
    clearTimeout(relogioAviso);
    relogioAviso = setTimeout(function () { a.hidden = true; }, erro ? 7000 : 4000);
  }

  // Caixa de diálogo da página. opcoes: { titulo, corpo (nó ou texto), botoes: [{texto, valor, classe}] }
  function dialogo(opcoes) {
    return new Promise(function (resolver) {
      var d = $('dlg'), feito = false;
      // Resolve na hora do toque; o evento "close" fica só para o Esc / botão voltar.
      function terminar(valor) {
        if (feito) return;
        feito = true;
        if (d.open) d.close();
        resolver(valor);
      }
      $('dlg-titulo').textContent = opcoes.titulo;
      limpar($('dlg-corpo'));
      if (opcoes.corpo) {
        $('dlg-corpo').appendChild(typeof opcoes.corpo === 'string'
          ? el('p', { text: opcoes.corpo }) : opcoes.corpo);
      }
      limpar($('dlg-botoes'));
      (opcoes.botoes || []).forEach(function (b) {
        $('dlg-botoes').appendChild(btn(b.texto, function () {
          terminar(typeof b.valor === 'function' ? b.valor() : b.valor);
        }, b.classe));
      });
      d.onclose = function () { if (!d.open) terminar(undefined); };
      d.showModal();
      if (opcoes.aoAbrir) opcoes.aoAbrir(terminar);
    });
  }
  function confirmar(titulo, texto, rotuloSim) {
    return dialogo({
      titulo: titulo, corpo: texto,
      botoes: [{ texto: 'Cancelar', valor: false },
        { texto: rotuloSim || 'Confirmar', valor: true, classe: 'principal' }]
    }).then(function (r) { return r === true; });
  }

  // ===================== ARMAZENAMENTO (só no aparelho) =====================
  // IndexedDB; se não houver, cai para o localStorage.
  var bd = (function () {
    var LOJAS = { musicas: 'id', dados: 'chave', leituras: 'data' };
    var db = null, usaLS = false;

    function abrir() {
      return new Promise(function (ok) {
        var req;
        function cair() { usaLS = true; ok(); }
        try { req = window.indexedDB.open('cifras-da-missa', 1); } catch (e) { return cair(); }
        req.onupgradeneeded = function () {
          var k;
          for (k in LOJAS) {
            if (!req.result.objectStoreNames.contains(k)) req.result.createObjectStore(k, { keyPath: LOJAS[k] });
          }
        };
        req.onsuccess = function () { db = req.result; ok(); };
        req.onerror = cair;
        req.onblocked = cair;
      });
    }
    function tx(loja, modo, fn) {
      return new Promise(function (ok, erro) {
        var t = db.transaction(loja, modo), r = fn(t.objectStore(loja));
        t.oncomplete = function () { ok(r ? r.result : undefined); };
        t.onerror = t.onabort = function () { erro(t.error || new Error('Falha ao gravar')); };
      });
    }
    function lsMapa(loja) {
      try { return JSON.parse(localStorage.getItem(LS + 'bd:' + loja)) || {}; } catch (e) { return {}; }
    }
    function lsMudar(loja, fn) {
      return new Promise(function (ok, erro) {
        try {
          var m = lsMapa(loja);
          fn(m);
          localStorage.setItem(LS + 'bd:' + loja, JSON.stringify(m));
          ok();
        } catch (e) { erro(e); }
      });
    }
    return {
      abrir: abrir,
      tudo: function (loja) {
        if (usaLS) { var m = lsMapa(loja); return Promise.resolve(Object.keys(m).map(function (k) { return m[k]; })); }
        return tx(loja, 'readonly', function (s) { return s.getAll(); });
      },
      ler: function (loja, chave) {
        if (usaLS) return Promise.resolve(lsMapa(loja)[chave]);
        return tx(loja, 'readonly', function (s) { return s.get(chave); });
      },
      gravar: function (loja, objetos) {
        var lista = [].concat(objetos);
        if (usaLS) return lsMudar(loja, function (m) { lista.forEach(function (o) { m[o[LOJAS[loja]]] = o; }); });
        return tx(loja, 'readwrite', function (s) { lista.forEach(function (o) { s.put(o); }); });
      },
      apagar: function (loja, chave) {
        if (usaLS) return lsMudar(loja, function (m) { delete m[chave]; });
        return tx(loja, 'readwrite', function (s) { s.delete(chave); });
      },
      esvaziar: function (loja) {
        if (usaLS) return lsMudar(loja, function (m) { Object.keys(m).forEach(function (k) { delete m[k]; }); });
        return tx(loja, 'readwrite', function (s) { s.clear(); });
      }
    };
  })();

  function pedirPersistencia() {
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});
  }

  // ===================== REPERTÓRIO =====================
  var MOMENTOS = [['entrada', 'Entrada'], ['ato', 'Ato penitencial'], ['gloria', 'Glória'], ['salmo', 'Salmo'],
    ['aclamacao', 'Aclamação'], ['ofertorio', 'Ofertório'], ['santo', 'Santo'], ['cordeiro', 'Cordeiro'],
    ['comunhao', 'Comunhão'], ['acao', 'Ação de graças'], ['final', 'Final'], ['mariano', 'Mariano'],
    ['adoracao', 'Adoração']];
  var TEMPOS = [['advento', 'Advento'], ['natal', 'Natal'], ['quaresma', 'Quaresma'], ['pascoa', 'Páscoa'],
    ['comum', 'Tempo Comum']];
  function nomeDe(lista, id) {
    for (var i = 0; i < lista.length; i++) if (lista[i][0] === id) return lista[i][1];
    return id;
  }

  var musicas = []; // cópia em memória do que está no aparelho
  function musicaPorId(id) {
    for (var i = 0; i < musicas.length; i++) if (musicas[i].id === id) return musicas[i];
    return null;
  }
  function novaMusica(titulo) {
    return { id: 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
      titulo: titulo || '', obs: '', link: '', texto: '', momentos: [], tempos: [], transp: 0, vel: 3 };
  }
  function ordenarMusicas() {
    musicas.sort(function (a, b) { return a.titulo.localeCompare(b.titulo, 'pt-BR', { sensitivity: 'base' }); });
  }
  function falhaAoGravar() { aviso('Não consegui gravar no aparelho. Verifique o espaço livre.', true); }
  function salvarMusicas(lista) {
    lista = [].concat(lista);
    lista.forEach(function (m) {
      var atual = musicaPorId(m.id);
      if (atual) musicas[musicas.indexOf(atual)] = m; else musicas.push(m);
    });
    ordenarMusicas();
    pedirPersistencia();
    return bd.gravar('musicas', lista).catch(falhaAoGravar);
  }
  function excluirMusica(id) {
    musicas = musicas.filter(function (m) { return m.id !== id; });
    return bd.apagar('musicas', id).catch(falhaAoGravar);
  }

  // Exemplos de domínio público (latim), só na primeira vez.
  function exemplos() {
    var a = novaMusica('Tantum Ergo'), b = novaMusica('Adeste Fideles');
    a.obs = 'Exemplo · domínio público'; a.exemplo = true; a.momentos = ['adoracao'];
    a.texto = [
      'D         A       D    G    D',
      'Tantum ergo Sacramentum',
      'G    D     A    D',
      'Veneremur cernui:',
      'D        A      D   G     D',
      'Et antiquum documentum',
      'G    D    A    D',
      'Novo cedat ritui:',
      'Bm         F#m     G      A',
      'Praestet fides supplementum',
      'G      D   A   D',
      'Sensuum defectui.',
      '',
      'Genitori, Genitoque',
      'Laus et jubilatio,',
      'Salus, honor, virtus quoque',
      'Sit et benedictio:',
      'Procedenti ab utroque',
      'Compar sit laudatio.',
      'G  D',
      'Amen.'].join('\n');
    b.obs = 'Exemplo · domínio público'; b.exemplo = true; b.momentos = ['entrada', 'final']; b.tempos = ['natal'];
    b.texto = [
      'G          D      G   D    G    C   G   D',
      'Adeste fideles, laeti triumphantes,',
      'Em   D   A7  D     G   D   A7   D',
      'Venite, venite in Bethlehem.',
      'G     D7  G    D    G    Am   D',
      'Natum videte Regem angelorum.',
      '',
      'G        D   G',
      'Venite adoremus,',
      'G        D   G',
      'Venite adoremus,',
      'C        G   D   Em  D7  G',
      'Venite adoremus Dominum.'].join('\n');
    return [a, b];
  }

  function chipsDe(lista, marcados, aoMudar, rotulo) {
    return el('div', { class: 'chips', role: 'group', 'aria-label': rotulo }, lista.map(function (item) {
      var b = el('button', { type: 'button', class: 'chip', text: item[1],
        'aria-pressed': marcados.indexOf(item[0]) >= 0 ? 'true' : 'false' });
      b.addEventListener('click', function () {
        var i = marcados.indexOf(item[0]);
        if (i >= 0) marcados.splice(i, 1); else marcados.push(item[0]);
        b.setAttribute('aria-pressed', i >= 0 ? 'false' : 'true');
        if (aoMudar) aoMudar();
      });
      return b;
    }));
  }
  function etiquetas(m) {
    var e = [];
    if (m.exemplo) e.push(el('span', { class: 'etiqueta exemplo', text: 'exemplo' }));
    if (!m.texto) e.push(el('span', { class: 'etiqueta exemplo', text: 'sem cifra' }));
    m.momentos.forEach(function (id) { e.push(el('span', { class: 'etiqueta', text: nomeDe(MOMENTOS, id) })); });
    m.tempos.forEach(function (id) { e.push(el('span', { class: 'etiqueta tempo', text: nomeDe(TEMPOS, id) })); });
    return e;
  }

  // ---------- Tela Músicas ----------
  var filtro = { busca: '', momento: '', tempo: '' };
  var rascunho = null; // texto colado esperando o editor

  function opcoesDe(lista, todos) {
    return [el('option', { value: '', text: todos })].concat(lista.map(function (i) {
      return el('option', { value: i[0], text: i[1] });
    }));
  }

  function montarMusicas() {
    var corpo = limpar($('musicas-corpo'));
    var campoArquivos = el('input', { type: 'file', id: 'campo-arquivos', multiple: true, hidden: true,
      accept: '.txt,.docx,.pdf,text/plain,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      onchange: aoEscolherArquivos });
    corpo.appendChild(el('div', { class: 'linha cheia' }, [
      btn('Nova música', function () { rascunho = null; ir('#editar/novo'); }, 'principal'),
      btn('Colar cifra', function () { colarCifra(null); }),
      btn('Importar arquivos', function () { campoArquivos.click(); }),
      btn('Adicionar lista de títulos', adicionarLista),
      btn('Carregar lista inicial', carregarListaInicial),
      btn('Classificar em lote', function () { ir('#lote'); })
    ]));
    corpo.appendChild(campoArquivos);
    corpo.appendChild(el('label', { class: 'campo' }, [
      el('span', { text: 'Buscar' }),
      el('input', { type: 'search', id: 'busca', placeholder: 'Título ou autor', autocomplete: 'off',
        oninput: function () { filtro.busca = this.value; desenharLista(); } })
    ]));
    corpo.appendChild(el('div', { class: 'linha cheia' }, [
      el('select', { 'aria-label': 'Filtrar por momento',
        onchange: function () { filtro.momento = this.value; desenharLista(); } }, opcoesDe(MOMENTOS, 'Todos os momentos')),
      el('select', { 'aria-label': 'Filtrar por tempo',
        onchange: function () { filtro.tempo = this.value; desenharLista(); } }, opcoesDe(TEMPOS, 'Todos os tempos'))
    ]));
    corpo.appendChild(el('p', { class: 'suave', id: 'contagem', 'aria-live': 'polite' }));
    corpo.appendChild(el('ul', { class: 'lista', id: 'lista-musicas' }));
  }

  function serveNoTempo(m, tempo) { return !m.tempos.length || m.tempos.indexOf(tempo) >= 0; }

  function desenharLista() {
    var ul = limpar($('lista-musicas')), busca = normalizar(filtro.busca);
    var vistas = musicas.filter(function (m) {
      if (busca && normalizar(m.titulo + ' ' + m.obs).indexOf(busca) < 0) return false;
      if (filtro.momento && m.momentos.indexOf(filtro.momento) < 0) return false;
      if (filtro.tempo && !serveNoTempo(m, filtro.tempo)) return false;
      return true;
    });
    vistas.forEach(function (m) {
      ul.appendChild(el('li', { class: 'item-musica' }, [
        el('button', { type: 'button', class: 'abrir', onclick: function () { fila = null; ir('#tocar/' + m.id); } }, [
          el('strong', { text: m.titulo }),
          m.obs ? el('span', { class: 'suave', text: m.obs + ' ' }) : null,
          el('span', {}, etiquetas(m))
        ]),
        btn('Editar', function () { rascunho = null; ir('#editar/' + m.id); }, 'lapis',
          { 'aria-label': 'Editar ' + m.titulo })
      ]));
    });
    $('contagem').textContent = !musicas.length ? 'Nenhuma música ainda. Comece por "Colar cifra" ou "Importar arquivos".'
      : vistas.length === musicas.length ? musicas.length + ' música(s).'
        : vistas.length + ' de ' + musicas.length + ' música(s).';
  }

  // ---------- Cadastro rápido ----------
  function colarCifra(id) {
    var destino = '#editar/' + (id || 'novo');
    var leitura = navigator.clipboard && navigator.clipboard.readText
      ? navigator.clipboard.readText() : Promise.reject(new Error('sem acesso'));
    leitura.then(function (t) {
      if (!t || !t.trim()) { aviso('Não há texto copiado. Copie a cifra e toque de novo.', true); return; }
      rascunho = { texto: limparTexto(t) };
      ir(destino);
    }, function () {
      rascunho = { texto: '' };
      ir(destino);
      aviso('Não consegui ler o texto copiado. Cole no campo "Cifra".', true);
    });
  }

  function adicionarLista() {
    var campo = el('textarea', { id: 'campo-lista', rows: '8', placeholder: 'Um título por linha' });
    dialogo({
      titulo: 'Adicionar lista de títulos',
      corpo: el('label', { class: 'campo' }, [el('span', { text: 'Um título por linha. As cifras você coloca depois.' }), campo]),
      botoes: [{ texto: 'Cancelar', valor: null },
        { texto: 'Adicionar', classe: 'principal', valor: function () { return campo.value; } }]
    }).then(function (texto) {
      if (!texto) return;
      var r = titulosNovos(texto, musicas.map(function (m) { return m.titulo; }));
      if (!r.novos.length) { aviso(r.repetidos ? 'Esses títulos já estavam na lista.' : 'Nenhum título informado.', true); return; }
      salvarMusicas(r.novos.map(novaMusica)).then(function () {
        desenharLista();
        aviso(r.novos.length + ' música(s) adicionada(s)' + (r.repetidos ? '; ' + r.repetidos + ' já existia(m).' : '.'));
      });
    });
  }

  // Lista inicial: só títulos de cantos muito conhecidos (sem letra nem cifra), já classificados.
  // Formato: [título, momentos, tempos]
  var LISTA_INICIAL = [
    ['Eis-me aqui, Senhor', 'entrada', ''], ['Deixa a luz do céu entrar', 'entrada', ''],
    ['Estaremos aqui reunidos', 'entrada', ''], ['Senhor, eis aqui o teu povo', 'entrada', ''],
    ['Alegres vamos à casa do Pai', 'entrada', ''], ['O povo de Deus', 'entrada', ''],
    ['Juntos como irmãos', 'entrada', ''], ['Hoje é tempo de louvar a Deus', 'entrada', ''],
    ['Senhor, tende piedade de nós', 'ato', ''], ['Senhor, que viestes salvar', 'ato', ''],
    ['Kyrie eleison', 'ato', ''],
    ['Glória a Deus nas alturas', 'gloria', ''],
    ['O Senhor é meu pastor', 'salmo', ''], ['Pelos prados e campinas', 'salmo comunhao', ''],
    ['Aleluia', 'aclamacao', ''], ['Buscai primeiro o Reino de Deus', 'aclamacao', ''],
    ['Eu vim para escutar', 'aclamacao', ''], ['A vossa Palavra, Senhor', 'aclamacao', ''],
    ['Louvor e glória a ti, Senhor', 'aclamacao', 'quaresma'],
    ['Ofertas singelas', 'ofertorio', ''], ['Sabes, Senhor', 'ofertorio', ''],
    ['De mãos estendidas', 'ofertorio', ''], ['Minha vida tem sentido', 'ofertorio', ''],
    ['A ti, meu Deus', 'ofertorio', ''], ['Os dons que trago aqui', 'ofertorio', ''],
    ['Um coração para amar', 'ofertorio', ''],
    ['Santo, Santo, Santo', 'santo', ''], ['Cordeiro de Deus', 'cordeiro', ''],
    ['A barca (Tu te abeiraste da praia)', 'comunhao', ''], ['Eu quis comer esta ceia agora', 'comunhao', ''],
    ['Vós sois o caminho, a verdade e a vida', 'comunhao', ''], ['O pão da vida', 'comunhao', ''],
    ['Vem, e eu mostrarei', 'comunhao', ''], ['Antes da morte e ressurreição', 'comunhao', ''],
    ['Prova de amor maior não há', 'comunhao', ''], ['É bom estarmos juntos', 'comunhao', ''],
    ['Pão em todas as mesas', 'comunhao', ''], ['Cantar a beleza da vida', 'comunhao', ''],
    ['Conheço um coração', 'comunhao acao', ''], ['Jesus Cristo, ontem, hoje e sempre', 'comunhao', ''],
    ['Oração de São Francisco', 'acao', ''], ['Te amarei, Senhor', 'acao', ''],
    ['Segura na mão de Deus', 'acao final', ''], ['Oração pela família', 'acao', ''],
    ['Derrama, Senhor', 'final', ''], ['Missão de todos nós', 'final', ''],
    ['Pelas estradas da vida', 'final mariano', ''],
    ['Maria de Nazaré', 'mariano', ''], ['Imaculada, Maria de Deus', 'mariano', ''],
    ['Mãezinha do céu', 'mariano', ''], ['Viva a Mãe de Deus e nossa', 'mariano', ''],
    ['Dai-nos a bênção, ó Mãe querida', 'mariano final', ''], ['Com minha Mãe estarei', 'mariano', ''],
    ['Santa Mãe Maria, nessa travessia', 'mariano', ''], ['Ensina teu povo a rezar', 'mariano', ''],
    ['Tão sublime sacramento', 'adoracao', ''], ['Glória a Jesus na hóstia santa', 'adoracao', ''],
    ['Bendito, louvado seja', 'adoracao', ''], ['Eu te adoro, hóstia divina', 'adoracao', ''],
    ['Vem, Senhor Jesus', 'entrada', 'advento'], ['Ó vem, ó vem, Emanuel', 'entrada', 'advento'],
    ['Senhor, vem salvar teu povo', 'entrada', 'advento'],
    ['Noite feliz', 'comunhao final', 'natal'], ['Cristãos, vinde todos', 'entrada', 'natal'],
    ['Vinde, cristãos, vinde à porfia', 'entrada final', 'natal'],
    ['Pecador, agora é tempo', 'entrada', 'quaresma'], ['O vosso coração de pedra', 'entrada', 'quaresma'],
    ['Eis o tempo de conversão', 'entrada', 'quaresma'], ['Vitória, tu reinarás', 'final', 'quaresma'],
    ['O Senhor ressurgiu, aleluia', 'entrada', 'pascoa'], ['Cristo ressuscitou, aleluia', 'final', 'pascoa'],
    ['Vem, Espírito Santo, vem', 'entrada', 'pascoa'], ['A nós descei, divina luz', 'entrada', 'pascoa'],
    ['Envia teu Espírito, Senhor', 'salmo', 'pascoa']
  ];

  function carregarListaInicial() {
    var r = titulosNovos(LISTA_INICIAL.map(function (i) { return i[0]; }).join('\n'),
      musicas.map(function (m) { return m.titulo; }));
    if (!r.novos.length) { aviso('A lista inicial já está toda no seu repertório.'); return; }
    confirmar('Carregar a lista inicial?',
      'Entram ' + r.novos.length + ' músicas conhecidas, só com o nome, já marcadas por momento e tempo. ' +
      'A cifra você cola depois em cada uma. As que o grupo não canta podem ser excluídas.', 'Carregar')
      .then(function (sim) {
        if (!sim) return;
        var novas = LISTA_INICIAL.filter(function (i) { return r.novos.indexOf(i[0]) >= 0; }).map(function (i) {
          var m = novaMusica(i[0]);
          m.momentos = i[1] ? i[1].split(' ') : [];
          m.tempos = i[2] ? i[2].split(' ') : [];
          return m;
        });
        salvarMusicas(novas).then(function () {
          desenharLista();
          aviso(novas.length + ' músicas adicionadas. Toque em uma delas para colar a cifra.');
        });
      });
  }

  // ---------- Importar arquivos ----------
  function lerBuffer(arquivo) {
    if (arquivo.arrayBuffer) return arquivo.arrayBuffer();
    return new Promise(function (ok, erro) {
      var l = new FileReader();
      l.onload = function () { ok(l.result); };
      l.onerror = function () { erro(l.error); };
      l.readAsArrayBuffer(arquivo);
    });
  }

  function aoEscolherArquivos(ev) {
    var campo = ev.target, arquivos = [].slice.call(campo.files || []);
    if (!arquivos.length) return;
    aviso('Lendo ' + arquivos.length + ' arquivo(s)…');
    // Lê todos os arquivos por inteiro ANTES de limpar o campo:
    // no Android, limpar antes faz o arquivo chegar vazio.
    Promise.all(arquivos.map(function (a) {
      return lerBuffer(a).then(function (buf) { return { nome: a.name, buf: buf }; },
        function () { return { nome: a.name, buf: null }; });
    })).then(function (lidos) {
      campo.value = '';
      return importar(lidos);
    });
  }

  function decodificar(buf) {
    try { return new TextDecoder('utf-8', { fatal: true }).decode(buf); }
    catch (e) { return new TextDecoder('windows-1252').decode(buf); }
  }

  function textoDoPdf(buf) {
    return carregarScript('vendor/pdf.min.js').then(function () {
      window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'vendor/pdf.worker.min.js';
      return window.pdfjsLib.getDocument({ data: buf }).promise;
    }).then(function (doc) {
      var paginas = [], n = 1;
      function proxima() {
        if (n > doc.numPages) return paginas.join('\n\n');
        return doc.getPage(n++).then(function (p) { return p.getTextContent(); }).then(function (c) {
          paginas.push(linhasDoPdf(c.items.map(function (i) {
            return { str: i.str, x: i.transform[4], y: i.transform[5], w: i.width, h: i.height };
          })));
          return proxima();
        });
      }
      return proxima();
    });
  }

  function textoDoArquivo(nome, buf) {
    var ext = (/\.([a-z0-9]+)$/i.exec(nome) || [])[1];
    ext = ext ? ext.toLowerCase() : '';
    if (!buf || !buf.byteLength) return Promise.reject(new Error('arquivo vazio'));
    if (ext === 'pdf') return textoDoPdf(buf);
    if (ext === 'docx') {
      return carregarScript('vendor/mammoth.browser.min.js').then(function () {
        return window.mammoth.extractRawText({ arrayBuffer: buf });
      }).then(function (r) { return r.value.replace(/\r/g, '').replace(/\n\n/g, '\n'); });
    }
    if (ext === 'txt' || ext === '') return Promise.resolve(decodificar(buf));
    return Promise.reject(new Error('formato não aceito'));
  }

  function importar(lidos) {
    var prontas = [], falhas = [], i = 0;
    function proximo() {
      if (i >= lidos.length) return Promise.resolve();
      var a = lidos[i++];
      return textoDoArquivo(a.nome, a.buf).then(function (texto) {
        texto = limparTexto(texto);
        if (!texto) throw new Error('sem texto');
        var titulo = a.nome.replace(/\.[a-z0-9]+$/i, '').replace(/[_]+/g, ' ').replace(/\s+/g, ' ').trim();
        // Se já existe a música com esse título e sem cifra, a cifra entra nela.
        var m = null, k = normalizar(titulo);
        musicas.concat(prontas).forEach(function (x) { if (!m && !x.texto && normalizar(x.titulo) === k) m = x; });
        if (!m) m = novaMusica(titulo);
        m.texto = texto;
        if (prontas.indexOf(m) < 0) prontas.push(m);
      }).catch(function (e) { falhas.push(a.nome + ' (' + (e && e.message || 'erro') + ')'); }).then(proximo);
    }
    return proximo().then(function () {
      return prontas.length ? salvarMusicas(prontas) : null;
    }).then(function () {
      if ($('lista-musicas')) desenharLista();
      aviso(prontas.length + ' música(s) importada(s).' + (falhas.length ? ' Falhou: ' + falhas.join(', ') : ''),
        falhas.length > 0);
    });
  }

  // ---------- Editor ----------
  function campoTexto(rotulo, id, valor, attrs) {
    var a = { type: 'text', id: id, value: valor || '', autocomplete: 'off' }, k;
    for (k in (attrs || {})) a[k] = attrs[k];
    return el('label', { class: 'campo' }, [el('span', { text: rotulo }), el('input', a)]);
  }

  function mostrarEditor(param) {
    var tela = limpar($('tela-extra')), original = param === 'novo' ? null : musicaPorId(param);
    if (param !== 'novo' && !original) { aviso('Música não encontrada.', true); ir('#musicas'); return; }
    var m = original ? JSON.parse(JSON.stringify(original)) : novaMusica();
    if (rascunho) {
      m.texto = rascunho.texto;
      if (!m.titulo) m.titulo = sugerirTitulo(m.texto);
      rascunho = null;
    }
    var cifra = el('textarea', { id: 'ed-texto', class: 'cifra', spellcheck: 'false', autocapitalize: 'off' });
    cifra.value = m.texto;

    function salvar() {
      m.titulo = $('ed-titulo').value.replace(/\s+/g, ' ').trim();
      m.obs = $('ed-obs').value.trim();
      m.link = $('ed-link').value.trim();
      m.texto = limparTexto(cifra.value);
      if (!m.titulo) { aviso('Escreva o título da música.', true); $('ed-titulo').focus(); return; }
      if (m.link && !/^https?:\/\//i.test(m.link)) m.link = 'https://' + m.link;
      salvarMusicas(m).then(function () {
        aviso('Música salva.');
        ir(m.texto ? '#tocar/' + m.id : '#musicas');
      });
    }

    tela.appendChild(el('h1', { tabindex: '-1', text: original ? 'Editar música' : 'Nova música' }));
    tela.appendChild(campoTexto('Título', 'ed-titulo', m.titulo));
    tela.appendChild(campoTexto('Autor ou observação', 'ed-obs', m.obs));
    tela.appendChild(campoTexto('Link (vídeo ou página da cifra)', 'ed-link', m.link, { inputmode: 'url' }));
    tela.appendChild(el('h3', { text: 'Momento da missa' }));
    tela.appendChild(chipsDe(MOMENTOS, m.momentos, null, 'Momento da missa'));
    tela.appendChild(el('h3', { text: 'Tempo litúrgico' }));
    tela.appendChild(el('p', { class: 'suave', text: 'Nenhum marcado = serve o ano todo.' }));
    tela.appendChild(chipsDe(TEMPOS, m.tempos, null, 'Tempo litúrgico'));
    tela.appendChild(el('label', { class: 'campo' }, [
      el('span', { text: 'Cifra (acordes na linha de cima da letra)' }), cifra]));
    tela.appendChild(el('div', { class: 'linha cheia' }, [
      btn('Salvar', salvar, 'principal'),
      btn('Cancelar', function () { ir(original && original.texto ? '#tocar/' + m.id : '#musicas'); }),
      original ? btn('Excluir', function () {
        confirmar('Excluir "' + original.titulo + '"?', 'A música sai deste aparelho e não dá para desfazer.', 'Excluir')
          .then(function (sim) {
            if (!sim) return;
            excluirMusica(m.id).then(function () { aviso('Música excluída.'); ir('#musicas'); });
          });
      }, 'perigo') : null
    ]));
  }

  // ---------- Classificar em lote ----------
  function mostrarLote() {
    var tela = limpar($('tela-extra')), soSem = false, ul = el('ul', { class: 'lista' });
    function desenhar() {
      limpar(ul);
      musicas.forEach(function (m) {
        if (soSem && m.momentos.length) return;
        function gravar() { salvarMusicas(m); }
        ul.appendChild(el('li', { class: 'item-lote' }, [
          el('strong', { text: m.titulo }),
          chipsDe(MOMENTOS, m.momentos, gravar, 'Momentos de ' + m.titulo),
          chipsDe(TEMPOS, m.tempos, gravar, 'Tempos de ' + m.titulo)
        ]));
      });
      if (!ul.firstChild) ul.appendChild(el('li', { class: 'item-lote', text: 'Nenhuma música para classificar.' }));
    }
    var alternar = btn('Só as sem momento', function () {
      soSem = !soSem;
      alternar.setAttribute('aria-pressed', soSem ? 'true' : 'false');
      desenhar();
    }, '', { 'aria-pressed': 'false' });
    tela.appendChild(el('h1', { tabindex: '-1', text: 'Classificar em lote' }));
    tela.appendChild(el('p', { class: 'suave', text: 'Toque nos momentos e tempos de cada música. Cada toque já fica salvo.' }));
    tela.appendChild(el('div', { class: 'linha' }, [btn('← Voltar', function () { ir('#musicas'); }), alternar]));
    tela.appendChild(ul);
    desenhar();
  }

  // ===================== TELA DE TOCAR =====================
  var fila = null; // { ids: [], rotulos: [], pos } quando se toca a missa inteira
  var trava = null;
  var rolagem = { ativa: false, quadro: 0, ultimo: 0, resto: 0, vel: 3, botao: null };

  function acenderTela() {
    if (!('wakeLock' in navigator)) return;
    navigator.wakeLock.request('screen').then(function (t) { trava = t; }).catch(function () {});
  }
  function soltarTela() { if (trava) { trava.release().catch(function () {}); trava = null; } }
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible' && document.body.classList.contains('tocando')) acenderTela();
  });

  function pararRolagem() {
    rolagem.ativa = false;
    cancelAnimationFrame(rolagem.quadro);
    if (rolagem.botao) { rolagem.botao.textContent = '▶ Rolar'; rolagem.botao.setAttribute('aria-pressed', 'false'); }
  }
  function passoRolagem(agora) {
    if (!rolagem.ativa) return;
    var dt = Math.min(agora - rolagem.ultimo, 100), px;
    rolagem.ultimo = agora;
    rolagem.resto += (4 + (rolagem.vel - 1) * 6) * dt / 1000; // de 4 a 58 px por segundo
    px = Math.floor(rolagem.resto);
    if (px >= 1) { rolagem.resto -= px; window.scrollBy(0, px); }
    if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 1) pararRolagem();
    else rolagem.quadro = requestAnimationFrame(passoRolagem);
  }
  function alternarRolagem() {
    if (rolagem.ativa) { pararRolagem(); return; }
    rolagem.ativa = true; rolagem.resto = 0; rolagem.ultimo = performance.now();
    if (rolagem.botao) { rolagem.botao.textContent = '⏸ Parar'; rolagem.botao.setAttribute('aria-pressed', 'true'); }
    rolagem.quadro = requestAnimationFrame(passoRolagem);
  }

  function desenharCifra(pre, m) {
    var bemois = lerPref('acidentes', 'sustenidos') === 'bemois';
    limpar(pre);
    m.texto.split('\n').forEach(function (linha) {
      if (ehLinhaDeAcordes(linha)) {
        pre.appendChild(el('span', { class: 'ac', text: transporLinha(linha, m.transp || 0, bemois) }));
        pre.appendChild(document.createTextNode('\n'));
      } else pre.appendChild(document.createTextNode(linha + '\n'));
    });
  }

  function grupo(rotulo, menos, mais, valor) {
    return el('div', { class: 'grupo', role: 'group', 'aria-label': rotulo }, [
      btn(menos[0], menos[1], '', { 'aria-label': menos[2] }), valor,
      btn(mais[0], mais[1], '', { 'aria-label': mais[2] })]);
  }

  function mostrarTocar(id) {
    var tela = limpar($('tela-extra')), m = musicaPorId(id);
    if (!m) { aviso('Música não encontrada.', true); ir('#musicas'); return; }
    var naFila = fila && fila.ids[fila.pos] === id;
    if (!naFila) fila = null;
    document.body.classList.add('tocando');
    acenderTela();
    aoSairDaRota = function () { pararRolagem(); soltarTela(); rolagem.botao = null; };

    var pre = el('pre', { class: 'cifra', id: 'cifra', onclick: function () { if (rolagem.ativa) pararRolagem(); } });
    var letra = Math.min(40, Math.max(12, parseInt(lerPref('letra', '20'), 10) || 20));
    var rotTom = el('span'), rotLetra = el('span'), rotVel = el('span');
    rolagem.vel = Math.min(10, Math.max(1, m.vel || 3));

    function atualizar() {
      var t = m.transp || 0;
      rotTom.textContent = 'Tom ' + (t > 0 ? '+' + t : t < 0 ? '−' + (-t) : '0');
      rotLetra.textContent = letra + 'px';
      rotVel.textContent = 'Vel. ' + rolagem.vel;
      pre.style.fontSize = letra + 'px';
      if (m.texto) desenharCifra(pre, m);
    }
    function tom(d) { m.transp = ((m.transp || 0) + d) % 12; salvarMusicas(m); atualizar(); }
    function tamanho(d) { letra = Math.min(40, Math.max(12, letra + d)); gravarPref('letra', String(letra)); atualizar(); }
    function velocidade(d) { rolagem.vel = Math.min(10, Math.max(1, rolagem.vel + d)); m.vel = rolagem.vel; salvarMusicas(m); atualizar(); }

    var barra = el('div', { class: 'tocar-barra' });
    barra.appendChild(btn('←', function () { ir(naFila ? '#hoje' : '#musicas'); }, '', { 'aria-label': 'Voltar' }));
    if (naFila) {
      barra.appendChild(btn('◀ Anterior', function () { fila.pos--; ir('#tocar/' + fila.ids[fila.pos]); }, '',
        { disabled: fila.pos === 0 }));
      barra.appendChild(btn('Próxima ▶', function () { fila.pos++; ir('#tocar/' + fila.ids[fila.pos]); }, 'principal',
        { disabled: fila.pos >= fila.ids.length - 1 }));
    }
    if (m.texto) {
      barra.appendChild(grupo('Tom', ['−', function () { tom(-1); }, 'Baixar meio tom'],
        ['+', function () { tom(1); }, 'Subir meio tom'], rotTom));
      barra.appendChild(grupo('Tamanho da letra', ['A−', function () { tamanho(-2); }, 'Diminuir a letra'],
        ['A+', function () { tamanho(2); }, 'Aumentar a letra'], null));
      rolagem.botao = btn('▶ Rolar', alternarRolagem, '', { 'aria-pressed': 'false' });
      barra.appendChild(rolagem.botao);
      barra.appendChild(grupo('Velocidade da rolagem', ['−', function () { velocidade(-1); }, 'Rolar mais devagar'],
        ['+', function () { velocidade(1); }, 'Rolar mais rápido'], rotVel));
    }
    if (m.link) barra.appendChild(el('a', { class: 'btn', href: m.link, target: '_blank', rel: 'noopener noreferrer', text: 'Abrir link' }));
    barra.appendChild(btn('Editar', function () { rascunho = null; ir('#editar/' + m.id); }));
    tela.appendChild(barra);

    if (naFila) {
      tela.appendChild(el('p', { class: 'rubrica',
        text: (fila.pos + 1) + ' de ' + fila.ids.length + ' · ' + fila.rotulos[fila.pos] }));
      if (fila.notas && fila.notas[fila.pos]) tela.appendChild(el('div', { class: 'caixa', text: fila.notas[fila.pos] }));
    }
    tela.appendChild(el('h1', { tabindex: '-1', text: m.titulo }));
    if (m.obs) tela.appendChild(el('p', { class: 'suave', text: m.obs }));
    if (m.texto) tela.appendChild(pre);
    else {
      tela.appendChild(el('div', { class: 'caixa aviso-caixa' }, [
        el('p', {}, [el('strong', { text: 'Esta música ainda não tem cifra.' })]),
        el('p', { text: 'Com internet: procure a cifra, copie o texto, volte aqui e toque em "Colar cifra". ' +
          'Depois de colada, ela fica no aparelho e abre sem internet.' }),
        el('div', { class: 'linha' }, [
          el('a', { class: 'btn', target: '_blank', rel: 'noopener noreferrer', text: 'Procurar a cifra na internet',
            href: m.link || 'https://www.google.com/search?q=' + encodeURIComponent('cifra ' + m.titulo) }),
          btn('Colar cifra', function () { colarCifra(m.id); }, 'principal')])
      ]));
    }
    atualizar();
  }

  // ===================== DATAS =====================
  var DIAS = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
  var MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto',
    'setembro', 'outubro', 'novembro', 'dezembro'];
  function dois(v) { return (v < 10 ? '0' : '') + v; }
  function isoDe(d) { return d.getFullYear() + '-' + dois(d.getMonth() + 1) + '-' + dois(d.getDate()); }
  function dataDe(iso) { var p = iso.split('-'); return new Date(+p[0], +p[1] - 1, +p[2], 12); }
  function hojeISO() { return isoDe(new Date()); }
  function somaDias(iso, k) { var d = dataDe(iso); d.setDate(d.getDate() + k); return isoDe(d); }
  function porExtenso(iso) {
    var d = dataDe(iso);
    return DIAS[d.getDay()] + ', ' + d.getDate() + ' de ' + MESES[d.getMonth()] + ' de ' + d.getFullYear();
  }
  function proximoDomingo() { var h = hojeISO(); return somaDias(h, (7 - dataDe(h).getDay()) % 7); }

  // ===================== TEMA =====================
  function marcarOpcoes(atributo, valor) {
    [].forEach.call(document.querySelectorAll('[' + atributo + ']'), function (b) {
      b.setAttribute('aria-pressed', b.getAttribute(atributo) === valor ? 'true' : 'false');
    });
  }
  function aplicarTema() {
    var tema = lerPref('tema', 'claro') === 'escuro' ? 'escuro' : 'claro';
    document.documentElement.setAttribute('data-tema', tema);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', tema === 'escuro' ? '#000000' : '#ffffff');
    marcarOpcoes('data-tema-op', tema);
    marcarOpcoes('data-acid-op', lerPref('acidentes', 'sustenidos'));
  }

  // ===================== TELA MISSA =====================
  var NOME_TEMPO = { advento: 'Advento', natal: 'Natal', quaresma: 'Quaresma', pascoa: 'Páscoa', comum: 'Tempo Comum' };
  var NOME_COR = { roxo: 'Roxo', verde: 'Verde', branco: 'Branco', vermelho: 'Vermelho', rosa: 'Rosa' };
  var NOME_GRAU = { solenidade: 'Solenidade', festa: 'Festa', domingo: 'Domingo', feria: 'Dia de semana',
    oitava: 'Oitava', 'semana-santa': 'Semana Santa', comemoracao: 'Comemoração' };
  var dataAtual = hojeISO();

  function marca(nome, tem, detalhe) {
    return el('li', { class: tem ? '' : 'nao',
      text: (tem ? '✓ ' : '✕ Sem ') + nome + (tem && detalhe ? ': ' + detalhe : '') });
  }

  function desenharMissa() {
    var info = window.litInfo(dataAtual);
    $('campo-data').value = dataAtual;
    $('cel-data').textContent = porExtenso(dataAtual) + (dataAtual === hojeISO() ? ' (hoje)' : '');
    $('cel-nome').textContent = info.nome;
    $('cel-grau').textContent = NOME_GRAU[info.grau] + (info.transferida ? ' (transferida)' : '');
    $('cel-faixa').setAttribute('data-cor', info.cor);
    $('cel-tempo').textContent = NOME_TEMPO[info.tempo];
    $('cel-cor').textContent = NOME_COR[info.cor];
    $('cel-ano').textContent = 'Domingos: Ano ' + info.anoDomingo + '\nSemana: Ano ' + info.anoSemana;
    var m = limpar($('cel-marcas'));
    m.appendChild(marca('Glória', info.gloria));
    m.appendChild(marca('Aleluia', info.aleluia));
    if (info.sequencia) m.appendChild(marca('Sequência', true, info.sequenciaNome));
    desenharRoteiro(info);
    nomeECorDaApi();
  }

  function irParaData(iso) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return;
    dataAtual = iso;
    desenharMissa();
  }

  function ligarMissa() {
    $('btn-ant').addEventListener('click', function () { irParaData(somaDias(dataAtual, -1)); });
    $('btn-prox').addEventListener('click', function () { irParaData(somaDias(dataAtual, 1)); });
    $('btn-hoje').addEventListener('click', function () { irParaData(hojeISO()); });
    $('btn-domingo').addEventListener('click', function () { irParaData(proximoDomingo()); });
    $('campo-data').addEventListener('change', function () { irParaData(this.value); });
  }

  // ===================== LEITURAS DO DIA (API pública; cada dia fica guardado no aparelho) =====================
  var API_LITURGIA = 'https://liturgia.up.railway.app/v2/';
  var leiturasMem = {};

  function leituraGuardada(iso) {
    if (leiturasMem[iso]) return Promise.resolve(leiturasMem[iso]);
    return bd.ler('leituras', iso).then(function (r) {
      if (r) leiturasMem[iso] = r;
      return r || null;
    }).catch(function () { return null; });
  }
  function buscarLeitura(iso) {
    var p = iso.split('-'), corte = window.AbortController ? new AbortController() : null;
    var relogio = setTimeout(function () { if (corte) corte.abort(); }, 15000);
    return fetch(API_LITURGIA + '?dia=' + (+p[2]) + '&mes=' + (+p[1]) + '&ano=' + p[0],
      corte ? { signal: corte.signal } : {}).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }).then(function (j) {
      clearTimeout(relogio);
      if (!j || !j.liturgia || !j.leituras) throw new Error('resposta inesperada');
      var reg = { data: iso, liturgia: String(j.liturgia), cor: String(j.cor || ''),
        leituras: j.leituras, antifonas: j.antifonas || {} };
      leiturasMem[iso] = reg;
      pedirPersistencia();
      return bd.gravar('leituras', reg).catch(function () {}).then(function () { return reg; });
    }, function (e) { clearTimeout(relogio); throw e; });
  }
  function obterLeitura(iso) {
    return leituraGuardada(iso).then(function (r) { return r || buscarLeitura(iso); });
  }
  function refraoDoSalmo(reg) {
    var s = reg && reg.leituras && [].concat(reg.leituras.salmo || [])[0];
    return s && s.refrao ? String(s.refrao) : '';
  }
  function corDaApi(texto) {
    var n = normalizar(texto || ''), cores = ['roxo', 'verde', 'branco', 'vermelho', 'rosa'], i;
    for (i = 0; i < cores.length; i++) if (n.indexOf(cores[i]) >= 0) return cores[i];
    return null;
  }

  // Com internet (ou com o dia já guardado), nome e cor vêm da API; sem isso, vale o cálculo do lit.js.
  var relogioApi = null;
  function aplicarApiNoCartao(iso, reg) {
    if (iso !== dataAtual || !reg) return;
    var cor = corDaApi(reg.cor);
    $('cel-nome').textContent = reg.liturgia;
    if (cor) { $('cel-faixa').setAttribute('data-cor', cor); $('cel-cor').textContent = NOME_COR[cor]; }
    $('cel-fonte').textContent = 'Nome e cor conforme a liturgia diária (internet).';
  }
  function nomeECorDaApi() {
    var iso = dataAtual;
    clearTimeout(relogioApi);
    $('cel-fonte').textContent = 'Nome e cor calculados no aparelho.';
    leituraGuardada(iso).then(function (reg) {
      if (reg) { aplicarApiNoCartao(iso, reg); return; }
      if (navigator.onLine === false) return;
      relogioApi = setTimeout(function () {
        buscarLeitura(iso).then(function (r) {
          if (iso !== dataAtual) return;
          aplicarApiNoCartao(iso, r);
          desenharRoteiro(window.litInfo(iso));
        }).catch(function () { /* sem internet: fica o cálculo */ });
      }, 700);
    });
  }

  function montarLeituras() {
    var corpo = limpar($('leituras-corpo'));
    function mudar(k) { return function () { dataAtual = k === 0 ? hojeISO() : somaDias(dataAtual, k); mostrarLeituras(); }; }
    corpo.appendChild(el('div', { class: 'barra-data', role: 'group', 'aria-label': 'Escolher a data' }, [
      btn('◀', mudar(-1), '', { 'aria-label': 'Dia anterior' }),
      el('div', { class: 'data-centro', id: 'leit-data' }),
      btn('▶', mudar(1), '', { 'aria-label': 'Próximo dia' })]));
    corpo.appendChild(el('div', { class: 'linha cheia' }, [
      btn('Hoje', mudar(0)),
      btn('Guardar os próximos 8 dias', guardarProximos, '', { id: 'btn-guardar8' })]));
    corpo.appendChild(el('div', { id: 'leit-conteudo', 'aria-live': 'polite' }));
  }

  function blocoLeitura(titulo, lista) {
    lista = [].concat(lista || []).filter(function (i) { return i && typeof i === 'object' && i.texto; });
    if (!lista.length) return null;
    var s = el('section', { class: 'leitura' }, [el('h3', { text: titulo })]);
    lista.forEach(function (i, n) {
      if (n) s.appendChild(el('p', { class: 'rubrica', text: 'Ou' }));
      if (i.referencia) s.appendChild(el('p', {}, [el('strong', { text: String(i.referencia) })]));
      if (i.titulo) s.appendChild(el('p', { class: 'suave', text: String(i.titulo) }));
      if (i.refrao) s.appendChild(el('p', {}, [el('strong', { text: 'R. ' + i.refrao })]));
      s.appendChild(el('div', { class: 'texto', text: String(i.texto) }));
    });
    return s;
  }

  function mostrarLeituras() {
    var iso = dataAtual, c = limpar($('leit-conteudo'));
    $('leit-data').textContent = porExtenso(iso);
    c.appendChild(el('p', { class: 'suave', text: 'Buscando as leituras…' }));
    obterLeitura(iso).then(function (reg) {
      if (iso !== dataAtual) return;
      var l = reg.leituras, a = reg.antifonas || {};
      limpar(c);
      c.appendChild(el('h2', { text: reg.liturgia }));
      if (reg.cor) c.appendChild(el('p', { class: 'rubrica', text: 'Cor: ' + reg.cor }));
      [blocoLeitura('Antífona de entrada', a.entrada ? [{ texto: a.entrada }] : []),
        blocoLeitura('Primeira leitura', l.primeiraLeitura),
        blocoLeitura('Salmo responsorial', l.salmo),
        blocoLeitura('Segunda leitura', l.segundaLeitura),
        blocoLeitura('Evangelho', l.evangelho),
        blocoLeitura('Antífona da comunhão', a.comunhao ? [{ texto: a.comunhao }] : [])
      ].forEach(function (b) { if (b) c.appendChild(b); });
      c.appendChild(el('p', { class: 'suave', text: 'Este dia está guardado no aparelho e abre sem internet.' }));
    }, function () {
      if (iso !== dataAtual) return;
      limpar(c);
      c.appendChild(el('div', { class: 'caixa aviso-caixa' }, [
        el('p', {}, [el('strong', { text: 'Não consegui buscar as leituras deste dia.' })]),
        el('p', { text: navigator.onLine === false
          ? 'O aparelho está sem internet e este dia não foi guardado antes.'
          : 'Verifique a internet e tente de novo.' }),
        el('div', { class: 'linha' }, [btn('Tentar de novo', mostrarLeituras, 'principal')])]));
    });
  }

  function guardarProximos() {
    var b = $('btn-guardar8'), i = 0, ok = 0, falhou = 0, inicio = hojeISO();
    b.disabled = true;
    aviso('Guardando as leituras de 8 dias…');
    function proximo() {
      if (i >= 8) return Promise.resolve();
      return obterLeitura(somaDias(inicio, i++)).then(function () { ok++; }, function () { falhou++; }).then(proximo);
    }
    proximo().then(function () {
      b.disabled = false;
      aviso(falhou ? ok + ' dia(s) guardado(s); ' + falhou + ' falharam. Tente de novo com internet.'
        : 'Leituras de hoje e dos próximos 7 dias guardadas no aparelho.', falhou > 0);
      if (location.hash === '#leituras') mostrarLeituras();
    });
  }

  // ===================== ROTEIRO DA MISSA (salvo por data) =====================
  var PASSOS = [['entrada', 'Entrada'], ['ato', 'Ato penitencial'], ['gloria', 'Glória'], ['salmo', 'Salmo'],
    ['aclamacao', 'Aclamação ao Evangelho'], ['ofertorio', 'Apresentação das oferendas'], ['santo', 'Santo'],
    ['cordeiro', 'Cordeiro'], ['comunhao', 'Comunhão'], ['acao', 'Ação de graças'], ['final', 'Final']];

  var roteirosMem = {};

  function escolherMusica(passo, rotulo, tempo) {
    var busca = el('input', { type: 'search', placeholder: 'Buscar pelo título', 'aria-label': 'Buscar música', autocomplete: 'off' });
    var listas = el('div'), fechar = null;
    function desenhar() {
      var b = normalizar(busca.value), indicadas = [], outras = [];
      musicas.forEach(function (m) {
        if (b && normalizar(m.titulo + ' ' + m.obs).indexOf(b) < 0) return;
        (m.momentos.indexOf(passo) >= 0 && serveNoTempo(m, tempo) ? indicadas : outras).push(m);
      });
      limpar(listas);
      [['Indicadas para este momento', indicadas], ['Todas as outras', outras]].forEach(function (g) {
        if (!g[1].length) return;
        listas.appendChild(el('h3', { text: g[0] }));
        g[1].forEach(function (m) {
          listas.appendChild(btn(m.titulo + (m.texto ? '' : ' (sem cifra)'), function () { fechar(m.id); }, 'escolha'));
        });
      });
      if (!listas.firstChild) listas.appendChild(el('p', { class: 'suave', text: musicas.length ? 'Nenhuma música com esse nome.' : 'Cadastre músicas na aba Músicas.' }));
    }
    busca.addEventListener('input', desenhar);
    desenhar();
    return dialogo({ titulo: rotulo, corpo: el('div', {}, [busca, listas]),
      botoes: [{ texto: 'Cancelar', valor: null }], aoAbrir: function (f) { fechar = f; } });
  }

  function desenharRoteiro(info) {
    var iso = dataAtual, chave = 'roteiro:' + iso, caixa = $('roteiro');
    var lido = roteirosMem[chave] ? Promise.resolve(null)
      : bd.ler('dados', chave).catch(function () { return null; });
    Promise.all([lido, leituraGuardada(iso)]).then(function (r) {
      // Um só objeto por data na memória: toques rápidos não se atropelam.
      if (!roteirosMem[chave]) roteirosMem[chave] = (r[0] && r[0].valor) || {};
      if (iso !== dataAtual) return;
      var roteiro = roteirosMem[chave], refrao = refraoDoSalmo(r[1]);
      var passos = PASSOS.filter(function (p) { return p[0] !== 'gloria' || info.gloria; });
      function gravar() {
        bd.gravar('dados', { chave: chave, valor: roteiro }).catch(falhaAoGravar);
        pedirPersistencia();
        desenharRoteiro(info);
      }
      var escolhidas = passos.filter(function (p) { return musicaPorId(roteiro[p[0]]); });
      limpar(caixa);
      caixa.appendChild(el('h2', { text: 'Roteiro da missa' }));
      caixa.appendChild(el('div', { class: 'linha cheia' }, [btn('▶ Tocar a missa', function () {
        fila = { pos: 0, ids: escolhidas.map(function (p) { return roteiro[p[0]]; }),
          rotulos: escolhidas.map(function (p) { return p[1]; }),
          notas: escolhidas.map(function (p) {
            if (p[0] === 'aclamacao' && roteiro.versiculo) return 'Versículo: ' + roteiro.versiculo;
            if (p[0] === 'salmo' && refrao) return 'Refrão: ' + refrao;
            return '';
          }) };
        ir('#tocar/' + fila.ids[0]);
      }, 'principal', { disabled: !escolhidas.length })]));
      caixa.appendChild(el('ul', { class: 'lista' }, passos.map(function (p) {
        var m = musicaPorId(roteiro[p[0]]);
        return el('li', { class: 'passo' }, [
          el('div', { class: 'info' }, [
            el('span', { class: 'rubrica', text: p[1] }),
            p[0] === 'aclamacao' && !info.aleluia ? el('strong', { class: 'refrao', text: 'Sem Aleluia' }) : null,
            p[0] === 'salmo' && refrao ? el('span', { class: 'refrao', text: 'Refrão: ' + refrao }) : null,
            p[0] === 'aclamacao' && roteiro.versiculo ? el('span', { class: 'refrao', text: 'Versículo: ' + roteiro.versiculo }) : null,
            m ? el('strong', { text: m.titulo }) : el('span', { class: 'suave', text: 'Nenhuma música escolhida' })
          ]),
          el('div', { class: 'acoes' }, [p[0] === 'aclamacao' ? btn('Versículo', function () {
            // O versículo muda a cada missa e a fonte das leituras não o traz: o músico digita.
            var campo = el('textarea', { id: 'campo-versiculo', rows: '3' });
            campo.value = roteiro.versiculo || '';
            dialogo({ titulo: 'Versículo da aclamação',
              corpo: el('label', { class: 'campo' }, [
                el('span', { text: 'A frase que o cantor canta entre os Aleluias. Deixe vazio para tirar.' }), campo]),
              botoes: [{ texto: 'Cancelar', valor: null },
                { texto: 'Salvar', classe: 'principal', valor: function () { return campo.value; } }]
            }).then(function (texto) {
              if (typeof texto !== 'string') return;
              texto = texto.replace(/\s+/g, ' ').trim();
              if (texto) roteiro.versiculo = texto; else delete roteiro.versiculo;
              gravar();
            });
          }, '', { 'aria-label': (roteiro.versiculo ? 'Mudar' : 'Escrever') + ' o versículo da aclamação' }) : null,
          btn(m ? 'Trocar' : 'Escolher', function () {
            escolherMusica(p[0], p[1], info.tempo).then(function (id) {
              if (!id) return;
              roteiro[p[0]] = id;
              gravar();
            });
          }, '', { 'aria-label': (m ? 'Trocar' : 'Escolher') + ' música: ' + p[1] }),
          m ? btn('✕', function () { delete roteiro[p[0]]; gravar(); }, '', { 'aria-label': 'Tirar a música de ' + p[1] }) : null])
        ]);
      })));
    });
  }

  // ===================== AJUSTES E CÓPIA DE SEGURANÇA =====================
  function baixarCopia() {
    Promise.all([bd.tudo('musicas'), bd.tudo('dados')]).then(function (r) {
      var copia = { app: 'cifras-da-missa', versao: 1, criada: new Date().toISOString(), musicas: r[0], dados: r[1] };
      var url = URL.createObjectURL(new Blob([JSON.stringify(copia, null, 1)], { type: 'application/json' }));
      var a = el('a', { href: url, download: 'cifras-da-missa-' + hojeISO() + '.json' });
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 30000);
      aviso('Cópia com ' + r[0].length + ' música(s) baixada. Guarde o arquivo em lugar seguro.');
    }).catch(function () { aviso('Não consegui montar a cópia de segurança.', true); });
  }

  function restaurarCopia(buf) {
    var copia;
    try { copia = JSON.parse(decodificar(buf)); } catch (e) { copia = null; }
    if (!copia || copia.app !== 'cifras-da-missa' || !Array.isArray(copia.musicas)) {
      aviso('Este arquivo não é uma cópia de segurança do Cifras da Missa.', true);
      return;
    }
    var validas = copia.musicas.filter(function (m) { return m && typeof m.id === 'string' && typeof m.titulo === 'string'; })
      .map(function (m) {
        var n = novaMusica(m.titulo);
        n.id = m.id; n.obs = String(m.obs || ''); n.link = String(m.link || ''); n.texto = String(m.texto || '');
        n.momentos = Array.isArray(m.momentos) ? m.momentos : []; n.tempos = Array.isArray(m.tempos) ? m.tempos : [];
        n.transp = +m.transp || 0; n.vel = +m.vel || 3;
        if (m.exemplo) n.exemplo = true;
        return n;
      });
    var dados = (Array.isArray(copia.dados) ? copia.dados : []).filter(function (d) { return d && typeof d.chave === 'string'; });
    confirmar('Restaurar a cópia de segurança?',
      'As ' + musicas.length + ' música(s) deste aparelho serão trocadas pelas ' + validas.length + ' da cópia.', 'Restaurar')
      .then(function (sim) {
        if (!sim) return;
        return bd.esvaziar('musicas').then(function () { return bd.gravar('musicas', validas); })
          .then(function () { return bd.esvaziar('dados'); })
          .then(function () { return bd.gravar('dados', dados); })
          .then(function () {
            musicas = validas; ordenarMusicas(); gravarPref('exemplos', '1'); roteirosMem = {};
            aviso(validas.length + ' música(s) restaurada(s).');
          }, falhaAoGravar);
      });
  }

  function montarAjustes() {
    var extra = limpar($('ajustes-extra'));
    var campoCopia = el('input', { type: 'file', id: 'campo-copia', accept: '.json,application/json', hidden: true,
      onchange: function (ev) {
        var campo = ev.target, arquivo = campo.files && campo.files[0];
        if (!arquivo) return;
        lerBuffer(arquivo).then(function (buf) { campo.value = ''; restaurarCopia(buf); },
          function () { campo.value = ''; aviso('Não consegui ler o arquivo.', true); });
      } });
    function acidentes(valor) { return function () { gravarPref('acidentes', valor); aplicarTema(); }; }
    extra.appendChild(el('h3', { id: 'rot-acid', text: 'Acordes ao trocar de tom' }));
    extra.appendChild(el('div', { class: 'linha cheia', role: 'group', 'aria-labelledby': 'rot-acid' }, [
      btn('Sustenidos (C#)', acidentes('sustenidos'), '', { 'data-acid-op': 'sustenidos' }),
      btn('Bemóis (Db)', acidentes('bemois'), '', { 'data-acid-op': 'bemois' })]));
    extra.appendChild(el('h3', { text: 'Cópia de segurança' }));
    extra.appendChild(el('p', { class: 'suave', text: 'As músicas ficam só neste aparelho. Baixe uma cópia de vez em quando.' }));
    extra.appendChild(el('div', { class: 'linha cheia' }, [
      btn('Baixar cópia', baixarCopia, 'principal'),
      btn('Restaurar cópia', function () { campoCopia.click(); })]));
    extra.appendChild(campoCopia);

    [].forEach.call(document.querySelectorAll('[data-tema-op]'), function (b) {
      b.addEventListener('click', function () {
        gravarPref('tema', b.getAttribute('data-tema-op'));
        aplicarTema();
      });
    });
    $('btn-restaurar-ajustes').addEventListener('click', function () {
      confirmar('Voltar aos ajustes iniciais?',
        'O tema e as preferências voltam ao padrão. As músicas não são apagadas.', 'Voltar ao padrão')
        .then(function (sim) {
          if (!sim) return;
          ['tema', 'acidentes', 'letra'].forEach(apagarPref);
          aplicarTema();
          aviso('Ajustes restaurados.');
        });
    });
  }

  // ===================== ROTAS =====================
  // Cada rota: { aba destacada, tela (id da seção), titulo, mostrar(parametro) }
  var rotas = {
    hoje: { aba: 'hoje', tela: 'tela-hoje', titulo: 'Missa', mostrar: desenharMissa },
    musicas: { aba: 'musicas', tela: 'tela-musicas', titulo: 'Músicas', mostrar: desenharLista },
    editar: { aba: 'musicas', tela: 'tela-extra', titulo: 'Editar música', mostrar: mostrarEditor },
    tocar: { aba: 'musicas', tela: 'tela-extra', titulo: 'Tocar', mostrar: mostrarTocar },
    lote: { aba: 'musicas', tela: 'tela-extra', titulo: 'Classificar em lote', mostrar: mostrarLote },
    leituras: { aba: 'leituras', tela: 'tela-leituras', titulo: 'Leituras', mostrar: mostrarLeituras },
    ajustes: { aba: 'ajustes', tela: 'tela-ajustes', titulo: 'Ajustes' }
  };
  var aoSairDaRota = null;
  var primeiraRota = true;

  function navegar() {
    var partes = location.hash.replace(/^#/, '').split('/');
    var nome = rotas[partes[0]] ? partes[0] : 'hoje';
    var rota = rotas[nome];
    if (aoSairDaRota) { aoSairDaRota(); aoSairDaRota = null; }
    if ($('dlg').open) $('dlg').close();
    document.body.classList.remove('tocando');
    [].forEach.call(document.querySelectorAll('.tela'), function (s) { s.hidden = s.id !== rota.tela; });
    [].forEach.call(document.querySelectorAll('nav.abas a'), function (a) {
      if (a.getAttribute('data-aba') === rota.aba) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    document.title = rota.titulo + ' · Cifras da Missa';
    window.scrollTo(0, 0);
    if (rota.mostrar) rota.mostrar(partes.slice(1).join('/'));
    if (!primeiraRota) {
      var h = $(rota.tela).querySelector('h1');
      if (h) h.focus({ preventScroll: true });
    }
    primeiraRota = false;
  }

  // ===================== INICIAR =====================
  function iniciar() {
    montarAjustes();
    aplicarTema();
    ligarMissa();
    montarMusicas();
    montarLeituras();
    bd.abrir().then(function () { return bd.tudo('musicas'); }).catch(function () { return []; }).then(function (lista) {
      musicas = lista || [];
      if (!musicas.length && lerPref('exemplos', '') !== '1') {
        gravarPref('exemplos', '1');
        return salvarMusicas(exemplos());
      }
      ordenarMusicas();
    }).then(function () {
      window.addEventListener('hashchange', navegar);
      navegar();
    });
    // Funcionar sem internet: o sw.js guarda os arquivos do app.
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(function () {});
  }
  iniciar();
})();
