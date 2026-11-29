/* Pannello: griglia sonnolenza (ESS) × fatica (FSS)
   Abbina per ogni paziente le somministrazioni di ESS e FSS dello stesso timepoint
   (o, senza timepoint, quelle a distanza di non più di 7 giorni) e le colloca in quattro quadranti:
   sonnolenza = ESS > 10 (Johns, 1991); fatica = FSS-9 ≥ 4 (Krupp et al., 1989). */
(function () {
  const ESS_CUT = 10, FSS_CUT = 4, MAXGG = 7;
  const Q = {
    '00': { label: 'Né sonnolenza né fatica', fill: '#e4f1e8' },
    '01': { label: 'Fatica senza sonnolenza', fill: '#fbe7d2' },
    '10': { label: 'Sonnolenza senza fatica', fill: '#f6f1dc' },
    '11': { label: 'Sonnolenza e fatica', fill: '#f7dcd8' },
  };
  const quad = (e, f) => Q[(e > ESS_CUT ? '1' : '0') + (f >= FSS_CUT - 1e-9 ? '1' : '0')];

  function coppie(pid, ad) {
    const src = ad || S.admins;
    const ess = sortAdmins(src.filter(a => a.patientId === pid && a.testId === 'ess'));
    const fss = sortAdmins(src.filter(a => a.patientId === pid && a.testId === 'fss'));
    const usate = new Set(), out = [];
    for (const f of fss) {
      let e = f.timepoint ? ess.find(x => !usate.has(x.id) && x.timepoint === f.timepoint) : null;
      if (!e) {
        const vicine = ess.filter(x => !usate.has(x.id) && (!x.timepoint || !f.timepoint) && Math.abs(daysBetween(x.date, f.date)) <= MAXGG)
          .sort((x, y) => Math.abs(daysBetween(x.date, f.date)) - Math.abs(daysBetween(y.date, f.date)));
        e = vicine[0];
      }
      if (!e) continue;
      usate.add(e.id);
      const ve = result(e).scores.totale, vf = result(f).scores.media9, v8 = result(f).scores.media8;
      if (typeof ve !== 'number' || typeof vf !== 'number') continue;
      out.push({ e, f, ess: ve, fss: vf, fss8: v8, tp: f.timepoint || e.timepoint || '', q: quad(ve, vf) });
    }
    return out.sort((x, y) => (tpIndex(x.tp) - tpIndex(y.tp)) || x.f.date.localeCompare(y.f.date));
  }

  function grafico(cp) {
    const W = 460, H = 330, L = 44, R = 14, T = 14, B = 42;
    const x = v => L + (W - L - R) * v / 24, y = v => T + (H - T - B) * (7 - v) / 6;
    const xc = x(ESS_CUT + .5), yc = y(FSS_CUT);
    let g = '';
    g += `<rect x="${L}" y="${yc}" width="${xc - L}" height="${y(1) - yc}" fill="${Q['00'].fill}"/>`;
    g += `<rect x="${L}" y="${T}" width="${xc - L}" height="${yc - T}" fill="${Q['01'].fill}"/>`;
    g += `<rect x="${xc}" y="${yc}" width="${W - R - xc}" height="${y(1) - yc}" fill="${Q['10'].fill}"/>`;
    g += `<rect x="${xc}" y="${T}" width="${W - R - xc}" height="${yc - T}" fill="${Q['11'].fill}"/>`;
    const lab = (tx, ty, t, anchor) => `<text x="${tx}" y="${ty}" font-size="10.5" font-weight="600" fill="#5d6b71" text-anchor="${anchor}">${t}</text>`;
    g += lab(L + 6, T + 14, Q['01'].label, 'start') + lab(W - R - 6, T + 14, Q['11'].label, 'end') + lab(L + 6, y(1) - 7, Q['00'].label, 'start') + lab(W - R - 6, y(1) - 7, Q['10'].label, 'end');
    for (let v = 0; v <= 24; v += 4) g += `<line x1="${x(v)}" x2="${x(v)}" y1="${T}" y2="${y(1)}" stroke="#000" stroke-opacity=".06"/><text x="${x(v)}" y="${y(1) + 14}" font-size="10" text-anchor="middle" fill="#5d6b71">${v}</text>`;
    for (let v = 1; v <= 7; v++) g += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="#000" stroke-opacity=".06"/><text x="${L - 6}" y="${y(v) + 3.5}" font-size="10" text-anchor="end" fill="#5d6b71">${v}</text>`;
    g += `<line x1="${xc}" x2="${xc}" y1="${T}" y2="${y(1)}" stroke="#b5641c" stroke-dasharray="4 3"/><line x1="${L}" x2="${W - R}" y1="${yc}" y2="${yc}" stroke="#b5641c" stroke-dasharray="4 3"/>`;
    g += `<text x="${(L + W - R) / 2}" y="${H - 8}" font-size="10.5" text-anchor="middle" fill="#1d2a30">ESS (sonnolenza, 0–24; soglia &gt; 10)</text>`;
    g += `<text transform="translate(12 ${(T + y(1)) / 2}) rotate(-90)" font-size="10.5" text-anchor="middle" fill="#1d2a30">FSS-9 (fatica, 1–7; soglia ≥ 4)</text>`;
    if (cp.length > 1) g += `<polyline fill="none" stroke="#1f4e5f" stroke-width="1.6" stroke-opacity=".55" points="${cp.map(c => x(c.ess) + ',' + y(c.fss)).join(' ')}"/>`;
    cp.forEach((c, i) => {
      g += `<circle cx="${x(c.ess)}" cy="${y(c.fss)}" r="${i === cp.length - 1 ? 5.5 : 4.5}" fill="${i === cp.length - 1 ? '#1f4e5f' : '#fff'}" stroke="#1f4e5f" stroke-width="2"/>`;
      g += `<text x="${x(c.ess) + 8}" y="${y(c.fss) - 6}" font-size="10" font-weight="600" fill="#1d2a30">${esc(c.tp || fmtDate(c.f.date))}</text>`;
    });
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Griglia ESS per FSS">${g}</svg>`;
  }

  registerPanel({
    id: 'ess-fss',
    html(p, forPrint) {
      const cp = coppie(p.id);
      const hasE = S.admins.some(a => a.patientId === p.id && a.testId === 'ess'), hasF = S.admins.some(a => a.patientId === p.id && a.testId === 'fss');
      if (!hasE || !hasF) return '';
      const nota = `Abbinamento per timepoint o, in mancanza, entro ${MAXGG} giorni. Sonnolenza: ESS &gt; 10 (Johns, 1991). Fatica: FSS-9 ≥ 4 (Krupp et al., 1989). Nell'insonnia è frequente il quadrante «fatica senza sonnolenza»; sonnolenza elevata orienta verso apnee, ipersonnie o privazione di sonno. Il punto pieno è la rilevazione più recente.`;
      if (!cp.length) return `<div class="${forPrint ? '' : 'card'}">${forPrint ? '<h2>Sonnolenza × fatica (ESS × FSS)</h2>' : '<h2 style="margin-top:0">Sonnolenza × fatica</h2>'}<p class="muted">ESS e FSS presenti ma senza somministrazioni abbinabili (stesso timepoint o entro ${MAXGG} giorni).</p></div>`;
      const tab = `<table><thead><tr><th>Timepoint</th><th>Data ESS</th><th>Data FSS</th><th class="num">ESS</th><th class="num">FSS-9</th><th class="num">FSS-8</th><th>Quadrante</th></tr></thead><tbody>
        ${cp.map(c => `<tr><td>${esc(tpLabel(c.tp))}</td><td>${fmtDate(c.e.date)}</td><td>${fmtDate(c.f.date)}</td><td class="num">${fmtNum(c.ess, 0)}</td><td class="num">${fmtNum(c.fss, 2)}</td><td class="num">${fmtNum(c.fss8, 2)}</td><td>${esc(c.q.label)}</td></tr>`).join('')}</tbody></table>`;
      if (forPrint) return `<h2>Sonnolenza × fatica (ESS × FSS)</h2><div class="block">${grafico(cp)}</div>${tab}<p class="small">${nota}</p>`;
      return `<div class="card"><div class="row"><h2 style="margin:0">Sonnolenza × fatica</h2><span class="muted">ESS × FSS</span></div>${grafico(cp)}<div class="table-wrap" style="margin-top:10px">${tab}</div><p class="muted" style="font-size:.8rem">${nota}</p></div>`;
    },
    sheet(tids, pats, ad) {
      if (!tids.includes('ess') || !tids.includes('fss')) return null;
      const rows = [];
      for (const p of pats) for (const c of coppie(p.id, ad)) rows.push({
        codice: p.code, gruppo: p.gruppo || '', timepoint: c.tp, tp_ordine: tpIndex(c.tp) === 999 ? '' : tpIndex(c.tp),
        data_ess: localDate(c.e.date), data_fss: localDate(c.f.date), giorni_tra: daysBetween(c.e.date, c.f.date),
        ess_totale: c.ess, fss9_media: roundTo(c.fss, 4), fss8_media: roundTo(c.fss8, 4),
        sonnolenza_ess_gt10: c.ess > ESS_CUT ? 1 : 0, fatica_fss_ge4: c.fss >= FSS_CUT - 1e-9 ? 1 : 0, quadrante: c.q.label,
      });
      return { name: 'ESS_x_FSS', rows };
    },
  });
})();
