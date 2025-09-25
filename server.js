require('dotenv').config();
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const morgan = require('morgan');
const { v4: uuidv4 } = require('uuid');
const dayjs = require('dayjs');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
	// Allow any origin during hackathon/dev. Restrict in production.
	cors: { origin: '*' }
});

// Middleware
app.use(cors());
app.use(express.json());
app.use(morgan('dev'));

// In-memory store (replace with DB in production)
const tourists = new Map(); // key: touristId, value: { id, name, phone, status, lastLocation, enteredAt, leftAt }
const alerts = []; // { id, touristId, type, location, createdAt, resolvedAt }
const eventsLog = []; // { id, type, touristId, timestamp, data }

function logEvent(type, touristId, data = {}) {
	const entry = {
		id: uuidv4(),
		type,
		touristId: touristId || null,
		timestamp: dayjs().toISOString(),
		data
	};
	eventsLog.unshift(entry);
	io.emit('events:new', entry);
	return entry;
}

// Serve static frontend
app.use(express.static('public'));

// Health
app.get('/api/health', (req, res) => {
	res.json({ status: 'ok', time: new Date().toISOString() });
});

// Tourist enters
app.post('/api/tourists/enter', (req, res) => {
	const { name, phone } = req.body || {};
	const id = uuidv4();
	const tourist = {
		id,
		name: name || 'Unknown',
		phone: phone || '',
		status: 'active',
		lastLocation: null,
		enteredAt: dayjs().toISOString(),
		leftAt: null
	};
	tourists.set(id, tourist);
	logEvent('tourist_enter', id, { name: tourist.name });
	io.emit('tourists:upsert', tourist);
	res.json({ ok: true, tourist });
});

// Tourist leaves
app.post('/api/tourists/:id/leave', (req, res) => {
	const { id } = req.params;
	const tourist = tourists.get(id);
	if (!tourist) return res.status(404).json({ ok: false, error: 'Not found' });
	tourist.status = 'left';
	tourist.leftAt = dayjs().toISOString();
	tourists.set(id, tourist);
	logEvent('tourist_leave', id, {});
	io.emit('tourists:upsert', tourist);
	res.json({ ok: true });
});

// Update location
app.post('/api/tourists/:id/location', (req, res) => {
	const { id } = req.params;
	const { lat, lng, accuracy } = req.body || {};
	const tourist = tourists.get(id);
	if (!tourist) return res.status(404).json({ ok: false, error: 'Not found' });
	const location = { lat: Number(lat), lng: Number(lng), accuracy: accuracy ? Number(accuracy) : undefined, at: dayjs().toISOString() };
	tourist.lastLocation = location;
	tourists.set(id, tourist);
	logEvent('location_update', id, location);
	io.emit('tourists:upsert', tourist);
	res.json({ ok: true });
});

// Trigger danger alert
app.post('/api/tourists/:id/danger', (req, res) => {
	const { id } = req.params;
	const { lat, lng, note } = req.body || {};
	const tourist = tourists.get(id);
	if (!tourist) return res.status(404).json({ ok: false, error: 'Not found' });
	const alert = {
		id: uuidv4(),
		touristId: id,
		type: 'danger',
		location: lat && lng ? { lat: Number(lat), lng: Number(lng) } : tourist.lastLocation,
		note: note || null,
		createdAt: dayjs().toISOString(),
		resolvedAt: null
	};
	alerts.unshift(alert);
	logEvent('danger_alert', id, { alertId: alert.id, location: alert.location, note: alert.note });
	io.emit('alerts:new', alert);
	res.json({ ok: true, alert });
});

// Resolve alert
app.post('/api/alerts/:alertId/resolve', (req, res) => {
	const { alertId } = req.params;
	const alert = alerts.find(a => a.id === alertId);
	if (!alert) return res.status(404).json({ ok: false, error: 'Not found' });
	alert.resolvedAt = dayjs().toISOString();
	io.emit('alerts:update', alert);
	logEvent('alert_resolved', alert.touristId, { alertId });
	res.json({ ok: true });
});

// Lists for dashboard
app.get('/api/tourists', (req, res) => {
	res.json({ ok: true, tourists: Array.from(tourists.values()) });
});
app.get('/api/alerts', (req, res) => {
	res.json({ ok: true, alerts });
});
app.get('/api/events', (req, res) => {
	res.json({ ok: true, events: eventsLog.slice(0, 200) });
});

// Aggregate stats
app.get('/api/stats', (req, res) => {
	const totalEntered = tourists.size;
	let currentlyInside = 0;
	for (const t of tourists.values()) {
		if (t.status === 'active') currentlyInside += 1;
	}
	const totalAlerts = alerts.length;
	const openAlerts = alerts.filter(a => !a.resolvedAt).length;
	const resolvedAlerts = totalAlerts - openAlerts;
	res.json({ ok: true, stats: { totalEntered, currentlyInside, totalAlerts, openAlerts, resolvedAlerts } });
});

// Socket connections
io.on('connection', socket => {
	// Initial sync
	socket.emit('bootstrap', {
		tourists: Array.from(tourists.values()),
		alerts,
		events: eventsLog.slice(0, 100)
	});
});

// Seed demo data for visibility
function seedDemoData() {
	if (tourists.size > 0 || alerts.length > 0) return;
	const demoTourists = [
		{ name: 'Aarav Kumar', phone: '+91 90000 00001', loc: { lat: 28.6139, lng: 77.2090 } },
		{ name: 'Emma Williams', phone: '+44 7000 000002', loc: { lat: 28.6250, lng: 77.2150 } },
		{ name: 'Liu Wei', phone: '+86 130 0000 003', loc: { lat: 28.6000, lng: 77.2300 } }
	];
	for (const t of demoTourists) {
		const id = uuidv4();
		const tourist = {
			id,
			name: t.name,
			phone: t.phone,
			status: 'active',
			lastLocation: { ...t.loc, at: dayjs().toISOString() },
			enteredAt: dayjs().subtract(10, 'minute').toISOString(),
			leftAt: null
		};
		tourists.set(id, tourist);
		logEvent('tourist_enter', id, { name: tourist.name });
		logEvent('location_update', id, tourist.lastLocation);
	}
	// Create an open alert for the first tourist
	const firstId = Array.from(tourists.keys())[0];
	if (firstId) {
		const base = tourists.get(firstId);
		const alert = {
			id: uuidv4(),
			touristId: firstId,
			type: 'danger',
			location: base.lastLocation ? { lat: base.lastLocation.lat, lng: base.lastLocation.lng } : null,
			note: 'SOS triggered (demo)',
			createdAt: dayjs().toISOString(),
			resolvedAt: null
		};
		alerts.unshift(alert);
		logEvent('danger_alert', firstId, { alertId: alert.id, location: alert.location, note: alert.note });
	}
}

seedDemoData();

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
	console.log(`Server running on http://localhost:${PORT}`);
});


