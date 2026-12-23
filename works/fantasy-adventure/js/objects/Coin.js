/* 金币：旋转动画 + 收集判定 */
window.FA = window.FA || {};

FA.Coin = function (x, y) {
  this.x = x; this.y = y;
  this.r = 10;
  this.collected = false;
  this.phase = Math.random() * Math.PI * 2;
};

FA.Coin.prototype.update = function (tick) {
  this.phase += 0.08;
};

FA.Coin.prototype.draw = function (ctx) {
  if (this.collected) return;
  var squish = Math.abs(Math.cos(this.phase)); // 模拟绕纵轴旋转
  var w = Math.max(2.5, this.r * squish);
  ctx.save();
  ctx.translate(this.x, this.y + Math.sin(this.phase * 0.7) * 2);
  // 外圈
  ctx.fillStyle = '#f5b301';
  ctx.beginPath();
  ctx.ellipse(0, 0, w, this.r, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd95e';
  ctx.beginPath();
  ctx.ellipse(0, 0, w * 0.62, this.r * 0.62, 0, 0, Math.PI * 2);
  ctx.fill();
  if (w > 5) {
    ctx.fillStyle = '#f5b301';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('$', 0, 0.5);
  }
  ctx.restore();
};
