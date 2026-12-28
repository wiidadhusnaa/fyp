import { auth } from './firebase.js';
import { signOut } from 'firebase/auth';

const ROUTES = [
  { label: 'Overview', category: 'Workspace', href: 'dashboard.html', icon: '⌂' },
  { label: 'Live Master Map', category: 'Emergency Operations', href: 'map.html', icon: '⌖' },
  { label: 'Incident Verification', category: 'Emergency Operations', href: 'verification.html', icon: '✓' },
  { label: 'Rescue Dispatch', category: 'Emergency Operations', href: 'dispatch.html', icon: '➜' },
  { label: 'Emergency Broadcast', category: 'Emergency Operations', href: 'broadcast.html', icon: '◖' },
  { label: 'PPS & Staff Monitor', category: 'Emergency Operations', href: 'pps.html', icon: '⌂' },
  { label: 'Analytics & Reports', category: 'Administration', href: 'analytics.html', icon: '▥' },
  { label: 'System Audit Logs', category: 'Administration', href: 'audit.html', icon: '◷' },
  { label: 'User Directory', category: 'Administration', href: 'users.html', icon: '♙' },
];

const $ = (selector, root = document) => root.querySelector(selector);
const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[char]));

function icon(name) {
  const paths = {
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
    bolt: '<path d="m13 2-3 8h7l-6 12 2-9H6l7-11Z"/>',
    bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M10 21h4"/>',
    chevron: '<path d="m7 10 5 5 5-5"/>',
    close: '<path d="m18 6-12 12M6 6l12 12"/>',
    arrow: '<path d="M5 12h14m-6-6 6 6-6 6"/>',
  };
  return `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${paths[name] || paths.search}</svg>`;
}

function currentRoute() {
  const file = location.pathname.split('/').pop() || 'dashboard.html';
  return ROUTES.find(route => route.href === file) || ROUTES[0];
}

function makeBar(oldHeader) {
  const route = currentRoute();
  const bar = document.createElement('header');
  bar.className = 'sz-utility-bar';
  bar.setAttribute('aria-label', 'Workspace utilities');
  bar.innerHTML = `
    <div class="sz-bar-left">
      <button type="button" class="sz-icon-button" id="szSidebarToggle" aria-label="Collapse sidebar" title="Collapse or expand sidebar">${icon('menu')}</button>
      <span class="sz-divider" aria-hidden="true"></span>
      <nav class="sz-breadcrumb" aria-label="Breadcrumb">
        <span>${escapeHTML(route.category)}</span>${icon('arrow')}<strong>${escapeHTML(route.label)}</strong>
      </nav>
    </div>
    <div class="sz-bar-right">
      <button type="button" class="sz-search-trigger" id="szSearchTrigger" aria-label="Search workspace (Ctrl+K)">
        ${icon('search')}<span>Search</span><kbd>Ctrl K</kbd>
      </button>
      <div class="sz-menu-wrap">
        <button type="button" class="sz-icon-button" id="szQuickTrigger" aria-label="Quick actions" aria-expanded="false" aria-controls="szQuickMenu" title="Quick actions">${icon('bolt')}</button>
        <div class="sz-popover sz-quick-menu" id="szQuickMenu" hidden>
          <strong class="sz-popover-title">Quick actions</strong>
          ${[
            ['Create emergency broadcast', 'broadcast.html'],
            ['Review pending incidents', 'verification.html'],
            ['Review critical SOS', 'dispatch.html'],
            ['Assign rescue team', 'dispatch.html'],
            ['Manage road closures', 'map.html'],
            ['View relief centres', 'pps.html'],
          ].map(([label, href]) => `<a href="${href}">${escapeHTML(label)}${icon('arrow')}</a>`).join('')}
        </div>
      </div>
      <div class="sz-menu-wrap">
        <button type="button" class="sz-icon-button" id="szNotificationTrigger" aria-label="Notifications" aria-expanded="false" aria-controls="szNotificationMenu" title="Notifications">
          ${icon('bell')}<span class="sz-unread-count" id="szUnreadCount" hidden>0</span>
        </button>
        <div class="sz-popover sz-notification-menu" id="szNotificationMenu" hidden>
          <strong class="sz-popover-title">Notifications</strong>
          <p class="sz-empty-note">Live operational notifications are not connected to an authorized data source yet.</p>
          <small>Demo records are not shown as live alerts.</small>
        </div>
      </div>
      <span class="sz-divider sz-profile-divider" aria-hidden="true"></span>
      <div class="sz-profile-wrap" id="szProfileWrap"></div>
    </div>
    <dialog class="sz-search-dialog" id="szSearchDialog" aria-labelledby="szSearchTitle">
      <div class="sz-search-head"><div><h2 id="szSearchTitle">Search workspace</h2><p>Find a page, or open this page’s existing search.</p></div>
        <button type="button" class="sz-icon-button" data-search-close aria-label="Close search">${icon('close')}</button>
      </div>
      <label class="sz-search-field">${icon('search')}<input id="szSearchInput" type="search" autocomplete="off" placeholder="Search pages…" aria-label="Search SafeZone pages"><kbd>ESC</kbd></label>
      <div class="sz-search-results" id="szSearchResults" role="listbox" aria-label="Workspace pages"></div>
      <p class="sz-search-limitation">Operational record search is unavailable because incident, SOS, PPS and staff data are currently demonstration data and are not queried from Firestore.</p>
      <button type="button" class="sz-page-search-link" id="szPageSearch">Search within this page</button>
    </dialog>
    <div class="sz-legacy-controls" aria-hidden="true"></div>`;

  const profileButton = document.getElementById('profileButton');
  const profileMenu = document.getElementById('profileMenu');
  const hiddenControls = $('.sz-legacy-controls', bar);
  const profileWrap = $('#szProfileWrap', bar);
  const right = $('.sz-bar-right', bar);

  // Keep page-specific controls and event bindings; only move them into the new bar.
  for (const id of ['globalSearch', 'searchButton', 'headerSearch', 'lockButton', 'mobileMenuButton', 'connectionStatus', 'currentTime', 'malaysiaClock']) {
    const control = oldHeader?.querySelector(`#${id}`);
    if (control) hiddenControls.append(control);
  }

  if (profileButton) {
    profileButton.classList.add('sz-profile-trigger');
    profileButton.setAttribute('aria-label', 'Administrator profile');
    profileButton.setAttribute('aria-haspopup', 'true');
    profileWrap.append(profileButton);
  }
  if (profileMenu) {
    profileMenu.classList.add('sz-profile-menu');
    profileMenu.setAttribute('aria-label', 'Administrator menu');
    profileWrap.append(profileMenu);
    const oldLock = profileMenu.querySelector('#profileLock, #profileLockButton');
    if (oldLock) oldLock.hidden = true;
    const legacySignOut = profileMenu.querySelector('#signOutButton, #logoutButton');
    if (legacySignOut) legacySignOut.classList.add('sz-profile-signout');
    const status = document.createElement('section');
    status.className = 'sz-connection-panel';
    status.innerHTML = `<strong>Connection status</strong><p><span class="sz-network-dot"></span> Browser network: <span id="szNetworkStatus">Checking…</span></p><p>Authentication: <span id="szAuthStatus">Checking verified session…</span></p><p>Database: administrator profile verified at sign in; live operational queries are not connected.</p><p>Environment: <b>Demo workspace</b></p><small>Last synchronization: unavailable</small>`;
    profileMenu.append(status);
    const extras = document.createElement('div');
    extras.className = 'sz-profile-extras';
    extras.innerHTML = `<a href="audit.html">Activity history</a><a href="users.html">Account settings</a><button type="button" id="szSecurityInfo">Security and sessions</button>`;
    profileMenu.append(extras);
  }

  const lockButton = hiddenControls.querySelector('#lockButton');
  const profileMenuNow = document.getElementById('profileMenu');
  if (lockButton && profileMenuNow) {
    lockButton.classList.add('sz-menu-lock');
    lockButton.textContent = 'Lock workspace';
    profileMenuNow.append(lockButton);
    // Preserve legacy handlers while showing one lock control in the profile menu.
    const oldLock = profileMenuNow.querySelector('#profileLock, #profileLockButton');
    if (oldLock) oldLock.hidden = true;
  }
  const signOutButton = profileMenuNow?.querySelector('#signOutButton, #logoutButton');
  if (signOutButton) profileMenuNow.append(signOutButton);

  const status = hiddenControls.querySelector('#connectionStatus');
  if (status) {
    const panel = $('.sz-connection-panel', profileMenuNow || bar);
    if (panel) panel.prepend(status);
  }

  oldHeader?.replaceWith(bar);
  return bar;
}

function init(bar) {
  const searchDialog = $('#szSearchDialog', bar);
  const searchInput = $('#szSearchInput', bar);
  const results = $('#szSearchResults', bar);
  const searchTrigger = $('#szSearchTrigger', bar);
  let activeIndex = 0;
  let matches = ROUTES;

  const closeMenus = () => {
    for (const [buttonId, menuId] of [['szQuickTrigger', 'szQuickMenu'], ['szNotificationTrigger', 'szNotificationMenu']]) {
      const button = $(`#${buttonId}`, bar);
      const menu = $(`#${menuId}`, bar);
      if (button && menu) { menu.hidden = true; button.setAttribute('aria-expanded', 'false'); }
    }
  };
  const openSearch = () => {
    closeMenus();
    if (!searchDialog.open) searchDialog.showModal();
    searchInput.value = '';
    renderResults('');
    searchInput.focus();
  };
  const renderResults = query => {
    const normalized = query.trim().toLocaleLowerCase();
    matches = ROUTES.filter(route => `${route.label} ${route.category}`.toLocaleLowerCase().includes(normalized));
    activeIndex = 0;
    results.innerHTML = matches.length ? matches.map((route, index) => `<a role="option" aria-selected="${index === activeIndex}" class="sz-search-result" href="${route.href}" data-result-index="${index}"><span class="sz-route-icon" aria-hidden="true">${escapeHTML(route.icon)}</span><span><strong>${escapeHTML(route.label)}</strong><small>${escapeHTML(route.category)}</small></span>${icon('arrow')}</a>`).join('') : '<p class="sz-empty-note">No matching pages.</p>';
  };
  searchTrigger.addEventListener('click', openSearch);
  searchInput.addEventListener('input', () => renderResults(searchInput.value));
  $('[data-search-close]', bar).addEventListener('click', () => searchDialog.close());
  searchDialog.addEventListener('click', event => { if (event.target === searchDialog) searchDialog.close(); });
  searchDialog.addEventListener('keydown', event => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    const items = [...results.querySelectorAll('[data-result-index]')];
    if (!items.length) return;
    event.preventDefault();
    activeIndex = (activeIndex + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
    items.forEach((item, index) => item.setAttribute('aria-selected', String(index === activeIndex)));
    items[activeIndex].focus();
  });
  $('#szPageSearch', bar).addEventListener('click', () => {
    searchDialog.close();
    const localSearch = bar.querySelector('#globalSearch, #headerSearch, #searchButton');
    if (localSearch) localSearch.click();
    else document.querySelector('#reportSearch, #missionSearch, #broadcastSearch, #ppsSearch, #auditSearch, #accountSearch, #centreSearch, #locationSearchInput')?.focus({ preventScroll: true });
  });

  for (const [buttonId, menuId] of [['szQuickTrigger', 'szQuickMenu'], ['szNotificationTrigger', 'szNotificationMenu']]) {
    const button = $(`#${buttonId}`, bar);
    const menu = $(`#${menuId}`, bar);
    button.addEventListener('click', event => {
      event.stopPropagation();
      const shouldOpen = menu.hidden;
      closeMenus();
      menu.hidden = !shouldOpen;
      button.setAttribute('aria-expanded', String(shouldOpen));
    });
  }
  document.addEventListener('click', event => {
    if (!event.target.closest('.sz-menu-wrap')) closeMenus();
    const menu = $('#profileMenu');
    const profile = $('#profileButton');
    if (menu && profile && !menu.contains(event.target) && !profile.contains(event.target)) {
      menu.hidden = true;
      profile.setAttribute('aria-expanded', 'false');
    }
  });
  document.addEventListener('keydown', event => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      event.stopImmediatePropagation();
      openSearch();
    } else if (event.key === 'Escape') {
      closeMenus();
      const menu = $('#profileMenu');
      const profile = $('#profileButton');
      if (menu) menu.hidden = true;
      profile?.setAttribute('aria-expanded', 'false');
    }
  }, true);

  $('#szSidebarToggle', bar).addEventListener('click', () => {
    const mobileButton = bar.querySelector('#mobileMenuButton');
    const collapseButton = document.getElementById('collapseSidebar');
    if (window.innerWidth <= 760 && mobileButton) mobileButton.click();
    else collapseButton?.click();
  });
  $('#szSecurityInfo', bar).addEventListener('click', () => window.alert('Security and session management is not available in this workspace yet. Firebase authentication remains active.'));
  $('#szUnreadCount', bar).hidden = true;

  const updateNetwork = () => {
    const network = $('#szNetworkStatus', bar);
    if (network) network.textContent = navigator.onLine ? 'Available' : 'Offline';
  };
  updateNetwork();
  window.addEventListener('online', updateNetwork);
  window.addEventListener('offline', updateNetwork);

  const setAdmin = user => {
    const verifiedProfile = window.safeZoneAdministratorProfile || {};
    const label = verifiedProfile.displayName || user?.displayName || user?.email?.split('@')[0] || 'Administrator';
    const role = verifiedProfile.role === 'super_admin' ? 'Super Admin' : 'Administrator';
    const avatar = [...label.matchAll(/\b\p{L}/gu)].slice(0, 2).map(match => match[0]).join('').toUpperCase() || label.slice(0, 1).toUpperCase();
    const button = $('#profileButton');
    if (button) {
      const name = button.querySelector('.profile-info strong, .profile-information strong');
      const roleLabel = button.querySelector('.profile-info small, .profile-info span, .profile-information small, .profile-information span');
      const initials = button.querySelector('.avatar');
      if (name) name.textContent = label;
      if (roleLabel) roleLabel.textContent = role;
      if (initials) initials.textContent = avatar;
      button.setAttribute('aria-label', `${label}, verified Super Admin`);
    }
    const menu = $('#profileMenu');
    if (menu) {
      const title = menu.querySelector('p');
      const subtitle = menu.querySelector('small');
      if (title) title.textContent = label;
      if (subtitle) subtitle.textContent = user?.email || 'Verified Super Admin';
      const headingName = menu.querySelector('.profile-menu-heading strong');
      const headingRole = menu.querySelector('.profile-menu-heading span');
      if (headingName) headingName.textContent = user?.email || label;
      if (headingRole) headingRole.textContent = role;
    }
    const authStatus = $('#szAuthStatus', bar);
    if (authStatus) authStatus.textContent = user ? 'Signed in; administrator access verified' : 'Not signed in';
    const connectionStatus = $('#connectionStatus', bar);
    if (connectionStatus && user) connectionStatus.textContent = 'Firebase Auth connected · module records are demo data';
  };
  (async () => {
    await auth.authStateReady();
    // Page modules perform the existing role check. Let that single check
    // publish its result before showing the verified role in the shared bar.
    for (let attempt = 0; attempt < 40; attempt += 1) {
      if (window.safeZoneAccessReady) {
        const user = await window.safeZoneAccessReady;
        if (user) setAdmin(user);
        return;
      }
      if (window.safeZoneAdministratorProfile?.role === 'super_admin' && auth.currentUser) {
        setAdmin(auth.currentUser);
        return;
      }
      await new Promise(resolve => setTimeout(resolve, 50));
    }
    if (auth.currentUser) setAdmin(auth.currentUser);
  })().catch(() => {});

  const lock = bar.querySelector('#lockButton');
  lock?.addEventListener('click', async event => {
    const file = location.pathname.split('/').pop();
    if (file === 'dashboard.html' || file === 'map.html') return;
    event.preventDefault();
    event.stopImmediatePropagation();
    try {
      await signOut(auth);
      location.replace('index.html');
    } catch (error) {
      console.error('Could not securely end the administrator session:', error);
      window.alert('The workspace could not be locked. Your session is still active. Please try again.');
    }
  }, true);

  renderResults('');
}

const oldHeader = document.querySelector('header.topbar, header.top-header');
if (oldHeader) {
  const bar = makeBar(oldHeader);
  init(bar);
}
