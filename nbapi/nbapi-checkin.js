// Nbapi 每日签到（Loon）
// 站点 nbapi.moyuhut.top：打开签到页时捕获请求头（含登录态）；
// cron 时重放 POST /api/v1/user/daily-checkin/claim 领取每日 5-20 额度并通知。
// 作者：少年歌行 pro
// 作者频道：https://t.me/sngxpost
const KEY = "moyuhut_checkin_req";
const RESULT_KEY = "moyuhut_last_result";
const EXPIRED_KEY = "moyuhut_token_expired";
const REFRESH_KEY = "moyuhut_refresh_token";
const TITLE = "Nbapi 每日签到";
const CLAIM_URL = "https://nbapi.moyuhut.top/api/v1/user/daily-checkin/claim";
function notify(sub, body) {
  const on = $persistentStore.read("moyuhut_notify");
  if (on !== "false" && typeof $notification !== "undefined") {
    if (/失效|未捕获|损坏/.test(sub)) $notification.post(TITLE, sub, (body || "") + "（点通知打开签到页）", { openUrl: "https://nbapi.moyuhut.top/checkin" });
    else $notification.post(TITLE, sub, body || "");
  }
  console.log(TITLE + " " + sub + " " + (body || ""));
}
if (typeof $response !== "undefined" && $response && $request && /auth|login|token/.test($request.url)) {
  try {
    const o = JSON.parse(String($response.body || "{}"));
    const rt = o.refresh_token || (o.data && o.data.refresh_token);
    if (rt) {
      const old = $persistentStore.read(REFRESH_KEY);
      $persistentStore.write(rt, REFRESH_KEY);
      if (!old) notify("保活捕获成功", "已保存 refresh_token，之后自动续期签到");
    }
  } catch (e) {}
  $done({});
} else if (typeof $request !== "undefined" && $request && /auth\/refresh/.test($request.url)) {
  try {
    const o = JSON.parse(String($request.body || "{}"));
    if (o.refresh_token) $persistentStore.write(o.refresh_token, REFRESH_KEY);
  } catch (e) {}
  $done({});
} else if (typeof $request !== "undefined" && $request && $request.url) {
  try {
    const headers = Object.assign({}, $request.headers || {});
    delete headers["Content-Length"]; delete headers["content-length"];
    delete headers["Host"]; delete headers["host"];
      ["accept-encoding","priority","origin","referer","sec-fetch-site","sec-fetch-mode","sec-fetch-dest"].forEach(function(k){delete headers[k];});
    const old = $persistentStore.read(KEY);
    $persistentStore.write(JSON.stringify({ url: CLAIM_URL, headers: headers, time: Date.now() }), KEY);
    if (!old) notify("捕获成功", "已保存登录态，之后每天自动签到");
    else if ($persistentStore.read(EXPIRED_KEY) === "1") {
      $persistentStore.write("", EXPIRED_KEY);
      notify("Token 已刷新", "失效的登录态已更新，下次自动签到恢复正常");
    } else console.log("Nbapi 登录态已刷新");
  } catch (e) { console.log("捕获失败: " + e); }
  $done({});
} else {
  setTimeout(function () { // 随机延迟0-30秒错峰
  const raw = $persistentStore.read(KEY);
  if (!raw) { notify("未捕获", "请先打开一次签到页完成捕获"); $done(); }
  else {
    let saved; try { saved = JSON.parse(raw); } catch (e) { saved = null; }
    if (!saved || !saved.headers) { notify("数据损坏", "请重新打开签到页捕获"); $done(); }
    else {
      const headers = {};
      Object.keys(saved.headers).forEach(function(k){ if(/^(user-agent|accept|accept-language)$/i.test(k)) headers[k.toLowerCase()]=saved.headers[k]; });
      headers["Content-Type"] = "application/json";
      delete headers["Content-Length"]; delete headers["content-length"];
      delete headers["Host"]; delete headers["host"];
      ["accept-encoding","priority","origin","referer","sec-fetch-site","sec-fetch-mode","sec-fetch-dest"].forEach(function(k){delete headers[k];});
      const doClaim = function () {
      $httpClient.post({ url: CLAIM_URL, headers: headers, body: "{}", timeout: 15000 }, function (error, response, data) {
        const status = response ? response.status : 0;
        $persistentStore.write(JSON.stringify({ time: Date.now(), status: status, body: data || "", error: error ? String(error) : "" }), RESULT_KEY);
        if (status === 401 || String(data).indexOf("TOKEN_EXPIRED") >= 0) {
          $persistentStore.write("1", EXPIRED_KEY);
          notify("Token 已失效", "请打开一次 Nbapi 站点刷新登录态，刷新成功会再通知");
        } else if (error) notify("请求失败", String(error));
        else {
          let msg = data || "";
          try {
            const j = JSON.parse(data); const d = j.data || {};
            if (j.code === 0 && d.claimed) { const mk=new Date().toISOString().slice(0,7); let rec={}; try{rec=JSON.parse($persistentStore.read("moyuhut_month_reward")||"{}")}catch(e){} let total=rec.month===mk?(rec.total||0):0; total+=Number(d.reward)||0; $persistentStore.write(JSON.stringify({month:mk,total:total}),"moyuhut_month_reward"); msg = "签到成功，获得 " + d.reward + " 额度，余额 $" + Number(d.balance).toFixed(2) + "\n本月累计获得 " + total.toFixed(2) + " 额度"; }
            else if (j.code === 0 && d.already_checked_in) msg = "今日已签到，余额 $" + Number(d.balance).toFixed(2);
            else msg = "code=" + j.code + " " + (j.message || JSON.stringify(j));
          } catch (e) {}
          notify("HTTP " + status, msg);
        }
        $done();
      });
      };
      const rt = $persistentStore.read(REFRESH_KEY);
      if (rt) {
        $httpClient.post({ url: "https://nbapi.moyuhut.top/api/v1/auth/refresh", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ refresh_token: rt }), timeout: 15000 }, function (e2, r2, d2) {
          try {
            const o = JSON.parse(d2 || "{}");
            const at = o.access_token || (o.data && o.data.access_token);
            const nrt = o.refresh_token || (o.data && o.data.refresh_token);
            if (at) { delete headers["authorization"]; headers["Authorization"] = "Bearer " + at; }
            if (nrt) $persistentStore.write(nrt, REFRESH_KEY);
          } catch (e) {}
          doClaim();
        });
      } else doClaim();
    }
  }
}, Math.floor(Math.random()*30000));
}
