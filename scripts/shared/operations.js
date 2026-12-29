import { auth, db, isFirebaseConfigComplete } from './firebase.js';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import 'maplibre-gl/dist/maplibre-gl.css';
import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  where,
} from 'firebase/firestore';

const SAMPLE_VERSION = 2;
const SAMPLE_ROOT = 'sampleOperations';
const SEED_KINDS = ['incidents', 'dispatch', 'broadcasts', 'centres', 'staff', 'supplies', 'accounts', 'roads'];
const ROUTES = [
  ['dashboard', 'Overview', 'dashboard.html'],
  ['map', 'Operations map', 'map.html'],
  ['verification', 'Incident review', 'verification.html'],
  ['dispatch', 'Rescue dispatch', 'dispatch.html'],
  ['broadcast', 'Broadcasts', 'broadcast.html'],
  ['pps', 'Relief centres & staff', 'pps.html'],
  ['analytics', 'Analytics', 'analytics.html'],
  ['audit', 'Audit history', 'audit.html'],
  ['users', 'User directory', 'users.html'],
  ['jkr', 'JKR road updates', 'jkr.html'],
  ['staff', 'Relief staff', 'staff.html'],
];

const FIELDS = {
  incidents: [
    ['title', 'Report title', 'text', true],
    ['status', 'Review status', 'text', true],
    ['priority', 'Priority', 'text', false],
    ['location', 'Location', 'text', true],
    ['people', 'People affected', 'number', false],
    ['description', 'Description', 'textarea', false],
    ['lat', 'Latitude (approx.)', 'number', false],
    ['lng', 'Longitude (approx.)', 'number', false],
  ],
  dispatch: [
    ['title', 'Mission', 'text', true],
    ['status', 'Mission status', 'text', true],
    ['priority', 'Priority', 'text', false],
    ['location', 'Location', 'text', true],
    ['team', 'Assigned team', 'text', false],
    ['description', 'Notes', 'textarea', false],
  ],
  broadcasts: [
    ['title', 'Broadcast title', 'text', true],
    ['status', 'Broadcast status', 'text', true],
    ['priority', 'Severity', 'text', false],
    ['location', 'Area', 'text', false],
    ['message', 'Message', 'textarea', true],
  ],
  centres: [
    ['title', 'Centre name', 'text', true],
    ['status', 'Admission status', 'text', true],
    ['location', 'Location', 'text', true],
    ['occupancy', 'Occupancy', 'number', false],
    ['capacity', 'Capacity', 'number', false],
    ['lat', 'Latitude (approx.)', 'number', false],
    ['lng', 'Longitude (approx.)', 'number', false],
  ],
  staff: [
    ['title', 'Staff name', 'text', true],
    ['status', 'Duty status', 'text', true],
    ['location', 'Base / area', 'text', false],
    ['team', 'Team', 'text', false],
    ['phone', 'Phone (fictional)', 'text', false],
  ],
  supplies: [
    ['title', 'Supply item', 'text', true],
    ['status', 'Stock status', 'text', true],
    ['location', 'Stored at', 'text', false],
    ['quantity', 'Quantity', 'number', false],
    ['description', 'Notes', 'textarea', false],
  ],
  accounts: [
    ['title', 'Display name', 'text', true],
    ['status', 'Directory status', 'text', true],
    ['location', 'Role / area', 'text', false],
    ['description', 'Fictional account note', 'textarea', false],
  ],
  roads: [
    ['title', 'Road or route name', 'text', true],
    ['status', 'Road status', 'text', true],
    ['priority', 'Severity', 'text', false],
    ['location', 'Area / nearby landmark', 'text', true],
    ['description', 'Condition and update notes', 'textarea', false],
    ['lat', 'Latitude (approx.)', 'number', false],
    ['lng', 'Longitude (approx.)', 'number', false],
  ],
};

const SAMPLE_RECORDS = {
  incidents: [
    { title: 'Practice report A', status: 'Needs review', priority: 'Moderate', location: 'Shah Alam training area', people: 2, description: 'Fictional exercise entry for testing the review workflow.', lat: 3.0738, lng: 101.5183 },
    { title: 'Practice report B', status: 'Reviewed', priority: 'Low', location: 'Training sector 2', people: 1, description: 'Fictional, resolved exercise report. Not an active incident.', lat: 3.0802, lng: 101.5250 },
  ],
  dispatch: [
    { title: 'Exercise mission A', status: 'Awaiting assignment', priority: 'Moderate', location: 'Shah Alam training area', team: 'Practice team 1', description: 'Fictional exercise task; no team is deployed.' },
  ],
  broadcasts: [
    { title: 'Exercise notice A', status: 'Draft', priority: 'Information', location: 'Training area only', message: 'Sample message only. This notice has not been sent to the public.' },
  ],
  centres: [
    { title: 'Practice relief centre A', status: 'Open (dummy)', location: 'Shah Alam training area', occupancy: 12, capacity: 50, lat: 3.0680, lng: 101.5130 },
  ],
  staff: [
    { title: 'Practice responder A', status: 'Available (dummy)', location: 'Training base', team: 'Practice team 1', phone: '000-000-0000' },
  ],
  supplies: [
    { title: 'Training water packs', status: 'Sample stock', location: 'Training base', quantity: 24, description: 'Fictional inventory count for interface testing.' },
  ],
  accounts: [
    { title: 'Sample Coordinator', status: 'Sample account', location: 'Training role', description: 'Fictional directory entry; this is not a Firebase login.' },
  ],
  roads: [
    { title: 'Persiaran Kayangan', status: 'Flooded (dummy)', priority: 'High', location: 'Shah Alam training area', description: 'Fictional road report for the JKR dashboard. Verify with official sources before action.', lat: 3.0640, lng: 101.5050 },
    { title: 'Jalan Kristal', status: 'Open (dummy)', priority: 'Low', location: 'Shah Alam training area', description: 'Fictional road status for interface demonstration.', lat: 3.0735, lng: 101.5190 },
  ],
};

const page = document.body.dataset.page || 'dashboard';
const config = {
  dashboard: { title: 'Operations overview', kinds: SEED_KINDS },
  map: { title: 'Operations map', kinds: ['incidents', 'centres'] },
  verification: { title: 'Incident review', kinds: ['incidents'] },
  dispatch: { title: 'Rescue dispatch', kinds: ['dispatch', 'incidents'] },
  broadcast: { title: 'Emergency broadcasts', kinds: ['broadcasts'] },
  pps: { title: 'Relief centres & staff', kinds: ['centres', 'staff', 'supplies'] },
  analytics: { title: 'Analytics & reports', kinds: SEED_KINDS },
  audit: { title: 'Audit history', kinds: ['audit'] },
  users: { title: 'User directory', kinds: ['accounts'] },
  jkr: { title: 'JKR road conditions', kinds: ['roads'] },
  staff: { title: 'Relief staff workspace', kinds: ['centres', 'supplies', 'dispatch'] },
}[page] || { title: 'Operations overview', kinds: SEED_KINDS };

const state = { data: {}, metadata: null, user: null, subscriptions: [], map: null, markers: [], mapRenderToken: 0 };
const mount = document.getElementById('appLayout');
const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[char]));
const recordCollection = kind => query(
  collection(db, SAMPLE_ROOT, kind, 'records'),
  where('isSampleData', '==', true),
);
const recordRef = (kind, id) => doc(db, SAMPLE_ROOT, kind, 'records', id);
const makeId = () => globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;

function showNotice(message, type = 'info') {
  const notice = document.getElementById('pageNotice');
  if (!notice) return;
  notice.textContent = message;
  notice.dataset.type = type;
  notice.hidden = false;
}

function showError(context, error) {
  console.error(context, error);
  showNotice(`${context}: ${error?.message || 'Unknown error'}. Check Firestore access and try again.`, 'error');
}

function renderShell() {
  const availableRoutes = page === 'jkr'
    ? [['jkr', 'Road updates', 'jkr.html']]
    : page === 'staff'
      ? [['staff', 'Staff operations', 'staff.html']]
      : ROUTES;
  const links = availableRoutes.map(([key, label, href]) =>
    `<a href="${href}"${key === page ? ' aria-current="page"' : ''}>${esc(label)}</a>`).join('');
  mount.innerHTML = `
    <header class="app-header">
      <a class="brand" href="${page === 'jkr' ? 'jkr.html' : page === 'staff' ? 'staff.html' : 'dashboard.html'}"><img class="brand-logo" src="./assets/teduh-logo.svg" alt=""><span><small>${page === 'jkr' ? 'JKR road workspace' : page === 'staff' ? 'Relief staff workspace' : 'Web operations dashboard'}</small></span></a>
      <nav aria-label="Main navigation">${links}</nav>
      <div class="header-actions">
        <button id="seedButton" class="button button-secondary" type="button">Load / Reset dummy data</button>
        <button id="signOutButton" class="button button-quiet" type="button">Sign out</button>
      </div>
    </header>
    <main>
      <div class="sample-banner"><strong>DUMMY DATA</strong><span>Records are fictional dummy data. This dashboard is not connected to a public mobile app or emergency responders.</span></div>
      <section class="page-heading"><div><p class="eyebrow">TEDUH · WEB OPERATIONS</p><h1>${esc(config.title)}</h1><p>Live Firestore listeners keep dummy records in sync across open admin pages.</p></div></section>
      <div id="pageNotice" class="notice" role="status" aria-live="polite" hidden></div>
      <div class="summary-grid" id="summaryGrid"></div>
      <section class="panel">
        <div class="panel-heading"><div><h2 id="recordsHeading">${esc(config.title)}</h2><p id="recordsHelp">Manage dummy records for this workspace section.</p></div><div class="table-tools"><input id="recordSearch" type="search" placeholder="Filter records" aria-label="Filter records"></div></div>
        <div class="table-scroll"><table><thead id="tableHead"></thead><tbody id="recordRows"></tbody></table></div>
      </section>
      <section class="panel" id="mapPanel" hidden><div class="panel-heading"><div><h2>Operations map</h2><p>Fictional dummy markers only. Routes, live GPS, and road hazard feeds are not connected.</p></div></div><div id="sampleMap" class="sample-map" aria-label="Map showing fictional dummy incidents and relief centres"></div></section>
      <section class="panel" id="formPanel"><div class="panel-heading"><div><h2 id="formHeading">Add a dummy record</h2><p>Changes are saved to the restricted <code>${SAMPLE_ROOT}</code> Firestore workspace.</p></div></div><form id="recordForm"><input type="hidden" name="recordId"><label class="form-field"><span>Record type</span><select name="kind" id="recordKind"></select></label><div id="formFields" class="form-grid"></div><div class="form-actions"><button class="button button-primary" type="submit">Save record</button><button class="button button-quiet" id="cancelEdit" type="button" hidden>Cancel edit</button></div></form></section>
      <footer>Changes stay in the <code>${SAMPLE_ROOT}</code> Firestore dummy-data workspace. Broadcasts and dispatch entries are not sent to real people or teams.</footer>
    </main>`;
  document.getElementById('seedButton').addEventListener('click', seedOrReset);
  if (page === 'jkr' || page === 'staff') document.getElementById('seedButton').hidden = true;
  document.getElementById('signOutButton').addEventListener('click', async () => {
    try { await signOut(auth); location.replace('index.html'); }
    catch (error) { showError('Sign out failed', error); }
  });
  document.getElementById('recordKind').addEventListener('change', updateFormFields);
  document.getElementById('recordSearch').addEventListener('input', renderRecords);
  document.getElementById('recordForm').addEventListener('submit', saveRecord);
  document.getElementById('cancelEdit').addEventListener('click', resetForm);
  if (page === 'audit') {
    document.getElementById('recordsHelp').textContent = 'Entries are appended when a dummy record is added, changed, or removed.';
    document.getElementById('formPanel').hidden = true;
  }
  const kindSelect = document.getElementById('recordKind');
  kindSelect.innerHTML = config.kinds.filter(kind => kind !== 'audit')
    .map(kind => `<option value="${kind}">${esc(kindLabel(kind))}</option>`).join('');
  updateFormFields();
}

function kindLabel(kind) {
  return ({ incidents: 'Incident report', dispatch: 'Dispatch mission', broadcasts: 'Broadcast', centres: 'Relief centre', staff: 'Staff sample', supplies: 'Supply item', accounts: 'Directory entry', audit: 'Audit entry' })[kind] || kind;
}

function updateFormFields(record = {}) {
  const kind = document.getElementById('recordKind').value;
  const fields = FIELDS[kind] || [];
  document.getElementById('formFields').innerHTML = fields.map(([name, label, type, required]) => {
    const value = record[name] ?? '';
    const textLimits = { title: 120, status: 60, priority: 40, location: 120, team: 120, phone: 40 };
    const numericLimits = {
      people: [0, 100000], occupancy: [0, 100000], capacity: [0, 100000],
      quantity: [0, 100000], lat: [-90, 90], lng: [-180, 180],
    };
    const limit = numericLimits[name];
    const control = type === 'textarea'
      ? `<textarea name="${name}" maxlength="${name === 'message' ? 500 : 600}" ${required ? 'required' : ''}>${esc(value)}</textarea>`
      : `<input name="${name}" type="${type}" value="${esc(value)}" ${required ? 'required' : ''} ${type === 'number' ? `step="any" min="${limit[0]}" max="${limit[1]}"` : ''} ${type === 'text' ? `maxlength="${textLimits[name] || 120}"` : ''}>`;
    return `<label class="form-field"><span>${esc(label)}${required ? ' *' : ''}</span>${control}</label>`;
  }).join('');
}

function kindForRecord(record) {
  return record.kind || 'audit';
}

function getVisibleRecords() {
  return config.kinds.flatMap(kind => state.data[kind] || []);
}

function renderSummaries() {
  const incidents = state.data.incidents || [];
  const missions = state.data.dispatch || [];
  const pending = incidents.filter(record => !/verified|reviewed|resolved|closed/i.test(record.status || '')).length;
  const completed = missions.filter(record => /complete|closed|resolved/i.test(record.status || '')).length;
  const centres = state.data.centres || [];
  const occupancy = centres.reduce((sum, record) => sum + (Number(record.occupancy) || 0), 0);
  const values = [
    ['Reports awaiting review', pending],
    ['People at dummy centres', occupancy],
    ['Completed dummy rescues', completed],
    ['Dummy relief centres', centres.length],
  ];
  if (page === 'jkr') {
    const roads = state.data.roads || [];
    values.splice(0, values.length,
      ['Roads marked closed', roads.filter(record => /closed|blocked/i.test(record.status || '')).length],
      ['Flood reports', roads.filter(record => /flood/i.test(record.status || '')).length],
      ['Road records', roads.length],
      ['Training updates', roads.filter(record => record.isSampleData).length],
    );
  }
  if (page === 'staff') {
    const tasks = state.data.dispatch || [];
    const openTasks = tasks.filter(record => !/complete|closed|resolved/i.test(record.status || '')).length;
    values.splice(0, values.length,
      ['Assigned sample tasks', openTasks],
      ['People at dummy centres', occupancy],
      ['Supply items', (state.data.supplies || []).length],
      ['Relief centres', centres.length],
    );
  }
  document.getElementById('summaryGrid').innerHTML = values.map(([label, value]) =>
    `<article class="summary-card"><span>${esc(label)}</span><strong>${value}</strong></article>`).join('');
  if (page === 'analytics') document.querySelector('.page-heading > div > p:last-child').textContent = 'Summary counts update from dummy records only. They do not represent live emergency activity.';
}

function renderRecords() {
  const records = getVisibleRecords();
  const query = document.getElementById('recordSearch').value.trim().toLowerCase();
  const filtered = records.filter(record => JSON.stringify(record).toLowerCase().includes(query));
  document.getElementById('tableHead').innerHTML = '<tr><th>Type</th><th>Title</th><th>Status</th><th>Location</th><th>Dummy details</th><th>Actions</th></tr>';
  document.getElementById('recordRows').innerHTML = filtered.length ? filtered.map(record => {
    const kind = kindForRecord(record);
    const details = [record.priority, record.team, record.people != null ? `${record.people} people` : '', record.quantity != null ? `Qty ${record.quantity}` : ''].filter(Boolean).join(' · ');
    const canEdit = kind !== 'audit';
    const workflowAction = kind === 'incidents' && !/verified|reviewed|resolved|closed/i.test(record.status || '')
      ? `<button class="text-button" type="button" data-workflow-status="Verified (dummy)" data-id="${esc(record.id)}" data-kind="incidents">Verify</button>`
      : kind === 'dispatch' && !/complete|closed|resolved/i.test(record.status || '')
        ? `<button class="text-button" type="button" data-workflow-status="${/en route/i.test(record.status || '') ? 'Completed (dummy)' : 'En route (dummy)'}" data-id="${esc(record.id)}" data-kind="dispatch">${/en route/i.test(record.status || '') ? 'Complete task' : 'Accept task'}</button>`
        : '';
    return `<tr><td><span class="type-pill">${esc(kindLabel(kind))}</span></td><td><strong>${esc(record.title)}</strong><small>${esc(record.id)}</small></td><td>${esc(record.status || '—')}</td><td>${esc(record.location || '—')}</td><td>${esc(details || record.description || record.message || '—')}</td><td>${canEdit ? `<div class="row-actions">${workflowAction}<button class="text-button" type="button" data-edit="${esc(record.id)}" data-kind="${esc(kind)}">Edit</button><button class="text-button danger" type="button" data-delete="${esc(record.id)}" data-kind="${esc(kind)}">Delete</button></div>` : '<span>Read only</span>'}</td></tr>`;
  }).join('') : `<tr><td colspan="6" class="empty-state">${records.length ? 'No matching records.' : 'No dummy records in Firestore yet. Use “Load / Reset dummy data” to add the fictional dummy set.'}</td></tr>`;
  document.querySelectorAll('[data-edit]').forEach(button => button.addEventListener('click', () => editRecord(button.dataset.kind, button.dataset.edit)));
  document.querySelectorAll('[data-delete]').forEach(button => button.addEventListener('click', () => removeRecord(button.dataset.kind, button.dataset.delete)));
  document.querySelectorAll('[data-workflow-status]').forEach(button => button.addEventListener('click', () => updateWorkflowStatus(button.dataset.kind, button.dataset.id, button.dataset.workflowStatus)));
  renderMap();
}

async function updateWorkflowStatus(kind, id, status) {
  const record = (state.data[kind] || []).find(item => item.id === id);
  if (!record || !confirm(`Set “${record.title}” to “${status}”? This changes dummy data only.`)) return;
  try {
    await runTransaction(db, async transaction => {
      const target = recordRef(kind, id);
      const current = await transaction.get(target);
      if (!current.exists() || current.data().isSampleData !== true) {
        throw new Error('Only dummy records can be changed from this workflow action.');
      }
      transaction.set(target, { ...current.data(), status, updatedAt: serverTimestamp() });
      const auditRef = recordRef('audit', makeId());
      transaction.set(auditRef, {
        id: auditRef.id, kind: 'audit', title: `Status updated: ${record.title}`,
        status: 'Recorded', location: record.location || '',
        description: `Changed ${kind} status to ${status}`,
        actorId: state.user.uid, isSampleData: true, sampleData: true,
        sampleSetId: 'operator-entry', createdAt: serverTimestamp(),
      });
    });
    showNotice(`Updated dummy record status to ${status}.`, 'success');
  } catch (error) {
    showError('Could not update workflow status', error);
  }
}

async function renderMap() {
  const mapPanel = document.getElementById('mapPanel');
  if (page !== 'map') return;
  const renderToken = ++state.mapRenderToken;
  mapPanel.hidden = false;
  const points = getVisibleRecords().filter(record => Number.isFinite(Number(record.lat)) && Number.isFinite(Number(record.lng)));
  const host = document.getElementById('sampleMap');
  const { Map, Marker, NavigationControl, Popup, LngLatBounds } = await import('maplibre-gl');
  if (renderToken !== state.mapRenderToken) return;
  if (!state.map) {
    host.innerHTML = '';
    state.map = new Map({
      container: host,
      center: [101.5183, 3.0738],
      zoom: 11,
      style: {
        version: 8,
        sources: {
          osm: {
            type: 'raster',
            tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
            tileSize: 256,
            attribution: '© OpenStreetMap contributors',
          },
        },
        layers: [{ id: 'osm', type: 'raster', source: 'osm' }],
      },
    });
    state.map.addControl(new NavigationControl(), 'top-right');
  }
  state.markers.forEach(marker => marker.remove());
  state.markers = points.map(record => {
    const isCentre = record.kind === 'centres';
    const marker = new Marker({ color: isCentre ? '#16866e' : '#c56b45' })
      .setLngLat([Number(record.lng), Number(record.lat)])
      .setPopup(new Popup({ offset: 18 }).setText(`${record.title || 'Prototype record'} · ${record.location || 'Training location'}`))
      .addTo(state.map);
    return marker;
  });
  if (points.length) {
    const bounds = new LngLatBounds();
    points.forEach(record => bounds.extend([Number(record.lng), Number(record.lat)]));
    state.map.fitBounds(bounds, { padding: 64, maxZoom: 13, duration: 0 });
  }
}

function watchData() {
  const kinds = page === 'jkr'
    ? new Set(['roads'])
    : page === 'staff'
      ? new Set(['centres', 'supplies', 'dispatch'])
    : new Set([...SEED_KINDS, ...config.kinds, 'audit']);
  for (const kind of kinds) {
    const stop = onSnapshot(recordCollection(kind), snapshot => {
      state.data[kind] = snapshot.docs.map(item => ({ id: item.id, ...item.data() }));
      renderSummaries();
      renderRecords();
      document.getElementById('pageNotice').hidden = true;
    }, error => showError(`Could not watch ${kind} records`, error));
    state.subscriptions.push(stop);
  }
  if (page !== 'jkr' && page !== 'staff') {
    const stopMetadata = onSnapshot(doc(db, SAMPLE_ROOT, 'metadata'), snapshot => {
      state.metadata = snapshot.exists() ? snapshot.data() : null;
      document.getElementById('seedButton').textContent = state.metadata?.sampleSetId
        ? 'Load / Reset dummy data' : 'Load dummy data';
    }, error => showError('Could not read dummy-data metadata', error));
    state.subscriptions.push(stopMetadata);
  }
}

function parseForm(form) {
  const kind = form.elements.kind.value;
  const values = {};
  for (const [name, , type] of FIELDS[kind] || []) {
    const value = form.elements[name].value.trim();
    if (!value) continue;
    values[name] = type === 'number' ? Number(value) : value;
    if (type === 'number' && !Number.isFinite(values[name])) throw new Error(`${name} must be a valid number.`);
    const bounds = { people: [0, 100000], occupancy: [0, 100000], capacity: [0, 100000], quantity: [0, 100000], lat: [-90, 90], lng: [-180, 180] }[name];
    if (bounds && (values[name] < bounds[0] || values[name] > bounds[1])) {
      throw new Error(`${name} must be between ${bounds[0]} and ${bounds[1]}.`);
    }
  }
  return { kind, values };
}

async function saveRecord(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const button = form.querySelector('[type=submit]');
  button.disabled = true;
  let saved = false;
  try {
    const { kind, values } = parseForm(form);
    const id = form.elements.recordId.value || makeId();
    const old = id ? (state.data[kind] || []).find(item => item.id === id) : null;
    const sampleSetId = old?.sampleSetId || state.metadata?.sampleSetId || 'operator-entry';
    const payload = {
      ...values, id, kind, isSampleData: true, sampleSetId,
      createdAt: old?.createdAt || serverTimestamp(), updatedAt: serverTimestamp(),
    };
    const batchRecord = recordRef(kind, id);
    await runTransaction(db, async transaction => {
      const current = await transaction.get(batchRecord);
      if (form.elements.recordId.value && !current.exists()) throw new Error('This record no longer exists. Reload the page before editing.');
      if (!form.elements.recordId.value && current.exists()) throw new Error('Record ID collision. Please submit again.');
      transaction.set(batchRecord, payload);
      const auditRef = recordRef('audit', makeId());
      transaction.set(auditRef, {
        id: auditRef.id, kind: 'audit', title: `${old ? 'Updated' : 'Added'}: ${values.title || id}`,
        status: 'Recorded', location: '', description: `${old ? 'Updated' : 'Added'} ${kind} record ${id}`,
        actorId: state.user.uid, sampleData: true, isSampleData: true,
        sampleSetId: 'operator-entry', createdAt: serverTimestamp(),
      });
    });
    saved = true;
    resetForm();
    showNotice('Dummy record saved. Connected dashboard views update automatically.', 'success');
  } catch (error) {
    showError(saved ? 'Record saved, but Firestore refresh failed' : 'Could not save record', error);
  }
  finally { button.disabled = false; }
}

function editRecord(kind, id) {
  const record = (state.data[kind] || []).find(item => item.id === id);
  if (!record) return;
  const form = document.getElementById('recordForm');
  form.elements.recordId.value = id;
  form.elements.kind.value = kind;
  updateFormFields(record);
  document.getElementById('formHeading').textContent = 'Edit dummy record';
  document.getElementById('cancelEdit').hidden = false;
  document.getElementById('formPanel').scrollIntoView({ behavior: 'smooth' });
}

function resetForm() {
  const form = document.getElementById('recordForm');
  form.reset();
  form.elements.recordId.value = '';
  document.getElementById('formHeading').textContent = 'Add a dummy record';
  document.getElementById('cancelEdit').hidden = true;
  updateFormFields();
}

async function removeRecord(kind, id) {
  const record = (state.data[kind] || []).find(item => item.id === id);
  if (!record || !confirm(`Delete the fictional dummy record “${record.title}”? This does not affect records outside the dummy workspace.`)) return;
  let deleted = false;
  try {
    await runTransaction(db, async transaction => {
      const target = recordRef(kind, id);
      const current = await transaction.get(target);
      if (!current.exists() || !current.data().isSampleData) throw new Error('The record is missing or is not marked as sample data.');
      transaction.delete(target);
      const auditRef = recordRef('audit', makeId());
      transaction.set(auditRef, {
        id: auditRef.id, kind: 'audit', title: `Deleted: ${record.title}`, status: 'Recorded',
        location: '', description: `Deleted ${kind} record ${id}`,
        actorId: state.user.uid, sampleData: true, isSampleData: true,
        sampleSetId: 'operator-entry', createdAt: serverTimestamp(),
      });
    });
    deleted = true;
    showNotice('Dummy record deleted. Connected dashboard views update automatically.', 'success');
  } catch (error) {
    showError(deleted ? 'Record deleted, but Firestore refresh failed' : 'Could not delete record', error);
  }
}

async function seedOrReset() {
  const hasSeed = Boolean(state.metadata?.sampleSetId);
  const prompt = hasSeed
    ? 'Reset the fictional dummy set? This deletes only the seed records listed in the dummy-data metadata and creates a fresh set. Other sample entries and all records outside sampleOperations are preserved.'
    : 'Load the fictional dummy set into sampleOperations? Nothing will be sent publicly or dispatched. Existing records will not be overwritten.';
  if (!confirm(prompt)) return;
  const button = document.getElementById('seedButton');
  button.disabled = true;
  let committed = false;
  try {
    const nextSetId = `sample-v${SAMPLE_VERSION}-${makeId()}`;
    const newDocs = [];
    for (const kind of SEED_KINDS) {
      for (const source of SAMPLE_RECORDS[kind] || []) {
        const id = makeId();
        newDocs.push({
          kind, id, data: {
            ...source, id, kind, isSampleData: true, sampleSetId: nextSetId,
            createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
          },
        });
      }
    }
    await runTransaction(db, async transaction => {
      const metadataRef = doc(db, SAMPLE_ROOT, 'metadata');
      const metadataSnapshot = await transaction.get(metadataRef);
      const previous = metadataSnapshot.exists() ? metadataSnapshot.data() : null;
      if (previous && (
        previous.isSampleData !== true
        || ![1, SAMPLE_VERSION].includes(previous.schemaVersion)
        || typeof previous.sampleSetId !== 'string'
        || !Array.isArray(previous.recordRefs)
      )) {
        throw new Error('The dummy-data metadata is not recognized. No existing dummy workspace data was changed.');
      }
      const previousRefs = (previous?.recordRefs || []).map(({ kind, id }) => recordRef(kind, id));
      const oldSnapshots = await Promise.all(previousRefs.map(reference => transaction.get(reference)));
      for (let index = 0; index < oldSnapshots.length; index += 1) {
        const old = oldSnapshots[index];
        const expectedSet = previous.sampleSetId;
        if (old.exists() && (old.data().isSampleData !== true || old.data().sampleSetId !== expectedSet)) {
          throw new Error('A seed record no longer matches its dummy-data metadata. Reset stopped without deleting anything.');
        }
      }
      const freshRefs = newDocs.map(({ kind, id }) => recordRef(kind, id));
      const freshSnapshots = await Promise.all(freshRefs.map(reference => transaction.get(reference)));
      if (freshSnapshots.some(snapshot => snapshot.exists())) throw new Error('A generated record ID already exists. Please try again.');
      oldSnapshots.forEach((snapshot, index) => { if (snapshot.exists()) transaction.delete(previousRefs[index]); });
      newDocs.forEach(({ kind, id, data }) => transaction.set(recordRef(kind, id), data));
      transaction.set(metadataRef, {
        schemaVersion: SAMPLE_VERSION, isSampleData: true, sampleSetId: nextSetId,
        recordRefs: newDocs.map(({ kind, id }) => ({ kind, id })),
        updatedAt: serverTimestamp(),
      });
    });
    committed = true;
    showNotice(hasSeed ? 'The dummy set was safely reset.' : 'Dummy records were loaded into the Firestore workspace.', 'success');
  } catch (error) {
    showError(committed ? 'Sample data was written, but Firestore refresh failed' : 'Sample data operation failed', error);
  }
  finally { button.disabled = false; }
}

async function start() {
  renderShell();
  if (!isFirebaseConfigComplete) {
    showNotice('Firebase is not configured. Update scripts/shared/firebase.js with your project configuration before signing in.', 'error');
    return;
  }
  try {
    await auth.authStateReady();
    const user = auth.currentUser;
    if (!user) { location.replace('index.html'); return; }
    const profileSnapshot = await getDoc(doc(db, 'users', user.uid));
    const profile = profileSnapshot.exists() ? profileSnapshot.data() : {};
    const expectedRole = page === 'jkr' ? 'jkr_officer' : page === 'staff' ? 'relief_staff' : 'super_admin';
    const authorized = profile.status === 'active'
      && (profile.role === expectedRole || ((page === 'jkr' || page === 'staff') && profile.role === 'super_admin'));
    if (!authorized) {
      showNotice(page === 'jkr'
        ? 'An active JKR officer profile is required. Super Admins can also open this workspace.'
        : page === 'staff'
          ? 'An active relief staff profile is required. Super Admins can also open this workspace.'
          : 'An active Super Admin profile is required. Sign in with an authorized account.', 'error');
      await signOut(auth);
      location.replace('index.html');
      return;
    }
    state.user = user;
    window.safeZoneAdministratorProfile = profile;
    onAuthStateChanged(auth, currentUser => { if (!currentUser) location.replace('index.html'); });
    watchData();
  } catch (error) { showError('Could not load Firestore records', error); }
}

start();
