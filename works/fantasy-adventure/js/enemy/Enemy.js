/* 岩石怪：在固定区间内来回巡逻 */
window.FA = window.FA || {};

FA.Enemy = function (cfg) {
  this.x = cfg.x; this.y = cfg.y;
  this.homeX = cfg.x;
  this.w = 44; this.h = 36;
  this.x1 = cfg.x1; this.x2 = cfg.x2;
  this.dir = 1;
  this.speed = cfg.speed || 1.15;   // V2.0：关卡可配置速度（难度递进）
  this.alive = true;
  this.dieTimer = 0;
  this.walk = 0;
};

FA.Enemy.prototype.update = function () {
  if (!this.alive) {
    this.dieTimer++;
    return;
  }
  this.x += this.dir * this.speed;
  this.walk += 0.2;
  if (this.x <= this.x1) { this.x = this.x1; this.dir = 1; }
  if (this.x + this.w >= this.x2) { this.x = this.x2 - this.w; this.dir = -1; }
};

FA.Enemy.prototype.hitbox = function () {
  return { x: this.x, y: this.y, w: this.w, h: this.h };
};

FA.Enemy.prototype.draw = function (ctx) {
  if (!this.alive && this.dieTimer > 14) return;
  ctx.save();
  ctx.translate(this.x, this.y);

  if (!this.alive) {
    // 被踩扁
    ctx.fillStyle = '#7d6b5d';
    ctx.beginPath();
    ctx.ellipse(this.w / 2, this.h - 5, this.w / 2 + 4, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  var bob = Math.sin(this.walk) * 1.5;
  // 身体（岩石质感）
  ctx.fillStyle = '#8a7666';
  this.roundRect(ctx, 0, 4 + bob, this.w, this.h - 4, 9);
  ctx.fill();
  ctx.fillStyle = '#6f5d50';
  this.roundRect(ctx, 4, this.h - 14 + bob, this.w - 8, 9, 4);
  ctx.fill();
  // 石块裂纹
  ctx.strokeStyle = 'rgba(60,48,40,.5)'; ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(10, 12 + bob); ctx.lineTo(17, 19 + bob); ctx.lineTo(12, 26 + bob);
  ctx.moveTo(32, 10 + bob); ctx.lineTo(28, 18 + bob); ctx.lineTo(35, 24 + bob);
  ctx.stroke();
  // 眼睛（朝移动方向）
  var ex = this.dir > 0 ? this.w - 15 : 7;
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(ex, 14 + bob, 5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(ex + this.dir * 10, 14 + bob, 5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2b2b2b';
  ctx.beginPath(); ctx.arc(ex + this.dir * 1.6, 14 + bob, 2.2, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(ex + this.dir * 10 + this.dir * 1.6, 14 + bob, 2.2, 0, Math.PI * 2); ctx.fill();
  // 脚
  ctx.fillStyle = '#5c4c41';
  var step = Math.sin(this.walk * 2) * 2;
  ctx.fillRect(6, this.h - 3 + bob + step * 0.3, 10, 4);
  ctx.fillRect(this.w - 16, this.h - 3 + bob - step * 0.3, 10, 4);
  ctx.restore();
};

FA.Enemy.prototype.roundRect = function (ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
};
