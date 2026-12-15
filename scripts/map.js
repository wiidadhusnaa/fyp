
import { auth, db, isFirebaseConfigComplete } from './firebase.js';
import * as authSDK from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';

/* ==========================================
   01. FIREBASE AUTHENTICATION
========================================== */


/*
    DEMO MODE

    Allows fictional sample data to be viewed
    before Firebase has been configured.

    Disable this before production deployment.
*/

const DEVELOPMENT_DEMO_MODE = false;


/* ==========================================
   02. DOM REFERENCES
========================================== */

const $ = id => document.getElementById(id);

const SVG_NS = 'http://www.w3.org/2000/svg';

const appLayout = $('appLayout');

const mapViewport = $('mapViewport');

const operationalMap = $('operationalMap');

const mapScene = $('mapScene');

const markersLayer = $('markersLayer');

const searchDialog = $('searchDialog');


/* ==========================================
   03. SAMPLE INCIDENT RECORDS
========================================== */

/*
    IMPORTANT:

    x and y are schematic drawing coordinates.

    They are NOT latitude and longitude.

    These sample records do not represent
    actual emergency incidents.
*/

const incidents = [

    {
        id: 'SOS-024',
        layer: 'sos',
        type: 'Flood SOS',
        category: 'Critical SOS',
        location: 'Sungai Rasau',
        address: 'Kg. Sungai Rasau, Shah Alam',
        district: 'Petaling',
        severity: 'Critical',
        verification: 'Unverified',
        people: 4,
        time: '4 min ago (sample)',
        team: 'Team Bravo — assignment review',
        assignment: 'Unassigned — review Team Bravo',
        x: 175,
        y: 228,
        labelX: 32,
        labelY: 117,
        color: '#A92D32'
    },

    {
        id: 'RPT-023',
        layer: 'reports',
        type: 'Flood report',
        category: 'Flood report',
        location: 'Jalan Kebun',
        address: 'Jalan Kebun, Shah Alam',
        district: 'Klang',
        severity: 'High',
        verification: 'Pending verification',
        people: null,
        time: 'Sample report',
        team: 'Team Alpha — en route',
        assignment: 'Team Alpha — en route (sample)',
        x: 370,
        y: 40,
        labelX: 237,
        labelY: 51,
        color: '#916523'
    },

    {
        id: 'RPT-022',
        layer: 'reports',
        type: 'Hazard',
        category: 'Hazard',
        location: 'Shah Alam',
        address: 'Seksyen 13, Shah Alam',
        district: 'Petaling',
        severity: 'Normal',
        verification: 'Verified (sample)',
        people: null,
        time: 'Sample report',
        team: 'Unassigned — verified',
        assignment: 'Unassigned',
        x: 175,
        y: 314,
        labelX: 49,
        labelY: 314,
        color: '#916523'
    }

];


/* ==========================================
   04. SAMPLE PPS RECORDS
========================================== */

const centres = [

    {
        id: 'pps-001',
        layer: 'pps',
        name: 'Dewan Seksyen 7',
        label: 'PPS A',
        address: 'Seksyen 7, Shah Alam',
        status: 'Open',
        occupancy: 120,
        capacity: 300,
        district: 'Petaling',
        x: 535,
        y: 110,
        labelX: 470,
        labelY: 48,
        color: '#39734A'
    },

    {
        id: 'pps-002',
        layer: 'pps',
        name: 'Sekolah Contoh B',
        label: 'PPS B',
        address: 'Sample location, Shah Alam',
        status: 'Open',
        occupancy: 270,
        capacity: 300,
        district: 'Petaling',
        x: 535,
        y: 190,
        labelX: 432,
        labelY: 190,
        color: '#916523'
    },

    {
        id: 'pps-003',
        layer: 'pps',
        name: 'Dewan Contoh C',
        label: 'PPS C',
        address: 'Sample location, Shah Alam',
        status: 'Closed',
        occupancy: null,
        capacity: null,
        district: 'Petaling',
        x: 535,
        y: 228,
        labelX: 438,
        labelY: 245,
        color: '#424B32'
    }

];


/* ==========================================
   05. SAMPLE RESCUE TEAMS
========================================== */

const teams = [

    {
        id: 'team-alpha',
        layer: 'teams',
        name: 'Team Alpha',
        label: 'Team Alpha',
        address: 'Sample responder position',
        status: 'En route',
        mission: 'RPT-023',
        x: 370,
        y: 160,
        labelX: 266,
        labelY: 129,
        color: '#365E80'
    },

    {
        id: 'team-bravo',
        layer: 'teams',
        name: 'Team Bravo',
        label: 'Team Bravo',
        address: 'Sample responder position',
        status: 'Assignment review',
        mission: 'SOS-024',
        x: 280,
        y: 228,
        labelX: 190,
        labelY: 243,
        color: '#365E80'
    }

];


/* ==========================================
   06. SAMPLE ROAD CONDITION
========================================== */

const road = {

    id: 'road-001',

    layer: 'roads',

    name: 'Jalan Contoh 4',

    label: 'Road alert',

    address: 'Illustrative road segment',

    status: 'Closed',

    reason: 'Reported flooding — sample condition',

    x: 440,

    y: 228,

    labelX: 270,

    labelY: 310,

    color: '#A92D32'

};


/* ==========================================
   07. LOCAL APPLICATION STATE
========================================== */

const state = {

    selectedId: 'SOS-024',

    district: 'all',

    severity: 'all',

    incidentType: 'all',

    searchMode: 'select',

    layers: {
        sos: true,
        reports: true,
        pps: true,
        teams: true,
        roads: true
    },

    zoom: 1,

    panX: 0,

    panY: 0,

    routeStart: null,

    routeEnd: incidents[0],

    routeMode: null,

    roadHistory: []

};


/* ==========================================
   08. HELPER FUNCTIONS
========================================== */

function element(tag, className, text) {

    const node = document.createElement(tag);

    if (className) {
        node.className = className;
    }

    if (text !== undefined && text !== null) {
        node.textContent = String(text);
    }

    return node;
}


function svgElement(tag, attributes = {}) {

    const node = document.createElementNS(
        SVG_NS,
        tag
    );

    for (const [name, value] of
        Object.entries(attributes)) {

        node.setAttribute(name, String(value));

    }

    return node;
}


function createLink(text, url, className) {

    const link = element(
        'a',
        className,
        text
    );

    link.href = url;

    return link;
}


function refreshIcons() {

    if (window.lucide) {
        window.lucide.createIcons();
    }

}


function getRecords() {

    return [
        ...incidents,
        ...centres,
        ...teams,
        road
    ];

}


function findRecord(id) {

    return getRecords().find(
        record => record.id === id
    );

}


function recordName(record) {

    return record.name || record.id;

}


function isIncident(record) {

    return record.layer === 'sos'
        || record.layer === 'reports';

}


function knownOccupancy(centre) {

    return Number.isFinite(centre.occupancy)
        && Number.isFinite(centre.capacity)
        && centre.capacity > 0;

}


function remainingSpaces(centre) {

    if (!knownOccupancy(centre)) {
        return null;
    }

    return Math.max(
        0,
        centre.capacity - centre.occupancy
    );

}


function schematicDistance(a, b) {

    return Math.hypot(
        a.x - b.x,
        a.y - b.y
    );

}


/* ==========================================
   09. TOAST NOTIFICATIONS
========================================== */

let toastTimer;


function showToast(text) {

    clearTimeout(toastTimer);

    $('toast').textContent = text;

    $('toast').hidden = false;

    toastTimer = setTimeout(() => {

        $('toast').hidden = true;

    }, 4000);

}


/* ==========================================
   10. MALAYSIA CLOCK
========================================== */

const clockFormatter = new Intl.DateTimeFormat(
    'en-GB',
    {
        timeZone: 'Asia/Kuala_Lumpur',
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23'
    }
);


function updateClock() {

    $('malaysiaClock').textContent =
        clockFormatter.format(new Date()) + ' MYT';

}


updateClock();

setInterval(updateClock, 1000);


/* ==========================================
   11. INCIDENT FILTERING
========================================== */

function incidentMatches(record) {

    const districtMatches =

        state.district === 'all'
        || record.district === state.district;


    const severityMatches =

        state.severity === 'all'
        || record.severity === state.severity;


    const typeMatches =

        state.incidentType === 'all'
        || record.layer === state.incidentType;


    return districtMatches
        && severityMatches
        && typeMatches;

}


function filteredIncidents() {

    const priority = {
        Critical: 0,
        High: 1,
        Normal: 2
    };

    return incidents

        .filter(incidentMatches)

        .sort((a, b) =>

            priority[a.severity]
            - priority[b.severity]

        );

}


/* ==========================================
   12. RENDER INCIDENT QUEUE
========================================== */

function renderIncidentQueue() {

    const list = $('incidentList');

    const records = filteredIncidents();

    list.replaceChildren();

    $('queueSummary').textContent =

        'Priority first · '
        + records.length
        + ' matching incidents';


    if (!records.length) {

        list.appendChild(

            element(
                'p',
                'empty-state',
                'No incidents match the selected filters.'
            )

        );

        return;

    }


    for (const incident of records) {

        const card = element(
            'button',
            'incident-card'
        );

        card.type = 'button';

        card.classList.toggle(
            'selected',
            state.selectedId === incident.id
        );

        card.setAttribute(
            'aria-pressed',
            String(state.selectedId === incident.id)
        );


        const category = element(
            'span',
            'incident-type',
            incident.category
        );

        category.classList.add(

            incident.severity === 'Critical'
                ? 'danger-text'
                : 'warning-text'

        );


        card.append(

            element('strong', '', incident.id),

            category,

            element(
                'span',
                'incident-location',
                incident.location
            ),

            element(
                'span',
                'incident-team',
                incident.team
            )

        );


        card.addEventListener('click', () => {

            selectRecord(incident.id, true);

        });


        list.appendChild(card);

    }

}


/* ==========================================
   13. FILTER EVENTS
========================================== */

function applyFilters() {

    const selected = findRecord(state.selectedId);

    if (
        selected
        && isIncident(selected)
        && !incidentMatches(selected)
    ) {

        state.selectedId = null;

    }

    renderIncidentQueue();

    renderMapMarkers();

    renderInspector();

}


$('districtFilter').addEventListener(
    'change',
    event => {

        state.district = event.target.value;

        applyFilters();

    }
);


$('severityFilter').addEventListener(
    'change',
    event => {

        state.severity = event.target.value;

        applyFilters();

    }
);


$('incidentTypeFilter').addEventListener(
    'change',
    event => {

        state.incidentType = event.target.value;

        applyFilters();

    }
);


/* ==========================================
   14. COLLAPSE INCIDENT QUEUE
========================================== */

$('toggleQueue').addEventListener('click', () => {

    const hidden = !$('queueBody').hidden;

    $('queueBody').hidden = hidden;

    $('toggleQueue').textContent =
        hidden ? '+' : '−';

    $('toggleQueue').setAttribute(
        'aria-expanded',
        String(!hidden)
    );

});


/* ==========================================
   15. MAP MARKER RENDERING
========================================== */

function markerVisible(record) {

    if (!state.layers[record.layer]) {
        return false;
    }

    if (isIncident(record)) {
        return incidentMatches(record);
    }

    if (
        record.layer === 'pps'
        && state.district !== 'all'
    ) {

        return record.district === state.district;

    }

    return true;

}


function markerLabel(record) {

    if (record.layer === 'sos') {
        return record.id + ' · SOS';
    }

    if (record.layer === 'reports') {

        return record.id + ' · '
            + (record.id === 'RPT-023'
                ? 'Flood'
                : 'Hazard');

    }

    if (record.layer === 'roads') {

        return road.status === 'Closed'
            ? 'Closed road'
            : 'Open road';

    }

    return record.label || recordName(record);

}


function markerColor(record) {

    if (record.layer === 'roads') {

        return road.status === 'Closed'
            ? '#A92D32'
            : '#39734A';

    }

    return record.color;

}


function createMarker(record) {

    const color = markerColor(record);

    const label = markerLabel(record);

    const labelWidth = Math.max(
        70,
        label.length * 6.1 + 24
    );


    // Prevent labels extending outside the canvas.

    const labelX = Math.min(
        Math.max(record.labelX, 4),
        556 - labelWidth
    );

    const labelY = Math.min(
        Math.max(record.labelY, 4),
        322
    );


    const group = svgElement('g', {

        class: 'svg-marker',

        tabindex: 0,

        role: 'button',

        'aria-label':
            recordName(record)
            + ', '
            + (record.status || record.severity),

        'data-record-id': record.id

    });


    if (state.selectedId === record.id) {

        group.classList.add('selected');

    }


    const ring = svgElement('circle', {

        cx: record.x,
        cy: record.y,
        r: 13,
        stroke: color,
        class: 'selection-ring'

    });


    const dot = svgElement('circle', {

        cx: record.x,
        cy: record.y,
        r: 8,
        fill: color,
        class: 'marker-dot'

    });


    const connector = svgElement('line', {

        x1: record.x,
        y1: record.y,
        x2: labelX + labelWidth / 2,
        y2: labelY + 12,

        stroke: color,
        'stroke-width': 1,
        opacity: 0.55

    });


    const background = svgElement('rect', {

        x: labelX,
        y: labelY,
        width: labelWidth,
        height: 24,
        rx: 6,
        stroke: color,
        class: 'marker-label'

    });


    const labelDot = svgElement('circle', {

        cx: labelX + 10,
        cy: labelY + 12,
        r: 4,
        fill: color

    });


    const text = svgElement('text', {

        x: labelX + 19,
        y: labelY + 16,
        class: 'marker-text'

    });

    text.textContent = label;


    group.append(
        connector,
        ring,
        dot,
        background,
        labelDot,
        text
    );


    if (record.layer === 'pps') {

        const symbol = svgElement('text', {

            x: record.x,
            y: record.y + 4,

            fill: '#FFFFFF',
            'font-size': 12,
            'font-weight': 700,
            'text-anchor': 'middle',

            'pointer-events': 'none'

        });

        symbol.textContent =
            record.status === 'Closed' ? '−' : '+';

        group.appendChild(symbol);

    }


    function activate(event) {

        event.stopPropagation();

        if (state.searchMode === 'start') {

            setRoutePoint('start', record);

        } else if (state.searchMode === 'end') {

            setRoutePoint('end', record);

        } else {

            selectRecord(record.id);

        }

    }


    group.addEventListener('click', activate);

    group.addEventListener('keydown', event => {

        if (event.key === 'Enter' || event.key === ' ') {

            event.preventDefault();

            activate(event);

        }

    });


    return group;

}


function renderMapMarkers() {

    markersLayer.replaceChildren();


    for (const record of getRecords()) {

        if (markerVisible(record)) {

            markersLayer.appendChild(
                createMarker(record)
            );

        }

    }


    $('roadLayer').style.display =

        state.layers.roads ? '' : 'none';

}


/* ==========================================
   16. MAP SELECTION
========================================== */

function selectRecord(id, focusMap = false) {

    const record = findRecord(id);

    if (!record) {
        return;
    }

    state.selectedId = id;


    // Selecting a search result makes
    // its corresponding layer visible.

    state.layers[record.layer] = true;


    if (isIncident(record) && !incidentMatches(record)) {

        state.district = 'all';

        state.severity = 'all';

        state.incidentType = 'all';

        $('districtFilter').value = 'all';

        $('severityFilter').value = 'all';

        $('incidentTypeFilter').value = 'all';

    }


    if (
        record.layer === 'pps'
        && state.district !== 'all'
        && record.district !== state.district
    ) {

        state.district = 'all';

        $('districtFilter').value = 'all';

    }


    if (focusMap) {

        focusOnRecord(record);

    }


    renderLayerButtons();

    renderIncidentQueue();

    renderMapMarkers();

    renderInspector();

}


/* ==========================================
   17. MAP ZOOM AND PAN
========================================== */

function updateMapTransform() {

    const z = state.zoom;

    // Keep the schematic within view.

    state.panX = Math.min(
        0,
        Math.max(560 - 560 * z, state.panX)
    );

    state.panY = Math.min(
        0,
        Math.max(350 - 350 * z, state.panY)
    );


    mapScene.setAttribute(

        'transform',

        'translate('
        + state.panX
        + ' '
        + state.panY
        + ') scale('
        + state.zoom
        + ')'

    );


    $('zoomIn').disabled = state.zoom >= 3;

    $('zoomOut').disabled = state.zoom <= 1;

}


function changeZoom(amount) {

    const previous = state.zoom;

    const next = Math.min(
        3,
        Math.max(1, previous + amount)
    );


    const centreX =

        (280 - state.panX) / previous;


    const centreY =

        (175 - state.panY) / previous;


    state.zoom = next;

    state.panX = 280 - centreX * next;

    state.panY = 175 - centreY * next;


    updateMapTransform();

}


function focusOnRecord(record) {

    state.zoom = 1.5;

    state.panX = 280 - record.x * state.zoom;

    state.panY = 175 - record.y * state.zoom;

    updateMapTransform();

}


function recenter() {

    state.zoom = 1;

    state.panX = 0;

    state.panY = 0;

    updateMapTransform();

}


$('zoomIn').addEventListener(
    'click',
    () => changeZoom(0.25)
);


$('zoomOut').addEventListener(
    'click',
    () => changeZoom(-0.25)
);


$('recenterMap').addEventListener(
    'click',
    recenter
);


/* ==========================================
   18. DRAGGING THE MAP
========================================== */

let drag = null;

let suppressMapClick = false;


mapViewport.addEventListener(
    'pointerdown',
    event => {

        if (
            event.target.closest('.svg-marker')
            || state.searchMode !== 'select'
            || state.zoom <= 1
        ) {
            return;
        }

        const matrix = operationalMap.getScreenCTM();

        if (!matrix) {
            return;
        }

        drag = {

            pointerId: event.pointerId,

            x: event.clientX,

            y: event.clientY,

            startX: state.panX,

            startY: state.panY,

            matrix: matrix.inverse()

        };

        mapViewport.setPointerCapture(
            event.pointerId
        );

        mapViewport.classList.add('dragging');

    }
);


mapViewport.addEventListener(
    'pointermove',
    event => {

        if (!drag) {
            return;
        }

        const start = new DOMPoint(
            drag.x,
            drag.y
        ).matrixTransform(drag.matrix);


        const current = new DOMPoint(
            event.clientX,
            event.clientY
        ).matrixTransform(drag.matrix);


        const dx = current.x - start.x;

        const dy = current.y - start.y;


        if (Math.abs(dx) + Math.abs(dy) > 3) {

            suppressMapClick = true;

        }

        state.panX = drag.startX + dx;

        state.panY = drag.startY + dy;

        updateMapTransform();

    }
);


function finishDrag() {

    drag = null;

    mapViewport.classList.remove('dragging');

    setTimeout(() => {

        suppressMapClick = false;

    }, 100);

}


mapViewport.addEventListener(
    'pointerup',
    finishDrag
);


mapViewport.addEventListener(
    'pointercancel',
    finishDrag
);


mapViewport.addEventListener(
    'keydown',
    event => {

        if (event.target !== mapViewport) {
            return;
        }

        const movements = {

            ArrowLeft: [30, 0],

            ArrowRight: [-30, 0],

            ArrowUp: [0, 30],

            ArrowDown: [0, -30]

        };

        const movement = movements[event.key];

        if (!movement) {
            return;
        }

        event.preventDefault();

        state.panX += movement[0];

        state.panY += movement[1];

        updateMapTransform();

    }
);


/* ==========================================
   19. MAP LAYER VISIBILITY
========================================== */

const layerNames = {

    sos: 'SOS',

    reports: 'Reports',

    pps: 'PPS',

    teams: 'Teams',

    roads: 'Roads'

};


function renderLayerButtons() {

    document.querySelectorAll('[data-layer]')

        .forEach(button => {

            const layer = button.dataset.layer;

            const visible = state.layers[layer];

            button.setAttribute(
                'aria-pressed',
                String(visible)
            );

            button.textContent =

                (visible ? '✓ ' : '')
                + layerNames[layer];

        });

}


document.querySelectorAll('[data-layer]')

    .forEach(button => {

        button.addEventListener('click', () => {

            const layer = button.dataset.layer;

            state.layers[layer] = !state.layers[layer];

            renderLayerButtons();

            renderMapMarkers();

        });

    });


$('layersButton').addEventListener(
    'click',
    () => {

        $('layerControls').scrollIntoView({

            behavior: 'smooth',

            block: 'center'

        });

        $('layerControls')
            .querySelector('button')
            .focus();

    }
);


$('legendButton').addEventListener(
    'click',
    () => {

        $('mapLegend').hidden =
            !$('mapLegend').hidden;

    }
);


/* ==========================================
   20. CONTEXTUAL INCIDENT INSPECTOR
========================================== */

function renderInspector() {

    const details = $('selectedDetails');

    details.replaceChildren();

    const record = findRecord(state.selectedId);

    const related = $('incidentRelatedActions');


    related.hidden = !record || !isIncident(record);


    if (!record) {

        $('inspectorHeading').textContent =
            'Location details';

        details.appendChild(

            element(
                'p',
                'small-description',
                'Select an incident, PPS or rescue team on the map.'
            )

        );

        return;

    }


    /* Incident Information */

    if (isIncident(record)) {

        $('inspectorHeading').textContent =
            'Incident details';


        const title = element(

            'strong',

            'selected-record-title',

            record.id + ' · ' + record.type

        );


        const status = element(

            'p',

            'selected-record-status',

            record.severity
            + ' · '
            + record.verification

        );


        status.classList.add(

            record.severity === 'Critical'
                ? 'danger-text'
                : 'warning-text'

        );


        const description = [

            record.people !== null
                ? record.people + ' reported people'
                : 'People count unavailable',

            record.time,

            record.location

        ].join(' · ');


        details.append(

            title,

            status,

            element(
                'p',
                'selected-record-description',
                description
            ),

            element(
                'p',
                'selected-record-description',
                record.address
            ),

            createLink(

                'Verify incident',

                'verification.html?id='
                + encodeURIComponent(record.id),

                'map-control primary-control'

            )

        );


        $('assignedTeam').textContent =
            record.assignment;

        $('assignedTeam').className =

            record.assignment.startsWith('Unassigned')
                ? 'danger-text'
                : 'success-text';


        $('assignTeamLink').href =

            'dispatch.html?id='
            + encodeURIComponent(record.id);


        $('teamStatusLink').href =

            'dispatch.html?id='
            + encodeURIComponent(record.id);


        renderNearestPPS(record);

        return;

    }


    /* Relief Centre Information */

    if (record.layer === 'pps') {

        $('inspectorHeading').textContent =
            'Relief centre details';

        details.append(

            element(
                'strong',
                'selected-record-title',
                record.name
            ),

            element(
                'p',
                'selected-record-status',
                record.status
            ),

            element(
                'p',
                'selected-record-description',
                record.address
            )

        );


        if (knownOccupancy(record)) {

            details.append(

                element(

                    'p',

                    'selected-record-description',

                    record.occupancy
                    + ' / '
                    + record.capacity
                    + ' occupants'

                ),

                element(

                    'p',

                    'selected-record-description',

                    remainingSpaces(record)
                    + ' spaces remaining'

                )

            );

        } else {

            details.appendChild(

                element(
                    'p',
                    'selected-record-description',
                    'Occupancy unavailable'
                )

            );

        }


        details.appendChild(

            createLink(

                'View PPS',

                'pps.html?id='
                + encodeURIComponent(record.id),

                'map-control primary-control'

            )

        );


        if (record.status === 'Closed') {

            details.appendChild(

                element(
                    'p',
                    'danger-text',
                    'Not accepting arrivals'
                )

            );

        }


        appendRoutePointActions(details, record);

        return;

    }


    /* Rescue Team Information */

    if (record.layer === 'teams') {

        $('inspectorHeading').textContent =
            'Rescue team details';

        details.append(

            element(
                'strong',
                'selected-record-title',
                record.name
            ),

            element(
                'p',
                'selected-record-status',
                record.status
            ),

            element(
                'p',
                'selected-record-description',
                'Linked record: ' + record.mission
            ),

            element(
                'p',
                'selected-record-description',
                'Live GPS unavailable'
            ),

            createLink(

                'View rescue dispatch',

                'dispatch.html?id='
                + encodeURIComponent(record.mission),

                'map-control primary-control'

            )

        );

        appendRoutePointActions(details, record);

        return;

    }


    /* Road Condition Information */

    if (record.layer === 'roads') {

        $('inspectorHeading').textContent =
            'Road condition';

        details.append(

            element(
                'strong',
                'selected-record-title',
                road.name
            ),

            element(
                'p',
                road.status === 'Closed'
                    ? 'danger-text'
                    : 'success-text',
                road.status
            ),

            element(
                'p',
                'selected-record-description',
                road.reason
            )

        );

    }

}


/* ==========================================
   21. USE RECORD AS ROUTE POINT
========================================== */

function appendRoutePointActions(container, record) {

    const actions = element(
        'div',
        'inline-actions'
    );


    for (const type of ['start', 'end']) {

        const button = element(

            'button',

            'map-control',

            type === 'start'
                ? 'Set as start'
                : 'Set as destination'

        );

        button.type = 'button';


        button.addEventListener('click', () => {

            setRoutePoint(type, record);

            $('routePlanner').scrollIntoView({

                behavior: 'smooth',

                block: 'nearest'

            });

        });

        actions.appendChild(button);

    }


    container.appendChild(actions);

}


$('closeInspector').addEventListener(
    'click',
    () => {

        state.selectedId = null;

        renderInspector();

        renderIncidentQueue();

        renderMapMarkers();

    }
);


/* ==========================================
   22. NEARBY PPS CALCULATIONS
========================================== */

/*
    Proximity is calculated using schematic
    canvas positions, not geographic distance.

    No real kilometre or travel time is
    generated by this demonstration.
*/

function nearbyCentres(origin) {

    return centres

        .filter(centre =>

            centre.status === 'Open'

            && remainingSpaces(centre) !== null

            && remainingSpaces(centre) > 0

        )

        .sort((a, b) =>

            schematicDistance(origin, a)
            - schematicDistance(origin, b)

        );

}


function renderNearestPPS(origin) {

    const container = $('nearestPPS');

    container.replaceChildren();

    const nearest = nearbyCentres(origin)[0];


    if (!nearest) {

        container.appendChild(

            element(
                'p',
                'small-description',
                'No available sample PPS found.'
            )

        );

        return;

    }


    const percentage =

        nearest.occupancy / nearest.capacity * 100;


    const progress = element(
        'div',
        'nearest-progress'
    );

    const fill = element('span');

    fill.style.width =

        Math.min(100, percentage) + '%';

    fill.style.background =

        percentage >= 85
            ? '#916523'
            : '#39734A';

    progress.appendChild(fill);


    container.append(

        element(
            'strong',
            'nearest-name',
            nearest.name
        ),

        element(
            'p',
            'nearest-capacity',
            nearest.occupancy
            + ' / '
            + nearest.capacity
            + ' occupants · '
            + remainingSpaces(nearest)
            + ' spaces'
        ),

        progress,

        element(
            'p',
            'small-description',
            'Schematic proximity · distance unverified'
        )

    );

}


/* ==========================================
   23. NEARBY PPS DIALOG
========================================== */

$('nearbyPPSButton').addEventListener(
    'click',
    () => {

        const selected = findRecord(state.selectedId);

        if (!selected) {

            showToast('Select an incident first.');

            return;

        }


        const list = $('nearbyPPSList');

        list.replaceChildren();

        const records = nearbyCentres(selected);


        if (!records.length) {

            list.appendChild(

                element(
                    'p',
                    'empty-state',
                    'No available sample relief centres.'
                )

            );

        }


        for (const centre of records) {

            const card = element(
                'div',
                'nearby-pps-card'
            );


            card.append(

                element('h3', '', centre.name),

                element('p', '', centre.address),

                element(

                    'p',

                    'success-text',

                    centre.status
                    + ' · '
                    + remainingSpaces(centre)
                    + ' available spaces'

                )

            );


            const routeButton = element(

                'button',

                'button button-primary',

                'Use as destination'

            );

            routeButton.type = 'button';


            routeButton.addEventListener(
                'click',
                () => {

                    setRoutePoint('start', selected);

                    setRoutePoint('end', centre);

                    $('nearbyDialog').close();

                    $('routePlanner').scrollIntoView({

                        behavior: 'smooth',

                        block: 'center'

                    });

                }
            );


            card.append(

                routeButton,

                createLink(

                    'View PPS information',

                    'pps.html?id='
                    + encodeURIComponent(centre.id),

                    'button button-secondary'

                )

            );

            list.appendChild(card);

        }


        $('nearbyDialog').showModal();

    }
);


/* ==========================================
   24. LOCATION SEARCH
========================================== */

function searchRecords(query) {

    const term = query.trim().toLowerCase();

    return getRecords().filter(record => {

        const content = [

            record.id,

            record.name,

            record.label,

            record.location,

            record.address,

            record.type,

            record.status,

            record.district

        ]

        .filter(Boolean)

        .join(' ')

        .toLowerCase();


        return content.includes(term);

    });

}


function renderSearchResults(query = '') {

    const results = searchRecords(query);

    const container = $('locationSearchResults');

    container.replaceChildren();


    if (!results.length) {

        container.appendChild(

            element(

                'p',

                'empty-state',

                'No sample location found. Real address search requires a geocoding service.'

            )

        );

    }


    for (const record of results) {

        const button = element(
            'button',
            'search-result'
        );

        button.type = 'button';


        const icon = element('i');

        icon.setAttribute(

            'data-lucide',

            record.layer === 'pps'
                ? 'house'
                : record.layer === 'teams'
                    ? 'truck'
                    : 'map-pin'

        );


        const description = element(
            'div',
            'search-result-text'
        );


        description.append(

            element(
                'strong',
                '',
                recordName(record)
            ),

            element(
                'span',
                '',
                record.address || record.location
            ),

            element(
                'span',
                'search-result-type',
                record.layer.toUpperCase()
            )

        );


        button.append(icon, description);


        button.addEventListener('click', () => {

            const mode = state.searchMode;

            searchDialog.close();


            if (mode === 'start' || mode === 'end') {

                setRoutePoint(mode, record);

            } else {

                selectRecord(record.id, true);

            }

        });


        container.appendChild(button);

    }


    // Allow selecting a schematic point directly.

    if (state.searchMode !== 'select') {

        const pickButton = element(

            'button',

            'button button-secondary',

            'Select a point directly on the map'

        );

        pickButton.type = 'button';


        pickButton.addEventListener('click', () => {

            searchDialog.close();

            mapViewport.classList.add(
                'picking-point'
            );

            mapViewport.scrollIntoView({

                behavior: 'smooth',

                block: 'center'

            });

            showToast(

                'Click the schematic map to select your '
                + state.searchMode
                + ' point.'

            );

        });

        container.appendChild(pickButton);

    }


    refreshIcons();

}


function openSearch(mode = 'select') {

    state.searchMode = mode;

    $('searchTitle').textContent =

        mode === 'start'
            ? 'Select starting point'
            : mode === 'end'
                ? 'Select destination'
                : 'Search location';


    $('locationSearchInput').value = '';

    renderSearchResults();


    // Fullscreen must be exited before
    // opening a document-level dialog.

    exitMapFullscreen();


    if (!searchDialog.open) {

        searchDialog.showModal();

    }

    $('locationSearchInput').focus();

}


$('locationSearchInput').addEventListener(
    'input',
    event => renderSearchResults(event.target.value)
);


$('searchLocation').addEventListener(
    'click',
    () => openSearch()
);


$('headerSearch').addEventListener(
    'click',
    () => openSearch()
);


$('startPointButton').addEventListener(
    'click',
    () => openSearch('start')
);


$('endPointButton').addEventListener(
    'click',
    () => openSearch('end')
);


searchDialog.addEventListener('cancel', () => {

    state.searchMode = 'select';

    mapViewport.classList.remove('picking-point');

});


/* ==========================================
   25. SELECT POINT DIRECTLY ON MAP
========================================== */

mapViewport.addEventListener('click', event => {

    if (
        state.searchMode === 'select'
        || suppressMapClick
        || event.target.closest('.svg-marker')
        || !mapViewport.classList.contains('picking-point')
    ) {

        return;

    }


    const matrix = mapScene.getScreenCTM();

    if (!matrix) {
        return;
    }


    const point = new DOMPoint(

        event.clientX,

        event.clientY

    ).matrixTransform(matrix.inverse());


    if (
        point.x < 0
        || point.x > 560
        || point.y < 0
        || point.y > 350
    ) {

        return;

    }


    setRoutePoint(

        state.searchMode,

        {

            id: 'custom-' + Date.now(),

            name: 'Selected map point',

            x: point.x,

            y: point.y

        }

    );

});


/* ==========================================
   26. ROUTE POINT MANAGEMENT
========================================== */

function setRoutePoint(type, record) {

    if (type === 'start') {

        state.routeStart = record;

    } else {

        state.routeEnd = record;

    }


    state.searchMode = 'select';

    mapViewport.classList.remove('picking-point');

    resetRouteDrawing();

    renderRouteLabels();

    showToast(

        (type === 'start'
            ? 'Starting point'
            : 'Destination')

        + ' selected: '

        + recordName(record)

    );

}


function renderRouteLabels() {

    $('startPointButton').textContent =

        'Start: '

        + (state.routeStart

            ? recordName(state.routeStart)

            : 'Select location');


    $('endPointButton').textContent =

        'End: '

        + (state.routeEnd

            ? recordName(state.routeEnd)

            : 'Select location');

}


$('planRouteButton').addEventListener(
    'click',
    () => {

        $('routePlanner').scrollIntoView({

            behavior: 'smooth',

            block: 'center'

        });

        $('startPointButton').focus();

    }
);


$('roadRouteButton').addEventListener(
    'click',
    () => {

        $('routePlanner').scrollIntoView({

            behavior: 'smooth',

            block: 'center'

        });

    }
);


/* ==========================================
   27. SCHEMATIC ROUTE PREVIEW
========================================== */

/*
    This function draws an illustrative path.

    It does NOT calculate actual driving routes,
    road accessibility, travel time or distance.

    It must never be used for emergency navigation.
*/

function previewRoute(mode = 'suggested') {

    const start = state.routeStart;

    const end = state.routeEnd;


    if (!start || !end) {

        showToast(
            'Select both a starting point and destination.'
        );

        return;

    }


    if (
        start.id === end.id
        || schematicDistance(start, end) < 1
    ) {

        showToast(
            'Starting point and destination must be different.'
        );

        return;

    }


    if (end.layer === 'pps' && end.status === 'Closed') {

        showToast(
            'The selected PPS is not accepting arrivals.'
        );

        return;

    }


    const alternative = mode === 'alternative';


    // Illustrative bends only.
    // These are not a road-network routing algorithm.

    const midpoint = alternative

        ? [start.x, end.y]

        : [end.x, start.y];


    const points = [

        [start.x, start.y],

        midpoint,

        [end.x, end.y]

    ];


    // Test whether a schematic horizontal segment
    // intersects the sample closed-road segment.

    const crossesClosure = points

        .slice(1)

        .some((point, index) => {

            const previous = points[index];

            const horizontal =

                Math.abs(point[1] - previous[1]) < 0.1;

            const sameRoad =

                Math.abs(point[1] - 228) < 2;

            const overlaps =

                Math.max(point[0], previous[0]) > 370

                && Math.min(point[0], previous[0]) < 555;

            return horizontal && sameRoad && overlaps;

        });


    if (road.status === 'Closed' && crossesClosure) {

        resetRouteDrawing();

        showToast(

            'This illustrative path intersects the sample closed road. Try the alternative preview.'

        );

        return;

    }


    state.routeMode = mode;


    const path = points.map(

        point => point.join(',')

    ).join(' ');


    $('routeLine').setAttribute(
        'points',
        path
    );

    $('routeLine').setAttribute(

        'stroke',

        alternative ? '#916523' : '#365E80'

    );

    $('routeLine').setAttribute(

        'stroke-dasharray',

        alternative ? '9 5' : 'none'

    );


    for (const [id, record] of [

        ['routeStartPoint', start],

        ['routeEndPoint', end]

    ]) {

        $(id).setAttribute('cx', record.x);

        $(id).setAttribute('cy', record.y);

        $(id).setAttribute('visibility', 'visible');

    }


    const result = $('routeResult');

    result.replaceChildren();

    result.hidden = false;


    result.append(

        element(

            'strong',

            '',

            alternative

                ? 'Alternative route · schematic'

                : 'Suggested route · schematic'

        ),

        element(

            'p',

            '',

            recordName(start)

            + ' → '

            + recordName(end)

        ),

        element(

            'p',

            '',

            'Distance: unavailable · ETA: unavailable'

        ),

        element(

            'p',

            'route-warning',

            'Illustrative preview only. Road safety and accessibility have not been verified.'

        )

    );


    recenter();

}


$('previewRoute').addEventListener(
    'click',
    () => previewRoute('suggested')
);


$('alternativeRoute').addEventListener(
    'click',
    () => previewRoute('alternative')
);


/* ==========================================
   28. CLEAR ROUTE
========================================== */

function resetRouteDrawing() {

    state.routeMode = null;

    $('routeLine').setAttribute('points', '');

    $('routeStartPoint').setAttribute(
        'visibility',
        'hidden'
    );

    $('routeEndPoint').setAttribute(
        'visibility',
        'hidden'
    );

    $('routeResult').hidden = true;

    $('routeResult').replaceChildren();

}


$('clearRoute').addEventListener(
    'click',
    () => {

        resetRouteDrawing();

        state.routeStart = null;

        state.routeEnd = null;

        state.searchMode = 'select';

        mapViewport.classList.remove('picking-point');

        renderRouteLabels();

        showToast('Route cleared.');

    }
);


/* ==========================================
   29. ROAD CONDITION DISPLAY
========================================== */

function renderRoadCondition() {

    const closed = road.status === 'Closed';

    $('roadAlertText').textContent =

        road.name

        + ' · '

        + (closed ? 'Closed' : 'Open');

    $('roadAlertText').className =

        closed ? 'danger-text' : 'success-text';


    $('closedRoadLine').setAttribute(

        'stroke',

        closed ? '#A92D32' : '#39734A'

    );


    $('closedRoadLine').setAttribute(

        'stroke-dasharray',

        closed ? '11 5' : 'none'

    );


    renderMapMarkers();

}


/* ==========================================
   30. ROAD CLOSURE MANAGEMENT
========================================== */

$('manageClosure').addEventListener(
    'click',
    () => {

        $('roadStatus').value = road.status;

        $('closureReason').value = '';

        $('confirmDemoChange').checked = false;

        $('roadDialog').showModal();

    }
);


$('roadForm').addEventListener(
    'submit',
    event => {

        event.preventDefault();

        const status = $('roadStatus').value;

        const reason = $('closureReason').value.trim();


        if (!reason) {

            showToast('Provide a reason for the road update.');

            return;

        }


        if (!$('confirmDemoChange').checked) {

            return;

        }


        const previousStatus = road.status;

        road.status = status;

        road.reason = reason;


        // Local, fictional history only.

        state.roadHistory.unshift({

            road: road.name,

            previousStatus,

            status,

            reason,

            time: new Date().toISOString()

        });


        renderRoadCondition();

        renderInspector();


        $('lastUpdate').textContent =

            'Local demo updated '

            + clockFormatter.format(new Date())

            + ' MYT';


        // A road change invalidates the
        // previously displayed route preview.

        resetRouteDrawing();


        $('roadDialog').close();


        showToast(

            'Demo road condition updated. No live alert was published.'

        );

    }
);


/* ==========================================
   31. LOCAL ROAD CHANGE HISTORY
========================================== */

$('localHistoryButton').addEventListener(
    'click',
    () => {

        const list = $('historyList');

        list.replaceChildren();


        if (!state.roadHistory.length) {

            list.appendChild(

                element(

                    'p',

                    'empty-state',

                    'No road condition changes in this session.'

                )

            );

        }


        for (const entry of state.roadHistory) {

            const card = element(
                'div',
                'history-entry'
            );

            card.append(

                element(
                    'strong',
                    '',
                    entry.road
                ),

                element(

                    'p',

                    '',

                    entry.previousStatus

                    + ' → '

                    + entry.status

                ),

                element(
                    'p',
                    '',
                    entry.reason
                ),

                element(

                    'p',

                    '',

                    clockFormatter.format(

                        new Date(entry.time)

                    ) + ' MYT · Local demo record'

                )

            );

            list.appendChild(card);

        }


        $('historyDialog').showModal();

    }
);


/* ==========================================
   32. FULLSCREEN MAP
========================================== */

const mapWorkspace = $('mapWorkspace');

const exitButton = element(

    'button',

    'map-control fullscreen-exit',

    'Exit fullscreen'

);

exitButton.type = 'button';

exitButton.hidden = true;

document.querySelector('.map-title-row')

    .appendChild(exitButton);


function updateFullscreenControls() {

    const fullscreen =

        document.fullscreenElement === mapWorkspace

        || mapWorkspace.classList.contains(
            'fullscreen-fallback'
        );


    exitButton.hidden = !fullscreen;

    $('fullscreenButton').textContent =

        fullscreen ? 'Exit fullscreen' : 'Fullscreen';

}


async function exitMapFullscreen() {

    mapWorkspace.classList.remove(
        'fullscreen-fallback'
    );

    if (document.fullscreenElement === mapWorkspace) {

        try {

            await document.exitFullscreen();

        } catch {

            // The browser may already have exited.

        }

    }

    updateFullscreenControls();

}


async function toggleFullscreen() {

    if (

        document.fullscreenElement === mapWorkspace

        || mapWorkspace.classList.contains(
            'fullscreen-fallback'
        )

    ) {

        await exitMapFullscreen();

        return;

    }


    try {

        if (!mapWorkspace.requestFullscreen) {

            throw new Error('Fullscreen unavailable');

        }

        await mapWorkspace.requestFullscreen();


    } catch {

        mapWorkspace.classList.add(
            'fullscreen-fallback'
        );

    }

    updateFullscreenControls();

}


$('fullscreenButton').addEventListener(
    'click',
    toggleFullscreen
);


exitButton.addEventListener(
    'click',
    exitMapFullscreen
);


document.addEventListener(

    'fullscreenchange',

    updateFullscreenControls

);


/* ==========================================
   33. SIDEBAR COLLAPSE
========================================== */

function setSidebarCollapsed(collapsed) {

    appLayout.classList.toggle(
        'sidebar-collapsed',
        collapsed
    );


    $('collapseSidebar').setAttribute(

        'aria-expanded',

        String(!collapsed)

    );


    $('collapseSidebar').title =

        collapsed

        ? 'Expand sidebar'

        : 'Collapse sidebar';


    const icon = element('i');

    icon.setAttribute(

        'data-lucide',

        collapsed
            ? 'panel-left-open'
            : 'panel-left-close'

    );


    const text = element(

        'span',

        'nav-text',

        collapsed
            ? 'Expand sidebar'
            : 'Collapse sidebar'

    );


    $('collapseSidebar').replaceChildren(
        icon,
        text
    );


    closeProfileMenu();

    refreshIcons();

}


try {

    if (window.innerWidth > 760) {

        setSidebarCollapsed(

            localStorage.getItem(
                'safezone-sidebar-collapsed'
            ) === 'true'

        );

    }

} catch {

    // Sidebar preferences are optional.

}


$('collapseSidebar').addEventListener(
    'click',
    () => {

        if (window.innerWidth <= 760) {

            closeMobileSidebar();

            return;

        }


        const collapsed =

            !appLayout.classList.contains(
                'sidebar-collapsed'
            );


        setSidebarCollapsed(collapsed);


        try {

            localStorage.setItem(

                'safezone-sidebar-collapsed',

                String(collapsed)

            );

        } catch {

            // Continue without local storage.

        }

    }
);


/* ==========================================
   34. MOBILE SIDEBAR
========================================== */

function closeMobileSidebar() {

    appLayout.classList.remove(
        'mobile-sidebar-open'
    );

    $('sidebarOverlay').hidden = true;

}


$('mobileMenuButton').addEventListener(
    'click',
    () => {

        setSidebarCollapsed(false);

        appLayout.classList.add(
            'mobile-sidebar-open'
        );

        $('sidebarOverlay').hidden = false;

    }
);


$('sidebarOverlay').addEventListener(
    'click',
    closeMobileSidebar
);


window.addEventListener('resize', () => {

    if (window.innerWidth > 760) {

        closeMobileSidebar();

    }

});


/* ==========================================
   35. ADMINISTRATOR PROFILE
========================================== */

function closeProfileMenu() {

    $('profileMenu').hidden = true;

    $('profileButton').setAttribute(

        'aria-expanded',

        'false'

    );

}


$('profileButton').addEventListener(
    'click',
    () => {

        if (

            appLayout.classList.contains(
                'sidebar-collapsed'
            )

        ) {

            $('accountDialog').showModal();

            return;

        }


        $('profileMenu').hidden =

            !$('profileMenu').hidden;


        $('profileButton').setAttribute(

            'aria-expanded',

            String(!$('profileMenu').hidden)

        );

    }
);


document.addEventListener('click', event => {

    if (!event.target.closest('.profile-wrapper')) {

        closeProfileMenu();

    }

});


$('accountButton').addEventListener(
    'click',
    () => {

        closeProfileMenu();

        $('accountDialog').showModal();

    }
);


/* ==========================================
   36. LOCK AND SIGN OUT
========================================== */

function openLockDialog() {

    closeProfileMenu();

    $('lockError').hidden = true;

    $('lockDialog').showModal();

}


$('lockButton').addEventListener(
    'click',
    openLockDialog
);


$('profileLockButton').addEventListener(
    'click',
    openLockDialog
);


$('signOutButton').addEventListener(
    'click',
    openLockDialog
);


$('confirmLock').addEventListener(
    'click',
    async () => {

        const button = $('confirmLock');

        button.disabled = true;

        try {

            if (auth && authSDK) {

                await authSDK.signOut(auth);

            }

            location.replace('index.html');

        } catch {

            $('lockError').textContent =

                'Unable to end the session. Please try again.';

            $('lockError').hidden = false;

        } finally {

            button.disabled = false;

        }

    }
);


/* ==========================================
   37. DIALOG CONTROLS
========================================== */

document.querySelectorAll('[data-close]')

    .forEach(button => {

        button.addEventListener('click', () => {

            const dialog = $(button.dataset.close);

            if (!dialog || !dialog.open) {

                return;

            }

            if (dialog === searchDialog) {

                state.searchMode = 'select';

                mapViewport.classList.remove(
                    'picking-point'
                );

            }

            dialog.close();

        });

    });


document.addEventListener('keydown', event => {

    if (

        (event.ctrlKey || event.metaKey)

        && event.key.toLowerCase() === 'k'

        && !document.querySelector('dialog[open]')

    ) {

        event.preventDefault();

        openSearch();

    }


    if (

        event.key === 'Escape'

        && !document.querySelector('dialog[open]')

    ) {

        state.searchMode = 'select';

        mapViewport.classList.remove('picking-point');

        closeMobileSidebar();

        if (

            mapWorkspace.classList.contains(
                'fullscreen-fallback'
            )

        ) {

            exitMapFullscreen();

        }

    }

});


/* ==========================================
   38. AUTHENTICATION GUARD
========================================== */

async function initialiseAuthentication() {

    if (!isFirebaseConfigComplete) {

        if (DEVELOPMENT_DEMO_MODE) {

            appLayout.hidden = false;

            return;

        }

        location.replace('index.html');

        return;

    }


    try {

        await auth.authStateReady();


        const user = auth.currentUser;


        if (!user) {

            location.replace('index.html');

            return;

        }


        const profile = await getDoc(doc(db, 'users', user.uid));

        if (
            !profile.exists()
            || profile.data().role !== 'super_admin'
            || profile.data().status === 'disabled'
        ) {

            await authSDK.signOut(auth);

            location.replace('index.html');

            return;

        }


        const name = user.displayName || 'Administrator';

        const email = user.email || 'Authorised account';


        $('administratorName').textContent = name;

        $('profileEmail').textContent = email;

        $('accountName').textContent = name;

        $('accountEmail').textContent = email;


        $('connectionStatus').textContent =

            'DEMO DATA • Auth connected';


        authSDK.onAuthStateChanged(

            auth,

            currentUser => {

                if (!currentUser) {

                    appLayout.hidden = true;

                    location.replace('index.html');

                }

            }

        );


        appLayout.hidden = false;


    } catch (error) {

        console.error(

            'SafeZone authentication error:',

            error.code || error.name

        );

        if (auth && authSDK) {

            try {

                await authSDK.signOut(auth);

            } catch {

                // Workspace remains inaccessible.

            }

        }

        location.replace('index.html');

    }

}


/* ==========================================
   39. NAVIGATION TO FUTURE PAGES
========================================== */

document.addEventListener(
    'click',
    async event => {

        const link = event.target.closest('a[href]');

        if (!link || event.defaultPrevented) {

            return;

        }


        if (
            event.ctrlKey
            || event.metaKey
            || event.shiftKey
            || event.altKey
        ) {

            return;

        }


        const destination = new URL(

            link.href,

            location.href

        );


        if (

            destination.origin !== location.origin

            || !destination.pathname.endsWith('.html')

        ) {

            return;

        }


        event.preventDefault();


        try {

            const response = await fetch(

                destination.pathname,

                {

                    method: 'HEAD',

                    cache: 'no-store'

                }

            );


            if (response.ok) {

                location.href = destination.href;

            } else {

                const filename =

                    destination.pathname

                    .split('/')

                    .pop();


                showToast(

                    filename

                    + ' is not available yet.'

                );

            }


        } catch {

            showToast(

                'Unable to open the page. Check Live Server.'

            );

        }

    }
);


/* ==========================================
   40. INITIALISE MAP APPLICATION
========================================== */

async function initialiseMapPage() {

    await initialiseAuthentication();

    if (appLayout.hidden) {
        return;
    }


    // Use sample PPS admission status.

    const accepting = centres.filter(

        centre => centre.status === 'Open'

    ).length;


    $('activePPSCount').textContent =

        accepting + ' / ' + centres.length;


    renderIncidentQueue();

    renderMapMarkers();

    renderInspector();

    renderRoadCondition();

    renderRouteLabels();

    renderLayerButtons();

    updateMapTransform();

    refreshIcons();


    // Handle optional links from other pages.
    // Example: map.html?id=SOS-024

    const params = new URLSearchParams(
        location.search
    );

    const requestedId = params.get('id');

    if (requestedId && findRecord(requestedId)) {

        selectRecord(requestedId, true);

    }

}


initialiseMapPage();
