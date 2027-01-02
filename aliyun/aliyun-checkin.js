/*
阿里云盘自动签到（双模式：http-request 捕获 + cron 重放）
作者：少年歌行 pro｜频道：@sngxpost（https://t.me/sngxpost）

原理（2027-01-02 实测改版：签到保底 + 手动领奖）：领奖接口 sign_in_reward
被 x-signature-v2 签名门槛挡住，捕获的签名头约一天过期、隔天领奖报 401；
公开维护脚本同样放弃自动领奖。签到列表接口只带 Bearer 长期可通，
故 cron 改为：refresh_token 续期 -> v1 sign_in_list {isReward:false} 签到保底
-> v2 sign_in_list 查当日奖励状态（verification=已领取，finished=待领取）。
捕获的领奖请求在 6 小时内新鲜时仍尝试自动领奖；过期或失败不判登录失效，
通知签到成功并提醒打开 App 手动领取，待领奖励逐项列明。
需 MITM 声明 member.aliyundrive.com, member.alipan.com。
登录态只存本地，不打日志、不进通知。
失效流程（统一规范）：续期或签到判定失效才写标记并通知开 App 刷新；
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

async function refreshAccess() {
  const rt = $.getdata(REFRESH_KEY);
  if (!rt) return null;
  const r = await post({ url: "https://auth.alipan.com/v2/account/token", headers: { "Content-Type": "application/json" } },
    JSON.stringify({ grant_type: "refresh_token", refresh_token: rt }));
  if (r.err) return { err: r.err };
  let o = null; try { o = JSON.parse(r.data); } catch (e) {}
  if (!o || !o.access_token) return { status: r.status };
  if (o.refresh_token) $.setdata(o.refresh_token, REFRESH_KEY);
  return { accessToken: o.access_token };
}

function post(req, body) {
  return new Promise((resolve) => {
    $.http.post({ url: req.url, headers: req.headers, body: body !== undefined ? body : req.body }, (err, resp, data) =>
      resolve({ err, status: resp ? resp.status : 0, data: String(data || "") }));
  });
}

async function signIn() {
  const auth = await refreshAccess();
  if (!auth) { notifyMsgs.push("尚未捕获保活凭证，请先打开阿里云盘 App 登录一次"); return; }
  if (auth.err) { notifyMsgs.push("续期请求失败：" + auth.err); return; }
  if (!auth.accessToken) {
    $.setdata("1", EXPIRED_KEY);
    notifyMsgs.push("登录态可能已失效，续期 HTTP " + (auth.status || 0) + "；请打开阿里云盘 App 刷新，刷新成功会再通知");
    return;
  }
  const H = { "Content-Type": "application/json", "Authorization": "Bearer " + auth.accessToken };
  // 签到保底：v1 列表只带 Bearer 长期可通，调用即完成当日签到
  let sr = await post({ url: "https://member.aliyundrive.com/v1/activity/sign_in_list", headers: H },
    JSON.stringify({ isReward: false }));
  if (sr.err) sr = await post({ url: "https://member.aliyundrive.com/v1/activity/sign_in_list", headers: H },
    JSON.stringify({ isReward: false }));
  if (sr.err) { notifyMsgs.push("签到请求失败：" + sr.err); return; }
  let so = null; try { so = JSON.parse(sr.data); } catch (e) {}
  if (sr.status !== 200 || !so || so.success !== true || !so.result) {
    $.setdata("1", EXPIRED_KEY);
    notifyMsgs.push("签到异常，HTTP " + sr.status + "；登录态可能失效，请打开阿里云盘 App 刷新，刷新成功会再通知");
    return;
  }
  const count = parseInt(so.result.signInCount, 10) || 0;
  // 查当日与本月奖励状态（真实字段：verification=已领取，finished=待领取）
  const lr = await post({ url: "https://member.alipan.com/v2/activity/sign_in_list", headers: H }, "{}");
  let lo = null; try { lo = JSON.parse(lr.data); } catch (e) {}
  const infos = lo && lo.result && lo.result.signInInfos;
  if (!infos || !infos.length) { notifyMsgs.push("签到成功，本月已签 " + count + " 天（奖励状态查询失败，请打开 App 查看）"); return; }
  const today = infos.find((it) => parseInt(it.day, 10) === count) || infos[0];
  const day = parseInt(today.day, 10);
  const daily = (today.rewards || []).filter((r) => r.type === "dailySignIn");
  const pending = [];
  const claimed = {};
  infos.filter((it) => it.status === "normal").forEach((it) => (it.rewards || []).forEach((r) => {
    if (r.status === "verification" && r.name) claimed[r.name] = (claimed[r.name] || 0) + 1;
    if (r.status === "finished" && r.name) pending.push("第" + it.day + "天 " + r.name);
  }));
  const claimedText = Object.keys(claimed).map((n) => n + (claimed[n] > 1 ? "×" + claimed[n] : "")).join("、");
  let summary = "本月已签 " + count + " 天" + (claimedText ? "，已领取：" + claimedText : "");
  try {
    const cr = await post({ url: "https://api.aliyundrive.com/adrive/v1/user/driveCapacityDetails", headers: H }, "{}");
    const co = JSON.parse(cr.data);
    const fmt = (b) => (b / 1073741824).toFixed(2) + " GB";
    if (co && co.drive_total_size) summary += "\n总空间 " + fmt(co.drive_total_size) + "，已用 " + fmt(co.drive_used_size || 0);
  } catch (e) {}
  const todayNames = daily.map((r) => r.name).filter(Boolean).join("、");
  if (daily.length && daily.every((r) => r.status === "verification")) {
    $.setdata(JSON.stringify({ time: new Date().toISOString(), status: 200, body: "today reward already claimed" }), RESULT_KEY);
    notifyMsgs.push("签到成功，今日奖励已领取" + (todayNames ? "：" + todayNames : "") + "\n" + summary);
    return;
  }
  // 捕获的领奖签名 6 小时内新鲜时尝试自动领奖；失败不判失效，转手动提醒
  let claimedNow = false;
  const rewardRaw = $.getdata(REWARD_KEY);
  if (rewardRaw) {
    try {
      const rewardReq = JSON.parse(rewardRaw);
      if (rewardReq.time && Date.now() - rewardReq.time <= 6 * 3600 * 1000) {
        rewardReq.headers = rewardReq.headers || {};
        rewardReq.headers["Authorization"] = "Bearer " + auth.accessToken;
        delete rewardReq.headers["authorization"];
        const rr = await post(rewardReq, JSON.stringify({ signInDay: day }));
        $.setdata(JSON.stringify({ time: new Date().toISOString(), status: rr.status, body: rr.data.slice(0, 500) }), RESULT_KEY);
        let ro = null; try { ro = JSON.parse(rr.data); } catch (e) {}
        claimedNow = rr.status === 200 && ro && ro.success === true && !!ro.result;
      }
    } catch (e) {}
  }
  if (claimedNow) {
    notifyMsgs.push("签到成功，今日获得：" + (todayNames || "奖励") + "\n" + summary);
    return;
  }
  $.setdata(JSON.stringify({ time: new Date().toISOString(), status: 200, body: "signed, reward pending manual claim: " + pending.join(",") }), RESULT_KEY);
  notifyMsgs.push("签到成功" + (todayNames ? "，今日奖励「" + todayNames + "」待手动领取" : "，奖励待手动领取") +
    "：打开阿里云盘签到页点领取" +
    (pending.length > 1 ? "\n待领取共 " + pending.length + " 项：" + pending.join("；") : "") +
    "\n" + summary);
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
