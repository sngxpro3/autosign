# 夸克网盘天天抽大奖

打开活动页点一次抽奖自动捕获请求，每天 **00:08** 自动抽大奖。

- 作者：少年歌行 pro
- 频道：[@sngxpost](https://t.me/sngxpost)
- 需要开启 MitM（插件已声明 `coral2.quark.cn`）
- 抽奖时间可在插件参数中修改（cron 表达式）

## 单独安装

```
https://raw.githubusercontent.com/sngxpro3/autosign/main/quark/quark.lpx
```

BoxJs 订阅：

```
https://raw.githubusercontent.com/sngxpro3/autosign/main/quark/quark.boxjs.json
```

## 使用方法

1. 安装并启用插件，确保 Loon 的「JS 脚本」与 MitM 总开关开启。
2. 打开夸克网盘「天天抽大奖」活动页点一次抽奖，看到「捕获成功」即完成。
3. 之后每天 00:08 自动抽奖，结果通知推送（可在 BoxJs 关闭）。
4. 登录失效时重开活动页点抽奖刷新，刷新成功会弹窗确认。

捕获的登录态只保存在本地，不要外传。

## 参考上游

签到预检（growth/info）与参数化请求（kps/sign/vcode）的流程参考了仍在维护的开源项目：

- [smallfawn/QLScriptPublic](https://github.com/smallfawn/QLScriptPublic) 的 `daily/quark.py`（作者 BNDou）

仅参考接口与流程，代码为独立实现；通知与判定只用接口真实响应字段。
