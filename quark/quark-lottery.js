/*
夸克网盘签到+天天抽大奖多功能脚本（捕获 + cron 重放）
作者：少年歌行 pro｜频道：@sngxpost（https://t.me/sngxpost）

原理（2026-12-27 Loon MCP 实抓）：活动页抽奖为 GET coral2.quark.cn 接口
（URL 含登录参数，抓包列表已脱敏），响应 JSON data 为数组，
win=false + notWinCode=LOTTERY:NOT_HIT_WIN_RATE 表示未中奖。
捕获用 http-response：响应含 LOTTERY/win 字段时保存该请求完整 URL 与请求头；
cron 重放并判定中奖/未中奖/次数用完。需 MITM 声明 coral2.quark.cn。
登录态只存本地，不打日志、不进通知。
失效流程（统一规范）：判定失效写标记并通知开 App 刷新；
捕获到新登录态且标记存在时弹窗「登录态已刷新」清标记；日常刷新静默。

[Loon]
[Script]
http-response ^https://coral2\.quark\.cn/ script-path=quark-lottery.js, requires-body=true, timeout=10, tag=夸克抽大奖获取请求
cron "8 0 * * *" script-path=quark-lottery.js, timeout=60, tag=夸克天天抽大奖
[MITM]
hostname = coral2.quark.cn
使用方法：装插件开 MitM 后打开夸克网盘天天抽大奖页点一次抽奖，看到「捕获成功」即完成；
之后每天 00:08 自动抽。失效时重开活动页点抽奖刷新。
*/

const $ = new Env("夸克网盘签到抽奖");
const SIGN_KEY = "quark_sign_req";
const REQ_KEY = "quark_lottery_req";
const NOTIFY_KEY = "quark_lottery_notify";
const RESULT_KEY = "quark_lottery_last_result";
const EXPIRED_KEY = "quark_lottery_token_expired";
const notifyMsgs = [];

!(async () => {
  if (typeof $request !== "undefined" && $request && $request.url && $request.url.indexOf("/capacity/growth/sign") >= 0 && typeof $response === "undefined") {
    getSignRequest();
    return;
  }
  if (typeof $response !== "undefined" && $response && typeof $request !== "undefined" && $request && $request.url) {
    getRequest();
    return;
  }
  await new Promise(r=>setTimeout(r,Math.floor(Math.random()*30000))); // 随机延迟0-30秒错峰
  await signIn();
  await draw();
  if (notifyMsgs.length && notifyEnabled()) $.msg($.name, "", notifyMsgs.join("\n"));
})().catch((e) => $.logErr(e)).finally(() => $.done());

function notifyEnabled() { const v = $.getdata(NOTIFY_KEY); return v !== "false" && v !== false; }

function getSignRequest() {
  try {
    const headers = {};
    for (const k of Object.keys($request.headers || {})) {
      if (/^(host|content-length|connection|accept-encoding)$/i.test(k)) continue;
      headers[k] = $request.headers[k];
    }
    const old = $.getdata(SIGN_KEY);
    $.setdata(JSON.stringify({ url: $request.url, method: "POST", headers, body: $request.body || "", time: Date.now() }), SIGN_KEY);
    if (!old) $.msg($.name, "签到捕获成功", "已保存签到请求，之后每天自动签到");
    else if ($.getdata(EXPIRED_KEY) === "1") {
      $.setdata("", EXPIRED_KEY);
      $.msg($.name, "登录态已刷新", "失效的登录态已更新，下次自动签到恢复正常");
    }
  } catch (e) { $.logErr(e); }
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
  const raw = $.getdata(SIGN_KEY);
  if (!raw) { notifyMsgs.push("尚未捕获签到请求，请打开夸克网盘签到页点一次签到"); return; }
  let req; try { req = JSON.parse(raw); } catch (e) { notifyMsgs.push("签到捕获数据损坏，请重开签到页刷新"); return; }
  const r = await new Promise((resolve) => {
    $.http.post({ url: req.url, headers: req.headers, body: req.body || "" }, (err, resp, data) =>
      resolve({ err, status: resp ? resp.status : 0, data: String(data || "") }));
  });
  if (r.err) { notifyMsgs.push("签到请求失败：" + r.err); return; }
  let obj = null; try { obj = JSON.parse(r.data); } catch (e) {}
  const reward = obj && obj.data ? obj.data.sign_daily_reward : null;
  if (r.status === 200 && obj && obj.code === 0) {
    const mb = reward ? Math.round(reward / 1048576) : 0; const m = monthAdd("quark_month_bonus", mb); notifyMsgs.push("签到成功" + (mb ? "，获得 " + mb + "MB 空间" : "") + (m.total ? "\n本月累计获得 " + m.total + "MB 空间（已签 " + m.days + " 天）" : ""));
  } else {
    $.setdata("1", EXPIRED_KEY);
    notifyMsgs.push("签到结果异常，HTTP " + r.status + " " + r.data.slice(0, 120) + "；登录态可能失效，请打开签到页点签到刷新，刷新成功会再通知");
  }
}

function getRequest() {
  try {
    const body = String($response.body || "");
    if (body.indexOf("LOTTERY") < 0 && body.indexOf('"win"') < 0) return;
    const headers = {};
    for (const k of Object.keys($request.headers || {})) {
      if (/^(host|content-length|connection|accept-encoding)$/i.test(k)) continue;
      headers[k] = $request.headers[k];
    }
    const old = $.getdata(REQ_KEY);
    $.setdata(JSON.stringify({ url: $request.url, method: "GET", headers, time: Date.now() }), REQ_KEY);
    if (!old) $.msg($.name, "捕获成功", "已保存抽奖请求，之后每天自动抽大奖");
    else if ($.getdata(EXPIRED_KEY) === "1") {
      $.setdata("", EXPIRED_KEY);
      $.msg($.name, "登录态已刷新", "失效的登录态已更新，下次自动抽奖恢复正常");
    }
  } catch (e) { $.logErr(e); }
}

function drawOnce(req) {
  let url = req.url;
  try {
    const u = new URL(url);
    if (u.searchParams.has("requestId")) u.searchParams.set("requestId", String(Date.now()) + Math.floor(Math.random() * 100000));
    if (u.searchParams.has("__t")) u.searchParams.set("__t", String(Date.now()));
    url = u.toString();
  } catch (e) {}
  return new Promise((resolve) => {
    $.http.get({ url, headers: req.headers }, (err, resp, data) => {
      resolve({ err, status: resp ? resp.status : 0, data: String(data || "") });
    });
  });
}

async function draw() {
  const raw = $.getdata(REQ_KEY);
  if (!raw) { notifyMsgs.push("尚未捕获抽奖请求，请先打开夸克网盘天天抽大奖页点一次抽奖"); return; }
  let req; try { req = JSON.parse(raw); } catch (e) { notifyMsgs.push("捕获数据损坏，请重开活动页刷新"); return; }
  for (let i = 0; i < 5; i++) {
    const r = await drawOnce(req);
    if (r.err) { notifyMsgs.push("抽奖请求失败：" + r.err); return; }
    $.setdata(JSON.stringify({ time: new Date().toISOString(), status: r.status, body: r.data }), RESULT_KEY);
    let obj = null; try { obj = JSON.parse(r.data); } catch (e) {}
    const item = obj && Array.isArray(obj.data) ? obj.data[0] : null;
    if (r.status === 200 && item && item.win === true) { notifyMsgs.push("中奖了！" + JSON.stringify(item).slice(0, 150)); continue; }
    if (r.status === 200 && item && item.win === false) { notifyMsgs.push("已抽，未中奖（" + (item.notWinCode || "") + "）"); return; }
    $.setdata("1", EXPIRED_KEY);
    notifyMsgs.push("抽奖结果异常，HTTP " + r.status + " " + r.data.slice(0, 120) + "；登录态可能失效，请打开活动页点抽奖刷新，刷新成功会再通知");
    return;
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
    http: { get: (opt, cb) => request("GET", opt, cb), post: (opt, cb) => request("POST", opt, cb) },
  };
  function request(method, opt, cb) {
    if (isQX) $task.fetch({ url: opt.url, method, headers: opt.headers, body: opt.body }).then(
      (r) => cb(null, { status: r.statusCode }, r.body), (e) => cb(String(e && e.error ? e.error : e)));
    else if (method === "POST") $httpClient.post(opt, (err, resp, data) => cb(err, resp ? { status: resp.status } : null, data));
    else $httpClient.get(opt, (err, resp, data) => cb(err, resp ? { status: resp.status } : null, data));
  }
}
