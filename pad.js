// פנקס הזמנות לכל לקוח: כל לקוח מקבל פנקס משלו, עם דפים ממוספרים.
// ממלאים במסך פשוט (קפל, שטייף, מידות, פי/סיכה/מכפלת, בד), והדף יוצא כ-PDF שנראה כמו דף בפנקס.
// מהדף אפשר לפתוח מכירה, לשמור, להוריד PDF או לשלוח בוואטסאפ.
(function () {
  'use strict';
  const h = window.LazyApp && LazyApp.helpers;
  if (!h) return;
  const TABLE = 'pads';
  const MAX_ROWS = 7;
  const PLEATS = [{ v: 'אמריקאי', label: 'אמריקאי' }, { v: 'בננה', label: 'בננה' }, { v: 'שטוח', label: 'שטוח' }, { v: 'כיווץ', label: 'כיווץ' }, { v: 'פרוס', label: 'פרוס' }];
  const STEIFS = ['20', '15', '12', '10'];
  const BLUE = '#1E40AF';
  const esc = h.esc;

  const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => { const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); }));
  const pages = cid => (h.rows[TABLE] || []).filter(p => !cid || p.customerId === cid).slice().sort((a, b) => (+b.num || 0) - (+a.num || 0));
  const nextNum = cid => Math.max(0, ...pages(cid).map(p => +p.num || 0)) + 1;
  const cust = id => (h.rows.customers || []).find(x => x.id === id);
  const custName = id => (cust(id) || {}).name || '';
  const biz = () => h.settings.name || window.BLUEPRINT.name;
  const today = () => new Date().toLocaleDateString('sv-SE');
  const fmtDate = v => { const d = new Date(v); return v && !isNaN(d) ? d.toLocaleDateString('he-IL') : ''; };
  const fabrics = () => [...new Set((h.rows.purchases || []).map(p => (p.fabric || '').trim()).filter(Boolean))];
  const waNum = p => { let n = String(p || '').replace(/\D/g, ''); if (!n) return ''; if (n.startsWith('972')) return n; if (n.startsWith('0')) n = n.slice(1); return '972' + n; };
  // מצב העבודה של כל דף
  const STAGES = [{ v: 'נכנס לעבודה', c: 'var(--c-blue)' }, { v: 'בעבודה', c: 'var(--c-yellow)' }, { v: 'מוכן', c: 'var(--c-green)' }];
  const tailorName = id => ((h.rows.tailors || []).find(x => x.id === id) || {}).name || '';
  const stageOf = d => STAGES.find(x => x.v === d.stage) || STAGES[0];
  // כמות הבד: סך הרוחב של כל החלונות × הפי, במטרים (מעוגל למעלה לעשירית)
  const calcQty = d => { const p = parseFloat(d.p); const w = (d.rows || []).reduce((t, r) => t + (parseFloat(r.w) || 0), 0); return p > 0 && w > 0 ? String(Math.ceil(w * p / 10) / 10) : ''; };
  const qtyHint = d => { const q = calcQty(d); return q ? `חישוב: סך הרוחב ${(d.rows || []).reduce((t, r) => t + (parseFloat(r.w) || 0), 0)} ס״מ × פי ${esc(d.p)} = ${q} מטר` : 'ממלאים רוחב ופי, והכמות מחושבת לבד'; };
  const qtyTxt = q => /^[\d.]+$/.test(String(q || '').trim()) ? `${String(q).trim()} מטר` : (q || '');
  const metersOf = q => { const m = String(q || '').match(/[\d.]+/); return m ? m[0] : ''; };

  // ---------- אייקונים של סוגי הקפל, כמו בפנקס ----------
  const pleatSvg = v => v === 'אמריקאי'
    ? '<svg viewBox="0 0 60 30" width="54" height="27" fill="none" stroke="currentColor" stroke-width="3"><path d="M4 6v20h24V6M32 6v20h24V6M18 6v14M46 6v14"/></svg>'
    : v === 'כיווץ'
      ? '<svg viewBox="0 0 60 30" width="54" height="27" fill="none" stroke="currentColor" stroke-width="3"><path d="M2 8h56M6 8c2 8-2 12 0 18M16 8c2 8-2 12 0 18M26 8c2 8-2 12 0 18M36 8c2 8-2 12 0 18M46 8c2 8-2 12 0 18M56 8c-2 8 2 12 0 18"/></svg>'
    : v === 'פרוס'
      ? '<svg viewBox="0 0 60 30" width="54" height="27" fill="none" stroke="currentColor" stroke-width="3"><path d="M2 6h56M4 6v20h52V6"/></svg>'
    : v === 'בננה'
      ? '<svg viewBox="0 0 60 40" width="44" height="30" fill="none" stroke="currentColor" stroke-width="3"><path d="M40 2c8 14 0 32-24 36 14-8 20-22 16-34"/></svg>'
      : '<svg viewBox="0 0 60 30" width="54" height="27" fill="none" stroke="currentColor" stroke-width="3"><path d="M2 26h14V4h28v22h14"/></svg>';
  // ---------- המצב של הדף שבעריכה ----------
  let draft = null, draftKey = '';
  const blank = cid => ({ id: uuid(), customerId: cid, num: String(nextNum(cid)), date: today(), extra: '', pleat: '', steif: '', rows: [{ room: '', half: '', h: '', w: '' }], p: '', s: '', m: '', qty: '', qtyAuto: true, fabricType: '', stage: 'נכנס לעבודה', sentAt: '' });

  // ---------- המסכים ----------
  const padView = params => {
    const cid = params.get('c'), id = params.get('id'), isNew = params.has('new');
    if (!cid || !cust(cid)) return `${h.top('פנקס הזמנות', '', '#/t/customers')}<div class="empty"><b>הלקוח לא נמצא</b>חוזרים לרשימת הלקוחות ובוחרים לקוח.</div>`;
    if (!id && !isNew) { draft = null; return listView(cid); }
    const key = cid + ':' + (id || 'new');
    if (!draft || draftKey !== key) {
      const saved = id && pages(cid).find(p => p.id === id);
      draft = saved ? JSON.parse(JSON.stringify(saved)) : blank(cid);
      draftKey = key;
      if (!draft.rows || !draft.rows.length) draft.rows = [{ room: '', half: '', h: '', w: '' }];
    }
    return formView();
  };

  function listView(cid) {
    const list = pages(cid);
    return `${h.top(`פנקס הזמנות · ${custName(cid)}`, `${list.length} דפים`, `#/t/customers/${esc(cid)}`)}
      <div style="padding:16px 16px 0"><a class="btn btn--primary" style="width:100%" href="#/x/pad?c=${esc(cid)}&new=1">${h.icon('plus')}דף חדש · מס׳ ${nextNum(cid)}</a></div>
      <section class="section"><div class="section__head"><h2>הדפים בפנקס</h2></div>
        <div class="list">${list.length ? list.map(p => `<div class="item-row"><a class="item" href="#/x/pad?c=${esc(cid)}&id=${esc(p.id)}">
          <span class="item__av" style="font-size:14px;font-weight:800">${esc(p.num)}</span>
          <span class="item__main"><b>דף מס׳ ${esc(p.num)}</b><small>${esc(fmtDate(p.date))}${p.fabricType ? ' · ' + esc(p.fabricType) : ''}${p.rows ? ' · ' + p.rows.filter(r => r.h || r.w).length + ' חלונות' : ''}${tailorName(p.tailorId) ? ' · ' + esc(tailorName(p.tailorId)) : ''}</small></span>
          <span class="item__end"><small style="color:${stageOf(p).c};font-weight:800">${stageOf(p).v}</small>${p.sentAt ? '<small style="color:var(--muted)">נשלח</small>' : ''}</span></a>
          <div class="item-row__btns"><button type="button" class="icon-btn contact-btn" data-pad-rm="${esc(p.id)}" aria-label="מחיקת דף ${esc(p.num)}" style="color:var(--muted)">${h.icon('trash')}</button></div></div>`).join('')
          : `<div class="empty"><b>הפנקס ריק</b>לוחצים על "דף חדש" כדי למלא את הדף הראשון של ${esc(custName(cid))}.</div>`}</div></section>
      <div style="height:120px"></div>`;
  }

  const chip = (group, v, label, on, cls) => `<button type="button" class="chip-btn ${cls || ''} ${on ? 'on' : ''}" data-pad-pick="${group}" data-v="${esc(v)}">${label}</button>`;
  const numIn = (key, val, ph, idx) => `<input inputmode="decimal" class="fp-in" data-pad="${key}"${idx != null ? ` data-i="${idx}"` : ''} value="${esc(val || '')}" placeholder="${ph || ''}" aria-label="${ph || key}">`;

  function formView() {
    const d = draft, cid = d.customerId;
    return `${h.top(`${custName(cid)} · דף מס׳ ${d.num || nextNum(cid)}`, 'פנקס הזמנות', `#/x/pad?c=${esc(cid)}`)}
      <style>
        .fp{padding:0 16px 140px}
        .fp .card{margin:14px 0 0}
        .fp h3{margin:0 0 12px;font-size:18px}
        .fp .two{display:grid;grid-template-columns:1fr 1fr;gap:10px}
        .fp-in{width:100%;min-width:0;min-height:52px;padding:10px 4px;border:1.5px solid var(--line);border-radius:12px;background:var(--surface);font:inherit;font-size:18px;text-align:center;direction:ltr}
        .fp-in:focus{border-color:var(--accent);outline:none}
        .fp .opts{display:flex;gap:8px;flex-wrap:wrap}
        .fp .pleat{flex:1;flex-direction:column;height:auto;padding:10px 6px;gap:4px;border-radius:14px;flex:1 1 calc(33% - 8px);min-width:0}
        .fp .steif{flex:1 1 0;min-width:0;justify-content:center;height:48px;font-size:18px}
        .fp .stage{flex:1 1 0;min-width:0;justify-content:center;height:48px;font-size:15px;padding:0 6px;white-space:nowrap}
        .fp .stage.on{background:var(--sc);border-color:var(--sc);color:#fff}
        .fp .tailor{flex:1 1 calc(50% - 8px);min-width:0;justify-content:center;height:48px;font-size:16px}
        .fp .qhint{display:block;margin-top:6px;font-size:14px;color:var(--muted)}
        .fp .win{display:grid;grid-template-columns:minmax(0,2fr) minmax(0,1fr) minmax(0,1fr) 72px;gap:6px;align-items:center}
        .fp .winbox{padding:6px 0}
                                .fp .room{width:100%;min-width:0;min-height:52px;padding:6px 8px;border:1.5px solid var(--line);border-radius:12px;background:var(--surface);font:inherit;font-size:15px}
        .fp .room:focus{border-color:var(--accent);outline:none}
        .fp .win.head{padding:0 0 4px;font-size:14px;color:var(--muted);font-weight:700;text-align:center}
        .fp .win b{text-align:center;color:var(--muted)}
        .fp .half{display:flex;min-width:0;border:1.5px solid var(--line);border-radius:12px;overflow:hidden;height:52px}
        .fp .half button{flex:1;border:0;background:var(--surface);font:inherit;font-size:15px;font-weight:700;color:var(--muted);cursor:pointer}
        .fp .half button.on{background:var(--accent);color:var(--on-accent)}
        .fp .three{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}
        .fp label.l{display:block;font-size:14px;font-weight:700;color:var(--muted);margin:0 0 6px;text-align:center}
        .fp .f{margin:0 0 12px}
        .fp .actions{display:flex;flex-direction:column;gap:10px;margin-top:18px}
      </style>
      <div class="fp">
        <section class="card set">
          <div class="two">
            <div class="f" style="margin:0"><label for="pad-n">מספר הדף</label><input id="pad-n" inputmode="numeric" dir="ltr" data-pad="num" value="${esc(d.num)}"></div>
            <div class="f" style="margin:0"><label for="pad-d">תאריך</label><input id="pad-d" type="date" data-pad="date" value="${esc(d.date)}"></div>
          </div>
          <div class="f" style="margin:12px 0 0"><label for="pad-x">הערה (לא חובה)</label><input id="pad-x" data-pad="extra" value="${esc(d.extra)}" placeholder="למשל: דחוף, להתקנה ביום ה׳"></div>
        </section>

        <section class="card set"><h3>מצב העבודה</h3>
          <div class="opts">${STAGES.map(x => chip('stage', x.v, x.v, stageOf(d).v === x.v, 'stage').replace('<button ', `<button style="--sc:${x.c}" `)).join('')}</div>
          <h3 style="margin-top:18px">מי תופר</h3>
          <div class="opts">${(h.rows.tailors || []).map(t => chip('tailorId', t.id, esc(t.name || ''), d.tailorId === t.id, 'tailor')).join('') || '<p class="muted" style="margin:0">עוד אין תופרים ברשימה.</p>'}</div>
        </section>

        <section class="card set"><h3>סוג הקפל</h3>
          <div class="opts">${PLEATS.map(p => chip('pleat', p.v, pleatSvg(p.v) + `<span>${p.label}</span>`, d.pleat === p.v, 'pleat')).join('')}</div>
          <h3 style="margin-top:18px">שטייף</h3>
          <div class="opts">${STEIFS.map(s => chip('steif', s, s, d.steif === s, 'steif')).join('')}</div>
        </section>

        <section class="card set"><h3>מידות (בס״מ)</h3>
          <div class="win head"><span>חדר</span><span>רוחב</span><span>גובה</span><span>חצי</span></div>
          ${d.rows.map((r, i) => `<div class="winbox"><div class="win"><input class="room" data-pad="room" data-i="${i}" value="${esc(r.room || '')}" placeholder="סלון" aria-label="חדר ${i + 1}">${numIn('w', r.w, 'רוחב', i)}${numIn('h', r.h, 'גובה', i)}
            <div class="half"><button type="button" class="${r.half === 'כן' ? 'on' : ''}" data-pad-half="${i}" data-v="כן">כן</button><button type="button" class="${r.half === 'לא' ? 'on' : ''}" data-pad-half="${i}" data-v="לא">לא</button></div></div></div>`).join('')}
          ${d.rows.length < MAX_ROWS ? `<button type="button" class="btn btn--ghost btn--sm" style="margin-top:8px" data-pad-addrow>${h.icon('plus')}עוד חלון</button>` : ''}
        </section>

        <section class="card set">
          <div class="three">
            <div><label class="l">פי</label>${numIn('p', d.p)}</div>
            <div><label class="l">סיכה</label>${numIn('s', d.s)}</div>
            <div><label class="l">מכפלת</label>${numIn('m', d.m)}</div>
          </div>
          <div class="two" style="margin-top:14px">
            <div class="f"><label for="pad-q">כמות הבד (מטר)</label><input id="pad-q" data-pad="qty" inputmode="decimal" value="${esc(d.qty)}" placeholder="מטר"></div>
            <div class="f"><label for="pad-t">סוג הבד</label><input id="pad-t" data-pad="fabricType" list="pad-fabs" value="${esc(d.fabricType)}" placeholder="למשל: פשתן" autocomplete="off"><datalist id="pad-fabs">${fabrics().map(x => `<option value="${esc(x)}">`).join('')}</datalist></div>
          </div>
          <small class="qhint" data-pad-qhint>${qtyHint(d)}</small>
        </section>

        <div class="actions">
          <button type="button" class="btn btn--primary" data-pad-send>${h.icon('chat')}${d.sentAt ? 'שליחה שוב בוואטסאפ' : 'שליחה בוואטסאפ'}</button>
          <div class="two">
            <button type="button" class="btn btn--ghost" data-pad-save>${h.icon('check')}שמירה</button>
            <button type="button" class="btn btn--ghost" data-pad-pdf>${h.icon('download')}קובץ PDF</button>
          </div>
          <button type="button" class="btn btn--ghost" data-pad-sale>${h.icon('star')}פתיחת מכירה מהדף הזה</button>
          ${d.sentAt ? `<p class="muted" style="text-align:center;margin:0">נשלח ב-${esc(fmtDate(d.sentAt))}</p>` : ''}
        </div>
      </div>`;
  }

  // ---------- עדכון הטיוטה מהמסך ----------
  const app = document.getElementById('app');
  const onPad = () => location.hash.startsWith('#/x/pad?') && draft;
  app.addEventListener('input', e => {
    if (!onPad()) return;
    const el = e.target.closest('[data-pad]');
    if (!el) return;
    if (el.dataset.i != null) draft.rows[+el.dataset.i][el.dataset.pad] = el.value;
    else draft[el.dataset.pad] = el.value;
    if (el.dataset.pad === 'qty') draft.qtyAuto = !el.value.trim();
    if (['w', 'p'].includes(el.dataset.pad)) {
      const q = calcQty(draft);
      if (draft.qtyAuto !== false || !String(draft.qty || '').trim()) { draft.qty = q; draft.qtyAuto = true; const qi = app.querySelector('#pad-q'); if (qi) qi.value = q; }
      const hint = app.querySelector('[data-pad-qhint]'); if (hint) hint.textContent = qtyHint(draft);
    }
  });
  app.addEventListener('click', async e => {
    const rm = e.target.closest('[data-pad-rm]');
    if (rm) {
      const p = (h.rows[TABLE] || []).find(x => x.id === rm.dataset.padRm);
      if (!p) return;
      try {
        await h.remove(TABLE, p.id); h.render();
        h.toast(`דף מס׳ ${p.num} נמחק. אפשר להחזיר גם מסל המחזור`, async () => { await h.save(TABLE, p); const tr = (h.rows._trash || []).find(e => e.row && e.row.id === p.id); if (tr) await h.remove('_trash', tr.id); h.render(); });
      } catch (err) { h.toast('המחיקה נכשלה'); }
      return;
    }
    if (!onPad()) return;
    const pick = e.target.closest('[data-pad-pick]');
    if (pick) {
      const g = pick.dataset.padPick;
      draft[g] = draft[g] === pick.dataset.v ? '' : pick.dataset.v;
      pick.parentElement.querySelectorAll('[data-pad-pick]').forEach(b => b.classList.toggle('on', b.dataset.v === draft[g]));
      return;
    }
    const half = e.target.closest('[data-pad-half]');
    if (half) {
      const r = draft.rows[+half.dataset.padHalf];
      r.half = r.half === half.dataset.v ? '' : half.dataset.v;
      half.parentElement.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === r.half));
      return;
    }
    if (e.target.closest('[data-pad-addrow]')) { draft.rows.push({ room: '', half: '', h: '', w: '' }); h.render(); setTimeout(() => { const ins = app.querySelectorAll('[data-pad="room"]'); ins[ins.length - 1]?.focus(); }, 0); return; }
    const btn = e.target.closest('[data-pad-save],[data-pad-send],[data-pad-pdf],[data-pad-sale]');
    if (!btn) return;
    btn.disabled = true;
    try {
      await save();
      if (btn.matches('[data-pad-save]')) { h.toast('הדף נשמר'); location.hash = `#/x/pad?c=${draft.customerId}`; return; }
      if (btn.matches('[data-pad-pdf]')) { await download(); return; }
      if (btn.matches('[data-pad-sale]')) {
        const q = new URLSearchParams({ customer: draft.customerId, desc: `דף ${draft.num}${draft.fabricType ? ' · ' + draft.fabricType : ''}`, meters: metersOf(draft.qty) });
        location.hash = `#/t/sales/new?${q}`;
        return;
      }
      await send();
    } catch (err) { h.toast(err.message || 'משהו לא הצליח'); }
    finally { btn.disabled = false; }
  });

  async function save(extra) {
    if (!String(draft.num || '').trim()) draft.num = String(nextNum(draft.customerId));
    draft.rows = draft.rows.filter((r, i) => i === 0 || r.h || r.w || r.half || r.room);
    Object.assign(draft, extra || {});
    await h.save(TABLE, JSON.parse(JSON.stringify(draft)));
    const q = `#/x/pad?c=${draft.customerId}&id=${draft.id}`;
    draftKey = draft.customerId + ':' + draft.id;
    if (location.hash !== q) history.replaceState(null, '', q);
  }

  // ---------- הודעת הטקסט ----------
  function message(d) {
    const L = [`*הזמנת עבודה מס׳ ${d.num}* · ${biz()}`];
    L.push(`לקוח: ${custName(d.customerId)}`);
    if (tailorName(d.tailorId)) L.push(`תופר: ${tailorName(d.tailorId)}`);
    if (d.date) L.push(`תאריך: ${fmtDate(d.date)}`);
    if (d.extra) L.push(d.extra);
    if (d.pleat) L.push(`קפל: ${d.pleat}`);
    if (d.steif) L.push(`שטייף: ${d.steif}`);
    const rows = d.rows.filter(r => r.h || r.w || r.room);
    if (rows.length) { L.push(''); rows.forEach((r, i) => L.push(`${i + 1}. ${r.room ? r.room + ': ' : ''}רוחב ${r.w || '-'} · גובה ${r.h || '-'}${r.half ? ` · חצי: ${r.half}` : ''}`)); }
    const pm = [d.p && `פי ${d.p}`, d.s && `סיכה ${d.s}`, d.m && `מכפלת ${d.m}`].filter(Boolean).join(' · ');
    if (pm) { L.push(''); L.push(pm); }
    if (d.qty) L.push(`כמות הבד: ${qtyTxt(d.qty)}`);
    L.push(`מצב: ${stageOf(d).v}`);
    if (d.fabricType) L.push(`סוג הבד: ${d.fabricType}`);
    return L.join('\n');
  }

  // ---------- ה-PDF: דף הפנקס, עם מה שמילאת בכחול ----------
  async function renderPage(d) {
    if (document.fonts && document.fonts.ready) await document.fonts.ready;
    const font = getComputedStyle(document.body).fontFamily || 'sans-serif';
    const S = 1240 / 630; // הדף בנוי במידות 630 על 892, ומוגדל לאיכות הדפסה
    const cv = document.createElement('canvas'); cv.width = 1240; cv.height = Math.round(892 * S);
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.scale(S, S);
    ctx.direction = 'rtl';
    const F = (size, weight) => { ctx.font = `${weight || 400} ${size}px ${font}`; };
    const T = (s, x, y, align, color) => { ctx.fillStyle = color || '#111'; ctx.textAlign = align || 'right'; ctx.fillText(String(s), x, y); };
    const line = (x1, x2, y, wdt) => { ctx.strokeStyle = '#111'; ctx.lineWidth = wdt || 1; ctx.beginPath(); ctx.moveTo(x1, y); ctx.lineTo(x2, y); ctx.stroke(); };
    const fill = (s, x1, x2, y, size) => { if (!s) return; const keep = ctx.font; F(size || 18, 600); T(s, (x1 + x2) / 2, y - 5, 'center', BLUE); ctx.font = keep; };
    const ring = (cx, cy, rx, ry) => { ctx.strokeStyle = BLUE; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); ctx.stroke(); };

    // כותרת
    F(25, 800); const t1 = 'הזמנת עבודה מלקוח '; T(t1, 592, 70);
    const w1 = ctx.measureText(t1).width; F(17); const t2 = 'מס׳ '; T(t2, 592 - w1, 70);
    const w2 = ctx.measureText(t2).width; F(25, 800); T(d.num, 592 - w1 - w2, 70, 'right', '#111');
    F(12); T(biz(), 48, 58, 'left', '#555');
    F(17); T('אבקש להזמין את הפריטים הבאים:', 592, 98);

    // לקוח ותאריך
    F(17); T('שם הלקוח', 592, 158); line(300, 508, 160); fill(custName(d.customerId), 300, 508, 160);
    T('תאריך', 282, 158); line(48, 226, 160); fill(fmtDate(d.date), 48, 226, 160);
    line(48, 592, 192); fill(d.extra || (['כיווץ', 'פרוס'].includes(d.pleat) ? `סוג הקפל: ${d.pleat}` : ''), 48, 592, 192);

    // סוגי הקפל
    ctx.strokeStyle = '#111'; ctx.lineWidth = 2.5;
    F(11); T('אמריקאי', 533, 232, 'center');
    ctx.beginPath(); ctx.moveTo(505, 241); ctx.lineTo(505, 258); ctx.lineTo(560, 258); ctx.lineTo(560, 241); ctx.moveTo(532, 241); ctx.lineTo(532, 252); ctx.moveTo(518, 241); ctx.lineTo(518, 252); ctx.moveTo(546, 241); ctx.lineTo(546, 252); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(342, 220); ctx.bezierCurveTo(352, 238, 342, 254, 312, 260); ctx.bezierCurveTo(332, 250, 340, 236, 336, 222); ctx.closePath(); ctx.fillStyle = '#111'; ctx.fill();
    F(11); T('שטוח', 120, 228, 'center');
    ctx.beginPath(); ctx.moveTo(80, 258); ctx.lineTo(108, 258); ctx.lineTo(108, 236); ctx.lineTo(133, 236); ctx.lineTo(133, 258); ctx.lineTo(160, 258); ctx.stroke();
    if (d.pleat === 'אמריקאי') ring(533, 244, 44, 26);
    if (d.pleat === 'בננה' || d.pleat === 'גלי') ring(330, 240, 34, 28);
    if (d.pleat === 'שטוח') ring(120, 244, 52, 26);
    line(48, 592, 268);

    // שטייף
    F(15, 800); ctx.direction = 'ltr'; ctx.textAlign = 'left';
    let x = 48; const parts = [];
    STEIFS.forEach((s, i) => { ctx.fillStyle = '#111'; ctx.fillText(s, x, 293); const w = ctx.measureText(s).width; parts.push({ s, x, w }); x += w; if (i < STEIFS.length - 1) { ctx.fillText('/', x, 293); x += ctx.measureText('/').width; } });
    ctx.direction = 'rtl'; T('שטייף', x + 6 + ctx.measureText('שטייף').width, 293);
    const sp = parts.find(p => p.s === d.steif); if (sp) ring(sp.x + sp.w / 2, 288, sp.w / 2 + 6, 12);

    // טבלת המידות
    F(17); T('חצי', 567, 330); T('רוחב', 340, 330, 'center'); T('גובה', 135, 330, 'center'); line(80, 567, 342, 1.5);
    for (let i = 0; i < MAX_ROWS; i++) {
      const y = 392 + i * 44, r = d.rows[i] || {};
      // כמו בפנקס: "כן" מימין, "לא" משמאל
      F(17);
      const wKen = ctx.measureText('כן').width, wSl = ctx.measureText('/').width, wLo = ctx.measureText('לא').width;
      T('כן', 557, y); T('/', 557 - wKen, y); T('לא', 557 - wKen - wSl, y);
      if (r.half === 'כן') ring(557 - wKen / 2, y - 6, wKen / 2 + 6, 12);
      if (r.half === 'לא') ring(557 - wKen - wSl - wLo / 2, y - 6, wLo / 2 + 6, 12);
      if (r.room) { const keep = ctx.font; F(16, 600); ctx.fillStyle = BLUE; ctx.textAlign = 'right'; ctx.fillText(r.room, 500, y, 112); ctx.font = keep; }
      F(15); T('w', 265, y, 'right'); line(278, 376, y + 3); fill(r.w, 278, 376, y + 3);
      T('h', 72, y, 'right'); line(85, 183, y + 3); fill(r.h, 85, 183, y + 3);
    }

    // פי, סיכה, מכפלת
    F(17, 800); T('פי', 555, 722); T('סיכה', 322, 722, 'center'); T('מכפלת', 125, 722, 'center');
    F(15); T('p', 458, 760, 'right'); line(468, 558, 762); fill(d.p, 468, 558, 762);
    T('s', 272, 760, 'right'); line(282, 372, 762); fill(d.s, 282, 372, 762);
    T('m', 78, 760, 'right'); line(88, 178, 762); fill(d.m, 88, 178, 762);

    // הבד
    F(17); T('כמות הבד', 592, 800); line(48, 502, 804); fill(qtyTxt(d.qty), 48, 502, 804);
    T('סוג הבד', 592, 836); line(48, 515, 840); fill(d.fabricType, 48, 515, 840);
    return cv;
  }
  async function canvasToPdf(canvas) {
    const jpg = new Uint8Array(await (await new Promise(r => canvas.toBlob(r, 'image/jpeg', 0.9))).arrayBuffer());
    const pw = 595.28, ph = +(pw * canvas.height / canvas.width).toFixed(2);
    const enc = new TextEncoder(), parts = [], offs = [];
    let pos = 0;
    const add = x => { const b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); pos += b.length; };
    add('%PDF-1.4\n'); add(new Uint8Array([0x25, 0xE2, 0xE3, 0xCF, 0xD3, 0x0A]));
    const obj = (n, body) => { offs[n] = pos; add(`${n} 0 obj\n${body}\nendobj\n`); };
    obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
    obj(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
    obj(3, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pw} ${ph}] /Resources << /XObject << /Im0 5 0 R >> >> /Contents 4 0 R >>`);
    const content = `q ${pw} 0 0 ${ph} 0 0 cm /Im0 Do Q`;
    obj(4, `<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
    offs[5] = pos;
    add(`5 0 obj\n<< /Type /XObject /Subtype /Image /Width ${canvas.width} /Height ${canvas.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length} >>\nstream\n`);
    add(jpg); add('\nendstream\nendobj\n');
    const xref = pos;
    add('xref\n0 6\n0000000000 65535 f \n' + [1, 2, 3, 4, 5].map(n => String(offs[n]).padStart(10, '0') + ' 00000 n \n').join(''));
    add(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);
    return new Blob(parts, { type: 'application/pdf' });
  }
  async function makeFile(d) {
    const blob = await canvasToPdf(await renderPage(d));
    const name = `הזמנת עבודה ${d.num} - ${custName(d.customerId)}.pdf`.replace(/[\\/:*?"<>|]/g, '');
    return { blob, file: new File([blob], name, { type: 'application/pdf' }), name };
  }
  async function download() {
    const { blob, name } = await makeFile(draft);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = name; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    h.toast('הקובץ ירד');
  }
  async function send() {
    const d = draft;
    const { file } = await makeFile(d);
    const text = message(d);
    if (matchMedia('(pointer: coarse)').matches && navigator.canShare && navigator.canShare({ files: [file] })) {
      // בטלפון: נפתח חלון השיתוף עם הדף. בוחרים וואטסאפ ולמי לשלוח (הלקוח או התופר)
      try { await navigator.share({ files: [file], text }); }
      catch (err) { if (err && err.name === 'AbortError') return; throw err; }
    } else {
      // במחשב: הקובץ יורד, והוואטסאפ נפתח עם ההודעה מוכנה. גוררים את הקובץ לשיחה
      await download();
      window.open(`https://wa.me/${waNum((cust(d.customerId) || {}).phone)}?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
      h.toast('הקובץ ירד. בוואטסאפ שנפתח, גרור אותו לשיחה.');
    }
    await save({ sentAt: new Date().toISOString() });
    h.render();
  }

  // ---------- כניסות לפנקס: ליד כל לקוח ברשימה, ובכרטיס הלקוח ----------
  function decorate() {
    const root = app.querySelector('.app');
    if (!root) return;
    root.querySelectorAll('.item-row').forEach(row => {
      const a = row.querySelector('a.item[href^="#/t/customers/"]');
      const btns = row.querySelector('.item-row__btns');
      if (!a || !btns || btns.querySelector('[data-pad-open]')) return;
      const cid = a.getAttribute('href').split('/')[3];
      btns.insertAdjacentHTML('afterbegin', `<a class="chip-btn contact-add" data-pad-open href="#/x/pad?c=${esc(cid)}" aria-label="פנקס הזמנות">${h.icon('file')}פנקס</a>`);
    });
    homeWork(root);
    const m = (location.hash || '').match(/^#\/t\/customers\/([^/?]+)$/);
    if (m && cust(m[1]) && !root.querySelector('.pad-card')) {
      const anchor = root.querySelector('.actions');
      if (anchor) {
        const list = pages(m[1]);
        const sec = document.createElement('section'); sec.className = 'card set pad-card';
        sec.innerHTML = `<h3>פנקס הזמנות</h3><p class="muted" style="margin:0 0 10px">${list.length ? `${list.length} דפים · האחרון: מס׳ ${esc(list[0].num)}, ${esc(fmtDate(list[0].date))}` : 'עוד אין דפים בפנקס'}</p>
          <div class="btn-row" style="margin:0;flex-wrap:wrap"><a class="btn btn--primary btn--sm" href="#/x/pad?c=${esc(m[1])}&new=1">${h.icon('plus')}דף חדש</a>${list.length ? `<a class="btn btn--ghost btn--sm" href="#/x/pad?c=${esc(m[1])}">כל הדפים</a>` : ''}</div>`;
        anchor.after(sec);
      }
    }
  }
  // דף הבית: כל הדפים שעוד לא מוכנים, מכל הלקוחות
  function homeWork(root) {
    const hs = location.hash;
    if ((hs && hs !== '#/' && hs !== '#') || root.querySelector('[data-pad-home]')) return;
    const open = pages().filter(p => stageOf(p).v !== 'מוכן' && cust(p.customerId))
      .sort((a, b) => STAGES.indexOf(stageOf(b)) - STAGES.indexOf(stageOf(a)) || String(a.date).localeCompare(String(b.date)));
    const sec = document.createElement('section');
    sec.className = 'section'; sec.setAttribute('data-pad-home', '');
    sec.innerHTML = `<div class="section__head"><h2>בעבודה עכשיו (${open.length})</h2></div>
      <div class="list">${open.length ? open.map(p => `<a class="item" href="#/x/pad?c=${esc(p.customerId)}&id=${esc(p.id)}">
        <span class="item__av" style="font-size:14px;font-weight:800">${esc(p.num)}</span>
        <span class="item__main"><b>${esc(custName(p.customerId))} · דף ${esc(p.num)}</b><small>${tailorName(p.tailorId) ? esc(tailorName(p.tailorId)) : 'עוד לא שויך לתופר'}${p.qty ? ' · ' + esc(qtyTxt(p.qty)) : ''}</small></span>
        <span class="item__end"><small style="color:${stageOf(p).c};font-weight:800">${stageOf(p).v}</small></span></a>`).join('')
        : '<div class="empty"><b>אין דפים פתוחים</b>כל הדפים בפנקסים מוכנים.</div>'}</div>`;
    const anchor = root.querySelector('[data-bal-link]') || root.querySelector('.kpis');
    anchor ? anchor.after(sec) : root.append(sec);
  }
  new MutationObserver(decorate).observe(app, { childList: true });
  window.addEventListener('hashchange', () => setTimeout(decorate, 0));
  LazyApp.view('pad', padView);
  setTimeout(decorate, 0);
})();
