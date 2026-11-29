# Wi-Fi 二维码 (wifi-qr)

在浏览器本地生成 Wi-Fi 二维码：填写 SSID / 密码，实时预览，支持打印海报与下载 PNG。密码不会上传。

## 在线 Demo

https://yi-nology.github.io/wifi-qr/

## 本地运行

纯静态站点，无需构建：

```bash
cd wifi-qr
python3 -m http.server 8765
# 浏览器打开 http://127.0.0.1:8765/
```

依赖（jQuery、jquery.qrcode）已放在仓库内，可离线使用。

## 使用

1. 填写 **网络名称 SSID** 和 **密码**
2. 选择安全类型（WPA/WPA2/WPA3、WEP、开放网络）
3. 可选：隐藏网络、打印时不显示密码
4. 点击 **生成二维码**（输入时也会自动刷新预览）
5. **下载 PNG** 或 **打印**

手机用系统相机扫码即可加入网络（需 SSID/密码正确且在信号范围内）。

### iPhone 说明

Wi-Fi QR 规范只有 `T:WPA` / `T:WEP` / `T:nopass`，**没有** `T:WPA3`。  
本工具会把 WPA/WPA2/WPA3 都写成 `T:WPA`，由手机与路由器协商实际协议——这是 iPhone 能弹出「加入网络」的正确格式。

## 界面特性

- 编辑感双栏：大标题 Hero + 表单 / 海报预览
- 纸感底色与颗粒纹理，二维码以「可打印海报」呈现
- 字数统计、密码可见性、行内状态、Payload 调试
- 打印样式隐藏界面，只输出海报

## 说明

- 密码仅在浏览器本地生成二维码，不会上传或存储
- 二维码内容格式：`WIFI:S:...;T:...;P:...;;`
- 源码：https://github.com/yi-nology/wifi-qr
