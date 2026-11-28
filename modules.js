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
  ['items', 'suppliers', 'customers', 'locations'].forEach(k => tabs.push({ id: k, label: MASTER_UI[k].title }));

  const bar = el('div', { class: 'actions', style: 'margin-bottom:12px' });
  const body = el('div', {});

  function open(id) {
    Array.from(bar.children).forEach(b => { b.className = b.getAttribute('data-id') === id ? '' : 'sec'; });
    body.replaceChildren();
    if (id === 'users') renderUserManagement(body); else renderMaster(body, id);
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
