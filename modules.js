/* modules.js - tab shell and master data screens (Items, Suppliers, Customers, Locations).
   Loaded by index.html; uses el, field, busy, api, session, renderUserManagement, ROLE_TEXT from there. */

const MASTER_UI = {
  items: {
    title: 'Items',
    fields: [
      { k: 'Name' },
      { k: 'Form', options: ['Raw', 'Ground'] },
      { k: 'Unit', options: ['kg', 'pcs'] },
      { k: 'Pack Sizes', hint: 'e.g. 100g, 250g, 1kg' },
      { k: 'Selling Price (LKR)', number: true },
      { k: 'Minimum Stock', number: true }
    ]
  },
  suppliers: {
    title: 'Suppliers',
    fields: [{ k: 'Name' }, { k: 'Country' }, { k: 'Phone' }, { k: 'Address' }]
  },
  customers: {
    title: 'Customers',
    fields: [{ k: 'Name' }, { k: 'Phone' }, { k: 'Address' }, { k: 'Credit Limit', number: true }]
  },
  locations: {
    title: 'Locations',
    fields: [
      { k: 'Name' },
      { k: 'Type', options: ['Store', 'Grinding Unit', 'Supermarket'] },
      { k: 'Area' }
    ]
  }
};

function renderShell(root) {
  const tabs = [];
  if (session.role === 'IT') tabs.push({ id: 'users', label: 'Users' });
  tabs.push({ id: 'gr', label: 'Goods Receipts' });
  ['items', 'suppliers', 'customers', 'locations'].forEach(k => tabs.push({ id: k, label: MASTER_UI[k].title }));

  const bar = el('div', { class: 'actions', style: 'margin-bottom:12px' });
  const body = el('div', {});

  function open(id) {
    Array.from(bar.children).forEach(b => { b.className = b.getAttribute('data-id') === id ? '' : 'sec'; });
    body.replaceChildren();
    if (id === 'users') renderUserManagement(body);
    else if (id === 'gr') renderGR(body);
    else renderMaster(body, id);
  }

  tabs.forEach(t => {
    const b = el('button', { type: 'button', 'data-id': t.id, class: 'sec' }, t.label);
    b.addEventListener('click', () => open(t.id));
    bar.append(b);
  });

  root.append(
    el('div', { class: 'muted', style: 'margin-bottom:12px' }, ROLE_TEXT[session.role] || ''),
    bar, body);
  open(tabs[0].id);
}

async function renderMaster(root, key) {
  const ui = MASTER_UI[key];
  const canEdit = ['IT', 'MANAGER'].includes(session.role);
  root.replaceChildren(el('div', { class: 'card muted' }, 'Loading...'));
  const j = await api('masterList', { master: key });
  if (!j.ok) { root.replaceChildren(el('div', { class: 'card err' }, j.error)); return; }

  let editId = '';
  const msg = el('div', { class: 'err' });
  const inputs = {};
  const grid = el('div', { class: 'grid' });
  const save = el('button', { type: 'button' }, 'Add');
  const cancel = el('button', { class: 'sec', type: 'button', style: 'display:none' }, 'Cancel edit');

  ui.fields.forEach(f => {
    let inp;
    if (f.options) {
      inp = el('select', {}, f.options.map(o => el('option', { value: o }, o)));
    } else {
      const props = { type: f.number ? 'number' : 'text', placeholder: f.hint || '' };
      if (f.number) { props.min = '0'; props.step = 'any'; }
      inp = el('input', props);
    }
    inputs[f.k] = inp;
    grid.append(field(f.k, inp));
  });

  function startEdit(r) {
    editId = r.id;
    ui.fields.forEach(f => {
      const v = r.values[f.k];
      inputs[f.k].value = (v === undefined || v === null) ? '' : v;
    });
    save.textContent = 'Save changes';
    cancel.style.display = '';
    window.scrollTo(0, 0);
  }
  function stopEdit() {
    editId = '';
    ui.fields.forEach(f => { inputs[f.k].value = f.options ? f.options[0] : ''; });
    save.textContent = 'Add';
    cancel.style.display = 'none';
    msg.textContent = '';
  }
  cancel.addEventListener('click', stopEdit);
  stopEdit();

  save.addEventListener('click', () => busy(save, async () => {
    msg.textContent = '';
    const values = {};
    ui.fields.forEach(f => { values[f.k] = inputs[f.k].value; });
    const r = await api('masterSave', { master: key, id: editId, values: values });
    if (!r.ok) { msg.textContent = r.error; return; }
    renderMaster(root, key);
  }));

  async function doDelete(r) {
    if (!confirm('Delete "' + (r.values['Name'] || r.id) + '"? The record is kept in the audit log.')) return;
    const reason = prompt('Reason for deleting:');
    if (reason === null) return;
    const res = await api('masterDelete', { master: key, id: r.id, reason: reason });
    res.ok ? renderMaster(root, key) : alert(res.error);
  }

  // Table with search
  const search = el('input', { type: 'text', placeholder: 'Search...' });
  const tbody = el('tbody', {});
  function drawRows() {
    const q = search.value.trim().toLowerCase();
    tbody.replaceChildren();
    j.rows.filter(r => !q || ui.fields.some(f => String(r.values[f.k] === null ? '' : r.values[f.k]).toLowerCase().includes(q)))
      .forEach(r => {
        const tr = el('tr', {}, ui.fields.map(f => el('td', {}, String(r.values[f.k] === undefined || r.values[f.k] === null ? '' : r.values[f.k]))));
        if (canEdit) {
          tr.append(el('td', {}, el('div', { class: 'actions' },
            el('button', { class: 'sec', type: 'button', onclick: () => startEdit(r) }, 'Edit'),
            el('button', { class: 'danger', type: 'button', onclick: () => doDelete(r) }, 'Delete'))));
        }
        tbody.append(tr);
      });
    if (!tbody.children.length) tbody.append(el('tr', {}, el('td', { colspan: String(ui.fields.length + 1), class: 'muted' }, 'Nothing here yet.')));
  }
  search.addEventListener('input', drawRows);
  drawRows();

  const headRow = el('tr', {}, ui.fields.map(f => el('th', {}, f.k)));
  if (canEdit) headRow.append(el('th', {}, ''));

  const cards = [];
  if (canEdit) {
    cards.push(el('div', { class: 'card' }, el('h2', {}, 'Add or edit ' + ui.title.toLowerCase()),
      grid, msg, el('div', { class: 'actions', style: 'margin-top:8px' }, save, cancel)));
  }
  cards.push(el('div', { class: 'card' },
    el('h2', {}, ui.title + ' (' + j.rows.length + ')'),
    el('div', { style: 'margin-bottom:10px' }, search),
    el('div', { class: 'scroll' }, el('table', {}, el('thead', {}, headRow), tbody))));
  root.replaceChildren(...cards);
}

/* ===== Goods Receipts (GR) ===== */
function lkr(n) { return (Number(n) || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
function todayStr() {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
function statusBadge(s) {
  const color = s === 'Approved' ? 'var(--ok)' : (s === 'Rejected' ? 'var(--danger)' : 'var(--muted)');
  return el('span', { class: 'badge', style: 'color:' + color }, s);
}

/* Same maths as the server: line discount, then total discount spread by value. */
function grCalc(lines, billDisc, extra) {
  let gross = 0, lineDisc = 0, sub = 0;
  lines.forEach(l => {
    l.gross = l.qty * l.rate;
    l.after = Math.max(l.gross - l.disc, 0);
    gross += l.gross; lineDisc += l.disc; sub += l.after;
  });
  lines.forEach(l => { l.net = l.after - (sub > 0 ? billDisc * l.after / sub : 0); });
  const net = gross - lineDisc - billDisc;
  return { gross: gross, totalDisc: lineDisc + billDisc, net: net, extra: extra, landedTotal: net + extra };
}

async function renderGR(root) {
  root.replaceChildren(el('div', { class: 'card muted' }, 'Loading...'));
  const j = await api('grList', {});
  if (!j.ok) { root.replaceChildren(el('div', { class: 'card err' }, j.error)); return; }

  const filter = el('select', {}, ['All', 'Pending', 'Approved', 'Rejected'].map(s => el('option', { value: s }, s)));
  filter.value = session.role === 'ACCOUNTS' ? 'Pending' : 'All';
  const search = el('input', { type: 'text', placeholder: 'Search GR no, supplier, bill no...' });
  const tbody = el('tbody', {});

  function draw() {
    const q = search.value.trim().toLowerCase();
    tbody.replaceChildren();
    j.rows.filter(r => (filter.value === 'All' || r.status === filter.value) &&
        (!q || [r.grNo, r.supplierName, r.billNo].join(' ').toLowerCase().includes(q)))
      .forEach(r => tbody.append(el('tr', {},
        el('td', {}, r.grNo), el('td', {}, r.date), el('td', {}, r.supplierName), el('td', {}, r.billNo),
        el('td', {}, r.locationName), el('td', {}, lkr(r.net)), el('td', {}, statusBadge(r.status)),
        el('td', {}, r.createdBy),
        el('td', {}, el('button', { class: 'sec', type: 'button', onclick: () => showGR(root, r.grNo) }, 'Open')))));
    if (!tbody.children.length) tbody.append(el('tr', {}, el('td', { colspan: '9', class: 'muted' }, 'No goods receipts found.')));
  }
  filter.addEventListener('change', draw);
  search.addEventListener('input', draw);
  draw();

  const top = el('div', { class: 'actions', style: 'margin-bottom:10px' }, filter, search);
  top.style.alignItems = 'center';
  if (session.role === 'ADMIN') top.append(el('button', { type: 'button', onclick: () => renderGRForm(root, null) }, 'New GR'));

  root.replaceChildren(el('div', { class: 'card' },
    el('h2', {}, 'Goods Receipts (' + j.rows.length + ')'), top,
    el('div', { class: 'scroll' }, el('table', {},
      el('thead', {}, el('tr', {}, ['GR No', 'Date', 'Supplier', 'Bill No', 'Location', 'Net payable (LKR)', 'Status', 'Created by', ''].map(h => el('th', {}, h)))),
      tbody))));
}

async function showGR(root, grNo) {
  root.replaceChildren(el('div', { class: 'card muted' }, 'Loading...'));
  const j = await api('grGet', { grNo: grNo });
  if (!j.ok) { root.replaceChildren(el('div', { class: 'card err' }, j.error), el('button', { class: 'sec', type: 'button', onclick: () => renderGR(root) }, 'Back')); return; }
  const g = j.gr;
  const mine = g.createdBy === session.username;
  const canEdit = g.status !== 'Approved' && ((session.role === 'ADMIN' && mine) || session.role === 'IT');
  const canDecide = session.role === 'ACCOUNTS' && g.status === 'Pending';
  const canDelete = session.role === 'IT';

  const actions = el('div', { class: 'actions', style: 'margin-bottom:12px' },
    el('button', { class: 'sec', type: 'button', onclick: () => renderGR(root) }, 'Back to list'));
  if (canEdit) actions.append(el('button', { type: 'button', onclick: () => renderGRForm(root, j) }, 'Edit'));
  if (canDecide) {
    actions.append(el('button', { type: 'button', onclick: async () => {
      if (!confirm('Approve ' + g.grNo + '? The stock will be added.')) return;
      const r = await api('grApprove', { grNo: g.grNo });
      r.ok ? showGR(root, g.grNo) : alert(r.error);
    } }, 'Approve'));
    actions.append(el('button', { class: 'danger', type: 'button', onclick: async () => {
      const reason = prompt('Reason for rejecting ' + g.grNo + ':');
      if (!reason) return;
      const r = await api('grReject', { grNo: g.grNo, reason: reason });
      r.ok ? showGR(root, g.grNo) : alert(r.error);
    } }, 'Reject'));
  }
  if (canDelete) {
    actions.append(el('button', { class: 'danger', type: 'button', onclick: async () => {
      if (!confirm('Delete ' + g.grNo + '? It is kept in the audit log.')) return;
      const reason = prompt('Reason for deleting:');
      if (!reason) return;
      const r = await api('grDelete', { grNo: g.grNo, reason: reason });
      r.ok ? renderGR(root) : alert(r.error);
    } }, 'Delete'));
  }

  const kv = (k, v) => el('div', {}, el('div', { class: 'muted', style: 'font-size:12px' }, k), el('div', {}, v === '' || v === null || v === undefined ? '-' : v));
  const lineRows = j.lines.map(l => el('tr', {},
    el('td', {}, l.itemName), el('td', {}, lkr(l.qty)), el('td', {}, lkr(l.rate)), el('td', {}, lkr(l.lineDiscount)),
    el('td', {}, lkr(l.lineAmount)), el('td', {}, lkr(l.landed)), el('td', {}, l.remarks || '')));
  const stat = (label, v) => el('div', {}, el('div', { class: 'muted', style: 'font-size:12px' }, label), el('div', { style: 'font-size:18px;font-weight:600' }, lkr(v)));

  root.replaceChildren(
    el('div', { class: 'card' }, el('h2', {}, g.grNo + ' '), actions,
      el('div', { class: 'grid' },
        kv('Status', statusBadge(g.status)), kv('Date', g.date), kv('Supplier', g.supplierName), kv('Supplier bill no', g.billNo),
        kv('Received into', g.locationName), kv('Created by', g.createdBy), kv('Approved by', g.approvedBy),
        kv('Reject reason', g.rejectReason), kv('Remarks', g.remarks))),
    el('div', { class: 'card' }, el('h2', {}, 'Items'),
      el('div', { class: 'scroll' }, el('table', {},
        el('thead', {}, el('tr', {}, ['Item', 'Qty (kg)', 'Rate (LKR)', 'Line discount', 'Line amount', 'Landed cost / kg', 'Remarks'].map(h => el('th', {}, h)))),
        el('tbody', {}, lineRows)))),
    el('div', { class: 'card' }, el('h2', {}, 'Totals (LKR)'),
      el('div', { class: 'grid' },
        stat('Gross total', g.gross), stat('Total discount', g.totalDiscount), stat('Net payable', g.net),
        stat('Shipping', g.shipping), stat('Customs duty', g.customs), stat('Clearing charge', g.clearing),
        stat('Landed total', g.landedTotal))));
}

async function renderGRForm(root, existing) {
  root.replaceChildren(el('div', { class: 'card muted' }, 'Loading...'));
  const res = await Promise.all(['suppliers', 'locations', 'items'].map(m => api('masterList', { master: m })));
  const bad = res.find(x => !x.ok);
  if (bad) { root.replaceChildren(el('div', { class: 'card err' }, bad.error)); return; }
  const suppliers = res[0].rows;
  const stores = res[1].rows.filter(r => r.values['Type'] === 'Store');
  const items = res[2].rows.filter(r => r.values['Form'] === 'Raw');
  const back = () => (existing ? showGR(root, existing.gr.grNo) : renderGR(root));

  if (!suppliers.length || !stores.length || !items.length) {
    root.replaceChildren(el('div', { class: 'card' },
      el('div', { class: 'err' }, 'Add at least one supplier, one Store location and one Raw item first.'),
      el('button', { class: 'sec', type: 'button', onclick: back }, 'Back')));
    return;
  }

  const g = existing ? existing.gr : {};
  const opts = (rows, ph) => [el('option', { value: '' }, ph)].concat(rows.map(r => el('option', { value: r.id }, r.values['Name'])));
  const num = v => el('input', { type: 'number', min: '0', step: 'any', style: 'min-width:90px', value: (v === undefined || v === null || v === 0) ? '' : String(v) });
  const n = v => Number(v) || 0;

  const fDate = el('input', { type: 'date' }); fDate.value = g.date || todayStr();
  const fSup = el('select', {}, opts(suppliers, 'Select supplier')); fSup.value = g.supplierId || '';
  const fBill = el('input', { type: 'text' }); fBill.value = g.billNo || '';
  const fLoc = el('select', {}, opts(stores, 'Select store')); fLoc.value = g.locationId || (stores.length === 1 ? stores[0].id : '');
  const fRem = el('input', { type: 'text' }); fRem.value = g.remarks || '';
  const fDisc = num(g.billDiscount), fShip = num(g.shipping), fCust = num(g.customs), fClr = num(g.clearing);

  const lineRows = [];
  const tbody = el('tbody', {});
  const totals = el('div', { class: 'grid' });
  const stat = (label, v) => el('div', {}, el('div', { class: 'muted', style: 'font-size:12px' }, label), el('div', { style: 'font-size:18px;font-weight:600' }, lkr(v)));

  function recalc() {
    const ls = lineRows.map(r => ({ qty: n(r.qty.value), rate: n(r.rate.value), disc: n(r.disc.value) }));
    const c = grCalc(ls, n(fDisc.value), n(fShip.value) + n(fCust.value) + n(fClr.value));
    ls.forEach((l, i) => { lineRows[i].amt.textContent = lkr(l.net); });
    totals.replaceChildren(stat('Gross total', c.gross), stat('Total discount', c.totalDisc), stat('Net payable', c.net),
      stat('Extra charges', c.extra), stat('Landed total', c.landedTotal));
  }

  function addLine(d) {
    d = d || {};
    const sel = el('select', { style: 'min-width:160px' }, opts(items, 'Select item')); sel.value = d.itemId || '';
    const r = { sel: sel, qty: num(d.qty), rate: num(d.rate), disc: num(d.lineDiscount),
                rem: el('input', { type: 'text', placeholder: 'Remarks', style: 'min-width:140px' }), amt: el('span', {}, '0.00') };
    r.rem.value = d.remarks || '';
    const del = el('button', { class: 'danger', type: 'button' }, 'X');
    const tr = el('tr', {}, el('td', {}, r.sel), el('td', {}, r.qty), el('td', {}, r.rate), el('td', {}, r.disc),
      el('td', {}, r.amt), el('td', {}, r.rem), el('td', {}, del));
    del.addEventListener('click', () => {
      if (lineRows.length === 1) return;
      lineRows.splice(lineRows.indexOf(r), 1); tr.remove(); recalc();
    });
    [r.qty, r.rate, r.disc].forEach(i => i.addEventListener('input', recalc));
    lineRows.push(r); tbody.append(tr); recalc();
  }

  [fDisc, fShip, fCust, fClr].forEach(i => i.addEventListener('input', recalc));
  (existing && existing.lines.length ? existing.lines : [{}]).forEach(addLine);

  const msg = el('div', { class: 'err' });
  const submit = el('button', { type: 'button' }, existing ? 'Save and resubmit' : 'Submit for approval');
  submit.addEventListener('click', () => busy(submit, async () => {
    msg.textContent = '';
    const r = await api('grSave', {
      grNo: g.grNo || '',
      header: { date: fDate.value, supplierId: fSup.value, billNo: fBill.value, locationId: fLoc.value, remarks: fRem.value,
                billDiscount: fDisc.value, shipping: fShip.value, customs: fCust.value, clearing: fClr.value },
      lines: lineRows.map(x => ({ itemId: x.sel.value, qty: x.qty.value, rate: x.rate.value, lineDiscount: x.disc.value, remarks: x.rem.value }))
    });
    if (!r.ok) { msg.textContent = r.error; return; }
    showGR(root, r.grNo);
  }));

  root.replaceChildren(
    el('div', { class: 'card' }, el('h2', {}, existing ? 'Edit ' + g.grNo : 'New Goods Receipt'),
      el('div', { class: 'grid' }, field('Date', fDate), field('Supplier', fSup), field('Supplier bill no', fBill),
        field('Received into', fLoc), field('Remarks (whole bill)', fRem))),
    el('div', { class: 'card' }, el('h2', {}, 'Items (raw material)'),
      el('div', { class: 'scroll' }, el('table', { style: 'min-width:860px' },
        el('thead', {}, el('tr', {}, ['Item', 'Qty (kg)', 'Rate (LKR)', 'Line discount', 'Line amount', 'Remarks', ''].map(h => el('th', {}, h)))), tbody)),
      el('div', { style: 'margin-top:10px' }, el('button', { class: 'sec', type: 'button', onclick: () => addLine() }, '+ Add line'))),
    el('div', { class: 'card' }, el('h2', {}, 'Discount and extra charges (LKR)'),
      el('div', { class: 'grid' }, field('Total discount (spread over all lines)', fDisc), field('Shipping', fShip),
        field('Customs duty', fCust), field('Clearing charge', fClr)),
      el('div', { style: 'margin-top:14px' }, totals)),
    el('div', { class: 'card' }, msg, el('div', { class: 'actions' }, submit, el('button', { class: 'sec', type: 'button', onclick: back }, 'Cancel'))));
}
