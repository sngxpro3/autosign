<div align="center">

<img src="autosign.png" alt="AutoSign" width="128">

# AutoSign 自动签到合集

**Loon 自动签到脚本总仓库 · 配置一次，全自动签到**

每个脚本独立子目录 · 总一键插件订阅全部 · BoxJs 总订阅

[![Platform](https://img.shields.io/badge/Loon-Plugin-purple?style=for-the-badge)](https://github.com/sngxpro3/autosign)
[![Stars](https://img.shields.io/github/stars/sngxpro3/autosign?style=for-the-badge&color=f59e0b)](https://github.com/sngxpro3/autosign/stargazers)

作者 **少年歌行 pro**

> 📢 **欢迎加入少年歌行 Telegram 频道：[@sngxpost](https://t.me/sngxpost)**
> 频道持续更新 iOS 开源项目、IPA 分享、工具资讯与教程，新签到脚本第一时间发布。
>
> <img src="https://raw.githubusercontent.com/sngxpro3/Getipa/main/tg-channel-qr.png" alt="少年歌行 Telegram 频道二维码 @sngxpost" width="180">

</div>

---

## 📑 脚本目录

| 脚本 | 功能 | 子目录 | 单装插件 |
|---|---|---|---|
| 🎮 游民星空自动签到 | 打开 App 自动捕获存 BoxJs，每天定时重放，无需 MITM | [gamersky](gamersky/) | [gamersky.lpx](https://raw.githubusercontent.com/sngxpro3/autosign/main/gamersky/gamersky.lpx) |
| 🐟 Nbapi 每日签到 | 打开签到页自动捕获登录态，每天定时签到领 5–20 额度 | [nbapi](nbapi/) | [nbapi.lpx](https://raw.githubusercontent.com/sngxpro3/autosign/main/nbapi/nbapi.lpx) |

---

## 📥 总一键订阅（全部脚本）

一键导入（在 iPhone 上点开）：

```
loon://import?plugin=https%3A%2F%2Fraw.githubusercontent.com%2Fsngxpro3%2Fautosign%2Fmain%2Fautosign.lpx
```

或在 Loon「插件」里添加插件链接：

```
https://raw.githubusercontent.com/sngxpro3/autosign/main/autosign.lpx
```

BoxJs 总订阅（可选）：`https://raw.githubusercontent.com/sngxpro3/autosign/main/autosign.boxjs.json`

只想装单个脚本的，按上表点进子目录看用法教学，装子目录里的插件即可。

---

## 🚀 通用使用方式

1. 安装并启用插件（总一键或单个），确保 Loon 的「JS 脚本」总开关开启。
2. 打开一次对应 App 并登录，看到「捕获成功」通知即完成配置。
3. 之后每天自动签到并通知；签到时间可在插件参数里改（cron 表达式）。
4. 登录失效或重放失败时，重新打开一次 App 即可刷新捕获。

---

## 🔐 隐私

各脚本捕获的请求含登录态，只存放在你设备本地的持久化存储里，不上传、不打日志、不进通知。
**不要把 BoxJs 里捕获内容发给任何人。**

---

## 📝 更新日志

- **2026-12-25**：建总仓库 autosign，游民星空自动签到迁入 `gamersky/` 子目录，对外分享改用新地址；根目录提供总一键插件与 BoxJs 总订阅。

---

## ⚠️ 免责声明

本仓库脚本仅供学习交流，使用者自行承担账号与数据风险；请勿用于违反各平台服务条款的用途。
