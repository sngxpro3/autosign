/*
移动云盘自动签到（双模式：http-request 捕获 + cron 重放）
作者：少年歌行 pro｜频道：@sngxpost（https://t.me/sngxpost）

原理（2026-12-27 Loon MCP 实抓）：签到页 GET
https://m.mcloud.139.com/ycloud/signin/page/startSignIn，
响应 JSON code=0，result.todaySignIn 表示今日是否已签，signInPoints 为签到云朵/积分，
signCount 为本月签到天数；签到前页面还会请求 getCode。
本脚本捕获 startSignIn 与 getCode 完整请求存本地，cron 先重放 getCode 再重放签到。
需 MITM 声明 m.mcloud.139.com。登录态只存本地，不打日志、不进通知。
失效流程（统一规范）：判定失效写标记并通知开 App 刷新；
捕获到新登录态且标记存在时弹窗「登录态已刷新」清标记；日常刷新静默。

[Loon]
[Script]
http-request ^https://m\.mcloud\.139\.com/ycloud/signin/page/(startSignIn|getCode) script-path=caiyun-checkin.js, timeout=10, tag=移动云盘获取签到请求
cron "9 0 * * *" script-path=caiyun-checkin.js, timeout=60, tag=移动云盘签到
[MITM]
hostname = m.mcloud.139.com
使用方法：装插件开 MitM 后打开移动云盘签到页，看到「捕获成功」即完成；
之后每天 00:09 自动签到。失效时重开签到页刷新。
*/

const $ = new Env("移动云盘签到");
const REQ_KEY = "caiyun_checkin_req";
const CODE_KEY = "caiyun_checkin_code_req";
const NOTIFY_KEY = "caiyun_notify";
const RESULT_KEY = "caiyun_last_result";
const EXPIRED_KEY = "caiyun_token_expired";
const AUTH_KEY = "caiyun_authorization";
const BASIC_KEY = "caiyun_basic_auth";
const notifyMsgs = [];
let currentJwt = "";

!(async () => {
  if (typeof $request !== "undefined" && $request && $request.url) { getRequest(); return; }
  await new Promise(r=>setTimeout(r,Math.floor(Math.random()*30000))); // 随机延迟0-30秒错峰
  await signIn();
  await extraRewards().catch(() => {});
  if (notifyMsgs.length && notifyEnabled()) $.msg($.name, "", notifyMsgs.join("\n"));
})().catch((e) => $.logErr(e)).finally(() => $.done());

function notifyEnabled() { const v = $.getdata(NOTIFY_KEY); return v !== "false" && v !== false; }

function getRequest() {
  const headers = {};
  for (const k of Object.keys($request.headers || {})) {
    if (/^(host|content-length|connection|accept-encoding)$/i.test(k)) continue;
    headers[k] = $request.headers[k];
  }
  const basic = headers["Authorization"] || headers["authorization"];
  if (basic && /^Basic\s/i.test(basic)) {
    const oldBasic = $.getdata(BASIC_KEY);
    $.setdata(basic, BASIC_KEY);
    if (!oldBasic) $.msg($.name, "保活捕获成功", "已保存长期 authorization，之后自动续期签到");
    else if ($.getdata(EXPIRED_KEY) === "1") { $.setdata("", EXPIRED_KEY); $.msg($.name, "登录态已刷新", "失效的登录态已更新，下次自动签到恢复正常"); }
  }
  if ($request.url.indexOf("m.mcloud.139.com") < 0) { $.done({}); return; }
  const auth = headers["jwttoken"];
  if (auth && auth.length > 40) {
    const oldAuth = $.getdata(AUTH_KEY);
    $.setdata(auth, AUTH_KEY);
    if (!oldAuth) $.msg($.name, "保活捕获成功", "已保存长期 authorization，之后自动续期签到");
  }
  const req = { url: $request.url, method: "GET", headers, time: Date.now() };
  if ($request.url.indexOf("getCode") >= 0) { $.setdata(JSON.stringify(req), CODE_KEY); $.done({}); return; }
  const old = $.getdata(REQ_KEY);
  $.setdata(JSON.stringify(req), REQ_KEY);
  if (!old) $.msg($.name, "捕获成功", "已保存签到请求，之后每天自动签到");
  else if ($.getdata(EXPIRED_KEY) === "1") {
    $.setdata("", EXPIRED_KEY);
    $.msg($.name, "登录态已刷新", "失效的登录态已更新，下次自动签到恢复正常");
  }
  $.done({});
}

function md5hex(str) {
  // 标准 MD5 实现（公开算法）
  function rl(n,c){return (n<<c)|(n>>>(32-c));}
  function add(x,y){const l=(x&0xffff)+(y&0xffff);const m=(x>>16)+(y>>16)+(l>>16);return (m<<16)|(l&0xffff);}
  const K=[];for(let i=0;i<64;i++)K[i]=Math.floor(Math.abs(Math.sin(i+1))*4294967296);
  const S=[7,12,17,22,7,12,17,22,7,12,17,22,7,12,17,22,5,9,14,20,5,9,14,20,5,9,14,20,5,9,14,20,4,11,16,23,4,11,16,23,4,11,16,23,4,11,16,23,6,10,15,21,6,10,15,21,6,10,15,21,6,10,15,21];
  const bytes=[];for(let i=0;i<str.length;i++)bytes.push(str.charCodeAt(i)&0xff);
  const bitLen=bytes.length*8;bytes.push(0x80);while(bytes.length%64!==56)bytes.push(0);
  for(let i=0;i<8;i++)bytes.push(Math.floor(bitLen/Math.pow(2,8*i))&0xff);
  let a0=0x67452301,b0=0xefcdab89,c0=0x98badcfe,d0=0x10325476;
  for(let off=0;off<bytes.length;off+=64){
    const M=[];for(let i=0;i<16;i++)M[i]=bytes[off+i*4]|(bytes[off+i*4+1]<<8)|(bytes[off+i*4+2]<<16)|(bytes[off+i*4+3]<<24);
    let A=a0,B=b0,C=c0,D=d0;
    for(let i=0;i<64;i++){
      let F,g;
      if(i<16){F=(B&C)|(~B&D);g=i;}else if(i<32){F=(D&B)|(~D&C);g=(5*i+1)%16;}
      else if(i<48){F=B^C^D;g=(3*i+5)%16;}else{F=C^(B|~D);g=(7*i)%16;}
      F=add(add(add(F,A),K[i]),M[g]);A=D;D=C;C=B;B=add(B,rl(F,S[i]));
    }
    a0=add(a0,A);b0=add(b0,B);c0=add(c0,C);d0=add(d0,D);
  }
  return [a0,b0,c0,d0].map(n=>{let h="";for(let i=0;i<4;i++)h+=("0"+((n>>(8*i))&0xff).toString(16)).slice(-2);return h;}).join("");
}
function uuid(){return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g,c=>{const r=Math.random()*16|0;return (c==="x"?r:(r&0x3|0x8)).toString(16);});}
function httpReq(method,url,headers,body){
  return new Promise(resolve=>{
    const opt={url,headers,body};
    const cb=(err,resp,data)=>resolve({err,status:resp?resp.status:0,data:String(data||"")});
    if(method==="POST")$.http.post(opt,cb);else $.http.get(opt,cb);
  });
}
async function freshJwt(){
  const basic=$.getdata(BASIC_KEY); if(!basic)return "";
  let dec="";try{dec=atob(basic.replace(/^Basic\s+/i,""));}catch(e){return "";}
  const parts=dec.split(":"); if(parts.length<3)return "";
  const account=parts[1];
  const qr=await httpReq("POST","https://user-njs.yun.139.com/user/querySpecTokenV2",
    {"Authorization":basic,"Content-Type":"application/json","User-Agent":"MCloudApp/10.3.0","Referer":"https://yun.139.com/w/","Accept":"application/json"},
    JSON.stringify({account,toSourceId:"001005"}));
  let qo=null;try{qo=JSON.parse(qr.data);}catch(e){}
  let sso=qo&&qo.data?qo.data.token:"";
  if(!sso){
    const qr2=await httpReq("POST","https://orches.yun.139.com/orchestration/auth-rebuild/token/v1.0/querySpecToken",
      {"Authorization":basic,"Content-Type":"application/json","User-Agent":"MCloudApp/10.3.0","Accept":"*/*"},
      JSON.stringify({account,toSourceId:"001005"}));
    let qo2=null;try{qo2=JSON.parse(qr2.data);}catch(e){}
    sso=qo2&&qo2.data?qo2.data.token:"";
  }
  if(!sso)return "";
  const SALT="sekaMdYYLIZfbCfm";
  const rid=uuid(),nonce=uuid(),ts=String(Date.now());
  const sig=md5hex(SALT+rid+ts+nonce+SALT);
  const ref="https://m.mcloud.139.com/portal/mobilecloud/index.html?path=newsignin&sourceid=1097&enableShare=1&token="+sso;
  const tr=await httpReq("POST","https://m.mcloud.139.com/ycloud/auth-service/auth/tyrzLogin",
    {"Content-Type":"application/json;charset=UTF-8","x-request-id":rid,"x-timestamp":ts,"x-nonce":nonce,"x-signature":sig,"showLoading":"true","Origin":"https://m.mcloud.139.com","Referer":ref,"X-Requested-With":"com.chinamobile.mcloud","activityid":"sign_in_3","appversion":"13.2.5.0","Accept":"*/*"},
    JSON.stringify({token:sso,openAccount:0,marketName:"sign_in_3",sourceId:"1097"}));
  let to=null;try{to=JSON.parse(tr.data);}catch(e){}
  return to&&to.code===0&&to.result?to.result.token||"":"";
}

function get(req) {
  return new Promise((resolve) => {
    $.http.get({ url: req.url, headers: req.headers }, (err, resp, data) =>
      resolve({ err, status: resp ? resp.status : 0, data: String(data || "") }));
  });
}

async function signIn() {
  const raw = $.getdata(REQ_KEY);
  if (!raw) { notifyMsgs.push("尚未捕获签到请求，请先打开一次移动云盘签到页"); return; }
  let req; try { req = JSON.parse(raw); } catch (e) { notifyMsgs.push("捕获数据损坏，请重开签到页刷新"); return; }
  let auth = $.getdata(AUTH_KEY);
  const fresh = await freshJwt().catch(() => "");
  if (fresh) { auth = fresh; $.setdata(fresh, AUTH_KEY); }
  if (auth) { currentJwt = auth; req.headers = req.headers || {}; req.headers["jwttoken"] = auth; req.headers["jwtToken"] = auth; delete req.headers["cookie"]; delete req.headers["Cookie"]; }
  const codeRaw = $.getdata(CODE_KEY);
  if (codeRaw) { try { await get(JSON.parse(codeRaw)); } catch (e) {} }
  let r = await get(req);
  if (r.err) r = await get(req);
  if (r.err) { notifyMsgs.push("签到请求失败：" + r.err); return; }
  $.setdata(JSON.stringify({ time: new Date().toISOString(), status: r.status, body: r.data.slice(0, 500) }), RESULT_KEY);
  let obj = null; try { obj = JSON.parse(r.data); } catch (e) {}
  const res = obj && obj.result ? obj.result : {};
  if (r.status === 200 && obj && obj.code === 0 && (res.todaySignIn === true || res.signCount > 0)) {
    notifyMsgs.push("签到成功，今日积分 " + (res.signInPoints || 0) + "\n本月已签 " + (res.signCount || "?") + " 天"); }
  else if (r.status === 200 && obj && obj.code === 0)
    notifyMsgs.push("签到接口已响应，今日状态未确认（todaySignIn=" + res.todaySignIn + "）");
  else if (r.status === 401 || r.status === 403 || (obj && (obj.code === 401 || obj.code === 403 || /token|login|unauth/i.test(String(obj.msg || obj.message || ""))))) {
    $.setdata("1", EXPIRED_KEY);
    notifyMsgs.push("登录态已失效，HTTP " + r.status + " " + r.data.slice(0, 100) + "；请打开移动云盘签到页刷新，刷新成功会再通知");
  } else {
    notifyMsgs.push("签到失败（未判登录失效），HTTP " + r.status + " " + r.data.slice(0, 100));
  }
}

// 额外奖励领取（参考 smallfawn ydyp 编排，2027-01-02 实测接口存活）：
// 云朵领取、连续备份奖励、膨胀云朵、消息推送任务奖励；每项故障隔离，失败不拖垮签到
async function extraRewards() {
  const jwt = currentJwt || $.getdata(AUTH_KEY);
  if (!jwt) return;
  const H = { "jwttoken": jwt, "jwtToken": jwt, "Content-Type": "application/json", "Accept": "*/*" };
  const call = async (method, url, body) => {
    const r = await httpReq(method, url, H, body || "");
    let o = null; try { o = JSON.parse(r.data); } catch (e) {}
    return { status: r.status, o };
  };
  const base = "https://caiyun.feixin.10086.cn/market";
  try {
    const { o } = await call("GET", base + "/signin/page/receive");
    if (o && o.code === 0 && o.result) notifyMsgs.push("云朵领取：待领 " + (o.result.receive || 0) + "，总数 " + (o.result.total || 0));
  } catch (e) {}
  try {
    const { o } = await call("GET", base + "/backupgift/info");
    if (o && o.code === 0 && o.result) {
      if (o.result.state === 0) {
        const r2 = await call("GET", base + "/backupgift/receive");
        notifyMsgs.push("连续备份奖励：" + ((r2.o && r2.o.result && r2.o.result.result) || (r2.o && r2.o.msg) || "已尝试领取"));
      } else if (o.result.state === 1) notifyMsgs.push("连续备份奖励：本月已领取");
    }
  } catch (e) {}
  try {
    const { o } = await call("GET", base + "/signin/page/taskExpansion");
    if (o && o.code === 0 && o.result && o.result.preMonthBackup && !o.result.curMonthBackupTaskAccept) {
      const r2 = await call("GET", base + "/signin/page/receiveTaskExpansion?acceptDate=" + encodeURIComponent(o.result.acceptDate || ""));
      notifyMsgs.push("膨胀云朵领取：" + ((r2.o && r2.o.result && r2.o.result.cloudCount) || (r2.o && r2.o.msg) || "已尝试领取"));
    }
  } catch (e) {}
  try {
    const { o } = await call("GET", base + "/msgPushOn/task/status");
    if (o && o.code === 0 && o.result && o.result.pushOn === 1) {
      for (const t of [1, 2]) {
        const key = t === 1 ? "firstTaskStatus" : "secondTaskStatus";
        if ([2, 3].includes(o.result[key])) {
          const r2 = await call("POST", base + "/msgPushOn/task/obtain", JSON.stringify({ type: t }));
          notifyMsgs.push("消息推送任务奖励" + t + "：" + ((r2.o && r2.o.result && r2.o.result.description) || "已处理"));
        }
      }
    }
  } catch (e) {}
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
    }, get: (opt, cb) => {
      if (isQX) $task.fetch({ url: opt.url, method: "GET", headers: opt.headers }).then(
        (r) => cb(null, { status: r.statusCode }, r.body), (e) => cb(String(e && e.error ? e.error : e)));
      else $httpClient.get(opt, (err, resp, data) => cb(err, resp ? { status: resp.status } : null, data));
    } },
  };
}
