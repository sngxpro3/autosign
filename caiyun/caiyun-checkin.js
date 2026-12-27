/*
移动云盘自动签到（双模式：http-request 捕获 + cron 重放）
作者：少年歌行 pro｜频道：@sngxpost（https://t.me/sngxpost）

原理（2026-12-27 Loon MCP 实抓）：签到页 GET
https://m.mcloud.139.com/ycloud/signin/page/startSignIn，
响应 JSON code=0，result.todaySignIn 表示今日是否已签，signInPoints 为签到云朵/积分，
signCount 为本月签到天数；签到前页面还会请求 getCode。
本脚本捕获 startSignIn 与 getCode 完整请求存本地，cron 先重放 getCode 再重放签到。
需 MITM 声明 m.mcloud.139.com。登录态只存本地，不打日志、不进通知。
失效流程（统一规范）：判定失效写标记并通知开 App 刷新；
捕获到新登录态且标记存在时弹窗「登录态已刷新」清标记；日常刷新静默。

[Loon]
[Script]
http-request ^https://m\.mcloud\.139\.com/ycloud/signin/page/(startSignIn|getCode) script-path=caiyun-checkin.js, timeout=10, tag=移动云盘获取签到请求
cron "9 0 * * *" script-path=caiyun-checkin.js, timeout=60, tag=移动云盘签到
[MITM]
hostname = m.mcloud.139.com
使用方法：装插件开 MitM 后打开移动云盘签到页，看到「捕获成功」即完成；
之后每天 00:09 自动签到。失效时重开签到页刷新。
*/

const $ = new Env("移动云盘签到");
const REQ_KEY = "caiyun_checkin_req";
const CODE_KEY = "caiyun_checkin_code_req";
const NOTIFY_KEY = "caiyun_notify";
const RESULT_KEY = "caiyun_last_result";
const EXPIRED_KEY = "caiyun_token_expired";
const AUTH_KEY = "caiyun_authorization";
const notifyMsgs = [];

!(async () => {
  if (typeof $request !== "undefined" && $request && $request.url) { getRequest(); return; }
  await new Promise(r=>setTimeout(r,Math.floor(Math.random()*30000))); // 随机延迟0-30秒错峰
  await signIn();
  if (notifyMsgs.length && notifyEnabled()) $.msg($.name, "", notifyMsgs.join("\n"));
})().catch((e) => $.logErr(e)).finally(() => $.done());

function notifyEnabled() { const v = $.getdata(NOTIFY_KEY); return v !== "false" && v !== false; }

function getRequest() {
  const headers = {};
  for (const k of Object.keys($request.headers || {})) {
    if (/^(host|content-length|connection|accept-encoding)$/i.test(k)) continue;
    headers[k] = $request.headers[k];
  }
  const auth = headers["jwttoken"] || headers["Authorization"] || headers["authorization"];
  if (auth && auth.length > 40) {
    const oldAuth = $.getdata(AUTH_KEY);
    $.setdata(auth, AUTH_KEY);
    if (!oldAuth) $.msg($.name, "保活捕获成功", "已保存长期 authorization，之后自动续期签到");
  }
  const req = { url: $request.url, method: "GET", headers, time: Date.now() };
  if ($request.url.indexOf("getCode") >= 0) { $.setdata(JSON.stringify(req), CODE_KEY); $.done({}); return; }
  const old = $.getdata(REQ_KEY);
  $.setdata(JSON.stringify(req), REQ_KEY);
  if (!old) $.msg($.name, "捕获成功", "已保存签到请求，之后每天自动签到");
  else if ($.getdata(EXPIRED_KEY) === "1") {
    $.setdata("", EXPIRED_KEY);
    $.msg($.name, "登录态已刷新", "失效的登录态已更新，下次自动签到恢复正常");
  }
  $.done({});
}

function get(req) {
  return new Promise((resolve) => {
    $.http.get({ url: req.url, headers: req.headers }, (err, resp, data) =>
      resolve({ err, status: resp ? resp.status : 0, data: String(data || "") }));
  });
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

async function signIn() {
  const raw = $.getdata(REQ_KEY);
  if (!raw) { notifyMsgs.push("尚未捕获签到请求，请先打开一次移动云盘签到页"); return; }
  let req; try { req = JSON.parse(raw); } catch (e) { notifyMsgs.push("捕获数据损坏，请重开签到页刷新"); return; }
  const auth = $.getdata(AUTH_KEY);
  if (auth) { req.headers = req.headers || {}; req.headers["jwttoken"] = auth; }
  const codeRaw = $.getdata(CODE_KEY);
  if (codeRaw) { try { await get(JSON.parse(codeRaw)); } catch (e) {} }
  const r = await get(req);
  if (r.err) { notifyMsgs.push("签到请求失败：" + r.err); return; }
  $.setdata(JSON.stringify({ time: new Date().toISOString(), status: r.status, body: r.data.slice(0, 500) }), RESULT_KEY);
  let obj = null; try { obj = JSON.parse(r.data); } catch (e) {}
  const res = obj && obj.result ? obj.result : {};
  if (r.status === 200 && obj && obj.code === 0 && res.todaySignIn === true) {
    const m = monthAdd("caiyun_month_points", res.signInPoints || 0); notifyMsgs.push("签到成功，今日积分 " + (res.signInPoints || 0) + "\n本月已签 " + (res.signCount || "?") + " 天，累计积分 " + m.total); }
  else if (r.status === 200 && obj && obj.code === 0)
    notifyMsgs.push("签到接口已响应，今日状态未确认（todaySignIn=" + res.todaySignIn + "）");
  else {
    $.setdata("1", EXPIRED_KEY);
    notifyMsgs.push("登录态可能已失效，HTTP " + r.status + " " + r.data.slice(0, 100) + "；请打开移动云盘签到页刷新，刷新成功会再通知");
  }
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
    http: { get: (opt, cb) => {
      if (isQX) $task.fetch({ url: opt.url, method: "GET", headers: opt.headers }).then(
        (r) => cb(null, { status: r.statusCode }, r.body), (e) => cb(String(e && e.error ? e.error : e)));
      else $httpClient.get(opt, (err, resp, data) => cb(err, resp ? { status: resp.status } : null, data));
    } },
  };
}
