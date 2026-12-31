// מבנה המערכת: המתפרה של פאדי
// שלושה חלקים נפרדים: ספקים (קניות בד), תופרים ועובדים (תפירה ושעות), לקוחות (מכירות).
// שדה עם calc: true לא מופיע בטופס. הוא מחושב לבד בפונקציה compute של הטבלה.

(function () {
  const num = v => (v === '' || v == null || isNaN(+v)) ? 0 : +v;
  const find = (rows, table, id) => (rows[table] || []).find(r => r.id === id) || {};
  const payStatus = [
    { v: 'לא שולם', color: 'red' },
    { v: 'שולם חלקית', color: 'yellow' },
    { v: 'שולם', color: 'green', done: true }
  ];
  const paidField = { id: 'paid', label: 'שולם עד עכשיו (בתשלום חלקי)', type: 'money' };
  const fixStage = { id: 'stage', label: 'מצב התיקון', type: 'status', options: [
    { v: 'פתוח', color: 'red' },
    { v: 'בתיקון', color: 'yellow' },
    { v: 'תוקן', color: 'green', done: true }
  ] };

  window.BLUEPRINT = {
    id: 'mitpara-fadi',
    name: 'המתפרה של פאדי',
    purpose: 'רושמים קניות בד מספקים, עבודות של תופרים, שעות של עובדים ומכירות ללקוחות, ויודעים תמיד מי חייב למי.',
    owner: 'פאדי',
    style: 'bold-dark',
    styleOptions: ['bold-dark', 'clean-pro', 'soft-air'],
    brand: { accent: '#F9B914', logo: '' },
    styleAccents: { 'clean-pro': '#141B4D', 'soft-air': '#141B4D' },

    roles: [
      { id: 'owner', label: 'פאדי (בעל המתפרה)', can: 'רואה ועורך הכל, כולל סכומים ותשלומים' }
    ],

    // התפריט למטה: שלושת החלקים של המתפרה. כל חלק הוא מסך עם הרשימות והחשבון שלו (custom.js)
    nav: [
      { view: 'clients', label: 'לקוחות', icon: 'users', tables: ['customers', 'sales'] },
      { view: 'staff', label: 'עובדים', icon: 'wrench', tables: ['tailors', 'workers', 'sewing', 'hours'] },
      { view: 'vendors', label: 'ספקים', icon: 'box', tables: ['suppliers', 'purchases'] },
      { view: 'fixes', label: 'תיקונים', icon: 'alert', tables: ['clientFixes', 'staffFixes'] }
    ],

    tables: [
      // ---------- חלק 3: לקוחות ----------
      {
        id: 'sales', label: 'מכירות', item: 'מכירה', gender: 'f', icon: 'star',
        title: 'customer', subtitle: 'desc', status: 'stage', status2: 'status', date: 'date', money: 'total',
        board: true,                     // לוח עמודות לפי שלב העבודה
        fields: [
          { id: 'customer', label: 'לקוח', type: 'relation', table: 'customers', required: true },
          { id: 'stage', label: 'שלב בעבודה', type: 'status', options: [
            { v: 'נכנס לעבודה', color: 'blue' },
            { v: 'בעבודה', color: 'yellow' },
            { v: 'מוכן', color: 'green', done: true }
          ] },
          { id: 'desc', label: 'מה נמכר', type: 'text' },
          { id: 'date', label: 'תאריך', type: 'date', required: true },
          { id: 'meters', label: 'כמה מטר', type: 'number', required: true },
          { id: 'fabricPrice', label: 'מחיר בד למטר', type: 'money' },
          { id: 'sewPrice', label: 'מחיר תפירה למטר', type: 'money' },
          { id: 'lining', label: 'עם ביטנה', type: 'checkbox' },
          { id: 'liningPrice', label: 'מחיר ביטנה למטר', type: 'money' },
          { id: 'total', label: 'סה״כ ללקוח', type: 'money', calc: true },
          { id: 'status', label: 'תשלום', type: 'status', options: payStatus },
          paidField,
          { id: 'notes', label: 'הערות', type: 'longtext' }
        ],
        // מחירי תפירה וביטנה שלא מולאו נלקחים מכרטיס הלקוח
        compute(r, rows) {
          const c = find(rows, 'customers', r.customer);
          const out = {};
          if (r.sewPrice === '' || r.sewPrice == null) out.sewPrice = c.sewPrice ?? '';
          if (r.lining && (r.liningPrice === '' || r.liningPrice == null)) out.liningPrice = c.liningPrice ?? '';
          const sew = num(out.sewPrice ?? r.sewPrice), lin = r.lining ? num(out.liningPrice ?? r.liningPrice) : 0;
          out.total = Math.round(num(r.meters) * (num(r.fabricPrice) + sew + lin));
          return out;
        }
      },
      // ---------- תיקונים: טעויות של הלקוח ----------
      {
        id: 'clientFixes', label: 'טעויות לקוח', item: 'טעות של לקוח', gender: 'f', icon: 'alert',
        title: 'customer', subtitle: 'desc', status: 'stage', status2: 'status', date: 'date', money: 'total',
        fields: [
          { id: 'customer', label: 'לקוח', type: 'relation', table: 'customers', required: true },
          { id: 'desc', label: 'מה קרה (למשל: נתן מידה לא נכונה)', type: 'text', required: true },
          { id: 'date', label: 'תאריך', type: 'date', required: true },
          fixStage,
          { id: 'meters', label: 'כמה מטר צריך לתקן', type: 'number' },
          { id: 'total', label: 'כמה לחייב את הלקוח על התיקון', type: 'money' },
          { id: 'status', label: 'תשלום', type: 'status', options: payStatus },
          paidField,
          { id: 'notes', label: 'הערות', type: 'longtext' }
        ]
      },
      // ---------- תיקונים: טעויות של העובדים ----------
      {
        id: 'staffFixes', label: 'טעויות עובדים', item: 'טעות של עובד', gender: 'f', icon: 'alert',
        title: 'who', subtitle: 'desc', status: 'stage', date: 'date', money: 'cost',
        fields: [
          { id: 'tailor', label: 'תופר (אם הטעות של תופר)', type: 'relation', table: 'tailors' },
          { id: 'worker', label: 'עובד (אם הטעות של עובד)', type: 'relation', table: 'workers' },
          { id: 'who', label: 'מי טעה', type: 'text', calc: true },
          { id: 'desc', label: 'מה קרה (למשל: חתך קצר מדי)', type: 'text', required: true },
          { id: 'customer', label: 'אצל איזה לקוח', type: 'relation', table: 'customers' },
          { id: 'date', label: 'תאריך', type: 'date', required: true },
          fixStage,
          { id: 'meters', label: 'כמה מטר בד הלך לפח', type: 'number' },
          { id: 'cost', label: 'כמה עלתה הטעות (בד ועבודה)', type: 'money' },
          { id: 'notes', label: 'הערות', type: 'longtext' }
        ],
        compute(r, rows) {
          const names = [find(rows, 'tailors', r.tailor).name, find(rows, 'workers', r.worker).name].filter(Boolean);
          return { who: names.join(' + ') || 'לא צוין' };
        }
      },
      // ---------- חלק 2: תופרים ----------
      {
        id: 'sewing', label: 'עבודות תפירה', item: 'עבודה', gender: 'f', icon: 'wrench',
        title: 'tailor', subtitle: 'desc', status: 'status', date: 'date', money: 'total',
        fields: [
          { id: 'tailor', label: 'תופר', type: 'relation', table: 'tailors', required: true },
          { id: 'desc', label: 'מה נתפר', type: 'text' },
          { id: 'date', label: 'תאריך', type: 'date', required: true },
          { id: 'meters', label: 'כמה מטר', type: 'number', required: true },
          { id: 'rate', label: 'תשלום למטר (ריק = התעריף של התופר)', type: 'money' },
          { id: 'total', label: 'סה״כ לתופר', type: 'money', calc: true },
          { id: 'status', label: 'תשלום', type: 'status', options: payStatus },
          paidField,
          { id: 'notes', label: 'הערות', type: 'longtext' }
        ],
        compute(r, rows) {
          const rate = (r.rate === '' || r.rate == null) ? (find(rows, 'tailors', r.tailor).rate ?? '') : r.rate;
          return { rate, total: Math.round(num(r.meters) * num(rate)) };
        }
      },
      // ---------- חלק 1: ספקים ----------
      {
        id: 'purchases', label: 'קניות בד', item: 'קנייה', gender: 'f', icon: 'box',
        title: 'supplier', subtitle: 'fabric', status: 'status', date: 'date', money: 'total',
        fields: [
          { id: 'supplier', label: 'ספק', type: 'relation', table: 'suppliers', required: true },
          { id: 'fabric', label: 'שם הבד או הקוד', type: 'text' },
          { id: 'date', label: 'תאריך', type: 'date', required: true },
          { id: 'unit', label: 'קונים לפי', type: 'select', options: ['מטר', 'גליל'], required: true },
          { id: 'qty', label: 'כמות (מטרים או גלילים)', type: 'number', required: true },
          { id: 'price', label: 'מחיר ליחידה', type: 'money', required: true },
          { id: 'total', label: 'סה״כ לספק', type: 'money', calc: true },
          { id: 'status', label: 'תשלום', type: 'status', options: payStatus },
          paidField,
          { id: 'notes', label: 'הערות', type: 'longtext' }
        ],
        compute(r) { return { total: Math.round(num(r.qty) * num(r.price)) }; }
      },
      {
        id: 'hours', label: 'שעות עבודה', item: 'דיווח שעות', gender: 'm', icon: 'clock',
        title: 'worker', subtitle: 'hrs', status: 'status', date: 'date', money: 'total',
        fields: [
          { id: 'worker', label: 'עובד', type: 'relation', table: 'workers', required: true },
          { id: 'date', label: 'תאריך', type: 'date', required: true },
          { id: 'hrs', label: 'כמה שעות', type: 'number', required: true },
          { id: 'rate', label: 'תשלום לשעה (ריק = התעריף של העובד)', type: 'money' },
          { id: 'total', label: 'סה״כ לעובד', type: 'money', calc: true },
          { id: 'status', label: 'תשלום', type: 'status', options: payStatus },
          paidField,
          { id: 'notes', label: 'הערות', type: 'longtext' }
        ],
        compute(r, rows) {
          const rate = (r.rate === '' || r.rate == null) ? (find(rows, 'workers', r.worker).rate ?? '') : r.rate;
          return { rate, total: Math.round(num(r.hrs) * num(rate)) };
        }
      },
      {
        contact: true,
        id: 'customers', label: 'לקוחות', item: 'לקוח', gender: 'm', icon: 'users',
        title: 'name', subtitle: 'phone',
        fields: [
          { id: 'name', label: 'שם', type: 'text', required: true },
          { id: 'phone', label: 'טלפון', type: 'phone' },
          { id: 'sewPrice', label: 'מחיר תפירה קבוע למטר', type: 'money' },
          { id: 'liningPrice', label: 'מחיר ביטנה קבוע למטר', type: 'money' },
          { id: 'notes', label: 'הערות', type: 'longtext' }
        ]
      },
      {
        contact: true,
        id: 'tailors', label: 'תופרים', item: 'תופר', gender: 'm', icon: 'users',
        title: 'name', subtitle: 'phone',
        fields: [
          { id: 'name', label: 'שם', type: 'text', required: true },
          { id: 'phone', label: 'טלפון', type: 'phone' },
          { id: 'rate', label: 'תעריף למטר', type: 'money' },
          { id: 'notes', label: 'הערות', type: 'longtext' }
        ]
      },
      {
        contact: true,
        id: 'workers', label: 'עובדים', item: 'עובד', gender: 'm', icon: 'users',
        title: 'name', subtitle: 'phone',
        fields: [
          { id: 'name', label: 'שם', type: 'text', required: true },
          { id: 'phone', label: 'טלפון', type: 'phone' },
          { id: 'rate', label: 'תעריף לשעה', type: 'money' },
          { id: 'notes', label: 'הערות', type: 'longtext' }
        ]
      },
      {
        contact: true,
        id: 'suppliers', label: 'ספקים', item: 'ספק', gender: 'm', icon: 'box',
        title: 'name', subtitle: 'phone',
        fields: [
          { id: 'name', label: 'שם', type: 'text', required: true },
          { id: 'phone', label: 'טלפון', type: 'phone' },
          { id: 'notes', label: 'הערות (סוגי בדים, תנאי תשלום)', type: 'longtext' }
        ]
      }
    ],

    dashboard: {
      kpis: [
        { label: 'מכירות החודש', table: 'sales', sum: 'total', period: 'month' },
        { label: 'קניות בד החודש', table: 'purchases', sum: 'total', period: 'month' },
        { label: 'לתופרים החודש', table: 'sewing', sum: 'total', period: 'month' },
        { label: 'לעובדים החודש', table: 'hours', sum: 'total', period: 'month' }
      ],
      focus: { table: 'sales', where: { status: ['לא שולם', 'שולם חלקית'] }, label: 'לקוחות שעוד לא שילמו' }
    },

    automations: [
      { label: 'סכום כל שורה מחושב לבד: מטרים כפול מחיר, פלוס תפירה וביטנה', status: 'פעיל' },
      { label: 'תעריף התופר, העובד והלקוח נכנס לבד כשלא כותבים מחיר', status: 'פעיל' },
      { label: 'לוח עבודה למכירות: נכנס לעבודה, בעבודה, מוכן', status: 'פעיל' },
      { label: 'מסך חשבונות: כמה חייבים לכל ספק, תופר ועובד, וכמה כל לקוח חייב', status: 'פעיל' },
      { label: 'רווח החודש: מכירות פחות בד, תפירה ושעות', status: 'פעיל' },
      { label: 'תיקונים: טעויות של לקוח (נכנסות לחוב של הלקוח) וטעויות של עובדים (כמה עלו)', status: 'פעיל' }
    ],

    publicForms: [],

    // בכניסה הראשונה לענן נכנסים רק השמות מהטבלאות האלה
    liveSeed: ['suppliers', 'tailors', 'workers', 'customers'],

    // נתוני דוגמה: השמות אמיתיים, הסכומים לדוגמה בלבד. נמחקים בלחיצה בהגדרות.
    samples: {
      suppliers: [
        { id: 's1', name: 'אריסטוקרט' },
        { id: 's2', name: 'בונטקס' },
        { id: 's3', name: 'דקוריט' },
        { id: 's4', name: 'דני דקוליין' }
      ],
      tailors: [
        { id: 't1', name: 'אבו גיאד', rate: 12 },
        { id: 't2', name: 'אבו לאבד', rate: 12 },
        { id: 't3', name: 'אבו סעיד', rate: 11 },
        { id: 't4', name: 'אבו אחמד', rate: 13 }
      ],
      workers: [
        { id: 'w1', name: 'סעיד', rate: 45 },
        { id: 'w2', name: 'מגדי', rate: 42 },
        { id: 'w3', name: 'עלי', rate: 40 }
      ],
      customers: [
        { id: 'c1', name: 'בני', sewPrice: 25, liningPrice: 15 },
        { id: 'c2', name: 'אפריים', sewPrice: 25, liningPrice: 15 },
        { id: 'c3', name: 'וילטופ', sewPrice: 22, liningPrice: 14 },
        { id: 'c4', name: 'ניסים', sewPrice: 24, liningPrice: 15 },
        { id: 'c7', name: 'בורדה', sewPrice: 24, liningPrice: 15 },
        { id: 'c5', name: 'מריניס', sewPrice: 22, liningPrice: 14 },
        { id: 'c6', name: 'יקיר', sewPrice: 25, liningPrice: 15 },
        { id: 'c8', name: 'משי', sewPrice: 25, liningPrice: 15 }
      ],
      purchases: [
        { id: 'p1', supplier: 's1', fabric: 'קטיפה אפורה', date: '-1d', unit: 'מטר', qty: 60, price: 48, status: 'לא שולם' },
        { id: 'p2', supplier: 's2', fabric: 'פשתן לבן', date: '-3d', unit: 'גליל', qty: 1, price: 1400, status: 'שולם חלקית', paid: 700 },
        { id: 'p3', supplier: 's3', fabric: 'בלאקאאוט שמנת', date: '-6d', unit: 'מטר', qty: 40, price: 35, status: 'שולם' },
        { id: 'p4', supplier: 's4', fabric: 'וואל לבן', date: '-9d', unit: 'גליל', qty: 1, price: 950, status: 'לא שולם' },
        { id: 'p5', supplier: 's1', fabric: 'קטיפה כחולה', date: '-12d', unit: 'מטר', qty: 40, price: 52, status: 'שולם' },
        { id: 'p6', supplier: 's2', fabric: 'ביטנה לבנה', date: '-15d', unit: 'גליל', qty: 1, price: 700, status: 'שולם' }
      ],
      sewing: [
        { id: 'j1', tailor: 't1', desc: 'וילונות לסלון – בני', date: '-1d', meters: 24, status: 'לא שולם' },
        { id: 'j2', tailor: 't2', desc: 'וילונות לחדרי שינה – וילטופ', date: '-2d', meters: 36, status: 'לא שולם' },
        { id: 'j3', tailor: 't3', desc: 'בלאקאאוט – מריניס', date: '-4d', meters: 30, status: 'שולם חלקית', paid: 150 },
        { id: 'j4', tailor: 't4', desc: 'וואל – יקיר', date: '-5d', meters: 18, status: 'שולם' },
        { id: 'j5', tailor: 't1', desc: 'קטיפה – ניסים', date: '-8d', meters: 20, status: 'שולם' },
        { id: 'j6', tailor: 't2', desc: 'פשתן – אפריים', date: '-10d', meters: 28, status: 'שולם' }
      ],
      hours: [
        { id: 'h1', worker: 'w1', date: '-1d', hrs: 8, status: 'לא שולם' },
        { id: 'h2', worker: 'w2', date: '-1d', hrs: 7, status: 'לא שולם' },
        { id: 'h3', worker: 'w3', date: '-1d', hrs: 6, status: 'לא שולם' },
        { id: 'h4', worker: 'w1', date: '-2d', hrs: 9, status: 'לא שולם' },
        { id: 'h5', worker: 'w2', date: '-2d', hrs: 8, status: 'שולם' },
        { id: 'h6', worker: 'w3', date: '-3d', hrs: 8, status: 'שולם' }
      ],
      clientFixes: [
        { id: 'f1', customer: 'c3', desc: 'נתן רוחב חלון לא נכון', date: '-2d', stage: 'בתיקון', meters: 4, total: 200, status: 'לא שולם' },
        { id: 'f2', customer: 'c6', desc: 'ביקש לקצר אחרי ההתקנה', date: '-6d', stage: 'תוקן', meters: 3, total: 120, status: 'שולם' }
      ],
      staffFixes: [
        { id: 'e1', tailor: 't2', customer: 'c1', desc: 'תפר עקום בשוליים', date: '-1d', stage: 'פתוח', meters: 0, cost: 60 },
        { id: 'e2', worker: 'w3', customer: 'c5', desc: 'חתך קצר מדי', date: '-4d', stage: 'תוקן', meters: 3, cost: 150 }
      ],
      sales: [
        { id: 'x1', stage: 'בעבודה', customer: 'c1', desc: 'וילונות קטיפה לסלון', date: '-1d', meters: 24, fabricPrice: 70, lining: true, status: 'לא שולם' },
        { id: 'x2', stage: 'נכנס לעבודה', customer: 'c3', desc: 'וילונות לחדרי שינה', date: '-2d', meters: 36, fabricPrice: 55, lining: false, status: 'שולם חלקית', paid: 2000 },
        { id: 'x3', stage: 'בעבודה', customer: 'c5', desc: 'בלאקאאוט למשרד', date: '-4d', meters: 30, fabricPrice: 50, lining: false, status: 'לא שולם' },
        { id: 'x4', stage: 'מוכן', customer: 'c6', desc: 'וואל לבן', date: '-5d', meters: 18, fabricPrice: 40, lining: false, status: 'שולם' },
        { id: 'x5', stage: 'מוכן', customer: 'c4', desc: 'קטיפה כחולה עם ביטנה', date: '-8d', meters: 20, fabricPrice: 75, lining: true, status: 'שולם' },
        { id: 'x6', stage: 'מוכן', customer: 'c2', desc: 'פשתן לבן', date: '-10d', meters: 28, fabricPrice: 60, lining: true, status: 'שולם חלקית', paid: 1500 }
      ]
    }
  };
})();
