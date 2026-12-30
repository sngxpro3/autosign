# 一汽大众每日签到

作者：少年歌行 pro｜频道：https://t.me/sngxpost

装插件后打开一汽大众签到页点一次签到捕获登录态，之后每天 00:10 自动签到（0-30 秒随机延迟）。

- [一键导入](https://sngxpro3.github.io/autosign/?p=fawvw-checkin)
- 插件：`https://raw.githubusercontent.com/sngxpro3/autosign/main/fawvw-checkin/fawvw-checkin.lpx`
- BoxJs：`https://raw.githubusercontent.com/sngxpro3/autosign/main/fawvw-checkin/fawvw-checkin.boxjs.json`

注意：接口签名 `x-fawvw-sign` 为 App native HMAC 且绑定 nonce 防重放（2026-12-31 实测：原样重放报 nonce 重复，换 nonce 报 sign 无效）。捕获重放无法长期保活，签名算法未逆出前自动签到不可靠。
