// Nbapi 每日签到（Loon）
// 站点 nbapi.moyuhut.top：打开签到页时捕获请求头（含登录态）；
// cron 时重放 POST /api/v1/user/daily-checkin/claim 领取每日 5-20 额度并通知。
// 作者：少年歌行 pro
// 作者频道：https://t.me/sngxpost
const KEY = "moyuhut_checkin_req";
const RESULT_KEY = "moyuhut_last_result";
const TITLE = "Nbapi 每日签到";
const CLAIM_URL = "https://nbapi.moyuhut.top/api/v1/user/daily-checkin/claim";
function notify(sub, body) {
  const on = $persistentStore.read("moyuhut_notify");
  if (on !== "false" && typeof $notification !== "undefined") $notification.post(TITLE, sub, body || "");
  console.log(TITLE + " " + sub + " " + (body || ""));
}
if (typeof $request !== "undefined" && $request && $request.url) {
  try {
    const headers = Object.assign({}, $request.headers || {});
    delete headers["Content-Length"]; delete headers["content-length"];
    delete headers["Host"]; delete headers["host"];
    const old = $persistentStore.read(KEY);
    $persistentStore.write(JSON.stringify({ url: CLAIM_URL, headers: headers, time: Date.now() }), KEY);
    if (!old) notify("捕获成功", "已保存登录态，之后每天自动签到");
    else console.log("Nbapi 登录态已刷新");
  } catch (e) { console.log("捕获失败: " + e); }
  $done({});
} else {
  const raw = $persistentStore.read(KEY);
  if (!raw) { notify("未捕获", "请先打开一次签到页完成捕获"); $done(); }
  else {
    let saved; try { saved = JSON.parse(raw); } catch (e) { saved = null; }
    if (!saved || !saved.headers) { notify("数据损坏", "请重新打开签到页捕获"); $done(); }
    else {
      const headers = Object.assign({}, saved.headers);
      headers["Content-Type"] = "application/json";
      $httpClient.post({ url: CLAIM_URL, headers: headers, body: "{}", timeout: 15000 }, function (error, response, data) {
        const status = response ? response.status : 0;
        $persistentStore.write(JSON.stringify({ time: Date.now(), status: status, body: data || "", error: error ? String(error) : "" }), RESULT_KEY);
        if (error) notify("请求失败", String(error));
        else {
          let msg = data || "";
          try {
            const j = JSON.parse(data); const d = j.data || {};
            if (j.code === 0 && d.claimed) msg = "签到成功，获得 " + d.reward + " 额度，余额 $" + Number(d.balance).toFixed(2);
            else if (j.code === 0 && d.already_checked_in) msg = "今日已签到，余额 $" + Number(d.balance).toFixed(2);
            else msg = "code=" + j.code + " " + (j.message || JSON.stringify(j));
          } catch (e) {}
          notify("HTTP " + status, msg);
        }
        $done();
      });
    }
  }
}
