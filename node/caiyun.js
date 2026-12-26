/*
移动云盘自动签到（Node 版 · 青龙面板 / 呆呆面板通用）
作者：少年歌行 pro｜频道：@sngxpost（https://t.me/sngxpost）

拉取方式：
  青龙：订阅管理添加仓库 https://github.com/sngxpro3/autosign.git，
        白名单填 node，定时 10 0 * * *；或脚本管理新建文件粘贴本文件内容。
  呆呆：脚本管理新建 JS 脚本粘贴本文件内容，定时 10 0 * * *。
  直链下载：https://raw.githubusercontent.com/sngxpro3/autosign/main/node/caiyun.js

填写说明：
  环境变量 CAIYUN_CHECKIN_REQ = 手机 Loon 版捕获的请求 JSON（整段粘贴，不要改格式）。
  获取方法：Loon 装同名插件打开 App/签到页捕获后，在 BoxJs 对应应用里
  复制捕获字段（caiyun_checkin_req）的值；或用 Loon 脚本探针导出。含登录态，不要外传。
  可选环境变量 CAIYUN_CODE_REQ = getCode 请求 JSON，填了会先重放 getCode。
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
  const list = accounts("CAIYUN_CHECKIN_REQ");
  if (!list.length) return console.log("未填写环境变量 CAIYUN_CHECKIN_REQ");
  const codes = accounts("CAIYUN_CODE_REQ");
  for (let i=0;i<list.length;i++) {
    if (codes[i]) await request("GET", codes[i].url, codes[i].headers, "");
    const r = await request("GET", list[i].url, list[i].headers, "");
    let o=null; try{o=JSON.parse(r.data);}catch(e){}
    const res=o&&o.result?o.result:{};
    if (r.status===200 && o && o.code===0 && res.todaySignIn===true)
      console.log("签到成功，本月已签 "+res.signCount+" 天，签到积分 "+res.signInPoints);
    else console.log("签到异常 HTTP "+r.status+" "+r.data.slice(0,150)+"（登录态可能失效，重新捕获填写）");
  }
})();
