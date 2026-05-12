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

var currentDomain = '';
var settings = Object.assign({}, DEFAULTS);
var blockedDomains = [];

function init() {
	api.tabs.query({ active: true, currentWindow: true }, function (tabs) {
		var tab = tabs && tabs[0];
		if (!tab || !tab.url) return;

		try {
			currentDomain = new URL(tab.url).hostname;
		} catch (e) {
			return;
		}

		document.getElementById('domain').textContent = currentDomain || 'this page';

		api.storage.sync.get(['settings', 'blockedDomains'], function (stored) {
			if (stored.settings) settings = Object.assign({}, DEFAULTS, stored.settings);
			blockedDomains = stored.blockedDomains || [];
			renderUI();
			bindEvents();
		});
	});
}

function renderUI() {
	var isBlocked = blockedDomains.indexOf(currentDomain) !== -1;

	document.getElementById('siteToggle').checked = !isBlocked;

	var statusEl = document.getElementById('siteStatus');
	statusEl.textContent = isBlocked ? 'Disabled on this site' : 'Enabled on this site';
	statusEl.className = 'site-status' + (isBlocked ? ' disabled' : '');

	document.documentElement.style.setProperty('--accent', settings.color);

	document.getElementById('colorPicker').value = settings.color;
	document.getElementById('colorHex').textContent = settings.color;
	document.getElementById('heightSlider').value = settings.height;
	document.getElementById('heightVal').textContent = settings.height;
	document.getElementById('themeSelect').value = settings.theme;
}

function bindEvents() {
	document.getElementById('siteToggle').addEventListener('change', function (e) {
		var enabled = e.target.checked;
		if (enabled) {
			blockedDomains = blockedDomains.filter(function (d) { return d !== currentDomain; });
		} else {
			if (blockedDomains.indexOf(currentDomain) === -1) {
				blockedDomains.push(currentDomain);
			}
		}
		api.storage.sync.set({ blockedDomains: blockedDomains });

		var statusEl = document.getElementById('siteStatus');
		statusEl.textContent = enabled ? 'Enabled on this site' : 'Disabled on this site';
		statusEl.className = 'site-status' + (enabled ? '' : ' disabled');
	});

	document.getElementById('colorPicker').addEventListener('input', function (e) {
		settings.color = e.target.value;
		document.getElementById('colorHex').textContent = settings.color;
		document.documentElement.style.setProperty('--accent', settings.color);
		saveSettings();
	});

	document.getElementById('heightSlider').addEventListener('input', function (e) {
		settings.height = parseInt(e.target.value, 10);
		document.getElementById('heightVal').textContent = settings.height;
		saveSettings();
	});

	document.getElementById('themeSelect').addEventListener('change', function (e) {
		settings.theme = e.target.value;
		saveSettings();
	});

	document.getElementById('openSettings').addEventListener('click', function () {
		api.runtime.openOptionsPage();
	});
}

function saveSettings() {
	api.storage.sync.set({ settings: settings });
}

init();
