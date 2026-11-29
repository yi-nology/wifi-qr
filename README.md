# Wifi二维码 (wifi-qr)

通用的 Wi-Fi QR 生成工具：填写 SSID / 密码，生成可扫码连网的二维码，支持预览、打印和下载 PNG。

## 本地运行

纯静态站点，无需构建：

```bash
cd wifi-qr
python3 -m http.server 8765
# 浏览器打开 http://127.0.0.1:8765/
```

依赖（Bootstrap、jQuery、jquery.qrcode）已放在仓库内，可离线使用。

## 使用

1. 填写 **SSID** 和 **密码**
2. 选择加密协议（WPA3 / WPA2 / WPA/WPA2 / WEP / 无密码）
3. 可选：隐藏网络、打印时隐藏密码
4. 点击 **生成预览**，再 **打印** 或 **下载二维码**

手机用系统相机扫码即可加入网络（需 SSID/密码正确且在信号范围内）。

## 说明

- 密码仅在浏览器本地生成二维码，不会上传或存储
- 二维码内容格式：`WIFI:S:...;T:...;P:...;;`
- Demo (GitHub Pages): https://yi-nology.github.io/wifi-qr/
