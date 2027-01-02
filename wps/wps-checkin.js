/*
WPS 自动签到（双模式：http-request 捕获 + cron 重放）
作者：少年歌行 pro｜频道：@sngxpost（https://t.me/sngxpost）

原理：参考在维护的开源脚本 Cat-zaizai/ZaiZaiCat-Checkin（MIT）的任务中心
签到实现，改写为 Loon 版。签到接口 personal-bus.wps.cn/sign_in/v1/sign_in
要求现算加密：先 GET sign_in/v1/encrypt/key 取 RSA 公钥，本地随机生成
32 位 AES 密钥，AES-256-CBC（IV=密钥前16位）加密 {user_id,platform} 得
extra，RSA PKCS#1 v1.5 加密 AES 密钥得 token 请求头。签名本地可算，
不绑设备，捕获 Cookie 后长期自动签到。
签到后查 activity-rubik page_info 的积分与抽奖次数，有次数自动抽奖
（活动号为任务中心现行活动，换期失效时只签到不抽奖，不判登录失效）。
需 MITM 声明 personal-bus.wps.cn, personal-act.wps.cn。
登录态只存本地，不打日志、不进通知。
失效流程（统一规范）：签到判定 userNotLogin 才写标记并通知开 WPS
活动页刷新；捕获到新登录态且标记存在时弹窗「登录态已刷新」清标记；
日常刷新静默；网络错误不算失效。

[Loon]
[Script]
http-request ^https://personal-(bus|act)\.wps\.cn/ script-path=wps-checkin.js, timeout=10, tag=WPS获取登录态
cron "10 0 * * *" script-path=wps-checkin.js, timeout=60, tag=WPS签到
[MITM]
hostname = personal-bus.wps.cn, personal-act.wps.cn
使用方法：装插件开 MitM 后打开 WPS 任务中心/签到页一次（App 内活动页
或 Safari 打开 personal-act.wps.cn 登录），看到「捕获成功」即完成；
之后每天 00:10 自动签到。失效时重开活动页刷新。
*/

const $ = new Env("WPS签到");
const COOKIE_KEY = "wps_cookie";
const UID_KEY = "wps_uid";
const NOTIFY_KEY = "wps_notify";
const RESULT_KEY = "wps_last_result";
const EXPIRED_KEY = "wps_token_expired";
const ACTIVITY = "HD2025031821201822";
const PAGE = "YM2025041617143388";
const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36";
const notifyMsgs = [];

!(async () => {
  if (typeof $request !== "undefined" && $request && $request.url) { getCookie(); return; }
  await new Promise(r => setTimeout(r, Math.floor(Math.random() * 30000)));
  await signIn();
  if (notifyMsgs.length && notifyEnabled()) $.msg($.name, "", notifyMsgs.join("\n"));
})().catch((e) => $.logErr(e)).finally(() => $.done());

function notifyEnabled() { const v = $.getdata(NOTIFY_KEY); return v !== "false" && v !== false; }

function getCookie() {
  const headers = $request.headers || {};
  let cookie = "";
  for (const k of Object.keys(headers)) if (k.toLowerCase() === "cookie") cookie = headers[k];
  const uidM = /(?:^|;\s*)uid=(\d+)/.exec(cookie || "");
  if (cookie && /(wps_sid|kso_sid)=/.test(cookie) && uidM) {
    const old = $.getdata(COOKIE_KEY);
    $.setdata(cookie, COOKIE_KEY);
    $.setdata(uidM[1], UID_KEY);
    if ($.getdata(EXPIRED_KEY)) {
      $.setdata("", EXPIRED_KEY);
      $.msg($.name, "登录态已刷新", "下次自动签到恢复正常");
    } else if (!old) {
      $.msg($.name, "捕获成功", "已保存登录态，之后每天 00:10 自动签到");
    }
  }
  $.done({});
}

function baseHeaders(cookie) {
  return {
    "User-Agent": UA,
    "Accept": "application/json, text/plain, */*",
    "Content-Type": "application/json",
    "Origin": "https://personal-act.wps.cn",
    "Referer": "https://personal-act.wps.cn/",
    "Cookie": cookie
  };
}

function httpReq(method, url, headers, body) {
  return new Promise((resolve) => {
    const opt = { url, headers, body: body || "" };
    const cb = (err, resp, data) => resolve({ err: err ? String(err) : null, status: resp ? resp.status : 0, body: data || "" });
    if (method === "GET") $.http.get(opt, cb); else $.http.post(opt, cb);
  });
}

async function signIn() {
  const cookie = $.getdata(COOKIE_KEY);
  const uid = $.getdata(UID_KEY);
  if (!cookie || !uid) {
    notifyMsgs.push("尚未捕获登录态：请打开 WPS 任务中心/签到页一次，看到「捕获成功」后再等自动签到");
    return;
  }
  // 1. 取 RSA 公钥
  const keyRes = await httpReq("GET", "https://personal-bus.wps.cn/sign_in/v1/encrypt/key", baseHeaders(cookie));
  if (keyRes.err) { notifyMsgs.push("签到失败：取加密公钥网络错误 " + keyRes.err); return; }
  let keyJson = null;
  try { keyJson = JSON.parse(keyRes.body); } catch (e) {}
  if (!keyJson || keyJson.result !== "ok" || !keyJson.data) {
    if (keyJson && keyJson.code === 2000000) return markExpired();
    notifyMsgs.push("签到失败：取加密公钥异常 HTTP " + keyRes.status + " " + ((keyJson && keyJson.msg) || ""));
    return;
  }
  // 2. 现算加密
  const aesKey = genAesKey();
  const plain = JSON.stringify({ user_id: Number(uid), platform: 64 });
  const extra = aesCbcEncryptB64(plain, aesKey);
  const pem = b64DecodeStr(keyJson.data);
  const token = rsaEncryptB64(aesKey, pem);
  if (!extra || !token) { notifyMsgs.push("签到失败：本地加密计算异常"); return; }
  // 3. 签到
  const headers = baseHeaders(cookie);
  headers["token"] = token;
  const res = await httpReq("POST", "https://personal-bus.wps.cn/sign_in/v1/sign_in", headers,
    JSON.stringify({ encrypt: true, extra, pay_origin: "pc_ucs_rwzx_sign" }));
  if (res.err) { notifyMsgs.push("签到失败：网络错误 " + res.err); return; }
  let j = null;
  try { j = JSON.parse(res.body); } catch (e) {}
  $.setdata(JSON.stringify({ time: new Date().toISOString(), status: res.status, body: res.body.slice(0, 500) }), RESULT_KEY);
  if (!j) { notifyMsgs.push("签到失败：响应异常 HTTP " + res.status); return; }
  if (j.code === 2000000 && j.ext_msg === "userNotLogin") return markExpired();
  let signed = false, already = false;
  if (j.result === "ok") signed = true;
  else if (j.msg === "has sign") { signed = true; already = true; }
  if (!signed) { notifyMsgs.push("签到失败：" + (j.msg || ("HTTP " + res.status))); return; }
  const rewards = ((j.data && j.data.rewards) || []).map(r => r.reward_name).filter(Boolean);
  notifyMsgs.push((already ? "今日已签到" : "签到成功") + (rewards.length ? "，奖励：" + rewards.join("、") : ""));
  // 4. 积分 + 抽奖（失败不影响签到结论）
  try { await pointsAndLottery(cookie); } catch (e) { $.log("积分/抽奖异常: " + e); }
}

function markExpired() {
  $.setdata("1", EXPIRED_KEY);
  notifyMsgs.push("登录态已失效：请打开 WPS 任务中心/签到页刷新一次，看到「登录态已刷新」后自动恢复");
}

async function pointsAndLottery(cookie) {
  const referer = "https://personal-act.wps.cn/rubik2/portal/" + ACTIVITY + "/" + PAGE + "?cs_from=&mk_key=JkVKsOtv4aCLMdNdAKwUGoz9tfKeFZVKyjEe&position=mac_grzx_sign";
  const headers = baseHeaders(cookie);
  headers["Referer"] = referer;
  const url = "https://personal-act.wps.cn/activity-rubik/activity/page_info?activity_number=" + ACTIVITY + "&page_number=" + PAGE;
  const res = await httpReq("GET", url, headers);
  let j = null;
  try { j = JSON.parse(res.body); } catch (e) {}
  if (!j || j.result !== "ok" || !Array.isArray(j.data)) return;
  let times = 0, compNo = "", nodeId = "", sessionId = 2;
  for (const item of j.data) {
    if (item.type === 36 && item.task_center_user_info) {
      const info = item.task_center_user_info;
      notifyMsgs.push("当前积分 " + (info.integral || 0) + (info.advent_integral ? "，即将过期 " + info.advent_integral : ""));
    }
    if (item.type === 45 && item.lottery_v2) {
      for (const s of (item.lottery_v2.lottery_list || [])) {
        if (s.session_status === "IN_PROGRESS") {
          times = s.times || 0; compNo = item.number || ""; nodeId = item.component_node_id || "";
          if (s.session_id) sessionId = s.session_id;
        }
      }
    }
  }
  let guard = 0;
  while (times > 0 && compNo && guard < 5) {
    guard++;
    const body = JSON.stringify({
      component_uniq_number: {
        activity_number: ACTIVITY, page_number: PAGE, component_number: compNo, component_node_id: nodeId,
        filter_params: { cs_from: "", mk_key: "JkVKsOtv4aCLMdNdAKwUGoz9tfKeFZVKyjEe", position: "mac_grzx_sign" }
      },
      component_type: 45, component_action: "lottery_v2.exec", lottery_v2: { session_id: sessionId }
    });
    const lr = await httpReq("POST", "https://personal-act.wps.cn/activity-rubik/activity/component_action", headers, body);
    let lj = null;
    try { lj = JSON.parse(lr.body); } catch (e) {}
    const lv = lj && lj.data && lj.data.lottery_v2;
    if (lv && lv.success) { notifyMsgs.push("抽奖获得：" + (lv.reward_name || "未知奖品")); times--; }
    else { if (lv && lv.send_msg) notifyMsgs.push("抽奖：" + lv.send_msg); break; }
  }
}

/* ---------- 加密：AES-256-CBC + RSA PKCS#1 v1.5（纯 JS） ---------- */
function genAesKey() {
  const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
  let s = "";
  for (let i = 0; i < 22; i++) s += chars[Math.floor(Math.random() * chars.length)];
  return s + Math.floor(Date.now() / 1000);
}
function strBytes(s) { const a = []; for (let i = 0; i < s.length; i++) a.push(s.charCodeAt(i) & 0xff); return a; }
const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
function b64Encode(bytes) {
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i], b1 = bytes[i + 1], b2 = bytes[i + 2];
    out += B64[b0 >> 2] + B64[((b0 & 3) << 4) | ((b1 || 0) >> 4)];
    out += b1 === undefined ? "=" : B64[((b1 & 15) << 2) | ((b2 || 0) >> 6)];
    out += b2 === undefined ? "=" : B64[b2 & 63];
  }
  return out;
}
function b64Decode(s) {
  s = String(s).replace(/[^A-Za-z0-9+/=]/g, "");
  const bytes = [];
  for (let i = 0; i < s.length; i += 4) {
    const c = [0, 1, 2, 3].map(k => { const ch = s[i + k]; return ch === "=" || ch === undefined ? -1 : B64.indexOf(ch); });
    bytes.push((c[0] << 2) | (c[1] >> 4));
    if (c[2] >= 0) bytes.push(((c[1] & 15) << 4) | (c[2] >> 2));
    if (c[3] >= 0) bytes.push(((c[2] & 3) << 6) | c[3]);
  }
  return bytes;
}
function b64DecodeStr(s) { return b64Decode(s).map(b => String.fromCharCode(b)).join(""); }

const AES_SBOX = (() => {
  const p = new Array(256), q = new Array(256), sbox = new Array(256);
  let x = 1;
  for (let i = 0; i < 255; i++) { p[i] = x; x ^= (x << 1) ^ ((x & 0x80) ? 0x11b : 0); x &= 0xff; }
  for (let i = 0; i < 255; i++) q[p[i]] = p[(255 - i) % 255];
  q[0] = 0;
  for (let i = 0; i < 256; i++) {
    let s = q[i];
    s ^= ((q[i] << 1) | (q[i] >> 7)) & 0xff; s ^= ((q[i] << 2) | (q[i] >> 6)) & 0xff;
    s ^= ((q[i] << 3) | (q[i] >> 5)) & 0xff; s ^= ((q[i] << 4) | (q[i] >> 4)) & 0xff;
    sbox[i] = (s ^ 0x63) & 0xff;
  }
  return sbox;
})();
function aesKeyExpand(key) {
  const Nk = key.length / 4, Nr = Nk + 6, w = key.slice();
  const rcon = [1, 2, 4, 8, 16, 32, 64, 128, 27, 54, 108, 216, 171, 77];
  for (let i = Nk; i < 4 * (Nr + 1); i++) {
    let t = w.slice((i - 1) * 4, i * 4);
    if (i % Nk === 0) t = [AES_SBOX[t[1]] ^ rcon[i / Nk - 1], AES_SBOX[t[2]], AES_SBOX[t[3]], AES_SBOX[t[0]]];
    else if (Nk > 6 && i % Nk === 4) t = t.map(b => AES_SBOX[b]);
    for (let k = 0; k < 4; k++) w.push(w[(i - Nk) * 4 + k] ^ t[k]);
  }
  return { w, Nr };
}
function aesEncryptBlock(block, w, Nr) {
  const s = block.slice();
  const addRound = (r) => { for (let i = 0; i < 16; i++) s[i] ^= w[r * 16 + i]; };
  const xtime = (a) => ((a << 1) ^ ((a & 0x80) ? 0x11b : 0)) & 0xff;
  addRound(0);
  for (let r = 1; r <= Nr; r++) {
    for (let i = 0; i < 16; i++) s[i] = AES_SBOX[s[i]];
    const t = s.slice();
    for (let row = 0; row < 4; row++) for (let col = 0; col < 4; col++) s[col * 4 + row] = t[((col + row) % 4) * 4 + row];
    if (r < Nr) {
      for (let col = 0; col < 4; col++) {
        const a = s.slice(col * 4, col * 4 + 4);
        s[col * 4] = xtime(a[0]) ^ (xtime(a[1]) ^ a[1]) ^ a[2] ^ a[3];
        s[col * 4 + 1] = a[0] ^ xtime(a[1]) ^ (xtime(a[2]) ^ a[2]) ^ a[3];
        s[col * 4 + 2] = a[0] ^ a[1] ^ xtime(a[2]) ^ (xtime(a[3]) ^ a[3]);
        s[col * 4 + 3] = (xtime(a[0]) ^ a[0]) ^ a[1] ^ a[2] ^ xtime(a[3]);
      }
    }
    addRound(r);
  }
  return s;
}
function aesCbcEncryptB64(plain, aesKey) {
  let key = strBytes(aesKey);
  while (key.length < 32) key.push(0);
  key = key.slice(0, 32);
  const iv = strBytes(aesKey.slice(0, 16));
  const data = strBytes(unescape(encodeURIComponent(plain)));
  const padLen = 16 - (data.length % 16);
  for (let i = 0; i < padLen; i++) data.push(padLen);
  const { w, Nr } = aesKeyExpand(key);
  const out = [];
  let prev = iv;
  for (let i = 0; i < data.length; i += 16) {
    const block = data.slice(i, i + 16).map((b, k) => b ^ prev[k]);
    prev = aesEncryptBlock(block, w, Nr);
    out.push.apply(out, prev);
  }
  return b64Encode(out);
}

/* RSA 公钥解析（SubjectPublicKeyInfo / PKCS#1）+ PKCS#1 v1.5 加密 */
function rsaEncryptB64(msg, pem) {
  try {
    const der = b64Decode(pem.replace(/-----[^-]+-----/g, ""));
    const ints = [];
    (function walk(bytes, depth) {
      let i = 0;
      while (i < bytes.length) {
        const tag = bytes[i++];
        if (i >= bytes.length) break;
        let len = bytes[i++];
        if (len & 0x80) { const n = len & 0x7f; len = 0; for (let k = 0; k < n; k++) len = (len << 8) | bytes[i++]; }
        const val = bytes.slice(i, i + len);
        if (tag === 0x02) ints.push(val);
        else if (tag === 0x30 || tag === 0x03) walk(tag === 0x03 ? val.slice(1) : val, depth + 1);
        i += len;
      }
    })(der, 0);
    if (ints.length < 2) return "";
    const nBytes = ints[0][0] === 0 ? ints[0].slice(1) : ints[0];
    const eBytes = ints[1][0] === 0 ? ints[1].slice(1) : ints[1];
    const toBig = (bs) => bs.reduce((acc, b) => (acc << 8n) | BigInt(b), 0n);
    const n = toBig(nBytes), e = toBig(eBytes);
    const k = nBytes.length;
    const m = strBytes(msg);
    if (m.length > k - 11) return "";
    const ps = [];
    while (ps.length < k - m.length - 3) { const b = Math.floor(Math.random() * 255) + 1; ps.push(b); }
    const em = [0, 2].concat(ps, [0], m);
    let base = toBig(em), result = 1n, exp = e;
    while (exp > 0n) { if (exp & 1n) result = (result * base) % n; base = (base * base) % n; exp >>= 1n; }
    const out = [];
    let v = result;
    for (let i = 0; i < k; i++) { out.unshift(Number(v & 0xffn)); v >>= 8n; }
    return b64Encode(out);
  } catch (err) { return ""; }
}

function Env(name) {
  const isQX = typeof $task !== "undefined";
  const req = (method) => (opt, cb) => {
    if (isQX) $task.fetch({ url: opt.url, method, headers: opt.headers, body: opt.body }).then(
      (r) => cb(null, { status: r.statusCode }, r.body), (e) => cb(String(e && e.error ? e.error : e)));
    else if (method === "GET") $httpClient.get(opt, (err, resp, data) => cb(err, resp ? { status: resp.status } : null, data));
    else $httpClient.post(opt, (err, resp, data) => cb(err, resp ? { status: resp.status } : null, data));
  };
  return {
    name,
    getdata(key) { return isQX ? $prefs.valueForKey(key) : $persistentStore.read(key); },
    setdata(val, key) { return isQX ? $prefs.setValueForKey(val, key) : $persistentStore.write(val, key); },
    msg(t, s, b) { if (isQX) $notify(t, s, b); else $notification.post(t, s, b); },
    log: (...a) => console.log(a.join(" ")),
    logErr: (e) => console.log("ERROR: " + (e && e.stack ? e.stack : e)),
    done(val) { $done(val || {}); },
    http: { get: req("GET"), post: req("POST") },
  };
}
