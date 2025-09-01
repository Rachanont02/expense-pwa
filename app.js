// Simple store
const LS_KEY = 'expenses.v1';
const CFG_KEY = 'expenses.cfg';

const $ = (id) => document.getElementById(id);
const statusEl = $('status');
const cfgStatusEl = $('cfgStatus');

const formatMoney = (n) => Number(n).toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2});

function loadCfg() {
  try {
    const cfg = JSON.parse(localStorage.getItem(CFG_KEY) || '{}');
    $('apiUrl').value = cfg.apiUrl || '';
    $('apiToken').value = cfg.apiToken || '';
    return cfg;
  } catch { return {}; }
}
function saveCfg() {
  const cfg = { apiUrl: $('apiUrl').value.trim(), apiToken: $('apiToken').value.trim() };
  localStorage.setItem(CFG_KEY, JSON.stringify(cfg));
  cfgStatusEl.textContent = 'บันทึกแล้ว';
  setTimeout(()=>cfgStatusEl.textContent='', 2000);
}
$('saveCfg').addEventListener('click', saveCfg);
const cfg = loadCfg();

function load() { return JSON.parse(localStorage.getItem(LS_KEY) || '[]'); }
function save(rows) { localStorage.setItem(LS_KEY, JSON.stringify(rows)); render(); }

function add(row) {
  const rows = load();
  rows.unshift(row);
  save(rows);
}

function removeRow(idx) {
  const rows = load();
  rows.splice(idx,1);
  save(rows);
}

function markSynced(idx, ok) {
  const rows = load();
  if (rows[idx]) {
    rows[idx].synced = ok ? 'yes' : 'error';
    save(rows);
  }
}

function render() {
  const tbody = $('tbody');
  const rows = load();
  tbody.innerHTML = '';
  rows.forEach((r, idx) => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td class="p-2">${r.category}</td>
      <td class="p-2">${r.desc}</td>
      <td class="p-2">${r.currency}</td>
      <td class="p-2">${formatMoney(r.amount)}</td>
      <td class="p-2">${r.people ? formatMoney(r.amount / r.people) : '-'}</td>
      <td class="p-2">${r.paid ? '✔' : ''}</td>
      <td class="p-2">${r.date}</td>
      <td class="p-2">${r.synced || 'local'}</td>
      <td class="p-2">
        <button class="px-2 py-1 rounded bg-rose-700" data-del="${idx}">ลบ</button>
      </td>`;
    tbody.appendChild(tr);
  });
  // bind delete
  tbody.querySelectorAll('[data-del]').forEach(btn => {
    btn.addEventListener('click', (e)=> removeRow(Number(e.target.dataset.del)));
  });
}
render();

$('expenseForm').addEventListener('submit', (e)=>{
  e.preventDefault();
  const row = {
    id: crypto.randomUUID(),
    category: $('category').value,
    desc: $('desc').value.trim(),
    currency: $('currency').value,
    amount: Number($('amount').value),
    people: Number($('people').value || 0),
    fx: Number($('fx').value || 0),
    paid: $('paid').value === 'true',
    date: $('date').value || new Date().toISOString().slice(0,10),
    synced: 'local'
  };
  if (!row.desc || !row.amount) return;
  add(row);
  e.target.reset();
  statusEl.textContent = 'เพิ่มแล้ว';
  setTimeout(()=>statusEl.textContent='',1500);
});

// Export CSV
$('exportBtn').addEventListener('click', ()=>{
  const rows = load();
  const header = ['id','category','desc','currency','amount','per_person','people','fx','paid','date'];
  const lines = [header.join(',')];
  rows.forEach(r=>{
    const per = r.people ? (r.amount / r.people) : '';
    const vals = [r.id, r.category, r.desc, r.currency, r.amount, per, r.people, r.fx, r.paid, r.date]
      .map(v => (typeof v === 'string' ? `"${v.replace(/"/g,'""')}"` : v));
    lines.push(vals.join(','));
  });
  const blob = new Blob([lines.join('\n')], {type:'text/csv'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = 'expenses.csv';
  a.click();
  URL.revokeObjectURL(url);
});

// Sync to Google Apps Script if configured
async function sync() {
  const { apiUrl, apiToken } = JSON.parse(localStorage.getItem(CFG_KEY) || '{}');
  if (!apiUrl) { statusEl.textContent = 'ยังไม่ได้ตั้งค่า API URL'; setTimeout(()=>statusEl.textContent='',2000); return; }

  const rows = load();
  for (let i=0; i<rows.length; i++) {
    const r = rows[i];
    if (r.synced === 'yes') continue;
    try {
      const res = await fetch(apiUrl, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({ token: apiToken || '', action: 'append', data: r })
      });
      if (!res.ok) throw new Error('HTTP '+res.status);
      const json = await res.json();
      if (json && json.ok) {
        markSynced(i, true);
      } else {
        markSynced(i, false);
      }
    } catch (err) {
      console.error(err);
      markSynced(i, false);
    }
  }
  statusEl.textContent = 'ซิงค์เสร็จ';
  setTimeout(()=>statusEl.textContent='',1500);
}
$('syncBtn').addEventListener('click', sync);

// Auto-sync when back online
window.addEventListener('online', () => { sync(); });
