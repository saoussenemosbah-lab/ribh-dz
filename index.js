// ===== الأدوات والحسابات =====
const n = v => Number.isFinite(+v) ? +v : 0;
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const today = (back = 0) => { const d = new Date(); if (back) d.setMonth(d.getMonth() - back, 10); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const unitCost = p => n(p.price) + (n(p.qty) > 0 ? (n(p.transport) + n(p.packaging) + n(p.customs) + n(p.other)) / n(p.qty) : 0);
const sold = id => data.sales.filter(s => s.pid === id).reduce((a, s) => a + n(s.qty), 0);
const revenue = s => Math.max(0, n(s.price) * n(s.qty) - n(s.discount));
function totals(sales, expenses) {
  const rev = sales.reduce((a, s) => a + revenue(s), 0), cogs = sales.reduce((a, s) => a + n(s.cost) * n(s.qty), 0);
  const opex = expenses.reduce((a, e) => a + n(e.amount), 0), gross = rev - cogs, net = gross - opex;
  return { rev, cogs, gross, opex, net, margin: rev ? net / rev * 100 : 0, units: sales.reduce((a, s) => a + n(s.qty), 0) };
}
const monthly = (sales, expenses) => [...new Set([...sales, ...expenses].map(x => x.date.slice(0, 7)))].sort()
  .map(m => ({ m, ...totals(sales.filter(s => s.date.startsWith(m)), expenses.filter(e => e.date.startsWith(m))) }));

// ===== البيانات والتخزين =====
const num = v => typeof v === 'number' && Number.isFinite(v) && v >= 0;
const str = v => typeof v === 'string';
const isDate = v => str(v) && /^\d{4}-\d{2}-\d{2}$/.test(v);
const valid = d => !!d && ['products', 'sales', 'expenses'].every(k => Array.isArray(d[k]))
  && d.products.every(p => p && [p.id, p.name, p.cat].every(str) && ['price','qty','transport','packaging','customs','other','sell','discount','tax'].every(k => num(p[k])))
  && d.sales.every(s => s && [s.id, s.pid, s.name].every(str) && isDate(s.date) && ['qty','price','cost','discount','tax'].every(k => num(s[k])))
  && d.expenses.every(e => e && [e.id, e.cat, e.desc].every(str) && isDate(e.date) && num(e.amount));
function demo() {
  const P = (id, name, cat, price, qty, transport, sell) => ({ id, name, cat, price, qty, transport, packaging: 500, customs: 0, other: 0, sell, discount: 0, tax: 0 });
  const products = [P('p1', 'قهوة 250غ', 'مواد غذائية', 280, 100, 1500, 380), P('p2', 'زيت زيتون 1ل', 'مواد غذائية', 850, 40, 2000, 1200), P('p3', 'شاحن هاتف', 'إلكترونيات', 450, 50, 1000, 800)];
  const [a, b, c] = products;
  const S = (i, p, qty, back) => ({ id: 's' + i, pid: p.id, name: p.name, qty, price: p.sell, cost: unitCost(p), discount: 0, tax: 0, date: today(back) });
  return { products, sales: [S(1, a, 30, 2), S(2, b, 12, 1), S(3, c, 18, 1), S(4, a, 25, 0), S(5, c, 9, 0)],
    expenses: [0, 1, 2].map(i => ({ id: 'e' + i, date: today(i), cat: 'rent', desc: 'المحل', amount: 6000 })) };
}
function load(key, fallback, check = () => true) {
  try { const v = JSON.parse(localStorage.getItem(key)); if (v !== null && check(v)) return v; } catch {}
  return fallback;
}
function store(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); }
  catch { toast(L('تعذر الحفظ. صدّر نسخة احتياطية.', 'Enregistrement impossible. Exportez une sauvegarde.'), true); }
}
let data = load('ribhati-data', null, valid) || demo();
let lang = load('ribhati-lang', 'ar'), dark = load('ribhati-dark', false);
let page = 0, editId = '', viewId = '', q = '', cat = '', from = '', to = '';

// ===== واجهة مشتركة =====
const L = (ar, fr) => lang === 'fr' ? fr : ar;
const money = v => `${new Intl.NumberFormat('fr-DZ', { maximumFractionDigits: 2 }).format(v)} ${L('دج', 'DA')}`;
const $ = s => document.querySelector(s);
const tone = v => v < 0 ? 'loss' : 'gain';
const card = (title, body) => `<section class="card"><h2>${title}</h2>${body}</section>`;
const stat = (label, value, t = '') => `<div class="card stat"><span>${label}</span><b class="${t}">${value}</b></div>`;
const table = (head, rows, empty) => rows.length ? `<div class="scroll"><table><thead><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : `<p class="empty">${empty}</p>`;
const btn = (act, id, icon, label) => `<button type="button" data-act="${act}" data-id="${esc(id)}" aria-label="${label}" title="${label}">${icon}</button>`;
const field = (name, label, value = '', type = 'number', extra = '') => `<label>${label}<input name="${name}" type="${type}" value="${esc(value)}" required ${type === 'number' ? 'min="0" step="any"' : ''} ${extra}></label>`;
function toast(text, error) {
  const p = document.createElement('p');
  p.className = 'toast' + (error ? ' error' : ''); p.textContent = text;
  document.body.append(p); setTimeout(() => p.remove(), 3500);
}
const commit = msg => { store('ribhati-data', data); render(); toast(msg); };

// ===== الصفحات =====
function dashboard() {
  const t = totals(data.sales, data.expenses), months = monthly(data.sales, data.expenses).slice(-12);
  const max = Math.max(1, ...months.map(m => Math.abs(m.net))), none = L('لا توجد بيانات بعد', 'Aucune donnée');
  const best = data.products.map(p => [esc(p.name), sold(p.id)]).filter(x => x[1]).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const recent = [...data.sales.map(s => [s.date, s.name, revenue(s)]), ...data.expenses.map(e => [e.date, e.desc, -e.amount])].sort((a, b) => b[0].localeCompare(a[0])).slice(0, 6);
  const part = (label, v, c = '') => `<div class="${c}"><span>${label}</span><b class="${c ? tone(v) : ''}">${money(v)}</b></div>`;
  return `<div class="tape">${part(L('المبيعات', 'Ventes'), t.rev)}<i>−</i>${part(L('تكلفة البضاعة المباعة', 'Coût des ventes'), t.cogs)}<i>−</i>${part(L('المصاريف', 'Dépenses'), t.opex)}<i>=</i>${part(L('صافي الربح', 'Bénéfice net'), t.net, 'result')}</div>
  <div class="grid">${stat(L('إجمالي المشتريات', 'Total des achats'), money(data.products.reduce((a, p) => a + unitCost(p) * p.qty, 0)))}${stat(L('عدد المنتجات', 'Produits'), data.products.length)}${stat(L('الوحدات المباعة', 'Unités vendues'), t.units)}</div>
  ${card(L('صافي الربح الشهري', 'Bénéfice net mensuel'), months.length ? `<div class="chart">${months.map(m => `<div><small>${Math.round(m.net)}</small><span class="${m.net < 0 ? 'neg' : ''}" style="height:${Math.abs(m.net) / max * 120 + 2}px"></span><small>${m.m}</small></div>`).join('')}</div>` : `<p class="empty">${none}</p>`)}
  <div class="two">${card(L('آخر العمليات', 'Transactions récentes'), table([L('التاريخ', 'Date'), L('البيان', 'Libellé'), L('المبلغ', 'Montant')], recent.map(r => [r[0], esc(r[1]), `<b class="${tone(r[2])}">${money(r[2])}</b>`]), none))}
  ${card(L('الأكثر مبيعا', 'Meilleures ventes'), table([L('المنتج', 'Produit'), L('الكمية', 'Quantité')], best, none))}</div>`;
}

const productFields = () => [['name', L('اسم المنتج', 'Nom')], ['cat', L('الفئة', 'Catégorie')], ['price', L('سعر شراء الوحدة', "Prix d'achat unitaire")], ['qty', L('الكمية المشتراة', 'Quantité achetée')], ['transport', L('تكلفة النقل (الإجمالية)', 'Transport (total)')], ['packaging', L('التغليف (الإجمالي)', 'Emballage (total)')], ['customs', L('الجمارك (الإجمالي)', 'Douane (total)')], ['other', L('مصاريف أخرى (الإجمالي)', 'Autres frais (total)')], ['sell', L('سعر البيع', 'Prix de vente')], ['discount', L('التخفيض %', 'Remise %')], ['tax', L('الضريبة %', 'Taxe %')]];

function productRows() {
  const list = data.products.filter(p => p.name.toLowerCase().includes(q.toLowerCase()) && (!cat || p.cat === cat));
  return table([L('المنتج', 'Produit'), L('الفئة', 'Catégorie'), L('تكلفة الوحدة', 'Coût unitaire'), L('سعر البيع', 'Prix de vente'), L('المباع', 'Vendu'), L('المخزون', 'Stock'), ''],
    list.map(p => [esc(p.name), esc(p.cat), money(unitCost(p)), `<span class="${p.sell < unitCost(p) ? 'loss' : ''}">${money(p.sell)}</span>`, sold(p.id), p.qty - sold(p.id),
      `<span class="actions">${btn('view', p.id, '👁', 'view')}${btn('edit', p.id, '✏️', 'edit')}${btn('delProduct', p.id, '🗑', 'delete')}</span>`]),
    L('لا توجد منتجات', 'Aucun produit'));
}
function products() {
  const e = data.products.find(p => p.id === editId), shown = data.products.find(p => p.id === viewId);
  const inputs = productFields().map(([k, l]) => field(k, l, e ? e[k] : ['transport','packaging','customs','other','discount','tax'].includes(k) ? 0 : '', k === 'name' || k === 'cat' ? 'text' : 'number')).join('');
  const form = `<form class="form" id="productForm">${inputs}<div class="actions"><button class="primary">${L('حفظ المنتج', 'Enregistrer')}</button>${e ? `<button type="button" data-act="cancel">${L('إلغاء', 'Annuler')}</button>` : ''}</div></form>`;
  const detail = shown ? card(esc(shown.name), `<dl>${productFields().slice(1).map(([k, l]) => `<div><dt>${l}</dt><dd>${esc(shown[k])}</dd></div>`).join('')}<div><dt>${L('تكلفة الوحدة', 'Coût unitaire')}</dt><dd>${money(unitCost(shown))}</dd></div></dl><button data-act="close">${L('إغلاق', 'Fermer')}</button>`) : '';
  const cats = [...new Set(data.products.map(p => p.cat))];
  return card(e ? L('تعديل المنتج', 'Modifier le produit') : L('إضافة منتج', 'Ajouter un produit'), form) + detail +
    card(L('المنتجات', 'Produits'), `<div class="filters"><input id="search" value="${esc(q)}" placeholder="${L('ابحث عن منتج', 'Rechercher')}"><select id="cat"><option value="">${L('كل الفئات', 'Toutes les catégories')}</option>${cats.map(c => `<option ${c === cat ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></div><div id="rows">${productRows()}</div>`);
}

function saleRows() {
  return table([L('التاريخ', 'Date'), L('المنتج', 'Produit'), L('الكمية', 'Qté'), L('التخفيض', 'Remise'), L('الإيراد', 'Recette'), L('الضريبة', 'Taxe'), ''],
    data.sales.filter(s => (s.name + s.date).toLowerCase().includes(q.toLowerCase())).sort((a, b) => b.date.localeCompare(a.date))
      .map(s => [s.date, esc(s.name), s.qty, money(s.discount), money(revenue(s)), money(revenue(s) * s.tax / 100), btn('delSale', s.id, '🗑', 'delete')]),
    L('لا توجد مبيعات', 'Aucune vente'));
}
function sales() {
  const form = `<form class="form" id="saleForm"><label>${L('المنتج', 'Produit')}<select name="pid" required><option value="">${L('اختر منتجا', 'Choisir un produit')}</option>${data.products.map(p => `<option value="${esc(p.id)}">${esc(p.name)} (${L('المتوفر', 'dispo')}: ${p.qty - sold(p.id)})</option>`).join('')}</select></label>
  ${field('qty', L('الكمية', 'Quantité'), 1, 'number', 'min="1" step="1"')}<label>${L('التخفيض (دج)', 'Remise (DA)')}<input name="discount" type="number" min="0" step="any"></label>${field('date', L('التاريخ', 'Date'), today(), 'date')}
  <div class="actions"><button class="primary">${L('تسجيل البيع', 'Enregistrer la vente')}</button><strong id="total"></strong></div></form>`;
  return card(L('تسجيل بيع', 'Nouvelle vente'), form) + card(L('سجل المبيعات', 'Historique des ventes'), `<div class="filters"><input id="search" value="${esc(q)}" placeholder="${L('ابحث بالمنتج أو التاريخ', 'Produit ou date')}"></div><div id="rows">${saleRows()}</div>`);
}
function quote(f) {
  const p = data.products.find(x => x.id === f.pid.value), qty = n(f.qty.value), gross = p ? p.sell * qty : 0;
  const discount = f.discount.value === '' ? gross * (p ? p.discount : 0) / 100 : n(f.discount.value);
  f.discount.placeholder = discount.toFixed(2);
  $('#total').textContent = `${L('المبلغ للدفع', 'À payer')}: ${money(Math.max(0, gross - discount) * (1 + (p ? p.tax : 0) / 100))}`;
  return { p, qty, gross, discount };
}

const expenseCats = () => ({ transport: L('النقل', 'Transport'), packaging: L('التغليف', 'Emballage'), rent: L('الكراء', 'Loyer'), power: L('الكهرباء', 'Électricité'), salaries: L('الرواتب', 'Salaires'), other: L('أخرى', 'Autres') });
function expenses() {
  const cats = expenseCats();
  const form = `<p class="hint">${L('لا تعد تسجيل تكاليف الشراء المضافة إلى المنتج، حتى لا تحسب مرتين.', "Ne ressaisissez pas les frais d'achat déjà inclus dans un produit.")}</p><form class="form" id="expenseForm">${field('date', L('التاريخ', 'Date'), today(), 'date')}<label>${L('الفئة', 'Catégorie')}<select name="cat">${Object.entries(cats).map(([k, v]) => `<option value="${k}" ${k === 'rent' ? 'selected' : ''}>${v}</option>`).join('')}</select></label>${field('desc', L('الوصف', 'Description'), '', 'text')}${field('amount', L('المبلغ', 'Montant'))}<div class="actions"><button class="primary">${L('تسجيل المصروف', 'Enregistrer')}</button></div></form>`;
  const rows = [...data.expenses].sort((a, b) => b.date.localeCompare(a.date)).map(e => [e.date, esc(cats[e.cat] || e.cat), esc(e.desc), `<b class="loss">${money(e.amount)}</b>`, btn('delExpense', e.id, '🗑', 'delete')]);
  return card(L('إضافة مصروف', 'Ajouter une dépense'), form) + card(L('المصاريف', 'Dépenses'), table([L('التاريخ', 'Date'), L('الفئة', 'Catégorie'), L('الوصف', 'Description'), L('المبلغ', 'Montant'), ''], rows, L('لا توجد مصاريف', 'Aucune dépense')));
}

function reports() {
  const inside = x => (!from || x.date >= from) && (!to || x.date <= to);
  const s = data.sales.filter(inside), e = data.expenses.filter(inside), t = totals(s, e);
  return `<div class="filters noprint"><label>${L('من', 'Du')}<input type="date" id="from" value="${from}"></label><label>${L('إلى', 'Au')}<input type="date" id="to" value="${to}"></label><button class="primary" data-act="print">${L('طباعة', 'Imprimer')}</button></div><p>${L('الفترة', 'Période')}: ${from || '…'} / ${to || '…'}</p>
  <div class="grid">${stat(L('الإيرادات', "Chiffre d'affaires"), money(t.rev))}${stat(L('تكلفة البضاعة المباعة', 'Coût des ventes'), money(t.cogs))}${stat(L('الربح الإجمالي', 'Bénéfice brut'), money(t.gross), tone(t.gross))}${stat(L('المصاريف التشغيلية', 'Charges'), money(t.opex))}${stat(L('صافي الربح', 'Bénéfice net'), money(t.net), tone(t.net))}${stat(L('هامش الربح', 'Marge nette'), t.margin.toFixed(1) + '%', tone(t.margin))}</div>
  ${card(L('الأداء الشهري', 'Performance mensuelle'), table([L('الشهر', 'Mois'), L('الإيرادات', 'CA'), L('الربح الإجمالي', 'Brut'), L('المصاريف', 'Charges'), L('الصافي', 'Net')], monthly(s, e).map(m => [m.m, money(m.rev), money(m.gross), money(m.opex), `<b class="${tone(m.net)}">${money(m.net)}</b>`]), L('لا توجد عمليات', 'Aucune opération')))}`;
}

// ===== العرض والأحداث =====
const pages = [[dashboard, '🏠', 'الرئيسية', 'Tableau de bord'], [products, '📦', 'المنتجات', 'Produits'], [sales, '🛒', 'المبيعات', 'Ventes'], [expenses, '💰', 'المصاريف', 'Dépenses'], [reports, '📄', 'التقارير', 'Rapports']];
function render() {
  const root = document.documentElement;
  root.lang = lang; root.dir = lang === 'fr' ? 'ltr' : 'rtl'; root.dataset.theme = dark ? 'dark' : 'light';
  const [view, , ar, fr] = pages[page];
  $('#app').innerHTML = `<div class="app"><aside><h1>Ribhati DZ</h1><nav>${pages.map(([, icon, a, f], i) => `<button data-act="page" data-id="${i}" class="${i === page ? 'on' : ''}">${icon}<span>${L(a, f)}</span></button>`).join('')}</nav></aside>
  <main><header><h1>${L(ar, fr)}</h1><div class="actions"><button data-act="lang">${L('Français', 'العربية')}</button><button data-act="theme" aria-label="theme">${dark ? '☀️' : '🌙'}</button><button data-act="backup">${L('تصدير', 'Exporter')}</button><label class="btn">${L('استيراد', 'Importer')}<input type="file" id="file" accept=".json" hidden></label><button data-act="demo">${L('بيانات تجريبية', 'Démo')}</button></div></header>${view()}</main></div>`;
  if (page === 2) quote($('#saleForm'));
}
function remove(list, id, question) {
  if (!confirm(question)) return;
  data[list] = data[list].filter(x => x.id !== id);
  commit(L('تم الحذف', 'Supprimé'));
}
const actions = {
  page: id => { page = +id; q = cat = editId = viewId = ''; render(); },
  lang: () => { lang = lang === 'ar' ? 'fr' : 'ar'; store('ribhati-lang', lang); render(); },
  theme: () => { dark = !dark; store('ribhati-dark', dark); render(); },
  backup: () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
    a.download = `ribhati-${today()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  },
  demo: () => { if (confirm(L('استرجاع البيانات التجريبية؟ ستفقد بياناتك الحالية.', 'Restaurer la démo ? Vos données seront perdues.'))) { data = demo(); editId = viewId = ''; commit(L('تم', 'OK')); } },
  view: id => { viewId = id; render(); },
  edit: id => { editId = id; render(); scrollTo(0, 0); },
  cancel: () => { editId = ''; render(); },
  close: () => { viewId = ''; render(); },
  print: () => print(),
  delProduct: id => remove('products', id, L('حذف المنتج؟ يبقى سجل مبيعاته محفوظا.', 'Supprimer le produit ?')),
  delSale: id => remove('sales', id, L('حذف هذا البيع وإرجاع الكمية للمخزون؟', 'Supprimer cette vente ?')),
  delExpense: id => remove('expenses', id, L('حذف المصروف؟', 'Supprimer la dépense ?'))
};
const forms = {
  productForm(v) {
    const p = { ...v, name: v.name.trim(), cat: v.cat.trim(), id: editId || uid() };
    ['price','qty','transport','packaging','customs','other','sell','discount','tax'].forEach(k => p[k] = n(p[k]));
    if (!p.name || !p.cat || !Number.isInteger(p.qty) || p.qty < sold(p.id) || p.discount > 100 || p.tax > 100) return toast(L('تحقق من الحقول: الكمية لا يمكن أن تقل عن المباعة', 'Vérifiez les champs et la quantité'), true);
    data.products = editId ? data.products.map(x => x.id === p.id ? p : x) : [...data.products, p];
    editId = ''; commit(L('تم حفظ المنتج', 'Produit enregistré'));
  },
  saleForm(v, f) {
    const { p, qty, gross, discount } = quote(f);
    if (!p || !Number.isInteger(qty) || qty < 1 || qty > p.qty - sold(p.id) || discount < 0 || discount > gross) return toast(L('بيع غير صالح: تحقق من المخزون والتخفيض', 'Vente invalide : vérifiez le stock et la remise'), true);
    data.sales.push({ id: uid(), pid: p.id, name: p.name, qty, price: p.sell, cost: unitCost(p), discount, tax: p.tax, date: v.date });
    commit(L('تم تسجيل البيع', 'Vente enregistrée'));
  },
  expenseForm(v) {
    if (!(n(v.amount) > 0) || !v.desc.trim()) return toast(L('أدخل وصفا ومبلغا أكبر من صفر', 'Description et montant positif requis'), true);
    data.expenses.push({ ...v, id: uid(), desc: v.desc.trim(), amount: n(v.amount) });
    commit(L('تم تسجيل المصروف', 'Dépense enregistrée'));
  }
};
document.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b) actions[b.dataset.act](b.dataset.id); });
document.addEventListener('submit', e => { e.preventDefault(); forms[e.target.id](Object.fromEntries(new FormData(e.target)), e.target); });
document.addEventListener('input', e => {
  if (e.target.id === 'search') { q = e.target.value; $('#rows').innerHTML = page === 1 ? productRows() : saleRows(); }
  const f = e.target.closest('#saleForm'); if (f) quote(f);
});
document.addEventListener('change', async e => {
  const { id, value } = e.target;
  if (id === 'cat') { cat = value; $('#rows').innerHTML = productRows(); }
  if (id === 'from' || id === 'to') { if (id === 'from') from = value; else to = value; render(); }
  if (id === 'file' && e.target.files[0]) {
    try {
      const d = JSON.parse(await e.target.files[0].text());
      if (!valid(d)) throw 0;
      if (confirm(L('استبدال البيانات الحالية؟', 'Remplacer les données ?'))) { data = d; editId = viewId = ''; commit(L('تم الاستيراد', 'Importation réussie')); }
    } catch { toast(L('ملف غير صالح', 'Fichier invalide'), true); }
    e.target.value = '';
  }
});
render();