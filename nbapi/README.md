# Nbapi 每日签到

站点 https://nbapi.moyuhut.top 每日签到：每天一次，随机获得 5–20 额度，实时计入余额。

作者 **少年歌行 pro**
作者频道：[@sngxpost](https://t.me/sngxpost)

## 原理

打开签到页时网页请求 `GET /api/v1/user/daily-checkin` 查状态，点签到时 `POST /api/v1/user/daily-checkin/claim` 领取。本脚本在打开签到页时自动保存请求头（含登录态）到 BoxJs，之后每天定时重放 claim 并通知结果，上次响应体也存 BoxJs 可查。

## 使用

1. Loon 添加插件：`https://raw.githubusercontent.com/sngxpro3/autosign/main/nbapi/nbapi.lpx`（或装根目录总一键插件）
2. 确保 MitM 与 JS 脚本总开关开启（插件已声明 `nbapi.moyuhut.top` 解密域名）
3. 打开一次签到页并登录，看到「捕获成功」通知即完成
4. 之后每天 00:06 自动签到；时间可在插件参数改。登录失效时重新打开签到页刷新捕获

BoxJs 订阅（可选）：`https://raw.githubusercontent.com/sngxpro3/autosign/main/nbapi/nbapi.boxjs.json`
