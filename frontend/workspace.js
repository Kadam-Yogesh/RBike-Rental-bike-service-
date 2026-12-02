document.addEventListener('DOMContentLoaded', () => {
  const style = document.createElement('style');
  style.textContent = '.live-map-inner{position:absolute;inset:0;z-index:2}.route-map.has-live-map>.map-grid,.route-map.has-live-map>.map-road,.route-map.has-live-map>.map-pin,.route-map.has-live-map>.map-route{display:none}.route-map.has-live-map>.map-label{z-index:500;top:14px;bottom:auto;left:14px}.leaflet-container{font:12px var(--rb-font)}.bike-owner-line{font-size:11px;color:var(--rb-muted);margin:4px 0 8px}.route-status{display:block;color:var(--rb-muted);font-size:11px;margin-top:8px}';
  document.head.appendChild(style);
  if (!document.querySelector('link[href*="leaflet.css"]')) { const leafletCss = document.createElement('link'); leafletCss.rel = 'stylesheet'; leafletCss.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css'; document.head.appendChild(leafletCss); }

  const from = document.getElementById('ride-from');
  const to = document.getElementById('ride-to');
  const search = document.getElementById('route-search');
  const mapHost = document.querySelector('.route-map');
  const routeStatus = document.createElement('span');
  routeStatus.className = 'route-status';
  routeStatus.textContent = 'Using Pune route preview';
  search?.parentElement?.append(routeStatus);

  const knownPlaces = {
    'alandi, pune': [18.677, 73.898], alandi: [18.677, 73.898],
    'pune': [18.5204, 73.8567], 'pune station': [18.5284, 73.8741],
    'hadapsar': [18.5089, 73.926], 'viman nagar': [18.5679, 73.9143],
    'kalyani nagar': [18.5483, 73.9047], 'pimpri-chinchwad': [18.6298, 73.7997]
  };
  const lookup = value => knownPlaces[value.trim().toLowerCase()] || knownPlaces.pune;
  const distanceKm = (a, b) => {
    const rad = Math.PI / 180, dLat = (b[0] - a[0]) * rad, dLon = (b[1] - a[1]) * rad;
    const x = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * rad) * Math.cos(b[0] * rad) * Math.sin(dLon / 2) ** 2;
    return 6371 * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
  };

  let map;
  let source = lookup(from?.value || 'Alandi');
  const drawRoute = (destination = lookup(to?.value || 'Pune')) => {
    if (!window.L || !mapHost) return;
    const inner = mapHost.querySelector('.live-map-inner') || document.createElement('div');
    inner.className = 'live-map-inner';
    if (!inner.parentElement) mapHost.prepend(inner);
    mapHost.classList.add('has-live-map');
    if (!map) {
      map = L.map(inner, { zoomControl: true, attributionControl: true }).setView(source, 12);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap contributors' }).addTo(map);
    }
    map.eachLayer(layer => { if (layer instanceof L.Marker || layer instanceof L.Polyline) map.removeLayer(layer); });
    const start = L.marker(source).addTo(map).bindPopup('<strong>Pickup</strong><br>' + (from?.value || 'Your location'));
    const end = L.marker(destination).addTo(map).bindPopup('<strong>Drop-off</strong><br>' + (to?.value || 'Pune'));
    const line = L.polyline([source, destination], { color: '#0E7A45', weight: 5, opacity: .9, dashArray: '8 8' }).addTo(map);
    map.fitBounds(line.getBounds(), { padding: [28, 28] });
    const km = distanceKm(source, destination).toFixed(1);
    routeStatus.textContent = `${km} km route · live pickup enabled`;
    return { start, end };
  };
  if (mapHost && window.L) drawRoute();
  if (navigator.geolocation && window.L) {
    navigator.geolocation.getCurrentPosition(position => {
      source = [position.coords.latitude, position.coords.longitude];
      if (from) from.value = 'Your live location';
      drawRoute();
    }, () => { routeStatus.textContent = 'Location permission unavailable · showing Pune preview'; }, { enableHighAccuracy: true, timeout: 7000, maximumAge: 60000 });
  }
  search?.addEventListener('click', () => {
    const destination = to.value.trim();
    if (!destination) { to.focus(); to.setAttribute('placeholder', 'Add a destination to continue'); return; }
    drawRoute(lookup(destination));
    document.getElementById('dashboard-bike-grid')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    search.innerHTML = 'Showing nearby rides <span>✓</span>';
  });
  document.querySelectorAll('.mobile-menu').forEach(button => button.addEventListener('click', () => document.querySelector('.workspace-sidebar')?.classList.toggle('mobile-open')));
});
