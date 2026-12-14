const socket = io();
const $ = id => document.getElementById(id);
let watchId = null;
let shareCode = null;
let currentTrackingCode = '';
let riderMarker = null;
let accuracyCircle = null;
let toastTimer = null;

const map = L.map('liveMap', { scrollWheelZoom: true }).setView([9.082, 8.675], 6);
L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
  maxZoom: 19,
  attribution: '&copy; OpenStreetMap contributors'
}).addTo(map);

function notify(message) {
  const toast = $('toast');
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 3300);
}

function makeCode() {
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  return [...bytes].map(byte => byte.toString(16).padStart(2, '0')).join('').toUpperCase();
}

function setNav(target) {
  document.querySelectorAll('.nav-item').forEach(btn => btn.classList.toggle('active', btn.dataset.target === target));
  $('crumb').textContent = target === 'rider' ? 'Rider GPS' : target === 'tracking' ? 'Live tracking' : 'Overview';
}
document.querySelectorAll('.nav-item').forEach(btn => btn.addEventListener('click', () => {
  setNav(btn.dataset.target);
  $(btn.dataset.target).scrollIntoView({ behavior: 'smooth', block: 'start' });
}));
document.querySelectorAll('[data-scroll]').forEach(btn => btn.addEventListener('click', () => {
  const target = btn.dataset.scroll;
  setNav(target);
  $(target).scrollIntoView({ behavior: 'smooth', block: 'start' });
}));

function joinTracking(code) {
  currentTrackingCode = code;
  socket.emit('join-delivery', code);
  $('trackingStatus').textContent = 'Connecting to delivery…';
  $('connectionDot').classList.remove('live');
  $('deliveryBadge').textContent = 'Connecting';
  $('deliveryBadge').classList.remove('live');
  $('statusEmpty').hidden = false;
  $('locationDetails').hidden = true;
  $('trackingCode').value = code;
}

$('trackForm').addEventListener('submit', event => {
  event.preventDefault();
  const code = $('trackingCode').value.trim().toUpperCase();
  if (!/^[A-F0-9]{12}$/.test(code)) {
    notify('Please enter the 12-character code shared by the rider.');
    $('trackingCode').focus();
    return;
  }
  joinTracking(code);
});

socket.on('connect', () => {
  if (currentTrackingCode) socket.emit('join-delivery', currentTrackingCode);
  $('trackingStatus').textContent = currentTrackingCode ? 'Reconnecting to delivery…' : 'Server connected · Waiting for a tracking code';
});
socket.on('connect_error', () => {
  $('trackingStatus').textContent = 'Could not connect. Check that the SwiftTrack server is running.';
});
socket.on('joined-delivery', ({ code }) => {
  if (code === currentTrackingCode) $('trackingStatus').textContent = 'Connected · Waiting for the first GPS update…';
});
socket.on('rider-location', data => {
  if (!currentTrackingCode) return;
  const point = [data.lat, data.lng];
  if (!riderMarker) {
    const riderIcon = L.divIcon({
      className: 'rider-map-marker',
      html: '<div style="width:34px;height:34px;border-radius:50% 50% 50% 8px;transform:rotate(-45deg);background:linear-gradient(145deg,#ff916b,#f05231);border:3px solid white;box-shadow:0 5px 15px #26334a55;display:grid;place-items:center"><span style="transform:rotate(45deg);color:white;font-size:16px">➤</span></div>',
      iconSize: [34, 34],
      iconAnchor: [17, 30]
    });
    riderMarker = L.marker(point, { icon: riderIcon }).addTo(map).bindPopup('Your rider is here');
  } else {
    riderMarker.setLatLng(point);
  }
  if (accuracyCircle) map.removeLayer(accuracyCircle);
  if (data.accuracy) {
    accuracyCircle = L.circle(point, { radius: data.accuracy, color: '#ff754f', weight: 1, fillColor: '#ff754f', fillOpacity: .08 }).addTo(map);
  }
  map.setView(point, Math.max(map.getZoom(), 15), { animate: true });
  $('trackingStatus').textContent = 'Rider location is live · Updates arrive automatically';
  $('connectionDot').classList.add('live');
  $('deliveryBadge').textContent = 'GPS is live';
  $('deliveryBadge').classList.add('live');
  $('statusEmpty').hidden = true;
  $('locationDetails').hidden = false;
  $('coordinates').textContent = `${data.lat.toFixed(5)}, ${data.lng.toFixed(5)}`;
  $('lastUpdate').textContent = new Date(data.updatedAt).toLocaleTimeString();
  $('gpsAccuracy').textContent = data.accuracy ? `±${Math.round(data.accuracy)} metres` : 'Not supplied';
  $('activeCode').textContent = currentTrackingCode;
});
socket.on('tracking-stopped', () => {
  $('trackingStatus').textContent = 'Rider has stopped sharing their location.';
  $('deliveryBadge').textContent = 'Sharing stopped';
  $('deliveryBadge').classList.remove('live');
  $('connectionDot').classList.remove('live');
  notify('The rider has stopped sharing GPS.');
});

$('startGps').addEventListener('click', () => {
  if (!('geolocation' in navigator)) {
    $('gpsStatus').textContent = 'This browser does not support GPS location.';
    return;
  }
  if (!window.isSecureContext) {
    $('gpsStatus').textContent = 'GPS needs HTTPS, or localhost while testing.';
    return;
  }
  if (watchId !== null) return;
  shareCode = makeCode();
  $('shareCode').textContent = shareCode;
  $('copyCode').disabled = false;
  $('shareHint').textContent = 'Share this code with the customer.';
  $('startGps').disabled = true;
  $('stopGps').disabled = false;
  $('gpsStatus').classList.add('sharing');
  $('gpsStatus').innerHTML = '<span class="feedback-dot"></span> Waiting for location permission…';
  // Join the same code on this dashboard too, so the rider can test the map in this one browser.
  joinTracking(shareCode);
  watchId = navigator.geolocation.watchPosition(position => {
    const { latitude, longitude, accuracy } = position.coords;
    socket.emit('location-update', { code: shareCode, lat: latitude, lng: longitude, accuracy });
    $('gpsStatus').innerHTML = `<span class="feedback-dot"></span> Sharing location · accuracy about ${Math.round(accuracy)} m · updated ${new Date().toLocaleTimeString()}`;
  }, error => {
    const messages = {
      1: 'Location permission was denied. Allow location access in browser settings.',
      2: 'Your location could not be found. Try again in an open area.',
      3: 'GPS request timed out. Please try again.'
    };
    $('gpsStatus').innerHTML = `<span class="feedback-dot"></span> ${messages[error.code] || error.message}`;
    $('startGps').disabled = false;
    $('stopGps').disabled = true;
    watchId = null;
  }, { enableHighAccuracy: true, maximumAge: 3000, timeout: 20000 });
  notify('GPS sharing started. Your code is ready to share.');
});

$('copyCode').addEventListener('click', async () => {
  if (!shareCode) return;
  try {
    await navigator.clipboard.writeText(shareCode);
    $('shareHint').textContent = 'Copied! Send this code to your customer.';
    notify('Tracking code copied.');
  } catch {
    $('shareHint').textContent = 'Copy this code manually: ' + shareCode;
  }
});

function stopSharing() {
  if (watchId !== null) navigator.geolocation.clearWatch(watchId);
  watchId = null;
  if (shareCode) socket.emit('stop-sharing', shareCode);
  shareCode = null;
  $('startGps').disabled = false;
  $('stopGps').disabled = true;
  $('copyCode').disabled = true;
  $('shareCode').textContent = '— — — — — —';
  $('shareHint').textContent = 'A code will be generated when you start.';
  $('gpsStatus').classList.remove('sharing');
  $('gpsStatus').innerHTML = '<span class="feedback-dot"></span> Location sharing stopped.';
  notify('GPS sharing stopped.');
}
$('stopGps').addEventListener('click', stopSharing);
window.addEventListener('beforeunload', () => {
  if (watchId !== null) navigator.geolocation.clearWatch(watchId);
  if (shareCode) socket.emit('stop-sharing', shareCode);
});
