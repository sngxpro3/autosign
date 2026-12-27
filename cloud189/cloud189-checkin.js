/*
天翼云盘自动签到（双模式：http-request 捕获 + cron 重放，Env 跨平台）
作者：少年歌行 pro｜频道：@sngxpost（https://t.me/sngxpost）

原理（2026-12-27 Loon MCP 实抓）：打开天翼云盘签到页自动 GET
https://api.cloud.189.cn/mkt/userSign.action，响应 XML：
result=1 签到成功（resultTip 如「获得39M空间」），result=-1 今日已签到。
本脚本捕获完整请求头（含登录态）存本地，cron 定时重放并解析 XML 判定。
接口为 https，需 MITM 声明 api.cloud.189.cn。登录态只存本地，不打日志、不进通知。
失效流程（全脚本统一规范）：签到判定登录失效时记失效标记并通知开 App 刷新；
下次捕获到新登录态时弹窗「登录态已刷新」并清标记；平时刷新静默。

[Loon]
[Script]
http-request ^https://api\.cloud\.189\.cn/mkt/userSign\.action script-path=cloud189-checkin.js, timeout=10, tag=天翼云盘获取签到请求
cron "7 0 * * *" script-path=cloud189-checkin.js, timeout=60, tag=天翼云盘签到
[MITM]
hostname = api.cloud.189.cn

[Quantumult X]
[rewrite_local]
^https://api\.cloud\.189\.cn/mkt/userSign\.action url script-request-header cloud189-checkin.js
[task_local]
7 0 * * * cloud189-checkin.js, tag=天翼云盘签到, enabled=true
[mitm]
hostname = api.cloud.189.cn

[Surge]
[Script]
天翼云盘获取签到请求 = type=http-request, pattern=^https://api\.cloud\.189\.cn/mkt/userSign\.action, script-path=cloud189-checkin.js
天翼云盘签到 = type=cron, cronexp=7 0 * * *, wake-system=1, timeout=60, script-path=cloud189-checkin.js
[MITM]
hostname = api.cloud.189.cn

使用方法：装好插件并开启 MitM 后打开一次天翼云盘签到页，看到「捕获成功」即完成；
之后每天 00:07 自动签到。登录失效时重新打开签到页刷新捕获。
BoxJs：cloud189.boxjs.json（key 与 cloud189_checkin_req / cloud189_notify 对齐）
*/

const $ = new Env("天翼云盘签到");
const REQ_KEY = "cloud189_checkin_req";
const NOTIFY_KEY = "cloud189_notify";
const RESULT_KEY = "cloud189_last_result";
const EXPIRED_KEY = "cloud189_token_expired";
const REFRESH_KEY = "cloud189_refresh_token";
const notifyMsgs = [];

!(async () => {
  if (typeof $response !== "undefined" && $response && $request && /refreshToken|oauth2/.test($request.url)) { getRefresh(); return; }
  if (typeof $request !== "undefined" && $request && $request.url) {
    getRequest();
    return;
  }
  await new Promise(r=>setTimeout(r,Math.floor(Math.random()*30000))); // 随机延迟0-30秒错峰
  await signIn();
  if (notifyMsgs.length && notifyEnabled()) $.msg($.name, "", notifyMsgs.join("\n"));
})().catch((e) => $.logErr(e)).finally(() => $.done());

function httpReq(method, url, headers, body) {
  return new Promise((resolve) => {
    const opt = { url, headers: headers || {} };
    if (body) opt.body = body;
    $httpClient[method.toLowerCase()](opt, (err, resp, data) => resolve({ err, status: resp ? resp.status : 0, data: String(data || "") }));
  });
}
async function authorize() {
  // 首次授权：申请登录链接，弹通知点开跳 App 确认，轮询自动保存 refreshToken
  const ret = "https://m.cloud.189.cn/zhuanti/2020/loginErrorPc/index.html";
  const page = await httpReq("GET", "https://cloud.189.cn/api/portal/unifyLoginForPC.action?appId=8025431004&clientType=TELEPC&returnURL=" + encodeURIComponent(ret) + "&timeStamp=" + Date.now());
  const pick = (re) => (page.data.match(re) || [])[1] || "";
  const lt = pick(/lt = "(.+?)"/), paramId = pick(/paramId = "(.+?)"/), reqId = pick(/reqId = "(.+?)"/);
  const gu = await httpReq("POST", "https://open.e.189.cn/api/logbox/oauth2/getUUID.do", { Referer: "https://open.e.189.cn", "Content-Type": "application/x-www-form-urlencoded" }, "appId=8025431004");
  let o = {}; try { o = JSON.parse(gu.data); } catch (e) {}
  if (!o.uuid) { notifyMsgs.push("申请授权链接失败，请稍后手动运行脚本重试"); return false; }
  if (typeof $notification !== "undefined") $notification.post($.name, "首次授权：点开确认登录", "点开本通知，在天翼云盘 App 内确认登录，脚本会自动保存凭证并签到", { openUrl: o.uuid });
  else $.msg($.name, "首次授权", "请打开链接确认登录：" + o.uuid);
  const deadline = Date.now() + 110000;
  while (Date.now() < deadline) {
    const now = new Date();
    const pad = (n, l) => String(n).padStart(l || 2, "0");
    const ds = now.getFullYear() + "-" + pad(now.getMonth() + 1) + "-" + pad(now.getDate()) + pad(now.getHours()) + ":" + pad(now.getMinutes()) + ":" + pad(now.getSeconds()) + "." + pad(now.getMilliseconds(), 3);
    const body = "appId=8025431004&clientType=TELEPC&returnUrl=" + encodeURIComponent(ret) + "&paramId=" + encodeURIComponent(paramId) + "&uuid=" + encodeURIComponent(o.uuid) + "&encryuuid=" + encodeURIComponent(o.encryuuid || "") + "&date=" + encodeURIComponent(ds) + "&timeStamp=" + Date.now();
    const pr = await httpReq("POST", "https://open.e.189.cn/api/logbox/oauth2/qrcodeLoginState.do", { Referer: "https://open.e.189.cn", Reqid: reqId, lt, "Content-Type": "application/x-www-form-urlencoded" }, body);
    let po = {}; try { po = JSON.parse(pr.data); } catch (e) {}
    if (po.status === 0 && po.redirectUrl) {
      const sr = await httpReq("GET", "https://api.cloud.189.cn/getSessionForPC.action?appId=8025431004&clientType=TELEPC&version=6.2&channelId=web_cloud.189.cn&redirectURL=" + encodeURIComponent(po.redirectUrl));
      const m = sr.data.match(/<refreshToken>([^<]+)<\/refreshToken>/);
      if (m) { $.setdata(m[1], REFRESH_KEY); notifyMsgs.push("授权成功，凭证已保存"); return true; }
      notifyMsgs.push("授权确认了但没拿到凭证，请手动运行脚本重试"); return false;
    }
    if (po.status === -110) break;
    await new Promise(r => setTimeout(r, 2500));
  }
  notifyMsgs.push("授权超时未确认，下次运行会再次弹授权通知");
  return false;
}

function monthAdd(key, amount) {
  try {
    const mk = new Date().toISOString().slice(0, 7);
    const rec = JSON.parse($.getdata(key) || "{}");
    let total = rec.month === mk ? (rec.total || 0) : 0;
    let days = rec.month === mk ? (rec.days || 0) : 0;
    if (amount) { total += amount; days += 1; $.setdata(JSON.stringify({ month: mk, total, days }), key); }
    return { total, days };
  } catch (e) { return { total: 0, days: 0 }; }
}

function notifyEnabled() {
  const v = $.getdata(NOTIFY_KEY);
  return v !== "false" && v !== false;
}

function getRequest() {
  const headers = {};
  for (const k of Object.keys($request.headers || {})) {
    if (/^(host|content-length|connection|accept-encoding)$/i.test(k)) continue;
    headers[k] = $request.headers[k];
  }
  const req = { url: $request.url, method: "GET", headers, body: "", time: Date.now() };
  const old = $.getdata(REQ_KEY);
  $.setdata(JSON.stringify(req), REQ_KEY);
  if (!old) $.msg($.name, "捕获成功", "已保存登录态，之后每天自动签到");
  else if ($.getdata(EXPIRED_KEY) === "1") {
    $.setdata("", EXPIRED_KEY);
    $.msg($.name, "登录态已刷新", "失效的登录态已更新，下次自动签到恢复正常");
  }
  $.done({});
}

function saveRefresh(rt) {
  if (!rt) return;
  const old = $.getdata(REFRESH_KEY);
  $.setdata(rt, REFRESH_KEY);
  if (!old) $.msg($.name, "保活捕获成功", "已保存 refreshToken，之后自动续期签到");
  else if ($.getdata(EXPIRED_KEY) === "1") { $.setdata("", EXPIRED_KEY); $.msg($.name, "登录态已刷新", "下次自动签到恢复正常"); }
}
function getRefresh() {
  try {
    const body = String($response.body || "");
    const m = body.match(/"refreshToken"\s*:\s*"([^"]+)"/) || body.match(/<refreshToken>([^<]+)<\/refreshToken>/);
    if (m) saveRefresh(m[1]);
    const q = String($request.url || "").match(/refreshToken=([^&]+)/);
    if (q) saveRefresh(decodeURIComponent(q[1]));
  } catch (e) {}
  $.done({});
}
function httpGet(url, headers) {
  return new Promise((resolve) => $.http.get({ url, headers: headers || {} },
    (err, resp, data) => resolve({ err, status: resp ? resp.status : 0, data: String(data || "") })));
}
async function refreshSession(req) {
  const rt = $.getdata(REFRESH_KEY);
  if (!rt) return false;
  let access = "";
  for (let i = 0; i < 20 && !access; i++) {
    const r = await httpGet("https://open.e.189.cn/api/oauth2/refreshToken.do?clientId=8025431004&grantType=refresh_token&format=json&refreshToken=" + encodeURIComponent(rt));
    let o = null; try { o = JSON.parse(r.data); } catch (e) {}
    if (o && o.accessToken) { access = o.accessToken; if (o.refreshToken) $.setdata(o.refreshToken, REFRESH_KEY); }
    else await new Promise((res) => setTimeout(res, 2000));
  }
  if (!access) return false;
  const sr = await httpGet("https://api.cloud.189.cn/getSessionForPC.action?appId=8025431004&clientType=TELEPC&version=6.2&channelId=web_cloud.189.cn&accessToken=" + encodeURIComponent(access));
  const sm = sr.data.match(/<sessionKey>([^<]+)<\/sessionKey>/) || sr.data.match(/"sessionKey"\s*:\s*"([^"]+)"/);
  if (!sm) return false;
  req.url = "https://cloud.189.cn/api/portal/mkt/userSign.action?clientType=TELEANDROID&version=9.0.6&model=KB2000&sessionKey=" + encodeURIComponent(sm[1]);
  return true;
}

function signIn() {
  return new Promise((resolve) => {
    const raw = $.getdata(REQ_KEY);
    if (!$.getdata(REFRESH_KEY)) { authorize().then((ok) => { if (ok) signIn().then(resolve); else resolve(); }); return; }
    if (!raw) { notifyMsgs.push("尚未捕获签到请求，请先打开一次天翼云盘签到页"); return resolve(); }
    let req;
    try { req = JSON.parse(raw); } catch (e) { notifyMsgs.push("捕获数据损坏，请重新打开签到页刷新"); return resolve(); }
    const stale = Date.now() - (req.time || 0) > 36 * 3600 * 1000;
    refreshSession(req).catch(() => false).then(() => {
    $.http.get({ url: req.url, headers: req.headers }, (err, resp, data) => {
      if (err) { notifyMsgs.push("签到请求失败：" + err); return resolve(); }
      const status = resp ? resp.status : 0;
      $.setdata(JSON.stringify({ time: new Date().toISOString(), status, body: data }), RESULT_KEY);
      let result = (String(data).match(/<result>(-?\d+)<\/result>/) || [])[1];
      let tip = (String(data).match(/<resultTip>([^<]*)<\/resultTip>/) || [])[1] || "";
      try { const o = JSON.parse(data); if (o && typeof o.isSign !== "undefined") { result = o.isSign ? "-1" : "1"; if (o.netdiskBonus) tip = "奖励 " + o.netdiskBonus + " MB"; } } catch (e) {}
      const bonusMB = parseInt((tip.match(/(\d+)/) || [])[1], 10) || 0;
      const m = monthAdd("cloud189_month_bonus", result === "1" ? bonusMB : 0);
      const monthText = m.total ? "\n本月累计获得 " + m.total + " MB 空间（已签 " + m.days + " 天）" : "";
      if (status === 200 && result === "1") notifyMsgs.push("签到成功" + (tip ? "，获得 " + tip : "") + monthText);
      else if (status === 200 && result === "-1") notifyMsgs.push("今日已签到" + (tip ? "（奖励 " + tip + "）" : "") + monthText);
      else {
        $.setdata("1", EXPIRED_KEY);
        notifyMsgs.push("登录态可能已失效，HTTP " + status + (tip ? "，" + tip : "") + "；请打开一次天翼云盘签到页刷新，刷新成功会再通知");
      }
      if (stale) notifyMsgs.push("捕获已超过 36 小时，若失败请重开签到页刷新");
      resolve();
    });
    });
  });
}

function Env(name) {
  const isQX = typeof $task !== "undefined";
  return {
    name,
    getdata(key) { return isQX ? $prefs.valueForKey(key) : $persistentStore.read(key); },
    setdata(val, key) { return isQX ? $prefs.setValueForKey(val, key) : $persistentStore.write(val, key); },
    msg(t, s, b) { if (isQX) $notify(t, s, b); else $notification.post(t, s, b); },
    log: (...a) => console.log(a.join(" ")),
    logErr: (e) => console.log("ERROR: " + (e && e.stack ? e.stack : e)),
    done(val) { $done(val || {}); },
    http: { get: (opt, cb) => request("GET", opt, cb), post: (opt, cb) => request("POST", opt, cb) },
  };
  function request(method, opt, cb) {
    if (isQX) {
      $task.fetch({ url: opt.url, method, headers: opt.headers, body: opt.body }).then(
        (r) => cb(null, { status: r.statusCode }, r.body),
        (e) => cb(String(e && e.error ? e.error : e)));
    } else {
      $httpClient[method.toLowerCase()](opt, (err, resp, data) =>
        cb(err, resp ? { status: resp.status } : null, data));
    }
  }
}
