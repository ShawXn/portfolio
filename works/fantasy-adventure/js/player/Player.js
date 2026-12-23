/* ============================================================
   玩家「小冒险家」：状态机 + 简易物理 + 程序化动画
   状态：Idle / Run / Jump / Fall / Hurt / Dead
   ============================================================ */
window.FA = window.FA || {};

FA.Player = function (x, y) {
  this.startX = x; this.startY = y;
  this.w = 34; this.h = 44;
  this.reset();
};

FA.Player.prototype.reset = function () {
  this.x = this.startX; this.y = this.startY;
  this.vx = 0; this.vy = 0;
  this.face = 1;
  this.state = 'idle';
  this.isGrounded = false;
  this.coyote = 0;          // 离开平台后的宽限帧，手感更宽容
  this.invincible = 0;      // 受伤后的无敌帧
  this.anim = 0;
};

FA.Player.prototype.hurt = function () {
  if (this.invincible > 0) return false;
  this.invincible = 90;
  this.vy = -6;
  this.vx = -this.face * 4;
  return true;
};

FA.Player.prototype.update = function (input, physics) {
  if (this.state === 'dead') {
    // 死亡小动画：弹起后坠落
    this.vy += physics.gravity;
    this.y += this.vy;
    return;
  }

  // —— 水平 ——
  var accel = 0.4, maxSpeed = 3.0;    // V1.0.3：进一步放慢
  var k = input.keys; // 键位状态在 input.keys 里（left/right/jump）
  if (k.left)  { this.vx -= accel; this.face = -1; }
  if (k.right) { this.vx += accel; this.face = 1; }
  if (!k.left && !k.right) this.vx *= this.isGrounded ? 0.78 : 0.92;
  this.vx = Math.max(-maxSpeed, Math.min(maxSpeed, this.vx));
  if (Math.abs(this.vx) < 0.05) this.vx = 0;

  // —— 跳跃（含土狼时间 + 可变跳高）——
  if (this.isGrounded) this.coyote = 6;
  else if (this.coyote > 0) this.coyote--;

  if (input.consumeJump() && this.coyote > 0) {
    this.vy = -physics.jumpForce;
    this.coyote = 0;
    this.isGrounded = false;
    FA.Audio.jump();
  }
  if (!input.keys.jump && this.vy < -4) this.vy = -4; // 松开跳跃键→短跳

  // —— 重力 ——
  this.vy += physics.gravity;
  this.vy = Math.min(this.vy, physics.maxFall);

  if (this.invincible > 0) this.invincible--;
  this.anim += Math.abs(this.vx) * 0.6;
};

FA.Player.prototype.setGrounded = function (g) {
  if (g && !this.isGrounded) this.coyote = 6;
  this.isGrounded = g;
};

FA.Player.prototype.updateState = function () {
  if (this.state === 'dead') return;
  if (!this.isGrounded) this.state = this.vy < 0 ? 'jump' : 'fall';
  else if (Math.abs(this.vx) > 0.3) this.state = 'run';
  else this.state = 'idle';
};

/* ---------- 程序化绘制 ---------- */
FA.Player.prototype.draw = function (ctx) {
  if (this.invincible > 0 && Math.floor(this.invincible / 4) % 2 === 0 && this.state !== 'dead') {
    return; // 无敌帧闪烁
  }
  var f = this.face;
  ctx.save();
  ctx.translate(this.x + this.w / 2, this.y);
  ctx.scale(f, 1);

  var run = this.state === 'run' ? Math.sin(this.anim) : 0;
  var dead = this.state === 'dead';

  if (dead) {
    ctx.rotate(Math.min(1.4, this.vy * 0.03));
  }

  // 腿
  ctx.fillStyle = '#3d5a3a';
  if (this.state === 'jump' || this.state === 'fall') {
    ctx.fillRect(-10, 34, 8, 10); ctx.fillRect(3, 32, 8, 10);
  } else {
    ctx.fillRect(-10 + run * 4, 34, 8, 10);
    ctx.fillRect(3 - run * 4, 34, 8, 10);
  }
  // 鞋
  ctx.fillStyle = '#6b4a2b';
  ctx.fillRect(-11 + run * 4, 42, 10, 4);
  ctx.fillRect(2 - run * 4, 42, 10, 4);
  // 身体（探险服）
  ctx.fillStyle = '#2f7d4f';
  this.roundRect(ctx, -9, 16, 18, 20, 5); ctx.fill();
  ctx.fillStyle = '#276b43';
  ctx.fillRect(-9, 28, 18, 4); // 腰带
  // 背包
  ctx.fillStyle = '#8a5a2b';
  this.roundRect(ctx, -15, 18, 7, 12, 2); ctx.fill();
  // 头
  ctx.fillStyle = '#ffd9b3';
  ctx.beginPath(); ctx.arc(1, 8, 9, 0, Math.PI * 2); ctx.fill();
  // 眼睛
  ctx.fillStyle = '#2b2b2b';
  ctx.beginPath(); ctx.arc(5, 7, 1.6, 0, Math.PI * 2); ctx.fill();
  // 帽子（红色冒险帽）
  ctx.fillStyle = '#d9482f';
  ctx.beginPath();
  ctx.arc(0, 4, 10, Math.PI, 0);
  ctx.closePath(); ctx.fill();
  ctx.fillRect(-12, 2.5, 20, 3);
  ctx.fillStyle = '#b23522';
  ctx.fillRect(-2, -9, 4, 4); // 帽顶
  ctx.restore();
};

FA.Player.prototype.roundRect = function (ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
};
