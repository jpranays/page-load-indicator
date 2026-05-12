'use strict';

const api = typeof browser !== 'undefined' ? browser : chrome;

api.runtime.onInstalled.addListener(function () {
	api.contextMenus.create({
		id: 'toggle-indicator',
		title: 'Toggle Page Load Indicator on this site',
		contexts: ['page'],
	});
});

api.contextMenus.onClicked.addListener(function (info, tab) {
	if (info.menuItemId !== 'toggle-indicator') return;

	var domain;
	try {
		domain = new URL(tab.url).hostname;
	} catch (e) {
		return;
	}

	api.storage.sync.get('blockedDomains', function (stored) {
		var blockedDomains = stored.blockedDomains || [];
		var isBlocked = blockedDomains.indexOf(domain) !== -1;
		var updated = isBlocked
			? blockedDomains.filter(function (d) { return d !== domain; })
			: blockedDomains.concat([domain]);

		api.storage.sync.set({ blockedDomains: updated }, function () {
			api.contextMenus.update('toggle-indicator', {
				title: updated.indexOf(domain) !== -1
					? 'Enable Page Load Indicator on this site'
					: 'Toggle Page Load Indicator on this site',
			});
		});
	});
});
