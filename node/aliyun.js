/*
阿里云盘自动签到（Node 版 · 青龙面板 / 呆呆面板通用）
作者：少年歌行 pro｜频道：@sngxpost（https://t.me/sngxpost）

拉取方式：
  青龙：订阅管理添加仓库 https://github.com/sngxpro3/autosign.git，
        白名单填 node，定时 10 0 * * *；或脚本管理新建文件粘贴本文件内容。
  呆呆：脚本管理新建 JS 脚本粘贴本文件内容，定时 10 0 * * *。
  直链下载：https://raw.githubusercontent.com/sngxpro3/autosign/main/node/aliyun.js

填写说明：
  环境变量 ALIYUN_CHECKIN_REQ = 手机 Loon 版捕获的请求 JSON（整段粘贴，不要改格式）。
  获取方法：Loon 装同名插件打开 App/签到页捕获后，在 BoxJs 对应应用里
  复制捕获字段（aliyun_signin_reward_req）的值；或用 Loon 脚本探针导出。含登录态，不要外传。
  环境变量值为组合 JSON：{"list":<sign_in_list请求JSON>,"reward":<sign_in_reward请求JSON>}，两段分别从 BoxJs/捕获复制拼好。
  多账号：环境变量值用 & 或换行分隔多段 JSON，逐个执行。
*/
const https = require("https");
const http = require("http");
function request(method, url, headers, body) {
  return new Promise((resolve) => {
    const u = new URL(url);
    const lib = u.protocol === "http:" ? http : https;
    const req = lib.request(u, { method, headers }, (res) => {
      let d = ""; res.on("data", (c) => d += c);
      res.on("end", () => resolve({ status: res.statusCode, data: d }));
    });
    req.on("error", (e) => resolve({ err: String(e), status: 0, data: "" }));
    if (body) req.write(body);
    req.end();
  });
}
function accounts(envName) {
  const raw = process.env[envName] || "";
  return raw.split(/\n|&(?=\{)/).map(s => s.trim()).filter(Boolean).map(s => JSON.parse(s));
}

(async () => {
  await new Promise(r=>setTimeout(r,Math.floor(Math.random()*30000))); // 随机延迟0-30秒错峰
  const list = accounts("ALIYUN_CHECKIN_REQ");
  if (!list.length) return console.log("未填写环境变量 ALIYUN_CHECKIN_REQ");
  for (const acc of list) {
    const lr = await request("POST", acc.list.url, acc.list.headers, "{}");
    let lo=null; try{lo=JSON.parse(lr.data);}catch(e){}
    const infos=lo&&lo.result?lo.result.signInInfos:null;
    if (!infos || !infos.length) { console.log("列表异常 HTTP "+lr.status+"（登录态可能失效，重新捕获填写）"); continue; }
    const day=parseInt(infos[0].day,10);
    const rr = await request("POST", acc.reward.url, acc.reward.headers, JSON.stringify({signInDay:day}));
    let ro=null; try{ro=JSON.parse(rr.data);}catch(e){}
    if (rr.status===200 && ro && ro.success===true && ro.result) console.log("签到成功，获得"+(ro.result.notice||ro.result.name||"奖励"));
    else console.log("领奖异常 HTTP "+rr.status+" "+rr.data.slice(0,150)+"（今日可能已领取或登录态失效）");
  }
})();
