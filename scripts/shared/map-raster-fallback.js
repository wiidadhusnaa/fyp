// Keep a visible OSM raster base map available if MapLibre's WebGL renderer
// cannot start. The map element is created asynchronously by the app runtime,
// so observe the document instead of giving up after a short polling window.
function addRasterFallback(host) {
  if (!host || host.querySelector('.map-raster-fallback')) return Boolean(host);

  const zoom = 11;
  const worldTiles = 2 ** zoom;
  const longitude = 101.5183;
  const latitude = 3.0738;
  const xWorld = ((longitude + 180) / 360) * worldTiles;
  const latitudeRadians = (latitude * Math.PI) / 180;
  const yWorld = ((1 - Math.asinh(Math.tan(latitudeRadians)) / Math.PI) / 2) * worldTiles;
  const centerX = Math.floor(xWorld);
  const centerY = Math.floor(yWorld);
  const left = 3 * 256 + (xWorld - centerX) * 256;
  const top = 1 * 256 + (yWorld - centerY) * 256;
  const tileHosts = ['a', 'b', 'c'];
  const tiles = [];

  for (let row = -1; row <= 2; row += 1) {
    for (let column = -3; column <= 3; column += 1) {
      const y = centerY + row;
      if (y < 0 || y >= worldTiles) continue;
      const x = (centerX + column + worldTiles) % worldTiles;
      const tileHost = tileHosts[Math.abs(row * 7 + column) % tileHosts.length];
      tiles.push(`<img src="https://${tileHost}.tile.openstreetmap.org/${zoom}/${x}/${y}.png" alt="" draggable="false">`);
    }
  }

  const layer = document.createElement('div');
  layer.className = 'map-raster-fallback';
  layer.setAttribute('role', 'img');
  layer.setAttribute('aria-label', 'OpenStreetMap map centered on Shah Alam');
  layer.innerHTML = `<div class="map-raster-grid" style="left:calc(50% - ${left}px);top:calc(50% - ${top}px)">${tiles.join('')}</div><span class="map-raster-label">OpenStreetMap · Shah Alam</span>`;
  host.prepend(layer);
  return true;
}

function watchForMap() {
  const attach = () => addRasterFallback(document.getElementById('masterMap'));
  if (attach()) return;

  const observer = new MutationObserver(() => {
    if (attach()) observer.disconnect();
  });
  observer.observe(document.documentElement, { childList: true, subtree: true });
}

watchForMap();
