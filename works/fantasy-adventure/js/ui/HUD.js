/* ============================================================
   HUD：游戏内顶部信息条（生命 / 金币 / 分数 / 关卡名）
   ============================================================ */
window.FA = window.FA || {};

FA.HUD = {
  drawHeart: function (ctx, x, y, s, full) {
    ctx.save();
    ctx.translate(x, y);
    ctx.beginPath();
    ctx.moveTo(0, s * 0.35);
    ctx.bezierCurveTo(0, -s * 0.15, -s * 0.55, -s * 0.15, -s * 0.55, s * 0.2);
    ctx.bezierCurveTo(-s * 0.55, s * 0.5, 0, s * 0.75, 0, s);
    ctx.bezierCurveTo(0, s * 0.75, s * 0.55, s * 0.5, s * 0.55, s * 0.2);
    ctx.bezierCurveTo(s * 0.55, -s * 0.15, 0, -s * 0.15, 0, s * 0.35);
    ctx.closePath();
    if (full) {
      ctx.fillStyle = '#ff5a5a';
      ctx.fill();
      ctx.strokeStyle = '#a03030';
    } else {
      ctx.fillStyle = 'rgba(255,255,255,.14)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.35)';
    }
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  },

  drawCoinIcon: function (ctx, x, y) {
    ctx.fillStyle = '#f5b301';
    ctx.beginPath(); ctx.arc(x, y, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd95e';
    ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.fill();
  },

  draw: function (ctx, game) {
    ctx.save();
    // 顶部半透明条
    var g = ctx.createLinearGradient(0, 0, 0, 56);
    g.addColorStop(0, 'rgba(10,18,34,.72)');
    g.addColorStop(1, 'rgba(10,18,34,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 960, 56);

    // 生命
    for (var i = 0; i < 3; i++) {
      this.drawHeart(ctx, 34 + i * 30, 16, 13, i < game.lives);
    }
    // 金币
    this.drawCoinIcon(ctx, 148, 24);
    ctx.fillStyle = '#ffe9a8';
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText('× ' + game.coinsCollected, 162, 25);
    // 分数
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 21px sans-serif';
    ctx.fillText('SCORE  ' + game.score, 480, 25);
    // 关卡
    ctx.textAlign = 'right';
    ctx.fillStyle = '#9fd0ff';
    ctx.font = '14px sans-serif';
    ctx.fillText(game.level.name, 944, 18);
    // 进度
    var prog = Math.min(1, (game.player.x / (game.level.goal.x - 60)));
    ctx.fillStyle = 'rgba(255,255,255,.18)';
    ctx.fillRect(794, 30, 150, 6);
    ctx.fillStyle = '#57e389';
    ctx.fillRect(794, 30, 150 * prog, 6);
    ctx.restore();
  }
};
