'use strict';

var api = typeof browser !== 'undefined' ? browser : chrome;

var DEFAULTS = {
	color: '#3498db',
	darkColor: '#64b5f6',
	height: 4,
	position: 'top',
	theme: 'default',
	autoTheme: true,
	networkBadge: true,
	spaSupport: true,
	devMode: false,
};

var settings = Object.assign({}, DEFAULTS);
var blockedDomains = [];

// ── Preview bar ───────────────────────────────────────────────────

var previewBar = document.getElementById('previewBar');
var previewRaf = null;
var previewAnimating = false;

function animatePreview() {
	if (previewAnimating) return;
	previewAnimating = true;

	updatePreviewStyle();
	previewBar.style.width = '0%';
	previewBar.style.transition = 'none';

	requestAnimationFrame(function () {
		previewBar.style.transition = 'width 1.2s ease-out';
		previewBar.style.width = '80%';

		setTimeout(function () {
			previewBar.style.transition = 'width 0.2s ease-out';
			previewBar.style.width = '100%';
			setTimeout(function () {
				previewBar.style.transition = 'opacity 0.3s ease-out';
				previewBar.style.opacity = '0';
				setTimeout(function () {
					previewBar.style.opacity = '1';
					previewBar.style.transition = 'none';
					previewBar.style.width = '0%';
					previewAnimating = false;
				}, 400);
			}, 200);
		}, 1400);
	});
}

function updatePreviewStyle() {
	var h = settings.height + 'px';
	previewBar.style.height = h;
	previewBar.style.borderRadius = settings.position === 'bottom'
		? h + ' ' + h + ' 0 0'
		: '0 0 ' + h + ' ' + h;

	// Reset
	previewBar.style.background = '';
	previewBar.style.backgroundColor = '';
	previewBar.style.boxShadow = '';
	previewBar.style.backdropFilter = '';
	previewBar.style.border = '';

	switch (settings.theme) {
		case 'neon':
			previewBar.style.backgroundColor = '#00ff88';
			previewBar.style.boxShadow = '0 0 8px #00ff88, 0 0 16px rgba(0,255,136,0.4)';
			break;
		case 'fire':
			previewBar.style.background = 'linear-gradient(90deg, #ff9500, #ff3b00)';
			break;
		case 'glassmorphism':
			previewBar.style.background = 'rgba(255,255,255,0.35)';
			previewBar.style.backdropFilter = 'blur(8px)';
			previewBar.style.border = '1px solid rgba(255,255,255,0.5)';
			break;
		case 'minimal':
			previewBar.style.backgroundColor = 'rgba(255,255,255,0.85)';
			break;
		default:
			previewBar.style.backgroundColor = settings.color;
	}

	document.documentElement.style.setProperty('--accent', settings.color);
}

// ── Render ────────────────────────────────────────────────────────

function renderAll() {
	// Theme cards
	document.querySelectorAll('.theme-card').forEach(function (card) {
		card.classList.toggle('active', card.dataset.theme === settings.theme);
	});

	// Color
	document.getElementById('colorPicker').value = settings.color;
	document.getElementById('colorHex').textContent = settings.color;
	document.getElementById('darkColorPicker').value = settings.darkColor;
	document.getElementById('darkColorHex').textContent = settings.darkColor;

	// Height
	document.getElementById('heightSlider').value = settings.height;
	document.getElementById('heightVal').textContent = settings.height + 'px';

	// Position
	document.querySelectorAll('input[name="position"]').forEach(function (r) {
		r.checked = r.value === settings.position;
	});

	// Feature toggles
	document.getElementById('autoTheme').checked = settings.autoTheme;
	document.getElementById('spaSupport').checked = settings.spaSupport;
	document.getElementById('networkBadge').checked = settings.networkBadge;
	document.getElementById('devMode').checked = settings.devMode;

	// Blocked sites
	renderBlockedList();

	// Update preview
	updatePreviewStyle();
	document.documentElement.style.setProperty('--accent', settings.color);
}

function renderBlockedList() {
	var list = document.getElementById('blockedList');
	var empty = document.getElementById('emptyState');

	list.innerHTML = '';
	if (blockedDomains.length === 0) {
		empty.style.display = 'block';
		return;
	}
	empty.style.display = 'none';

	blockedDomains.forEach(function (domain) {
		var li = document.createElement('li');
		li.className = 'blocked-item';

		var name = document.createElement('span');
		name.textContent = domain;

		var btn = document.createElement('button');
		btn.className = 'remove-btn';
		btn.textContent = 'Remove';
		btn.addEventListener('click', function () {
			blockedDomains = blockedDomains.filter(function (d) { return d !== domain; });
			api.storage.sync.set({ blockedDomains: blockedDomains }, function () {
				renderBlockedList();
				showSaved();
			});
		});

		li.appendChild(name);
		li.appendChild(btn);
		list.appendChild(li);
	});
}

// ── Events ────────────────────────────────────────────────────────

function bindEvents() {
	// Theme cards
	document.getElementById('themeGrid').addEventListener('click', function (e) {
		var card = e.target.closest('.theme-card');
		if (!card) return;
		settings.theme = card.dataset.theme;
		document.querySelectorAll('.theme-card').forEach(function (c) {
			c.classList.toggle('active', c === card);
		});
		updatePreviewStyle();
		animatePreview();
		save();
	});

	// Color
	document.getElementById('colorPicker').addEventListener('input', function (e) {
		settings.color = e.target.value;
		document.getElementById('colorHex').textContent = settings.color;
		document.documentElement.style.setProperty('--accent', settings.color);
		updatePreviewStyle();
		save();
	});

	document.getElementById('darkColorPicker').addEventListener('input', function (e) {
		settings.darkColor = e.target.value;
		document.getElementById('darkColorHex').textContent = settings.darkColor;
		save();
	});

	// Height
	document.getElementById('heightSlider').addEventListener('input', function (e) {
		settings.height = parseInt(e.target.value, 10);
		document.getElementById('heightVal').textContent = settings.height + 'px';
		updatePreviewStyle();
		save();
	});

	// Position
	document.querySelectorAll('input[name="position"]').forEach(function (r) {
		r.addEventListener('change', function (e) {
			settings.position = e.target.value;
			updatePreviewStyle();
			save();
		});
	});

	// Feature toggles
	['autoTheme', 'spaSupport', 'networkBadge', 'devMode'].forEach(function (id) {
		document.getElementById(id).addEventListener('change', function (e) {
			settings[id] = e.target.checked;
			save();
		});
	});
}

// ── Save ──────────────────────────────────────────────────────────

var saveTimer = null;

function save() {
	clearTimeout(saveTimer);
	saveTimer = setTimeout(function () {
		api.storage.sync.set({ settings: settings }, showSaved);
	}, 300);
}

function showSaved() {
	var note = document.getElementById('saveNote');
	note.textContent = '✓ Saved';
	note.style.opacity = '1';
	clearTimeout(showSaved._t);
	showSaved._t = setTimeout(function () {
		note.style.opacity = '0';
	}, 1800);
}

// ── Init ──────────────────────────────────────────────────────────

api.storage.sync.get(['settings', 'blockedDomains'], function (stored) {
	if (stored.settings) settings = Object.assign({}, DEFAULTS, stored.settings);
	blockedDomains = stored.blockedDomains || [];
	renderAll();
	bindEvents();
	// Kick off the preview animation once on load
	setTimeout(animatePreview, 400);
});
