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
	// retrigger animation
	el.style.animation = 'none';
	/* force reflow */
	void el.offsetHeight;
	el.style.animation = '';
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
		// show-key ON → poster shows plaintext; default OFF → dots only
		hideKey: !byId('show-key').checked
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

function displayPassword(opts) {
	if (opts.encryption === 'nopass') return '无需密码';
	if (opts.hideKey && opts.key) return '••••••';
	return opts.key || '';
}

function renderPreview(opts) {
	var payload = build_wifi_payload(opts.ssid, opts.key, opts.encryption, opts.hidden);
	var poster = byId('poster');

	poster.querySelector('.poster-ssid .text').textContent = opts.ssid;
	poster.querySelector('.poster-key .text').textContent = displayPassword(opts);

	byId('payload-text').textContent = payload;
	updateBadges(opts.encryption, opts.hidden);
	updateCounts();

	var box = byId('qrcode');
	box.innerHTML = '';
	$(box).qrcode({
		width: 520,
		height: 520,
		text: payload
	});

	byId('empty-state').classList.remove('show');
	poster.classList.remove('show');
	// restart entrance animation
	void poster.offsetHeight;
	poster.classList.add('show');
	setActionsEnabled(true);

	// copy-password only when a real password is on the poster
	var canCopy = opts.encryption !== 'nopass' && !!opts.key && !opts.hideKey;
	byId('btn-copy-pass').hidden = !canCopy;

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

	// Password required for secured networks
	if (opts.encryption !== 'nopass' && !opts.key) {
		var keyField = byId('key').closest('.field');
		keyField.classList.add('has-error');
		setStatus('err', '请填写 Wi-Fi 密码（开放网络可留空）');
		byId('key').focus();
		return false;
	}
	byId('key').closest('.field').classList.remove('has-error');

	hint.textContent = '区分大小写，需与路由器完全一致';
	return true;
}

function runGenerate(opts, options) {
	options = options || {};
	var form = opts || readForm();
	if (!validate(form)) {
		if (options.silent !== true && form.ssid) {
			// status already set in validate for password case
		} else if (options.silent !== true) {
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

function safeFilename(ssid) {
	return (ssid || 'wifi').replace(/[^\w.-]+/g, '_').slice(0, 40) || 'wifi';
}

function triggerDownload(href, filename) {
	var a = document.createElement('a');
	a.href = href;
	a.download = filename;
	document.body.appendChild(a);
	a.click();
	document.body.removeChild(a);
}

function download_qr() {
	var canvas = byId('qrcode').querySelector('canvas');
	if (!canvas) {
		setStatus('err', '请先生成二维码');
		return;
	}
	var form = readForm();
	var name = 'wifi-qr-' + safeFilename(form.ssid) + '.png';
	triggerDownload(canvas.toDataURL('image/png'), name);
	setStatus('ok', '已下载 ' + name);
}

// Compose a full poster PNG (SSID + password + QR) for sharing/printing
function export_poster() {
	var qrCanvas = byId('qrcode').querySelector('canvas');
	if (!qrCanvas) {
		setStatus('err', '请先生成二维码');
		return;
	}

	var form = readForm();
	var showPass = form.encryption !== 'nopass' && !form.hideKey;
	var passText = displayPassword(form);

	var W = 900;
	var pad = 64;
	var qrSize = 560;
	var headH = 120;
	var ssidH = 110;
	var passH = showPass ? 90 : 0;
	var footH = 100;
	var H = pad + headH + ssidH + passH + qrSize + footH + pad;

	var c = document.createElement('canvas');
	c.width = W;
	c.height = H;
	var ctx = c.getContext('2d');

	// paper background
	ctx.fillStyle = '#f3f0e9';
	ctx.fillRect(0, 0, W, H);

	// inner frame
	ctx.strokeStyle = 'rgba(20,20,20,0.2)';
	ctx.lineWidth = 3;
	roundRect(ctx, 28, 28, W - 56, H - 56, 28);
	ctx.stroke();

	// brand row
	ctx.fillStyle = '#141414';
	ctx.font = '700 22px "Avenir Next", "PingFang SC", sans-serif';
	ctx.textAlign = 'left';
	ctx.fillText('WIFI / QR', pad + 8, pad + 40);
	ctx.textAlign = 'right';
	ctx.fillStyle = '#7a756c';
	ctx.font = '600 16px "Avenir Next", "PingFang SC", sans-serif';
	ctx.fillText('Wi-Fi · Join', W - pad - 8, pad + 40);

	// network
	var y = pad + headH;
	ctx.textAlign = 'center';
	ctx.fillStyle = '#7a756c';
	ctx.font = '700 14px "Avenir Next", "PingFang SC", sans-serif';
	ctx.fillText('NETWORK', W / 2, y);
	y += 52;
	ctx.fillStyle = '#141414';
	ctx.font = '750 48px "Avenir Next", "PingFang SC", sans-serif';
	ctx.fillText(form.ssid, W / 2, y);

	// password
	if (showPass) {
		y += 48;
		ctx.fillStyle = '#7a756c';
		ctx.font = '700 14px "Avenir Next", "PingFang SC", sans-serif';
		ctx.fillText('PASSWORD', W / 2, y);
		y += 44;
		ctx.fillStyle = '#3d3a35';
		ctx.font = '550 32px "Avenir Next", "PingFang SC", sans-serif';
		ctx.fillText(passText, W / 2, y);
	} else if (form.encryption === 'nopass') {
		y += 48;
		ctx.fillStyle = '#7a756c';
		ctx.font = '550 24px "Avenir Next", "PingFang SC", sans-serif';
		ctx.fillText('无需密码', W / 2, y);
	} else if (form.hideKey) {
		y += 48;
		ctx.fillStyle = '#7a756c';
		ctx.font = '550 24px "Avenir Next", "PingFang SC", sans-serif';
		ctx.fillText('••••••', W / 2, y);
	}

	// QR card
	var qx = (W - qrSize) / 2;
	var qy = y + 48;
	ctx.fillStyle = '#fffdf8';
	ctx.strokeStyle = '#141414';
	ctx.lineWidth = 4;
	roundRect(ctx, qx, qy, qrSize, qrSize, 28);
	ctx.fill();
	ctx.stroke();

	// quiet zone inside card
	var inner = qrSize - 64;
	var ix = qx + 32;
	var iy = qy + 32;
	ctx.drawImage(qrCanvas, ix, iy, inner, inner);

	// footer
	var fy = qy + qrSize + 48;
	ctx.textAlign = 'center';
	ctx.fillStyle = '#141414';
	ctx.font = '700 16px "Avenir Next", "PingFang SC", sans-serif';
	var typeLabel = form.encryption === 'WPA' ? 'WPA / WPA2 / WPA3' : form.encryption === 'nopass' ? 'OPEN' : 'WEP';
	ctx.fillText(typeLabel + (form.hidden ? '  ·  HIDDEN' : ''), W / 2, fy);
	ctx.fillStyle = '#7a756c';
	ctx.font = '600 14px "Avenir Next", "PingFang SC", sans-serif';
	ctx.fillText('SCAN TO CONNECT · GENERATED LOCALLY', W / 2, fy + 32);

	var name = 'wifi-poster-' + safeFilename(form.ssid) + '.png';
	triggerDownload(c.toDataURL('image/png'), name);
	setStatus('ok', '已导出海报 ' + name);
}

function roundRect(ctx, x, y, w, h, r) {
	ctx.beginPath();
	ctx.moveTo(x + r, y);
	ctx.arcTo(x + w, y, x + w, y + h, r);
	ctx.arcTo(x + w, y + h, x, y + h, r);
	ctx.arcTo(x, y + h, x, y, r);
	ctx.arcTo(x, y, x + w, y, r);
	ctx.closePath();
}

function sync_key_field() {
	var nopass = byId('encryption').value === 'nopass';
	byId('key').disabled = nopass;
	if (nopass) {
		byId('key').value = '';
		byId('key').closest('.field').classList.remove('has-error');
	}
	updateCounts();
}

function toggle_password() {
	var input = byId('key');
	var btn = byId('btn-toggle-key');
	// flip visibility
	input.type = input.type === 'text' ? 'password' : 'text';
	var nowShowing = input.type === 'text';
	btn.setAttribute('aria-label', nowShowing ? '隐藏密码' : '显示密码');
	btn.setAttribute('aria-pressed', nowShowing ? 'true' : 'false');
	// password visible → eye-off; password hidden → eye-on
	btn.querySelector('.eye-on').classList.toggle('is-hidden', nowShowing);
	btn.querySelector('.eye-off').classList.toggle('is-hidden', !nowShowing);
}

var liveTimer = null;
function scheduleLive() {
	clearTimeout(liveTimer);
	liveTimer = setTimeout(function () {
		var form = readForm();
		if (!form.ssid) {
			return;
		}
		// live preview: only regenerate when password present or open network
		if (form.encryption !== 'nopass' && !form.key) {
			return;
		}
		runGenerate(form, { silent: true });
	}, 160);
}

function fallbackCopy(text, done, fail) {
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
		if (fail) fail();
	}
	document.body.removeChild(ta);
}

function copyText(text, okMsg) {
	function done() {
		setStatus('ok', okMsg);
	}
	function fail() {
		setStatus('err', '复制失败，请手动选择内容');
	}
	if (navigator.clipboard && navigator.clipboard.writeText) {
		navigator.clipboard.writeText(text).then(done).catch(function () {
			fallbackCopy(text, done, fail);
		});
	} else {
		fallbackCopy(text, done, fail);
	}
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
	byId('btn-export-poster').addEventListener('click', export_poster);
	byId('btn-copy-pass').addEventListener('click', function () {
		var form = readForm();
		if (!form.key || form.encryption === 'nopass') {
			setStatus('info', '没有可复制的密码');
			return;
		}
		copyText(form.key, '密码已复制');
	});

	byId('encryption').addEventListener('change', function () {
		sync_key_field();
		scheduleLive();
	});
	byId('hidden').addEventListener('change', scheduleLive);
	byId('show-key').addEventListener('change', scheduleLive);

	['ssid', 'key'].forEach(function (id) {
		byId(id).addEventListener('input', function () {
			this.closest('.field') && this.closest('.field').classList.remove('has-error');
			updateCounts();
			scheduleLive();
		});
	});

	// Enter in fields generates (form has onsubmit=false)
	byId('wifi-form').addEventListener('keydown', function (e) {
		if (e.key === 'Enter' && !e.shiftKey) {
			e.preventDefault();
			runGenerate(null, { silent: false });
		}
	});

	// Cmd/Ctrl+Enter global generate
	document.addEventListener('keydown', function (e) {
		if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
			e.preventDefault();
			runGenerate(null, { silent: false });
		}
	});

	byId('btn-copy').addEventListener('click', function () {
		var text = byId('payload-text').textContent;
		if (!text || text === '—') {
			setStatus('info', '还没有可复制的二维码内容');
			return;
		}
		copyText(text, '二维码内容已复制');
	});

	byId('empty-state').classList.add('show');
	byId('poster').classList.remove('show');
	setActionsEnabled(false);
	byId('btn-copy-pass').hidden = true;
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
window.export_poster = export_poster;

if (document.readyState === 'loading') {
	document.addEventListener('DOMContentLoaded', bind);
} else {
	bind();
}
