// 一汽大众每日签到（Loon）
// 打开 App 签到页点签到时捕获请求（登录态+securityCode）；cron 重放 POST /profile/checkin/v1。
// 作者：少年歌行 pro｜作者频道：https://t.me/sngxpost
const KEY = "fawvw_checkin_req";
const RESULT_KEY = "fawvw_last_result";
const EXPIRED_KEY = "fawvw_token_expired";
const TITLE = "一汽大众每日签到";
const URL = "https://oneapp-api.faw-vw.com/profile/checkin/v1";
function notify(sub, body) {
  if ($persistentStore.read("fawvw_notify") !== "false" && typeof $notification !== "undefined") $notification.post(TITLE, sub, body || "");
  console.log(TITLE + " " + sub + " " + (body || ""));
}
if (typeof $request !== "undefined" && $request && $request.url) {
  try {
    const headers = Object.assign({}, $request.headers || {});
    ["Content-Length","content-length","Host","host","accept-encoding"].forEach(function(k){delete headers[k];});
    const old = $persistentStore.read(KEY);
    $persistentStore.write(JSON.stringify({ url: $request.url, headers: headers, body: $request.body || "{}", time: Date.now() }), KEY);
    if (!old) notify("捕获成功", "已保存登录态，之后每天自动签到");
    else if ($persistentStore.read(EXPIRED_KEY) === "1") { $persistentStore.write("", EXPIRED_KEY); notify("登录态已刷新", "下次自动签到恢复正常"); }
  } catch (e) { console.log("捕获失败: " + e); }
  $done({});
} else {
  setTimeout(function () {
    const raw = $persistentStore.read(KEY);
    if (!raw) { notify("未捕获", "请先打开一汽大众签到页点一次签到"); $done(); return; }
    let saved; try { saved = JSON.parse(raw); } catch (e) { saved = null; }
    if (!saved || !saved.headers) { notify("数据损坏", "请重新打开签到页捕获"); $done(); return; }
    $httpClient.post({ url: $request.url, headers: saved.headers, body: saved.body || "{}", timeout: 15000 }, function (error, response, data) {
      const status = response ? response.status : 0;
      $persistentStore.write(JSON.stringify({ time: Date.now(), status: status, body: data || "", error: error ? String(error) : "" }), RESULT_KEY);
      if (error) notify("请求失败", String(error));
      else {
        try {
          const j = JSON.parse(data); const d = j.data || {};
          if (j.returnStatus === "SUCCEED") {
            const today = (d.checkInDataList || []).filter(function(x){return x.today;})[0] || {};
            notify(d.firstCheckIn ? "签到成功" : "今日已签到", "连签 " + (d.continueCheckInDays || "-") + " 天，今日积分 " + (today.score != null ? today.score : "-"));
          } else if (/登录|token|失效|过期/i.test(JSON.stringify(j))) { $persistentStore.write("1", EXPIRED_KEY); notify("登录态已失效", "请打开一汽大众签到页刷新"); }
          else if (/sign|nonce/i.test(JSON.stringify(j))) notify("签名已失效", "一汽大众签名绑定 nonce 防重放，需打开 App 签到页重新捕获");
          else notify("签到失败", JSON.stringify(j).slice(0, 200));
        } catch (e) { notify("响应异常", "HTTP " + status + " " + String(data).slice(0, 150)); }
      }
      $done();
    });
  }, Math.floor(Math.random() * 30000));
}
