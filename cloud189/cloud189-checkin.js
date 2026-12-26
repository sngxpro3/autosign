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
const notifyMsgs = [];

!(async () => {
  if (typeof $request !== "undefined" && $request && $request.url) {
    getRequest();
    return;
  }
  await new Promise(r=>setTimeout(r,Math.floor(Math.random()*30000))); // 随机延迟0-30秒错峰
  await signIn();
  if (notifyMsgs.length && notifyEnabled()) $.msg($.name, "", notifyMsgs.join("\n"));
})().catch((e) => $.logErr(e)).finally(() => $.done());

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

function signIn() {
  return new Promise((resolve) => {
    const raw = $.getdata(REQ_KEY);
    if (!raw) { notifyMsgs.push("尚未捕获签到请求，请先打开一次天翼云盘签到页"); return resolve(); }
    let req;
    try { req = JSON.parse(raw); } catch (e) { notifyMsgs.push("捕获数据损坏，请重新打开签到页刷新"); return resolve(); }
    const stale = Date.now() - (req.time || 0) > 36 * 3600 * 1000;
    $.http.get({ url: req.url, headers: req.headers }, (err, resp, data) => {
      if (err) { notifyMsgs.push("签到请求失败：" + err); return resolve(); }
      const status = resp ? resp.status : 0;
      $.setdata(JSON.stringify({ time: new Date().toISOString(), status, body: data }), RESULT_KEY);
      const result = (String(data).match(/<result>(-?\d+)<\/result>/) || [])[1];
      const tip = (String(data).match(/<resultTip>([^<]*)<\/resultTip>/) || [])[1] || "";
      if (status === 200 && result === "1") notifyMsgs.push("签到成功" + (tip ? "，" + tip : ""));
      else if (status === 200 && result === "-1") notifyMsgs.push("今日已签到" + (tip ? "（" + tip + "）" : ""));
      else {
        $.setdata("1", EXPIRED_KEY);
        notifyMsgs.push("登录态可能已失效，HTTP " + status + (tip ? "，" + tip : "") + "；请打开一次天翼云盘签到页刷新，刷新成功会再通知");
      }
      if (stale) notifyMsgs.push("捕获已超过 36 小时，若失败请重开签到页刷新");
      resolve();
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
