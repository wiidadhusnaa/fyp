
"use strict";

/* =============================================
   SAFEZONE — INCIDENT VERIFICATION
   DEMONSTRATION DATA AND FUNCTIONALITY
============================================= */

const STORAGE_KEY = "safezone_incidents_v1";
const AUDIT_KEY = "safezone_audit_logs_v1";
const DISPATCH_KEY = "safezone_dispatch_tasks_v1";

const $ = (id) => document.getElementById(id);

const priorityRank = {
    Critical: 0,
    High: 1,
    Moderate: 2,
    Low: 3
};


/* =============================================
   DEMONSTRATION INCIDENT DATA
============================================= */

function createDemoReports() {

    const now = Date.now();

    const makeReport = (data) => ({
        id: "",
        title: "",
        type: "Report",
        location: "",
        priority: "Moderate",
        status: "Pending",
        people: null,
        team: "",
        response: "Monitor situation",
        reporter: "Public user · Mobile report",
        contact: "01X-XXX XXXX",
        description: "",
        evidence: [],
        notes: "",
        informationRequested: false,
        dispatched: false,
        createdAt: now - 60000,
        verifiedAt: null,
        history: [],
        ...data
    });

    const reports = [

        makeReport({
            id: "SOS-024",
            title: "Citizen SOS",
            type: "SOS",
            location: "Kg. Sungai Rasau",
            priority: "Critical",
            people: 4,
            response: "Immediate rescue",
            reporter: "Public user · Mobile SOS",
            description:
                "Four people reportedly stranded and requesting evacuation assistance.",
            createdAt: now - 4 * 60000
        }),

        makeReport({
            id: "RPT-023",
            title: "Rising floodwater",
            location: "Jalan Kebun",
            priority: "High",
            response: "Evacuation assistance",
            description:
                "Residents reported rapidly rising floodwater near residential properties. Access conditions require further assessment.",
            createdAt: now - 8 * 60000
        }),

        makeReport({
            id: "RPT-022",
            title: "Bridge obstruction",
            location: "Sg. Klang",
            priority: "High",
            status: "Verified",
            team: "Team Alpha",
            dispatched: true,
            response: "Road inspection",
            description:
                "A bridge is reportedly obstructed by debris following heavy rainfall. The incident has been reviewed.",
            createdAt: now - 15 * 60000,
            verifiedAt: now - 10 * 60000
        }),

        makeReport({
            id: "RPT-021",
            title: "Flooded road",
            location: "Jalan Contoh",
            priority: "Moderate",
            response: "Road inspection",
            description:
                "Floodwater has covered part of the road. Vehicle accessibility is currently unconfirmed.",
            createdAt: now - 22 * 60000
        }),

        makeReport({
            id: "SOS-020",
            title: "Citizen SOS",
            type: "SOS",
            location: "Padang Jawa",
            priority: "Critical",
            people: 3,
            team: "Team Bravo",
            dispatched: true,
            response: "Immediate rescue",
            reporter: "Public user · Mobile SOS",
            description:
                "Three residents are reportedly stranded inside a residential building.",
            createdAt: now - 31 * 60000
        }),

        makeReport({
            id: "SOS-019",
            title: "Citizen SOS",
            type: "SOS",
            location: "Seksyen 7",
            priority: "Critical",
            people: 2,
            team: "Team Alpha",
            dispatched: true,
            response: "Medical assistance",
            reporter: "Public user · Mobile SOS",
            description:
                "Two residents require evacuation and possible medical assistance.",
            createdAt: now - 38 * 60000
        }),

        makeReport({
            id: "RPT-018",
            title: "Blocked road",
            location: "Setia Alam",
            priority: "High",
            team: "Team Bravo",
            dispatched: true,
            response: "Road inspection",
            description:
                "A fallen tree and flood debris are obstructing road access.",
            createdAt: now - 45 * 60000
        }),

        makeReport({
            id: "RPT-017",
            title: "Flooded area",
            location: "Taman Sri Muda",
            priority: "Moderate",
            response: "Monitor situation",
            description:
                "Water accumulation has been reported in a residential area.",
            createdAt: now - 50 * 60000
        })

    ];

    // Generate the remaining demonstration records.
    // Initial dataset:
    // 24 total reports, 7 pending, 15 verified, 2 rejected.

    const locations = [
        "Seksyen 13",
        "Seksyen 19",
        "Padang Jawa",
        "Setia Alam",
        "Jalan Kebun",
        "Taman Sri Muda",
        "Bukit Jelutong"
    ];

    for (let number = 16; number >= 3; number--) {

        const location = locations[number % locations.length];

        reports.push(makeReport({
            id: `RPT-${String(number).padStart(3, "0")}`,
            title: number % 2 === 0 ? "Flooded road" : "Flooded area",
            location: location,
            priority: number % 3 === 0 ? "Moderate" : "Low",
            status: "Verified",
            response: "No dispatch required",
            description:
                `Demonstration field report reviewed for ${location}.`,
            createdAt: now - (100 + number) * 60000,
            verifiedAt: now - (50 + number) * 60000
        }));

    }

    reports.push(makeReport({
        id: "RPT-002",
        title: "Duplicate road report",
        location: "Jalan Kebun",
        priority: "Low",
        status: "Rejected",
        description: "A duplicate demonstration report.",
        notes: "Duplicate report already recorded.",
        createdAt: now - 180 * 60000
    }));

    reports.push(makeReport({
        id: "RPT-001",
        title: "Other hazard",
        location: "Seksyen 7",
        priority: "Low",
        status: "Rejected",
        description: "A test report submitted to the demo workspace.",
        notes: "Confirmed demonstration test submission.",
        createdAt: now - 200 * 60000
    }));

    return reports;
}


/* =============================================
   LOCAL STORAGE
============================================= */

function readStorage(key, fallback) {

    try {

        const saved = localStorage.getItem(key);

        return saved ? JSON.parse(saved) : fallback;

    } catch (error) {

        console.warn("Unable to read local storage:", error);

        return fallback;

    }
}

function writeStorage(key, data) {

    try {

        localStorage.setItem(key, JSON.stringify(data));

        return true;

    } catch (error) {

        console.error("Storage error:", error);

        showToast(
            "Unable to save changes. Check browser storage.",
            "error"
        );

        return false;

    }
}

let reports = readStorage(STORAGE_KEY, null);

if (!Array.isArray(reports) || reports.length === 0) {

    reports = createDemoReports();

    writeStorage(STORAGE_KEY, reports);

}

let auditLogs = readStorage(AUDIT_KEY, []);
let dispatchTasks = readStorage(DISPATCH_KEY, []);

if (!Array.isArray(auditLogs)) {
    auditLogs = [];
}

if (!Array.isArray(dispatchTasks)) {
    dispatchTasks = [];
}


/* =============================================
   APPLICATION STATE
============================================= */

let selectedId = reports[0]?.id || null;

let currentStatus = "All";
let currentPriority = "All";
let currentType = "All";
let currentSort = "priority";

let visibleLimit = 4;

// The initial Figma queue contains mixed statuses.
// Keep the first four sample reports initially.
let initialView = true;

let drafts = {};


/* =============================================
   SECURITY HELPER FOR DYNAMIC HTML
============================================= */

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

    const formatted = new Intl.DateTimeFormat("en-GB", {
        timeZone: "Asia/Kuala_Lumpur",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false
    }).format(new Date());

    $("currentTime").textContent = `${formatted} MYT`;
}

function timeAgo(timestamp) {

    const minutes = Math.max(
        0,
        Math.floor((Date.now() - timestamp) / 60000)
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

function formatDate(timestamp) {

    return new Intl.DateTimeFormat("en-MY", {
        timeZone: "Asia/Kuala_Lumpur",
        dateStyle: "medium",
        timeStyle: "short"
    }).format(new Date(timestamp));

}

function malaysiaDate(timestamp) {

    return new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Kuala_Lumpur",
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
    }).format(new Date(timestamp));

}

function twoDigits(number) {

    return String(number).padStart(2, "0");

}


/* =============================================
   SUMMARY CALCULATIONS
============================================= */

function updateSummary() {

    const pending = reports.filter(
        report => report.status === "Pending"
    ).length;

    const critical = reports.filter(
        report =>
            report.type === "SOS" &&
            report.priority === "Critical" &&
            report.status === "Pending"
    ).length;

    const verifiedToday = reports.filter(
        report =>
            report.status === "Verified" &&
            report.verifiedAt &&
            malaysiaDate(report.verifiedAt) === malaysiaDate(Date.now())
    ).length;

    const unassigned = reports.filter(
        report =>
            report.status === "Pending" &&
            !report.team
    ).length;

    $("pendingCount").textContent = twoDigits(pending);
    $("criticalCount").textContent = twoDigits(critical);
    $("verifiedCount").textContent = twoDigits(verifiedToday);
    $("unassignedCount").textContent = twoDigits(unassigned);

    $("sidebarPending").textContent = pending;
    $("pendingTab").textContent = `Pending ${pending}`;

    const existingDispatch = reports.filter(
        report => report.dispatched && report.status !== "Rejected"
    ).length;

    $("sidebarDispatch").textContent = existingDispatch;
}


/* =============================================
   FILTER AND SORT REPORTS
============================================= */

function getFilteredReports() {

    const keyword = $("reportSearch").value
        .trim()
        .toLowerCase();

    let result = reports.filter(report => {

        const searchable = [
            report.id,
            report.title,
            report.location,
            report.description
        ].join(" ").toLowerCase();

        const matchesSearch =
            !keyword || searchable.includes(keyword);

        const matchesStatus =
            currentStatus === "All" ||
            report.status === currentStatus;

        const matchesPriority =
            currentPriority === "All" ||
            report.priority === currentPriority;

        const matchesType =
            currentType === "All" ||
            report.type === currentType;

        return (
            matchesSearch &&
            matchesStatus &&
            matchesPriority &&
            matchesType
        );

    });

    if (initialView) {

        return result.sort(
            (a, b) => b.createdAt - a.createdAt
        );

    }

    result.sort((a, b) => {

        if (currentSort === "newest") {
            return b.createdAt - a.createdAt;
        }

        if (currentSort === "oldest") {
            return a.createdAt - b.createdAt;
        }

        return (
            priorityRank[a.priority] - priorityRank[b.priority] ||
            b.createdAt - a.createdAt
        );

    });

    return result;
}

function statusColor(report) {

    if (report.status === "Rejected") {
        return "text-danger";
    }

    if (report.priority === "Critical") {
        return "text-danger";
    }

    if (report.priority === "High") {
        return "text-warning";
    }

    if (report.status === "Verified") {
        return "text-success";
    }

    return "text-primary";
}


/* =============================================
   RENDER REPORT LIST
============================================= */

function renderQueue() {

    const filtered = getFilteredReports();

    const visible = filtered.slice(0, visibleLimit);

    const reportList = $("reportList");

    reportList.innerHTML = "";

    if (visible.length === 0) {

        reportList.innerHTML = `
            <div class="queue-empty">
                <p>No matching reports found.</p>
                <p>Try adjusting your search or filters.</p>
            </div>
        `;

    }

    visible.forEach(report => {

        const card = document.createElement("button");

        card.type = "button";

        card.className =
            "report-card" +
            (selectedId === report.id ? " selected" : "");

        card.setAttribute(
            "aria-pressed",
            String(selectedId === report.id)
        );

        const title = report.type === "SOS" && report.people !== null
            ? `${report.title} · ${report.people} people`
            : report.title;

        const assignment = report.team
            ? ` · ${report.team}`
            : report.type === "SOS"
                ? " · Unassigned"
                : "";

        const requestedInfo = report.informationRequested
            ? " · Info requested"
            : "";

        card.innerHTML = `
            <div class="report-meta">
                <span>${escapeHTML(report.id)}</span>
                <span>· ${escapeHTML(timeAgo(report.createdAt))}</span>
            </div>

            <span class="report-name">
                ${escapeHTML(title)}
            </span>

            <span class="report-location">
                ${escapeHTML(report.location)}
            </span>

            <span class="report-state ${statusColor(report)}">
                ${escapeHTML(
                    report.priority +
                    " · " +
                    report.status +
                    assignment +
                    requestedInfo
                )}
            </span>
        `;

        card.addEventListener("click", () => {

            selectReport(report.id);

            if (window.innerWidth <= 800) {

                $("detailPanel").scrollIntoView({
                    behavior: "smooth",
                    block: "start"
                });

            }

        });

        reportList.appendChild(card);

    });

    const sortLabel = initialView
        ? "Recent reports"
        : currentSort === "priority"
            ? "Priority first"
            : currentSort === "newest"
                ? "Newest first"
                : "Oldest first";

    $("queueSubtitle").textContent =
        `${sortLabel} · ${visible.length} shown`;

    $("reportCount").textContent =
        `${visible.length} of ${filtered.length} reports`;

    $("loadMoreButton").hidden =
        visible.length >= filtered.length;

    document.querySelectorAll(".status-tabs .tab").forEach(tab => {

        tab.classList.toggle(
            "active",
            tab.dataset.status === currentStatus
        );

    });

    $("historyFilter").setAttribute(
        "aria-pressed",
        String(currentStatus === "Rejected")
    );

}


/* =============================================
   REPORT SELECTION AND DRAFTS
============================================= */

function getSelectedReport() {

    return reports.find(report => report.id === selectedId);

}

function saveDraft() {

    if (!selectedId || $("reportContent").hidden) {
        return;
    }

    drafts[selectedId] = {
        priority: $("assessmentPriority").value,
        response: $("responseRequired").value,
        team: $("rescueTeam").value,
        notes: $("verificationNotes").value
    };

}

function selectReport(id) {

    saveDraft();

    selectedId = id;

    renderQueue();
    renderDetails();

}

function reconcileSelection() {

    const filtered = getFilteredReports();

    if (!filtered.some(report => report.id === selectedId)) {

        saveDraft();

        selectedId = filtered[0]?.id || null;

    }

}


/* =============================================
   RENDER REPORT DETAILS
============================================= */

function renderDetails() {

    const report = getSelectedReport();

    $("emptyDetail").hidden = Boolean(report);
    $("reportContent").hidden = !report;

    if (!report) {
        return;
    }

    $("detailReference").textContent =
        `REPORT DETAILS / ${report.id}`;

    $("detailTitle").textContent = report.title;

    $("detailSubtitle").textContent =
        `${report.location} · Submitted ${timeAgo(report.createdAt)}`;

    $("detailPriority").textContent =
        report.priority.toUpperCase();

    $("detailPriority").className =
        `priority-badge ${report.priority.toLowerCase()}`;

    $("detailPeople").textContent =
        report.people === null
            ? "Not reported"
            : `${report.people} ${report.people === 1 ? "person" : "people"}`;

    $("detailStatus").textContent =
        report.informationRequested && report.status === "Pending"
            ? "Information requested"
            : report.status;

    $("detailStatus").className =
        report.status === "Verified"
            ? "text-success"
            : report.status === "Rejected"
                ? "text-danger"
                : "text-warning";

    $("detailTeam").textContent =
        report.team || "Unassigned";

    $("detailTeam").className =
        report.team ? "text-primary" : "text-danger";

    $("detailDescription").textContent =
        report.description;

    $("detailReporter").textContent =
        report.reporter;

    $("detailContact").textContent =
        report.contact;

    $("mapLocation").textContent =
        report.location;

    $("viewMapLink").href =
        `map.html?incident=${encodeURIComponent(report.id)}`;

    $("evidenceLabel").textContent =
        report.evidence.length > 0
            ? `${report.evidence.length} attachment(s)`
            : "No media loaded in demo";

    const draft = drafts[report.id] || report;

    $("assessmentPriority").value = draft.priority;
    $("responseRequired").value = draft.response;
    $("rescueTeam").value = draft.team || "";
    $("verificationNotes").value = draft.notes || "";

    const pending = report.status === "Pending";

    $("verifyOnly").disabled = !pending;

    $("verifyDispatch").disabled =
        report.status === "Rejected" || report.dispatched;

    $("rejectReport").disabled =
        !pending || report.dispatched;

    $("urgentDispatch").disabled =
        !pending || report.dispatched;

    $("assessmentPriority").disabled =
        report.status === "Rejected";

    $("responseRequired").disabled =
        report.status === "Rejected";

    $("rescueTeam").disabled =
        report.status === "Rejected" || report.dispatched;

    $("verificationNotes").disabled =
        report.status === "Rejected";

}


/* =============================================
   REUSABLE MODAL
============================================= */

function closeModal() {

    if ($("modal").open) {
        $("modal").close();
    }

}

function openModal(title, content, buttons = []) {

    $("modalTitle").textContent = title;
    $("modalBody").innerHTML = content;
    $("modalFooter").innerHTML = "";

    const cancel = document.createElement("button");

    cancel.className = "btn btn-secondary";
    cancel.textContent = buttons.length ? "Cancel" : "Close";

    cancel.addEventListener("click", closeModal);

    $("modalFooter").appendChild(cancel);

    buttons.forEach(config => {

        const button = document.createElement("button");

        button.className =
            `btn ${config.className || "btn-primary"}`;

        button.textContent = config.label;

        button.addEventListener("click", config.onClick);

        $("modalFooter").appendChild(button);

    });

    if (!$("modal").open) {
        $("modal").showModal();
    }

}


/* =============================================
   TOAST NOTIFICATIONS
============================================= */

function showToast(message, type = "success") {

    const toast = document.createElement("div");

    toast.className = `toast ${type}`;

    const icon = document.createElement("i");

    icon.className = type === "error"
        ? "fa-solid fa-circle-exclamation"
        : type === "warning"
            ? "fa-solid fa-triangle-exclamation"
            : "fa-solid fa-circle-check";

    const text = document.createElement("span");

    text.textContent = message;

    const close = document.createElement("button");

    close.innerHTML = '<i class="fa-solid fa-xmark"></i>';
    close.setAttribute("aria-label", "Dismiss notification");

    close.addEventListener("click", () => toast.remove());

    toast.append(icon, text, close);

    $("toastContainer").appendChild(toast);

    setTimeout(() => toast.remove(), 4500);

}


/* =============================================
   AUDIT AND HISTORY RECORDS
============================================= */

function recordActivity(report, action, notes = "") {

    const entry = {
        id: crypto.randomUUID
            ? crypto.randomUUID()
            : `LOG-${Date.now()}-${Math.random().toString(36).slice(2)}`,

        incidentId: report.id,
        action: action,
        notes: notes,
        administrator: "Administrator",
        role: "Super Admin",
        module: "Incident Verification",
        timestamp: Date.now()
    };

    if (!Array.isArray(report.history)) {
        report.history = [];
    }

    report.history.unshift(entry);
    auditLogs.unshift(entry);

    writeStorage(AUDIT_KEY, auditLogs);

}

function saveAndRefresh(message) {

    const saved = writeStorage(STORAGE_KEY, reports);

    delete drafts[selectedId];

    updateSummary();

    reconcileSelection();

    renderQueue();
    renderDetails();

    closeModal();

    if (saved) {
        showToast(message);
    }

}


/* =============================================
   GET ASSESSMENT VALUES
============================================= */

function getAssessment() {

    return {
        priority: $("assessmentPriority").value,
        response: $("responseRequired").value,
        team: $("rescueTeam").value,
        notes: $("verificationNotes").value.trim()
    };

}

function createDispatchTask(report, urgent = false) {

    const existing = dispatchTasks.find(
        task => task.incidentId === report.id
    );

    if (existing) {
        return existing;
    }

    const task = {
        id: `DSP-${Date.now()}`,
        incidentId: report.id,
        title: report.title,
        location: report.location,
        priority: report.priority,
        people: report.people,
        team: report.team,
        response: report.response,
        notes: report.notes,
        status: "Assigned",
        urgent: urgent,
        simulation: true,
        assignedAt: Date.now()
    };

    dispatchTasks.unshift(task);

    writeStorage(DISPATCH_KEY, dispatchTasks);

    return task;
}


/* =============================================
   VERIFY ONLY
============================================= */

function verifyOnly() {

    const report = getSelectedReport();

    if (!report || report.status !== "Pending") {
        return;
    }

    const assessment = getAssessment();

    openModal(
        "Verify incident",
        `
        <p>
            Confirm the verification of
            <strong>${escapeHTML(report.id)}</strong>.
        </p>

        <div class="modal-info">
            <p>Incident: ${escapeHTML(report.title)}</p>
            <p>Location: ${escapeHTML(report.location)}</p>
            <p>Priority: ${escapeHTML(assessment.priority)}</p>
        </div>

        <p>
            This action verifies the report without creating
            a new rescue dispatch task.
        </p>
        `,
        [{
            label: "Confirm verification",
            onClick: () => {

                if (report.status !== "Pending") {
                    return;
                }

                report.priority = assessment.priority;
                report.response = assessment.response;
                report.notes = assessment.notes;

                report.status = "Verified";
                report.verifiedAt = Date.now();
                report.informationRequested = false;

                recordActivity(
                    report,
                    "Incident verified",
                    assessment.notes || "Verified without new dispatch."
                );

                saveAndRefresh(
                    `${report.id} verified successfully.`
                );

            }
        }]
    );

}


/* =============================================
   VERIFY AND DISPATCH
============================================= */

function verifyAndDispatch() {

    const report = getSelectedReport();

    if (
        !report ||
        report.status === "Rejected" ||
        report.dispatched
    ) {
        return;
    }

    const assessment = getAssessment();

    if (!assessment.team) {

        showToast(
            "Please select an available rescue team.",
            "warning"
        );

        $("rescueTeam").focus();

        return;
    }

    if (assessment.response === "No dispatch required") {

        showToast(
            "Select a response that requires dispatch.",
            "warning"
        );

        $("responseRequired").focus();

        return;
    }

    openModal(
        "Verify & dispatch",
        `
        <p>
            Verify this incident and create a rescue dispatch task.
        </p>

        <div class="modal-info">

            <p>
                <strong>Report:</strong>
                ${escapeHTML(report.id)}
            </p>

            <p>
                <strong>Location:</strong>
                ${escapeHTML(report.location)}
            </p>

            <p>
                <strong>Priority:</strong>
                ${escapeHTML(assessment.priority)}
            </p>

            <p>
                <strong>Response:</strong>
                ${escapeHTML(assessment.response)}
            </p>

            <p>
                <strong>Rescue team:</strong>
                ${escapeHTML(assessment.team)}
            </p>

        </div>

        <p class="modal-warning">
            Demonstration only. No real rescue team
            will be contacted or dispatched.
        </p>
        `,
        [{
            label: "Confirm dispatch",
            onClick: () => {

                if (
                    report.dispatched ||
                    report.status === "Rejected"
                ) {
                    return;
                }

                Object.assign(report, assessment);

                report.status = "Verified";

                report.verifiedAt =
                    report.verifiedAt || Date.now();

                report.informationRequested = false;
                report.dispatched = true;

                const task = createDispatchTask(report);

                recordActivity(
                    report,
                    "Incident verified and assigned",
                    `Demo dispatch ${task.id} assigned to ${report.team}. ${report.notes}`
                );

                saveAndRefresh(
                    `${report.id} verified and assigned to ${report.team}.`
                );

            }
        }]
    );

}


/* =============================================
   CONTACT REPORTER
============================================= */

function contactReporter() {

    const report = getSelectedReport();

    if (!report) {
        return;
    }

    const canCall = /^\+?[\d\s-]{9,16}$/.test(report.contact);

    const contactLink = canCall
        ? `<p>
            <a href="tel:${escapeHTML(
                report.contact.replace(/[^\d+]/g, "")
            )}">
                Call reporter
            </a>
           </p>`
        : `<p class="modal-warning">
            No callable telephone number is available
            in the demonstration record.
           </p>`;

    openModal(
        "Contact reporter",
        `
        <div class="modal-info">

            <p>
                <strong>Incident:</strong>
                ${escapeHTML(report.id)}
            </p>

            <p>
                <strong>Reporter:</strong>
                ${escapeHTML(report.reporter)}
            </p>

            <p>
                <strong>Contact:</strong>
                ${escapeHTML(report.contact)}
            </p>

        </div>

        ${contactLink}

        <label for="contactNote">
            Contact attempt / follow-up notes
        </label>

        <textarea id="contactNote"
                  placeholder="Record the contact attempt or information needed..."></textarea>

        <p class="helper-text">
            This records an administrator note.
            It does not send a message to the reporter.
        </p>

        <p class="form-error" id="modalError"></p>
        `,
        [{
            label: "Save contact record",
            onClick: () => {

                const note = $("contactNote").value.trim();

                if (!note) {

                    $("modalError").textContent =
                        "Please enter the contact record.";

                    return;
                }

                recordActivity(
                    report,
                    "Reporter contact recorded",
                    note
                );

                saveAndRefresh(
                    "Reporter contact record saved."
                );

            }
        }]
    );

}


/* =============================================
   REQUEST ADDITIONAL INFORMATION
============================================= */

function requestInformation() {

    const report = getSelectedReport();

    if (!report || report.status !== "Pending") {

        showToast(
            "Only pending reports can request additional information.",
            "warning"
        );

        return;
    }

    openModal(
        "Request additional information",
        `
        <p>
            Record the information required for
            <strong>${escapeHTML(report.id)}</strong>.
        </p>

        <label for="informationNote">
            Information required
        </label>

        <textarea id="informationNote"
            placeholder="Example: Confirm current location and number of people affected."></textarea>

        <p class="helper-text">
            A request is saved locally. Mobile notifications
            require Firebase integration.
        </p>

        <p class="form-error" id="modalError"></p>
        `,
        [{
            label: "Save information request",
            onClick: () => {

                const note = $("informationNote").value.trim();

                if (!note) {

                    $("modalError").textContent =
                        "Please specify the information required.";

                    return;
                }

                report.informationRequested = true;

                recordActivity(
                    report,
                    "Additional information requested",
                    note
                );

                saveAndRefresh(
                    "Information request recorded."
                );

            }
        }]
    );

}


/* =============================================
   REJECT REPORT WITH REASON
============================================= */

function rejectReport() {

    const report = getSelectedReport();

    if (
        !report ||
        report.status !== "Pending" ||
        report.dispatched
    ) {
        return;
    }

    openModal(
        "Reject incident report",
        `
        <p>
            Rejecting <strong>${escapeHTML(report.id)}</strong>
            will remove it from the pending queue.
        </p>

        <label for="rejectionCategory">
            Rejection category
        </label>

        <select id="rejectionCategory">
            <option value="">Select reason</option>
            <option value="Confirmed duplicate">Confirmed duplicate</option>
            <option value="Confirmed test submission">Confirmed test submission</option>
            <option value="Confirmed false report">Confirmed false report</option>
            <option value="Outside operational scope">Outside operational scope</option>
            <option value="Other confirmed reason">Other confirmed reason</option>
        </select>

        <br><br>

        <label for="rejectionReason">
            Explain the reason
        </label>

        <textarea id="rejectionReason"
            placeholder="Provide your findings and justification..."></textarea>

        <p class="modal-warning">
            Missing photographs or incomplete evidence alone
            must not be used to dismiss an SOS request.
        </p>

        <p class="form-error" id="modalError"></p>
        `,
        [{
            label: "Reject report",
            className: "btn-danger",
            onClick: () => {

                const category = $("rejectionCategory").value;
                const reason = $("rejectionReason").value.trim();

                if (!category || !reason) {

                    $("modalError").textContent =
                        "Please select a category and provide a reason.";

                    return;
                }

                report.status = "Rejected";
                report.informationRequested = false;
                report.notes = `${category}: ${reason}`;

                report.rejectedAt = Date.now();

                recordActivity(
                    report,
                    "Incident rejected",
                    report.notes
                );

                saveAndRefresh(
                    `${report.id} rejected. Reason recorded.`
                );

            }
        }]
    );

}


/* =============================================
   URGENT DISPATCH BEFORE VERIFICATION
============================================= */

function urgentDispatch() {

    const report = getSelectedReport();

    if (
        !report ||
        report.status !== "Pending" ||
        report.dispatched
    ) {
        return;
    }

    const assessment = getAssessment();

    if (!assessment.team) {

        showToast(
            "Select a rescue team before urgent escalation.",
            "warning"
        );

        $("rescueTeam").focus();

        return;
    }

    if (assessment.response === "No dispatch required") {

        showToast(
            "Select an emergency response type.",
            "warning"
        );

        return;
    }

    openModal(
        "Urgent dispatch before verification",
        `
        <p>
            Create an urgent demonstration dispatch for
            <strong>${escapeHTML(report.id)}</strong>
            while its verification remains pending.
        </p>

        <div class="modal-info">
            <p>Team: ${escapeHTML(assessment.team)}</p>
            <p>Location: ${escapeHTML(report.location)}</p>
        </div>

        <label for="escalationReason">
            Urgent escalation reason — required
        </label>

        <textarea id="escalationReason"
            placeholder="Explain why immediate action is necessary..."></textarea>

        <p class="modal-warning">
            This is a demonstration assignment only.
            No actual emergency services will be notified.
        </p>

        <p class="form-error" id="modalError"></p>
        `,
        [{
            label: "Confirm urgent assignment",
            onClick: () => {

                const reason = $("escalationReason").value.trim();

                if (!reason) {

                    $("modalError").textContent =
                        "An escalation reason is required.";

                    return;
                }

                if (report.dispatched) {
                    return;
                }

                Object.assign(report, assessment);

                report.status = "Pending";
                report.dispatched = true;

                report.notes =
                    `${assessment.notes}\nUrgent escalation: ${reason}`.trim();

                createDispatchTask(report, true);

                recordActivity(
                    report,
                    "Urgent dispatch before verification",
                    reason
                );

                saveAndRefresh(
                    `Urgent demo assignment created for ${report.id}.`
                );

            }
        }]
    );

}


/* =============================================
   DUPLICATE CHECK
============================================= */

function checkDuplicates() {

    const report = getSelectedReport();

    if (!report) {
        return;
    }

    const normalized = report.location.trim().toLowerCase();

    const matches = reports.filter(item => {

        const sameLocation =
            item.location.trim().toLowerCase() === normalized;

        const withinSixHours =
            Math.abs(item.createdAt - report.createdAt) <=
            6 * 60 * 60 * 1000;

        return (
            item.id !== report.id &&
            item.status !== "Rejected" &&
            sameLocation &&
            withinSixHours
        );

    });

    const result = matches.length
        ? matches.map(item => `
            <div class="modal-info">
                <p><strong>${escapeHTML(item.id)}</strong></p>
                <p>${escapeHTML(item.title)}</p>
                <p>${escapeHTML(item.location)}</p>
                <p>${escapeHTML(item.status)} · ${escapeHTML(item.priority)}</p>
            </div>
        `).join("")
        : `
            <div class="modal-info">
                No potentially matching reports were found
                using the available demo location and time data.
            </div>
        `;

    openModal(
        "Possible duplicate check",
        `
        <p>
            Comparing ${escapeHTML(report.id)}
            with incidents in the same reported location
            within six hours.
        </p>

        ${result}

        <p class="helper-text">
            A matching location does not confirm a duplicate.
            Administrator review is required.
        </p>
        `
    );

}


/* =============================================
   SUPPORTING EVIDENCE
============================================= */

function viewEvidence() {

    const report = getSelectedReport();

    if (!report) {
        return;
    }

    if (!report.evidence.length) {

        openModal(
            "Supporting evidence",
            `
            <div class="modal-info">

                <p>
                    No supporting media is available
                    for ${escapeHTML(report.id)}.
                </p>

            </div>

            <p>
                Public users may submit optional photographs
                with their flood reports.
            </p>

            <p class="helper-text">
                Missing media does not invalidate an SOS
                or prevent necessary assistance.
            </p>
            `
        );

        return;

    }

    const attachments = report.evidence.map((item, index) => {

        return `
            <div class="modal-info">

                <strong>
                    ${escapeHTML(item.name || `Attachment ${index + 1}`)}
                </strong>

                <p>Attachment metadata available.</p>

            </div>
        `;

    }).join("");

    openModal(
        "Supporting evidence",
        attachments +
        `<p class="helper-text">
            Actual media retrieval requires secure file-storage integration.
        </p>`
    );

}


/* =============================================
   ACTIVITY HISTORY
============================================= */

function showActivityHistory() {

    const report = getSelectedReport();

    if (!report) {
        return;
    }

    const history = report.history || [];

    const entries = history.map(entry => `
        <div class="activity-item">

            <strong>${escapeHTML(entry.action)}</strong>

            <small>
                ${escapeHTML(entry.administrator)} ·
                ${escapeHTML(formatDate(entry.timestamp))}
            </small>

            <p>${escapeHTML(entry.notes)}</p>

        </div>
    `).join("");

    openModal(
        "Activity history",
        `
        <p>
            Recorded activities for
            <strong>${escapeHTML(report.id)}</strong>.
        </p>

        ${entries}

        <div class="activity-item">

            <strong>Report submitted</strong>

            <small>
                ${escapeHTML(formatDate(report.createdAt))}
            </small>

            <p>
                ${escapeHTML(report.reporter)}
            </p>

        </div>
        `
    );

}


/* =============================================
   EXPORT SELECTED REPORT
============================================= */

function exportReport() {

    const report = getSelectedReport();

    if (!report) {
        return;
    }

    const data = {
        ...report,
        exportedAt: new Date().toISOString(),
        demonstration: true
    };

    const blob = new Blob(
        [JSON.stringify(data, null, 2)],
        { type: "application/json" }
    );

    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");

    link.href = url;
    link.download = `${report.id}-report.json`;

    document.body.appendChild(link);

    link.click();
    link.remove();

    setTimeout(() => URL.revokeObjectURL(url), 1000);

    showToast("Incident report exported.");

}


/* =============================================
   SAVE ASSESSMENT WITHOUT VERIFICATION
============================================= */

function saveAssessment() {

    const report = getSelectedReport();

    if (!report || report.status === "Rejected") {
        return;
    }

    const assessment = getAssessment();

    report.priority = assessment.priority;
    report.response = assessment.response;
    report.notes = assessment.notes;

    // Selecting a team alone does not assign it.
    // Actual demo assignment requires a dispatch action.

    recordActivity(
        report,
        "Assessment updated",
        assessment.notes || "Priority and response assessment updated."
    );

    saveAndRefresh("Assessment saved.");

}


/* =============================================
   MORE ACTIONS
============================================= */

function openMoreActions() {

    const report = getSelectedReport();

    if (!report) {
        return;
    }

    openModal(
        "More actions",
        `
        <div class="modal-action-list">

            <button class="btn btn-secondary"
                    id="moreSaveAssessment">

                <i class="fa-regular fa-floppy-disk"></i>
                Save assessment

            </button>

            <button class="btn btn-secondary"
                    id="moreRequestInfo">

                <i class="fa-regular fa-message"></i>
                Request additional information

            </button>

            <button class="btn btn-secondary"
                    id="moreExportReport">

                <i class="fa-solid fa-file-export"></i>
                Export incident report

            </button>

            <button class="btn btn-secondary"
                    id="moreDuplicateCheck">

                <i class="fa-regular fa-copy"></i>
                Check possible duplicates

            </button>

            <button class="btn btn-secondary"
                    id="moreOpenMap">

                <i class="fa-regular fa-map"></i>
                View on live master map

            </button>

        </div>
        `
    );

    $("moreSaveAssessment").disabled =
        report.status === "Rejected";

    $("moreRequestInfo").disabled =
        report.status !== "Pending";

    $("moreSaveAssessment").addEventListener(
        "click",
        saveAssessment
    );

    $("moreRequestInfo").addEventListener(
        "click",
        requestInformation
    );

    $("moreExportReport").addEventListener(
        "click",
        exportReport
    );

    $("moreDuplicateCheck").addEventListener(
        "click",
        checkDuplicates
    );

    $("moreOpenMap").addEventListener("click", () => {

        window.location.href =
            `map.html?incident=${encodeURIComponent(report.id)}`;

    });

}


/* =============================================
   FILTER STATE
============================================= */

function applyFilters() {

    saveDraft();

    initialView = false;
    visibleLimit = 4;

    reconcileSelection();

    renderQueue();
    renderDetails();

}

function setStatus(status) {

    currentStatus = status;

    applyFilters();

}

function resetFilterValues() {

    currentPriority = "All";
    currentType = "All";
    currentSort = "priority";

    $("priorityFilter").value = "All";
    $("typeFilter").value = "All";
    $("sortFilter").value = "priority";

    $("reportSearch").value = "";

}


/* =============================================
   SEARCH, FILTERS AND TABS
============================================= */

$("reportSearch").addEventListener(
    "input",
    applyFilters
);

$("filterToggle").addEventListener("click", () => {

    const panel = $("filterPanel");

    panel.hidden = !panel.hidden;

    $("filterToggle").setAttribute(
        "aria-expanded",
        String(!panel.hidden)
    );

});

$("priorityFilter").addEventListener("change", event => {

    currentPriority = event.target.value;

    applyFilters();

});

$("typeFilter").addEventListener("change", event => {

    currentType = event.target.value;

    applyFilters();

});

$("sortFilter").addEventListener("change", event => {

    currentSort = event.target.value;

    applyFilters();

});

$("resetFilters").addEventListener("click", () => {

    resetFilterValues();

    currentStatus = "All";

    applyFilters();

});

document.querySelectorAll(".status-tabs .tab").forEach(tab => {

    tab.addEventListener("click", () => {

        setStatus(tab.dataset.status);

    });

});

$("historyFilter").addEventListener("click", () => {

    resetFilterValues();

    setStatus(
        currentStatus === "Rejected" ? "All" : "Rejected"
    );

});

$("loadMoreButton").addEventListener("click", () => {

    visibleLimit += 4;

    renderQueue();

});


/* =============================================
   SUMMARY CARD INTERACTIONS
============================================= */

$("pendingCard").addEventListener("click", () => {

    resetFilterValues();

    setStatus("Pending");

    $("queuePanel").scrollIntoView({
        behavior: "smooth"
    });

});

$("criticalCard").addEventListener("click", () => {

    resetFilterValues();

    currentPriority = "Critical";
    currentType = "SOS";
    currentStatus = "Pending";

    $("priorityFilter").value = "Critical";
    $("typeFilter").value = "SOS";

    $("filterPanel").hidden = false;

    $("filterToggle").setAttribute(
        "aria-expanded",
        "true"
    );

    applyFilters();

    $("queuePanel").scrollIntoView({
        behavior: "smooth"
    });

});

$("verifiedCard").addEventListener("click", () => {

    resetFilterValues();

    setStatus("Verified");

    $("queuePanel").scrollIntoView({
        behavior: "smooth"
    });

});

$("unassignedCard").addEventListener("click", () => {

    window.location.href = "dispatch.html?filter=unassigned";

});


/* =============================================
   REPORT ACTION EVENT LISTENERS
============================================= */

$("verifyOnly").addEventListener(
    "click",
    verifyOnly
);

$("verifyDispatch").addEventListener(
    "click",
    verifyAndDispatch
);

$("contactReporter").addEventListener(
    "click",
    contactReporter
);

$("contactAction").addEventListener(
    "click",
    contactReporter
);

$("rejectReport").addEventListener(
    "click",
    rejectReport
);

$("urgentDispatch").addEventListener(
    "click",
    urgentDispatch
);

$("duplicateCheck").addEventListener(
    "click",
    checkDuplicates
);

$("activityHistory").addEventListener(
    "click",
    showActivityHistory
);

$("moreActions").addEventListener(
    "click",
    openMoreActions
);

$("evidenceButton").addEventListener(
    "click",
    viewEvidence
);

[
    "assessmentPriority",
    "responseRequired",
    "rescueTeam",
    "verificationNotes"

].forEach(id => {

    $(id).addEventListener("input", saveDraft);

});


/* =============================================
   GLOBAL HEADER SEARCH
============================================= */

$("globalSearch").addEventListener("click", () => {

    resetFilterValues();

    currentStatus = "All";

    applyFilters();

    $("queuePanel").scrollIntoView({
        behavior: "smooth",
        block: "start"
    });

    $("reportSearch").focus({
        preventScroll: true
    });

});


/* =============================================
   SIDEBAR INTERACTIONS
============================================= */

const sidebarCollapsed = readStorage(
    "safezone_sidebar_collapsed",
    false
);

document.body.classList.toggle(
    "sidebar-collapsed",
    Boolean(sidebarCollapsed)
);

$("collapseSidebar").setAttribute(
    "aria-expanded",
    String(!sidebarCollapsed)
);

$("collapseSidebar").addEventListener("click", () => {

    const collapsed = document.body.classList.toggle(
        "sidebar-collapsed"
    );

    $("collapseSidebar").setAttribute(
        "aria-expanded",
        String(!collapsed)
    );

    $("profileMenu").hidden = true;

    writeStorage(
        "safezone_sidebar_collapsed",
        collapsed
    );

});

$("profileButton").addEventListener("click", () => {

    if (
        document.body.classList.contains("sidebar-collapsed") ||
        window.innerWidth <= 1024
    ) {

        openProfileDetails();

        return;

    }

    $("profileMenu").hidden = !$("profileMenu").hidden;

});

function openProfileDetails() {

    $("profileMenu").hidden = true;

    openModal(
        "Administrator account",
        `
        <div class="modal-info">

            <p><strong>Name:</strong> Administrator</p>
            <p><strong>Role:</strong> Super Admin</p>
            <p><strong>Workspace:</strong> Shah Alam, Selangor</p>
            <p><strong>Environment:</strong> Demonstration</p>

        </div>

        <p class="helper-text">
            Secure account management will become available
            after authentication integration.
        </p>
        `
    );

}

$("profileDetails").addEventListener(
    "click",
    openProfileDetails
);

$("logoutButton").addEventListener("click", () => {

    $("profileMenu").hidden = true;

    openModal(
        "Sign out",
        `
        <p>
            Return to the SafeZone sign-in page?
        </p>

        <p class="helper-text">
            Locally saved demonstration reports will remain available.
        </p>
        `,
        [{
            label: "Sign out",
            onClick: async () => {

                await window.safeZoneSignOut();

                window.location.href = "index.html";

            }
        }]
    );

});


/* =============================================
   DEMO WORKSPACE LOCK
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
   MODAL CLOSE BEHAVIOUR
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
   CROSS-TAB DEMO DATA SYNCHRONIZATION
============================================= */

window.addEventListener("storage", event => {

    if (event.key === STORAGE_KEY) {

        const updated = readStorage(STORAGE_KEY, null);

        if (Array.isArray(updated)) {

            reports = updated;
            drafts = {};

            closeModal();
            reconcileSelection();

            updateSummary();
            renderQueue();
            renderDetails();

        }

    }

    if (event.key === AUDIT_KEY) {

        auditLogs = readStorage(AUDIT_KEY, []);

    }

    if (event.key === DISPATCH_KEY) {

        dispatchTasks = readStorage(DISPATCH_KEY, []);

    }

});


/* =============================================
   HANDLE INCIDENT URL PARAMETER

   Example:
   verification.html?incident=SOS-024
============================================= */

function handleURLParameters() {

    const params = new URLSearchParams(
        window.location.search
    );

    const incident = params.get("incident");

    if (
        incident &&
        reports.some(report => report.id === incident)
    ) {

        selectedId = incident;

        initialView = false;
        currentStatus = "All";

        $("reportSearch").value = incident;

    }

}


/* =============================================
   APPLICATION INITIALIZATION
============================================= */

function initialize() {

    handleURLParameters();

    updateClock();

    updateSummary();

    renderQueue();

    renderDetails();

    setInterval(updateClock, 1000);

    setInterval(() => {

        updateSummary();

        renderQueue();

    }, 60000);

}

initialize();
