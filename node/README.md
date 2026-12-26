# Node 版签到脚本（青龙面板 / 呆呆面板）

作者：少年歌行 pro｜频道：[@sngxpost](https://t.me/sngxpost)

本目录是 autosign 各签到脚本的 Node 版，青龙面板与呆呆面板通用。
手机端 Loon 版负责捕获登录态，Node 版在服务器定时重放。

## 拉取方式

### 青龙面板
1. 订阅管理 → 新建订阅：仓库 `https://github.com/sngxpro3/autosign.git`，白名单填 `node`，定时规则自定（如每天拉一次）。
2. 拉取后在定时任务里找到对应脚本，定时设 `10 0 * * *`（每天 00:10，与手机版统一）。
3. 也可以脚本管理新建文件，直接粘贴单个脚本内容；直链格式：
   `https://raw.githubusercontent.com/sngxpro3/autosign/main/node/<脚本名>.js`

### 呆呆面板
1. 脚本管理新建 JS 脚本，粘贴单个脚本内容（或用面板的仓库拉取功能指向本仓库 `node` 目录）。
2. 定时设 `10 0 * * *`。

## 填写说明（环境变量）

每个脚本读一个环境变量，值是手机 Loon 版捕获的请求 JSON 整段粘贴：

| 脚本 | 环境变量 | BoxJs 捕获字段 |
|---|---|---|
| gamersky.js 游民星空 | `GAMERSKY_CHECKIN_REQ` | `gamersky_checkin_req` |
| nbapi.js Nbapi | `NBAPI_CHECKIN_REQ` | `moyuhut_checkin_req` |
| cloud189.js 天翼云盘 | `CLOUD189_CHECKIN_REQ` | `cloud189_checkin_req` |
| quark.js 夸克抽大奖 | `QUARK_LOTTERY_REQ` | `quark_lottery_req` |
| caiyun.js 移动云盘 | `CAIYUN_CHECKIN_REQ`（可选 `CAIYUN_CODE_REQ`） | `caiyun_checkin_req` |
| aliyun.js 阿里云盘 | `ALIYUN_CHECKIN_REQ`（组合 JSON，见脚本头注释） | `aliyun_signin_reward_req` 等 |

获取捕获值：Loon 装同名插件打开 App/签到页捕获成功后，在 BoxJs 对应应用里复制捕获字段的值，粘贴到面板环境变量。含登录态，不要外传、不要提交到公开仓库。

多账号：环境变量值用 `&` 或换行分隔多段 JSON，脚本逐个执行。

失效处理：日志出现 401/失效提示时，重新打开 App 捕获，再更新环境变量（Nbapi Token 寿命短，尤其注意）。

通知：脚本输出到面板日志；需要推送时用面板自带的通知渠道绑定任务。
