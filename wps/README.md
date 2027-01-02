# WPS 自动签到

作者：少年歌行 pro｜频道：[@sngxpost](https://t.me/sngxpost)

装上即用：打开 WPS 任务中心/签到页自动捕获登录态，之后每天 **00:10** 自动签到、查积分、有抽奖次数自动抽奖。需要开启 MitM。

## 安装

手动添加插件链接：

```
https://raw.githubusercontent.com/sngxpro3/autosign/main/wps/wps.lpx
```

或安装总一键合集（已包含本脚本）：`https://raw.githubusercontent.com/sngxpro3/autosign/main/autosign.lpx`

## 使用

1. 安装并启用插件，确保 Loon「JS 脚本」与 MitM 总开关开启；新装后重启一次 Loon VPN 加载解密域名。
2. 打开 WPS 任务中心/签到页一次（App 内活动页，或 Safari 打开 personal-act.wps.cn 登录），看到「捕获成功」通知即完成。
3. 之后每天 00:10 自动签到（脚本内含 0–30 秒随机延迟错峰），通知带签到奖励、当前积分与抽奖结果。
4. 登录失效时通知会提醒重开活动页刷新，捕获到新登录态后弹窗「登录态已刷新」。

## 原理

参考在维护的开源脚本 Cat-zaizai/ZaiZaiCat-Checkin（MIT）的任务中心签到实现，改写为 Loon 版：先取 RSA 公钥，本地随机生成 AES 密钥，AES-256-CBC 加密 `{user_id, platform}`，RSA PKCS#1 v1.5 加密 AES 密钥作 token 请求头，POST `personal-bus.wps.cn/sign_in/v1/sign_in`。签名本地现算、不绑设备，捕获 Cookie 后长期自动签到。签到后查积分与抽奖次数，有次数自动抽奖；活动换期时只签到不抽奖，不误报登录失效。

登录态只存本机，不外传。BoxJs 订阅：`https://raw.githubusercontent.com/sngxpro3/autosign/main/wps/wps.boxjs.json`，可开关通知、查看捕获状态（Cookie 含登录态，不要外传）。

Node 版（青龙/呆呆）：`node/wps.js`，环境变量 `WPS_COOKIE`。
