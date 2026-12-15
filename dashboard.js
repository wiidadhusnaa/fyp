
import { auth, db, isFirebaseConfigComplete } from './firebase.js';
import * as authSDK from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';

/* ==============================================
   01. FIREBASE AUTHENTICATION
============================================== */


/*
    DEMONSTRATION MODE

    true:
    Allows the dashboard to be previewed
    with fictional sample data.

    false:
    Requires an authorised Firebase
    Super Admin account.

    IMPORTANT:
    Set this to false before deploying
    your actual operational website.
*/

const DEVELOPMENT_DEMO_MODE = false;


let currentAdministrator = null;


/* ==============================================
   02. DOM REFERENCES
============================================== */

const $ = id => document.getElementById(id);

const appLayout = $('appLayout');

const profileButton = $('profileButton');

const profileMenu = $('profileMenu');

const searchDialog = $('searchDialog');

const lockDialog = $('lockDialog');

const accountDialog = $('accountDialog');

const mapDetailDialog = $('mapDetailDialog');


/* ==============================================
   03. DEMONSTRATION DASHBOARD DATA
============================================== */

// These values reproduce the sample information
// from the SafeZone Figma dashboard.
//
// No records represent actual emergencies.

const dashboardData = {

    fieldReports: 24,

    pendingVerification: 7,

    criticalSOS: 3,

    awaitingDispatch: 4,

    dispatch: {

        awaitingAcceptance: 3,

        enRoute: 4,

        inProgress: 6

    },


    /* Relief Centre Records */

    centres: [

        {

            id: 'pps-001',

            name: 'Dewan Seksyen 7',

            admissionStatus: 'Open',

            occupancy: 120,

            capacity: 300

        },

        {

            id: 'pps-002',

            name: 'Sekolah Contoh B',

            admissionStatus: 'Open',

            occupancy: 270,

            capacity: 300

        },

        {

            id: 'pps-003',

            name: 'Dewan Contoh C',

            admissionStatus: 'Closed',

            occupancy: null,

            capacity: null

        }

    ],


    /* Priority Reports */

    reports: [

        {

            id: 'SOS-024',

            type: 'Critical SOS',

            priority: 'Critical',

            location: 'Kg. Sungai Rasau',

            description: '4 people',

            time: '10:42 MYT',

            status: 'Pending verification'

        },

        {

            id: 'RPT-023',

            type: 'Flood hazard',

            priority: 'High',

            location: 'Jalan Kebun',

            description: 'rising water',

            time: 'Sample report',

            status: 'Pending verification'

        }

    ]

};


/* ==============================================
   04. WEBSITE MODULES
============================================== */

const modules = [

    {

        title: 'Overview',

        description: 'Operational dashboard',

        icon: 'layout-dashboard',

        url: 'dashboard.html',

        keywords: 'dashboard home overview statistics'

    },

    {

        title: 'Live Master Map',

        description: 'Incidents, PPS and geographical monitoring',

        icon: 'map',

        url: 'map.html',

        keywords: 'map location gps road route directions'

    },

    {

        title: 'Incident Verification',

        description: 'Review reports and SOS requests',

        icon: 'clipboard-check',

        url: 'verification.html',

        keywords: 'report verify pending sos incident hazard'

    },

    {

        title: 'Rescue Dispatch',

        description: 'Rescue assignments and mission progress',

        icon: 'truck',

        url: 'dispatch.html',

        keywords: 'rescue dispatch mission team assignment'

    },

    {

        title: 'Emergency Broadcast',

        description: 'Announcements and emergency notifications',

        icon: 'megaphone',

        url: 'broadcast.html',

        keywords: 'announcement alert notification broadcast'

    },

    {

        title: 'PPS & Staff Monitor',

        description: 'Relief centres, occupancy, staff and supplies',

        icon: 'house',

        url: 'pps.html',

        keywords: 'pps shelter staff occupancy inventory supply'

    },

    {

        title: 'Analytics & Reports',

        description: 'Operational statistics and historical trends',

        icon: 'chart-no-axes-combined',

        url: 'analytics.html',

        keywords: 'analytics chart statistics export data'

    },

    {

        title: 'System Audit Logs',

        description: 'Recorded system activities',

        icon: 'history',

        url: 'audit.html',

        keywords: 'audit logs history activity record'

    },

    {

        title: 'Users & Access',

        description: 'User accounts and role authorisation',

        icon: 'shield-check',

        url: 'users.html',

        keywords: 'users account role permission admin staff'

    }

];


/* ==============================================
   05. HELPER FUNCTIONS
============================================== */


/* Load Lucide Icons */

function refreshIcons() {

    if (window.lucide) {

        window.lucide.createIcons();

    }

}


/* Safely Create HTML Elements */

function createElement(tag, className, text) {

    const element = document.createElement(tag);


    if (className) {

        element.className = className;

    }


    if (text !== undefined && text !== null) {

        element.textContent = String(text);

    }


    return element;

}


/* Format Numerical Values */

function formatNumber(value) {

    return new Intl.NumberFormat('en-MY')

        .format(value);

}


/* Create Navigation Buttons */

function createLink(text, href, className) {

    const link = createElement(

        'a',

        className,

        text

    );

    link.href = href;

    return link;

}


/* Check Known Occupancy */

function hasKnownOccupancy(centre) {

    return Number.isFinite(centre.occupancy)

        && Number.isFinite(centre.capacity)

        && centre.occupancy >= 0

        && centre.capacity > 0;

}


/* Calculate Percentage */

function occupancyPercentage(centre) {

    if (!hasKnownOccupancy(centre)) {

        return null;

    }


    return Math.round(

        (centre.occupancy / centre.capacity) * 100

    );

}


/* ==============================================
   06. MALAYSIA LIVE CLOCK
============================================== */

function updateMalaysiaClock() {

    const formatter = new Intl.DateTimeFormat(

        'en-GB',

        {

            timeZone: 'Asia/Kuala_Lumpur',

            hour: '2-digit',

            minute: '2-digit',

            hourCycle: 'h23'

        }

    );


    $('malaysiaClock').textContent =

        formatter.format(new Date()) + ' MYT';

}


updateMalaysiaClock();

setInterval(updateMalaysiaClock, 1000);


/* ==============================================
   07. DASHBOARD METRIC CALCULATIONS
============================================== */

function renderMetrics() {

    const knownCentres = dashboardData.centres

        .filter(hasKnownOccupancy);


    const totalEvacuees = knownCentres.reduce(

        (total, centre) =>

            total + centre.occupancy,

        0

    );


    const activeCentres = dashboardData.centres

        .filter(centre =>

            centre.admissionStatus === 'Open'

        ).length;


    $('totalEvacuees').textContent =

        knownCentres.length

        ? formatNumber(totalEvacuees) + ' known'

        : 'Unavailable';


    $('totalReports').textContent =

        formatNumber(dashboardData.fieldReports);


    $('activePPS').textContent =

        activeCentres + ' / ' +

        dashboardData.centres.length;


    $('criticalSOS').textContent =

        formatNumber(dashboardData.criticalSOS);


    $('verificationBadge').textContent =

        dashboardData.pendingVerification;


    $('dispatchBadge').textContent =

        dashboardData.awaitingDispatch;


    $('pendingReportsCaption').textContent =

        dashboardData.pendingVerification +

        ' pending verification';

}


/* ==============================================
   08. RELIEF CENTRE CAPACITY
============================================== */

function renderCentres() {

    const container = $('centreList');

    container.replaceChildren();


    for (const centre of dashboardData.centres) {


        const percentage = occupancyPercentage(centre);


        /* Centre Link */

        const item = createElement(

            'a',

            'centre-item'

        );

        item.href =

            'pps.html?id=' +

            encodeURIComponent(centre.id);


        /* Centre Name */

        const heading = createElement(

            'div',

            'centre-heading'

        );


        const name = createElement(

            'h4',

            '',

            centre.name

        );


        /* Admission Status */

        const status = createElement(

            'span',

            'centre-status',

            centre.admissionStatus

        );


        if (centre.admissionStatus === 'Closed') {

            status.classList.add('danger-text');

        } else if (

            centre.admissionStatus === 'Restricted'

        ) {

            status.classList.add('warning-text');

        } else {

            status.classList.add('success-text');

        }


        heading.append(name, status);


        /* Occupancy Values */

        const values = createElement(

            'div',

            'capacity-values'

        );


        const occupancy = createElement(

            'span',

            '',

            percentage === null

            ? 'Occupancy unavailable'

            : formatNumber(centre.occupancy) +

              ' / ' +

              formatNumber(centre.capacity) +

              ' occupants'

        );


        const value = createElement(

            'strong',

            '',

            percentage === null

            ? '—'

            : percentage + '%'

        );


        values.append(occupancy, value);


        /* Occupancy Bar */

        const track = createElement(

            'div',

            'progress-track'

        );


        if (percentage === null) {

            track.classList.add('unavailable');

            track.setAttribute(

                'aria-label',

                'Occupancy unavailable'

            );

        } else {


            const fill = createElement(

                'div',

                'progress-fill'

            );


            if (percentage >= 100) {

                fill.classList.add('full');

            } else if (percentage >= 85) {

                fill.classList.add('near-full');

            } else {

                fill.classList.add('normal');

            }


            fill.style.width =

                Math.min(percentage, 100) + '%';


            track.setAttribute(

                'role',

                'progressbar'

            );


            track.setAttribute(

                'aria-label',

                centre.name + ' occupancy'

            );


            track.setAttribute('aria-valuemin', '0');

            track.setAttribute('aria-valuemax', '100');


            track.setAttribute(

                'aria-valuenow',

                String(Math.min(percentage, 100))

            );


            track.setAttribute(

                'aria-valuetext',

                percentage + '% occupied'

            );


            track.appendChild(fill);

        }


        /* Available Spaces */

        let remainingText;


        if (centre.admissionStatus === 'Closed') {

            remainingText =

                'Not accepting arrivals';

        } else if (

            centre.admissionStatus === 'Restricted'

        ) {

            remainingText =

                'Restricted admission · Contact PPS';

        } else if (percentage === null) {

            remainingText =

                'Available capacity not reported';

        } else {

            const spaces =

                centre.capacity - centre.occupancy;


            remainingText = spaces < 0

                ? Math.abs(spaces) + ' above capacity'

                : spaces + ' spaces remaining';

        }


        const remaining = createElement(

            'p',

            'remaining-spaces',

            remainingText

        );


        item.append(

            heading,

            values,

            track,

            remaining

        );


        container.appendChild(item);

    }


    /* Summary Calculations */

    const knownCentres = dashboardData.centres

        .filter(hasKnownOccupancy);


    const totalOccupancy = knownCentres.reduce(

        (total, centre) =>

            total + centre.occupancy,

        0

    );


    const totalCapacity = knownCentres.reduce(

        (total, centre) =>

            total + centre.capacity,

        0

    );


    const accepting = dashboardData.centres.filter(

        centre => centre.admissionStatus === 'Open'

    ).length;


    $('capacityDescription').textContent =

        dashboardData.centres.length +

        ' sample centres · ' +

        accepting +

        ' accepting arrivals';


    let summary = knownCentres.length

        ? 'Known headcount: ' +

          formatNumber(totalOccupancy) +

          ' / ' +

          formatNumber(totalCapacity)

        : 'No occupancy data reported';


    if (

        dashboardData.centres.some(

            centre =>

                centre.admissionStatus === 'Closed'

                && !hasKnownOccupancy(centre)

        )

    ) {

        summary += ' • Closed PPS not reported';

    }


    $('capacitySummary').textContent = summary;

}


/* ==============================================
   09. PENDING REPORTS
============================================== */

function renderReports() {

    const container = $('reportList');

    container.replaceChildren();


    $('pendingReportsSummary').textContent =

        dashboardData.pendingVerification +

        ' awaiting verification • showing ' +

        dashboardData.reports.length +

        ' priority records';


    if (!dashboardData.reports.length) {

        container.appendChild(

            createElement(

                'p',

                'empty-state',

                'No pending priority reports.'

            )

        );

        return;

    }


    for (const report of dashboardData.reports) {


        /* Report Row */

        const row = createElement(

            'div',

            'report-row'

        );


        /* Report Identification */

        const identification = createElement(

            'div',

            'report-identification'

        );


        const id = createElement(

            'strong',

            'report-id',

            report.id

        );


        const category = createElement(

            'span',

            'report-category',

            report.type

        );


        category.classList.add(

            report.priority === 'Critical'

            ? 'danger-text'

            : 'warning-text'

        );


        identification.append(id, category);


        /* Location Information */

        const location = createElement(

            'div',

            'report-location'

        );


        const title = createElement(

            'strong',

            '',

            report.location +

            ' • ' +

            report.description

        );


        const metadata = createElement(

            'p',

            '',

            report.time +

            ' • ' +

            report.status

        );


        location.append(title, metadata);


        /* Review Report Button */

        const reviewButton = createLink(

            'Review report',

            'verification.html?id=' +

            encodeURIComponent(report.id),

            'button button-dark'

        );


        row.append(

            identification,

            location,

            reviewButton

        );


        container.appendChild(row);

    }

}


/* ==============================================
   10. RESCUE DISPATCH SUMMARY
============================================== */

function renderDispatch() {

    const dispatch = dashboardData.dispatch;


    const total =

        dispatch.awaitingAcceptance +

        dispatch.enRoute +

        dispatch.inProgress;


    $('openDispatchCount').textContent =

        formatNumber(total);


    $('dispatchSummary').textContent =

        dispatch.awaitingAcceptance +

        ' awaiting acceptance • ' +

        dispatch.enRoute +

        ' en route • ' +

        dispatch.inProgress +

        ' in progress';

}


/* ==============================================
   11. RENDER COMPLETE DASHBOARD
============================================== */

function renderDashboard() {

    renderMetrics();

    renderCentres();

    renderReports();

    renderDispatch();

    refreshIcons();

}


/* ==============================================
   12. SIDEBAR COLLAPSE
============================================== */

function updateSidebar(collapsed) {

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


    const icon = createElement('i');


    icon.setAttribute(

        'data-lucide',

        collapsed

        ? 'panel-left-open'

        : 'panel-left-close'

    );


    const text = createElement(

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


/* Restore Previous Sidebar Preference */

let savedCollapse = false;


try {

    savedCollapse =

        localStorage.getItem(

            'safezone-sidebar-collapsed'

        ) === 'true';

} catch {

    savedCollapse = false;

}


if (window.innerWidth > 760) {

    updateSidebar(savedCollapse);

}


/* Toggle Sidebar */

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


        updateSidebar(collapsed);


        try {

            localStorage.setItem(

                'safezone-sidebar-collapsed',

                String(collapsed)

            );

        } catch {

            // Continue without local preference storage.

        }

    }

);


/* ==============================================
   13. MOBILE SIDEBAR
============================================== */

function openMobileSidebar() {

    updateSidebar(false);


    appLayout.classList.add(

        'mobile-sidebar-open'

    );


    $('sidebarOverlay').hidden = false;

}


function closeMobileSidebar() {

    appLayout.classList.remove(

        'mobile-sidebar-open'

    );


    $('sidebarOverlay').hidden = true;

}


$('mobileMenuButton').addEventListener(

    'click',

    openMobileSidebar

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


/* ==============================================
   14. PROFILE DROPDOWN
============================================== */

function closeProfileMenu() {

    profileMenu.hidden = true;


    profileButton.setAttribute(

        'aria-expanded',

        'false'

    );

}


profileButton.addEventListener('click', () => {


    if (

        appLayout.classList.contains(

            'sidebar-collapsed'

        )

    ) {

        openAccountDetails();

        return;

    }


    profileMenu.hidden = !profileMenu.hidden;


    profileButton.setAttribute(

        'aria-expanded',

        String(!profileMenu.hidden)

    );

});


document.addEventListener('click', event => {

    if (!event.target.closest('.profile-wrapper')) {

        closeProfileMenu();

    }

});


/* ==============================================
   15. ACCOUNT DETAILS
============================================== */

function openAccountDetails() {

    closeProfileMenu();

    accountDialog.showModal();

}


$('accountDetailsButton').addEventListener(

    'click',

    openAccountDetails

);


/* ==============================================
   16. SEARCH FUNCTION
============================================== */

function getSearchRecords() {


    const records = [...modules];


    /* Include Relief Centre Records */

    for (const centre of dashboardData.centres) {

        records.push({

            title: centre.name,

            description:

                centre.id.toUpperCase() +

                ' · ' +

                centre.admissionStatus,

            icon: 'house',

            url:

                'pps.html?id=' +

                encodeURIComponent(centre.id),

            keywords:

                'pps centre relief occupancy ' +

                centre.id +

                ' ' +

                centre.admissionStatus

        });

    }


    /* Include Priority Incident Records */

    for (const report of dashboardData.reports) {

        records.push({

            title:

                report.id +

                ' · ' +

                report.location,

            description:

                report.type +

                ' · ' +

                report.status,

            icon: 'clipboard-check',

            url:

                'verification.html?id=' +

                encodeURIComponent(report.id),

            keywords:

                'report incident sos ' +

                report.description

        });

    }


    return records;

}


/* Search Results */

function renderSearch(query = '') {

    const searchTerm =

        query.trim().toLowerCase();


    const results = getSearchRecords().filter(

        record => {


            const text = [

                record.title,

                record.description,

                record.keywords

            ]

            .join(' ')

            .toLowerCase();


            return text.includes(searchTerm);

        }

    );


    const container = $('searchResults');

    container.replaceChildren();


    if (!results.length) {

        container.appendChild(

            createElement(

                'p',

                'empty-state',

                'No matching sample records or modules found.'

            )

        );


        return;

    }


    for (const result of results) {


        const link = createLink(

            '',

            result.url,

            'search-result'

        );


        const icon = createElement('i');

        icon.setAttribute(

            'data-lucide',

            result.icon

        );


        const content = createElement(

            'div',

            'search-result-text'

        );


        content.append(

            createElement(

                'strong',

                '',

                result.title

            ),

            createElement(

                'span',

                '',

                result.description

            )

        );


        const arrow = createElement('i');

        arrow.setAttribute(

            'data-lucide',

            'arrow-up-right'

        );


        link.append(

            icon,

            content,

            arrow

        );


        container.appendChild(link);

    }


    refreshIcons();

}


/* Open Search Dialog */

function openSearch() {

    if (!searchDialog.open) {

        $('globalSearchInput').value = '';


        renderSearch();


        searchDialog.showModal();


        $('globalSearchInput').focus();

    }

}


$('searchButton').addEventListener(

    'click',

    openSearch

);


$('globalSearchInput').addEventListener(

    'input',

    event => renderSearch(event.target.value)

);


/* Keyboard Shortcut: CTRL + K */

document.addEventListener('keydown', event => {


    if (

        (event.ctrlKey || event.metaKey)

        && event.key.toLowerCase() === 'k'

        && !document.querySelector('dialog[open]')

    ) {

        event.preventDefault();

        openSearch();

    }

});


/* ==============================================
   17. MINI MAP ASSET
============================================== */

function initialiseMap() {

    const originalMap = $('originalMap');


    function showOriginal() {

        originalMap.hidden = false;

        $('fallbackMap').hidden = true;

    }


    function showFallback() {

        originalMap.hidden = true;

        $('fallbackMap').hidden = false;

    }


    originalMap.addEventListener(

        'load',

        showOriginal

    );


    originalMap.addEventListener(

        'error',

        showFallback

    );


    if (originalMap.complete) {

        if (originalMap.naturalWidth > 0) {

            showOriginal();

        } else {

            showFallback();

        }

    }

}


/* ==============================================
   18. INTERACTIVE MAP MARKERS
============================================== */

function showMapRecord(id) {

    const content = $('mapDetailContent');

    content.replaceChildren();


    /* Sample SOS Request */

    if (id === 'sos-024') {


        const report = dashboardData.reports.find(

            item => item.id === 'SOS-024'

        );


        if (!report) {

            return;

        }


        $('mapDetailTitle').textContent =

            'Critical SOS';


        content.append(

            createElement(

                'h3',

                '',

                report.location

            ),

            createElement(

                'p',

                'danger-text',

                report.id + ' · ' + report.priority

            ),

            createElement(

                'p',

                '',

                'Reported people: ' +

                report.description

            ),

            createElement(

                'p',

                '',

                'Status: ' + report.status

            ),

            createElement(

                'p',

                'warning-text',

                'Demonstration record. Not a live emergency.'

            )

        );


        $('mapDetailLink').href =

            'verification.html?id=' +

            encodeURIComponent(report.id);


        $('mapDetailLink').textContent =

            'Review report';


    } else {


        /* Relief Centre Record */

        const centre = dashboardData.centres.find(

            item => item.id === id

        );


        if (!centre) {

            return;

        }


        $('mapDetailTitle').textContent =

            'Relief centre details';


        content.append(

            createElement(

                'h3',

                '',

                centre.name

            ),

            createElement(

                'p',

                '',

                centre.id.toUpperCase()

            ),

            createElement(

                'p',

                '',

                'Admission status: ' +

                centre.admissionStatus

            )

        );


        if (hasKnownOccupancy(centre)) {


            content.append(

                createElement(

                    'p',

                    '',

                    'Occupancy: ' +

                    centre.occupancy +

                    ' / ' +

                    centre.capacity

                ),

                createElement(

                    'p',

                    '',

                    'Remaining capacity: ' +

                    Math.max(

                        centre.capacity -

                        centre.occupancy,

                        0

                    )

                )

            );


        } else {


            content.append(

                createElement(

                    'p',

                    '',

                    'Occupancy unavailable.'

                )

            );

        }


        content.append(

            createElement(

                'p',

                'warning-text',

                'Sample centre information.'

            )

        );


        $('mapDetailLink').href =

            'pps.html?id=' +

            encodeURIComponent(centre.id);


        $('mapDetailLink').textContent =

            'View PPS';

    }


    mapDetailDialog.showModal();

}


document.querySelectorAll('[data-map-id]')

    .forEach(marker => {


        marker.addEventListener('click', () => {

            showMapRecord(marker.dataset.mapId);

        });

    });


/* ==============================================
   19. DIALOG CLOSING
============================================== */

document.querySelectorAll('[data-close]')

    .forEach(button => {


        button.addEventListener('click', () => {


            const dialog = $(button.dataset.close);


            if (dialog && dialog.open) {

                dialog.close();

            }

        });

    });


/* ==============================================
   20. LOCK WORKSPACE
============================================== */

function openLockDialog() {

    closeProfileMenu();

    $('lockMessage').hidden = true;

    lockDialog.showModal();

}


$('lockButton').addEventListener(

    'click',

    openLockDialog

);


$('profileLockButton').addEventListener(

    'click',

    openLockDialog

);


/* ==============================================
   21. SIGN OUT AND SESSION TERMINATION
============================================== */

async function endSession() {


    if (auth && authSDK) {


        await authSDK.signOut(auth);

    }


    currentAdministrator = null;


    window.location.replace('index.html');

}


/* Confirm Lock */

$('confirmLock').addEventListener(

    'click',

    async () => {


        const button = $('confirmLock');

        button.disabled = true;

        button.textContent = 'Locking...';


        try {

            await endSession();

        } catch {


            $('lockMessage').textContent =

                'Unable to end the current session. Please try again.';


            $('lockMessage').hidden = false;

        } finally {


            button.disabled = false;

            button.textContent = 'Lock workspace';

        }

    }

);


/* Sign Out */

$('signOutButton').addEventListener(

    'click',

    openLockDialog

);


/* ==============================================
   22. ADMINISTRATOR INFORMATION
============================================== */

function updateAdministratorProfile(user) {


    const name = user.displayName

        || 'Administrator';


    const email = user.email

        || 'Authorised account';


    const initials = name

        .split(/\s+/)

        .filter(Boolean)

        .map(part => part[0])

        .slice(0, 2)

        .join('')

        .toUpperCase();


    $('administratorName').textContent = name;


    $('profileAvatar').textContent =

        initials || 'SA';


    $('profileEmail').textContent = email;


    $('accountName').textContent = name;


    $('accountEmail').textContent = email;


    $('accountAuthStatus').textContent =

        'Firebase authenticated';

}


/* ==============================================
   23. FIREBASE AUTHENTICATION GUARD
============================================== */

async function initialiseAuthentication() {


    /*
        If Firebase is not configured, allow
        fictional sample data only when
        demonstration mode is enabled.
    */

    if (!isFirebaseConfigComplete) {


        if (DEVELOPMENT_DEMO_MODE) {


            $('connectionStatus').textContent =

                'DEMO • Firebase not connected';


            renderDashboard();

            return;

        }


        window.location.replace('index.html');

        return;

    }


    /*
        A configured Firebase project
        always requires authentication,
        regardless of demonstration mode.
    */

    appLayout.style.visibility = 'hidden';


    try {


        await auth.authStateReady();


        /* Verify Existing Session */

        if (!auth.currentUser) {


            window.location.replace('index.html');

            return;

        }


        /* Verify the server-managed Firestore role profile */

        const profile = await getDoc(
            doc(db, 'users', auth.currentUser.uid)
        );

        if (
            !profile.exists()
            || profile.data().role !== 'super_admin'
            || profile.data().status === 'disabled'
        ) {


            await authSDK.signOut(auth);


            window.location.replace('index.html');

            return;

        }


        currentAdministrator = auth.currentUser;


        updateAdministratorProfile(

            currentAdministrator

        );


        $('workspaceLabel').textContent =

            'Demo workspace';


        /*
            Authentication is now connected,
            but operational data remains sample
            data until Firestore integration.
        */

        $('connectionStatus').textContent =

            'DEMO DATA • Auth connected';


        $('connectionStatus').classList.add(

            'connected'

        );


        $('dashboardSubtitle').textContent =

            'Emergency operations at a glance • Demonstration data';


        renderDashboard();


        /* Detect Sign Out From Another Tab */

        authSDK.onAuthStateChanged(

            auth,

            user => {


                if (!user) {

                    window.location.replace(

                        'index.html'

                    );

                }

            }

        );


        appLayout.style.visibility = 'visible';


    } catch (error) {


        console.error(

            'SafeZone authentication error:',

            error.code || error.name

        );


        if (auth && authSDK) {

            try {

                await authSDK.signOut(auth);

            } catch {

                // Protected workspace remains hidden.

            }

        }


        window.location.replace('index.html');

    }

}


/* ==============================================
   24. DEVELOPMENT PAGE NAVIGATION
============================================== */

/*
    While developing SafeZone, the other HTML
    pages may not exist yet.

    This checks local destinations before opening
    them, so the user receives a clear message
    instead of navigating to a missing page.

    When the page is developed, its link works
    automatically.
*/

let toastTimer;


function showToast(text) {

    const toast = $('toast');


    clearTimeout(toastTimer);


    toast.textContent = text;

    toast.hidden = false;


    toastTimer = setTimeout(

        () => {

            toast.hidden = true;

        },

        4000

    );

}


document.addEventListener(

    'click',

    async event => {


        const link = event.target.closest('a[href]');


        if (!link) {

            return;

        }


        const destination = new URL(

            link.href,

            window.location.href

        );


        const current = new URL(

            window.location.href

        );


        if (

            destination.origin !== current.origin

            || !destination.pathname.endsWith('.html')

            || destination.pathname === current.pathname

            || event.ctrlKey

            || event.metaKey

            || event.shiftKey

            || event.altKey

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


                window.location.href =

                    destination.href;


            } else if (response.status === 404) {


                const filename =

                    destination.pathname

                        .split('/')

                        .pop();


                const dialog = link.closest('dialog');


                if (dialog && dialog.open) {

                    dialog.close();

                }


                showToast(

                    filename +

                    ' has not been developed yet.'

                );


            } else {


                showToast(

                    'This page is currently unavailable.'

                );

            }


        } catch {


            showToast(

                'Unable to open this page. Check your local server.'

            );

        }

    }

);


/* ==============================================
   25. INITIALISE DASHBOARD
============================================== */

initialiseMap();

refreshIcons();

initialiseAuthentication();
