# 阿里云盘自动签到

打开签到页领取一次自动捕获请求，每天 **00:10** 自动签到领奖。

- 作者：少年歌行 pro
- 频道：[@sngxpost](https://t.me/sngxpost)
- 需要开启 MitM（插件已声明 `member.aliyundrive.com, member.alipan.com`）
- 签到时间可在插件参数中修改（cron 表达式）

## 单独安装

```
https://raw.githubusercontent.com/sngxpro3/autosign/main/aliyun/aliyun.lpx
```

BoxJs 订阅：

```
https://raw.githubusercontent.com/sngxpro3/autosign/main/aliyun/aliyun.boxjs.json
```

## 使用方法

1. 安装并启用插件，确保 Loon 的「JS 脚本」与 MitM 总开关开启；新装插件后重启一次 Loon VPN 让解密域名加载。
2. 打开阿里云盘签到页领取一次奖励，看到「捕获成功」即完成。
3. 之后每天 00:10 自动签到，结果通知推送（可在 BoxJs 关闭）。
4. 登录失效时重开签到页刷新，刷新成功会弹窗确认。

捕获的登录态只保存在本地，不要外传。

## 参考上游

签到保底与容量查询的流程参考了仍在维护的开源项目：

- [smallfawn/QLScriptPublic](https://github.com/smallfawn/QLScriptPublic) 的 `daily/aliyunpan.py`
- [lzwme/ql-scripts](https://github.com/lzwme/ql-scripts) 的 `ql_alipan_signin.ts`（签到保底、奖励手动领取的取舍）

仅参考接口与流程，代码为独立实现；通知与判定只用接口真实响应字段。
