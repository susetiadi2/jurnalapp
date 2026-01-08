const API_URL = 'https://script.google.com/macros/s/AKfycbxAuaeI8BC3HfNlkKdn84P4rYIGMcPMmuh0trOBza58fQ0GMTAVXpMDmxHdCVUP-5pvFQ/exec'; // <-- ganti

// helper call
async function api(action, payload={}, token='') {
  const body = JSON.stringify({ action, payload, token });
  const res = await fetch(API_URL, { method: 'POST', headers: {'Content-Type':'application/json'}, body });
  const j = await res.json();
  if (!j.success) throw new Error(j.error || 'API error');
  return j.data;
}

// simple router and render
const app = document.getElementById('app');

function setUser(user, token) {
  if (token) localStorage.setItem('sjm_token', token);
  if (user) localStorage.setItem('sjm_user', JSON.stringify(user));
  if (!user) { localStorage.removeItem('sjm_user'); localStorage.removeItem('sjm_token'); }
}

function getToken(){ return localStorage.getItem('sjm_token') || ''; }
function getUser(){ return JSON.parse(localStorage.getItem('sjm_user') || 'null'); }

function renderLogin() {
  app.innerHTML = `
    <div class="max-w-md mx-auto mt-12 bg-white p-6 rounded shadow">
      <h1 class="text-xl font-semibold mb-4">Login - Jurnal Mengajar</h1>
      <form id="loginForm" class="space-y-3">
        <input id="email" class="w-full p-2 border rounded" placeholder="Email" />
        <input id="password" type="password" class="w-full p-2 border rounded" placeholder="Password" />
        <button class="w-full py-2 bg-blue-600 text-white rounded">Masuk</button>
      </form>
    </div>`;
  document.getElementById('loginForm').onsubmit = async (e) => {
    e.preventDefault();
    const email = document.getElementById('email').value.trim();
    const password = document.getElementById('password').value.trim();
    try {
      const data = await api('login', { email, password });
      setUser(data.user, data.token);
      routeToRole(data.user.role);
    } catch (err) {
      alert(err.message);
    }
  };
}

function routeToRole(role) {
  if (role === 'teacher') renderTeacherDashboard();
  else if (role === 'admin') renderAdminDashboard();
  else renderSupervisorDashboard();
}

function topbar() {
  const user = getUser();
  return `<div class="flex items-center justify-between mb-4">
    <div class="text-sm text-gray-700">Halo, <b>${user?.name || ''}</b></div>
    <div>
      <button id="btnLogout" class="text-sm px-3 py-1 bg-red-500 text-white rounded">Logout</button>
    </div>
  </div>`;
}

async function renderTeacherDashboard() {
  const token = getToken();
  app.innerHTML = `<div class="mt-4">${topbar()}<div id="content"></div></div>`;
  document.getElementById('btnLogout').onclick = async () => { await api('logout',{},token); setUser(null); renderLogin(); };

  // load journals (last 7 days)
  const from = new Date(Date.now() - 6*24*3600*1000).toISOString().slice(0,10);
  const journals = await api('getJournals', { from }, token);
  const totalWeek = journals.length;
  const hours = journals.reduce((s,j)=> s + Number(j.hours || 0), 0);
  const completion = 0; // optional compute expected

  document.getElementById('content').innerHTML = `
    <div class="grid grid-cols-1 gap-3">
      <div class="p-3 bg-white rounded shadow">
        <div class="flex justify-between items-center">
          <div>
            <div class="text-sm text-gray-500">Jurnal minggu ini</div>
            <div class="text-2xl font-bold">${totalWeek}</div>
          </div>
          <div>
            <button id="btnAdd" class="px-3 py-2 bg-green-600 text-white rounded">+ Tambah Jurnal</button>
          </div>
        </div>
        <div class="mt-3 text-sm text-gray-600">Jam mengajar total: <b>${hours}</b></div>
      </div>

      <div id="history" class="p-3 bg-white rounded shadow">
        <h3 class="font-semibold mb-2">Riwayat (7 hari terakhir)</h3>
        ${journals.length === 0 ? '<div class="text-sm text-gray-500">Belum ada jurnal</div>' : '<div id="list"></div>'}
      </div>
    </div>
  `;
  document.getElementById('btnAdd').onclick = () => renderJournalForm();

  if (journals.length) {
    const list = document.getElementById('list');
    list.innerHTML = journals.map(j => `
      <div class="border-b py-2">
        <div class="text-sm">${j.date} — <b>${j.class}</b> — ${j.subject} (${j.hours} jam)</div>
        <div class="text-xs text-gray-600 mt-1">Tujuan: ${j.objectives}</div>
        <div class="text-xs text-gray-600 mt-1">Kegiatan: ${j.activity}</div>
      </div>
    `).join('');
  }
}

function renderJournalForm(existing) {
  const token = getToken();
  app.innerHTML = `<div class="mt-4">${topbar()}<div id="content"></div></div>`;
  document.getElementById('btnLogout').onclick = async () => { await api('logout',{},token); setUser(null); renderLogin(); };
  const e = existing || { date: new Date().toISOString().slice(0,10), class:'', subject:'', hours:1, objectives:'', activity:'' };
  document.getElementById('content').innerHTML = `
    <div class="p-4 bg-white rounded shadow max-w-md mx-auto">
      <h3 class="font-semibold mb-2">Form Jurnal</h3>
      <form id="frm" class="space-y-2">
        <input name="date" value="${e.date}" class="w-full p-2 border rounded" type="date" required />
        <input name="class" value="${e.class}" placeholder="Kelas" class="w-full p-2 border rounded" required />
        <input name="subject" value="${e.subject}" placeholder="Mata Pelajaran" class="w-full p-2 border rounded" required />
        <input name="hours" value="${e.hours}" type="number" step="0.5" min="0.5" class="w-full p-2 border rounded" required />
        <textarea name="objectives" placeholder="Tujuan pembelajaran" class="w-full p-2 border rounded">${e.objectives}</textarea>
        <textarea name="activity" placeholder="Deskripsi kegiatan" class="w-full p-2 border rounded">${e.activity}</textarea>
        <div class="flex gap-2">
          <button class="px-3 py-2 bg-blue-600 text-white rounded">Simpan</button>
          <button id="btnBack" type="button" class="px-3 py-2 bg-gray-300 rounded">Kembali</button>
        </div>
      </form>
    </div>
  `;
  document.getElementById('btnBack').onclick = () => renderTeacherDashboard();
  document.getElementById('frm').onsubmit = async (ev) => {
    ev.preventDefault();
    const fd = new FormData(ev.target);
    const payload = {
      date: fd.get('date'),
      class: fd.get('class'),
      subject: fd.get('subject'),
      hours: fd.get('hours'),
      objectives: fd.get('objectives'),
      activity: fd.get('activity')
    };
    try {
      await api('addJournal', payload, token);
      alert('Jurnal disimpan');
      renderTeacherDashboard();
    } catch (err) {
      alert(err.message);
    }
  };
}

async function renderAdminDashboard() {
  const token = getToken();
  app.innerHTML = `<div class="mt-4">${topbar()}<div id="content" class="space-y-4"></div></div>`;
  document.getElementById('btnLogout').onclick = async () => { await api('logout',{},token); setUser(null); renderLogin(); };
  const journals = await api('getJournals', {}, token);
  const content = document.getElementById('content');
  content.innerHTML = `
    <div class="p-3 bg-white rounded shadow">
      <div class="flex justify-between items-center">
        <div><h3 class="font-semibold">Semua Jurnal</h3><div class="text-sm text-gray-500">${journals.length} entri</div></div>
        <div><button id="export" class="px-3 py-2 bg-green-600 text-white rounded">Export CSV</button></div>
      </div>
      <div class="mt-3 text-xs" id="table"></div>
    </div>
  `;
  document.getElementById('export').onclick = async () => {
    try {
      const csv = await api('exportCsv', {}, token);
      // download csv
      const blob = new Blob([csv], { type: 'text/csv' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href = url; a.download = 'recap_journals.csv'; a.click();
      URL.revokeObjectURL(url);
    } catch (err) { alert(err.message); }
  };
  document.getElementById('table').innerHTML = journals.slice(0,100).map(j => `
    <div class="border-b py-2">
      <div class="text-sm">${j.date} — <b>${j.teacher_name}</b> — ${j.class} — ${j.subject} (${j.hours} jam)</div>
      <div class="text-xs text-gray-600">Tujuan: ${j.objectives}</div>
    </div>
  `).join('');
}

async function renderSupervisorDashboard() {
  const token = getToken();
  app.innerHTML = `<div class="mt-4">${topbar()}<div id="content"></div></div>`;
  document.getElementById('btnLogout').onclick = async () => { await api('logout',{},token); setUser(null); renderLogin(); };
  const stats = await api('getStats', {}, token);
  document.getElementById('content').innerHTML = `
    <div class="grid grid-cols-1 gap-3">
      <div class="p-3 bg-white rounded shadow">
        <div class="text-sm text-gray-500">Total guru aktif</div>
        <div class="text-2xl font-bold">${stats.totalTeachers}</div>
      </div>
      <div class="p-3 bg-white rounded shadow">
        <div class="text-sm text-gray-500">Kelengkapan (7 hari)</div>
        <div class="text-2xl font-bold">${stats.completion}%</div>
      </div>
      <div class="p-3 bg-white rounded shadow">
        <h3 class="font-semibold">Trend 14 hari</h3>
        <div class="text-xs text-gray-600 mt-1">${stats.trend.map(t => `${t.date}: ${t.count}`).join(' | ')}</div>
      </div>
    </div>
  `;
}

/* init */
(function init(){
  const user = getUser();
  if (!user) renderLogin();
  else routeToRole(user.role);
})();
