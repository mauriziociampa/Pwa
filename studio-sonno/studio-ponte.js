/* Studio Sonno – ponte tra la pagina iniziale (index.html) e le app in apps/<nome>/.
   Viene caricato per primo in ogni app. Lo stato di Studio Sonno (accesso, modalità paziente)
   è conservato in sessionStorage, così funziona sia pubblicato (https) sia aperto dal computer (file).
   Un'app aperta senza passare da Studio Sonno rimanda alla pagina di accesso. */
(function () {
  'use strict';
  var KST = 'studioSonno.stato', KOUT = 'studioSonno.outbox', IDLE = 15 * 60000;
  var HOME = '../../index.html';
  var app = (location.pathname.match(/\/apps\/([^/]+)\//) || [])[1] || '';
  function leggi() { try { return JSON.parse(sessionStorage.getItem(KST) || 'null'); } catch (e) { return null; } }
  function scrivi(s) { try { sessionStorage.setItem(KST, JSON.stringify(s)); } catch (e) {} }
  var st = leggi();
  var ok = !!st && ((st.modo === 'clinico' && st.sbloccato && Date.now() - (st.ultima || 0) < IDLE) || (st.modo === 'paziente' && st.app === app));
  if (!ok) {
    if (st && st.modo === 'clinico') { st.sbloccato = false; scrivi(st); }
    location.replace(HOME);
  }
  var ponte = window.StudioPonte = {
    attivo: ok,
    app: app,
    clinico: ok && st.modo === 'clinico',
    paziente: ok && st.modo === 'paziente',
    versoArchivio: function (dati) {
      var l = []; try { l = JSON.parse(localStorage.getItem(KOUT) || '[]'); } catch (e) {}
      l.push({ ricevutoIl: new Date().toISOString(), dati: dati });
      try { localStorage.setItem(KOUT, JSON.stringify(l)); } catch (e) { alert('Spazio insufficiente sul dispositivo: invio all\'Archivio non riuscito.'); }
    }
  };
  if (!ok) return;
  function nuovaCompilazione() { var s = leggi(); if (s && s.modo === 'paziente' && s.app === app && s.nuova) { s.nuova = false; scrivi(s); return true; } return false; }
  function conclusa() {
    var s = leggi(); if (s) { s.conclusa = true; scrivi(s); }
    var b = document.getElementById('ss-bar'); if (b) { b.className = 'ss-done'; document.getElementById('ss-t').textContent = 'Compilazione conclusa · restituire il dispositivo'; }
  }
  /* attività: rinvia il blocco automatico; controllo periodico dell'inattività */
  var tAtt = 0;
  function attivita() { if (!ponte.clinico) return; var n = Date.now(); if (n - tAtt < 5000) return; tAtt = n; var s = leggi(); if (s) { s.ultima = n; scrivi(s); } }
  if (ponte.clinico) {
    attivita();
    setInterval(function () { var s = leggi(); if (!s || !s.sbloccato || Date.now() - (s.ultima || 0) > IDLE) { if (s) { s.sbloccato = false; scrivi(s); } location.replace(HOME); } }, 30000);
  }

  var OWN = ['ess', 'shi', 'meqr', 'msq', 'psas', 'qsd', 'fss', 'rusated'], ORIG = ['dbas16', 'psqi', 'isi'];
  var isOwn = OWN.indexOf(app) >= 0, isOrig = ORIG.indexOf(app) >= 0;
  var NOMI = { archivio: 'Archivio Esiti', dbas16: 'DBAS-16', psqi: 'PSQI', isi: 'ISI', ess: 'ESS', shi: 'SHI', meqr: 'MEQr', msq: 'MSQ', psas: 'PSAS', qsd: 'QSD', fss: 'FSS', rusated: 'Ru-SATED', diario: 'Diario del sonno', anamnesi: 'Scheda di anamnesi' };
  function css(t) { var s = document.createElement('style'); s.textContent = t; (document.head || document.documentElement).appendChild(s); }

  css('#ss-bar{display:flex;align-items:center;gap:8px;background:#15343f;color:#fff;padding:calc(env(safe-area-inset-top) + 6px) 10px 6px;font:600 15px -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;min-height:44px;box-sizing:border-box}'
    + '#ss-bar.ss-paz{background:#3d5a64}#ss-bar.ss-done{background:#2f6b45}'
    + '#ss-t{flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
    + '@media print{#ss-bar{display:none!important}}'
    + '#ss-bar a{color:#fff;text-decoration:none;border:1px solid rgba(255,255,255,.45);border-radius:9px;padding:6px 11px;font-weight:500;font-size:14px;white-space:nowrap}');
  /* nell'area clinico l'accesso e il PIN sono gestiti da Studio Sonno */
  if (ponte.clinico) {
    if (isOwn) css('#lock,#chPin{display:none!important}');
    if (isOrig) css('button[onclick^="lockNow"]{display:none!important}');
    if (app === 'diario') css('#clinExit,#chPin{display:none!important}');
    if (app === 'anamnesi') css('#lock,#chPin{display:none!important}');
  }
  /* in modalità paziente restano solo le schermate di compilazione */
  if (ponte.paziente) {
    if (isOwn) css('#nav a[data-r=clinico],#nav a[data-r=storico],#send,#dl,a[href="#storico"]{display:none!important}');
    if (isOrig) css('button[onclick^="openClinician"],button[onclick^="sendRecord"],button[onclick^="removeLocal"]{display:none!important}');
  }
  var fine = '<h1>Grazie</h1><div class="card"><p>La compilazione è stata registrata.</p><p><strong>Restituisca ora il dispositivo al clinico.</strong></p></div>';

  document.addEventListener('DOMContentLoaded', function () {
    /* barra di Studio Sonno in cima alla pagina */
    var bar = document.createElement('div'); bar.id = 'ss-bar';
    if (ponte.clinico) {
      bar.innerHTML = '<a href="' + HOME + '">‹ Home</a><span id="ss-t"></span><a href="' + HOME + '#blocca">Blocca</a>';
    } else {
      bar.className = 'ss-paz';
      bar.innerHTML = '<span id="ss-t"></span><a href="' + HOME + '">Termina</a>';
    }
    document.body.insertBefore(bar, document.body.firstChild);
    document.getElementById('ss-t').textContent = ponte.paziente ? 'Compilazione · ' + (NOMI[app] || app) : (NOMI[app] || app);
    var s0 = leggi(); if (ponte.paziente && s0 && s0.conclusa) conclusa();
    ['pointerdown', 'keydown'].forEach(function (ev) { document.addEventListener(ev, attivita, true); });
    try {
      if (isOwn) {
        if (ponte.clinico) {
          /* le compilazioni fatte in studio entrano subito nell'area clinico del test */
          var rc = routes.clinico;
          routes.clinico = function () { var out = rc.apply(this, arguments); var b = document.getElementById('impLocal'); if (b && clinUnlocked) b.click(); return out; };
          if (!/^#clinico/.test(location.hash)) location.hash = '#clinico'; else render();
        } else {
          routes.clinico = routes.compila; routes.storico = routes.compila;
          showDone = function () { document.getElementById('view').innerHTML = fine; conclusa(); };
          if (nuovaCompilazione()) { localStorage.removeItem(K.draft); localStorage.removeItem(K.code); }
          if (location.hash !== '#compila') location.hash = '#compila'; else render();
        }
      } else if (isOrig) {
        if (ponte.clinico) {
          lockNow = function () {};
          openClinician = function () { openList(); };
          openList();
        } else {
          openClinician = function () {};
          vDone = function () { conclusa(); return fine; };
          if (nuovaCompilazione()) pf = null;
          go('home');
        }
      } else if (app === 'diario') {
        if (ponte.clinico) showTab('clin');
      } else if (app === 'anamnesi') {
        if (ponte.clinico) {
          /* «Esporta per l'Archivio Esiti»: dentro Studio Sonno le schede vanno direttamente all'Archivio */
          esportaArchivio = function (lista) {
            var sel = lista.filter(function (x) { return normCode(x.codice); });
            if (sel.length < lista.length) alert((lista.length - sel.length) + ' schede senza codice paziente non sono state inviate all\'Archivio.');
            if (!sel.length) return;
            ponte.versoArchivio({ tipo: FILE_TIPO, versione: FILE_VERSIONE, records: sel.map(recordArchivio) });
            toast(sel.length === 1 ? 'Scheda inviata all\'Archivio Esiti (Archivio › Importa)' : sel.length + ' schede inviate all\'Archivio Esiti (Archivio › Importa)', 4000);
          };
        }
      }
    } catch (e) { console.error('Studio Sonno – ponte', e); }
  });
})();
