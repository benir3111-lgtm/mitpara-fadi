// תוספות למתפרה של פאדי:
// 1. מסך "חשבונות": רווח החודש, וכמה פתוח מול כל לקוח, ספק, תופר ועובד.
// 2. בטופס: הסה״כ מחושב ומוצג תוך כדי הקלדה.
(function () {
  const BP = window.BLUEPRINT;
  const T = id => BP.tables.find(t => t.id === id);
  const num = v => (v === '' || v == null || isNaN(+v)) ? 0 : +v;
  // כמה עוד פתוח בשורה אחת
  const open = r => r.status === 'שולם' ? 0 : Math.max(0, num(r.total) - (r.status === 'שולם חלקית' ? num(r.paid) : 0));
  const thisMonth = r => { const d = new Date(r.date || r.created_at); const n = new Date(); return d.getMonth() === n.getMonth() && d.getFullYear() === n.getFullYear(); };

  const GROUPS = [
    { title: 'לקוחות חייבים לך', table: ['sales', 'clientFixes'], by: 'customer', people: 'customers', sign: 'in' },
    { title: 'אתה חייב לספקים', table: 'purchases', by: 'supplier', people: 'suppliers', sign: 'out' },
    { title: 'אתה חייב לתופרים', table: 'sewing', by: 'tailor', people: 'tailors', sign: 'out' },
    { title: 'אתה חייב לעובדים', table: 'hours', by: 'worker', people: 'workers', sign: 'out' }
  ];

  // כמה פתוח מול כל אחד בקבוצה (לקוחות, ספקים, תופרים, עובדים)
  function groupBlock(gr, h) {
    const rows = id => h.rows[id] || [];
    const per = {};
    [].concat(gr.table).flatMap(rows).forEach(r => { const o = open(r); if (o > 0) per[r[gr.by]] = (per[r[gr.by]] || 0) + o; });
    const people = rows(gr.people).map(p => ({ p, sum: per[p.id] || 0 })).sort((a, b) => b.sum - a.sum);
    const total = people.reduce((a, x) => a + x.sum, 0);
    const list = people.map(({ p, sum }) => h.contactRow(T(gr.people), p, `<a class="item" href="#/t/${gr.people}/${h.esc(p.id)}">
        <span class="item__main"><b>${h.esc(p.name)}</b><small>${sum ? 'פתוח' : 'הכל סגור'}</small></span>
        <b class="ltr" style="font-size:18px;${sum ? '' : 'opacity:.45'}">${h.money(sum) || '₪0'}</b></a>`)).join('');
    return { total, html: `<section class="section"><div class="section__head"><h2>${h.esc(gr.title)}</h2><b class="ltr">${h.money(total) || '₪0'}</b></div>
      <div class="list">${list || `<div class="empty">עוד אין ${h.esc(T(gr.people).label)}</div>`}</div></section>` };
  }
  const monthName = () => new Date().toLocaleDateString('he-IL', { month: 'long' });

  LazyApp.view('balances', (params, h) => {
    const rows = id => h.rows[id] || [];
    const sumMonth = id => rows(id).filter(thisMonth).reduce((a, r) => a + num(r.total), 0);
    const sales = sumMonth('sales') + sumMonth('clientFixes'), costs = sumMonth('purchases') + sumMonth('sewing') + sumMonth('hours');
    const profit = sales - costs;
    const blocks = GROUPS.map(gr => groupBlock(gr, h).html).join('');
    return `${h.top('חשבונות', 'מי חייב למי, ומה נשאר בכיס', '#/')}
      <div class="kpis">
        <div class="kpi"><b class="ltr">${h.money(profit) || '₪0'}</b><span>רווח ב${h.esc(monthName())}</span></div>
        <div class="kpi"><b class="ltr">${h.money(sales) || '₪0'}</b><span>מכירות ב${h.esc(monthName())}</span></div>
        <div class="kpi"><b class="ltr">${h.money(costs) || '₪0'}</b><span>הוצאות ב${h.esc(monthName())}</span></div>
      </div>
      <p class="muted" style="margin:6px 4px 0">רווח = מכירות ותיקונים שחויבו, פחות קניות בד, תפירה ושעות עבודה של החודש.</p>
      ${blocks}`;
  });

  // ---------- שלושת החלקים: לקוחות, עובדים, ספקים ----------
  // כל חלק: מספרים של החודש, כפתורים להוספה מהירה, הרשימות, ומי חייב למי
  function hub(h, o) {
    const rows = id => h.rows[id] || [];
    const sumMonth = id => rows(id).filter(thisMonth).reduce((a, r) => a + num(r.total), 0);
    const tile = id => { const t = T(id); const n = rows(id).length; return `<a class="item" href="#/t/${id}">
        <span class="item__av">${h.icon(t.icon || 'list')}</span>
        <span class="item__main"><b>${h.esc(t.label)}</b><small>${n} ${h.esc(n === 1 ? t.item : t.label)}</small></span></a>`; };
    const groups = o.groups.map(gr => groupBlock(gr, h));
    const openTotal = groups.reduce((a, g) => a + g.total, 0);
    return `${h.top(o.title, o.sub)}
      <div class="kpis">
        <div class="kpi"><b class="ltr">${h.money(o.month.reduce((a, id) => a + sumMonth(id), 0)) || '₪0'}</b><span>${h.esc(o.monthLabel)} ב${h.esc(monthName())}</span></div>
        <div class="kpi"><b class="ltr">${h.money(openTotal) || '₪0'}</b><span>${h.esc(o.openLabel)}</span></div>
      </div>
      <div class="quick">${o.add.map(id => `<a class="chip-btn" href="#/t/${id}/new">${h.icon('plus')}${h.esc(T(id).item)}</a>`).join('')}</div>
      <section class="section"><div class="section__head"><h2>הרשימות</h2></div><div class="list">${o.lists.map(tile).join('')}</div></section>
      ${groups.map(g => g.html).join('')}
      <a class="fab" href="#/t/${o.add[0]}/new">${h.icon('plus')}${h.esc(T(o.add[0]).item)} ${(T(o.add[0]).gender === 'f' || /ה$/.test(T(o.add[0]).item)) ? 'חדשה' : 'חדש'}</a>`;
  }
  LazyApp.view('clients', (p, h) => hub(h, {
    title: 'לקוחות', sub: 'מכירות ומי חייב לך',
    month: ['sales', 'clientFixes'], monthLabel: 'מכירות ותיקונים', openLabel: 'לקוחות חייבים לך',
    add: ['sales', 'customers'], lists: ['sales', 'clientFixes', 'customers'], groups: [GROUPS[0]]
  }));
  LazyApp.view('staff', (p, h) => hub(h, {
    title: 'עובדים', sub: 'תופרים לפי מטר, עובדים לפי שעה',
    month: ['sewing', 'hours'], monthLabel: 'תפירה ושעות', openLabel: 'אתה חייב להם',
    add: ['sewing', 'hours', 'tailors', 'workers'], lists: ['sewing', 'hours', 'tailors', 'workers'], groups: [GROUPS[2], GROUPS[3]]
  }));
  // ---------- בועת תיקונים: טעויות לקוח וטעויות עובדים במקום אחד ----------
  LazyApp.view('fixes', (p, h) => {
    const rows = id => h.rows[id] || [];
    const sumMonth = id => rows(id).filter(thisMonth).reduce((a, r) => a + num(id === 'staffFixes' ? r.cost : r.total), 0);
    const openCount = rows('clientFixes').concat(rows('staffFixes')).filter(r => r.stage !== 'תוקן').length;
    const line = (id, r) => h.itemHtml(T(id), r);
    const block = (id, title) => {
      const list = rows(id).slice().sort((a, b) => new Date(b.date || b.created_at) - new Date(a.date || a.created_at));
      return `<section class="section"><div class="section__head"><h2>${h.esc(title)}</h2><a class="muted" href="#/t/${id}">הכל (${list.length})</a></div>
        <div class="list">${list.slice(0, 8).map(r => line(id, r)).join('') || `<div class="empty">עוד אין ${h.esc(T(id).label)}</div>`}</div></section>`;
    };
    return `${h.top('תיקונים', 'טעויות של לקוחות ושל העובדים')}
      <div class="kpis">
        <div class="kpi"><b class="ltr">${openCount}</b><span>תיקונים פתוחים</span></div>
        <div class="kpi"><b class="ltr">${h.money(sumMonth('clientFixes')) || '₪0'}</b><span>חויבו לקוחות ב${h.esc(monthName())}</span></div>
        <div class="kpi"><b class="ltr">${h.money(sumMonth('staffFixes')) || '₪0'}</b><span>עלו טעויות עובדים ב${h.esc(monthName())}</span></div>
      </div>
      <div class="quick">${['clientFixes', 'staffFixes'].map(id => `<a class="chip-btn" href="#/t/${id}/new">${h.icon('plus')}${h.esc(T(id).item)}</a>`).join('')}</div>
      ${block('clientFixes', 'טעויות לקוח')}
      ${block('staffFixes', 'טעויות עובדים')}
      <a class="fab" href="#/t/clientFixes/new">${h.icon('plus')}תיקון חדש</a>`;
  });
  LazyApp.view('vendors', (p, h) => hub(h, {
    title: 'ספקים', sub: 'קניות בד ומה נשאר לשלם',
    month: ['purchases'], monthLabel: 'קניות בד', openLabel: 'אתה חייב לספקים',
    add: ['purchases', 'suppliers'], lists: ['purchases', 'suppliers'], groups: [GROUPS[1]]
  }));

  // ---------- חשבון ללקוח בוואטסאפ ----------
  const nis = n => '₪' + Math.round(num(n)).toLocaleString('he-IL');
  const dateTxt = d => d ? new Date(d).toLocaleDateString('he-IL', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '';
  const waNum = p => { let d = String(p || '').replace(/\D/g, ''); if (!d) return ''; if (d.startsWith('972')) return d; if (d.startsWith('0')) d = d.slice(1); return '972' + d; };
  const bizName = () => (LazyApp.helpers.settings.name || BP.name);
  // מה עוד פתוח במכירה
  const remain = r => open(r);
  function saleLines(r) {
    const m = num(r.meters), L = [];
    if (num(r.fabricPrice)) L.push(`בד: ${m} מ׳ × ${nis(r.fabricPrice)} = ${nis(m * num(r.fabricPrice))}`);
    if (num(r.sewPrice)) L.push(`תפירה: ${m} מ׳ × ${nis(r.sewPrice)} = ${nis(m * num(r.sewPrice))}`);
    if (r.lining && num(r.liningPrice)) L.push(`ביטנה: ${m} מ׳ × ${nis(r.liningPrice)} = ${nis(m * num(r.liningPrice))}`);
    return L;
  }
  function saleText(r, cust) {
    const paid = r.status === 'שולם' ? num(r.total) : r.status === 'שולם חלקית' ? num(r.paid) : 0;
    return [
      `*${bizName()} – חשבון*`,
      `לקוח: ${cust.name || ''}`,
      `תאריך: ${dateTxt(r.date)}`,
      r.desc ? `עבודה: ${r.desc}` : '',
      '',
      ...saleLines(r),
      '',
      `*סה״כ: ${nis(r.total)}*`,
      paid ? `שולם: ${nis(paid)}` : '',
      `*נשאר לתשלום: ${nis(remain(r))}*`,
      '',
      'תודה!'
    ].filter((x, i, a) => x !== '' || (a[i - 1] !== '' && i > 0)).join('\n');
  }
  function customerText(c, sales) {
    const openSales = sales.filter(r => remain(r) > 0).sort((a, b) => new Date(a.date) - new Date(b.date));
    const total = openSales.reduce((a, r) => a + remain(r), 0);
    return [
      `*${bizName()} – חשבון מסכם*`,
      `לקוח: ${c.name || ''}`,
      `נכון ל-${dateTxt(new Date())}`,
      '',
      ...openSales.map(r => `• ${dateTxt(r.date)}${r.desc ? ' – ' + r.desc : ''}: ${num(r.meters) ? num(r.meters) + ' מ׳, ' : ''}${nis(r.total)}${r.status === 'שולם חלקית' ? ` (נשאר ${nis(remain(r))})` : ''}`),
      '',
      `*סה״כ לתשלום: ${nis(total)}*`,
      '',
      'תודה!'
    ].join('\n');
  }
  function waButton(label, phone, text, sub) {
    const a = document.createElement('a');
    a.className = 'action action--wa';
    a.target = '_blank';
    a.rel = 'noopener';
    a.href = `https://wa.me/${waNum(phone)}?text=${encodeURIComponent(text)}`;
    a.innerHTML = `${LazyApp.helpers.icon('chat')}${LazyApp.helpers.esc(label)}`;
    if (sub) a.title = sub;
    return a;
  }
  function billButtons() {
    const h = LazyApp.helpers;
    const m = location.hash.match(/^#\/t\/(sales|customers)\/([^/?]+)$/);
    if (!m) return;
    const app = document.querySelector('#app .app');
    const actions = app && app.querySelector('.actions');
    if (!actions || actions.querySelector('[data-bill]')) return;
    const custs = h.rows.customers || [];
    let btn;
    if (m[1] === 'sales') {
      const r = (h.rows.sales || []).find(x => x.id === m[2]);
      if (!r) return;
      const c = custs.find(x => x.id === r.customer) || {};
      btn = waButton('חשבון בוואטסאפ', c.phone, saleText(r, c));
    } else {
      const c = custs.find(x => x.id === m[2]);
      if (!c) return;
      const fixes = (h.rows.clientFixes || []).filter(x => x.customer === c.id).map(x => ({ ...x, desc: 'תיקון: ' + (x.desc || '') }));
      const sales = (h.rows.sales || []).filter(x => x.customer === c.id).concat(fixes);
      if (!sales.some(r => remain(r) > 0)) return;
      btn = waButton('חשבון מסכם', c.phone, customerText(c, sales));
    }
    btn.setAttribute('data-bill', '');
    actions.prepend(btn);
  }

  // בדף הבית: כניסה למסך החשבונות (רווח החודש ומי חייב למי)
  function homeBalancesLink() {
    if (location.hash && location.hash !== '#/' && location.hash !== '#') return;
    const app = document.querySelector('#app .app');
    if (!app || app.querySelector('[data-bal-link]')) return;
    const a = document.createElement('a');
    a.href = '#/x/balances';
    a.className = 'card set';
    a.setAttribute('data-bal-link', '');
    a.style.cssText = 'display:flex;align-items:center;gap:12px;text-decoration:none;color:inherit';
    a.innerHTML = `${LazyApp.helpers.icon('wallet')}<span style="flex:1"><b style="font-size:18px">חשבונות ורווח החודש</b><br><small class="muted">מי חייב לך, למי אתה חייב, ומה נשאר בכיס</small></span>`;
    const k = app.querySelector('.kpis');
    k ? k.after(a) : app.append(a);
  }

  // ---------- סה״כ חי בטופס ----------
  function formRow(form) {
    const t = T(form.dataset.form);
    const row = {};
    t.fields.forEach(f => {
      if (f.calc) return;
      const el = form.querySelector(`[name="${f.id}"]`);
      if (!el) return;
      if (f.type === 'checkbox') row[f.id] = el.checked;
      else if (f.type === 'status' || f.type === 'select') row[f.id] = form.querySelector(`[name="${f.id}"]:checked`)?.value || '';
      else { const v = (el.value || '').trim(); row[f.id] = (f.type === 'money' || f.type === 'number') ? (v === '' ? '' : Number(v.replace(/[^\d.-]/g, ''))) : v; }
    });
    return { t, row };
  }
  function refresh() {
    const form = document.querySelector('form[data-form]');
    if (!form) return;
    const t = T(form.dataset.form);
    if (!t || typeof t.compute !== 'function') return;
    const calcF = t.fields.find(f => f.calc);
    let box = form.querySelector('[data-live-total]');
    if (!box) {
      box = document.createElement('section');
      box.className = 'card set';
      box.setAttribute('data-live-total', '');
      box.setAttribute('aria-live', 'polite');
      const anchor = form.querySelector('[data-f="status"]') || form.querySelector('.savebar');
      form.insertBefore(box, anchor);
    }
    // ברשומה חדשה התאריך מתחיל מהיום
    const dateIn = form.querySelector('[name="date"]');
    if (dateIn && !form.dataset.id && !dateIn.value && !dateIn.dataset.touched) { dateIn.value = new Date().toLocaleDateString('sv-SE'); dateIn.dataset.touched = '1'; }
    // מחיר שלא מולא נלקח מהכרטיס: מראים אותו כרמז בתוך השדה
    const rows = LazyApp.helpers.rows;
    const hint = (field, table, by, key) => {
      const el = form.querySelector(`[name="${field}"]`), sel = form.querySelector(`[name="${by}"]`);
      if (!el || !sel) return;
      const p = (rows[table] || []).find(x => x.id === sel.value);
      el.placeholder = p && p[key] !== '' && p[key] != null ? `${p[key]} (מהכרטיס)` : '';
    };
    hint('sewPrice', 'customers', 'customer', 'sewPrice');
    hint('liningPrice', 'customers', 'customer', 'liningPrice');
    hint('rate', 'tailors', 'tailor', 'rate');
    hint('rate', 'workers', 'worker', 'rate');
    const { row } = formRow(form);
    const out = t.compute(row, LazyApp.helpers.rows) || {};
    box.innerHTML = `<h3>${LazyApp.helpers.esc(calcF.label)}</h3><p class="kpi"><b class="ltr">${LazyApp.helpers.money(out.total) || '₪0'}</b></p>`;
    // בכרטיס של מכירה: שדה מחיר הביטנה מוצג רק כשמסמנים ביטנה
    const lin = form.querySelector('[data-f="liningPrice"]');
    const chk = form.querySelector('[name="lining"]');
    if (lin && chk) lin.style.display = chk.checked ? '' : 'none';
  }
  // ---------- צוות (רק בענן): מי עוד נכנס למערכת ----------
  async function teamCard() {
    const h = LazyApp.helpers;
    if (!h.live || h.session?.user?.is_anonymous || !location.hash.startsWith('#/settings')) return;
    const app = document.querySelector('#app .app');
    if (!app || app.querySelector('[data-team]')) return;
    const box = document.createElement('section');
    box.className = 'card set';
    box.setAttribute('data-team', '');
    app.append(box);
    const draw = async () => {
      const { data } = await h.sb.from('members').select('email, role').eq('workspace_id', h.ws.id);
      const me = h.session?.user?.email;
      box.innerHTML = `<h3>צוות</h3><p class="muted">מי שברשימה נכנס עם המייל שלו ורואה את אותם נתונים.</p>
        <div class="list">${(data || []).map(m => `<div class="item"><span class="item__main"><b class="ltr">${h.esc(m.email)}</b><small>${m.role === 'owner' ? 'בעל המערכת' : 'בצוות'}</small></span>${m.role !== 'owner' ? `<button class="chip-btn" data-team-del="${h.esc(m.email)}">הסרה</button>` : ''}</div>`).join('')}</div>
        <form data-team-add style="display:flex;gap:8px;margin-top:12px"><input type="email" required dir="ltr" placeholder="המייל של מי שמצטרף" style="flex:1"><button class="btn btn--primary" type="submit">הוספה</button></form>`;
      box.querySelector('[data-team-add]').addEventListener('submit', async e => {
        e.preventDefault();
        const email = e.target.querySelector('input').value.trim().toLowerCase();
        const { error } = await h.sb.from('members').insert({ workspace_id: h.ws.id, email, role: 'member' });
        h.toast(error ? 'ההוספה נכשלה' : 'נוסף לצוות. שיכנס עם המייל הזה');
        draw();
      });
      box.querySelectorAll('[data-team-del]').forEach(b => b.addEventListener('click', async () => {
        if (b.dataset.teamDel === me) return;
        const { error } = await h.sb.from('members').delete().eq('workspace_id', h.ws.id).eq('email', b.dataset.teamDel);
        h.toast(error ? 'ההסרה נכשלה' : 'הוסר מהצוות');
        draw();
      }));
    };
    draw();
  }

  // ---------- סיסמה: קובעים פעם אחת, ומאז נכנסים בלי קישור במייל ----------
  const PW_FLAG = 'mitpara-fadi:pw-set';
  function passwordCard() {
    const h = LazyApp.helpers;
    if (!h.live || h.session?.user?.is_anonymous || !location.hash.startsWith('#/settings')) return;
    const app = document.querySelector('#app .app');
    if (!app || app.querySelector('[data-pw]')) return;
    const box = document.createElement('section');
    box.className = 'card set';
    box.setAttribute('data-pw', '');
    box.innerHTML = `<h3>סיסמה לכניסה</h3><p class="muted">קובעים סיסמה פעם אחת. מאז נכנסים עם המייל והסיסמה, בכל טלפון ומחשב, בלי לחכות לקישור.</p>
      <form style="display:flex;gap:8px;margin-top:12px"><input type="text" autocomplete="username" value="${h.esc(h.session?.user?.email || '')}" hidden><input type="password" autocomplete="new-password" minlength="6" required dir="ltr" placeholder="לפחות 6 תווים" style="flex:1"><button class="btn btn--primary" type="submit">שמירה</button></form>`;
    box.querySelector('form').addEventListener('submit', async e => {
      e.preventDefault();
      const pw = e.target.querySelector('[type=password]');
      const { error } = await h.sb.auth.updateUser({ password: pw.value });
      if (error) { h.toast(/different|same/i.test(error.message) ? 'זו כבר הסיסמה שלך' : 'השמירה נכשלה. נסה סיסמה אחרת'); return; }
      pw.value = '';
      localStorage.setItem(PW_FLAG, '1');
      document.querySelector('[data-pw-banner]')?.remove();
      h.toast('הסיסמה נשמרה. מעכשיו נכנסים איתה');
    });
    app.prepend(box);
    app.prepend(app.querySelector('.top'));
  }
  // בדף הבית: תזכורת לקבוע סיסמה, עד שקובעים
  function passwordBanner() {
    const h = LazyApp.helpers;
    if (!h.live || h.session?.user?.is_anonymous || localStorage.getItem(PW_FLAG)) return;
    // נכנס עכשיו דרך הקישור במייל: ישר לקביעת סיסמה
    if (sessionStorage.getItem('lazy-app:from-link')) { sessionStorage.removeItem('lazy-app:from-link'); location.hash = '#/settings'; return; }
    if (location.hash && location.hash !== '#/' && location.hash !== '#') return;
    const app = document.querySelector('#app .app');
    if (!app || app.querySelector('[data-pw-banner]')) return;
    const b = document.createElement('a');
    b.href = '#/settings';
    b.className = 'card set';
    b.setAttribute('data-pw-banner', '');
    b.style.cssText = 'display:block;text-decoration:none;color:inherit;border:2px solid var(--accent)';
    b.innerHTML = '<h3>קבע סיסמה, ותפסיק לקבל קישורים למייל</h3><p class="muted">לוקח 10 שניות. לחץ כאן.</p>';
    const greet = app.querySelector('.greet');
    greet ? greet.after(b) : app.prepend(b);
  }

  // ---------- רענון: כשחוזרים למערכת, מושכים את מה שאחרים הוסיפו ----------
  let last = 0;
  async function sync() {
    const h = LazyApp.helpers;
    if (!h.live || document.hidden || document.querySelector('form[data-form]') || Date.now() - last < 15000) return;
    last = Date.now();
    try { const y = window.scrollY; await h.reload(); h.render(); window.scrollTo(0, y); } catch (_) { /* בלי אינטרנט: ממשיכים עם מה שיש */ }
  }
  document.addEventListener('visibilitychange', sync);
  setInterval(sync, 60000);

  document.addEventListener('input', e => { if (e.target.closest('form[data-form]')) refresh(); });
  document.addEventListener('change', e => { if (e.target.closest('form[data-form]')) refresh(); });
  window.addEventListener('hashchange', () => setTimeout(refresh, 0));
  const decorate = () => { const f = document.querySelector('form[data-form]'); if (f && !f.querySelector('[data-live-total]')) refresh(); teamCard(); passwordCard(); passwordBanner(); homeBalancesLink(); billButtons(); };
  setTimeout(decorate, 0);
  window.addEventListener('hashchange', () => setTimeout(decorate, 0));
  new MutationObserver(decorate)
    .observe(document.getElementById('app'), { childList: true });
})();
