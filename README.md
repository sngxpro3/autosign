<div align="center">

<img src="autosign.png" alt="AutoSign" width="128">

# AutoSign 自动签到合集

**Loon 自动签到脚本总仓库 · 配置一次，全自动签到**

打开 App 自动捕获登录态 · 每天定时重放签到 · 结果通知 · BoxJs 可视化设置

[![Platform](https://img.shields.io/badge/Loon-Plugin-purple?style=for-the-badge)](https://github.com/sngxpro3/autosign)
[![Scripts](https://img.shields.io/badge/Scripts-6-orange?style=for-the-badge)](https://github.com/sngxpro3/autosign)
[![Stars](https://img.shields.io/github/stars/sngxpro3/autosign?style=for-the-badge&color=f59e0b)](https://github.com/sngxpro3/autosign/stargazers)

作者 **少年歌行 pro** · 开发者 **公众号少年歌行pro**

> 📢 **欢迎加入少年歌行 Telegram 频道：[@sngxpost](https://t.me/sngxpost)**
> 频道持续更新 iOS 开源项目、IPA 分享、Loon 插件脚本、工具资讯与教程，新签到脚本与更新第一时间发布。
>
> <img src="https://raw.githubusercontent.com/sngxpro3/Getipa/main/tg-channel-qr.png" alt="少年歌行 Telegram 频道二维码 @sngxpost" width="180">

</div>

---

## 📑 目录

- [✨ 功能](#-功能)
- [📋 脚本目录](#-脚本目录)
- [📥 总一键订阅（全部脚本）](#-总一键订阅全部脚本)
- [🎮 分脚本单独安装](#-分脚本单独安装)
- [🚀 通用使用方式](#-通用使用方式)
- [📦 BoxJs 设置教程](#-boxjs-设置教程)
- [🔐 隐私](#-隐私)
- [📝 更新日志](#-更新日志)
- [⚠️ 免责声明](#️-免责声明)

---

## ✨ 功能

> 📦 **配置一次，全自动签到**
> 自动捕获 · 定时重放 · 结果通知 · 登录失效重开 App 即刷新

| | 功能 | 一句话 |
|---|---|---|
| 🎯 | **自动捕获** | 打开对应 App / 网页即捕获签到请求，存入本地持久化 |
| ⏰ | **定时签到** | 每天自动执行，签到时间可在插件参数里改 cron |
| 🔔 | **结果通知** | 签到成功 / 今日已签到 / 失败原因，一眼看清 |
| 📦 | **BoxJs 设置** | 通知开关、捕获状态、上次结果可视化查看 |
| 🔄 | **自动刷新** | 白天打开 App 自动更新捕获，登录失效重开一次即可 |
| 🧩 | **两种装法** | 总一键订阅全部，或按子目录单独安装单个脚本 |

---

## 📋 脚本目录

| 脚本 | 功能 | 默认时间 | MITM | 子目录 |
|---|---|---|---|---|
| 🎮 游民星空自动签到 | 打开 App 自动捕获，每天定时重放签到 | 00:10 | 无需 | [gamersky](gamersky/) |
| 🐟 Nbapi 每日签到 | 打开签到页自动捕获登录态，每天领 5–20 额度 | 00:10 | 需要 | [nbapi](nbapi/) |
| ☁️ 天翼云盘自动签到 | 打开签到页自动捕获，每天签到领空间 | 00:10 | 需要 | [cloud189](cloud189/) |
| 🐿️ 夸克网盘签到+天天抽大奖 | 签到与抽大奖合并，先签到再抽奖 | 00:10 | 需要 | [quark](quark/) |
| 📱 移动云盘自动签到 | 打开签到页自动捕获，每天自动签到 | 00:10 | 需要 | [caiyun](caiyun/) |
| 🗂️ 阿里云盘自动签到 | 打开签到页领取一次捕获，每天签到保底、奖励待领提醒 | 00:10 | 需要 | [aliyun](aliyun/) |
| 📝 WPS 自动签到 | 打开任务中心捕获，每天签到+查积分+自动抽奖 | 00:10 | 需要 | [wps](wps/) |

> 七个脚本统一每天 **00:10** 触发，脚本内含 0–30 秒随机延迟错峰；登录失效时会通知打开 App 刷新捕获，重新捕获后弹窗确认。

---

## 📥 总一键订阅（全部脚本）

在 iPhone 上点下面按钮，一键拉起 Loon 导入全部脚本：

[![一键导入 Loon](https://img.shields.io/badge/一键导入-Loon-purple?style=for-the-badge)](https://sngxpro3.github.io/autosign/?p=autosign)

👉 [总一键（全部脚本）一键导入跳转页](https://sngxpro3.github.io/autosign/?p=autosign)

按钮会先打开跳转页再自动拉起 Loon；如果没反应，复制下面链接到 Safari 打开，或在 Loon「插件」里手动添加：

```
loon://import?plugin=https%3A%2F%2Fraw.githubusercontent.com%2Fsngxpro3%2Fautosign%2Fmain%2Fautosign.lpx
```

```
https://raw.githubusercontent.com/sngxpro3/autosign/main/autosign.lpx
```

---

## 🎮 分脚本单独安装

只想装单个脚本的，不用装总一键，按下面对应脚本一键导入即可；每个子目录里也有独立的用法教学 README。

### 🎮 游民星空自动签到

打开游民星空 App 自动捕获签到请求，每天 **00:10** 定时重放；接口为 http 明文，**无需 MITM、不装证书**。详细教学见 [gamersky/README.md](gamersky/README.md)。

[![一键导入 Loon](https://img.shields.io/badge/一键导入-Loon-purple?style=for-the-badge)](https://sngxpro3.github.io/autosign/?p=gamersky)

👉 [游民星空单独安装一键导入跳转页](https://sngxpro3.github.io/autosign/?p=gamersky)

```
loon://import?plugin=https%3A%2F%2Fraw.githubusercontent.com%2Fsngxpro3%2Fautosign%2Fmain%2Fgamersky%2Fgamersky.lpx
```

手动添加插件链接：

```
https://raw.githubusercontent.com/sngxpro3/autosign/main/gamersky/gamersky.lpx
```

### 🐟 Nbapi 每日签到

公益 API 站点 [nbapi.moyuhut.top](https://nbapi.moyuhut.top) 每日签到，每天 **00:10** 自动领取 5–20 额度；**需要开启 MitM**（插件已声明解密域名）。详细教学见 [nbapi/README.md](nbapi/README.md)。

[![一键导入 Loon](https://img.shields.io/badge/一键导入-Loon-purple?style=for-the-badge)](https://sngxpro3.github.io/autosign/?p=nbapi)

👉 [Nbapi 单独安装一键导入跳转页](https://sngxpro3.github.io/autosign/?p=nbapi)

```
loon://import?plugin=https%3A%2F%2Fraw.githubusercontent.com%2Fsngxpro3%2Fautosign%2Fmain%2Fnbapi%2Fnbapi.lpx
```

手动添加插件链接：

```
https://raw.githubusercontent.com/sngxpro3/autosign/main/nbapi/nbapi.lpx
```

### ☁️ 天翼云盘自动签到

打开天翼云盘签到页自动捕获，每天 **00:10** 签到领空间；**需要开启 MitM**。详细教学见 [cloud189/README.md](cloud189/README.md)。

手动添加插件链接：

```
https://raw.githubusercontent.com/sngxpro3/autosign/main/cloud189/cloud189.lpx
```

### 🐿️ 夸克网盘签到+天天抽大奖

签到与天天抽大奖合并为一个多功能脚本，每天 **00:10** 先签到再抽奖；**需要开启 MitM**，首次需手动签到、抽奖各一次完成捕获。详细教学见 [quark/README.md](quark/README.md)。

手动添加插件链接：

```
https://raw.githubusercontent.com/sngxpro3/autosign/main/quark/quark.lpx
```

### 📱 移动云盘自动签到

打开移动云盘签到页自动捕获，每天 **00:10** 自动签到；**需要开启 MitM**。详细教学见 [caiyun/README.md](caiyun/README.md)。

手动添加插件链接：

```
https://raw.githubusercontent.com/sngxpro3/autosign/main/caiyun/caiyun.lpx
```

### 🗂️ 阿里云盘自动签到

打开阿里云盘签到页领取一次完成捕获，每天 **00:10** 自动签到领奖；**需要开启 MitM**。详细教学见 [aliyun/README.md](aliyun/README.md)。

手动添加插件链接：

```
https://raw.githubusercontent.com/sngxpro3/autosign/main/aliyun/aliyun.lpx
```

### 📝 WPS 自动签到

打开 WPS 任务中心/签到页一次完成捕获，每天 **00:10** 自动签到、查积分、有抽奖次数自动抽奖；**需要开启 MitM**。详细教学见 [wps/README.md](wps/README.md)。

手动添加插件链接：

```
https://raw.githubusercontent.com/sngxpro3/autosign/main/wps/wps.lpx
```

---

## 🚀 通用使用方式

1. 安装并启用插件（总一键或单个），确保 Loon 的「JS 脚本」总开关开启；除游民星空外其余脚本还需开启 MitM 总开关，新装插件后重启一次 Loon VPN 加载解密域名。
2. 打开一次对应 App / 签到页并登录，看到「捕获成功」通知即完成配置。
3. 之后每天自动签到并通知；签到时间可在插件详情参数里改，填 cron 表达式（如 `0 8 * * *` 为每天 08:00）。
4. 登录失效或重放失败时，重新打开一次 App / 签到页即可刷新捕获。

---

## 📦 BoxJs 设置教程

BoxJs 是可选的，不装也能正常签到；装了可以可视化开关通知、查看捕获状态和上次签到结果。

### 1. 先装 BoxJs 本体

BoxJs 需要先在 Loon 里安装 BoxJs 插件并开启 MitM（解密 `boxjs.com`），已有 BoxJs 的跳过这步。插件与教程见 BoxJs 官方仓库 [chavyleung/scripts](https://github.com/chavyleung/scripts)。

### 2. 添加本仓库订阅

1. 在 iPhone 浏览器打开 [boxjs.com](https://boxjs.com)（需 Loon 正在运行）。
2. 点右上角「添加订阅」，粘贴总订阅链接（二选一，总订阅含全部脚本）：

```
https://raw.githubusercontent.com/sngxpro3/autosign/main/autosign.boxjs.json
```

只装单个脚本的也可以加对应子订阅：

| 脚本 | BoxJs 子订阅 |
|---|---|
| 🎮 游民星空 | `https://raw.githubusercontent.com/sngxpro3/autosign/main/gamersky/gamersky.boxjs.json` |
| 🐟 Nbapi | `https://raw.githubusercontent.com/sngxpro3/autosign/main/nbapi/nbapi.boxjs.json` |
| ☁️ 天翼云盘 | `https://raw.githubusercontent.com/sngxpro3/autosign/main/cloud189/cloud189.boxjs.json` |
| 🐿️ 夸克 | `https://raw.githubusercontent.com/sngxpro3/autosign/main/quark/quark.boxjs.json` |
| 📱 移动云盘 | `https://raw.githubusercontent.com/sngxpro3/autosign/main/caiyun/caiyun.boxjs.json` |
| 🗂️ 阿里云盘 | `https://raw.githubusercontent.com/sngxpro3/autosign/main/aliyun/aliyun.boxjs.json` |
| 📝 WPS | `https://raw.githubusercontent.com/sngxpro3/autosign/main/wps/wps.boxjs.json` |

3. 保存后回到 BoxJs 首页，就能看到七个脚本的应用卡片。

### 3. 常用设置

| 设置项 | 说明 |
|---|---|
| 签到通知（`gamersky_notify` / `moyuhut_notify`） | 是否发送签到结果通知，默认开 |
| 签到请求 / 登录态（自动捕获） | 由脚本自动写入，**无需手填、不要修改、不要外传** |
| 上次签到结果（`moyuhut_last_result`） | Nbapi 最近一次签到的时间、状态码与响应体，只读查看 |

> ⚠️ 捕获字段含登录态（Cookie 等），只存在你设备本地。**不要把 BoxJs 里捕获内容发给任何人。**

---

## 🔐 隐私

各脚本捕获的请求含登录态，只存放在你设备本地的持久化存储里，不上传、不打日志、不进通知。
**不要把 BoxJs 里捕获内容发给任何人。**

---

## 📝 更新日志

- **2026-12-27**：新增天翼云盘、夸克签到+天天抽大奖、移动云盘、阿里云盘四个脚本，六脚本统一每天 00:10 加随机延迟错峰，总一键插件、BoxJs 总订阅与本索引同步补齐。
- **2026-12-26**：README 参照 Getipa 美化格式重写：频道介绍、分脚本单独安装与一键拉起 Loon、BoxJs 设置教程。
- **2026-12-25**：建总仓库 autosign，游民星空自动签到迁入 `gamersky/` 子目录，Nbapi 每日签到迁入 `nbapi/` 子目录；根目录提供总一键插件与 BoxJs 总订阅。

---

## ⚠️ 免责声明

本仓库脚本仅供学习交流，使用者自行承担账号与数据风险；请勿用于违反各平台服务条款的用途。


## 参考上游

部分脚本的接口与流程参考了仍在维护的开源项目，仅参考思路、代码独立实现，各脚本目录 README 内有具体说明：

- [smallfawn/QLScriptPublic](https://github.com/smallfawn/QLScriptPublic)（移动云盘 ydyp、夸克、阿里云盘）
- [Cat-zaizai/ZaiZaiCat-Checkin](https://github.com/Cat-zaizai/ZaiZaiCat-Checkin)（WPS）
- [lzwme/ql-scripts](https://github.com/lzwme/ql-scripts)（阿里云盘签到保底取舍）
