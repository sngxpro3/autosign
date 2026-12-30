// 一汽大众开屏广告过滤 作者：少年歌行 pro｜频道：@sngxpost
let body = $response.body;
try {
  const obj = JSON.parse(body);
  if (Array.isArray(obj.data)) {
    const before = obj.data.length;
    obj.data = obj.data.filter(function (it) {
      const code = it && it.contentInfo && it.contentInfo.showPositionCode || "";
      return code.indexOf("OPEN_SCREEN") === -1;
    });
    obj.total = obj.data.length;
    body = JSON.stringify(obj);
    $notification.post("一汽大众去开屏", "过滤 " + (before - obj.data.length) + " 条", $request.url);
  }
} catch (e) { $notification.post("一汽大众去开屏", "脚本错误", String(e)); }
$done({ body: body });
