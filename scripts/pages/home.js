import {
  AttributionControl,
  Map,
  Marker,
  NavigationControl,
  Popup,
} from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';

const centres = [
  { name: 'Dewan Komuniti Seksyen 7', coordinates: [101.5183, 3.0738] },
  { name: 'Surau Al-Hidayah', coordinates: [101.5035, 3.0648] },
  { name: 'Sekolah Kebangsaan Seksyen 6', coordinates: [101.5301, 3.0861] },
];

const menuToggle = document.getElementById('menuToggle');
const siteNav = document.getElementById('siteNav');
menuToggle.addEventListener('click', () => {
  const isOpen = menuToggle.getAttribute('aria-expanded') === 'true';
  menuToggle.setAttribute('aria-expanded', String(!isOpen));
  menuToggle.setAttribute('aria-label', isOpen ? 'Open navigation' : 'Close navigation');
  siteNav.classList.toggle('is-open', !isOpen);
});

siteNav.addEventListener('click', event => {
  if (event.target.closest('a')) {
    menuToggle.setAttribute('aria-expanded', 'false');
    menuToggle.setAttribute('aria-label', 'Open navigation');
    siteNav.classList.remove('is-open');
  }
});

const reportDialog = document.getElementById('reportDialog');
document.getElementById('reportButton').addEventListener('click', () => reportDialog.showModal());
document.querySelectorAll('[data-close-dialog]').forEach(button => {
  button.addEventListener('click', () => reportDialog.close());
});

document.getElementById('reportForm').addEventListener('submit', event => {
  event.preventDefault();
  const result = document.getElementById('reportResult');
  result.textContent = 'Dummy report preview created on this page only. It was not sent or saved. In an emergency, call 999.';
  result.hidden = false;
  const markSafeButton = document.getElementById('markSafeButton');
  markSafeButton.disabled = false;
  markSafeButton.hidden = false;
});

document.getElementById('markSafeButton').addEventListener('click', event => {
  const result = document.getElementById('reportResult');
  result.textContent = 'Marked safe in this local dummy-data preview. No report or personal information was transmitted.';
  event.currentTarget.disabled = true;
});

document.getElementById('centreSearch').addEventListener('input', event => {
  const query = event.target.value.trim().toLowerCase();
  let visibleCount = 0;
  document.querySelectorAll('.centre-card').forEach(card => {
    const matches = card.dataset.search.includes(query);
    card.hidden = !matches;
    if (matches) visibleCount += 1;
  });
  document.getElementById('emptyCentres').hidden = visibleCount > 0;
});

let map;
const mapMessage = document.getElementById('mapMessage');
try {
  map = new Map({
    container: 'reliefMap',
    style: {
      version: 8,
      sources: {
        openStreetMap: {
          type: 'raster',
          tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
          tileSize: 256,
          attribution: '&copy; OpenStreetMap contributors',
        },
      },
      layers: [{ id: 'openStreetMap', type: 'raster', source: 'openStreetMap' }],
    },
    center: [101.5183, 3.0738],
    zoom: 12,
    minZoom: 9,
    maxZoom: 17,
    attributionControl: false,
  });
  map.addControl(new NavigationControl({ showCompass: false }), 'top-right');
  map.addControl(new AttributionControl({ compact: true }), 'bottom-right');
  centres.forEach(centre => {
    const marker = document.createElement('span');
    marker.className = 'map-marker';
    marker.setAttribute('aria-hidden', 'true');
    new Marker({ element: marker, color: '#4c8565' })
      .setLngLat(centre.coordinates)
      .setPopup(new Popup({ offset: 18 }).setText(`${centre.name} · sample location`))
      .addTo(map);
  });
  map.on('error', event => {
    if (!mapMessage.hidden) return;
    console.error('Teduh sample map could not load:', event.error);
    mapMessage.textContent = 'Map tiles are unavailable right now. The sample centre list is still available below.';
    mapMessage.hidden = false;
  });
  document.querySelectorAll('.centre-map-link').forEach(button => {
    button.addEventListener('click', () => {
      map.flyTo({ center: [Number(button.dataset.lng), Number(button.dataset.lat)], zoom: 15 });
      map.once('moveend', () => {
        const centre = centres.find(item => item.name === button.dataset.centre);
        if (centre) {
          new Popup({ offset: 18 })
            .setLngLat(centre.coordinates)
            .setText(`${centre.name} · sample location`)
            .addTo(map);
        }
      });
      document.getElementById('updates').scrollIntoView({ behavior: 'smooth' });
    });
  });
} catch (error) {
  console.error('Teduh sample map could not start:', error);
  mapMessage.textContent = 'The sample map could not be started. The sample centre list is still available below.';
  mapMessage.hidden = false;
}
