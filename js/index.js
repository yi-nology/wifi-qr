// Wi-Fi QR generator — local-only, iPhone-compatible WIFI: payloads.
// Based on qifi (Evgeni Golov, MIT) with editorial UX + T:WPA mapping.

function escape_string(string, quote_hex) {
	var to_escape = ['\\', ';', ',', ':', '"'];
	var hex_only = /^[0-9a-f]+$/i;
	var output = '';
	for (var i = 0; i < string.length; i++) {
		if ($.inArray(string[i], to_escape) !== -1) {
			output += '\\' + string[i];
		} else {
			output += string[i];
		}
	}
	if (quote_hex && hex_only.test(output)) {
		output = '"' + output + '"';
	}
	return output;
}

// ZXing WIFI QR only allows T:WPA | T:WEP | T:nopass.
// T:WPA covers WPA/WPA2/WPA3; phones reject T:WPA3 / T:WPA2 silently.
function qr_security_type(encryption) {
	if (encryption === 'WEP' || encryption === 'nopass') {
		return encryption;
	}
	return 'WPA';
}

function build_wifi_payload(ssid, key, encryption, hidden) {
	var type = qr_security_type(encryption);
	if (type === 'nopass') {
		key = '';
	}
	var qrstring =
		'WIFI:S:' +
		escape_string(ssid, false) +
		';T:' +
		type +
		';P:' +
		escape_string(key, type === 'WEP') +
		';';
	if (hidden) {
		qrstring += 'H:true;';
	}
	qrstring += ';';
	return qrstring;
}

function byId(id) {
	return document.getElementById(id);
}

function setStatus(kind, message) {
	var el = byId('status');
	if (!message) {
		el.hidden = true;
		el.textContent = '';
		el.className = 'status';
		return;
	}
	el.hidden = false;
	el.className = 'status ' + kind;
	el.textContent = message;
}

function setActionsEnabled(on) {
	byId('btn-download').disabled = !on;
	byId('btn-print').disabled = !on;
}

function readForm() {
	return {
		ssid: (byId('ssid').value || '').trim(),
		key: byId('key').value || '',
		encryption: byId('encryption').value,
		hidden: byId('hidden').checked,
		hideKey: byId('hide-key').checked
	};
}

function updateCounts() {
	var ssidLen = (byId('ssid').value || '').length;
	var keyLen = (byId('key').value || '').length;
	byId('ssid-count').textContent = ssidLen + ' / 32';
	byId('key-count').textContent = keyLen + ' / 64';
}

function updateBadges(encryption, hidden) {
	var type = qr_security_type(encryption);
	var label;
	if (encryption === 'WPA') {
		label = 'WPA / WPA2 / WPA3';
	} else if (type === 'nopass') {
		label = 'OPEN';
	} else {
		label = 'WEP';
	}
	byId('badge-type').textContent = label;
	byId('badge-hidden').hidden = !hidden;
}

function renderPreview(opts) {
	var payload = build_wifi_payload(opts.ssid, opts.key, opts.encryption, opts.hidden);
	var poster = byId('poster');

	poster.querySelector('.poster-ssid .text').textContent = opts.ssid;
	if (opts.encryption === 'nopass') {
		poster.querySelector('.poster-key .text').textContent = '无需密码';
	} else if (opts.hideKey && opts.key) {
		poster.querySelector('.poster-key .text').textContent = '••••••（已隐藏）';
	} else {
		poster.querySelector('.poster-key .text').textContent = opts.key;
	}

	byId('payload-text').textContent = payload;
	updateBadges(opts.encryption, opts.hidden);

	var box = byId('qrcode');
	box.innerHTML = '';
	$(box).qrcode({
		width: 520,
		height: 520,
		text: payload
	});

	byId('empty-state').classList.remove('show');
	poster.classList.add('show');
	setActionsEnabled(true);

	var meta = [opts.ssid];
	if (opts.encryption === 'nopass') meta.push('开放网络');
	else if (opts.encryption === 'WEP') meta.push('WEP');
	else meta.push('WPA 系');
	if (opts.hidden) meta.push('隐藏');
	byId('preview-meta').textContent = meta.join(' · ');

	return payload;
}

function validate(opts) {
	var field = byId('ssid').closest('.field');
	var hint = byId('ssid-hint');
	field.classList.remove('has-error');
	hint.style.color = '';

	if (!opts.ssid) {
		field.classList.add('has-error');
		hint.textContent = '请填写网络名称 SSID';
		hint.style.color = 'var(--err)';
		byId('ssid').focus();
		return false;
	}
	hint.textContent = '区分大小写，需与路由器完全一致';
	return true;
}

function runGenerate(opts, options) {
	options = options || {};
	var form = opts || readForm();
	if (!validate(form)) {
		if (options.silent !== true) {
			setStatus('err', '请先填写网络名称 SSID');
		}
		return null;
	}

	var payload = renderPreview(form);

	if (options.silent !== true) {
		setStatus('ok', '已生成 · 用手机相机扫码即可加入网络');
	}
	return payload;
}

function download_qr() {
	var canvas = byId('qrcode').querySelector('canvas');
	if (!canvas) {
		setStatus('err', '请先生成二维码');
		return;
	}
	var form = readForm();
	var safe = (form.ssid || 'wifi').replace(/[^\w.-]+/g, '_').slice(0, 40);
	var a = document.createElement('a');
	a.href = canvas.toDataURL('image/png');
	a.download = 'wifi-qr-' + safe + '.png';
	document.body.appendChild(a);
	a.click();
	document.body.removeChild(a);
	setStatus('ok', '已下载 wifi-qr-' + safe + '.png');
}

function sync_key_field() {
	var nopass = byId('encryption').value === 'nopass';
	byId('key').disabled = nopass;
	if (nopass) {
		byId('key').value = '';
	}
	updateCounts();
}

function toggle_password() {
	var input = byId('key');
	var btn = byId('btn-toggle-key');
	var showing = input.type === 'text';
	input.type = showing ? 'password' : 'text';
	btn.setAttribute('aria-label', showing ? '显示密码' : '隐藏密码');
	btn.querySelector('.eye-on').hidden = showing;
	btn.querySelector('.eye-off').hidden = !showing;
}

var liveTimer = null;
function scheduleLive() {
	clearTimeout(liveTimer);
	liveTimer = setTimeout(function () {
		var form = readForm();
		if (!form.ssid) {
			return;
		}
		runGenerate(form, { silent: true });
	}, 160);
}

function fallbackCopy(text, done) {
	var ta = document.createElement('textarea');
	ta.value = text;
	ta.setAttribute('readonly', '');
	ta.style.position = 'fixed';
	ta.style.left = '-9999px';
	document.body.appendChild(ta);
	ta.select();
	try {
		document.execCommand('copy');
		done();
	} catch (e) {
		setStatus('err', '复制失败，请手动选择内容');
	}
	document.body.removeChild(ta);
}

function bind() {
	byId('btn-generate').addEventListener('click', function () {
		runGenerate(null, { silent: false });
	});
	byId('btn-download').addEventListener('click', download_qr);
	byId('btn-print').addEventListener('click', function () {
		if (byId('btn-print').disabled) return;
		window.print();
	});
	byId('btn-toggle-key').addEventListener('click', toggle_password);
	byId('encryption').addEventListener('change', function () {
		sync_key_field();
		scheduleLive();
	});
	byId('hidden').addEventListener('change', scheduleLive);
	byId('hide-key').addEventListener('change', scheduleLive);

	['ssid', 'key'].forEach(function (id) {
		byId(id).addEventListener('input', function () {
			updateCounts();
			scheduleLive();
		});
	});

	byId('btn-copy').addEventListener('click', function () {
		var text = byId('payload-text').textContent;
		if (!text || text === '—') {
			setStatus('info', '还没有可复制的二维码内容');
			return;
		}
		function done() {
			setStatus('ok', '二维码内容已复制');
		}
		if (navigator.clipboard && navigator.clipboard.writeText) {
			navigator.clipboard.writeText(text).then(done).catch(function () {
				fallbackCopy(text, done);
			});
		} else {
			fallbackCopy(text, done);
		}
	});

	byId('empty-state').classList.add('show');
	byId('poster').classList.remove('show');
	setActionsEnabled(false);
	updateCounts();
	sync_key_field();
}

// Expose for debugging / tests
window.build_wifi_payload = build_wifi_payload;
window.qr_security_type = qr_security_type;
window.generate = function () {
	return runGenerate(null, { silent: false });
};
window.download_qr = download_qr;

if (document.readyState === 'loading') {
	document.addEventListener('DOMContentLoaded', bind);
} else {
	bind();
}
