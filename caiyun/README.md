# 移动云盘自动签到

打开签到页自动捕获签到请求，每天 **00:09** 自动签到。

- 作者：少年歌行 pro
- 频道：[@sngxpost](https://t.me/sngxpost)
- 需要开启 MitM（插件已声明 `m.mcloud.139.com`）
- 签到时间可在插件参数中修改（cron 表达式）

## 单独安装

```
https://raw.githubusercontent.com/sngxpro3/autosign/main/caiyun/caiyun.lpx
```

BoxJs 订阅：

```
https://raw.githubusercontent.com/sngxpro3/autosign/main/caiyun/caiyun.boxjs.json
```

## 使用方法

1. 安装并启用插件，确保 Loon 的「JS 脚本」与 MitM 总开关开启。
2. 打开移动云盘签到页，看到「捕获成功」即完成。
3. 之后每天 00:09 自动签到，结果通知推送（可在 BoxJs 关闭）。
4. 登录失效时重开签到页刷新，刷新成功会弹窗确认。

捕获的登录态只保存在本地，不要外传。
