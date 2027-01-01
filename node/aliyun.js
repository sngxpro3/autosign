/*
阿里云盘自动签到（Node 版 · 青龙面板 / 呆呆面板通用，签到保底 + 手动领奖）
作者：少年歌行 pro｜频道：@sngxpost（https://t.me/sngxpost）

原理（2027-01-02 实测）：领奖接口被 x-signature-v2 签名门槛挡住，
捕获签名约一天过期，公开维护脚本同样放弃自动领奖；
签到列表只带 Bearer 长期可通，故本脚本每天续期 + 签到保底，
并报告待手动领取的奖励，打开阿里云盘签到页点领取即可。

拉取方式：
  青龙：订阅管理添加仓库 https://github.com/sngxpro3/autosign.git，
        白名单填 node，定时 10 0 * * *；或脚本管理新建文件粘贴本文件内容。
  呆呆：脚本管理新建 JS 脚本粘贴本文件内容，定时 10 0 * * *。
  直链下载：https://raw.githubusercontent.com/sngxpro3/autosign/main/node/aliyun.js

填写说明：
  环境变量 ALIYUN_REFRESH_TOKEN = 阿里云盘 refresh_token。
  获取方法：网页版登录后控制台执行
  JSON.parse(localStorage.getItem("token")).refresh_token 复制；
  或 Loon 版插件捕获后在 BoxJs 复制 aliyun_refresh_token。含登录态，不要外传。
  多账号：环境变量值用 & 或换行分隔多个 refresh_token，逐个执行。
  注意：refresh_token 每次运行会轮换，脚本日志会打印新值，
  面板环境变量需同步更新为新值，否则下次续期失败。
*/
const https = require("https");
const http = require("http");
function request(method, url, headers, body) {
  return new Promise((resolve) => {
    const u = new URL(url);
    const lib = u.protocol === "http:" ? http : https;
    const req = lib.request(u, { method, headers }, (res) => {
      let d = ""; res.on("data", (c) => d += c);
      res.on("end", () => resolve({ status: res.statusCode, data: d }));
    });
    req.on("error", (e) => resolve({ err: String(e), status: 0, data: "" }));
    if (body) req.write(body);
    req.end();
  });
}
async function postJson(url, headers, obj) {
  const r = await request("POST", url, Object.assign({ "Content-Type": "application/json" }, headers), JSON.stringify(obj));
  let o = null; try { o = JSON.parse(r.data); } catch (e) {}
  return { status: r.status, err: r.err, o };
}

(async () => {
  await new Promise(r=>setTimeout(r,Math.floor(Math.random()*30000))); // 随机延迟0-30秒错峰
  const tokens = (process.env.ALIYUN_REFRESH_TOKEN || "").split(/&|\n/).map(s => s.trim()).filter(Boolean);
  if (!tokens.length) return console.log("未填写环境变量 ALIYUN_REFRESH_TOKEN");
  for (const rt of tokens) {
    const tr = await postJson("https://auth.alipan.com/v2/account/token", {}, { grant_type: "refresh_token", refresh_token: rt });
    if (!tr.o || !tr.o.access_token) { console.log("续期失败 HTTP " + tr.status + "（refresh_token 可能失效，重新获取填写）"); continue; }
    if (tr.o.refresh_token && tr.o.refresh_token !== rt) console.log("refresh_token 已轮换，请更新环境变量为：" + tr.o.refresh_token);
    const H = { "Authorization": "Bearer " + tr.o.access_token };
    const sr = await postJson("https://member.aliyundrive.com/v1/activity/sign_in_list", H, { isReward: false });
    if (!sr.o || sr.o.success !== true || !sr.o.result) { console.log("签到异常 HTTP " + sr.status); continue; }
    const count = parseInt(sr.o.result.signInCount, 10) || 0;
    const lr = await postJson("https://member.alipan.com/v2/activity/sign_in_list", H, {});
    const infos = lr.o && lr.o.result && lr.o.result.signInInfos;
    if (!infos || !infos.length) { console.log("签到成功，本月已签 " + count + " 天（奖励状态查询失败）"); continue; }
    const today = infos.find(it => parseInt(it.day, 10) === count) || infos[0];
    const daily = (today.rewards || []).filter(r => r.type === "dailySignIn");
    const pending = [];
    infos.filter(it => it.status === "normal").forEach(it => (it.rewards || []).forEach(r => {
      if (r.status === "finished" && r.name) pending.push("第" + it.day + "天 " + r.name);
    }));
    if (daily.length && daily.every(r => r.status === "verification"))
      console.log("签到成功，本月已签 " + count + " 天，今日奖励已领取：" + daily.map(r => r.name).join("、"));
    else
      console.log("签到成功，本月已签 " + count + " 天，奖励待手动领取（打开阿里云盘签到页点领取）" +
        (pending.length ? "，待领取：" + pending.join("；") : ""));
  }
})();
