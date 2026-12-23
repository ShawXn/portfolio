/* ============================================================
   碰撞系统：AABB
   - moveAndCollide: 先水平移动并解决水平碰撞，再垂直移动并落地/顶头
   - rectVsCoins: 圆与矩形
   ============================================================ */
window.FA = window.FA || {};

FA.Collision = {
  aabb: function (a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x &&
           a.y < b.y + b.h && a.y + a.h > b.y;
  },

  /* 移动实体并与平台碰撞。返回 { landed, hitCeiling, hitWall } */
  moveAndCollide: function (e, platforms) {
    var res = { landed: false, hitCeiling: false, hitWall: false };

    // —— X 轴 ——
    e.x += e.vx;
    var box = { x: e.x, y: e.y, w: e.w, h: e.h };
    for (var i = 0; i < platforms.length; i++) {
      var p = platforms[i];
      if (!this.aabb(box, p)) continue;
      // 角落擦过（垂直重叠 ≤ 12px）不当作墙：交给 Y 轴做顶头/落地处理，
      // 避免上升期擦到浮台边角被水平瞬移推走的 jank，并获得边缘容错落地手感
      var vPen = Math.min(box.y + box.h, p.y + p.h) - Math.max(box.y, p.y);
      if (vPen <= 12) continue;
      if (e.vx > 0) { e.x = p.x - e.w; res.hitWall = true; }
      else if (e.vx < 0) { e.x = p.x + p.w; res.hitWall = true; }
      e.vx = 0;
      box.x = e.x;
    }

    // —— Y 轴 ——
    e.y += e.vy;
    box.y = e.y;
    e.setGrounded ? e.setGrounded(false) : (e.isGrounded = false);
    for (var j = 0; j < platforms.length; j++) {
      var q = platforms[j];
      if (!this.aabb(box, q)) continue;
      if (e.vy > 0) {
        e.y = q.y - e.h;
        res.landed = true;
        if (e.setGrounded) e.setGrounded(true); else e.isGrounded = true;
      } else if (e.vy < 0) {
        e.y = q.y + q.h;
        res.hitCeiling = true;
      }
      e.vy = 0;
      box.y = e.y;
    }
    return res;
  },

  /* 圆与矩形相交（金币收集用） */
  circleRect: function (cx, cy, r, rect) {
    var nx = Math.max(rect.x, Math.min(cx, rect.x + rect.w));
    var ny = Math.max(rect.y, Math.min(cy, rect.y + rect.h));
    var dx = cx - nx, dy = cy - ny;
    return dx * dx + dy * dy <= r * r;
  }
};
