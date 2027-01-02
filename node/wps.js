/*
WPS 自动签到 Node 版（青龙/呆呆面板通用）
作者：少年歌行 pro｜频道：@sngxpost（https://t.me/sngxpost）

原理同 Loon 版：取 RSA 公钥 -> AES-256-CBC 加密 {user_id,platform}
-> RSA 加密 AES 密钥作 token 头 -> POST sign_in；之后查积分、有抽奖
次数自动抽奖。参考 Cat-zaizai/ZaiZaiCat-Checkin（MIT）任务中心实现。

拉取：青龙订阅 autosign 仓库后选 node/wps.js，或呆呆新建任务粘贴本文件。
填写：环境变量 WPS_COOKIE = 登录 personal-act.wps.cn 后的完整 Cookie
（含 wps_sid 与 uid），多账号用 & 或换行分隔。
获取 Cookie：浏览器登录 https://personal-act.wps.cn 后 F12 复制请求
Cookie；或 Loon 版插件捕获后在 BoxJs 复制 wps_cookie。含登录态，不要外传。
定时：每天 00:10（10 0 * * *），脚本内随机延迟 0-30 秒错峰。
*/
const crypto = require("crypto");
const ACTIVITY = "HD2025031821201822";
const PAGE = "YM2025041617143388";
const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36";

function headers(cookie, extra) {
  return Object.assign({
    "User-Agent": UA, "Accept": "application/json, text/plain, */*",
    "Content-Type": "application/json", "Origin": "https://personal-act.wps.cn",
    "Referer": "https://personal-act.wps.cn/", "Cookie": cookie
  }, extra || {});
}
async function req(method, url, cookie, body, extra) {
  const r = await fetch(url, { method, headers: headers(cookie, extra), body: body ? JSON.stringify(body) : undefined });
  const text = await r.text();
  let j = null; try { j = JSON.parse(text); } catch (e) {}
  return { status: r.status, j, text };
}
function genAesKey() {
  const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
  let s = "";
  for (let i = 0; i < 22; i++) s += chars[Math.floor(Math.random() * chars.length)];
  return s + Math.floor(Date.now() / 1000);
}

async function runAccount(cookie, idx) {
  const uidM = /(?:^|;\s*)uid=(\d+)/.exec(cookie);
  if (!uidM) { console.log(`账号${idx} Cookie 缺 uid，跳过`); return; }
  const keyRes = await req("GET", "https://personal-bus.wps.cn/sign_in/v1/encrypt/key", cookie);
  if (!keyRes.j || keyRes.j.result !== "ok") { console.log(`账号${idx} 取公钥失败`, keyRes.status, keyRes.text.slice(0, 200)); return; }
  const pem = Buffer.from(keyRes.j.data, "base64").toString();
  const aesKey = genAesKey();
  const cipher = crypto.createCipheriv("aes-256-cbc", Buffer.from(aesKey), Buffer.from(aesKey.slice(0, 16)));
  const extra = Buffer.concat([cipher.update(JSON.stringify({ user_id: Number(uidM[1]), platform: 64 }), "utf8"), cipher.final()]).toString("base64");
  const token = crypto.publicEncrypt({ key: pem, padding: crypto.constants.RSA_PKCS1_PADDING }, Buffer.from(aesKey)).toString("base64");
  const res = await req("POST", "https://personal-bus.wps.cn/sign_in/v1/sign_in", cookie,
    { encrypt: true, extra, pay_origin: "pc_ucs_rwzx_sign" }, { token });
  const j = res.j || {};
  if (j.code === 2000000 && j.ext_msg === "userNotLogin") { console.log(`账号${idx} 登录态失效，请重新获取 Cookie`); return; }
  if (j.result === "ok" || j.msg === "has sign") {
    const rewards = ((j.data && j.data.rewards) || []).map(r => r.reward_name).filter(Boolean);
    console.log(`账号${idx} ${j.msg === "has sign" ? "今日已签到" : "签到成功"}${rewards.length ? "，奖励：" + rewards.join("、") : ""}`);
  } else { console.log(`账号${idx} 签到失败`, res.status, res.text.slice(0, 200)); return; }
  const referer = `https://personal-act.wps.cn/rubik2/portal/${ACTIVITY}/${PAGE}?cs_from=&mk_key=JkVKsOtv4aCLMdNdAKwUGoz9tfKeFZVKyjEe&position=mac_grzx_sign`;
  const info = await req("GET", `https://personal-act.wps.cn/activity-rubik/activity/page_info?activity_number=${ACTIVITY}&page_number=${PAGE}`, cookie, null, { Referer: referer });
  if (!info.j || info.j.result !== "ok" || !Array.isArray(info.j.data)) return;
  let times = 0, compNo = "", nodeId = "", sessionId = 2;
  for (const item of info.j.data) {
    if (item.type === 36 && item.task_center_user_info) console.log(`账号${idx} 当前积分 ${item.task_center_user_info.integral || 0}`);
    if (item.type === 45 && item.lottery_v2) for (const s of (item.lottery_v2.lottery_list || []))
      if (s.session_status === "IN_PROGRESS") { times = s.times || 0; compNo = item.number || ""; nodeId = item.component_node_id || ""; if (s.session_id) sessionId = s.session_id; }
  }
  let guard = 0;
  while (times > 0 && compNo && guard < 5) {
    guard++;
    const lr = await req("POST", "https://personal-act.wps.cn/activity-rubik/activity/component_action", cookie, {
      component_uniq_number: { activity_number: ACTIVITY, page_number: PAGE, component_number: compNo, component_node_id: nodeId,
        filter_params: { cs_from: "", mk_key: "JkVKsOtv4aCLMdNdAKwUGoz9tfKeFZVKyjEe", position: "mac_grzx_sign" } },
      component_type: 45, component_action: "lottery_v2.exec", lottery_v2: { session_id: sessionId }
    }, { Referer: referer });
    const lv = lr.j && lr.j.data && lr.j.data.lottery_v2;
    if (lv && lv.success) { console.log(`账号${idx} 抽奖获得：${lv.reward_name || "未知奖品"}`); times--; }
    else { if (lv && lv.send_msg) console.log(`账号${idx} 抽奖：${lv.send_msg}`); break; }
  }
}

(async () => {
  await new Promise(r => setTimeout(r, Math.floor(Math.random() * 30000)));
  const raw = process.env.WPS_COOKIE || "";
  const accounts = raw.split(/&|\n/).map(s => s.trim()).filter(Boolean);
  if (!accounts.length) { console.log("未配置环境变量 WPS_COOKIE"); return; }
  for (let i = 0; i < accounts.length; i++) {
    try { await runAccount(accounts[i], i + 1); } catch (e) { console.log(`账号${i + 1} 异常`, e.message); }
  }
})();
