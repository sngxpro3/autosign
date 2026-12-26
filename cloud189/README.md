# 天翼云盘自动签到

打开天翼云盘签到页自动捕获签到请求，每天 **00:07** 自动重放签到领取空间。

- 作者：少年歌行 pro
- 频道：[@sngxpost](https://t.me/sngxpost)
- 需要开启 MitM（插件已声明 `api.cloud.189.cn`）
- 签到时间可在插件参数中修改（cron 表达式）

## 单独安装

插件地址（Loon 配置 → 插件 → 添加插件，粘贴）：

```
https://raw.githubusercontent.com/sngxpro3/autosign/main/cloud189/cloud189.lpx
```

BoxJs 订阅：

```
https://raw.githubusercontent.com/sngxpro3/autosign/main/cloud189/cloud189.boxjs.json
```

## 使用方法

1. 安装并启用插件，确保 Loon 的「JS 脚本」与 MitM 总开关开启。
2. 打开一次天翼云盘签到页，看到「捕获成功」通知即完成配置。
3. 之后每天 00:07 自动签到，结果通过通知推送（可在 BoxJs 关闭）。
4. 若提示登录失效，重新打开签到页刷新捕获即可。

捕获的登录态只保存在本地 BoxJs，不要外传。
