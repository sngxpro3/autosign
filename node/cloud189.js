/*
天翼云盘自动签到（Node 版 · 青龙面板 / 呆呆面板通用）
作者：少年歌行 pro｜频道：@sngxpost（https://t.me/sngxpost）

拉取方式：
  青龙：订阅管理添加仓库 https://github.com/sngxpro3/autosign.git，
        白名单填 node，定时 10 0 * * *；或脚本管理新建文件粘贴本文件内容。
  呆呆：脚本管理新建 JS 脚本粘贴本文件内容，定时 10 0 * * *。
  直链下载：https://raw.githubusercontent.com/sngxpro3/autosign/main/node/cloud189.js

填写说明：
  环境变量 CLOUD189_REFRESH_TOKEN = 天翼云盘 refreshToken（长期凭证，自动续期签到）。
  获取方法：扫码登录工具（如 fadetube/cloud189-checkin 的 login 命令）扫码后
  从授权文件复制 refreshToken；或 Loon 版保活捕获成功后在 BoxJs 复制
  cloud189_refresh_token。含登录态，不要外传。续期接口限流会自动重试。
  
  多账号：环境变量值用 & 或换行分隔多段 JSON，逐个执行。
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
function accounts(envName) {
  const raw = process.env[envName] || "";
  return raw.split(/\n|&(?=\{)/).map(s => s.trim()).filter(Boolean).map(s => JSON.parse(s));
}

(async () => {
  await new Promise(r=>setTimeout(r,Math.floor(Math.random()*30000))); // 随机延迟0-30秒错峰
  const tokens = (process.env.CLOUD189_REFRESH_TOKEN || "").split(/\n|&/).map(s=>s.trim()).filter(Boolean);
  if (!tokens.length) return console.log("未填写环境变量 CLOUD189_REFRESH_TOKEN");
  for (const rt of tokens) {
    let access = "";
    for (let i = 0; i < 20 && !access; i++) {
      const rr = await request("GET", "https://open.e.189.cn/api/oauth2/refreshToken.do?clientId=8025431004&grantType=refresh_token&format=json&refreshToken=" + encodeURIComponent(rt), {}, "");
      try { const o = JSON.parse(rr.data); if (o.accessToken) access = o.accessToken; } catch (e) {}
      if (!access) await new Promise(r=>setTimeout(r,3000));
    }
    if (!access) { console.log("续期失败（限流或凭证失效，重新扫码获取）"); continue; }
    const sr = await request("GET", "https://api.cloud.189.cn/getSessionForPC.action?appId=8025431004&clientType=TELEPC&version=6.2&channelId=web_cloud.189.cn&accessToken=" + encodeURIComponent(access), {}, "");
    const sm = sr.data.match(/<sessionKey>([^<]+)<\/sessionKey>/);
    if (!sm) { console.log("换取 sessionKey 失败"); continue; }
    const r = await request("GET", "https://cloud.189.cn/api/portal/mkt/userSign.action?clientType=TELEANDROID&version=9.0.6&model=KB2000&sessionKey=" + encodeURIComponent(sm[1]), {}, "");
    let result=(r.data.match(/<result>(-?\d+)<\/result>/)||[])[1];
    let tip=(r.data.match(/<resultTip>([^<]*)<\/resultTip>/)||[])[1]||"";
    try { const o=JSON.parse(r.data); if (typeof o.isSign!=="undefined"){ result=o.isSign?"-1":"1"; if(o.netdiskBonus) tip="奖励 "+o.netdiskBonus+" MB"; } } catch(e){}
    if (r.status===200 && result==="1") console.log("签到成功，"+tip);
    else if (r.status===200 && result==="-1") console.log("今日已签到（"+tip+"）");
    else console.log("签到失败 HTTP "+r.status+" "+r.data.slice(0,150)+"（登录态可能失效，重新捕获填写）");
  }
})();
