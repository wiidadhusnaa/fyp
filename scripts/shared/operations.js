import { isSupabaseConfigured, supabase } from './supabase.js';
import { LngLatBounds, Map, Marker, NavigationControl, Popup, setWorkerUrl } from 'maplibre-gl';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import 'maplibre-gl/dist/maplibre-gl.css';
setWorkerUrl(maplibreWorkerUrl);
try {
  document.documentElement.dataset.theme = localStorage.getItem('safezone-theme') === 'light' ? 'light' : 'dark';
} catch {
  document.documentElement.dataset.theme = 'dark';
}
const DATA_KINDS = ['incidents', 'dispatch', 'broadcasts', 'centres', 'staff', 'supplies', 'accounts', 'roads', 'gauges', 'rainGauges'];
const TABLES = {
  incidents: 'reports', dispatch: 'dispatch_tasks', broadcasts: 'alerts',
  centres: 'relief_centres', staff: 'staff_directory', supplies: 'inventories',
  accounts: 'profiles', roads: 'road_conditions', gauges: 'flood_gauges', rainGauges: 'rain_gauges', audit: 'audit_logs',
};
const ROUTES = [
  ['dashboard', 'Overview', 'dashboard.html'],
  ['verification', 'Operations Control', 'verification.html'],
  ['map', 'Master Map', 'map.html'],
  ['broadcast', 'Emergency Broadcast', 'broadcast.html'],
  ['pps', 'PPS & Staff Monitor', 'pps.html'],
  ['analytics', 'Analytics', 'analytics.html'],
  ['audit', 'System Audit Logs', 'audit.html'],
  ['users', 'Users & Access', 'users.html'],
];
const ROUTE_ICONS = { dashboard: '▦', verification: '◈', map: '⌖', broadcast: '◉', pps: '⌂', analytics: '⌁', audit: '▤', users: '⚙' };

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
    ['phone', 'Phone number', 'text', false],
  ],
  supplies: [
    ['title', 'Supply item', 'text', true],
    ['status', 'Stock status', 'text', true],
    ['location', 'Stored at', 'text', false],
    ['quantity', 'Quantity', 'number', false],
    ['description', 'Notes', 'textarea', false],
  ],
  accounts: [
    ['display_name', 'Display name', 'text', false],
    ['email', 'Email address', 'text', true],
    ['role', 'Role', 'text', true],
    ['status', 'Account status', 'text', true],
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

const page = document.body.dataset.page || 'dashboard';
const config = {
  dashboard: { title: 'Operations overview', kinds: DATA_KINDS },
  map: { title: 'Live Master Map', kinds: ['incidents', 'centres', 'roads'] },
  verification: { title: 'Operations Control', kinds: ['incidents', 'dispatch'] },
  broadcast: { title: 'Emergency broadcasts', kinds: ['broadcasts'] },
  pps: { title: 'Relief centres & staff', kinds: ['centres', 'staff', 'supplies'] },
  analytics: { title: 'Analytics & reports', kinds: DATA_KINDS },
  audit: { title: 'Audit history', kinds: ['audit'] },
  users: { title: 'User directory', kinds: ['accounts'] },
}[page] || { title: 'Operations overview', kinds: DATA_KINDS };

const controlParams = new URLSearchParams(location.search);
const state = { data: {}, user: null, profile: null, channel: null, map: null, mapErrorShown: false, floodGaugeTableMissing: false, rainGaugeTableMissing: false, floodGaugeNoticeShown: false, markers: [], mapRenderToken: 0,
  selectedControlId: controlParams.get('report'), selectedControlKind: 'incidents', incidentFeedFilter: ['all', 'pending', 'active', 'resolved'].includes(controlParams.get('filter')) ? controlParams.get('filter') : 'all',
  mapQueueTab: 'incidents', selectedMapKind: 'incidents', selectedMapId: null,
  broadcastFilter: 'all', selectedBroadcastId: null, broadcastIsNew: true, broadcastPriority: 'Information', broadcastPreviewAudience: 'public', broadcastLanguage: 'BM' };
const mount = document.getElementById('appLayout');
const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[char]));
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
  showNotice(`${context}: ${error?.message || 'Unknown error'}. Check Supabase credentials and RLS policies.`, 'error');
}

function verificationLayout() {
  return `
    <section class="control-heading"><div><h1>Operations Control</h1><p>Integrated incident triage &amp; rescue dispatch · Live Supabase records</p></div><a class="verification-map-link" href="map.html">⌖ &nbsp; Live master map ↗</a></section>
    <h2 class="pipeline-label">Core workflow · unified triage-to-dispatch</h2>
    <section class="control-pipeline" aria-label="Unified triage and dispatch workflow">
      <div><strong id="pendingCount">00</strong><span><b>Incoming alerts</b><small>Triage / pending verification</small></span></div><i>›</i>
      <div><strong id="activeMissionCount">00</strong><span><b>Active missions</b><small>Dispatch, en route, on scene</small></span></div><i>›</i>
      <div><strong id="resolvedCount">00</strong><span><b>Completed / resolved</b><small>Resolved records</small></span></div>
      <a class="verification-map-link" href="map.html">◎ &nbsp; Open master map ↗</a>
    </section>
    <div class="verification-grid">
      <section class="verification-panel incident-feed-panel">
        <div class="verification-panel-heading"><div><span class="eyebrow">UNIFIED QUEUE · Supabase</span><h2>Incident &amp; dispatch queue</h2></div><span class="feed-live-dot">●</span></div>
        <div class="feed-tabs" role="group" aria-label="Filter reports">
          <button type="button" data-feed-filter="all" aria-pressed="true">All <span id="allFeedCount">0</span></button>
          <button type="button" data-feed-filter="pending" aria-pressed="false">Pending verification <span id="pendingFeedCount">0</span></button>
          <button type="button" data-feed-filter="active" aria-pressed="false">Active rescue <span id="activeFeedCount">0</span></button>
          <button type="button" data-feed-filter="resolved" aria-pressed="false">Completed</button>
        </div>
        <div id="incidentFeed" class="incident-feed" aria-live="polite"></div>
        <p class="feed-footnote">Reports are stored in Supabase and synchronized here.</p>
      </section>
      <section class="verification-panel incident-detail-panel">
        <div class="verification-panel-heading"><div><span class="eyebrow">INCIDENT INTEL &amp; EVIDENCE</span><h2 id="incidentWorkspaceTitle">Select a queue item</h2></div><span id="incidentPriorityBadge" class="incident-priority-badge">LIVE</span></div>
        <div class="incident-detail-content">
          <div class="incident-title-row"><div><h3 id="selectedIncidentTitle">No report selected</h3><p id="selectedIncidentMeta">Choose a report from the incoming feed.</p></div></div>
          <div class="incident-map-heading"><div><strong>Live master map</strong><span>OpenStreetMap tiles · MapLibre · Supabase markers</span></div><a href="map.html">Expand map ↗</a></div>
          <div id="incidentMap" class="incident-map" role="application" aria-label="OpenStreetMap basemap with report locations"></div>
          <div class="map-coordinate-line"><span id="selectedIncidentCoordinates">Coordinates unavailable</span><span>OSM basemap · Supabase report markers</span></div>
          <section class="incident-evidence"><div><span class="eyebrow">SUPPORTING EVIDENCE</span><h3>Telemetry &amp; media</h3></div><p>No media is attached to this report.</p></section>
          <section class="incident-intel"><span class="eyebrow">INCIDENT INTEL &amp; DESCRIPTION</span><p id="selectedIncidentDescription">Select a report to view its details.</p></section>
          <div class="incident-facts">
            <div><span>People affected</span><strong id="selectedIncidentPeople">—</strong></div>
            <div><span>Review status</span><strong id="selectedIncidentStatus">—</strong></div>
            <div><span>Assigned team</span><strong id="selectedIncidentTeam">Unassigned</strong></div>
          </div>
        </div>
      </section>
      <section class="verification-panel command-panel">
        <div class="verification-panel-heading"><div><span class="eyebrow">ASSESSMENT &amp; DISPATCH</span><h2>Command actions</h2></div></div>
        <form id="incidentCommandForm" class="incident-command-form">
          <div class="command-facts"><div><span>Affected</span><strong id="commandPeople">—</strong></div><div><span>Priority</span><strong id="commandPriority">—</strong></div><div><span>Triage</span><strong id="commandTriage">Pending</strong></div></div>
          <label class="command-field"><span>Assign PPS in charge</span><select id="ppsInCharge"><option value="">Select relief centre</option></select></label>
          <div class="auto-assignment"><span class="eyebrow">ASSIGNMENT DETAILS</span><strong id="autoAssignedPic">No team assigned</strong><small id="autoAssignedDetails">Responder notifications are not connected.</small></div>
          <div class="command-select-row"><label class="command-field"><span>Priority</span><select id="assessmentPriority"><option>Critical</option><option>High</option><option selected>Moderate</option><option>Low</option></select></label><label class="command-field"><span>Required action</span><select id="dispatchRequirement"><option>Immediate rescue</option><option>Evacuation assistance</option><option>Welfare check</option><option>Road assessment</option><option>No dispatch</option></select></label></div>
          <label class="command-field"><span>Rescue unit</span><select id="rescueUnit"><option value="">Select a team</option></select></label>
          <label class="command-field command-notes"><span>Operation command notes</span><textarea id="commandNotes" rows="4" maxlength="600" placeholder="Add a review note or dispatch instruction"></textarea></label>
          <button id="verifyDispatchButton" class="button button-primary command-primary" type="button">Verify &amp; assign to PPS</button>
          <button id="verifyOnlyButton" class="button command-secondary" type="button">Verify only (hold)</button>
          <button id="contactReporterButton" class="button command-secondary" type="button">Reporter contact details</button>
          <button id="rejectIncidentButton" class="button command-danger" type="button">Flag / reject with reason</button>
          <p class="command-disclaimer">Supabase workflow only · Actions are audit logged. Responder notifications are not connected.</p>
        </form>
      </section>
    </div>
    <div class="control-resource-status"><strong>RESOURCE STATUS</strong><span><b id="controlTeamCount">0</b> teams available</span><i>·</i><span><b id="controlMissionCount">0</b> active missions</span><i>·</i><span><b id="controlPendingCount">0</b> pending verification</span><span class="resource-system-state"><i class="feed-live-dot">●</i> Supabase connected</span></div>`;
}

function overviewLayout() {
  return `
    <section class="overview-heading"><div><span class="eyebrow">LIVE SUPABASE · SHAH ALAM</span><h1>Operational Overview</h1><p>Emergency operations at a glance · live Supabase records</p></div><a class="overview-live-link" href="map.html">Open live map ↗</a></section>
    <section id="overviewStats" class="overview-stats" aria-label="Operations summary"></section>
    <div class="overview-main-grid">
      <section class="overview-card capacity-card"><div class="overview-card-heading"><div><h2>Relief centre capacity</h2><p>Centre occupancy and availability</p></div><a href="pps.html">View all PPS ↗</a></div><div id="overviewCentres" class="overview-centres"></div><p id="overviewCapacitySummary" class="capacity-summary"></p></section>
      <section class="overview-card map-overview-card"><div class="overview-card-heading"><div><h2>Incident &amp; PPS map</h2><p>Live OpenStreetMap basemap · Supabase markers</p></div><a href="map.html">Expand map ↗</a></div><div id="overviewMap" class="overview-map" role="application" aria-label="OpenStreetMap with incident and relief centre records"></div><div class="overview-map-legend"><span><i class="legend-dot legend-report"></i>Reports / hazards</span><span><i class="legend-dot legend-centre"></i>Relief centres</span><span>OSM · MapLibre</span></div></section>
    </div>
    <section class="overview-card flood-gauge-card"><div class="overview-card-heading"><div><h2>JPS river levels · Selangor</h2><p>Public water-level observations · source time shown per station</p></div><a href="https://publicinfobanjir.water.gov.my/index.php/aras-air/data-paras-air/?state=SEL&amp;lang=en" target="_blank" rel="noopener noreferrer">Open Public InfoBanjir ↗</a></div><div id="overviewFloodGauges" class="flood-gauge-grid"></div><p id="overviewFloodSource" class="flood-gauge-source"></p></section>
    <section class="overview-card flood-gauge-card"><div class="overview-card-heading"><div><h2>JPS rainfall · Selangor</h2><p>Rain since midnight and latest hour readings</p></div><a href="https://publicinfobanjir.water.gov.my/hujan-cfop/?state=SEL" target="_blank" rel="noopener noreferrer">Open rainfall data ↗</a></div><div id="overviewRainGauges" class="flood-gauge-grid"></div><p id="overviewRainSource" class="flood-gauge-source"></p></section>
    <section class="overview-card pending-card"><div class="overview-card-heading"><div><h2>Pending reports</h2><p id="overviewPendingSubhead">Awaiting verification</p></div><a href="verification.html">View verification queue ↗</a></div><div id="overviewPendingReports" class="overview-pending-list"></div></section>
      <section class="overview-card dispatch-overview-card"><div class="overview-card-heading"><div><h2>Open dispatch tasks</h2><p id="overviewDispatchSummary">Dispatch mission status</p></div><a href="verification.html?filter=active">Open Operations Control ↗</a></div><div id="overviewDispatchTasks" class="overview-dispatch-list"></div></section>
    <p class="overview-Supabase-note">Supabase DATA · Mobile intake and responder notifications are not connected.</p>`;
}

function masterMapLayout() {
  return `
    <section class="map-page-heading"><div><span class="eyebrow">EOC · LIVE MASTER MAP</span><h1>Live Master Map</h1><p>OpenStreetMap basemap with incident, road, and PPS records</p></div><div class="map-heading-actions"><a href="dashboard.html">← Return to overview</a><button id="mapSettingsButton" type="button">⚙ Layers</button></div></section>
    <section id="mapStats" class="map-stats" aria-label="Map summary"></section>
    <section class="master-map-stage">
      <div id="masterMap" class="master-map-canvas" role="application" aria-label="OpenStreetMap tiles with Supabase report and relief centre records"></div>
      <div class="map-floating-toolbar">
        <input id="mapSearch" type="search" placeholder="Search incidents or locations" aria-label="Search map records">
        <select id="mapDistrictFilter" aria-label="Filter map locations"><option value="">All areas</option></select>
        <select id="mapPriorityFilter" aria-label="Filter by priority"><option value="">All priorities</option><option>Critical</option><option>High</option><option>Moderate</option><option>Low</option></select>
        <div id="mapLayers" class="map-layer-controls" hidden><label><input type="checkbox" data-map-layer="incidents" checked> Incidents</label><label><input type="checkbox" data-map-layer="centres" checked> PPS</label><label><input type="checkbox" data-map-layer="roads" checked> Roads</label></div>
      </div>
      <aside class="master-map-panel">
        <div class="map-panel-tabs" role="group" aria-label="Map record types"><button data-map-tab="incidents" aria-pressed="true">Incidents <span id="mapIncidentCount">0</span></button><button data-map-tab="centres" aria-pressed="false">PPS</button><button data-map-tab="roads" aria-pressed="false">JKR roads</button><button data-map-tab="gauges" aria-pressed="false">River levels</button><button data-map-tab="rainGauges" aria-pressed="false">Rainfall</button></div>
        <div id="masterMapQueue" class="master-map-queue"></div>
        <div id="masterMapDetails" class="master-map-details"></div>
      </aside>
      <div class="map-floating-controls"><button id="mapRecenterButton" type="button">◎ &nbsp; Recenter</button><button id="mapRouteButton" type="button">⇢ &nbsp; Route planner</button><button id="mapLegendButton" type="button">▤ &nbsp; Legend</button></div>
      <div id="mapLegend" class="map-legend-popover" hidden><strong>Map legend · Supabase markers</strong><span><i class="legend-dot legend-report"></i>Incoming report</span><span><i class="legend-dot legend-centre"></i>Relief centre</span><span><i class="legend-dot legend-road"></i>Road condition</span></div>
    </section>
    <div class="map-status-bar"><span><i class="feed-live-dot">●</i> OSM BASEMAP</span><span id="mapStatusText">real records · no live emergency feed</span><span id="mapStatusSummary">Map ready</span><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap contributors · ODbL</a></div>`;
}

function broadcastLayout() {
  return `
    <section class="broadcast-page-heading"><div><span class="eyebrow">EOC · LIVE SUPABASE</span><h1>Emergency Broadcast</h1><p>Save announcement records and preview the mobile app message</p></div><div class="broadcast-heading-actions"><button id="broadcastHistoryButton" type="button">History &amp; Archive</button><button id="newBroadcastButton" class="button button-primary" type="button">＋ New Broadcast</button></div></section>
    <section id="broadcastStats" class="broadcast-stats" aria-label="Broadcast summary"></section>
    <div class="broadcast-grid">
      <section class="broadcast-card broadcast-list-card"><div class="broadcast-card-heading"><h2>Broadcasts</h2><span class="eyebrow">SUPABASE RECORDS</span></div><div class="broadcast-list-tabs"><button data-broadcast-filter="all" aria-pressed="true">All</button><button data-broadcast-filter="active" aria-pressed="false">Active</button><button data-broadcast-filter="drafts" aria-pressed="false">Drafts</button></div><input id="broadcastSearch" class="broadcast-search" type="search" placeholder="Search broadcasts" aria-label="Search broadcasts"><div id="broadcastList" class="broadcast-list"></div></section>
      <section class="broadcast-card broadcast-editor-card"><div class="broadcast-card-heading"><div><h2 id="broadcastEditorHeading">New Broadcast</h2><p>Targeting &amp; severity · delivery is not connected</p></div><span id="broadcastDraftBadge" class="type-pill">NEW · DRAFT</span></div>
        <form id="broadcastForm" class="broadcast-form">
          <section class="broadcast-form-section"><h3>Targeting &amp; severity</h3><span class="broadcast-field-caption">Quick templates</span><div class="broadcast-templates"><button type="button" data-template="evacuation">Evacuation</button><button type="button" data-template="flood">Flood warning</button><button type="button" data-template="pps">PPS update</button><button type="button" data-template="weather">Weather</button></div>
            <div class="broadcast-form-row"><label>Category<select id="broadcastCategory"><option>Flood warning</option><option>Evacuation</option><option>PPS update</option><option>Road closure</option><option>Weather advisory</option><option>General safety</option></select></label><label>Target area<select id="broadcastArea"><option>All districts</option><option>Shah Alam</option><option>Petaling district</option><option>Klang district</option><option>Selected PPS</option></select></label></div>
            <label class="severity-control">Severity<span class="severity-options"><button type="button" data-severity="Critical">Critical</button><button type="button" data-severity="High">High</button><button type="button" data-severity="Advisory">Advisory</button><button type="button" data-severity="Information" aria-pressed="true">Information</button></span></label>
            <div class="broadcast-form-row"><label>Audience<select id="broadcastAudience"><option>Public + PPS staff</option><option>Public app preview</option><option>PPS staff app preview</option></select></label><label>Channel<select id="broadcastChannel"><option>Push + in-app preview</option><option>In-app preview only</option><option>SMS simulation</option></select></label></div>
          </section>
          <section class="broadcast-form-section"><div class="broadcast-section-title"><h3>Announcement content</h3><div class="language-tabs"><button type="button" data-language="BM" aria-pressed="true">BM</button><button type="button" data-language="EN" aria-pressed="false">EN</button></div></div>
            <label>Title <span id="broadcastTitleCount">0 / 80</span><input id="broadcastTitle" maxlength="80" required placeholder="Announcement title"></label>
            <label>Message <span id="broadcastMessageCount">0 / 450</span><textarea id="broadcastMessage" rows="5" maxlength="450" required placeholder="Write clear instructions for the selected audience"></textarea></label>
            <div class="broadcast-reference-row"><span id="broadcastIncidentReference">No incident reference</span><span id="broadcastPpsReference">No PPS reference</span><button id="attachReferencesButton" type="button">＋ References</button></div>
          </section>
          <section class="broadcast-form-section"><h3>Schedule &amp; settings</h3><div class="broadcast-form-row"><label>Publish<select id="broadcastSchedule"><option value="now">Save now</option><option value="scheduled">Schedule for later</option></select></label><label>Validity<select id="broadcastValidity"><option value="6">6 hours</option><option value="12">12 hours</option><option value="24">24 hours</option></select></label></div><label id="scheduledTimeField" hidden>Schedule time<input id="broadcastPublishAt" type="datetime-local"></label><div class="broadcast-settings-row"><label><input id="staffAcknowledgement" type="checkbox"> Staff acknowledgement (preview)</label><label><input id="broadcastQuietHours" type="checkbox"> Quiet hours rules (preview)</label></div></section>
        </form>
      </section>
      <aside class="broadcast-card broadcast-preview-card"><div class="broadcast-card-heading"><h2>Mobile preview</h2><span class="type-pill">NO SEND</span></div><div class="preview-audience-tabs"><button type="button" data-preview="public" aria-pressed="true">Public app</button><button type="button" data-preview="pps" aria-pressed="false">PPS staff app</button></div><div class="iphone-frame"><span class="iphone-side-button iphone-action"></span><span class="iphone-side-button iphone-volume-up"></span><span class="iphone-side-button iphone-volume-down"></span><div class="iphone-screen"><div class="iphone-status"><span>9:41</span><span class="iphone-island"></span><span aria-label="Wi-Fi and battery">◔  ▰</span></div><div class="phone-date">Thursday, 3 Dec</div><div class="phone-clock">10:42</div><div id="phoneAlert" class="phone-alert"><span id="phoneSeverity">INFORMATION - PREVIEW</span><small>TEDUH · PREVIEW ONLY</small><strong id="phoneTitle">Your announcement title</strong><p id="phoneMessage">Your announcement will appear here. This preview does not send an alert.</p><b>View announcement →</b></div><div class="iphone-home-indicator"></div></div></div><section class="broadcast-impact"><span class="eyebrow">IMPACT &amp; REACH</span><strong>Preview only</strong><p>Recipient count is unavailable until the mobile app is connected.</p><span id="broadcastPreviewArea">Public + PPS staff · All districts</span></section></aside>
    </div>
    <div class="broadcast-action-bar"><span>Saved in Supabase · push delivery is not connected</span><div><button id="saveBroadcastButton" type="button">Save draft</button><button id="testBroadcastButton" type="button">Test preview</button><button id="scheduleBroadcastButton" type="button">Save schedule</button><button id="publishBroadcastButton" class="button button-primary" type="button">Save published status</button></div></div>`;
}

function renderShell() {
  const availableRoutes = ROUTES;
  const logo = document.documentElement.dataset.theme === 'light' ? 'teduh-logo.svg' : 'teduh-logo-dark.svg';
  const links = availableRoutes.map(([key, label, href]) =>
    `<a href="${href}"${key === page ? ' aria-current="page"' : ''}><span class="nav-icon" aria-hidden="true">${ROUTE_ICONS[key]}</span><span>${esc(label)}</span></a>`).join('');
  mount.innerHTML = `
    <div class="dashboard-shell">
      <aside class="app-sidebar" aria-label="Super Admin navigation">
        <a class="brand" href="dashboard.html"><img class="brand-logo" src="./assets/${logo}" alt="Teduh"><span><small>Super Admin</small></span></a>
        <p class="sidebar-caption">OPERATIONS</p>
        <nav aria-label="Main navigation">${links}</nav>
        <div class="sidebar-actions">
        <button id="themeToggle" class="button button-quiet" type="button" aria-pressed="false">Light mode</button>
        <button id="signOutButton" class="button button-quiet" type="button">Sign out</button>
        </div>
      </aside>
      <div class="workspace">
        <header class="workspace-topbar"><span class="topbar-brand">TEDUH <span aria-hidden="true">/</span> ${page === 'verification' ? 'OPERATIONS CONTROL' : 'WEB OPERATIONS'}${page === 'verification' ? '<small><i class="feed-live-dot">●</i> LIVE SUPABASE · <time id="controlClock"></time> MYT</small>' : ''}</span>${page === 'verification' ? '<input id="incidentSearch" class="verification-search" type="search" placeholder="Search report ID or coordinates" aria-label="Search reports">' : `<strong>${esc(config.title)}</strong>`}${page === 'verification' ? '<button id="lockWorkspaceButton" class="topbar-lock" type="button">⌑ &nbsp; Lock</button>' : ''}</header>
        <main${page === 'broadcast' ? ' class="broadcast-main"' : ''}>
      <div id="pageNotice" class="notice" role="status" aria-live="polite" hidden></div>
      ${page === 'verification' ? verificationLayout() : page === 'dashboard' ? overviewLayout() : page === 'map' ? masterMapLayout() : page === 'broadcast' ? broadcastLayout() : `
          <section class="page-heading"><div><p class="eyebrow">TEDUH Â· WEB OPERATIONS</p><h1>${esc(config.title)}</h1><p>Supabase Realtime keeps operational records in sync across connected pages.</p></div></section>
      <div class="summary-grid" id="summaryGrid"></div>
      <section class="panel">
        <div class="panel-heading"><div><h2 id="recordsHeading">${esc(config.title)}</h2><p id="recordsHelp">Manage records stored in Supabase.</p></div><div class="table-tools"><input id="recordSearch" type="search" placeholder="Filter records" aria-label="Filter records"></div></div>
        <div class="table-scroll"><table><thead id="tableHead"></thead><tbody id="recordRows"></tbody></table></div>
      </section>
      <section class="panel" id="mapPanel" hidden><div class="panel-heading"><div><h2>Operations map</h2><p>Markers use saved Supabase coordinates. GPS tracking and external hazard feeds are not connected.</p></div></div><div id="sampleMap" class="sample-map" aria-label="Map showing incident and relief centre records"></div></section>
      <section class="panel" id="formPanel"${page === 'users' ? ' hidden' : ''}><div class="panel-heading"><div><h2 id="formHeading">Add a record</h2><p>Changes are saved to the role-protected Supabase tables.</p></div></div><form id="recordForm"><input type="hidden" name="recordId"><label class="form-field"><span>Record type</span><select name="kind" id="recordKind"></select></label><div id="formFields" class="form-grid"></div><div class="form-actions"><button class="button button-primary" type="submit">Save record</button><button class="button button-quiet" id="cancelEdit" type="button" hidden>Cancel edit</button></div></form></section>
      <footer>Broadcast records are saved in Supabase. Push delivery and responder notifications are not connected.</footer>`}
        </main>
      </div>
    </div>`;
  const themeToggle = document.getElementById('themeToggle');
  const brandLogo = document.querySelector('.app-sidebar .brand-logo');
  const applyTheme = theme => {
    const light = theme === 'light';
    document.documentElement.dataset.theme = light ? 'light' : 'dark';
    brandLogo.src = `./assets/${light ? 'teduh-logo.svg' : 'teduh-logo-dark.svg'}`;
    themeToggle.textContent = light ? 'Dark mode' : 'Light mode';
    themeToggle.setAttribute('aria-pressed', String(light));
    try { localStorage.setItem('safezone-theme', light ? 'light' : 'dark'); } catch { /* Keep the selected theme for this page. */ }
  };
  themeToggle.textContent = document.documentElement.dataset.theme === 'light' ? 'Dark mode' : 'Light mode';
  themeToggle.setAttribute('aria-pressed', String(document.documentElement.dataset.theme === 'light'));
  themeToggle.addEventListener('click', () => applyTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'));
  document.getElementById('signOutButton').addEventListener('click', async () => {
    try { await supabase.auth.signOut(); location.replace('index.html'); }
    catch (error) { showError('Sign out failed', error); }
  });
  if (page === 'verification') {
    const lock = document.getElementById('lockWorkspaceButton');
    lock.addEventListener('click', () => document.getElementById('signOutButton').click());
    const updateClock = () => { document.getElementById('controlClock').textContent = new Intl.DateTimeFormat('en-MY', { timeZone: 'Asia/Kuala_Lumpur', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date()); };
    updateClock();
    setInterval(updateClock, 60000);
    document.getElementById('incidentSearch')?.addEventListener('input', renderVerificationWorkspace);
    document.querySelectorAll('[data-feed-filter]').forEach(tab => tab.setAttribute('aria-pressed', String(tab.dataset.feedFilter === state.incidentFeedFilter)));
    document.querySelectorAll('[data-feed-filter]').forEach(button => button.addEventListener('click', () => {
      state.incidentFeedFilter = button.dataset.feedFilter;
      document.querySelectorAll('[data-feed-filter]').forEach(tab => tab.setAttribute('aria-pressed', String(tab === button)));
      renderVerificationWorkspace();
    }));
    document.getElementById('verifyDispatchButton').addEventListener('click', () => updateIncident('dispatch'));
    document.getElementById('verifyOnlyButton').addEventListener('click', () => updateIncident('verify'));
    document.getElementById('rejectIncidentButton').addEventListener('click', () => updateIncident('reject'));
    document.getElementById('contactReporterButton').addEventListener('click', () => showNotice('Reporter contact details are not stored in this report yet.', 'info'));
  } else if (page === 'map') {
    document.getElementById('mapSearch').addEventListener('input', renderMasterMapWorkspace);
    document.getElementById('mapPriorityFilter').addEventListener('change', renderMasterMapWorkspace);
    document.getElementById('mapDistrictFilter').addEventListener('change', renderMasterMapWorkspace);
    document.querySelectorAll('[data-map-layer]').forEach(input => input.addEventListener('change', renderMap));
    document.querySelectorAll('[data-map-tab]').forEach(button => button.addEventListener('click', () => {
      state.mapQueueTab = button.dataset.mapTab;
      state.selectedMapKind = button.dataset.mapTab;
      document.querySelectorAll('[data-map-tab]').forEach(tab => tab.setAttribute('aria-pressed', String(tab === button)));
      renderMasterMapWorkspace();
    }));
    document.getElementById('mapSettingsButton').addEventListener('click', () => {
      const layers = document.getElementById('mapLayers');
      layers.hidden = !layers.hidden;
    });
    document.getElementById('mapRecenterButton').addEventListener('click', () => state.map?.flyTo({ center: [101.5183, 3.0738], zoom: 11, duration: 500 }));
    document.getElementById('mapRouteButton').addEventListener('click', () => showNotice('Route planning is not connected to a routing service. No road or safety routing service is connected.', 'info'));
    document.getElementById('mapLegendButton').addEventListener('click', () => { document.getElementById('mapLegend').hidden = !document.getElementById('mapLegend').hidden; });
  } else if (page === 'broadcast') {
    document.getElementById('newBroadcastButton').addEventListener('click', startNewBroadcast);
    document.getElementById('broadcastHistoryButton').addEventListener('click', () => setBroadcastFilter('history'));
    document.getElementById('broadcastSearch').addEventListener('input', renderBroadcastWorkspace);
    document.querySelectorAll('[data-broadcast-filter]').forEach(button => button.addEventListener('click', () => setBroadcastFilter(button.dataset.broadcastFilter)));
    document.querySelectorAll('[data-template]').forEach(button => button.addEventListener('click', () => useBroadcastTemplate(button.dataset.template)));
    document.querySelectorAll('[data-severity]').forEach(button => button.addEventListener('click', () => setBroadcastPriority(button.dataset.severity)));
    document.querySelectorAll('[data-language]').forEach(button => button.addEventListener('click', () => {
      state.broadcastLanguage = button.dataset.language;
      document.querySelectorAll('[data-language]').forEach(tab => tab.setAttribute('aria-pressed', String(tab === button)));
    }));
    document.querySelectorAll('[data-preview]').forEach(button => button.addEventListener('click', () => {
      state.broadcastPreviewAudience = button.dataset.preview;
      document.querySelectorAll('[data-preview]').forEach(tab => tab.setAttribute('aria-pressed', String(tab === button)));
      updateBroadcastPreview();
    }));
    ['broadcastTitle', 'broadcastMessage', 'broadcastAudience', 'broadcastArea', 'broadcastSchedule'].forEach(id => document.getElementById(id).addEventListener('input', updateBroadcastPreview));
    document.getElementById('broadcastSchedule').addEventListener('change', () => {
      document.getElementById('scheduledTimeField').hidden = document.getElementById('broadcastSchedule').value !== 'scheduled';
      updateBroadcastPreview();
    });
    document.getElementById('broadcastForm').addEventListener('submit', event => event.preventDefault());
    document.getElementById('saveBroadcastButton').addEventListener('click', () => saveBroadcast('Draft'));
    document.getElementById('testBroadcastButton').addEventListener('click', () => showNotice('Preview refreshed. No test alert was sent to any device.', 'success'));
    document.getElementById('scheduleBroadcastButton').addEventListener('click', () => saveBroadcast('Scheduled'));
    document.getElementById('publishBroadcastButton').addEventListener('click', () => saveBroadcast('Published'));
    document.getElementById('attachReferencesButton').addEventListener('click', addBroadcastReferences);
  } else if (page !== 'dashboard') {
    document.getElementById('recordKind').addEventListener('change', updateFormFields);
    document.getElementById('recordSearch').addEventListener('input', renderRecords);
    document.getElementById('recordForm').addEventListener('submit', saveRecord);
    document.getElementById('cancelEdit').addEventListener('click', resetForm);
    if (page === 'audit') {
      document.getElementById('recordsHelp').textContent = 'Entries are appended when a record is added, changed, or removed.';
      document.getElementById('formPanel').hidden = true;
    }
    const kindSelect = document.getElementById('recordKind');
    kindSelect.innerHTML = config.kinds.filter(kind => kind !== 'audit' && kind !== 'accounts')
      .map(kind => `<option value="${kind}">${esc(kindLabel(kind))}</option>`).join('');
    updateFormFields();
  }
}

function kindLabel(kind) {
  return ({ incidents: 'Incident report', dispatch: 'Dispatch mission', broadcasts: 'Broadcast', centres: 'Relief centre', staff: 'Staff', supplies: 'Supply item', accounts: 'User profile', audit: 'Audit entry' })[kind] || kind;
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
  if (page === 'dashboard') {
    const centres = state.data.centres || [];
    const pending = incidents.filter(incidentIsPending);
    const activeCentres = centres.filter(centre => /\b(open|active|operational)\b/i.test(centre.status || ''));
    const evacuees = centres.reduce((total, centre) => total + (Number(centre.occupancy) || 0), 0);
    const critical = incidents.filter(record => /critical/i.test(record.priority || '') || /sos|rescue/i.test(record.report_type || '')).length;
    document.getElementById('overviewStats').innerHTML = [
      ['Total evacuees', `${evacuees} known`, 'Reported shelter headcount', ''],
      ['Field reports', String(incidents.length), `${pending.length} pending verification`, ''],
      ['Active PPS', `${activeCentres.length} / ${centres.length}`, 'Centres in directory', 'is-positive'],
      ['Critical SOS', String(critical), 'Immediate attention', 'is-critical'],
    ].map(([label, value, detail, className]) => `<article class="overview-stat ${className}"><span>${esc(label)}</span><strong>${esc(value)}</strong><small>${esc(detail)}</small></article>`).join('');
    return;
  }
  if (page === 'map') {
    const centres = state.data.centres || [];
    const activeCentres = centres.filter(centre => /\b(open|active|operational)\b/i.test(centre.status || '')).length;
    const critical = incidents.filter(record => /critical/i.test(record.priority || '') || /sos|rescue/i.test(record.report_type || '')).length;
    document.getElementById('mapStats').innerHTML = [
      ['Critical SOS', critical, 'urgent reports', 'is-critical'],
      ['Field reports', incidents.length, 'all reports', ''],
      ['Active PPS', `${activeCentres} / ${centres.length}`, 'relief centres', 'is-positive'],
      ['JPS gauges', (state.data.gauges || []).length, 'Selangor flood stations', ''],
    ].map(([label, value, detail, className]) => `<article class="map-stat ${className}"><strong>${esc(value)}</strong><span>${esc(label)}</span><small>${esc(detail)}</small></article>`).join('');
    return;
  }
  if (page === 'broadcast') {
    const broadcasts = state.data.broadcasts || [];
    const today = new Date().toISOString().slice(0, 10);
    const active = broadcasts.filter(item => /active|published/i.test(item.status || '')).length;
    const publishedToday = broadcasts.filter(item => /published/i.test(item.status || '') && String(item.created_at || '').slice(0, 10) === today).length;
    const scheduled = broadcasts.filter(item => /scheduled/i.test(item.status || '')).length;
    const drafts = broadcasts.filter(item => /draft/i.test(item.status || '')).length;
    document.getElementById('broadcastStats').innerHTML = [
      ['Active broadcasts', active], ['Published today', publishedToday], ['Scheduled', scheduled], ['Drafts', drafts],
    ].map(([label, value]) => `<article><span>${esc(label)}</span><strong>${String(value).padStart(2, '0')}</strong></article>`).join('');
    return;
  }
  if (page === 'verification') {
    const tasks = state.data.dispatch || [];
    const pending = incidents.filter(incidentIsPending);
    const activeMissions = tasks.filter(task => !/complete|closed|resolved|cancelled/i.test(task.status || ''));
    const resolved = incidents.filter(record => /verified|reviewed|resolved|closed|rejected/i.test(record.status || '')).length
      + tasks.filter(task => /complete|closed|resolved|cancelled/i.test(task.status || '')).length;
    const queueItems = incidents.length + tasks.length;
    document.getElementById('pendingCount').textContent = String(pending.length).padStart(2, '0');
    document.getElementById('activeMissionCount').textContent = String(activeMissions.length).padStart(2, '0');
    document.getElementById('resolvedCount').textContent = String(resolved).padStart(2, '0');
    document.getElementById('allFeedCount').textContent = String(queueItems);
    document.getElementById('pendingFeedCount').textContent = String(pending.length);
    document.getElementById('activeFeedCount').textContent = String(activeMissions.length);
    document.getElementById('controlTeamCount').textContent = String((state.data.staff || []).length);
    document.getElementById('controlMissionCount').textContent = String(activeMissions.length);
    document.getElementById('controlPendingCount').textContent = String(pending.length);
    return;
  }
  if (page === 'users') {
    const profiles = state.data.accounts || [];
    const values = [
      ['Total accounts', profiles.length],
      ['Super Admins', profiles.filter(profile => profile.role === 'super_admin').length],
      ['PPS staff', profiles.filter(profile => profile.role === 'relief_staff').length],
      ['Public users', profiles.filter(profile => profile.role === 'public_user').length],
    ];
    document.getElementById('summaryGrid').innerHTML = values.map(([label, value]) => `<article class="summary-card"><span>${esc(label)}</span><strong>${value}</strong></article>`).join('');
    return;
  }
  const missions = state.data.dispatch || [];
  const pending = incidents.filter(record => !/verified|reviewed|resolved|closed/i.test(record.status || '')).length;
  const completed = missions.filter(record => /complete|closed|resolved/i.test(record.status || '')).length;
  const centres = state.data.centres || [];
  const occupancy = centres.reduce((sum, record) => sum + (Number(record.occupancy) || 0), 0);
  const values = [
    ['Reports awaiting review', pending],
    ['People at relief centres', occupancy],
    ['Completed missions', completed],
    ['Relief centres', centres.length],
  ];
  document.getElementById('summaryGrid').innerHTML = values.map(([label, value]) =>
    `<article class="summary-card"><span>${esc(label)}</span><strong>${value}</strong></article>`).join('');
  if (page === 'analytics') document.querySelector('.page-heading > div > p:last-child').textContent = 'Summary counts update from real operational records stored in Supabase.';
}

function incidentIsPending(record) {
  return !/verified|reviewed|resolved|closed|rejected/i.test(record.status || '');
}

function timeAgo(value) {
  const created = Date.parse(value || '');
  if (!Number.isFinite(created)) return 'Record time unavailable';
  const minutes = Math.max(0, Math.floor((Date.now() - created) / 60000));
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  return hours < 24 ? `${hours}h ago` : `${Math.floor(hours / 24)}d ago`;
}

function gaugeObservedTime(value) {
  const timestamp = Date.parse(value || '');
  if (!Number.isFinite(timestamp)) return 'Observation time unavailable';
  const formatted = new Intl.DateTimeFormat('en-MY', {
    timeZone: 'Asia/Kuala_Lumpur', dateStyle: 'medium', timeStyle: 'short',
  }).format(new Date(timestamp));
  const ageHours = (Date.now() - timestamp) / 3600000;
  return `${ageHours > 6 ? 'Stale snapshot · ' : ''}${formatted} MYT`;
}

function waterLevelStage(gauge) {
  const level = Number(gauge.level_m);
  if (!Number.isFinite(level)) return { className: 'unknown', label: 'Unknown' };
  const reached = threshold => threshold !== null && threshold !== '' && Number.isFinite(Number(threshold)) && level >= Number(threshold);
  if (reached(gauge.danger_m)) return { className: 'danger', label: 'Bahaya' };
  if (reached(gauge.warning_m)) return { className: 'warning', label: 'Amaran' };
  if (reached(gauge.alert_m)) return { className: 'alert', label: 'Waspada' };
  return { className: 'normal', label: 'Normal' };
}

function renderFloodGauges() {
  const host = document.getElementById('overviewFloodGauges');
  if (!host) return;
  const gauges = state.data.gauges || [];
  host.innerHTML = gauges.length ? [...gauges].sort((a, b) => `${a.district}|${a.title}`.localeCompare(`${b.district}|${b.title}`)).map(gauge => {
    const stage = waterLevelStage(gauge);
    return `
    <article class="flood-gauge-row flood-stage-${stage.className}">
      <div class="flood-gauge-title"><strong>${esc(gauge.title)}</strong><span>${esc(gauge.district)}</span></div>
      <div class="flood-gauge-level"><strong>${Number(gauge.level_m).toFixed(2)} m</strong><span>River level</span><b class="flood-stage-pill">${stage.label}</b></div>
      <div class="flood-gauge-thresholds">JPS thresholds (m): normal ${esc(gauge.normal_m)} · waspada ${esc(gauge.alert_m)} · amaran ${esc(gauge.warning_m)} · bahaya ${esc(gauge.danger_m)}</div>
      <small>${esc(gaugeObservedTime(gauge.observed_at))}</small>
    </article>`;
  }).join('') : state.floodGaugeTableMissing
      ? '<p class="overview-empty">The JPS gauge table is not installed yet. Run <strong>supabase/flood_gauge_snapshot.sql</strong> in Supabase SQL Editor, then refresh this page.</p>'
      : '<p class="overview-empty">No JPS readings have been loaded. Import a sourced flood-gauge snapshot to display real observations.</p>';
  const times = gauges.map(gauge => gauge.observed_at).filter(Boolean).sort();
  document.getElementById('overviewFloodSource').textContent = times.length
    ? `JPS Public InfoBanjir · ${gauges.length} Selangor stations · latest station observation ${gaugeObservedTime(times.at(-1))}. Readings are snapshots and may be delayed.`
    : 'Source: JPS Public InfoBanjir · no readings loaded.';
}

function renderRainGauges() {
  const host = document.getElementById('overviewRainGauges');
  if (!host) return;
  const gauges = state.data.rainGauges || [];
  host.innerHTML = gauges.length ? [...gauges].sort((a, b) => `${a.district}|${a.title}`.localeCompare(`${b.district}|${b.title}`)).map(gauge => `
    <article class="flood-gauge-row">
      <div class="flood-gauge-title"><strong>${esc(gauge.title)}</strong><span>${esc(gauge.district)} · station ${esc(gauge.station_status || 'status unavailable')}</span></div>
      <div class="flood-gauge-level"><strong>${Number(gauge.rainfall_today_mm).toFixed(1)} mm</strong><span>Since midnight</span></div>
      <div class="flood-gauge-thresholds">Latest hour: ${Number(gauge.rainfall_last_hour_mm).toFixed(1)} mm</div>
      <small>${esc(gaugeObservedTime(gauge.observed_at))}</small>
    </article>`).join('') : state.rainGaugeTableMissing
      ? '<p class="overview-empty">Run <strong>supabase/flood_gauge_snapshot.sql</strong> to install the JPS rainfall snapshot table.</p>'
      : '<p class="overview-empty">No JPS rainfall readings have been loaded.</p>';
  const times = gauges.map(gauge => gauge.observed_at).filter(Boolean).sort();
  document.getElementById('overviewRainSource').textContent = times.length
    ? `JPS Public InfoBanjir · ${gauges.length} Selangor stations · source observation ${gaugeObservedTime(times.at(-1))}. This is a snapshot, not an automatic feed.`
    : 'Source: JPS Public InfoBanjir · no rainfall readings loaded.';
}

function mapRecordMatches(record) {
  const search = (document.getElementById('mapSearch')?.value || '').trim().toLowerCase();
  const priority = document.getElementById('mapPriorityFilter')?.value || '';
  const district = document.getElementById('mapDistrictFilter')?.value || '';
  const searchable = `${record.id} ${record.title} ${record.location} ${record.description}`.toLowerCase();
  return (!search || searchable.includes(search))
    && (!priority || record.priority === priority)
    && (!district || record.location === district);
}

function getMapRecords() {
  const kind = state.mapQueueTab;
  const source = kind === 'incidents' ? state.data.incidents || []
    : kind === 'centres' ? state.data.centres || []
      : kind === 'gauges' ? state.data.gauges || []
        : kind === 'rainGauges' ? state.data.rainGauges || [] : state.data.roads || [];
  return source.filter(mapRecordMatches);
}

function getVisibleMapMarkers() {
  const layers = new Set([...document.querySelectorAll('[data-map-layer]:checked')].map(input => input.dataset.mapLayer));
  return ['incidents', 'centres', 'roads'].filter(kind => layers.has(kind)).flatMap(kind => state.data[kind] || [])
    .filter(record => record.lat != null && record.lng != null && Number.isFinite(Number(record.lat)) && Number.isFinite(Number(record.lng)) && mapRecordMatches(record));
}

function renderMasterMapWorkspace() {
  const allMapRecords = ['incidents', 'centres', 'roads', 'gauges', 'rainGauges'].flatMap(kind => state.data[kind] || []);
  const districtSelect = document.getElementById('mapDistrictFilter');
  const currentDistrict = districtSelect.value;
  const districts = [...new Set(allMapRecords.map(record => record.location).filter(Boolean))].sort();
  districtSelect.innerHTML = '<option value="">All areas</option>' + districts.map(area => `<option>${esc(area)}</option>`).join('');
  if (districts.includes(currentDistrict)) districtSelect.value = currentDistrict;
  const records = getMapRecords();
  document.getElementById('mapIncidentCount').textContent = String((state.data.incidents || []).length);
  let selected = records.find(record => record.id === state.selectedMapId && record.kind === state.selectedMapKind);
  if (!selected) selected = records[0] || null;
  state.selectedMapId = selected?.id || null;

  const queue = document.getElementById('masterMapQueue');
  queue.innerHTML = records.length ? records.map(record => {
    const isSelected = record.id === selected?.id;
    const isGauge = state.mapQueueTab === 'gauges';
    const isRainGauge = state.mapQueueTab === 'rainGauges';
    const status = isGauge ? `${Number(record.level_m).toFixed(2)} m · ${gaugeObservedTime(record.observed_at)}`
      : isRainGauge ? `${Number(record.rainfall_today_mm).toFixed(1)} mm today · ${gaugeObservedTime(record.observed_at)}` : record.status || 'Available';
    const priority = isGauge ? `JPS river gauge · alert at ${record.alert_m} m`
      : isRainGauge ? `JPS rain gauge · ${Number(record.rainfall_last_hour_mm).toFixed(1)} mm last hour`
        : record.priority || (state.mapQueueTab === 'centres' ? 'PPS' : 'Update');
    const code = `${state.mapQueueTab === 'incidents' ? /sos|rescue/i.test(record.report_type || '') ? 'SOS' : 'RPT' : state.mapQueueTab === 'centres' ? 'PPS' : isGauge ? 'WL' : isRainGauge ? 'RAIN' : 'ROAD'}-${String(record.id).slice(0, 4).toUpperCase()}`;
    const sourceTime = record.source_observed_at || record.observed_at;
    const recency = isGauge || isRainGauge || sourceTime
      ? gaugeObservedTime(sourceTime)
      : timeAgo(record.created_at);
    return `<button type="button" class="master-map-record${isSelected ? ' is-selected' : ''}${/critical/i.test(priority) ? ' is-critical' : ''}" data-map-record-id="${esc(record.id)}" aria-pressed="${isSelected}"><span class="map-record-top"><strong>${code}</strong><time>${esc(recency)}</time></span><b>${esc(record.title || 'Untitled record')}</b><span>${esc(record.location || 'Location unavailable')}</span><small>${esc(priority)} · ${esc(status)}</small></button>`;
  }).join('') : '<p class="map-empty">No records match this filter.</p>';
  queue.querySelectorAll('[data-map-record-id]').forEach(button => button.addEventListener('click', () => {
    state.selectedMapId = button.dataset.mapRecordId;
    renderMasterMapWorkspace();
  }));

  const details = document.getElementById('masterMapDetails');
  if (!selected) {
    details.innerHTML = '<span class="eyebrow">MAP DETAILS</span><p>Select a record to view its details.</p>';
  } else {
    const isGauge = state.mapQueueTab === 'gauges';
    const isRainGauge = state.mapQueueTab === 'rainGauges';
    const isJpsRecord = isGauge || isRainGauge;
    const kindLabelText = state.mapQueueTab === 'incidents' ? 'Incident report' : state.mapQueueTab === 'centres' ? 'Relief centre' : isGauge ? 'JPS river gauge' : isRainGauge ? 'JPS rain gauge' : 'Road condition';
    const link = isJpsRecord || selected.source_url ? selected.source_url : state.mapQueueTab === 'incidents' ? `verification.html?report=${encodeURIComponent(selected.id)}` : state.mapQueueTab === 'centres' ? 'pps.html' : 'verification.html';
    const linkText = isGauge ? 'Open official river readings' : isRainGauge ? 'Open official rainfall data' : selected.source_name ? `Open ${selected.source_name} record` : state.mapQueueTab === 'incidents' ? 'Open Operations Control' : state.mapQueueTab === 'centres' ? 'View PPS details' : 'Open Operations Control';
    const gaugeInfo = isGauge ? ` · alert ${selected.alert_m} m · warning ${selected.warning_m} m · danger ${selected.danger_m} m · ${gaugeObservedTime(selected.observed_at)}` : '';
    const rainInfo = isRainGauge ? ` · ${Number(selected.rainfall_last_hour_mm).toFixed(1)} mm in latest hour · ${gaugeObservedTime(selected.observed_at)}` : '';
    const valueInfo = isGauge ? `${Number(selected.level_m).toFixed(2)} m${gaugeInfo}` : isRainGauge ? `${Number(selected.rainfall_today_mm).toFixed(1)} mm since midnight${rainInfo}` : esc(selected.status || 'Status unknown');
    const sourceTimeInfo = selected.source_observed_at ? ` · source updated ${gaugeObservedTime(selected.source_observed_at)}` : '';
    const descriptionInfo = selected.description ? `<p>${esc(selected.description)}</p>` : '';
    details.innerHTML = `<span class="eyebrow">${kindLabelText.toUpperCase()} · ${isJpsRecord ? 'JPS snapshot' : selected.source_name || 'Supabase'}</span><h3>${esc(selected.title || kindLabelText)}</h3><p>${esc(selected.location || 'Location unavailable')} · ${valueInfo}${sourceTimeInfo}</p>${descriptionInfo}<a href="${esc(link)}" ${isJpsRecord || selected.source_url ? 'target="_blank" rel="noopener noreferrer"' : ''}>${linkText} ↗</a>`;
  }
  const selectedSummary = selected ? `${selected.title || 'Selected record'} · ${selected.location || 'Area unavailable'}` : 'No map record selected';
  document.getElementById('mapStatusText').textContent = `${selectedSummary} · OSM tiles`;
  document.getElementById('mapStatusSummary').textContent = `${(state.data.incidents || []).length} reports · ${(state.data.centres || []).length} PPS · ${(state.data.roads || []).length} JKR road records · ${(state.data.gauges || []).length} water gauges · ${(state.data.rainGauges || []).length} rain gauges`;
  renderMap();
}

function setBroadcastFilter(filter) {
  state.broadcastFilter = filter;
  document.querySelectorAll('[data-broadcast-filter]').forEach(tab => tab.setAttribute('aria-pressed', String(tab.dataset.broadcastFilter === filter)));
  renderBroadcastWorkspace();
}

function setBroadcastPriority(priority) {
  state.broadcastPriority = priority;
  document.querySelectorAll('[data-severity]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.severity === priority)));
  updateBroadcastPreview();
}

function startNewBroadcast() {
  state.broadcastIsNew = true;
  state.selectedBroadcastId = null;
  state.broadcastPriority = 'Information';
  state.broadcastReportId = null;
  state.broadcastCentreId = null;
  renderBroadcastWorkspace();
}

function useBroadcastTemplate(template) {
  const templates = {
    evacuation: { category: 'Evacuation', priority: 'Critical', title: 'Notis pemindahan', message: 'Masukkan kawasan, arahan pemindahan, pusat perlindungan dan masa kemas kini yang telah disahkan.' },
    flood: { category: 'Flood warning', priority: 'High', title: 'Amaran banjir', message: 'Masukkan kawasan terlibat, risiko yang disahkan, jalan terjejas dan arahan rasmi sebelum menyimpan.' },
    pps: { category: 'PPS update', priority: 'Advisory', title: 'Kemas kini PPS', message: 'Masukkan nama PPS, status operasi, kapasiti semasa dan arahan petugas yang telah disahkan.' },
    weather: { category: 'Weather advisory', priority: 'Advisory', title: 'Makluman cuaca', message: 'Masukkan amaran rasmi, kawasan terlibat, tempoh sah dan langkah keselamatan yang disahkan.' },
  };
  const value = templates[template];
  if (!value) return;
  document.getElementById('broadcastCategory').value = value.category;
  document.getElementById('broadcastTitle').value = value.title;
  document.getElementById('broadcastMessage').value = value.message;
  setBroadcastPriority(value.priority);
  updateBroadcastPreview();
}

function renderBroadcastWorkspace() {
  const broadcasts = state.data.broadcasts || [];
  const search = document.getElementById('broadcastSearch').value.trim().toLowerCase();
  const filtered = broadcasts.filter(item => {
    const status = item.status || 'Draft';
    const statusMatch = state.broadcastFilter === 'active' ? /active|published/i.test(status)
      : state.broadcastFilter === 'drafts' ? /draft/i.test(status)
        : state.broadcastFilter === 'history' ? /published|expired|archived/i.test(status) : true;
    const textMatch = !search || `${item.title} ${item.location} ${item.message} ${item.category}`.toLowerCase().includes(search);
    return statusMatch && textMatch;
  });
  const list = document.getElementById('broadcastList');
  list.innerHTML = filtered.length ? filtered.map(item => {
    const selected = !state.broadcastIsNew && item.id === state.selectedBroadcastId;
    return `<button type="button" class="broadcast-list-item${selected ? ' is-selected' : ''}" data-broadcast-id="${esc(item.id)}" aria-pressed="${selected}"><strong>${esc(item.title || 'Untitled broadcast')}</strong><span>${esc(item.location || 'All districts')}</span><small>${esc(item.priority || 'Information')} · ${esc(item.status || 'Draft')}</small></button>`;
  }).join('') : '<p class="broadcast-empty">No broadcasts match this view.</p>';
  list.querySelectorAll('[data-broadcast-id]').forEach(button => button.addEventListener('click', () => {
    state.broadcastIsNew = false;
    state.selectedBroadcastId = button.dataset.broadcastId;
    renderBroadcastWorkspace();
  }));

  const item = broadcasts.find(record => record.id === state.selectedBroadcastId);
  const isNew = state.broadcastIsNew || !item;
  document.getElementById('broadcastEditorHeading').textContent = isNew ? 'New Broadcast' : 'Edit Broadcast';
  document.getElementById('broadcastDraftBadge').textContent = isNew ? 'NEW · DRAFT' : `${item.priority || 'INFO'} · ${(item.status || 'Draft').toUpperCase()}`;
  document.getElementById('broadcastTitle').value = isNew ? '' : item.title || '';
  document.getElementById('broadcastMessage').value = isNew ? '' : item.message || '';
  document.getElementById('broadcastCategory').value = isNew ? 'Flood warning' : item.category || 'General';
  document.getElementById('broadcastArea').value = isNew ? 'All districts' : item.location || 'All districts';
  document.getElementById('broadcastAudience').value = isNew ? 'Public + PPS staff' : item.audience || 'Public + PPS staff';
  document.getElementById('broadcastChannel').value = isNew ? 'Push + in-app preview' : item.channel || 'In-app preview';
  document.getElementById('broadcastValidity').value = String(isNew ? 6 : item.valid_for_hours || 6);
  state.broadcastPriority = isNew ? 'Information' : item.priority || 'Information';
  state.broadcastReportId = isNew ? null : item.related_report_id || null;
  state.broadcastCentreId = isNew ? null : item.relief_centre_id || null;
  document.querySelectorAll('[data-severity]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.severity === state.broadcastPriority)));
  const publishDate = item?.publish_at ? new Date(item.publish_at) : null;
  document.getElementById('broadcastSchedule').value = item?.status?.toLowerCase().includes('scheduled') ? 'scheduled' : 'now';
  document.getElementById('scheduledTimeField').hidden = document.getElementById('broadcastSchedule').value !== 'scheduled';
  if (!isNew && publishDate && Number.isFinite(publishDate.getTime())) {
    const localDate = new Date(publishDate.getTime() - publishDate.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    document.getElementById('broadcastPublishAt').value = localDate;
  } else document.getElementById('broadcastPublishAt').value = '';
  const linkedReport = incidentsForBroadcast().find(record => record.id === state.broadcastReportId);
  const linkedCentre = (state.data.centres || []).find(record => record.id === state.broadcastCentreId);
  document.getElementById('broadcastIncidentReference').textContent = linkedReport ? `Incident · ${linkedReport.title}` : 'No incident reference';
  document.getElementById('broadcastPpsReference').textContent = linkedCentre ? `PPS · ${linkedCentre.title}` : 'No PPS reference';
  updateBroadcastPreview();
}

function incidentsForBroadcast() {
  return state.data.incidents || [];
}

function updateBroadcastPreview() {
  const title = document.getElementById('broadcastTitle').value.trim();
  const message = document.getElementById('broadcastMessage').value.trim();
  const audience = document.getElementById('broadcastAudience').value;
  const area = document.getElementById('broadcastArea').value;
  document.getElementById('broadcastTitleCount').textContent = `${document.getElementById('broadcastTitle').value.length} / 80`;
  document.getElementById('broadcastMessageCount').textContent = `${document.getElementById('broadcastMessage').value.length} / 450`;
  document.getElementById('phoneTitle').textContent = title || 'Your announcement title';
  document.getElementById('phoneMessage').textContent = message || 'Your announcement will appear here. This preview does not send an alert.';
  document.getElementById('phoneSeverity').textContent = `${state.broadcastPriority.toUpperCase()} - PREVIEW`;
  document.getElementById('phoneAlert').dataset.severity = state.broadcastPriority.toLowerCase();
  document.getElementById('broadcastPreviewArea').textContent = `${state.broadcastPreviewAudience === 'pps' ? 'PPS staff app preview' : audience} · ${area}`;
}

function addBroadcastReferences() {
  const report = incidentsForBroadcast().find(incidentIsPending) || incidentsForBroadcast()[0];
  const centre = (state.data.centres || [])[0];
  state.broadcastReportId = report?.id || null;
  state.broadcastCentreId = centre?.id || null;
  document.getElementById('broadcastIncidentReference').textContent = report ? `Incident · ${report.title}` : 'No incident reference';
  document.getElementById('broadcastPpsReference').textContent = centre ? `PPS · ${centre.title}` : 'No PPS reference';
  showNotice('Supabase references added to this broadcast draft.', 'success');
}

async function saveBroadcast(status) {
  const title = document.getElementById('broadcastTitle').value.trim();
  const message = document.getElementById('broadcastMessage').value.trim();
  if (!title || !message) {
    showNotice('Add a title and message before saving this broadcast.', 'error');
    document.getElementById(!title ? 'broadcastTitle' : 'broadcastMessage').focus();
    return;
  }
  const scheduled = status.startsWith('Scheduled');
  const publishInput = document.getElementById('broadcastPublishAt').value;
  if (scheduled && !publishInput) {
    document.getElementById('broadcastSchedule').value = 'scheduled';
    document.getElementById('scheduledTimeField').hidden = false;
    showNotice('Choose a date and time for the scheduled broadcast record.', 'error');
    document.getElementById('broadcastPublishAt').focus();
    return;
  }
  const payload = {
    title, message, status,
    category: document.getElementById('broadcastCategory').value,
    priority: state.broadcastPriority,
    location: document.getElementById('broadcastArea').value,
    audience: document.getElementById('broadcastAudience').value,
    channel: document.getElementById('broadcastChannel').value,
    publish_at: scheduled ? new Date(publishInput).toISOString() : status.startsWith('Published') ? new Date().toISOString() : null,
    valid_for_hours: Number(document.getElementById('broadcastValidity').value) || 6,
    related_report_id: state.broadcastReportId,
    relief_centre_id: state.broadcastCentreId,
    created_by: state.user.id,
    is_dummy: false,
    updated_at: new Date().toISOString(),
  };
  try {
    const id = state.broadcastIsNew ? null : state.selectedBroadcastId;
    const result = id
      ? await supabase.from(TABLES.broadcasts).update(payload).eq('id', id).eq('is_dummy', false).select('id').single()
      : await supabase.from(TABLES.broadcasts).insert(payload).select('id').single();
    if (result.error) throw result.error;
    const action = status.startsWith('Published') ? 'Saved published broadcast record' : status.startsWith('Scheduled') ? 'Saved scheduled broadcast record' : 'Saved broadcast draft';
    await appendAudit(`${action}: ${title}`, `${action}. No notification was sent.`, payload.location);
    state.broadcastIsNew = false;
    state.selectedBroadcastId = result.data.id;
    showNotice(status.startsWith('Published') ? 'Published status saved in Supabase. Push delivery is not connected.' : status.startsWith('Scheduled') ? 'Schedule saved in Supabase. Automated delivery is not connected.' : 'Broadcast draft saved to Supabase.', 'success');
    await loadData();
  } catch (error) {
    showError('Could not save broadcast', error);
  }
}

function renderVerificationWorkspace() {
  const incidents = state.data.incidents || [];
  const tasks = state.data.dispatch || [];
  const queueItems = [
    ...incidents.map(record => ({ kind: 'incidents', record })),
    ...tasks.map(record => ({ kind: 'dispatch', record })),
  ];
  const search = (document.getElementById('incidentSearch')?.value || '').trim().toLowerCase();
  const taskIsActive = task => !/complete|closed|resolved|cancelled/i.test(task.status || '');
  const taskIsResolved = task => !taskIsActive(task);
  const filtered = queueItems.filter(({ kind, record }) => {
    const matchesSearch = !search || `${record.id} ${record.title} ${record.location} ${record.description}`.toLowerCase().includes(search);
    const matchesFilter = state.incidentFeedFilter === 'pending' ? kind === 'incidents' && incidentIsPending(record)
      : state.incidentFeedFilter === 'active' ? kind === 'dispatch' && taskIsActive(record)
        : state.incidentFeedFilter === 'resolved' ? kind === 'dispatch' ? taskIsResolved(record) : !incidentIsPending(record)
          : true;
    return matchesSearch && matchesFilter;
  });
  let selectedItem = queueItems.find(item => item.kind === state.selectedControlKind && item.record.id === state.selectedControlId);
  if (!selectedItem || !filtered.some(item => item.kind === selectedItem.kind && item.record.id === selectedItem.record.id)) selectedItem = filtered[0] || queueItems[0];
  const selected = selectedItem?.record || null;
  const selectedKind = selectedItem?.kind || 'incidents';
  state.selectedControlId = selected?.id || null;
  state.selectedControlKind = selectedKind;

  const feed = document.getElementById('incidentFeed');
  feed.innerHTML = filtered.length ? filtered.map(({ kind, record }) => {
    const isSelected = kind === selectedKind && record.id === selected?.id;
    const isCritical = /critical/i.test(record.priority || '');
    const isMission = kind === 'dispatch';
    const type = isMission ? 'MISSION' : /sos|rescue/i.test(record.report_type || '') ? 'SOS' : 'REPORT';
    const statusLabel = isMission && taskIsActive(record) ? 'ACTIVE DISPATCH' : record.status || (isMission ? 'Mission' : 'Pending');
    return `<button type="button" class="incident-feed-card${isSelected ? ' is-selected' : ''}${isCritical ? ' is-critical' : ''}${isMission ? ' is-mission' : ''}" data-control-kind="${kind}" data-control-id="${esc(record.id)}" aria-pressed="${isSelected}">
      <span class="feed-card-top"><span>${type}-${esc(record.id.slice(0, 4).toUpperCase())}</span><time>${esc(timeAgo(record.created_at))}</time></span>
      <strong>${esc(record.title || record.report_type || 'Untitled report')}</strong>
      <span class="feed-card-location">${esc(record.location || 'Location not provided')}</span>
      <span class="feed-card-status">${esc(record.priority || 'Moderate')} · ${esc(statusLabel)}</span>
    </button>`;
  }).join('') : '<p class="incident-empty">No reports match this filter.</p>';
  feed.querySelectorAll('[data-control-id]').forEach(button => button.addEventListener('click', () => {
    state.selectedControlKind = button.dataset.controlKind;
    state.selectedControlId = button.dataset.controlId;
    renderVerificationWorkspace();
  }));

  const title = document.getElementById('selectedIncidentTitle');
  if (!selected) {
    document.getElementById('incidentWorkspaceTitle').textContent = 'INCIDENT & DISPATCH DOSSIER';
    document.getElementById('incidentPriorityBadge').textContent = 'NO ITEM';
    title.textContent = 'No queue item selected';
    document.getElementById('selectedIncidentMeta').textContent = 'There are no records in the unified queue.';
    document.getElementById('selectedIncidentCoordinates').textContent = 'Coordinates unavailable';
    document.getElementById('selectedIncidentDescription').textContent = 'No report or mission details to show.';
    document.getElementById('selectedIncidentPeople').textContent = '—';
    document.getElementById('selectedIncidentStatus').textContent = '—';
    document.getElementById('selectedIncidentTeam').textContent = 'Unassigned';
    document.getElementById('assessmentPriority').value = 'Moderate';
    ['verifyDispatchButton', 'verifyOnlyButton', 'rejectIncidentButton'].forEach(id => { document.getElementById(id).disabled = true; });
    document.getElementById('commandPeople').textContent = '—';
    document.getElementById('commandPriority').textContent = '—';
    document.getElementById('commandTriage').textContent = '—';
    document.getElementById('verifyDispatchButton').textContent = 'Verify & assign to PPS';
    document.getElementById('verifyOnlyButton').textContent = 'Verify only (hold)';
    document.getElementById('rejectIncidentButton').textContent = 'Flag / reject with reason';
    document.getElementById('rejectIncidentButton').classList.add('command-danger');
    document.getElementById('rejectIncidentButton').classList.remove('command-complete');
    renderMap();
    return;
  }

  const priority = String(selected.priority || 'Moderate');
  const isMission = selectedKind === 'dispatch';
  const linkedIncident = isMission ? incidents.find(incident => incident.id === selected.report_id) : selected;
  const assignedTask = isMission ? selected : tasks.find(task => task.report_id === selected.id && taskIsActive(task));
  document.getElementById('incidentWorkspaceTitle').textContent = `${isMission ? 'ACTIVE MISSION' : 'INCIDENT DOSSIER'} · ${selected.id.slice(0, 8).toUpperCase()}`;
  document.getElementById('incidentPriorityBadge').textContent = priority.toUpperCase();
  document.getElementById('incidentPriorityBadge').className = `incident-priority-badge${/critical/i.test(priority) ? ' is-critical' : ''}`;
  title.textContent = selected.title || selected.report_type || 'Incident report';
  document.getElementById('selectedIncidentMeta').textContent = `${isMission ? 'Dispatch mission' : selected.report_type || 'Incoming report'} · ${selected.location || 'Location not provided'} · ${timeAgo(selected.created_at)}`;
  const coordinates = linkedIncident?.lat != null && linkedIncident?.lng != null && Number.isFinite(Number(linkedIncident.lat)) && Number.isFinite(Number(linkedIncident.lng))
    ? `${Number(linkedIncident.lat).toFixed(4)}° N, ${Number(linkedIncident.lng).toFixed(4)}° E`
    : 'Coordinates not provided';
  document.getElementById('selectedIncidentCoordinates').textContent = coordinates;
  document.getElementById('selectedIncidentDescription').textContent = selected.description || linkedIncident?.description || 'No description was added to this record.';
  document.getElementById('selectedIncidentPeople').textContent = String(linkedIncident?.people ?? 0);
  document.getElementById('selectedIncidentStatus').textContent = selected.status || 'Pending review';
  document.getElementById('selectedIncidentTeam').textContent = assignedTask?.team || 'Unassigned';
  document.getElementById('commandPeople').textContent = `${linkedIncident?.people ?? 0} people`;
  document.getElementById('commandPriority').textContent = priority;
  document.getElementById('commandTriage').textContent = isMission ? 'Mission active' : incidentIsPending(selected) ? 'Pending review' : 'Reviewed';
  const prioritySelect = document.getElementById('assessmentPriority');
  prioritySelect.value = [...prioritySelect.options].some(option => option.value.toLowerCase() === priority.toLowerCase()) ? priority : 'Moderate';
  const centreSelect = document.getElementById('ppsInCharge');
  const centres = state.data.centres || [];
  centreSelect.innerHTML = `<option value="">Select relief centre</option>${centres.map(centre => `<option value="${esc(centre.id)}">${esc(centre.title)} · ${esc(centre.location || 'Area unavailable')}</option>`).join('')}`;
  const teamNames = [...new Set((state.data.staff || []).map(member => member.team).filter(Boolean))];
  const rescueUnit = document.getElementById('rescueUnit');
  rescueUnit.innerHTML = '<option value="">Select a team</option>' + teamNames.map(team => `<option>${esc(team)}</option>`).join('');
  rescueUnit.value = assignedTask?.team && teamNames.includes(assignedTask.team) ? assignedTask.team : teamNames[0] || '';
  const selectedCentre = centres.find(centre => centre.id === selected.centre_id || selected.description?.includes(`PPS: ${centre.title}`));
  centreSelect.value = selectedCentre?.id || centres[0]?.id || '';
  document.getElementById('autoAssignedPic').textContent = assignedTask?.team || 'No team assigned';
  document.getElementById('autoAssignedDetails').textContent = selectedCentre ? `${selectedCentre.title} · ${selectedCentre.location || 'Centre location unavailable'} · assignment saved to Supabase` : 'Select a PPS and team · no real responder is contacted.';
  document.getElementById('verifyDispatchButton').textContent = isMission ? 'Accept / advance mission' : 'Verify & assign to PPS';
  document.getElementById('verifyOnlyButton').textContent = isMission ? 'Mark on scene' : 'Verify only (hold)';
  document.getElementById('rejectIncidentButton').textContent = isMission ? 'Complete mission' : 'Flag / reject with reason';
  document.getElementById('rejectIncidentButton').classList.toggle('command-danger', !isMission);
  document.getElementById('rejectIncidentButton').classList.toggle('command-complete', isMission);
  document.getElementById('contactReporterButton').textContent = isMission ? 'Linked incident details' : 'Reporter contact details';
  document.getElementById('commandNotes').value = '';
  const selectedIsActive = isMission ? taskIsActive(selected) : incidentIsPending(selected);
  ['verifyDispatchButton', 'verifyOnlyButton', 'rejectIncidentButton'].forEach(id => { document.getElementById(id).disabled = !selectedIsActive; });
  renderMap();
}

function renderOverviewRecords() {
  renderFloodGauges();
  renderRainGauges();
  const centres = state.data.centres || [];
  const knownOccupancy = centres.reduce((sum, centre) => sum + (Number(centre.occupancy) || 0), 0);
  const knownCapacity = centres.reduce((sum, centre) => sum + (Number(centre.capacity) || 0), 0);
  document.getElementById('overviewCentres').innerHTML = centres.length ? centres.map(centre => {
    const occupancy = Number(centre.occupancy) || 0;
    const capacity = Number(centre.capacity) || 0;
    const percent = capacity ? Math.min(100, Math.round(occupancy / capacity * 100)) : 0;
    const full = /full|closed/i.test(centre.status || '') || (capacity > 0 && occupancy >= capacity);
    const verifiedOpen = /\b(open|active|operational)\b/i.test(centre.status || '');
    const statusClass = full ? 'capacity-full' : verifiedOpen ? 'capacity-open' : 'capacity-unknown';
    const sourceLink = centre.source_url
      ? `<a class="capacity-source" href="${esc(centre.source_url)}" target="_blank" rel="noopener noreferrer">Source: ${esc(centre.source_name || 'Public report')} ↗</a>`
      : '';
    return `<article class="capacity-row"><div class="capacity-name-line"><strong>${esc(centre.title)}</strong><span class="${statusClass}">${esc(centre.status || 'Status unknown')}</span></div><div class="capacity-count-line"><span>${capacity ? `${occupancy} / ${capacity} occupants` : 'Occupancy unavailable'}</span><strong>${capacity ? `${percent}%` : '—'}</strong></div><div class="capacity-track"><span class="${full ? 'is-full' : ''}" style="width:${capacity ? percent : 0}%"></span></div><small>${capacity ? `${Math.max(0, capacity - occupancy)} spaces remaining` : 'Capacity not reported'}</small>${sourceLink}</article>`;
  }).join('') : '<p class="overview-empty">No relief centres are recorded yet. Add a verified centre from PPS & Staff Monitor.</p>';
  document.getElementById('overviewCapacitySummary').textContent = knownCapacity
    ? `Known headcount: ${knownOccupancy} / ${knownCapacity} · saved centre records`
    : 'No capacity figures have been entered for these centres.';

  const incidents = state.data.incidents || [];
  const pending = incidents.filter(incidentIsPending);
  document.getElementById('overviewPendingSubhead').textContent = `${pending.length} awaiting verification · showing up to 3 reports`;
  document.getElementById('overviewPendingReports').innerHTML = pending.length ? pending.slice(0, 3).map(record => {
    const reportId = `RPT-${record.id.slice(0, 4).toUpperCase()}`;
    const href = `verification.html?report=${encodeURIComponent(record.id)}`;
    return `<article class="overview-report-row"><div class="overview-report-id"><strong>${esc(reportId)}</strong><span>${esc(record.priority || 'Moderate')}</span></div><div class="overview-report-main"><strong>${esc(record.title || record.report_type || 'Incident report')}</strong><span>${esc(record.location || 'Location not provided')} · ${esc(record.people ?? 0)} people</span><small>${esc(timeAgo(record.created_at))} · Pending verification</small></div><a href="${esc(href)}">Review report</a></article>`;
  }).join('') : '<p class="overview-empty">No reports are waiting for verification.</p>';

  const tasks = (state.data.dispatch || []).filter(task => !/complete|closed|resolved|cancelled/i.test(task.status || ''));
  const awaiting = tasks.filter(task => /await|unassigned/i.test(task.status || '')).length;
  const enRoute = tasks.filter(task => /en route/i.test(task.status || '')).length;
  const inProgress = tasks.filter(task => !/await|unassigned|en route/i.test(task.status || '')).length;
  document.getElementById('overviewDispatchSummary').textContent = `${awaiting} awaiting acceptance · ${enRoute} en route · ${inProgress} in progress · dispatch records`;
  document.getElementById('overviewDispatchTasks').innerHTML = tasks.length ? tasks.slice(0, 3).map(task => `<article class="overview-task-row"><div><strong>${esc(task.title)}</strong><span>${esc(task.location || 'Location not assigned')} · ${esc(task.team || 'Unassigned')}</span></div><span class="type-pill">${esc(task.status)}</span></article>`).join('') : '<p class="overview-empty">No open dispatch tasks.</p>';
  renderMap();
}

function renderRecords() {
  if (page === 'dashboard') {
    renderOverviewRecords();
    return;
  }
  if (page === 'verification') {
    renderVerificationWorkspace();
    return;
  }
  if (page === 'map') {
    renderMasterMapWorkspace();
    return;
  }
  if (page === 'broadcast') {
    renderBroadcastWorkspace();
    return;
  }
  const records = getVisibleRecords();
  const query = document.getElementById('recordSearch').value.trim().toLowerCase();
  const filtered = records.filter(record => JSON.stringify(record).toLowerCase().includes(query));
  document.getElementById('tableHead').innerHTML = '<tr><th>Type</th><th>Title</th><th>Status / role</th><th>Location</th><th>Details</th><th>Actions</th></tr>';
  document.getElementById('recordRows').innerHTML = filtered.length ? filtered.map(record => {
    const kind = kindForRecord(record);
    const details = [record.priority, record.team, record.people != null ? `${record.people} people` : '', record.quantity != null ? `Qty ${record.quantity}` : ''].filter(Boolean).join(' Â· ');
    const canEdit = kind !== 'audit' && kind !== 'accounts';
    const workflowAction = kind === 'incidents' && !/verified|reviewed|resolved|closed/i.test(record.status || '')
      ? `<button class="text-button" type="button" data-workflow-status="Verified" data-id="${esc(record.id)}" data-kind="incidents">Verify</button>`
      : kind === 'dispatch' && !/complete|closed|resolved/i.test(record.status || '')
        ? `<button class="text-button" type="button" data-workflow-status="${/en route/i.test(record.status || '') ? 'Completed' : 'En route'}" data-id="${esc(record.id)}" data-kind="dispatch">${/en route/i.test(record.status || '') ? 'Complete task' : 'Accept task'}</button>`
        : '';
    return `<tr><td><span class="type-pill">${esc(kindLabel(kind))}</span></td><td><strong>${esc(record.title)}</strong><small>${esc(record.id)}</small></td><td>${esc(record.status || 'â€”')}</td><td>${esc(record.location || 'â€”')}</td><td>${esc(details || record.description || record.message || 'â€”')}</td><td>${canEdit ? `<div class="row-actions">${workflowAction}<button class="text-button" type="button" data-edit="${esc(record.id)}" data-kind="${esc(kind)}">Edit</button><button class="text-button danger" type="button" data-delete="${esc(record.id)}" data-kind="${esc(kind)}">Delete</button></div>` : '<span>Read only</span>'}</td></tr>`;
  }).join('') : `<tr><td colspan="6" class="empty-state">${records.length ? 'No matching records.' : 'No records are in this Supabase table yet.'}</td></tr>`;
  document.querySelectorAll('[data-edit]').forEach(button => button.addEventListener('click', () => editRecord(button.dataset.kind, button.dataset.edit)));
  document.querySelectorAll('[data-delete]').forEach(button => button.addEventListener('click', () => removeRecord(button.dataset.kind, button.dataset.delete)));
  document.querySelectorAll('[data-workflow-status]').forEach(button => button.addEventListener('click', () => updateWorkflowStatus(button.dataset.kind, button.dataset.id, button.dataset.workflowStatus)));
  renderMap();
}

async function updateWorkflowStatus(kind, id, status) {
  const record = (state.data[kind] || []).find(item => item.id === id);
  if (!record || !confirm(`Set â€œ${record.title}â€ to â€œ${status}â€? This updates the real Supabase record.`)) return;
  try {
    const { error } = await supabase.from(TABLES[kind])
      .update({ status, updated_at: new Date().toISOString() })
      .eq('id', id).eq('is_dummy', false);
    if (error) throw error;
    await appendAudit(`Status updated: ${record.title}`, `Changed ${kind} status to ${status}`, record.location || '');
    showNotice(`Updated record status to ${status}.`, 'success');
  } catch (error) {
    showError('Could not update workflow status', error);
  }
}

async function appendAudit(title, description, location = '') {
  const { error } = await supabase.from(TABLES.audit).insert({
    kind: 'audit', title, description, location,
    actor_id: state.user.id, is_dummy: false,
  });
  if (error) throw error;
}

async function updateIncident(action) {
  if (state.selectedControlKind === 'dispatch') return updateMission(action);
  const record = (state.data.incidents || []).find(item => item.id === state.selectedControlId);
  if (!record) {
    showNotice('Select a report before applying a review action.', 'error');
    return;
  }
  if (!incidentIsPending(record)) {
    showNotice('This report has already been reviewed.', 'info');
    return;
  }
  const note = document.getElementById('commandNotes').value.trim();
  if (action === 'reject' && !note) {
    showNotice('Add a rejection reason in Operation command notes first.', 'error');
    document.getElementById('commandNotes').focus();
    return;
  }
  const priority = document.getElementById('assessmentPriority').value;
  const requirement = document.getElementById('dispatchRequirement').value;
  const team = document.getElementById('rescueUnit').value;
  const centre = (state.data.centres || []).find(item => item.id === document.getElementById('ppsInCharge').value);
  if (action === 'dispatch' && !centre) {
    showNotice('Select a PPS in charge before creating a dispatch record.', 'error');
    document.getElementById('ppsInCharge').focus();
    return;
  }
  if (action === 'dispatch' && !team) {
    showNotice('Add a real team to the staff directory before assigning this report.', 'error');
    document.getElementById('rescueUnit').focus();
    return;
  }
  const status = action === 'reject' ? 'Rejected' : 'Verified';
  const notes = note ? `${record.description || ''}${record.description ? '\n\n' : ''}Command note: ${note}` : record.description || '';
  const buttons = ['verifyDispatchButton', 'verifyOnlyButton', 'rejectIncidentButton'].map(id => document.getElementById(id));
  buttons.forEach(button => { button.disabled = true; });
  try {
    const { error } = await supabase.from(TABLES.incidents).update({
      status, priority, description: notes, updated_at: new Date().toISOString(),
    }).eq('id', record.id).eq('is_dummy', false);
    if (error) throw error;
    if (action === 'dispatch') {
      const { error: dispatchError } = await supabase.from(TABLES.dispatch).insert({
        report_id: record.id,
        title: `Response for: ${record.title || 'incident report'}`,
        status: 'Awaiting assignment',
        priority,
        location: record.location || '',
        team,
        description: `PPS: ${centre.title}. ${requirement}. ${note || 'Created from the Operations Control workspace.'} No responder notification is configured.`,
        is_dummy: false,
      });
      if (dispatchError) throw dispatchError;
    }
    const auditVerb = action === 'dispatch' ? 'Verified report and created dispatch record' : action === 'reject' ? 'Rejected report' : 'Verified report';
    await appendAudit(`${auditVerb}: ${record.title}`, `${auditVerb}. Priority: ${priority}.${note ? ` Note: ${note}` : ''}`, record.location || '');
    showNotice(action === 'dispatch' ? 'Report verified and a dispatch record was saved. No responder notification was sent.' : action === 'reject' ? 'Report rejected and the reason was audit logged.' : 'Report marked as verified.', 'success');
    await loadData();
  } catch (error) {
    showError('Could not update incident workflow', error);
  } finally {
    buttons.forEach(button => { button.disabled = false; });
  }
}

async function updateMission(action) {
  const mission = (state.data.dispatch || []).find(item => item.id === state.selectedControlId);
  if (!mission) {
    showNotice('Select a mission from the unified queue first.', 'error');
    return;
  }
  if (/complete|closed|resolved|cancelled/i.test(mission.status || '')) {
    showNotice('This mission is already completed.', 'info');
    return;
  }
  const note = document.getElementById('commandNotes').value.trim();
  const nextStatus = action === 'reject' ? 'Completed'
    : action === 'verify' ? 'On scene'
      : /await|unassigned/i.test(mission.status || '') ? 'En route' : 'On scene';
  const team = document.getElementById('rescueUnit').value || mission.team || 'Unassigned';
  const centre = (state.data.centres || []).find(item => item.id === document.getElementById('ppsInCharge').value);
  const buttons = ['verifyDispatchButton', 'verifyOnlyButton', 'rejectIncidentButton'].map(id => document.getElementById(id));
  buttons.forEach(button => { button.disabled = true; });
  try {
    const description = [mission.description, centre ? `PPS: ${centre.title}` : '', note ? `Command note: ${note}` : ''].filter(Boolean).join('\n');
    const { error } = await supabase.from(TABLES.dispatch).update({
      status: nextStatus, priority: document.getElementById('assessmentPriority').value,
      team, description, updated_at: new Date().toISOString(),
    }).eq('id', mission.id).eq('is_dummy', false);
    if (error) throw error;
    await appendAudit(`Mission updated: ${mission.title}`, `Mission status changed to ${nextStatus}. Team: ${team}.${note ? ` Note: ${note}` : ''}`, mission.location || '');
    showNotice(`Mission updated to ${nextStatus}. No responder notification is configured.`, 'success');
    await loadData();
  } catch (error) {
    showError('Could not update mission', error);
  } finally {
    buttons.forEach(button => { button.disabled = false; });
  }
}

async function renderMap() {
  if (page !== 'map' && page !== 'verification' && page !== 'dashboard') return;
  const mapPanel = page === 'map' ? document.getElementById('mapPanel') : null;
  const renderToken = ++state.mapRenderToken;
  if (mapPanel) mapPanel.hidden = false;
  const mapRecords = page === 'verification' ? state.data.incidents || []
    : page === 'dashboard' ? [...(state.data.incidents || []), ...(state.data.centres || [])]
      : page === 'map' ? getVisibleMapMarkers()
        : getVisibleRecords();
  const points = mapRecords.filter(record => record.lat != null && record.lng != null && Number.isFinite(Number(record.lat)) && Number.isFinite(Number(record.lng)));
  const host = document.getElementById(page === 'verification' ? 'incidentMap' : page === 'dashboard' ? 'overviewMap' : page === 'map' ? 'masterMap' : 'sampleMap');
  try {
    if (renderToken !== state.mapRenderToken) return;
    if (!state.map) {
      host.innerHTML = '<div class="map-load-message" role="status">Loading OpenStreetMap tiles…</div>';
      state.map = new Map({
        container: host,
        center: [101.5183, 3.0738],
        zoom: 11,
        attributionControl: true,
        style: {
          version: 8,
          sources: {
            osm: {
              type: 'raster',
              tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
              tileSize: 256,
              maxzoom: 19,
              attribution: '<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap contributors</a>',
            },
          },
          layers: [{ id: 'osm', type: 'raster', source: 'osm' }],
        },
      });
      state.map.addControl(new NavigationControl(), 'top-right');
      state.map.on('load', () => host.querySelector('.map-load-message')?.remove());
      state.map.on('error', event => {
        console.error('MapLibre / OpenStreetMap error', event.error || event);
        if (state.mapErrorShown) return;
        state.mapErrorShown = true;
        const detail = String(event.error?.message || event.message || 'No browser error detail was provided.').slice(0, 180);
        const requestUrl = event.error?.url || event.tile?.tileID?.canonical?.toString?.();
        showNotice(`MapLibre error: ${detail}${requestUrl ? ` · ${String(requestUrl).slice(0, 100)}` : ''}`, 'error');
      });
    }
    await new Promise(resolve => requestAnimationFrame(resolve));
    if (renderToken !== state.mapRenderToken) return;
    state.map.resize();
    state.markers.forEach(marker => marker.remove());
    state.markers = points.map(record => {
    const isCentre = record.kind === 'centres';
    const isCritical = /critical/i.test(record.priority || '');
    const marker = new Marker({ color: isCritical ? '#d96f68' : isCentre ? '#72b98b' : record.kind === 'roads' ? '#d7a855' : '#b9c47e' })
      .setLngLat([Number(record.lng), Number(record.lat)])
      .setPopup(new Popup({ offset: 18 }).setText(`${record.title || 'Record'} · ${record.location || 'Location unavailable'} · Supabase records`))
      .addTo(state.map);
    if (page === 'verification' && record.kind === 'incidents') marker.getElement().addEventListener('click', () => {
      state.selectedControlKind = 'incidents';
      state.selectedControlId = record.id;
      state.incidentFeedFilter = 'all';
      document.querySelectorAll('[data-feed-filter]').forEach(tab => tab.setAttribute('aria-pressed', String(tab.dataset.feedFilter === 'all')));
      renderVerificationWorkspace();
    });
    if (page === 'map') marker.getElement().addEventListener('click', () => {
      state.selectedMapKind = record.kind;
      state.mapQueueTab = record.kind;
      state.selectedMapId = record.id;
      document.querySelectorAll('[data-map-tab]').forEach(tab => tab.setAttribute('aria-pressed', String(tab.dataset.mapTab === record.kind)));
      renderMasterMapWorkspace();
    });
      return marker;
    });
    if (points.length) {
      const bounds = new LngLatBounds();
      points.forEach(record => bounds.extend([Number(record.lng), Number(record.lat)]));
      state.map.fitBounds(bounds, { padding: 64, maxZoom: 13, duration: 0 });
    }
  } catch (error) {
    console.error('Could not initialize the master map', error);
    if (!state.mapErrorShown) {
      state.mapErrorShown = true;
      showNotice(`The map could not start: ${error?.message || 'MapLibre initialization failed.'}`, 'error');
    }
  }
}

function kindsForPage() {
  const kinds = new Set([...DATA_KINDS, ...config.kinds, 'audit']);
  return [...kinds];
}

async function loadData() {
  const kinds = kindsForPage();
  const results = await Promise.all(kinds.map(async kind => {
    const orderColumn = ['gauges', 'rainGauges'].includes(kind) ? 'observed_at' : 'created_at';
    let query = supabase.from(TABLES[kind]).select('*').order(orderColumn, { ascending: false });
    if (kind !== 'accounts') query = query.eq('is_dummy', false);
    const { data, error } = await query;
    if (error) {
      const tableName = TABLES[kind];
      const missingOptionalGaugeTable = ['gauges', 'rainGauges'].includes(kind)
        && (error.code === 'PGRST205' || new RegExp(`could not find the table ['"]?public\\.${tableName}['"]? in the schema cache`, 'i').test(error.message || ''));
      if (missingOptionalGaugeTable) {
        if (kind === 'gauges') state.floodGaugeTableMissing = true;
        if (kind === 'rainGauges') state.rainGaugeTableMissing = true;
        return [kind, []];
      }
      throw error;
    }
    if (kind === 'gauges') state.floodGaugeTableMissing = false;
    if (kind === 'rainGauges') state.rainGaugeTableMissing = false;
    return [kind, (data || []).map(record => ({
      ...record,
      id: String(record.id ?? record.station_key),
      kind,
      isSampleData: false,
      ...(kind === 'accounts' ? { title: record.display_name || record.email, location: record.role, description: record.email } : {}),
      ...(kind === 'gauges' ? { location: record.district, status: 'JPS public observation' } : {}),
      ...(kind === 'rainGauges' ? { location: record.district, status: 'JPS rainfall observation' } : {}),
    }))];
  }));
  state.data = { ...state.data, ...Object.fromEntries(results) };
  renderSummaries();
  renderRecords();
  document.getElementById('pageNotice').hidden = true;
  if ((state.floodGaugeTableMissing || state.rainGaugeTableMissing) && !state.floodGaugeNoticeShown) {
    state.floodGaugeNoticeShown = true;
    showNotice('The rest of the app loaded. Run supabase/flood_gauge_snapshot.sql in Supabase SQL Editor to enable JPS water and rainfall readings.', 'info');
  }
}

function watchData() {
  const channel = supabase.channel(`teduh-${page}-${state.user.id}`);
  for (const kind of kindsForPage()) {
    channel.on('postgres_changes', {
      event: '*', schema: 'public', table: TABLES[kind],
    }, () => loadData().catch(error => showError('Could not refresh Supabase records', error)));
  }
  state.channel = channel;
  channel.subscribe(status => {
    if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
      showNotice('Supabase Realtime is not connected. Refresh the page to reload records.', 'error');
    }
  });
  loadData().catch(error => showError('Could not load Supabase records', error));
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
    const id = form.elements.recordId.value;
    const table = TABLES[kind];
    const payload = { ...values, is_dummy: false, updated_at: new Date().toISOString() };
    const result = id
      ? await supabase.from(table).update(payload).eq('id', id).eq('is_dummy', false).select('id').single()
      : await supabase.from(table).insert(payload).select('id').single();
    if (result.error) throw result.error;
    await appendAudit(`${id ? 'Updated' : 'Added'}: ${values.title || result.data.id}`, `${id ? 'Updated' : 'Added'} ${kind} record ${result.data.id}`);
    saved = true;
    resetForm();
    showNotice('Record saved. Connected Supabase views update automatically.', 'success');
  } catch (error) {
    showError(saved ? 'Record saved, but refresh failed' : 'Could not save record', error);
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
  document.getElementById('formHeading').textContent = 'Edit record';
  document.getElementById('cancelEdit').hidden = false;
  document.getElementById('formPanel').scrollIntoView({ behavior: 'smooth' });
}

function resetForm() {
  const form = document.getElementById('recordForm');
  form.reset();
  form.elements.recordId.value = '';
  document.getElementById('formHeading').textContent = 'Add a record';
  document.getElementById('cancelEdit').hidden = true;
  updateFormFields();
}

async function removeRecord(kind, id) {
  const record = (state.data[kind] || []).find(item => item.id === id);
  if (!record || !confirm(`Delete the real Supabase record â€œ${record.title}â€? This action cannot be undone.`)) return;
  try {
    const { error } = await supabase.from(TABLES[kind]).delete().eq('id', id).eq('is_dummy', false);
    if (error) throw error;
    await appendAudit(`Deleted: ${record.title}`, `Deleted ${kind} record ${id}`, record.location || '');
    showNotice('Record deleted. Connected Supabase views update automatically.', 'success');
  } catch (error) {
    showError('Could not delete record', error);
  }
}



async function start() {
  renderShell();
  if (!isSupabaseConfigured) {
    showNotice('Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY (or VITE_SUPABASE_ANON_KEY) to .env, then restart the app.', 'error');
    return;
  }
  try {
    const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
    if (sessionError) throw sessionError;
    const user = sessionData.session?.user;
    if (!user) { location.replace('index.html'); return; }
    const { data: profile, error: profileError } = await supabase.from('profiles')
      .select('id,email,display_name,role,status').eq('id', user.id).maybeSingle();
    if (profileError) throw profileError;
    const authorized = profile?.status === 'active' && profile.role === 'super_admin';
    if (!authorized) {
      showNotice('An active Super Admin profile is required. Sign in with an authorized account.', 'error');
      await supabase.auth.signOut();
      location.replace('index.html');
      return;
    }
    state.user = user;
    window.safeZoneAdministratorProfile = profile;
    supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT' || !session) location.replace('index.html');
    });
    watchData();
  } catch (error) { showError('Could not load Supabase records', error); }
}

start();
