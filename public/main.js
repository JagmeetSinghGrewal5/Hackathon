const statusDot = document.getElementById('status-dot');
const statusText = document.getElementById('status-text');
const touristCountEl = document.getElementById('tourist-count');
const alertCountEl = document.getElementById('alert-count');
const totalEnteredEl = document.getElementById('total-entered');
const resolvedCountEl = document.getElementById('resolved-count');
const alertsList = document.getElementById('alerts-list');
const eventsList = document.getElementById('events-list');

let map, touristsLayer, alertsLayer;
const touristMarkers = new Map();
const alertMarkers = new Map();

function formatTime(iso) {
	try { return new Date(iso).toLocaleString(); } catch { return iso; }
}

function setOnline(online) {
	statusDot.classList.toggle('green', online);
	statusDot.classList.toggle('red', !online);
	statusText.textContent = online ? 'Online' : 'Offline';
}

function initMap() {
	map = L.map('map').setView([28.6139, 77.2090], 12); // Default to New Delhi
	L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
		maxZoom: 19,
		attribution: '&copy; OpenStreetMap contributors'
	}).addTo(map);
	touristsLayer = L.layerGroup().addTo(map);
	alertsLayer = L.layerGroup().addTo(map);
}

function upsertTourist(tourist) {
    // Keep a local index for nicer labels
    window.__touristsById = window.__touristsById || {};
    window.__touristsById[tourist.id] = tourist;
	if (tourist.lastLocation && tourist.status === 'active') {
		const { lat, lng } = tourist.lastLocation;
		let marker = touristMarkers.get(tourist.id);
		if (!marker) {
			marker = L.marker([lat, lng], {
				title: `${tourist.name}`
			}).addTo(touristsLayer);
			marker.bindPopup(`<b>${tourist.name}</b><br/>Phone: ${tourist.phone || '-'}<br/>Entered: ${formatTime(tourist.enteredAt)}`);
			touristMarkers.set(tourist.id, marker);
		} else {
			marker.setLatLng([lat, lng]);
		}
	} else {
		const marker = touristMarkers.get(tourist.id);
		if (marker) {
			map.closePopup(marker);
			touristsLayer.removeLayer(marker);
			touristMarkers.delete(tourist.id);
		}
	}
	updateCounts();
}

function addAlert(alert) {
	if (alert.location) {
		const { lat, lng } = alert.location;
		const m = L.circleMarker([lat, lng], {
			radius: 10,
			color: '#ef4444',
			fillColor: '#ef4444',
			fillOpacity: 0.6
		}).addTo(alertsLayer);
        const t = window.__touristsById && window.__touristsById[alert.touristId];
        const label = t ? `${t.name} (${t.phone||'-'})` : alert.touristId;
        m.bindPopup(`<b>DANGER</b><br/>Tourist: ${label}<br/>${lat.toFixed(5)}, ${lng.toFixed(5)}<br/>${formatTime(alert.createdAt)}`);
		alertMarkers.set(alert.id, m);
	}
	const li = document.createElement('li');
	li.dataset.id = alert.id;
	li.innerHTML = `<div class="alert-row"><span class="pill">${alert.type.toUpperCase()}</span><span class="loc">${alert.location ? `${alert.location.lat.toFixed(5)}, ${alert.location.lng.toFixed(5)}` : 'Unknown'}</span><span class="time">${formatTime(alert.createdAt)}</span></div><button class="btn" data-resolve="${alert.id}">Resolve</button>`;
	alertsList.prepend(li);
	updateCounts();
}

function updateAlert(updated) {
	const marker = alertMarkers.get(updated.id);
	if (marker && updated.resolvedAt) {
		alertsLayer.removeLayer(marker);
		alertMarkers.delete(updated.id);
	}
	const li = alertsList.querySelector(`li[data-id="${updated.id}"]`);
	if (li) {
		li.querySelector('button').remove();
		li.insertAdjacentHTML('beforeend', `<span class="pill">Resolved</span>`);
	}
	updateCounts();
}

function updateCounts() {
	const activeTourists = document.querySelectorAll('.leaflet-marker-icon').length;
	const openAlerts = alertMarkers.size;
	touristCountEl.textContent = String(activeTourists);
	alertCountEl.textContent = String(openAlerts);
	// Fetch authoritative stats from server
	fetch('/api/stats').then(r => r.json()).then(j => {
		if (!j || !j.ok) return;
		totalEnteredEl.textContent = String(j.stats.totalEntered);
		resolvedCountEl.textContent = String(j.stats.resolvedAlerts);
		// Also prefer currentlyInside from server in case markers differ
		if (typeof j.stats.currentlyInside === 'number') {
			touristCountEl.textContent = String(j.stats.currentlyInside);
		}
	}).catch(() => {});
}

function addEventRow(evt) {
	const li = document.createElement('li');
	li.textContent = `[${formatTime(evt.timestamp)}] ${evt.type} ${evt.touristId ? `- ${evt.touristId}` : ''}`;
	eventsList.prepend(li);
}

function wireInteractions() {
	alertsList.addEventListener('click', async (e) => {
		const btn = e.target.closest('button[data-resolve]');
		if (!btn) return;
		const id = btn.getAttribute('data-resolve');
		try { await fetch(`/api/alerts/${id}/resolve`, { method: 'POST' }); } catch {}
	});
}

function main() {
	initMap();
	wireInteractions();
	const socket = io();
	socket.on('connect', () => setOnline(true));
	socket.on('disconnect', () => setOnline(false));

	socket.on('bootstrap', (data) => {
		(data.tourists || []).forEach(upsertTourist);
		(data.alerts || []).forEach(addAlert);
		(data.events || []).forEach(addEventRow);
	});

	socket.on('tourists:upsert', upsertTourist);
	socket.on('alerts:new', addAlert);
	socket.on('alerts:update', updateAlert);
	socket.on('events:new', addEventRow);

	// Also poll as fallback
	setInterval(async () => {
		try {
			const [t, a, e] = await Promise.all([
				fetch('/api/tourists').then(r => r.json()),
				fetch('/api/alerts').then(r => r.json()),
				fetch('/api/events').then(r => r.json())
			]);
			(t.tourists || []).forEach(upsertTourist);
			(a.alerts || []).forEach(alert => {
				if (!alertMarkers.has(alert.id) && !alert.resolvedAt) addAlert(alert);
			});
			(e.events || []).slice(0, 3).forEach(addEventRow);
		} catch {}
	}, 15000);
}

document.addEventListener('DOMContentLoaded', main);


