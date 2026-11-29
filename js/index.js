// Taken from
// https://github.com/evgeni/qifi
// Author: Evgeni Golov
// MIT License

// Escape WIFI: QR special characters.
// quote_hex: only for WEP hex passwords (per WIFI QR convention).
function escape_string(string, quote_hex) {
	var to_escape = ['\\', ';', ',', ':', '"'];
	var hex_only = /^[0-9a-f]+$/i;
	var output = "";
	for (var i = 0; i < string.length; i++) {
		if ($.inArray(string[i], to_escape) != -1) {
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

// WIFI QR (ZXing) only allows T:WPA | T:WEP | T:nopass.
// T:WPA means "passphrase network" and covers WPA/WPA2/WPA3 — phones
// (including iPhone) reject T:WPA3 / T:WPA2 silently.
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
	// Trailing ";;" keeps optional-field parsing compatible on iOS/Android
	var qrstring =
		'WIFI:S:' +
		escape_string(ssid, false) +
		';T:' +
		type +
		';P:' +
		escape_string(key, type === 'WEP') + ';';

	if (hidden) {
		qrstring += 'H:true;';
	}

	qrstring += ';';
	return qrstring;
}

function generate() {
	var ssid = $('#ssid').val();
	var encryption = $('#encryption').val();
	var hidden = $('#hidden').is(':checked');
	var hide_key = $('#hide-key').is(':checked');

	if (!$.trim(ssid)) {
		alert('请先填写 SSID（网络名称）');
		$('#ssid').focus();
		return;
	}

	var key = (encryption !== 'nopass') ? $('#key').val() : '';
	var qrstring = build_wifi_payload(ssid, key, encryption, hidden);

	$('.print .ssid .text').text(ssid);
	$('.print .key .text').text(key);

	$('#qrcode').empty();
	$('#qrcode').qrcode({
		width: 520,
		height: 520,
		text: qrstring
	});

	if (hide_key) {
		$('.print .key').hide();
	} else {
		$('.print .key').show();
	}

	// Show on-screen preview; print/download stay explicit user actions
	$('.print').addClass('previewing');
	$('#btn-print, #btn-download').prop('disabled', false);
}

function download_qr() {
	var canvas = $('#qrcode canvas')[0];
	if (!canvas) {
		alert('请先生成二维码');
		return;
	}
	var ssid = $.trim($('#ssid').val()) || 'wifi';
	var safe = ssid.replace(/[^\w.-]+/g, '_').slice(0, 40);
	var a = document.createElement('a');
	a.href = canvas.toDataURL('image/png');
	a.download = 'wifi-qr-' + safe + '.png';
	document.body.appendChild(a);
	a.click();
	document.body.removeChild(a);
}

function sync_key_field() {
	var nopass = $('#encryption').val() === 'nopass';
	$('#key').prop('disabled', nopass);
	if (nopass) {
		$('#key').val('');
	}
}

$(function () {
	$('#btn-generate').on('click', generate);
	$('#btn-print').on('click', function () {
		if ($('#btn-print').prop('disabled')) return;
		window.print();
	});
	$('#btn-download').on('click', function () {
		if ($('#btn-download').prop('disabled')) return;
		download_qr();
	});
	$('#encryption').on('change', sync_key_field);
	sync_key_field();
});
