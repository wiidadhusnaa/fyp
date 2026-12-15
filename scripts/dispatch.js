
"use strict";

/* =============================================
   SAFEZONE — RESCUE DISPATCH
============================================= */

const $ = id => document.getElementById(id);

const KEYS = {
    incidents: "safezone_incidents_v1",
    dispatch: "safezone_dispatch_tasks_v1",
    audit: "safezone_audit_logs_v1",
    missions: "safezone_rescue_missions_v1",
    sidebar: "safezone_sidebar_collapsed"
};

const PRIORITY = {
    Critical: 0,
    High: 1,
    Moderate: 2,
    Low: 3
};

const ACTIVE_STATUSES = [
    "Awaiting acceptance",
    "Accepted",
    "En route",
    "On scene",
    "In progress",
    "Outcome recorded",
    "Cancellation requested"
];

const LIFECYCLE = [
    "Awaiting dispatch",
    "Awaiting acceptance",
    "Accepted",
    "En route",
    "On scene",
    "In progress",
    "Outcome recorded",
    "Completed"
];


/* =============================================
   STORAGE UTILITIES
============================================= */

function readStorage(key, fallback) {

    try {

        const data = localStorage.getItem(key);

        return data ? JSON.parse(data) : fallback;

    } catch (error) {

        console.error(error);

        return fallback;

    }

}

function saveStorage(key, value) {

    try {

        localStorage.setItem(key, JSON.stringify(value));

        return true;

    } catch (error) {

        console.error(error);

        toast("Unable to save local data.", "error");

        return false;

    }

}

function readArray(key) {

    const value = readStorage(key, []);

    return Array.isArray(value) ? value : [];

}

function uniqueId(prefix) {

    const suffix = globalThis.crypto?.randomUUID
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

    return `${prefix}-${suffix}`;

}

function escapeHTML(value) {

    return String(value ?? "")

        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");

}


/* =============================================
   DATE AND TIME
============================================= */

function updateClock() {

    $("currentTime").textContent =

        new Intl.DateTimeFormat("en-GB", {

            timeZone: "Asia/Kuala_Lumpur",
            hour: "2-digit",
            minute: "2-digit",
            hour12: false

        }).format(new Date()) + " MYT";

}

function formatTime(timestamp) {

    return new Intl.DateTimeFormat("en-MY", {

        timeZone: "Asia/Kuala_Lumpur",
        dateStyle: "medium",
        timeStyle: "short"

    }).format(new Date(timestamp));

}

function timeAgo(timestamp) {

    const minutes = Math.max(

        0,

        Math.floor(
            (Date.now() - timestamp) / 60000
        )

    );

    if (minutes === 0) {
        return "Just now";
    }

    if (minutes < 60) {
        return `${minutes} min ago`;
    }

    if (minutes < 1440) {
        return `${Math.floor(minutes / 60)} hr ago`;
    }

    return `${Math.floor(minutes / 1440)} day(s) ago`;

}

function malaysiaDate(timestamp) {

    return new Intl.DateTimeFormat("en-CA", {

        timeZone: "Asia/Kuala_Lumpur",
        year: "numeric",
        month: "2-digit",
        day: "2-digit"

    }).format(new Date(timestamp));

}

function pad(number) {

    return String(number).padStart(2, "0");

}


/* =============================================
   AUTHORISED PPS RESPONDERS
   ALL DATA BELOW IS DEMONSTRATION DATA
============================================= */

const responders = [

    {
        id: "RES-B",
        name: "Officer B",
        role: "PIC Evacuation",
        pps: "Dewan Seksyen 7",
        distance: 1.8,
        contact: "01X-XXX XXXX",
        authorised: true,
        equipment: "Evacuation vehicle, flotation equipment",
        dutyStatus: "Available"
    },

    {
        id: "RES-F",
        name: "Officer F",
        role: "Evacuation responder",
        pps: "Sekolah Contoh B",
        distance: 3.2,
        contact: "01X-XXX XXXX",
        authorised: true,
        equipment: "Evacuation vehicle, first aid kit",
        dutyStatus: "Available"
    },

    {
        id: "RES-A",
        name: "Officer A",
        role: "Evacuation responder",
        pps: "Dewan Komuniti",
        distance: 4.1,
        contact: "01X-XXX XXXX",
        authorised: true,
        equipment: "Transport vehicle",
        dutyStatus: "Available"
    },

    {
        id: "RES-D",
        name: "Officer D",
        role: "PIC Evacuation",
        pps: "PPS Setia Alam",
        distance: 5.4,
        contact: "01X-XXX XXXX",
        authorised: true,
        equipment: "Rescue support equipment",
        dutyStatus: "Available"
    },

    {
        id: "RES-E",
        name: "Officer E",
        role: "Evacuation responder",
        pps: "PPS Padang Jawa",
        distance: 3.8,
        contact: "01X-XXX XXXX",
        authorised: true,
        equipment: "First aid and transport equipment",
        dutyStatus: "Available"
    },

    {
        id: "RES-J",
        name: "Officer J",
        role: "Evacuation responder",
        pps: "Dewan Komuniti",
        distance: 4.8,
        contact: "01X-XXX XXXX",
        authorised: true,
        equipment: "Evacuation transport",
        dutyStatus: "Available"
    },

    {
        id: "RES-G",
        name: "Officer G",
        role: "Evacuation responder",
        pps: "Dewan Seksyen 7",
        distance: 2.5,
        contact: "01X-XXX XXXX",
        authorised: true,
        equipment: "Evacuation vehicle",
        dutyStatus: "Busy"
    },

    {
        id: "RES-C",
        name: "Officer C",
        role: "PIC Evacuation",
        pps: "Sekolah Contoh B",
        distance: 2.1,
        contact: "01X-XXX XXXX",
        authorised: true,
        equipment: "Water rescue support equipment",
        dutyStatus: "Busy"
    }

];


/* =============================================
   RECEIVING PPS DEMONSTRATION DATA
============================================= */

const reliefCentres = [

    {
        id: "PPS-001",
        name: "PPS Dewan Komuniti",
        distance: 2.4,
        occupancy: 85,
        capacity: 200,
        status: "Open",
        contact: "01X-XXX XXXX"
    },

    {
        id: "PPS-002",
        name: "PPS Dewan Seksyen 7",
        distance: 3.1,
        occupancy: 72,
        capacity: 150,
        status: "Open",
        contact: "01X-XXX XXXX"
    },

    {
        id: "PPS-003",
        name: "PPS Sekolah Contoh B",
        distance: 4.2,
        occupancy: 112,
        capacity: 120,
        status: "Almost full",
        contact: "01X-XXX XXXX"
    },

    {
        id: "PPS-004",
        name: "PPS Setia Alam",
        distance: 5.6,
        occupancy: 50,
        capacity: 180,
        status: "Open",
        contact: "01X-XXX XXXX"
    },

    {
        id: "PPS-005",
        name: "PPS Padang Jawa",
        distance: 6.4,
        occupancy: 0,
        capacity: 100,
        status: "Closed",
        contact: "01X-XXX XXXX"
    }

];


/* =============================================
   CREATE DEMONSTRATION MISSIONS
============================================= */

function createDemoMissions() {

    const now = Date.now();

    const make = data => ({

        id: "",
        incidentId: "",
        title: "",
        location: "",
        priority: "Moderate",
        people: null,

        verification: "Verified",

        status: "Awaiting dispatch",

        responderId: "",
        responderName: "",
        team: "",

        ppsId: "PPS-001",

        response: "Evacuation assistance",

        requirements: "Evacuation support",

        instructions: "",

        restriction:
            "Confirm accessibility with field personnel.",

        createdAt: now - 60000,
        verifiedAt: now - 60000,

        assignedAt: null,
        completedAt: null,

        history: [],
        outcome: null,
        exception: null,

        simulation: true,

        ...data

    });

    const result = [

        make({

            id: "SOS-024",
            incidentId: "SOS-024",

            title: "Family stranded",

            location: "Kg. Sungai Rasau",

            priority: "Critical",

            people: 4,

            response: "Immediate rescue",

            requirements:
                "Flood evacuation and water rescue · 4 expected evacuees",

            createdAt: now - 6 * 60000,
            verifiedAt: now - 6 * 60000

        }),

        make({

            id: "RT-0416",
            incidentId: "RPT-023",

            title: "Flood evacuation",

            location: "Jalan Kebun",

            priority: "High",

            status: "En route",

            responderId: "RES-G",
            responderName: "Officer G",

            people: 3,

            requirements:
                "Evacuation transport and field assessment",

            createdAt: now - 12 * 60000,
            assignedAt: now - 10 * 60000

        }),

        make({

            id: "RT-0415",
            incidentId: "DEMO-0415",

            title: "Residential rescue",

            location: "Kg. Sungai Rasau",

            priority: "Critical",

            people: 4,

            responderId: "RES-C",
            responderName: "Officer C",

            status: "In progress",

            requirements:
                "Residential water rescue and evacuation",

            createdAt: now - 18 * 60000,
            assignedAt: now - 15 * 60000

        }),

        make({

            id: "RT-0413",
            incidentId: "DEMO-0413",

            title: "Evacuation assistance",

            location: "Taman Sri Muda",

            priority: "High",

            people: 2,

            status: "Awaiting acceptance",

            responderName: "Officer H",

            createdAt: now - 22 * 60000,
            assignedAt: now - 20 * 60000

        }),

        make({

            id: "RT-0417",
            incidentId: "DEMO-0417",

            title: "Access obstruction",

            location: "Padang Jawa",

            priority: "High",

            status: "En route",

            responderName: "Officer K",

            exception: {

                type: "Access obstruction",

                notes:
                    "Additional support requested. Review route with field personnel.",

                timestamp: now - 25 * 60000

            },

            createdAt: now - 26 * 60000

        }),

        make({

            id: "RT-0412",
            incidentId: "DEMO-0412",

            title: "Stranded residents",

            location: "Seksyen 7",

            priority: "Critical",

            people: 3,

            createdAt: now - 30 * 60000

        }),

        make({

            id: "RT-0411",
            incidentId: "DEMO-0411",

            title: "Flood evacuation",

            location: "Setia Alam",

            priority: "High",

            people: 2,

            createdAt: now - 35 * 60000

        }),

        make({

            id: "RT-0410",
            incidentId: "DEMO-0410",

            title: "Evacuation assistance",

            location: "Jalan Kebun",

            priority: "Moderate",

            people: 5,

            createdAt: now - 40 * 60000

        })

    ];

    const locations = [

        "Seksyen 7",
        "Padang Jawa",
        "Setia Alam",
        "Taman Sri Muda",
        "Jalan Kebun",
        "Seksyen 13"

    ];

    // Six additional active missions.
    // Together with the four active records above:
    // 10 active missions.

    for (let i = 0; i < 6; i++) {

        result.push(make({

            id: `RT-${400 - i}`,

            incidentId: `DEMO-A-${i + 1}`,

            title: "Community evacuation",

            location: locations[i],

            priority: i % 2 === 0
                ? "High"
                : "Moderate",

            people: i + 1,

            status: [

                "Accepted",
                "En route",
                "On scene",
                "In progress",
                "Awaiting acceptance",
                "En route"

            ][i],

            responderName: `Field responder ${i + 1}`,

            createdAt: now - (45 + i * 5) * 60000,

            assignedAt: now - (40 + i * 5) * 60000

        }));

    }

    // Eighteen completed missions.

    for (let i = 0; i < 18; i++) {

        result.push(make({

            id: `RT-${380 - i}`,

            incidentId: `DEMO-C-${i + 1}`,

            title: "Completed evacuation",

            location: locations[i % locations.length],

            priority: "Moderate",

            people: (i % 5) + 1,

            responderName: "Previous duty responder",

            status: "Completed",

            createdAt: now - (180 + i * 5) * 60000,

            completedAt: now,

            outcome: {

                peopleAssisted: (i % 5) + 1,

                type: "Receiving PPS",

                notes:
                    "Demonstration evacuation completed."

            }

        }));

    }

    return result;

}


/* =============================================
   APPLICATION STATE
============================================= */

let missions = readStorage(KEYS.missions, null);

if (!Array.isArray(missions)) {

    missions = createDemoMissions();

    saveStorage(KEYS.missions, missions);

}

let incidents = readArray(KEYS.incidents);

let selectedId = missions[0]?.id || null;

let selectedResponderId = "RES-B";
let selectedPPSId = "PPS-001";

let currentTab = "All";

let initialView = true;
let visibleLimit = 4;

let filterPriority = "All";
let filterAssignment = "All";
let filterSort = "priority";

const drafts = {};


/* =============================================
   IMPORT INCIDENT VERIFICATION DISPATCH TASKS
============================================= */

function importVerificationTasks() {

    incidents = readArray(KEYS.incidents);

    const tasks = readArray(KEYS.dispatch);

    let changed = false;

    tasks.forEach(task => {

        if (!task.incidentId) {
            return;
        }

        const incident = incidents.find(

            item => item.id === task.incidentId

        );

        const existing = missions.find(

            mission =>
                mission.incidentId === task.incidentId

        );

        const verification = incident?.status ||

            (task.urgent ? "Pending" : "Verified");

        if (existing) {

            // Import a previously created dispatch assignment
            // without overwriting later mission progress.

            if (
                existing.status === "Awaiting dispatch" &&
                task.status === "Assigned"
            ) {

                existing.status = "Awaiting acceptance";

                existing.team = task.team || "";

                existing.responderName =
                    task.responderName || task.team || "";

                existing.responderId =
                    task.responderId || "";

                existing.assignedAt =
                    task.assignedAt || Date.now();

                existing.verification = verification;

                existing.instructions =
                    task.notes || "";

                changed = true;

            }

            return;

        }

        missions.unshift({

            id: task.id || uniqueId("RT"),

            incidentId: task.incidentId,

            title: task.title || "Rescue mission",

            location: task.location || "Location unavailable",

            priority: task.priority || "High",

            people: task.people ?? incident?.people ?? null,

            verification,

            status: task.status === "Assigned"
                ? "Awaiting acceptance"
                : task.status || "Awaiting dispatch",

            responderId: task.responderId || "",

            responderName:
                task.responderName || task.team || "",

            team: task.team || "",

            ppsId: task.ppsId || "PPS-001",

            response:
                task.response || "Evacuation assistance",

            requirements:
                incident?.description ||
                task.response ||
                "Rescue assistance required",

            instructions: task.notes || "",

            restriction:
                "Confirm accessibility with field personnel.",

            createdAt:
                incident?.createdAt ||
                task.assignedAt ||
                Date.now(),

            verifiedAt: incident?.verifiedAt || null,

            assignedAt: task.assignedAt || null,

            completedAt: task.completedAt || null,

            history: [],
            outcome: task.outcome || null,
            exception: null,

            simulation: true

        });

        changed = true;

    });


    // Import verified incidents that require assistance
    // but do not have a dispatch mission yet.

    incidents.forEach(incident => {

        const requiresResponse = [

            "Immediate rescue",
            "Evacuation assistance",
            "Medical assistance"

        ].includes(incident.response);

        const existing = missions.find(

            mission =>
                mission.incidentId === incident.id

        );

        if (existing) {

            if (existing.verification !== incident.status) {

                existing.verification = incident.status;

                changed = true;

            }

            return;

        }

        if (
            incident.status !== "Verified" ||
            !requiresResponse
        ) {

            return;

        }

        missions.unshift({

            id: incident.id,

            incidentId: incident.id,

            title: incident.title,

            location: incident.location,

            priority: incident.priority,

            people: incident.people,

            verification: incident.status,

            status: "Awaiting dispatch",

            responderId: "",
            responderName: "",
            team: "",

            ppsId: "PPS-001",

            response: incident.response,

            requirements: incident.description,

            instructions: incident.notes || "",

            restriction:
                "Confirm accessibility with field personnel.",

            createdAt: incident.createdAt,

            verifiedAt: incident.verifiedAt,

            assignedAt: null,
            completedAt: null,

            history: [],
            outcome: null,
            exception: null,

            simulation: true

        });

        changed = true;

    });

    if (changed) {

        saveStorage(KEYS.missions, missions);

    }

}


/* =============================================
   GET SELECTED DATA
============================================= */

function selectedMission() {

    return missions.find(

        mission => mission.id === selectedId

    );

}

function getResponder(id) {

    return responders.find(

        responder => responder.id === id

    );

}

function getPPS(id) {

    return reliefCentres.find(

        centre => centre.id === id

    );

}

function isActive(mission) {

    return ACTIVE_STATUSES.includes(mission.status);

}

function isTerminal(mission) {

    return [

        "Completed",
        "Cancelled"

    ].includes(mission.status);

}


/* =============================================
   RESPONDER AVAILABILITY
============================================= */

function responderAvailable(responder, missionId = null) {

    if (!responder.authorised) {

        return false;

    }

    if (responder.dutyStatus !== "Available") {

        return false;

    }

    return !missions.some(mission =>

        mission.id !== missionId &&

        mission.responderId === responder.id &&

        isActive(mission)

    );

}

function availableResponders(missionId = null) {

    return responders.filter(

        responder =>
            responderAvailable(responder, missionId)

    );

}


/* =============================================
   PPS CAPACITY
============================================= */

function availableCapacity(centre, excludeMissionId = null) {

    const reserved = missions

        .filter(mission =>

            mission.id !== excludeMissionId &&

            mission.ppsId === centre.id &&

            isActive(mission) &&

            Number.isInteger(mission.people)

        )

        .reduce((sum, mission) =>

            sum + mission.people,

            0

        );

    return Math.max(

        0,

        centre.capacity -
        centre.occupancy -
        reserved

    );

}

function isEvacuation(mission) {

    return [

        "Immediate rescue",
        "Evacuation assistance"

    ].includes(mission.response);

}

function ppsEligible(centre, mission) {

    return Boolean(

        centre &&

        centre.status !== "Closed" &&

        availableCapacity(centre, mission.id) > 0 &&

        (

            !Number.isInteger(mission.people) ||

            availableCapacity(centre, mission.id) >=
                mission.people

        )

    );

}


/* =============================================
   STATUS CLASS
============================================= */

function statusClass(status) {

    if (status === "Awaiting dispatch") {
        return "awaiting";
    }

    if (
        status === "Awaiting acceptance" ||
        status === "Accepted"
    ) {
        return "acceptance";
    }

    if (status === "En route") {
        return "enroute";
    }

    if (
        status === "On scene" ||
        status === "In progress" ||
        status === "Outcome recorded"
    ) {
        return "inprogress";
    }

    if (status === "Completed") {
        return "completed";
    }

    if (status === "Cancelled") {
        return "cancelled";
    }

    return "exception";

}


/* =============================================
   UPDATE SUMMARY CARDS
============================================= */

function updateSummary() {

    const awaiting = missions.filter(

        mission =>
            mission.status === "Awaiting dispatch"

    ).length;

    const active = missions.filter(isActive).length;

    const available = availableResponders().length;

    const completed = missions.filter(mission =>

        mission.status === "Completed" &&

        mission.completedAt &&

        malaysiaDate(mission.completedAt) ===
            malaysiaDate(Date.now())

    ).length;

    $("awaitingCount").textContent = pad(awaiting);

    $("activeCount").textContent = pad(active);

    $("availableCount").textContent = pad(available);

    $("completedCount").textContent = pad(completed);

    $("awaitingTab").textContent = `Awaiting ${awaiting}`;

    $("activeTab").textContent = `Active ${active}`;

    $("sidebarDispatch").textContent = awaiting;

    $("sidebarPending").textContent = incidents.length

        ? incidents.filter(

            incident => incident.status === "Pending"

        ).length

        : 7;

}


/* =============================================
   FILTER MISSIONS
============================================= */

function filteredMissions() {

    const search = $("missionSearch").value

        .trim()
        .toLowerCase();

    const result = missions.filter(mission => {

        const searchable = [

            mission.id,
            mission.incidentId,
            mission.title,
            mission.location,
            mission.responderName,
            mission.team

        ].join(" ").toLowerCase();

        const matchesSearch =

            !search || searchable.includes(search);

        let matchesTab = true;

        if (currentTab === "Awaiting") {

            matchesTab =
                mission.status === "Awaiting dispatch";

        }

        if (currentTab === "Active") {

            matchesTab = isActive(mission);

        }

        if (currentTab === "Completed") {

            matchesTab =
                mission.status === "Completed";

        }

        if (currentTab === "Exceptions") {

            matchesTab =

                Boolean(mission.exception) ||

                mission.status === "Cancelled" ||

                mission.status === "Cancellation requested";

        }

        const matchesPriority =

            filterPriority === "All" ||

            mission.priority === filterPriority;

        const assigned = Boolean(

            mission.responderName || mission.team

        );

        const matchesAssignment =

            filterAssignment === "All" ||

            (

                filterAssignment === "Assigned"
                    ? assigned
                    : !assigned

            );

        return (

            matchesSearch &&

            matchesTab &&

            matchesPriority &&

            matchesAssignment

        );

    });

    if (initialView) {

        return result;

    }

    result.sort((a, b) => {

        if (filterSort === "newest") {

            return b.createdAt - a.createdAt;

        }

        if (filterSort === "oldest") {

            return a.createdAt - b.createdAt;

        }

        return (

            PRIORITY[a.priority] -
            PRIORITY[b.priority] ||

            b.createdAt - a.createdAt

        );

    });

    return result;

}


/* =============================================
   RENDER RESCUE MISSION QUEUE
============================================= */

function renderQueue() {

    const filtered = filteredMissions();

    const visible = filtered.slice(0, visibleLimit);

    const list = $("missionList");

    list.innerHTML = "";

    if (!visible.length) {

        list.innerHTML = `

            <div class="queue-empty">

                <p>No matching rescue missions.</p>

                <p>Adjust the search or filters.</p>

            </div>

        `;

    }

    visible.forEach(mission => {

        const button = document.createElement("button");

        button.className =

            "mission-card" +

            (

                selectedId === mission.id
                    ? " selected"
                    : ""

            );

        button.setAttribute(

            "aria-pressed",

            String(selectedId === mission.id)

        );

        const people = mission.people !== null

            ? ` · ${mission.people} people`

            : "";

        button.innerHTML = `

            <span class="mission-meta">

                ${escapeHTML(mission.id)} ·
                ${escapeHTML(timeAgo(mission.createdAt))}

            </span>

            <span class="mission-name">

                ${escapeHTML(mission.title + people)}

            </span>

            <span class="mission-location">

                ${escapeHTML(mission.location)} ·

                ${escapeHTML(
                    mission.responderName ||
                    mission.team ||
                    "Unassigned"
                )}

            </span>

            <span class="mission-state ${statusClass(mission.status)}">

                ${escapeHTML(mission.priority)} ·

                ${escapeHTML(mission.status)}

            </span>

        `;

        button.addEventListener("click", () => {

            selectMission(mission.id);

            if (window.innerWidth <= 800) {

                $("detailPanel").scrollIntoView({

                    behavior: "smooth"

                });

            }

        });

        list.appendChild(button);

    });

    const sortLabel = initialView

        ? "Recent missions"

        : filterSort === "priority"

            ? "Priority first"

            : filterSort === "newest"

                ? "Newest first"

                : "Oldest first";

    $("queueSubtitle").textContent =

        `${sortLabel} · ${visible.length} shown`;

    $("missionCount").textContent =

        `${visible.length} of ${filtered.length} records`;

    $("loadMoreButton").hidden =

        visible.length >= filtered.length;

    document.querySelectorAll(".status-tabs .tab")

        .forEach(button => {

            const active =

                button.dataset.status === currentTab;

            button.classList.toggle("active", active);

            button.setAttribute(

                "aria-pressed",

                String(active)

            );

        });

    $("historyFilter").setAttribute(

        "aria-pressed",

        String(currentTab === "Exceptions")

    );

}


/* =============================================
   SAVE TEMPORARY FORM DRAFT
============================================= */

function saveDraft() {

    if (

        !selectedId ||

        $("missionContent").hidden

    ) {

        return;

    }

    drafts[selectedId] = {

        responderId: selectedResponderId,

        ppsId: selectedPPSId,

        instructions: $("missionInstructions").value

    };

}


/* =============================================
   MISSION SELECTION
============================================= */

function selectMission(id) {

    saveDraft();

    selectedId = id;

    renderQueue();

    renderDetails();

}

function reconcileSelection() {

    const filtered = filteredMissions();

    if (!filtered.some(item => item.id === selectedId)) {

        selectedId = filtered[0]?.id || null;

    }

}


/* =============================================
   RENDER RESPONDER OPTIONS
============================================= */

function renderResponders(mission) {

    const list = $("responderList");

    list.innerHTML = "";

    const current = getResponder(mission.responderId);

    let options = availableResponders(mission.id)

        .sort((a, b) => a.distance - b.distance);

    // Keep the two closest demonstration options
    // visible, matching the Figma layout.

    options = options.slice(0, 2);

    const draftResponder = getResponder(selectedResponderId);

    if (

        draftResponder &&

        !options.some(item => item.id === draftResponder.id)

    ) {

        options.unshift(draftResponder);

    }

    if (

        current &&

        !options.some(item => item.id === current.id)

    ) {

        options.unshift(current);

    }

    if (!options.length) {

        list.innerHTML = `

            <div class="queue-empty">

                No authorised responder is currently available.

            </div>

        `;

        return;

    }

    options.forEach(responder => {

        const available = responderAvailable(

            responder,

            mission.id

        );

        const assignedHere =

            mission.responderId === responder.id;

        const disabled =

            mission.status !== "Awaiting dispatch" ||

            (!available && !assignedHere);

        const label = document.createElement("label");

        label.className =

            "responder-card" +

            (

                responder.id === selectedResponderId
                    ? " selected"
                    : ""

            ) +

            (

                !available && !assignedHere
                    ? " unavailable"
                    : ""

            );

        label.innerHTML = `

            <input type="radio"

                   name="responder"

                   class="responder-radio"

                   value="${escapeHTML(responder.id)}"

                   ${responder.id === selectedResponderId
                       ? "checked"
                       : ""}

                   ${disabled ? "disabled" : ""}>

            <div class="responder-information">

                <strong>

                    ${escapeHTML(responder.name)} ·
                    ${escapeHTML(responder.role)}

                </strong>

                <small>

                    ${escapeHTML(responder.pps)} ·

                    ${responder.distance.toFixed(1)} km (sample) ·

                    ${escapeHTML(responder.contact)}

                </small>

            </div>

            <span class="responder-availability
                ${available ? "" : "busy"}">

                ${assignedHere && isActive(mission)

                    ? "Assigned"

                    : available

                        ? "Available"

                        : "Busy"}

            </span>

        `;

        const radio = label.querySelector("input");

        radio.addEventListener("change", () => {

            selectedResponderId = responder.id;

            saveDraft();

            renderResponders(mission);

        });

        list.appendChild(label);

    });

}


/* =============================================
   RENDER RECEIVING PPS
============================================= */

function renderReceivingPPS(mission) {

    const centre = getPPS(selectedPPSId);

    if (!isEvacuation(mission)) {

        $("receivingPPS").textContent =

            "Not required for this response type";

        $("receivingCapacity").textContent =

            "Confirm the appropriate receiving service.";

        $("changePPS").disabled = true;

        return;

    }

    if (!centre) {

        $("receivingPPS").textContent =

            "Select receiving PPS";

        $("receivingCapacity").textContent =

            "No receiving relief centre selected.";

    } else {

        const remaining = availableCapacity(

            centre,

            mission.id

        );

        $("receivingPPS").textContent = centre.name;

        $("receivingCapacity").textContent =

            `${centre.distance} km (sample) · ` +

            `${centre.occupancy} / ${centre.capacity} occupants · ` +

            `${remaining} unreserved spaces`;

        $("receivingCapacity").className =

            ppsEligible(centre, mission)

                ? "text-success"

                : "text-danger";

    }

    $("changePPS").disabled =

        mission.status !== "Awaiting dispatch";

}


/* =============================================
   RENDER MISSION DETAILS
============================================= */

function renderDetails() {

    const mission = selectedMission();

    $("emptyDetail").hidden = Boolean(mission);

    $("missionContent").hidden = !mission;

    if (!mission) {

        return;

    }

    const draft = drafts[mission.id];

    selectedResponderId = draft?.responderId ??

        (

            mission.responderId ||

            (

                mission.status === "Awaiting dispatch"

                    ? availableResponders(mission.id)[0]?.id || ""

                    : ""

            )

        );

    selectedPPSId =

        draft?.ppsId ?? mission.ppsId ?? "";

    $("missionReference").textContent =

        `MISSION DETAILS / ${mission.id}`;

    $("missionTitle").textContent = mission.title;

    $("missionSubtitle").textContent =

        mission.location + " · " +

        (

            mission.verification === "Verified" &&
            mission.verifiedAt

                ? `Verified ${timeAgo(mission.verifiedAt)}`

                : `Reported ${timeAgo(mission.createdAt)}`

        );

    $("missionPriority").textContent =

        mission.priority.toUpperCase();

    $("missionPriority").className =

        `priority-badge ${mission.priority.toLowerCase()}`;

    $("missionPeople").textContent =

        mission.people === null

            ? "Not reported"

            : `${mission.people} ${mission.people === 1
                ? "person"
                : "people"}`;

    $("missionVerification").textContent =

        mission.verification;

    $("missionVerification").className =

        mission.verification === "Verified"

            ? "text-success"

            : "text-warning";

    $("missionAssignment").textContent =

        mission.responderName ||

        mission.team ||

        "Unassigned";

    $("missionAssignment").className =

        mission.responderName || mission.team

            ? "text-primary"

            : "text-danger";

    $("missionRequirements").textContent =

        mission.requirements || mission.response;

    $("missionStatus").textContent = mission.status;

    $("missionStatus").className =

        `mission-status ${statusClass(mission.status)}`;

    $("assignmentDescription").textContent =

        mission.assignedAt

            ? `Assigned ${timeAgo(mission.assignedAt)} · Demo`

            : "No existing assignment · Demo";

    $("missionInstructions").value =

        draft?.instructions ?? mission.instructions ?? "";

    $("roadRestriction").textContent =

        mission.restriction ||

        "Confirm accessibility with field personnel.";

    const terminal = isTerminal(mission);

    const awaiting =

        mission.status === "Awaiting dispatch";

    $("missionInstructions").disabled = !awaiting;

    $("confirmDispatch").disabled = !awaiting;

    $("contactResponder").disabled = terminal;

    $("reassignStatus").textContent = awaiting

        ? "View assignment options"

        : "Reassign / view status";

    const incidentQuery =

        encodeURIComponent(mission.incidentId);

    const missionQuery =

        encodeURIComponent(mission.id);

    $("viewReport").href =

        `verification.html?incident=${incidentQuery}`;

    $("suggestedRoute").href =

        `map.html?incident=${incidentQuery}&mission=${missionQuery}`;

    $("reviewIncident").href =

        `verification.html?incident=${incidentQuery}`;

    $("reviewRoad").href =

        `map.html?incident=${incidentQuery}`;

    $("reviewPPS").href =

        `pps.html?pps=${encodeURIComponent(selectedPPSId)}`;

    $("trackingNotice").textContent = terminal

        ? "Mission closed · Recorded outcome · Audit trail"

        : "Acceptance tracking · Last GPS unavailable · Audit trail";

    renderResponders(mission);

    renderReceivingPPS(mission);

}


/* =============================================
   MODAL CONTROLLER
============================================= */

function closeModal() {

    if ($("modal").open) {

        $("modal").close();

    }

}

function modal(title, content, actions = []) {

    $("modalTitle").textContent = title;

    $("modalBody").innerHTML = content;

    $("modalFooter").innerHTML = "";

    const cancel = document.createElement("button");

    cancel.className = "btn btn-secondary";

    cancel.textContent = actions.length

        ? "Cancel"

        : "Close";

    cancel.addEventListener("click", closeModal);

    $("modalFooter").appendChild(cancel);

    actions.forEach(action => {

        const button = document.createElement("button");

        button.className =

            `btn ${action.className || "btn-primary"}`;

        button.textContent = action.label;

        button.addEventListener("click", action.onClick);

        $("modalFooter").appendChild(button);

    });

    if (!$("modal").open) {

        $("modal").showModal();

    }

}

function modalError(message) {

    const element = $("modalError");

    if (element) {

        element.textContent = message;

    } else {

        toast(message, "error");

    }

}


/* =============================================
   TOAST NOTIFICATIONS
============================================= */

function toast(message, type = "success") {

    const item = document.createElement("div");

    item.className = `toast ${type}`;

    const icon = document.createElement("i");

    icon.className = type === "error"

        ? "fa-solid fa-circle-exclamation"

        : type === "warning"

            ? "fa-solid fa-triangle-exclamation"

            : "fa-solid fa-circle-check";

    const text = document.createElement("span");

    text.textContent = message;

    const close = document.createElement("button");

    close.setAttribute(

        "aria-label",

        "Dismiss notification"

    );

    close.innerHTML =

        '<i class="fa-solid fa-xmark"></i>';

    close.addEventListener("click", () => item.remove());

    item.append(icon, text, close);

    $("toastContainer").appendChild(item);

    setTimeout(() => item.remove(), 4500);

}


/* =============================================
   AUDIT RECORDS
============================================= */

function recordActivity(mission, action, notes = "") {

    const entry = {

        id: uniqueId("LOG"),

        incidentId: mission.incidentId,

        missionId: mission.id,

        action,

        notes,

        administrator: "Administrator",

        role: "Super Admin",

        module: "Rescue Dispatch",

        timestamp: Date.now()

    };

    mission.history = mission.history || [];

    mission.history.unshift(entry);

    const logs = readArray(KEYS.audit);

    logs.unshift(entry);

    return saveStorage(KEYS.audit, logs);

}


/* =============================================
   SYNCHRONIZE WITH INCIDENT VERIFICATION
============================================= */

function synchronizeMission(mission) {

    let success = true;

    const tasks = readArray(KEYS.dispatch);

    const index = tasks.findIndex(

        task => task.incidentId === mission.incidentId

    );

    const task = {

        ...(index >= 0 ? tasks[index] : {}),

        id: index >= 0

            ? tasks[index].id

            : mission.id,

        missionId: mission.id,

        incidentId: mission.incidentId,

        title: mission.title,

        location: mission.location,

        priority: mission.priority,

        people: mission.people,

        team: mission.team || mission.responderName,

        responderId: mission.responderId,

        responderName: mission.responderName,

        ppsId: mission.ppsId,

        response: mission.response,

        notes: mission.instructions,

        status: mission.status === "Awaiting acceptance"

            ? "Assigned"

            : mission.status,

        assignedAt: mission.assignedAt,

        completedAt: mission.completedAt,

        outcome: mission.outcome,

        simulation: true

    };

    if (index >= 0) {

        tasks[index] = task;

    } else {

        tasks.unshift(task);

    }

    if (!saveStorage(KEYS.dispatch, tasks)) {

        success = false;

    }

    const latestIncidents = readArray(KEYS.incidents);

    const incident = latestIncidents.find(

        item => item.id === mission.incidentId

    );

    if (incident) {

        incident.team = mission.status === "Cancelled"

            ? ""

            : mission.team || mission.responderName;

        incident.dispatched = ![

            "Awaiting dispatch",
            "Cancelled"

        ].includes(mission.status);

        incident.dispatchStatus = mission.status;

        incident.missionId = mission.id;

        if (!saveStorage(KEYS.incidents, latestIncidents)) {

            success = false;

        }

        incidents = latestIncidents;

    }

    return success;

}

function saveAndRefresh(message, mission = null) {

    const saved = saveStorage(KEYS.missions, missions);

    if (!saved) {

        return;

    }

    let synced = true;

    if (mission) {

        synced = synchronizeMission(mission);

    }

    delete drafts[selectedId];

    reconcileSelection();

    updateSummary();

    renderQueue();

    renderDetails();

    renderExceptions();

    closeModal();

    if (synced) {

        toast(message);

    } else {

        toast(

            "Mission saved, but some shared records could not be updated.",

            "warning"

        );

    }

}


/* =============================================
   CHANGE RECEIVING PPS
============================================= */

function changeReceivingPPS() {

    const mission = selectedMission();

    if (

        !mission ||

        mission.status !== "Awaiting dispatch"

    ) {

        return;

    }

    const options = reliefCentres.map(centre => {

        const capacity = availableCapacity(

            centre,

            mission.id

        );

        const eligible = ppsEligible(centre, mission);

        return `

            <label class="modal-option">

                <input type="radio"

                       name="ppsOption"

                       value="${escapeHTML(centre.id)}"

                       ${centre.id === selectedPPSId
                           ? "checked"
                           : ""}

                       ${eligible ? "" : "disabled"}>

                <div class="modal-option-content">

                    <strong>

                        ${escapeHTML(centre.name)}

                    </strong>

                    <small>

                        ${centre.distance} km (sample) ·

                        ${centre.occupancy}/${centre.capacity}
                        occupants

                    </small>

                    <small class="${eligible

                        ? "capacity-available"

                        : "capacity-full"}">

                        ${escapeHTML(centre.status)} ·

                        ${capacity} unreserved spaces

                    </small>

                </div>

            </label>

        `;

    }).join("");

    modal(

        "Select receiving PPS",

        `

        <p>

            Select an open relief centre with sufficient
            available capacity for the expected evacuees.

        </p>

        ${options}

        <p class="helper-text">

            Capacity and distance are demonstration values.

            Confirm actual receiving capacity before
            operational use.

        </p>

        <p class="form-error" id="modalError"></p>

        `,

        [{

            label: "Confirm PPS",

            onClick: () => {

                const choice = document.querySelector(

                    'input[name="ppsOption"]:checked'

                );

                const centre = getPPS(choice?.value);

                if (!ppsEligible(centre, mission)) {

                    modalError(

                        "Select an open PPS with sufficient capacity."

                    );

                    return;

                }

                selectedPPSId = centre.id;

                saveDraft();

                renderReceivingPPS(mission);

                $("reviewPPS").href =

                    `pps.html?pps=${encodeURIComponent(centre.id)}`;

                closeModal();

                toast("Receiving PPS selected.");

            }

        }]

    );

}


/* =============================================
   CONFIRM AND DISPATCH
============================================= */

function confirmDispatch() {

    const mission = selectedMission();

    if (

        !mission ||

        mission.status !== "Awaiting dispatch"

    ) {

        return;

    }

    // Unverified incidents must return to verification.
    // Urgent exceptions are handled by verification.js.

    if (mission.verification !== "Verified") {

        modal(

            "Verification required",

            `

            <p>

                This incident has not been verified.

                Review its verification or urgent escalation
                before creating a rescue assignment.

            </p>

            `,

            [{

                label: "Open incident verification",

                onClick: () => {

                    location.href =

                        `verification.html?incident=${
                            encodeURIComponent(mission.incidentId)
                        }`;

                }

            }]

        );

        return;

    }

    const responder = getResponder(selectedResponderId);

    const centre = getPPS(selectedPPSId);

    if (

        !responder ||

        !responderAvailable(responder, mission.id)

    ) {

        toast(

            "Select an available authorised responder.",

            "warning"

        );

        return;

    }

    if (

        isEvacuation(mission) &&

        !ppsEligible(centre, mission)

    ) {

        toast(

            "Select a suitable receiving PPS.",

            "warning"

        );

        return;

    }

    const instructions =

        $("missionInstructions").value.trim();

    modal(

        "Confirm rescue dispatch",

        `

        <p>

            Review the assignment details before
            confirming this demonstration mission.

        </p>

        <div class="modal-info">

            <p><strong>Mission:</strong>

                ${escapeHTML(mission.id)}

            </p>

            <p><strong>Location:</strong>

                ${escapeHTML(mission.location)}

            </p>

            <p><strong>Priority:</strong>

                ${escapeHTML(mission.priority)}

            </p>

            <p><strong>Responder:</strong>

                ${escapeHTML(responder.name)}

            </p>

            <p><strong>Equipment:</strong>

                ${escapeHTML(responder.equipment)}

            </p>

            <p><strong>Receiving PPS:</strong>

                ${escapeHTML(

                    isEvacuation(mission)

                        ? centre.name

                        : "Not required"

                )}

            </p>

            <p><strong>Instructions:</strong>

                ${escapeHTML(instructions || "None added")}

            </p>

        </div>

        <label class="modal-check">

            <input type="checkbox" id="confirmEligibility">

            <span>

                Responder eligibility, equipment suitability
                and availability have been reviewed
                for this demonstration.

            </span>

        </label>

        <p class="modal-warning">

            No real emergency responder will be contacted.

            The assignment is saved locally.

        </p>

        <p class="form-error" id="modalError"></p>

        `,

        [{

            label: "Confirm & dispatch",

            onClick: () => {

                if (!$("confirmEligibility").checked) {

                    modalError(

                        "Confirm the responder eligibility review."

                    );

                    return;

                }

                if (

                    mission.status !== "Awaiting dispatch" ||

                    !responderAvailable(responder, mission.id)

                ) {

                    modalError(

                        "Assignment or availability has changed."

                    );

                    return;

                }

                if (

                    isEvacuation(mission) &&

                    !ppsEligible(centre, mission)

                ) {

                    modalError(

                        "Receiving PPS capacity is no longer sufficient."

                    );

                    return;

                }

                mission.responderId = responder.id;

                mission.responderName = responder.name;

                mission.team = responder.name;

                mission.ppsId = isEvacuation(mission)

                    ? centre.id

                    : "";

                mission.instructions = instructions;

                mission.status = "Awaiting acceptance";

                mission.assignedAt = Date.now();

                recordActivity(

                    mission,

                    "Rescue mission assigned",

                    `Demo assignment to ${responder.name}. ` +

                    instructions

                );

                currentTab = "Active";

                initialView = false;

                saveAndRefresh(

                    `Mission assigned to ${responder.name}.`,

                    mission

                );

            }

        }]

    );

}


/* =============================================
   PROGRESS AND HISTORY
============================================= */

function showProgressHistory() {

    const mission = selectedMission();

    if (!mission) {

        return;

    }

    const currentIndex =

        LIFECYCLE.indexOf(mission.status);

    const progress = LIFECYCLE.map((step, index) => {

        const completed =

            currentIndex >= 0 && index < currentIndex;

        const current = step === mission.status;

        return `

            <div class="progress-step

                ${completed ? "done" : ""}

                ${current ? "current" : ""}">

                <div class="progress-dot">

                    ${completed

                        ? '<i class="fa-solid fa-check"></i>'

                        : index + 1}

                </div>

                <div class="progress-step-content">

                    <strong>${escapeHTML(step)}</strong>

                    <small>

                        ${current

                            ? "Current recorded status"

                            : completed

                                ? "Earlier lifecycle stage"

                                : "Not reached"}

                    </small>

                </div>

            </div>

        `;

    }).join("");

    const history = (mission.history || [])

        .map(entry => `

            <div class="activity-item">

                <strong>

                    ${escapeHTML(entry.action)}

                </strong>

                <small>

                    ${escapeHTML(formatTime(entry.timestamp))}

                </small>

                <p>${escapeHTML(entry.notes)}</p>

            </div>

        `).join("");

    modal(

        "Mission progress & history",

        `

        <div class="modal-info">

            <p><strong>

                ${escapeHTML(mission.id)}

            </strong></p>

            <p>

                Current status:
                ${escapeHTML(mission.status)}

            </p>

            <p>

                Assigned responder:

                ${escapeHTML(
                    mission.responderName || "Unassigned"
                )}

            </p>

        </div>

        ${progress}

        <h3>Recorded activity</h3>

        <br>

        ${history || "<p>No additional activities recorded.</p>"}

        <p class="helper-text">

            Lifecycle stages are illustrative.

            Only the activity entries represent recorded
            demonstration actions.

        </p>

        `

    );

}


/* =============================================
   CONTACT RESPONDER
============================================= */

function contactResponder() {

    const mission = selectedMission();

    if (!mission) {

        return;

    }

    const responder = getResponder(

        mission.responderId || selectedResponderId

    );

    const name = mission.responderName ||

        responder?.name ||

        "No responder selected";

    modal(

        "Contact responder",

        `

        <div class="modal-info">

            <p><strong>Responder:</strong>

                ${escapeHTML(name)}

            </p>

            <p><strong>PPS:</strong>

                ${escapeHTML(responder?.pps || "Not available")}

            </p>

            <p><strong>Contact:</strong>

                ${escapeHTML(
                    responder?.contact || "Not available"
                )}

            </p>

        </div>

        <p class="modal-warning">

            Demonstration contact details cannot be used
            to place a real emergency call.

        </p>

        <div class="modal-field">

            <label for="contactNotes">

                Communication / follow-up notes

            </label>

            <textarea id="contactNotes"

                      placeholder="Record the communication attempt or responder update..."></textarea>

        </div>

        <p class="form-error" id="modalError"></p>

        `,

        [{

            label: "Save contact record",

            onClick: () => {

                const notes = $("contactNotes").value.trim();

                if (!notes) {

                    modalError("Enter a communication note.");

                    return;

                }

                recordActivity(

                    mission,

                    "Responder contact recorded",

                    `${name}: ${notes}`

                );

                saveAndRefresh("Contact record saved.");

            }

        }]

    );

}


/* =============================================
   ALLOWED MISSION STATUS TRANSITIONS
============================================= */

function nextStatuses(mission) {

    const transitions = {

        "Awaiting acceptance": ["Accepted"],

        "Accepted": ["En route"],

        "En route": ["On scene"],

        "On scene": ["In progress"],

        "In progress": ["Outcome recorded"],

        "Outcome recorded": ["Completed"]

    };

    return transitions[mission.status] || [];

}


/* =============================================
   UPDATE MISSION STATUS
============================================= */

function updateMissionStatus() {

    const mission = selectedMission();

    if (!mission) {

        return;

    }

    const next = nextStatuses(mission);

    if (!next.length) {

        toast(

            "No further normal status transition is available.",

            "warning"

        );

        return;

    }

    if (next[0] === "Outcome recorded") {

        recordOutcome();

        return;

    }

    modal(

        "Update mission status",

        `

        <p class="modal-warning">

            In this demo, the administrator records a simulated
            staff update. This is not live responder tracking.

        </p>

        <div class="modal-info">

            <p>Current status:

                <strong>${escapeHTML(mission.status)}</strong>

            </p>

        </div>

        <div class="modal-field">

            <label for="nextStatus">Next status</label>

            <select id="nextStatus">

                ${next.map(status => `

                    <option value="${escapeHTML(status)}">

                        ${escapeHTML(status)}

                    </option>

                `).join("")}

            </select>

        </div>

        <div class="modal-field">

            <label for="statusNotes">Status update notes</label>

            <textarea id="statusNotes"

                      placeholder="Record the field update..."></textarea>

        </div>

        <label class="modal-check">

            <input type="checkbox" id="confirmStatus">

            <span>

                Confirm this simulated field update.

            </span>

        </label>

        <p class="form-error" id="modalError"></p>

        `,

        [{

            label: "Update status",

            onClick: () => {

                if (!$("confirmStatus").checked) {

                    modalError(

                        "Confirm the simulated field update."

                    );

                    return;

                }

                const status = $("nextStatus").value;

                const notes = $("statusNotes").value.trim();

                if (!nextStatuses(mission).includes(status)) {

                    modalError("Invalid status transition.");

                    return;

                }

                if (

                    status === "Completed" &&

                    !mission.outcome

                ) {

                    modalError(

                        "A mission outcome must be recorded first."

                    );

                    return;

                }

                mission.status = status;

                if (status === "Completed") {

                    mission.completedAt = Date.now();

                    currentTab = "Completed";

                }

                recordActivity(

                    mission,

                    `Mission status updated to ${status}`,

                    notes || "Simulated field status update."

                );

                saveAndRefresh(

                    `Mission status: ${status}.`,

                    mission

                );

            }

        }]

    );

}


/* =============================================
   REASSIGN RESPONDER
============================================= */

function reassignResponder() {

    const mission = selectedMission();

    if (

        !mission ||

        ![

            "Awaiting acceptance",
            "Accepted",
            "En route"

        ].includes(mission.status)

    ) {

        toast(

            "Reassignment is not available at this mission stage.",

            "warning"

        );

        return;

    }

    const eligible = availableResponders(mission.id)

        .filter(responder =>

            responder.id !== mission.responderId

        );

    if (!eligible.length) {

        toast(

            "No alternative authorised responder is available.",

            "warning"

        );

        return;

    }

    modal(

        "Reassign evacuation responder",

        `

        <div class="modal-info">

            <p>

                Current assignment:

                ${escapeHTML(
                    mission.responderName || mission.team
                )}

            </p>

        </div>

        <div class="modal-field">

            <label for="replacementResponder">

                Replacement responder

            </label>

            <select id="replacementResponder">

                ${eligible.map(responder => `

                    <option value="${escapeHTML(responder.id)}">

                        ${escapeHTML(responder.name)} ·

                        ${escapeHTML(responder.pps)}

                    </option>

                `).join("")}

            </select>

        </div>

        <div class="modal-field">

            <label for="reassignReason">

                Reason for reassignment — required

            </label>

            <textarea id="reassignReason"

                placeholder="Explain why the assignment is changing..."></textarea>

        </div>

        <label class="modal-check">

            <input type="checkbox" id="confirmHandover">

            <span>

                Previous assignment handover and replacement
                eligibility reviewed in this demo.

            </span>

        </label>

        <p class="form-error" id="modalError"></p>

        `,

        [{

            label: "Confirm reassignment",

            onClick: () => {

                const replacement = getResponder(

                    $("replacementResponder").value

                );

                const reason = $("reassignReason").value.trim();

                if (

                    !replacement ||

                    !responderAvailable(replacement, mission.id)

                ) {

                    modalError(

                        "Replacement responder is unavailable."

                    );

                    return;

                }

                if (

                    !reason ||

                    !$("confirmHandover").checked

                ) {

                    modalError(

                        "Provide a reason and confirm the handover."

                    );

                    return;

                }

                const previous =

                    mission.responderName || mission.team;

                mission.responderId = replacement.id;

                mission.responderName = replacement.name;

                mission.team = replacement.name;

                mission.status = "Awaiting acceptance";

                mission.assignedAt = Date.now();

                recordActivity(

                    mission,

                    "Rescue responder reassigned",

                    `${previous} → ${replacement.name}. ${reason}`

                );

                saveAndRefresh(

                    `Mission reassigned to ${replacement.name}.`,

                    mission

                );

            }

        }]

    );

}


/* =============================================
   REPORT MISSION EXCEPTION
============================================= */

function reportException() {

    const mission = selectedMission();

    if (!mission || !isActive(mission)) {

        return;

    }

    modal(

        "Record mission exception",

        `

        <div class="modal-field">

            <label for="exceptionType">

                Exception type

            </label>

            <select id="exceptionType">

                <option value="Access obstruction">

                    Access obstruction

                </option>

                <option value="Additional support required">

                    Additional support required

                </option>

                <option value="Equipment unavailable">

                    Equipment unavailable

                </option>

                <option value="Reporter safety update">

                    Reporter safety update

                </option>

                <option value="Receiving PPS unavailable">

                    Receiving PPS unavailable

                </option>

                <option value="Communication lost">

                    Communication lost

                </option>

                <option value="Other exception">

                    Other exception

                </option>

            </select>

        </div>

        <div class="modal-field">

            <label for="exceptionNotes">

                Details and assistance required

            </label>

            <textarea id="exceptionNotes"

                      placeholder="Describe the reported situation..."></textarea>

        </div>

        <p class="helper-text">

            Recording an exception does not automatically
            complete or cancel the rescue mission.

        </p>

        <p class="form-error" id="modalError"></p>

        `,

        [{

            label: "Save exception",

            onClick: () => {

                const notes =

                    $("exceptionNotes").value.trim();

                const type = $("exceptionType").value;

                if (!notes) {

                    modalError("Enter the exception details.");

                    return;

                }

                mission.exception = {

                    type,

                    notes,

                    timestamp: Date.now()

                };

                if (type === "Access obstruction") {

                    mission.restriction = notes;

                }

                recordActivity(

                    mission,

                    `Mission exception: ${type}`,

                    notes

                );

                saveAndRefresh(

                    "Mission exception recorded.",

                    mission

                );

            }

        }]

    );

}


/* =============================================
   RECORD MISSION OUTCOME
============================================= */

function recordOutcome() {

    const mission = selectedMission();

    if (

        !mission ||

        mission.status !== "In progress"

    ) {

        return;

    }

    modal(

        "Record mission outcome",

        `

        <div class="modal-field">

            <label for="peopleAssisted">

                Number of people assisted

            </label>

            <input type="number"

                   id="peopleAssisted"

                   min="0"

                   step="1"

                   value="${mission.people ?? 0}">

        </div>

        <div class="modal-field">

            <label for="outcomeType">

                Recorded outcome

            </label>

            <select id="outcomeType">

                <option value="Receiving PPS">

                    Evacuated to receiving PPS

                </option>

                <option value="Medical care">

                    Transferred to medical care

                </option>

                <option value="Safe elsewhere">

                    Confirmed safe elsewhere

                </option>

                <option value="Further assistance required">

                    Further assistance required

                </option>

            </select>

        </div>

        <div class="modal-field">

            <label for="outcomeNotes">

                Outcome details and handover information

            </label>

            <textarea id="outcomeNotes"

                placeholder="Record where people were transferred and any remaining assistance..."></textarea>

        </div>

        <p class="form-error" id="modalError"></p>

        `,

        [{

            label: "Save outcome",

            onClick: () => {

                const raw = $("peopleAssisted").value;

                const people = Number(raw);

                const type = $("outcomeType").value;

                const notes = $("outcomeNotes").value.trim();

                if (

                    raw === "" ||

                    !Number.isInteger(people) ||

                    people < 0 ||

                    !notes

                ) {

                    modalError(

                        "Enter a valid number and outcome details."

                    );

                    return;

                }

                mission.outcome = {

                    peopleAssisted: people,

                    type,

                    notes,

                    timestamp: Date.now()

                };

                if (type === "Further assistance required") {

                    mission.exception = {

                        type,

                        notes,

                        timestamp: Date.now()

                    };

                    // Mission remains active until resolved.

                    mission.status = "In progress";

                } else {

                    mission.status = "Outcome recorded";

                }

                recordActivity(

                    mission,

                    "Mission outcome recorded",

                    `${people} people assisted. ${type}. ${notes}`

                );

                saveAndRefresh(

                    "Mission outcome saved.",

                    mission

                );

            }

        }]

    );

}


/* =============================================
   REQUEST MISSION CANCELLATION
============================================= */

function requestCancellation() {

    const mission = selectedMission();

    if (

        !mission ||

        !isActive(mission) ||

        mission.status === "Cancellation requested"

    ) {

        return;

    }

    modal(

        "Request mission cancellation",

        `

        <p>

            Cancellation must be acknowledged by
            the assigned responder before the mission closes.

        </p>

        <div class="modal-field">

            <label for="cancelReason">

                Reason for cancellation

            </label>

            <textarea id="cancelReason"

                      placeholder="Provide the cancellation justification..."></textarea>

        </div>

        <p class="modal-warning">

            A public safety update alone does not
            automatically cancel an active mission.

        </p>

        <p class="form-error" id="modalError"></p>

        `,

        [{

            label: "Request cancellation",

            className: "btn-danger",

            onClick: () => {

                const reason =

                    $("cancelReason").value.trim();

                if (!reason) {

                    modalError(

                        "A cancellation reason is required."

                    );

                    return;

                }

                mission.previousStatus = mission.status;

                mission.status = "Cancellation requested";

                mission.cancellationReason = reason;

                recordActivity(

                    mission,

                    "Mission cancellation requested",

                    reason

                );

                saveAndRefresh(

                    "Cancellation requested. Awaiting acknowledgement.",

                    mission

                );

            }

        }]

    );

}


/* =============================================
   ACKNOWLEDGE CANCELLATION
============================================= */

function acknowledgeCancellation() {

    const mission = selectedMission();

    if (

        !mission ||

        mission.status !== "Cancellation requested"

    ) {

        return;

    }

    modal(

        "Acknowledge cancellation",

        `

        <p>

            Record the simulated responder acknowledgement
            and confirm that no unresolved rescue needs
            are being closed by this cancellation.

        </p>

        <div class="modal-field">

            <label for="acknowledgementNotes">

                Acknowledgement and safety review

            </label>

            <textarea id="acknowledgementNotes"></textarea>

        </div>

        <label class="modal-check">

            <input type="checkbox" id="confirmAcknowledgement">

            <span>

                Simulated acknowledgement received
                and outstanding safety needs reviewed.

            </span>

        </label>

        <p class="form-error" id="modalError"></p>

        `,

        [{

            label: "Close cancelled mission",

            className: "btn-danger",

            onClick: () => {

                const notes =

                    $("acknowledgementNotes").value.trim();

                if (

                    !notes ||

                    !$("confirmAcknowledgement").checked

                ) {

                    modalError(

                        "Acknowledgement and review notes are required."

                    );

                    return;

                }

                mission.status = "Cancelled";

                mission.cancelledAt = Date.now();

                recordActivity(

                    mission,

                    "Mission cancellation acknowledged",

                    notes

                );

                currentTab = "Exceptions";

                saveAndRefresh(

                    "Mission cancellation recorded.",

                    mission

                );

            }

        }]

    );

}


/* =============================================
   SAVE MISSION INSTRUCTIONS
============================================= */

function saveInstructions() {

    const mission = selectedMission();

    if (

        !mission ||

        mission.status !== "Awaiting dispatch"

    ) {

        return;

    }

    mission.instructions =

        $("missionInstructions").value.trim();

    recordActivity(

        mission,

        "Mission instructions updated",

        mission.instructions || "Instructions cleared."

    );

    saveAndRefresh("Mission instructions saved.");

}


/* =============================================
   EXPORT MISSION RECORD
============================================= */

function exportMission() {

    const mission = selectedMission();

    if (!mission) {

        return;

    }

    const payload = {

        ...mission,

        exportedAt: new Date().toISOString(),

        demonstration: true

    };

    const blob = new Blob(

        [JSON.stringify(payload, null, 2)],

        { type: "application/json" }

    );

    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");

    link.href = url;

    link.download = `${mission.id}-mission.json`;

    document.body.appendChild(link);

    link.click();

    link.remove();

    setTimeout(() => URL.revokeObjectURL(url), 1000);

    toast("Mission record exported.");

}


/* =============================================
   REASSIGN / VIEW STATUS ACTION MENU
============================================= */

function openMissionActions() {

    const mission = selectedMission();

    if (!mission) {

        return;

    }

    const actions = [];

    if (mission.status === "Awaiting dispatch") {

        actions.push({

            label: "Save mission instructions",

            callback: saveInstructions

        });

    }

    if (nextStatuses(mission).length) {

        actions.push({

            label: "Update mission status",

            callback: updateMissionStatus

        });

    }

    if ([

        "Awaiting acceptance",
        "Accepted",
        "En route"

    ].includes(mission.status)) {

        actions.push({

            label: "Reassign responder",

            callback: reassignResponder

        });

    }

    if (isActive(mission)) {

        actions.push({

            label: "Record mission exception",

            callback: reportException

        });

    }

    if (mission.status === "Cancellation requested") {

        actions.push({

            label: "Acknowledge cancellation",

            callback: acknowledgeCancellation

        });

    } else if (isActive(mission)) {

        actions.push({

            label: "Request mission cancellation",

            callback: requestCancellation

        });

    }

    actions.push({

        label: "View progress & history",

        callback: showProgressHistory

    });

    actions.push({

        label: "Export mission record",

        callback: exportMission

    });

    modal(

        "Mission management",

        `

        <div class="modal-info">

            <p><strong>${escapeHTML(mission.id)}</strong></p>

            <p>

                ${escapeHTML(mission.title)} ·

                ${escapeHTML(mission.status)}

            </p>

        </div>

        <div class="modal-action-list" id="missionActionList">

        </div>

        `

    );

    actions.forEach(action => {

        const button = document.createElement("button");

        button.className = "btn btn-secondary";

        button.textContent = action.label;

        button.addEventListener("click", action.callback);

        $("missionActionList").appendChild(button);

    });

}


/* =============================================
   AVAILABLE RESPONDER DIRECTORY
============================================= */

function showResponderDirectory() {

    const rows = responders.map(responder => {

        const available =

            responderAvailable(responder);

        return `

            <div class="directory-row">

                <div>

                    <strong>

                        ${escapeHTML(responder.name)} ·

                        ${escapeHTML(responder.role)}

                    </strong>

                    <small>

                        ${escapeHTML(responder.pps)}

                    </small>

                    <small>

                        ${escapeHTML(responder.contact)}

                    </small>

                </div>

                <span class="${available

                    ? "text-success"

                    : "text-warning"}">

                    ${available ? "Available" : "Busy"}

                </span>

            </div>

        `;

    }).join("");

    modal(

        "Authorised evacuation responders",

        `

        <p>

            ${availableResponders().length}
            demonstration responders available.

        </p>

        ${rows}

        <p class="helper-text">

            The listed availability is simulated and
            does not represent live duty information.

        </p>

        `

    );

}


/* =============================================
   CREATE NEW DISPATCH
============================================= */

function newDispatch() {

    incidents = readArray(KEYS.incidents);

    const eligible = incidents.filter(incident =>

        incident.status === "Verified" &&

        [

            "Immediate rescue",
            "Evacuation assistance",
            "Medical assistance"

        ].includes(incident.response) &&

        !missions.some(mission =>

            mission.incidentId === incident.id &&

            !isTerminal(mission)

        )

    );

    if (!eligible.length) {

        const awaiting = missions.find(

            mission =>
                mission.status === "Awaiting dispatch"

        );

        modal(

            "New dispatch",

            `

            <p>

                No additional verified incidents
                are currently waiting for a new mission.

            </p>

            <p>

                Review an existing awaiting mission
                or verify another incident first.

            </p>

            <div class="modal-action-list">

                ${awaiting ? `

                    <button class="btn btn-secondary"

                            id="openAwaitingMission">

                        Open awaiting mission

                    </button>

                ` : ""}

                <a href="verification.html"

                   class="btn btn-secondary">

                    Open Incident Verification

                </a>

            </div>

            `

        );

        if (awaiting) {

            $("openAwaitingMission")

                .addEventListener("click", () => {

                    closeModal();

                    resetFilters();

                    currentTab = "Awaiting";

                    initialView = false;

                    selectedId = awaiting.id;

                    renderQueue();

                    renderDetails();

                    $("responderSection").scrollIntoView({

                        behavior: "smooth"

                    });

                });

        }

        return;

    }

    modal(

        "Create new rescue dispatch",

        `

        <div class="modal-field">

            <label for="newIncident">

                Verified incident

            </label>

            <select id="newIncident">

                ${eligible.map(incident => `

                    <option value="${escapeHTML(incident.id)}">

                        ${escapeHTML(incident.id)} ·

                        ${escapeHTML(incident.location)}

                    </option>

                `).join("")}

            </select>

        </div>

        <div class="modal-field">

            <label for="newInstructions">

                Initial instructions

            </label>

            <textarea id="newInstructions"></textarea>

        </div>

        <p class="helper-text">

            This creates an awaiting mission.

            A responder must still be assigned.

        </p>

        <p class="form-error" id="modalError"></p>

        `,

        [{

            label: "Create mission",

            onClick: () => {

                const id = $("newIncident").value;

                const incident = readArray(KEYS.incidents)

                    .find(item =>

                        item.id === id &&

                        item.status === "Verified"

                    );

                if (!incident) {

                    modalError("Incident is no longer eligible.");

                    return;

                }

                if (missions.some(mission =>

                    mission.incidentId === id &&

                    !isTerminal(mission)

                )) {

                    modalError(

                        "An active or awaiting mission already exists."

                    );

                    return;

                }

                const mission = {

                    id: uniqueId("RT"),

                    incidentId: incident.id,

                    title: incident.title,

                    location: incident.location,

                    priority: incident.priority,

                    people: incident.people,

                    verification: "Verified",

                    status: "Awaiting dispatch",

                    responderId: "",
                    responderName: "",
                    team: "",

                    ppsId: "PPS-001",

                    response: incident.response,

                    requirements: incident.description,

                    instructions:

                        $("newInstructions").value.trim(),

                    restriction:

                        "Confirm accessibility with field personnel.",

                    createdAt: Date.now(),

                    verifiedAt: incident.verifiedAt,

                    assignedAt: null,
                    completedAt: null,

                    history: [],
                    outcome: null,
                    exception: null,

                    simulation: true

                };

                missions.unshift(mission);

                recordActivity(

                    mission,

                    "New rescue mission created",

                    `Created from verified incident ${incident.id}.`

                );

                resetFilters();

                currentTab = "Awaiting";

                initialView = false;

                selectedId = mission.id;

                saveAndRefresh(

                    "New rescue mission created.",

                    mission

                );

            }

        }]

    );

}


/* =============================================
   RENDER MISSION EXCEPTIONS
============================================= */

function renderExceptions() {

    const exceptions = missions

        .filter(mission => mission.exception)

        .sort((a, b) =>

            b.exception.timestamp -

            a.exception.timestamp

        )

        .slice(0, 4);

    const updates = $("exceptionUpdates");

    updates.innerHTML = "";

    // This is the illustrative safety update in Figma.

    const safetyNote = document.createElement("p");

    safetyNote.textContent =

        "SOS-024 • Sample safety update • " +

        "Do not close rescue requests without review.";

    updates.appendChild(safetyNote);

    exceptions.forEach(mission => {

        const paragraph = document.createElement("p");

        paragraph.textContent =

            `${mission.id} • ` +

            `${mission.exception.type} • ` +

            mission.exception.notes;

        updates.appendChild(paragraph);

    });

}


/* =============================================
   FILTER AND SEARCH EVENTS
============================================= */

function applyFilters() {

    saveDraft();

    initialView = false;

    visibleLimit = 4;

    reconcileSelection();

    renderQueue();

    renderDetails();

}

function resetFilters() {

    filterPriority = "All";

    filterAssignment = "All";

    filterSort = "priority";

    $("priorityFilter").value = "All";

    $("assignmentFilter").value = "All";

    $("sortFilter").value = "priority";

    $("missionSearch").value = "";

}

function selectTab(tab) {

    currentTab = tab;

    applyFilters();

}

$("filterToggle").addEventListener("click", () => {

    $("filterPanel").hidden = !$("filterPanel").hidden;

    $("filterToggle").setAttribute(

        "aria-expanded",

        String(!$("filterPanel").hidden)

    );

});

$("priorityFilter").addEventListener("change", event => {

    filterPriority = event.target.value;

    applyFilters();

});

$("assignmentFilter").addEventListener("change", event => {

    filterAssignment = event.target.value;

    applyFilters();

});

$("sortFilter").addEventListener("change", event => {

    filterSort = event.target.value;

    applyFilters();

});

$("missionSearch").addEventListener(

    "input",

    applyFilters

);

$("resetFilters").addEventListener("click", () => {

    resetFilters();

    currentTab = "All";

    applyFilters();

});

document.querySelectorAll(".status-tabs .tab")

    .forEach(button => {

        button.addEventListener("click", () => {

            selectTab(button.dataset.status);

        });

    });

$("historyFilter").addEventListener("click", () => {

    resetFilters();

    selectTab(

        currentTab === "Exceptions"

            ? "All"

            : "Exceptions"

    );

});

$("loadMoreButton").addEventListener("click", () => {

    visibleLimit += 4;

    renderQueue();

});


/* =============================================
   SUMMARY CARD EVENTS
============================================= */

$("awaitingCard").addEventListener("click", () => {

    resetFilters();

    selectTab("Awaiting");

    $("queuePanel").scrollIntoView({

        behavior: "smooth"

    });

});

$("activeCard").addEventListener("click", () => {

    resetFilters();

    selectTab("Active");

    $("queuePanel").scrollIntoView({

        behavior: "smooth"

    });

});

$("completedCard").addEventListener("click", () => {

    resetFilters();

    selectTab("Completed");

    $("queuePanel").scrollIntoView({

        behavior: "smooth"

    });

});

$("availableCard").addEventListener(

    "click",

    showResponderDirectory

);


/* =============================================
   MISSION ACTION EVENTS
============================================= */

$("newDispatch").addEventListener(

    "click",

    newDispatch

);

$("changePPS").addEventListener(

    "click",

    changeReceivingPPS

);

$("confirmDispatch").addEventListener(

    "click",

    confirmDispatch

);

$("progressHistory").addEventListener(

    "click",

    showProgressHistory

);

$("contactResponder").addEventListener(

    "click",

    contactResponder

);

$("reassignStatus").addEventListener(

    "click",

    openMissionActions

);

$("missionInstructions").addEventListener(

    "input",

    saveDraft

);


/* =============================================
   TOPBAR SEARCH
============================================= */

$("globalSearch").addEventListener("click", () => {

    resetFilters();

    currentTab = "All";

    applyFilters();

    $("queuePanel").scrollIntoView({

        behavior: "smooth"

    });

    $("missionSearch").focus({

        preventScroll: true

    });

});


/* =============================================
   SIDEBAR COLLAPSE
============================================= */

const collapsed = readStorage(KEYS.sidebar, false);

document.body.classList.toggle(

    "sidebar-collapsed",

    Boolean(collapsed)

);

$("collapseSidebar").setAttribute(

    "aria-expanded",

    String(!collapsed)

);

$("collapseSidebar").addEventListener("click", () => {

    const state = document.body.classList.toggle(

        "sidebar-collapsed"

    );

    saveStorage(KEYS.sidebar, state);

    $("collapseSidebar").setAttribute(

        "aria-expanded",

        String(!state)

    );

    $("profileMenu").hidden = true;

});


/* =============================================
   ADMINISTRATOR PROFILE
============================================= */

function showAccount() {

    $("profileMenu").hidden = true;

    modal(

        "Administrator account",

        `

        <div class="modal-info">

            <p><strong>Name:</strong> Administrator</p>

            <p><strong>Role:</strong> Super Admin</p>

            <p><strong>Workspace:</strong>

                Shah Alam, Selangor

            </p>

            <p><strong>Environment:</strong> Demonstration</p>

        </div>

        <p class="helper-text">

            Secure account management requires
            Firebase Authentication and server-side authorisation.

        </p>

        `

    );

}

$("profileButton").addEventListener("click", () => {

    if (

        document.body.classList.contains("sidebar-collapsed") ||

        window.innerWidth <= 1024

    ) {

        showAccount();

        return;

    }

    $("profileMenu").hidden = !$("profileMenu").hidden;

});

$("accountButton").addEventListener(

    "click",

    showAccount

);

$("logoutButton").addEventListener("click", () => {

    $("profileMenu").hidden = true;

    modal(

        "Sign out",

        "<p>Return to the SafeZone sign-in page?</p>",

        [{

            label: "Sign out",

            onClick: async () => {

                await window.safeZoneSignOut();

                location.href = "index.html";

            }

        }]

    );

});


/* =============================================
   WORKSPACE LOCK
============================================= */

function lockWorkspace() {

    closeModal();

    $("profileMenu").hidden = true;

    if (!$("lockScreen").open) {

        $("lockScreen").showModal();

    }

}

$("lockButton").addEventListener(

    "click",

    lockWorkspace

);

$("profileLock").addEventListener(

    "click",

    lockWorkspace

);

$("unlockButton").addEventListener("click", () => {

    $("lockScreen").close();

});

$("lockScreen").addEventListener("cancel", event => {

    event.preventDefault();

});


/* =============================================
   MODAL AND PROFILE DISMISSAL
============================================= */

$("closeModal").addEventListener(

    "click",

    closeModal

);

$("modal").addEventListener("click", event => {

    if (event.target === $("modal")) {

        closeModal();

    }

});

document.addEventListener("click", event => {

    if (

        !$("profileButton").contains(event.target) &&

        !$("profileMenu").contains(event.target)

    ) {

        $("profileMenu").hidden = true;

    }

});


/* =============================================
   CROSS-TAB DATA SYNCHRONIZATION
============================================= */

window.addEventListener("storage", event => {

    if (event.key === KEYS.missions) {

        const updated = readStorage(KEYS.missions, null);

        if (Array.isArray(updated)) {

            missions = updated;

        }

    }

    if ([

        KEYS.incidents,
        KEYS.dispatch,
        KEYS.missions

    ].includes(event.key)) {

        closeModal();

        Object.keys(drafts).forEach(

            id => delete drafts[id]

        );

        importVerificationTasks();

        reconcileSelection();

        updateSummary();

        renderQueue();

        renderDetails();

        renderExceptions();

    }

});


/* =============================================
   URL PARAMETERS

   Supported examples:

   dispatch.html?filter=unassigned

   dispatch.html?incident=SOS-024

   dispatch.html?mission=RT-0416
============================================= */

function handleURLParameters() {

    const params = new URLSearchParams(

        window.location.search

    );

    const filter = params.get("filter");

    const incident = params.get("incident");

    const missionId = params.get("mission");

    if (filter === "unassigned") {

        currentTab = "Awaiting";

        filterAssignment = "Unassigned";

        $("assignmentFilter").value = "Unassigned";

        initialView = false;

    }

    const requested = missions.find(mission =>

        (

            missionId && mission.id === missionId

        ) ||

        (

            incident && mission.incidentId === incident

        )

    );

    if (requested) {

        selectedId = requested.id;

        currentTab = "All";

        $("missionSearch").value = requested.id;

        initialView = false;

    }

    reconcileSelection();

}


/* =============================================
   APPLICATION INITIALIZATION
============================================= */

function initialize() {

    importVerificationTasks();

    handleURLParameters();

    updateClock();

    updateSummary();

    renderQueue();

    renderDetails();

    renderExceptions();

    setInterval(updateClock, 1000);

    setInterval(() => {

        updateSummary();

        renderQueue();

    }, 60000);

}

initialize();
