// 一汽大众开屏广告过滤 作者：少年歌行 pro｜频道：@sngxpost
let body = $response.body;
try {
  const obj = JSON.parse(body);
  if (Array.isArray(obj.data)) {
    obj.data = obj.data.filter(function (it) {
      const code = it && it.contentInfo && it.contentInfo.showPositionCode || "";
      return code.indexOf("OPEN_SCREEN") === -1;
    });
    obj.total = obj.data.length;
    body = JSON.stringify(obj);
  }
} catch (e) {}
$done({ body: body });
