/*
阿里云盘自动签到（双模式：http-request 捕获 + cron 重放）
作者：少年歌行 pro｜频道：@sngxpost（https://t.me/sngxpost）

原理（2026-12-27 Loon MCP 实抓）：签到页 POST member.aliyundrive.com/v2/activity/sign_in_list
返回 signInInfos（day 为签到周期天数），领取奖励 POST member.alipan.com/v1/activity/sign_in_reward
body {"signInDay":N}，响应 success=true，result.name/notice 为奖励（如容量延期1天）。
本脚本捕获两个请求完整请求头存本地，cron 先查列表取当日 day 再领奖。
需 MITM 声明 member.aliyundrive.com, member.alipan.com。
登录态只存本地，不打日志、不进通知。
失效流程（统一规范）：判定失效写标记并通知开 App 刷新；
捕获到新登录态且标记存在时弹窗「登录态已刷新」清标记；日常刷新静默。

[Loon]
[Script]
http-request ^https://member\.(aliyundrive|alipan)\.com/v[12]/activity/sign_in_(list|reward) script-path=aliyun-checkin.js, requires-body=true, timeout=10, tag=阿里云盘获取签到请求
cron "10 0 * * *" script-path=aliyun-checkin.js, timeout=60, tag=阿里云盘签到
[MITM]
hostname = member.aliyundrive.com, member.alipan.com
使用方法：装插件开 MitM 后打开阿里云盘签到页领取一次，看到「捕获成功」即完成；
之后每天 00:10 自动签到。失效时重开签到页刷新。
*/

const $ = new Env("阿里云盘签到");
const LIST_KEY = "aliyun_signin_list_req";
const REWARD_KEY = "aliyun_signin_reward_req";
const NOTIFY_KEY = "aliyun_notify";
const RESULT_KEY = "aliyun_last_result";
const EXPIRED_KEY = "aliyun_token_expired";
const REFRESH_KEY = "aliyun_refresh_token";
const notifyMsgs = [];

!(async () => {
  if (typeof $response !== "undefined" && $response && $request && $request.url.indexOf("/v2/account/token") >= 0) { getRefresh(); return; }
  if (typeof $request !== "undefined" && $request && $request.url) { getRequest(); return; }
  await new Promise(r=>setTimeout(r,Math.floor(Math.random()*30000))); // 随机延迟0-30秒错峰
  await signIn();
  if (notifyMsgs.length && notifyEnabled()) $.msg($.name, "", notifyMsgs.join("\n"));
})().catch((e) => $.logErr(e)).finally(() => $.done());

function notifyEnabled() { const v = $.getdata(NOTIFY_KEY); return v !== "false" && v !== false; }

function getRequest() {
  if ($request.url.indexOf("/v2/account/token") >= 0) {
    try {
      const o = JSON.parse(String($request.body || "{}"));
      if (o.refresh_token) {
        const old = $.getdata(REFRESH_KEY);
        $.setdata(o.refresh_token, REFRESH_KEY);
        if (!old) $.msg($.name, "保活捕获成功", "已保存 refresh_token，之后自动续期签到");
      }
    } catch (e) {}
    $.done({}); return;
  }
  const headers = {};
  for (const k of Object.keys($request.headers || {})) {
    if (/^(host|content-length|connection|accept-encoding)$/i.test(k)) continue;
    headers[k] = $request.headers[k];
  }
  if (!headers["Content-Type"] && !headers["content-type"]) headers["Content-Type"] = "application/json";
  const req = { url: $request.url, method: "POST", headers, body: $request.body || "{}", time: Date.now() };
  if ($request.url.indexOf("sign_in_list") >= 0) { $.setdata(JSON.stringify(req), LIST_KEY); $.done({}); return; }
  const old = $.getdata(REWARD_KEY);
  $.setdata(JSON.stringify(req), REWARD_KEY);
  if (!old) $.msg($.name, "捕获成功", "已保存签到请求，之后每天自动签到");
  else if ($.getdata(EXPIRED_KEY) === "1") {
    $.setdata("", EXPIRED_KEY);
    $.msg($.name, "登录态已刷新", "失效的登录态已更新，下次自动签到恢复正常");
  }
  $.done({});
}

function getRefresh() {
  try {
    const o = JSON.parse(String($response.body || "{}"));
    if (o.refresh_token) {
      const old = $.getdata(REFRESH_KEY);
      $.setdata(o.refresh_token, REFRESH_KEY);
      if (!old) $.msg($.name, "保活捕获成功", "已保存 refresh_token，之后自动续期签到");
      else if ($.getdata(EXPIRED_KEY) === "1") { $.setdata("", EXPIRED_KEY); $.msg($.name, "登录态已刷新", "下次自动签到恢复正常"); }
    }
  } catch (e) {}
  $.done({});
}

async function refreshAccess(listReq, rewardReq) {
  const rt = $.getdata(REFRESH_KEY);
  if (!rt) return false;
  const r = await post({ url: "https://auth.aliyundrive.com/v2/account/token", headers: { "Content-Type": "application/json" } },
    JSON.stringify({ grant_type: "refresh_token", refresh_token: rt }));
  let o = null; try { o = JSON.parse(r.data); } catch (e) {}
  if (!o || !o.access_token) return false;
  if (o.refresh_token) $.setdata(o.refresh_token, REFRESH_KEY);
  for (const req of [listReq, rewardReq]) {
    req.headers = req.headers || {};
    req.headers["Authorization"] = "Bearer " + o.access_token;
    delete req.headers["authorization"];
  }
  return true;
}

function post(req, body) {
  return new Promise((resolve) => {
    $.http.post({ url: req.url, headers: req.headers, body: body !== undefined ? body : req.body }, (err, resp, data) =>
      resolve({ err, status: resp ? resp.status : 0, data: String(data || "") }));
  });
}

async function signIn() {
  const listRaw = $.getdata(LIST_KEY), rewardRaw = $.getdata(REWARD_KEY);
  if (!listRaw || !rewardRaw) { notifyMsgs.push("尚未捕获签到请求，请先打开阿里云盘签到页领取一次"); return; }
  let listReq, rewardReq;
  try { listReq = JSON.parse(listRaw); rewardReq = JSON.parse(rewardRaw); }
  catch (e) { notifyMsgs.push("捕获数据损坏，请重开签到页刷新"); return; }
  await refreshAccess(listReq, rewardReq);
  const lr = await post(listReq, "{}");
  if (lr.err) { notifyMsgs.push("签到列表请求失败：" + lr.err); return; }
  let lo = null; try { lo = JSON.parse(lr.data); } catch (e) {}
  const infos = lo && lo.result && lo.result.signInInfos;
  if (lr.status !== 200 || !lo || lo.success !== true || !infos || !infos.length) {
    $.setdata("1", EXPIRED_KEY);
    notifyMsgs.push("登录态可能已失效，HTTP " + lr.status + "；请打开阿里云盘签到页刷新，刷新成功会再通知");
    return;
  }
  const count = parseInt(lo.result.signInCount, 10) || infos.length;
  const today = infos.find((it) => parseInt(it.day, 10) === count) || infos[0];
  const day = parseInt(today.day, 10);
  const rewardNames = (it) => (it.rewards || []).map((r) => r.name).filter(Boolean);
  const monthRewards = {};
  infos.filter((it) => it.status === "normal").forEach((it) => rewardNames(it).forEach((n) => { monthRewards[n] = (monthRewards[n] || 0) + 1; }));
  const monthText = Object.keys(monthRewards).map((n) => n + (monthRewards[n] > 1 ? "×" + monthRewards[n] : "")).join("、");
  const summary = "本月已签 " + count + " 天" + (monthText ? "，累计获得：" + monthText : "");
  const rr = await post(rewardReq, JSON.stringify({ signInDay: day }));
  if (rr.err) { notifyMsgs.push("领奖请求失败：" + rr.err); return; }
  $.setdata(JSON.stringify({ time: new Date().toISOString(), status: rr.status, body: rr.data.slice(0, 500) }), RESULT_KEY);
  let ro = null; try { ro = JSON.parse(rr.data); } catch (e) {}
  const todayRewards = rewardNames(today).join("、");
  if (rr.status === 200 && ro && ro.success === true && ro.result)
    notifyMsgs.push("签到成功，今日获得：" + (todayRewards || ro.result.notice || ro.result.name || "奖励") + "\n" + summary);
  else if (rr.status === 200 && ro && ro.success === true)
    notifyMsgs.push("今日已签到" + (todayRewards ? "，今日奖励：" + todayRewards : "") + "\n" + summary);
  else {
    $.setdata("1", EXPIRED_KEY);
    notifyMsgs.push("领奖异常，HTTP " + rr.status + " " + rr.data.slice(0, 100) + "；登录态可能失效，请打开签到页刷新，刷新成功会再通知");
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
    http: { post: (opt, cb) => {
      if (isQX) $task.fetch({ url: opt.url, method: "POST", headers: opt.headers, body: opt.body }).then(
        (r) => cb(null, { status: r.statusCode }, r.body), (e) => cb(String(e && e.error ? e.error : e)));
      else $httpClient.post(opt, (err, resp, data) => cb(err, resp ? { status: resp.status } : null, data));
    } },
  };
}
