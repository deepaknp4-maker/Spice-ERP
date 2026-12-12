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
  staff: {
    title: 'Staff',
    fields: [
      { k: 'Name' },
      { k: 'Group', options: ['Salesman', 'Manager', 'IT Support', 'Office Staff', 'Grinding Staff'] },
      { k: 'Position' },
      { k: 'Phone' },
      { k: 'Address' },
      { k: 'Join Date', date: true },
      { k: 'Monthly Salary (LKR)', number: true }
    ]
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

const MASTER_EDIT = {
  items: ['IT', 'MANAGER'],
  suppliers: ['IT', 'MANAGER', 'ACCOUNTS'],
  customers: ['IT', 'MANAGER', 'ACCOUNTS'],
  locations: ['IT', 'MANAGER', 'ACCOUNTS'],
  staff: ['IT', 'MANAGER']
};
const MASTER_DELETE = ['IT', 'MANAGER'];
const MASTER_DELETE_BY = { staff: ['IT'] };
const MASTER_ACTIONS = {
  staff: { list: 'hrStaffList', save: 'hrStaffSave', del: 'hrStaffDelete' }
};

function renderShell(root) {
  const tabs = [];
  if (session.role === 'SALES') {
    tabs.push({ id: 'sales', label: 'Sales' });
    tabs.push({ id: 'customers', label: MASTER_UI.customers.title });
  } else {
    if (session.role === 'IT') tabs.push({ id: 'users', label: 'Users' });
    tabs.push({ id: 'gr', label: 'Goods Receipts' });
    tabs.push({ id: 'issue', label: 'Issues' });
    tabs.push({ id: 'mill', label: 'Grinding' });
    if (session.role !== 'ADMIN') tabs.push({ id: 'sales', label: 'Sales' });
    if (['IT', 'MANAGER', 'GM', 'ACCOUNTS'].includes(session.role)) tabs.push({ id: 'targets', label: 'Targets' });
    if (['IT', 'MANAGER', 'GM', 'ACCOUNTS'].includes(session.role)) tabs.push({ id: 'salary', label: 'Salary' });
    if (['IT', 'MANAGER', 'GM'].includes(session.role)) tabs.push({ id: 'staff', label: 'Staff' });
    tabs.push({ id: 'stock', label: 'Stock' });
    ['items', 'suppliers', 'customers', 'locations'].forEach(k => tabs.push({ id: k, label: MASTER_UI[k].title }));
  }

  const bar = el('div', { class: 'actions', style: 'margin-bottom:12px' });
  const body = el('div', {});

  function open(id) {
    Array.from(bar.children).forEach(b => { b.className = b.getAttribute('data-id') === id ? '' : 'sec'; });
    body.replaceChildren();
    if (id === 'users') renderUserManagement(body);
    else if (id === 'gr') renderGR(body);
    else if (id === 'issue') renderIssues(body);
    else if (id === 'mill') renderMill(body);
    else if (id === 'sales') renderSales(body);
    else if (id === 'targets') renderTargets(body);
    else if (id === 'salary') renderSalary(body);
    else if (id === 'stock') renderStock(body);
    else renderMaster(body, id);
  }

  tabs.forEach(t => {
    const b = el('button', { type: 'button', 'data-id': t.id, class: 'sec' }, t.label);
    b.addEventListener('click', () => open(t.id));
    bar.append(b);
  });

  root.append(
    el('div', { class: 'muted', style: 'margin-bottom:12px' }, ROLE_TEXT[session.role] || (session.role === 'SALES' ? 'Salesman: create sales bills and see your own bills.' : '')),
    bar, body);
  open(tabs[0].id);
}

async function renderMaster(root, key) {
  const ui = MASTER_UI[key];
  const canEdit = MASTER_EDIT[key].includes(session.role);
  const canDelete = (MASTER_DELETE_BY[key] || MASTER_DELETE).includes(session.role);
  const acts = MASTER_ACTIONS[key] || { list: 'masterList', save: 'masterSave', del: 'masterDelete' };
  root.replaceChildren(el('div', { class: 'card muted' }, 'Loading...'));
  const j = await api(acts.list, { master: key });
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
      const props = { type: f.number ? 'number' : (f.date ? 'date' : 'text'), placeholder: f.hint || '' };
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
    const r = await api(acts.save, { master: key, id: editId, values: values });
    if (!r.ok) { msg.textContent = r.error; return; }
    renderMaster(root, key);
  }));

  async function doDelete(r) {
    if (!confirm('Delete "' + (r.values['Name'] || r.id) + '"? The record is kept in the audit log.')) return;
    const reason = prompt('Reason for deleting:');
    if (reason === null) return;
    const res = await api(acts.del, { master: key, id: r.id, reason: reason });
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
          const acts = el('div', { class: 'actions' },
            el('button', { class: 'sec', type: 'button', onclick: () => startEdit(r) }, 'Edit'));
          if (canDelete) acts.append(el('button', { class: 'danger', type: 'button', onclick: () => doDelete(r) }, 'Delete'));
          tr.append(el('td', {}, acts));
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

/* ===== Issues (stock out / transfer) ===== */
const ISSUE_TYPES = ['For grinding', 'Raw sale', 'To supermarket'];

async function renderIssues(root) {
  root.replaceChildren(el('div', { class: 'card muted' }, 'Loading...'));
  const j = await api('issueList', {});
  if (!j.ok) { root.replaceChildren(el('div', { class: 'card err' }, j.error)); return; }

  const filter = el('select', {}, ['All', 'Pending', 'Approved', 'Rejected'].map(s => el('option', { value: s }, s)));
  filter.value = session.role === 'ACCOUNTS' ? 'Pending' : 'All';
  const search = el('input', { type: 'text', placeholder: 'Search issue no, destination...' });
  const tbody = el('tbody', {});

  function draw() {
    const q = search.value.trim().toLowerCase();
    tbody.replaceChildren();
    j.rows.filter(r => (filter.value === 'All' || r.status === filter.value) &&
        (!q || [r.issueNo, r.destName, r.type].join(' ').toLowerCase().includes(q)))
      .forEach(r => tbody.append(el('tr', {},
        el('td', {}, r.issueNo), el('td', {}, r.date), el('td', {}, r.type), el('td', {}, r.sourceName),
        el('td', {}, r.destName), el('td', {}, statusBadge(r.status)), el('td', {}, r.createdBy),
        el('td', {}, el('button', { class: 'sec', type: 'button', onclick: () => showIssue(root, r.issueNo) }, 'Open')))));
    if (!tbody.children.length) tbody.append(el('tr', {}, el('td', { colspan: '8', class: 'muted' }, 'No issues found.')));
  }
  filter.addEventListener('change', draw);
  search.addEventListener('input', draw);
  draw();

  const top = el('div', { class: 'actions', style: 'margin-bottom:10px' }, filter, search);
  top.style.alignItems = 'center';
  if (session.role === 'ADMIN') top.append(el('button', { type: 'button', onclick: () => renderIssueForm(root, null) }, 'New Issue'));

  root.replaceChildren(el('div', { class: 'card' },
    el('h2', {}, 'Issues (' + j.rows.length + ')'), top,
    el('div', { class: 'scroll' }, el('table', {},
      el('thead', {}, el('tr', {}, ['Issue No', 'Date', 'Type', 'From', 'To', 'Status', 'Created by', ''].map(h => el('th', {}, h)))),
      tbody))));
}

async function showIssue(root, issueNo) {
  root.replaceChildren(el('div', { class: 'card muted' }, 'Loading...'));
  const j = await api('issueGet', { issueNo: issueNo });
  if (!j.ok) { root.replaceChildren(el('div', { class: 'card err' }, j.error), el('button', { class: 'sec', type: 'button', onclick: () => renderIssues(root) }, 'Back')); return; }
  const g = j.issue;
  const mine = g.createdBy === session.username;
  const canEdit = g.status !== 'Approved' && ((session.role === 'ADMIN' && mine) || session.role === 'IT');
  const canDecide = session.role === 'ACCOUNTS' && g.status === 'Pending';
  const canDelete = session.role === 'IT';
  const showCost = session.role !== 'ADMIN';

  const actions = el('div', { class: 'actions', style: 'margin-bottom:12px' },
    el('button', { class: 'sec', type: 'button', onclick: () => renderIssues(root) }, 'Back to list'));
  if (canEdit) actions.append(el('button', { type: 'button', onclick: () => renderIssueForm(root, j) }, 'Edit'));
  if (canDecide) {
    actions.append(el('button', { type: 'button', onclick: async () => {
      if (!confirm('Approve ' + g.issueNo + '? The stock will move.')) return;
      const r = await api('issueApprove', { issueNo: g.issueNo });
      r.ok ? showIssue(root, g.issueNo) : alert(r.error);
    } }, 'Approve'));
    actions.append(el('button', { class: 'danger', type: 'button', onclick: async () => {
      const reason = prompt('Reason for rejecting ' + g.issueNo + ':');
      if (!reason) return;
      const r = await api('issueReject', { issueNo: g.issueNo, reason: reason });
      r.ok ? showIssue(root, g.issueNo) : alert(r.error);
    } }, 'Reject'));
  }
  if (canDelete) {
    actions.append(el('button', { class: 'danger', type: 'button', onclick: async () => {
      if (!confirm('Delete ' + g.issueNo + '? ' + (g.status === 'Approved' ? 'The stock will be put back. ' : '') + 'It is kept in the audit log.')) return;
      const reason = prompt('Reason for deleting:');
      if (!reason) return;
      const r = await api('issueDelete', { issueNo: g.issueNo, reason: reason });
      r.ok ? renderIssues(root) : alert(r.error);
    } }, 'Delete'));
  }

  const kv = (k, v) => el('div', {}, el('div', { class: 'muted', style: 'font-size:12px' }, k), el('div', {}, v === '' || v === null || v === undefined ? '-' : v));
  const heads = ['Item', 'Qty (kg)', 'Pack size', 'Remarks', 'Taken from GR'];
  if (showCost) heads.push('Cost / kg (LKR)');
  const lineRows = j.lines.map(l => {
    const tr = el('tr', {}, el('td', {}, l.itemName + ' (' + l.form + ')'), el('td', {}, lkr(l.qty)), el('td', {}, l.packSize),
      el('td', {}, l.remarks), el('td', {}, l.linkedGr));
    if (showCost) tr.append(el('td', {}, l.cost === null ? '-' : lkr(l.cost)));
    return tr;
  });

  root.replaceChildren(
    el('div', { class: 'card' }, el('h2', {}, g.issueNo), actions,
      el('div', { class: 'grid' },
        kv('Status', statusBadge(g.status)), kv('Date', g.date), kv('Type', g.type), kv('From', g.sourceName), kv('To', g.destName),
        kv('Created by', g.createdBy), kv('Approved by', g.approvedBy), kv('Reject reason', g.rejectReason), kv('Remarks', g.remarks))),
    el('div', { class: 'card' }, el('h2', {}, 'Items'),
      el('div', { class: 'scroll' }, el('table', {},
        el('thead', {}, el('tr', {}, heads.map(h => el('th', {}, h)))), el('tbody', {}, lineRows)))));
}

async function renderIssueForm(root, existing) {
  root.replaceChildren(el('div', { class: 'card muted' }, 'Loading...'));
  const res = await Promise.all([api('masterList', { master: 'locations' }), api('masterList', { master: 'customers' }), api('stockList', {})]);
  const bad = res.find(x => !x.ok);
  if (bad) { root.replaceChildren(el('div', { class: 'card err' }, bad.error)); return; }
  const locs = res[0].rows, custs = res[1].rows, stock = res[2].rows;
  const stores = locs.filter(r => r.values['Type'] === 'Store');
  const byType = { 'For grinding': locs.filter(r => r.values['Type'] === 'Grinding Unit'),
                   'To supermarket': locs.filter(r => r.values['Type'] === 'Supermarket'), 'Raw sale': custs };
  const back = () => (existing ? showIssue(root, existing.issue.issueNo) : renderIssues(root));

  if (!stores.length) {
    root.replaceChildren(el('div', { class: 'card' }, el('div', { class: 'err' }, 'Add a Store location first.'),
      el('button', { class: 'sec', type: 'button', onclick: back }, 'Back')));
    return;
  }

  const g = existing ? existing.issue : {};
  const opts = (rows, ph) => [el('option', { value: '' }, ph)].concat(rows.map(r => el('option', { value: r.id }, r.values['Name'])));
  const fDate = el('input', { type: 'date' }); fDate.value = g.date || todayStr();
  const fType = el('select', {}, ISSUE_TYPES.map(t => el('option', { value: t }, t))); fType.value = g.type || ISSUE_TYPES[0];
  const fSrc = el('select', {}, opts(stores, 'Select store')); fSrc.value = g.sourceId || (stores.length === 1 ? stores[0].id : '');
  const dstLabel = el('label', {}, 'Destination');
  const fDst = el('select', {});
  const fRem = el('input', { type: 'text' }); fRem.value = g.remarks || '';

  const DST_LABEL = { 'For grinding': 'Grinding unit', 'To supermarket': 'Supermarket', 'Raw sale': 'Customer' };
  function fillDst(keep) {
    const cur = keep ? fDst.value : '';
    const rows = byType[fType.value];
    dstLabel.textContent = DST_LABEL[fType.value];
    fDst.replaceChildren(...opts(rows, rows.length ? 'Select' : 'None added yet (add it in the lists first)'));
    fDst.value = cur;
  }
  fillDst(false);
  fDst.value = g.destId || '';

  function itemOpts() {
    const by = {};
    stock.filter(s => s.locationId === fSrc.value).forEach(s => {
      by[s.itemId] = by[s.itemId] || { id: s.itemId, name: s.itemName, form: s.form, qty: 0 };
      by[s.itemId].qty += s.qty;
    });
    return [el('option', { value: '' }, fSrc.value ? 'Select item' : 'Select store first')]
      .concat(Object.values(by).map(i => el('option', { value: i.id }, i.name + ' (' + i.form + ') - ' + lkr(i.qty) + ' kg available')));
  }

  const lineRows = [];
  const tbody = el('tbody', {});
  function refreshItems() {
    lineRows.forEach(r => { const cur = r.sel.value; r.sel.replaceChildren(...itemOpts()); r.sel.value = cur; });
  }
  function addLine(d) {
    d = d || {};
    const sel = el('select', { style: 'min-width:220px' }, itemOpts()); sel.value = d.itemId || '';
    const r = { sel: sel,
      qty: el('input', { type: 'number', min: '0', step: 'any', style: 'min-width:90px', value: d.qty ? String(d.qty) : '' }),
      pack: el('input', { type: 'text', placeholder: 'Optional', style: 'min-width:100px' }),
      rem: el('input', { type: 'text', placeholder: 'e.g. GRN.5001 (optional)', style: 'min-width:180px' }) };
    r.pack.value = d.packSize || '';
    r.rem.value = d.remarks || '';
    const del = el('button', { class: 'danger', type: 'button' }, 'X');
    const tr = el('tr', {}, el('td', {}, r.sel), el('td', {}, r.qty), el('td', {}, r.pack), el('td', {}, r.rem), el('td', {}, del));
    del.addEventListener('click', () => {
      if (lineRows.length === 1) return;
      lineRows.splice(lineRows.indexOf(r), 1); tr.remove();
    });
    lineRows.push(r); tbody.append(tr);
  }
  fType.addEventListener('change', () => fillDst(false));
  fSrc.addEventListener('change', refreshItems);
  (existing && existing.lines.length ? existing.lines : [{}]).forEach(addLine);

  const msg = el('div', { class: 'err' });
  const submit = el('button', { type: 'button' }, existing ? 'Save and resubmit' : 'Submit for approval');
  submit.addEventListener('click', () => busy(submit, async () => {
    msg.textContent = '';
    const r = await api('issueSave', {
      issueNo: g.issueNo || '',
      header: { date: fDate.value, type: fType.value, sourceId: fSrc.value, destId: fDst.value, remarks: fRem.value },
      lines: lineRows.map(x => ({ itemId: x.sel.value, qty: x.qty.value, packSize: x.pack.value, remarks: x.rem.value }))
    });
    if (!r.ok) { msg.textContent = r.error; return; }
    showIssue(root, r.issueNo);
  }));

  root.replaceChildren(
    el('div', { class: 'card' }, el('h2', {}, existing ? 'Edit ' + g.issueNo : 'New Issue'),
      el('div', { class: 'grid' }, field('Date', fDate), field('Issue type', fType), field('Issue from (store)', fSrc),
        el('div', {}, dstLabel, fDst), field('Remarks (whole issue)', fRem))),
    el('div', { class: 'card' }, el('h2', {}, 'Items'),
      el('div', { class: 'scroll' }, el('table', { style: 'min-width:760px' },
        el('thead', {}, el('tr', {}, ['Item', 'Qty (kg)', 'Pack size', 'Remarks', ''].map(h => el('th', {}, h)))), tbody)),
      el('div', { style: 'margin-top:10px' }, el('button', { class: 'sec', type: 'button', onclick: () => addLine() }, '+ Add line')),
      el('div', { class: 'muted', style: 'margin-top:10px;font-size:13px' },
        'To take stock from one particular GR, type its number in the line remarks, for example GRN.5001. Otherwise the oldest stock is used first.')),
    el('div', { class: 'card' }, msg, el('div', { class: 'actions' }, submit, el('button', { class: 'sec', type: 'button', onclick: back }, 'Cancel'))));
}

/* ===== Stock view ===== */
async function renderStock(root) {
  root.replaceChildren(el('div', { class: 'card muted' }, 'Loading...'));
  const j = await api('stockList', {});
  if (!j.ok) { root.replaceChildren(el('div', { class: 'card err' }, j.error)); return; }
  const hasCost = session.role !== 'ADMIN';
  const hasExp = j.rows.some(r => r.expiry);

  const locNames = Array.from(new Set(j.rows.map(r => r.locationName)));
  const fLoc = el('select', {}, [el('option', { value: '' }, 'All locations')].concat(locNames.map(n => el('option', { value: n }, n))));
  const search = el('input', { type: 'text', placeholder: 'Search item or GR...' });
  const tbody = el('tbody', {});
  const total = el('div', { class: 'muted', style: 'margin-bottom:8px' });

  function draw() {
    const q = search.value.trim().toLowerCase();
    tbody.replaceChildren();
    const rows = j.rows.filter(r => (!fLoc.value || r.locationName === fLoc.value) &&
      (!q || [r.itemName, r.batch].join(' ').toLowerCase().includes(q)));
    rows.forEach(r => {
      const tr = el('tr', {}, el('td', {}, r.locationName), el('td', {}, r.itemName), el('td', {}, r.form), el('td', {}, r.batch), el('td', {}, lkr(r.qty)));
      if (hasCost) tr.append(el('td', {}, lkr(r.cost)));
      if (hasExp) tr.append(el('td', {}, r.expiry || ''));
      tbody.append(tr);
    });
    if (!rows.length) tbody.append(el('tr', {}, el('td', { colspan: '6', class: 'muted' }, 'No stock found.')));
    total.textContent = rows.length + ' rows, total ' + lkr(rows.reduce((s, r) => s + r.qty, 0)) + ' kg';
  }
  fLoc.addEventListener('change', draw);
  search.addEventListener('input', draw);
  draw();

  const heads = ['Location', 'Item', 'Form', 'Batch (GR / grinding)', 'Qty (kg)'];
  if (hasCost) heads.push('Cost / kg (LKR)');
  if (hasExp) heads.push('Expiry');
  root.replaceChildren(el('div', { class: 'card' }, el('h2', {}, 'Stock'),
    el('div', { class: 'actions', style: 'margin-bottom:10px' }, fLoc, search), total,
    el('div', { class: 'scroll' }, el('table', {}, el('thead', {}, el('tr', {}, heads.map(h => el('th', {}, h)))), tbody))));
}

/* ===== Grinding ===== */
function pct(n) { return (Number(n) || 0).toFixed(2) + '%'; }

async function renderMill(root) {
  root.replaceChildren(el('div', { class: 'card muted' }, 'Loading...'));
  const j = await api('millList', {});
  if (!j.ok) { root.replaceChildren(el('div', { class: 'card err' }, j.error)); return; }

  const filter = el('select', {}, ['All', 'Pending', 'Approved', 'Rejected'].map(s => el('option', { value: s }, s)));
  filter.value = session.role === 'ACCOUNTS' ? 'Pending' : 'All';
  const search = el('input', { type: 'text', placeholder: 'Search grinding no, item...' });
  const tbody = el('tbody', {});

  function draw() {
    const q = search.value.trim().toLowerCase();
    tbody.replaceChildren();
    j.rows.filter(r => (filter.value === 'All' || r.status === filter.value) &&
        (!q || [r.millNo, r.rawName, r.groundName].join(' ').toLowerCase().includes(q)))
      .forEach(r => tbody.append(el('tr', {},
        el('td', {}, r.millNo), el('td', {}, r.date), el('td', {}, r.rawName), el('td', {}, lkr(r.qty)),
        el('td', {}, r.groundName), el('td', {}, lkr(r.obtained)), el('td', {}, pct(r.yieldPct)),
        el('td', {}, statusBadge(r.status)), el('td', {}, r.createdBy),
        el('td', {}, el('button', { class: 'sec', type: 'button', onclick: () => showMill(root, r.millNo) }, 'Open')))));
    if (!tbody.children.length) tbody.append(el('tr', {}, el('td', { colspan: '10', class: 'muted' }, 'No grinding entries found.')));
  }
  filter.addEventListener('change', draw);
  search.addEventListener('input', draw);
  draw();

  const top = el('div', { class: 'actions', style: 'margin-bottom:10px' }, filter, search);
  top.style.alignItems = 'center';
  if (session.role === 'ADMIN') top.append(el('button', { type: 'button', onclick: () => renderMillForm(root, null) }, 'New Grinding Entry'));

  root.replaceChildren(el('div', { class: 'card' },
    el('h2', {}, 'Grinding (' + j.rows.length + ')'), top,
    el('div', { class: 'scroll' }, el('table', {},
      el('thead', {}, el('tr', {}, ['Grinding No', 'Date', 'Raw item', 'Used (kg)', 'Powder', 'Obtained (kg)', 'Yield', 'Status', 'Created by', ''].map(h => el('th', {}, h)))),
      tbody))));
}

async function showMill(root, millNo) {
  root.replaceChildren(el('div', { class: 'card muted' }, 'Loading...'));
  const j = await api('millGet', { millNo: millNo });
  if (!j.ok) { root.replaceChildren(el('div', { class: 'card err' }, j.error), el('button', { class: 'sec', type: 'button', onclick: () => renderMill(root) }, 'Back')); return; }
  const g = j.mill;
  const mine = g.createdBy === session.username;
  const canEdit = g.status !== 'Approved' && ((session.role === 'ADMIN' && mine) || session.role === 'IT');
  const canDecide = session.role === 'ACCOUNTS' && g.status === 'Pending';
  const canDelete = session.role === 'IT';

  const actions = el('div', { class: 'actions', style: 'margin-bottom:12px' },
    el('button', { class: 'sec', type: 'button', onclick: () => renderMill(root) }, 'Back to list'));
  if (canEdit) actions.append(el('button', { type: 'button', onclick: () => renderMillForm(root, j) }, 'Edit'));
  if (canDecide) {
    actions.append(el('button', { type: 'button', onclick: async () => {
      if (!confirm('Approve ' + g.millNo + '? The raw material will be used and the powder added to stock.')) return;
      const r = await api('millApprove', { millNo: g.millNo });
      r.ok ? showMill(root, g.millNo) : alert(r.error);
    } }, 'Approve'));
    actions.append(el('button', { class: 'danger', type: 'button', onclick: async () => {
      const reason = prompt('Reason for rejecting ' + g.millNo + ':');
      if (!reason) return;
      const r = await api('millReject', { millNo: g.millNo, reason: reason });
      r.ok ? showMill(root, g.millNo) : alert(r.error);
    } }, 'Reject'));
  }
  if (canDelete) {
    actions.append(el('button', { class: 'danger', type: 'button', onclick: async () => {
      if (!confirm('Delete ' + g.millNo + '? ' + (g.status === 'Approved' ? 'The raw material will be put back and the powder removed. ' : '') + 'It is kept in the audit log.')) return;
      const reason = prompt('Reason for deleting:');
      if (!reason) return;
      const r = await api('millDelete', { millNo: g.millNo, reason: reason });
      r.ok ? renderMill(root) : alert(r.error);
    } }, 'Delete'));
  }

  const kv = (k, v) => el('div', {}, el('div', { class: 'muted', style: 'font-size:12px' }, k), el('div', {}, v === '' || v === null || v === undefined ? '-' : v));
  const grid = el('div', { class: 'grid' },
    kv('Status', statusBadge(g.status)), kv('Date', g.date), kv('Grinding unit', g.sourceName),
    kv('Raw item', g.rawName), kv('Used (kg)', lkr(g.qty)), kv('Taken from GR', g.linkedGr),
    kv('Powder', g.groundName), kv('Obtained (kg)', lkr(g.obtained)), kv('Waste (kg)', lkr(g.waste)), kv('Yield', pct(g.yieldPct)),
    kv('Powder stored in', g.outputName), kv('Batch no', g.batch), kv('Expiry date', g.expiry),
    kv('Grinding cost (LKR)', lkr(g.cost)));
  if (session.role !== 'ADMIN') grid.append(kv('Powder cost / kg (LKR)', g.costPerKg === null ? '-' : lkr(g.costPerKg)));
  grid.append(kv('Created by', g.createdBy), kv('Approved by', g.approvedBy), kv('Reject reason', g.rejectReason), kv('Remarks', g.remarks));

  root.replaceChildren(el('div', { class: 'card' }, el('h2', {}, g.millNo), actions, grid));
}

async function renderMillForm(root, existing) {
  root.replaceChildren(el('div', { class: 'card muted' }, 'Loading...'));
  const res = await Promise.all([api('masterList', { master: 'locations' }), api('masterList', { master: 'items' }), api('stockList', {})]);
  const bad = res.find(x => !x.ok);
  if (bad) { root.replaceChildren(el('div', { class: 'card err' }, bad.error)); return; }
  const units = res[0].rows.filter(r => r.values['Type'] === 'Grinding Unit');
  const stores = res[0].rows.filter(r => r.values['Type'] === 'Store');
  const grounds = res[1].rows.filter(r => r.values['Form'] === 'Ground');
  const stock = res[2].rows;
  const back = () => (existing ? showMill(root, existing.mill.millNo) : renderMill(root));

  if (!units.length || !stores.length || !grounds.length) {
    root.replaceChildren(el('div', { class: 'card' },
      el('div', { class: 'err' }, 'Add a Grinding Unit and a Store location, and at least one Ground item (for example Chilli with Form: Ground), first.'),
      el('button', { class: 'sec', type: 'button', onclick: back }, 'Back')));
    return;
  }

  const g = existing ? existing.mill : {};
  const opts = (rows, ph) => [el('option', { value: '' }, ph)].concat(rows.map(r => el('option', { value: r.id }, r.values['Name'])));
  const num = v => el('input', { type: 'number', min: '0', step: 'any', value: (v === undefined || v === null || v === 0) ? '' : String(v) });
  const n = v => Number(v) || 0;
  const ymd = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const nextYear = new Date(); nextYear.setFullYear(nextYear.getFullYear() + 1);

  const fDate = el('input', { type: 'date' }); fDate.value = g.date || todayStr();
  const fSrc = el('select', {}, opts(units, 'Select grinding unit')); fSrc.value = g.sourceId || (units.length === 1 ? units[0].id : '');
  const fRaw = el('select', {});
  const fGround = el('select', {}, opts(grounds, 'Select powder item')); fGround.value = g.groundItemId || '';
  const fQty = num(g.qty), fObt = num(g.obtained), fCost = num(g.cost);
  const fOut = el('select', {}, opts(stores, 'Select store')); fOut.value = g.outputId || (stores.length === 1 ? stores[0].id : '');
  const fExp = el('input', { type: 'date' }); fExp.value = g.expiry || ymd(nextYear);
  const fRem = el('input', { type: 'text', placeholder: 'e.g. GRN.5001 (optional)' }); fRem.value = g.remarks || '';
  const calc = el('div', { class: 'muted' });

  function rawOpts() {
    const by = {};
    stock.filter(s => s.locationId === fSrc.value && s.form === 'Raw').forEach(s => {
      by[s.itemId] = by[s.itemId] || { id: s.itemId, name: s.itemName, qty: 0 };
      by[s.itemId].qty += s.qty;
    });
    return [el('option', { value: '' }, fSrc.value ? 'Select raw item' : 'Select grinding unit first')]
      .concat(Object.values(by).map(i => el('option', { value: i.id }, i.name + ' - ' + lkr(i.qty) + ' kg available')));
  }
  function refreshRaw() { const cur = fRaw.value; fRaw.replaceChildren(...rawOpts()); fRaw.value = cur; }
  function recalc() {
    const q = n(fQty.value), o = n(fObt.value);
    calc.textContent = q > 0 && o > 0 ? 'Waste: ' + lkr(q - o) + ' kg   Yield: ' + pct(o / q * 100) : '';
  }
  refreshRaw();
  fRaw.value = g.rawItemId || '';
  fSrc.addEventListener('change', refreshRaw);
  // pick the powder with the same name as the raw item
  fRaw.addEventListener('change', () => {
    const rawName = (fRaw.options[fRaw.selectedIndex] || {}).text || '';
    const match = grounds.find(r => rawName.toLowerCase().startsWith(String(r.values['Name']).toLowerCase() + ' -'));
    if (match) fGround.value = match.id;
  });
  [fQty, fObt].forEach(i => i.addEventListener('input', recalc));
  recalc();

  const msg = el('div', { class: 'err' });
  const submit = el('button', { type: 'button' }, existing ? 'Save and resubmit' : 'Submit for approval');
  submit.addEventListener('click', () => busy(submit, async () => {
    msg.textContent = '';
    const r = await api('millSave', {
      millNo: g.millNo || '',
      header: { date: fDate.value, sourceId: fSrc.value, rawItemId: fRaw.value, groundItemId: fGround.value, qty: fQty.value,
                obtained: fObt.value, cost: fCost.value, outputId: fOut.value, expiry: fExp.value, remarks: fRem.value }
    });
    if (!r.ok) { msg.textContent = r.error; return; }
    showMill(root, r.millNo);
  }));

  root.replaceChildren(
    el('div', { class: 'card' }, el('h2', {}, existing ? 'Edit ' + g.millNo : 'New Grinding Entry'),
      el('div', { class: 'grid' }, field('Date', fDate), field('Grinding unit', fSrc), field('Raw item (in the unit)', fRaw),
        field('Quantity used (kg)', fQty), field('Powder item', fGround), field('Quantity obtained (kg)', fObt)),
      el('div', { style: 'margin-top:8px' }, calc)),
    el('div', { class: 'card' }, el('h2', {}, 'Cost, store and expiry'),
      el('div', { class: 'grid' }, field('Grinding cost (LKR, total)', fCost), field('Store the powder goes to', fOut),
        field('Expiry date', fExp), field('Remarks', fRem)),
      el('div', { class: 'muted', style: 'margin-top:10px;font-size:13px' },
        'The batch number is the grinding number (GRD.xxxx). To use one particular GR, type its number in remarks, for example GRN.5001. Otherwise the oldest stock is used first.')),
    el('div', { class: 'card' }, msg, el('div', { class: 'actions' }, submit, el('button', { class: 'sec', type: 'button', onclick: back }, 'Cancel'))));
}

/* ===== Sales ===== */
function payBadge(s) {
  const color = s === 'Paid' ? 'var(--ok)' : (s === 'Part paid' ? 'var(--primary)' : 'var(--danger)');
  return el('span', { class: 'badge', style: 'color:' + color }, s);
}

async function renderSales(root) {
  root.replaceChildren(el('div', { class: 'card muted' }, 'Loading...'));
  const j = await api('saleList', {});
  if (!j.ok) { root.replaceChildren(el('div', { class: 'card err' }, j.error)); return; }

  const filter = el('select', {}, ['All', 'Pending', 'Approved', 'Rejected'].map(s => el('option', { value: s }, s)));
  filter.value = session.role === 'ACCOUNTS' ? 'Pending' : 'All';
  const search = el('input', { type: 'text', placeholder: 'Search bill no, customer, salesman...' });
  const tbody = el('tbody', {});

  function draw() {
    const q = search.value.trim().toLowerCase();
    tbody.replaceChildren();
    j.rows.filter(r => (filter.value === 'All' || r.status === filter.value) &&
        (!q || [r.billNo, r.customerName, r.salesmanName].join(' ').toLowerCase().includes(q)))
      .forEach(r => tbody.append(el('tr', {},
        el('td', {}, r.billNo), el('td', {}, r.date), el('td', {}, r.customerName), el('td', {}, r.salesmanName),
        el('td', {}, lkr(r.net)), el('td', {}, lkr(r.paid)),
        el('td', {}, r.status === 'Approved' ? payBadge(r.payStatus) : '-'), el('td', {}, statusBadge(r.status)),
        el('td', {}, el('button', { class: 'sec', type: 'button', onclick: () => showSale(root, r.billNo) }, 'Open')))));
    if (!tbody.children.length) tbody.append(el('tr', {}, el('td', { colspan: '9', class: 'muted' }, 'No bills found.')));
  }
  filter.addEventListener('change', draw);
  search.addEventListener('input', draw);
  draw();

  const top = el('div', { class: 'actions', style: 'margin-bottom:10px' }, filter, search);
  top.style.alignItems = 'center';
  if (session.role === 'SALES') top.append(el('button', { type: 'button', onclick: () => renderSaleForm(root, null) }, 'New Bill'));
  else top.append(el('button', { class: 'sec', type: 'button', onclick: () => renderDues(root) }, 'Customer dues'));

  root.replaceChildren(el('div', { class: 'card' },
    el('h2', {}, 'Sales bills (' + j.rows.length + ')'), top,
    el('div', { class: 'scroll' }, el('table', {},
      el('thead', {}, el('tr', {}, ['Bill No', 'Date', 'Customer', 'Salesman', 'Net (LKR)', 'Paid (LKR)', 'Payment', 'Status', ''].map(h => el('th', {}, h)))),
      tbody))));
  if (session.role === 'SALES') {
    const t = await api('hrTargetList', {});
    if (t.ok && t.rows.length) root.prepend(targetCard(t.month, t.rows[0]));
  }
}

async function renderDues(root) {
  root.replaceChildren(el('div', { class: 'card muted' }, 'Loading...'));
  const j = await api('saleDues', {});
  if (!j.ok) { root.replaceChildren(el('div', { class: 'card err' }, j.error)); return; }
  const total = j.rows.reduce((s, r) => s + r.due, 0);
  const rows = j.rows.map(r => el('tr', {},
    el('td', {}, r.name), el('td', {}, String(r.bills)), el('td', {}, lkr(r.billed)), el('td', {}, lkr(r.paid)),
    el('td', {}, el('strong', {}, lkr(r.due))), el('td', {}, r.limit > 0 ? lkr(r.limit) : 'No credit')));
  if (!rows.length) rows.push(el('tr', {}, el('td', { colspan: '6', class: 'muted' }, 'No customer owes anything.')));
  root.replaceChildren(el('div', { class: 'card' }, el('h2', {}, 'Customer dues'),
    el('div', { class: 'actions', style: 'margin-bottom:10px' }, el('button', { class: 'sec', type: 'button', onclick: () => renderSales(root) }, 'Back to bills')),
    el('div', { class: 'muted', style: 'margin-bottom:8px' }, 'Total due: ' + lkr(total) + ' LKR'),
    el('div', { class: 'scroll' }, el('table', {},
      el('thead', {}, el('tr', {}, ['Customer', 'Bills', 'Billed (LKR)', 'Paid (LKR)', 'Due (LKR)', 'Credit limit'].map(h => el('th', {}, h)))),
      el('tbody', {}, rows)))));
}

async function showSale(root, billNo) {
  root.replaceChildren(el('div', { class: 'card muted' }, 'Loading...'));
  const j = await api('saleGet', { billNo: billNo });
  if (!j.ok) { root.replaceChildren(el('div', { class: 'card err' }, j.error), el('button', { class: 'sec', type: 'button', onclick: () => renderSales(root) }, 'Back')); return; }
  const g = j.sale;
  const balance = Math.max(g.net - g.paid, 0);
  const mine = g.salesman === session.username;
  const canEdit = g.status !== 'Approved' && ((session.role === 'SALES' && mine) || session.role === 'IT');
  const canDecide = session.role === 'ACCOUNTS' && g.status === 'Pending';
  const canReceive = session.role === 'ACCOUNTS' && g.status === 'Approved' && balance > 0.005;
  const canDelete = session.role === 'IT';
  const showCost = session.role !== 'SALES' && j.lines.some(l => l.cost !== null);

  const actions = el('div', { class: 'actions', style: 'margin-bottom:12px' },
    el('button', { class: 'sec', type: 'button', onclick: () => renderSales(root) }, 'Back to list'));
  if (canEdit) actions.append(el('button', { type: 'button', onclick: () => renderSaleForm(root, j) }, 'Edit'));
  if (canDecide) {
    actions.append(el('button', { type: 'button', onclick: async () => {
      if (!confirm('Approve ' + g.billNo + '? The stock will be taken out.')) return;
      const r = await api('saleApprove', { billNo: g.billNo });
      r.ok ? showSale(root, g.billNo) : alert(r.error);
    } }, 'Approve'));
    actions.append(el('button', { class: 'danger', type: 'button', onclick: async () => {
      const reason = prompt('Reason for rejecting ' + g.billNo + ':');
      if (!reason) return;
      const r = await api('saleReject', { billNo: g.billNo, reason: reason });
      r.ok ? showSale(root, g.billNo) : alert(r.error);
    } }, 'Reject'));
  }
  if (canDelete) {
    actions.append(el('button', { class: 'danger', type: 'button', onclick: async () => {
      if (!confirm('Delete ' + g.billNo + '? ' + (g.status === 'Approved' ? 'The stock will be put back and its payments removed. ' : '') + 'It is kept in the audit log.')) return;
      const reason = prompt('Reason for deleting:');
      if (!reason) return;
      const r = await api('saleDelete', { billNo: g.billNo, reason: reason });
      r.ok ? renderSales(root) : alert(r.error);
    } }, 'Delete'));
  }

  const kv = (k, v) => el('div', {}, el('div', { class: 'muted', style: 'font-size:12px' }, k), el('div', {}, v === '' || v === null || v === undefined ? '-' : v));
  const stat = (label, v) => el('div', {}, el('div', { class: 'muted', style: 'font-size:12px' }, label), el('div', { style: 'font-size:18px;font-weight:600' }, lkr(v)));

  const heads = ['Item', 'Qty', 'Rate (LKR)', 'Line discount', 'Line amount'];
  if (showCost) heads.push('Cost / kg', 'Profit');
  const lineRows = j.lines.map(l => {
    const tr = el('tr', {}, el('td', {}, l.itemName + ' (' + l.form + ')'), el('td', {}, lkr(l.qty)), el('td', {}, lkr(l.rate)),
      el('td', {}, lkr(l.lineDiscount)), el('td', {}, lkr(l.lineAmount)));
    if (showCost) {
      tr.append(el('td', {}, l.cost === null ? '-' : lkr(l.cost)), el('td', {}, l.cost === null ? '-' : lkr(l.lineAmount - l.cost * l.qty)));
    }
    return tr;
  });

  const cards = [
    el('div', { class: 'card' }, el('h2', {}, g.billNo), actions,
      el('div', { class: 'grid' },
        kv('Status', statusBadge(g.status)), kv('Payment', g.status === 'Approved' ? payBadge(g.payStatus) : '-'),
        kv('Date', g.date), kv('Customer', g.customerName), kv('Salesman', g.salesmanName), kv('Sold from', g.storeName),
        kv('Approved by', g.approvedBy), kv('Reject reason', g.rejectReason), kv('Remarks', g.remarks))),
    el('div', { class: 'card' }, el('h2', {}, 'Items'),
      el('div', { class: 'scroll' }, el('table', {}, el('thead', {}, el('tr', {}, heads.map(h => el('th', {}, h)))), el('tbody', {}, lineRows)))),
    el('div', { class: 'card' }, el('h2', {}, 'Totals (LKR)'),
      el('div', { class: 'grid' }, stat('Gross total', g.gross), stat('Total discount', g.totalDiscount), stat('Net amount', g.net),
        g.status === 'Approved' ? stat('Paid', g.paid) : stat('Received at billing', g.receivedNow),
        g.status === 'Approved' ? stat('Balance due', balance) : stat('Will be on credit', Math.max(g.net - g.receivedNow, 0))))
  ];

  if (j.payments.length) {
    cards.push(el('div', { class: 'card' }, el('h2', {}, 'Payments received'),
      el('div', { class: 'scroll' }, el('table', {},
        el('thead', {}, el('tr', {}, ['Receipt', 'Date', 'Method', 'Amount (LKR)', 'Recorded by', 'Remarks'].map(h => el('th', {}, h)))),
        el('tbody', {}, j.payments.map(p => el('tr', {}, el('td', {}, p.id), el('td', {}, p.date), el('td', {}, p.method),
          el('td', {}, lkr(p.amount)), el('td', {}, p.by), el('td', {}, p.remarks))))))));
  }

  if (canReceive) {
    const amt = el('input', { type: 'number', min: '0', step: 'any', value: String(balance) });
    const method = el('select', {}, ['Cash', 'Bank', 'Cheque'].map(m => el('option', { value: m }, m)));
    const rem = el('input', { type: 'text' });
    const msg = el('div', { class: 'err' });
    const btn = el('button', { type: 'button' }, 'Record payment');
    btn.addEventListener('click', () => busy(btn, async () => {
      msg.textContent = '';
      const r = await api('saleReceive', { billNo: g.billNo, amount: amt.value, method: method.value, remarks: rem.value });
      if (!r.ok) { msg.textContent = r.error; return; }
      showSale(root, g.billNo);
    }));
    cards.push(el('div', { class: 'card' }, el('h2', {}, 'Record a payment'),
      el('div', { class: 'grid' }, field('Amount received (LKR)', amt), field('Method', method), field('Remarks', rem)), msg,
      el('div', { style: 'margin-top:8px' }, btn)));
  }
  root.replaceChildren(...cards);
}

async function renderSaleForm(root, existing) {
  root.replaceChildren(el('div', { class: 'card muted' }, 'Loading...'));
  const res = await Promise.all([api('masterList', { master: 'customers' }), api('saleStock', {})]);
  const bad = res.find(x => !x.ok);
  if (bad) { root.replaceChildren(el('div', { class: 'card err' }, bad.error)); return; }
  const customers = res[0].rows;
  const stores = res[1].stores;
  const stockRows = res[1].rows;
  const back = () => (existing ? showSale(root, existing.sale.billNo) : renderSales(root));

  if (!customers.length || !stores.length) {
    root.replaceChildren(el('div', { class: 'card' }, el('div', { class: 'err' }, 'There must be at least one customer and one Store location first. Ask Accounts or a manager.'),
      el('button', { class: 'sec', type: 'button', onclick: back }, 'Back')));
    return;
  }

  const g = existing ? existing.sale : {};
  const num = v => el('input', { type: 'number', min: '0', step: 'any', style: 'min-width:90px', value: (v === undefined || v === null || v === 0) ? '' : String(v) });
  const n = v => Number(v) || 0;

  const fDate = el('input', { type: 'date' }); fDate.value = g.date || todayStr();
  const fCust = el('select', {}, [el('option', { value: '' }, 'Select customer')].concat(customers.map(r => el('option', { value: r.id }, r.values['Name']))));
  fCust.value = g.customerId || '';
  const fStore = el('select', {}, [el('option', { value: '' }, 'Select store')].concat(stores.map(s => el('option', { value: s.id }, s.name))));
  fStore.value = g.storeId || (stores.length === 1 ? stores[0].id : '');
  const fRem = el('input', { type: 'text' }); fRem.value = g.remarks || '';
  const fDisc = num(g.billDiscount), fRecv = num(g.receivedNow);

  const priceOf = {};
  stockRows.forEach(r => { priceOf[r.storeId + '|' + r.itemId] = r.price; });

  function itemOpts() {
    return [el('option', { value: '' }, fStore.value ? 'Select item' : 'Select store first')].concat(
      stockRows.filter(r => r.storeId === fStore.value).map(r =>
        el('option', { value: r.itemId }, r.itemName + ' (' + r.form + ') - ' + lkr(r.qty) + ' kg - ' + lkr(r.price) + ' per kg')));
  }

  const lineRows = [];
  const tbody = el('tbody', {});
  const totals = el('div', { class: 'grid' });
  const stat = (label, v) => el('div', {}, el('div', { class: 'muted', style: 'font-size:12px' }, label), el('div', { style: 'font-size:18px;font-weight:600' }, lkr(v)));

  function recalc() {
    const ls = lineRows.map(r => ({ qty: n(r.qty.value), rate: priceOf[fStore.value + '|' + r.sel.value] || 0, disc: n(r.disc.value) }));
    const c = grCalc(ls, n(fDisc.value), 0);
    ls.forEach((l, i) => { lineRows[i].rate.textContent = lkr(l.rate); lineRows[i].amt.textContent = lkr(l.net); });
    totals.replaceChildren(stat('Gross total', c.gross), stat('Total discount', c.totalDisc), stat('Net amount', c.net),
      stat('Received now', n(fRecv.value)), stat('On credit', Math.max(c.net - n(fRecv.value), 0)));
  }
  function refreshItems() {
    lineRows.forEach(r => { const cur = r.sel.value; r.sel.replaceChildren(...itemOpts()); r.sel.value = cur; });
    recalc();
  }
  function addLine(d) {
    d = d || {};
    const sel = el('select', { style: 'min-width:240px' }, itemOpts()); sel.value = d.itemId || '';
    const r = { sel: sel, qty: num(d.qty), disc: num(d.lineDiscount), rate: el('span', {}, '0.00'), amt: el('span', {}, '0.00'),
                rem: el('input', { type: 'text', placeholder: 'Remarks', style: 'min-width:120px' }) };
    r.rem.value = d.remarks || '';
    const del = el('button', { class: 'danger', type: 'button' }, 'X');
    const tr = el('tr', {}, el('td', {}, r.sel), el('td', {}, r.qty), el('td', {}, r.rate), el('td', {}, r.disc), el('td', {}, r.amt), el('td', {}, r.rem), el('td', {}, del));
    del.addEventListener('click', () => {
      if (lineRows.length === 1) return;
      lineRows.splice(lineRows.indexOf(r), 1); tr.remove(); recalc();
    });
    [r.sel, r.qty, r.disc].forEach(i => i.addEventListener('input', recalc));
    lineRows.push(r); tbody.append(tr); recalc();
  }
  fStore.addEventListener('change', refreshItems);
  [fDisc, fRecv].forEach(i => i.addEventListener('input', recalc));
  (existing && existing.lines.length ? existing.lines : [{}]).forEach(addLine);

  const msg = el('div', { class: 'err' });
  const submit = el('button', { type: 'button' }, existing ? 'Save and resubmit' : 'Submit for approval');
  submit.addEventListener('click', () => busy(submit, async () => {
    msg.textContent = '';
    const r = await api('saleSave', {
      billNo: g.billNo || '',
      header: { date: fDate.value, customerId: fCust.value, storeId: fStore.value, remarks: fRem.value,
                billDiscount: fDisc.value, receivedNow: fRecv.value },
      lines: lineRows.map(x => ({ itemId: x.sel.value, qty: x.qty.value, lineDiscount: x.disc.value, remarks: x.rem.value }))
    });
    if (!r.ok) { msg.textContent = r.error; return; }
    showSale(root, r.billNo);
  }));

  root.replaceChildren(
    el('div', { class: 'card' }, el('h2', {}, existing ? 'Edit ' + g.billNo : 'New Sales Bill'),
      el('div', { class: 'grid' }, field('Date', fDate), field('Customer', fCust), field('Sell from (store)', fStore), field('Remarks', fRem))),
    el('div', { class: 'card' }, el('h2', {}, 'Items'),
      el('div', { class: 'scroll' }, el('table', { style: 'min-width:820px' },
        el('thead', {}, el('tr', {}, ['Item', 'Qty (kg)', 'Rate (LKR)', 'Line discount', 'Line amount', 'Remarks', ''].map(h => el('th', {}, h)))), tbody)),
      el('div', { style: 'margin-top:10px' }, el('button', { class: 'sec', type: 'button', onclick: () => addLine() }, '+ Add line')),
      el('div', { class: 'muted', style: 'margin-top:10px;font-size:13px' }, 'The rate comes from the price list and cannot be changed here.')),
    el('div', { class: 'card' }, el('h2', {}, 'Discount and payment (LKR)'),
      el('div', { class: 'grid' }, field('Total discount (spread over all lines)', fDisc), field('Cash received now', fRecv)),
      el('div', { style: 'margin-top:14px' }, totals)),
    el('div', { class: 'card' }, msg, el('div', { class: 'actions' }, submit, el('button', { class: 'sec', type: 'button', onclick: back }, 'Cancel'))));
}

/* ===== Targets ===== */
function progressBar(pct) {
  const color = pct >= 100 ? 'var(--ok)' : (pct >= 50 ? '#f9ab00' : 'var(--danger)');
  return el('div', { style: 'min-width:140px;background:var(--border);border-radius:99px;height:12px;overflow:hidden' },
    el('div', { style: 'height:100%;width:' + Math.min(Math.max(pct, 0), 100) + '%;background:' + color }));
}

function targetCard(month, r) {
  const body = r.target > 0
    ? [progressBar(r.pct),
       el('div', { style: 'margin-top:6px' }, el('strong', {}, r.pct.toFixed(0) + '%'),
         el('span', { class: 'muted' }, '  ' + lkr(r.achieved) + ' of ' + lkr(r.target) + ' LKR'))]
    : [el('div', { class: 'muted' }, 'No target set for this month.')];
  return el('div', { class: 'card' }, el('h2', {}, 'My target - ' + month), ...body);
}

async function renderTargets(root, month) {
  month = month || todayStr().slice(0, 7);
  root.replaceChildren(el('div', { class: 'card muted' }, 'Loading...'));
  const j = await api('hrTargetList', { month: month });
  if (!j.ok) { root.replaceChildren(el('div', { class: 'card err' }, j.error)); return; }
  const canSet = session.role === 'IT';

  const fMonth = el('input', { type: 'month', style: 'max-width:200px' }); fMonth.value = month;
  fMonth.addEventListener('change', () => { if (fMonth.value) renderTargets(root, fMonth.value); });
  const msg = el('div', { class: 'err' });

  const rows = j.rows.map(r => {
    const tr = el('tr', {}, el('td', {}, r.name),
      el('td', {}, r.target > 0 ? lkr(r.target) : 'Not set'), el('td', {}, lkr(r.achieved)),
      el('td', {}, el('div', { style: 'display:flex;align-items:center;gap:8px' }, progressBar(r.pct), el('strong', {}, r.target > 0 ? r.pct.toFixed(0) + '%' : '-'))));
    if (canSet) {
      const amt = el('input', { type: 'number', min: '0', step: 'any', style: 'min-width:120px', placeholder: 'New target', value: r.target > 0 ? String(r.target) : '' });
      const save = el('button', { class: 'sec', type: 'button' }, 'Save');
      save.addEventListener('click', () => busy(save, async () => {
        msg.textContent = '';
        const res = await api('hrTargetSave', { month: month, salesman: r.salesman, amount: amt.value });
        if (!res.ok) { msg.textContent = res.error; return; }
        renderTargets(root, month);
      }));
      tr.append(el('td', {}, el('div', { class: 'actions' }, amt, save)));
    }
    return tr;
  });
  if (!rows.length) rows.push(el('tr', {}, el('td', { colspan: '5', class: 'muted' }, 'No salesmen yet. Create a user with the SALES role first.')));

  const top = el('div', { class: 'actions', style: 'margin-bottom:10px;align-items:center' }, fMonth);
  if (canSet) {
    const copy = el('button', { class: 'sec', type: 'button' }, 'Copy from previous month');
    copy.addEventListener('click', () => busy(copy, async () => {
      const res = await api('hrTargetCopy', { month: month });
      if (!res.ok) { msg.textContent = res.error; return; }
      renderTargets(root, month);
    }));
    top.append(copy);
  }
  const heads = ['Salesman', 'Target (LKR)', 'Achieved (LKR)', 'Progress'];
  if (canSet) heads.push('Set target');
  root.replaceChildren(el('div', { class: 'card' }, el('h2', {}, 'Salesman targets'), top, msg,
    el('div', { class: 'scroll' }, el('table', {}, el('thead', {}, el('tr', {}, heads.map(h => el('th', {}, h)))), el('tbody', {}, rows))),
    el('div', { class: 'muted', style: 'margin-top:10px;font-size:13px' },
      'Achieved = approved sales bills of the month. Green: target reached. Yellow: 50% or more. Red: below 50%.')));
}

/* ===== Salary ===== */
async function renderSalary(root, month) {
  month = month || todayStr().slice(0, 7);
  root.replaceChildren(el('div', { class: 'card muted' }, 'Loading...'));
  const j = await api('hrSalaryList', { month: month });
  if (!j.ok) { root.replaceChildren(el('div', { class: 'card err' }, j.error)); return; }
  const canPay = session.role === 'ACCOUNTS';
  const canUndo = session.role === 'IT';

  const fMonth = el('input', { type: 'month', style: 'max-width:200px' }); fMonth.value = month;
  fMonth.addEventListener('change', () => { if (fMonth.value) renderSalary(root, fMonth.value); });
  const method = el('select', { style: 'max-width:140px' }, ['Cash', 'Bank', 'Cheque'].map(m => el('option', { value: m }, m)));
  const msg = el('div', { class: 'err' });

  const rows = j.rows.map(r => {
    const status = r.paid
      ? el('span', { style: 'color:var(--ok);font-weight:600' }, '\u2713 Paid ' + r.paidDate)
      : el('span', { style: 'color:var(--danger)' }, 'Unpaid');
    const tr = el('tr', {}, el('td', {}, r.name), el('td', {}, r.group), el('td', {}, r.position), el('td', {}, lkr(r.salary)), el('td', {}, status));
    const acts = el('div', { class: 'actions' });
    if (!r.paid && canPay) {
      const b = el('button', { type: 'button' }, 'Mark paid');
      b.addEventListener('click', () => busy(b, async () => {
        if (!confirm('Mark ' + r.name + ' as paid (' + lkr(r.salary) + ' LKR, ' + method.value + ') for ' + month + '?')) return;
        const res = await api('hrSalaryPay', { month: month, staffId: r.staffId, method: method.value });
        res.ok ? renderSalary(root, month) : (msg.textContent = res.error);
      }));
      acts.append(b);
    }
    if (r.paid && canUndo) {
      const b = el('button', { class: 'danger', type: 'button' }, 'Undo');
      b.addEventListener('click', async () => {
        const reason = prompt('Reason for undoing this payment:');
        if (!reason) return;
        const res = await api('hrSalaryUnpay', { month: month, staffId: r.staffId, reason: reason });
        res.ok ? renderSalary(root, month) : (msg.textContent = res.error);
      });
      acts.append(b);
    }
    tr.append(el('td', {}, acts));
    return tr;
  });
  if (!rows.length) rows.push(el('tr', {}, el('td', { colspan: '6', class: 'muted' }, 'No staff added yet.')));

  const total = j.rows.reduce((s, r) => s + r.salary, 0);
  const paid = j.rows.filter(r => r.paid).reduce((s, r) => s + r.salary, 0);
  const stat = (label, v) => el('div', {}, el('div', { class: 'muted', style: 'font-size:12px' }, label), el('div', { style: 'font-size:18px;font-weight:600' }, lkr(v)));

  const top = el('div', { class: 'actions', style: 'margin-bottom:10px;align-items:center' }, fMonth);
  if (canPay) top.append(el('span', { class: 'muted' }, 'Paid by:'), method);

  root.replaceChildren(el('div', { class: 'card' }, el('h2', {}, 'Monthly salary'), top,
    el('div', { class: 'grid', style: 'margin-bottom:12px' }, stat('Total salary', total), stat('Paid', paid), stat('Unpaid', total - paid)),
    msg,
    el('div', { class: 'scroll' }, el('table', {},
      el('thead', {}, el('tr', {}, ['Name', 'Group', 'Position', 'Salary (LKR)', 'Status', ''].map(h => el('th', {}, h)))), el('tbody', {}, rows)))));
}
