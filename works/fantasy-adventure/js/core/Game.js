/* ============================================================
   游戏核心：状态机（MENU/PLAYING/PAUSED/WIN/GAMEOVER）
   游戏循环、关卡装载、实体调度、背景绘制、结算界面
   ============================================================ */
window.FA = window.FA || {};

FA.Game = (function () {
  var VIEW_W = 960, VIEW_H = 540;
  // V1.0.3：跳跃更柔和（上升/下落都放慢），滞空距离保持能越过最宽的坑
  var PHYSICS = { gravity: 0.42, jumpForce: 11, maxFall: 12 };
  var STATE = { MENU: 'menu', PLAYING: 'playing', PAUSED: 'paused', WIN: 'win', GAMEOVER: 'gameover' };

  var canvas, ctx;
  var state = STATE.MENU;
  var tick = 0;
  var buttons = [];        // 当前界面的可点击按钮

  var level = null, player = null, camera = null;
  var platforms = [], coins = [], enemies = [], particles = [];
  var lives = 3, score = 0, coinsCollected = 0;
  var flagWave = 0;
  var clouds = [];

  /* ---------------- 多关卡（V2.0） ---------------- */
  var currentLevel = 0;      // 当前关卡索引（0-based）
  var levelStartScore = 0;   // 本关开始时的分数（重试本关时恢复）
  var LS_PROGRESS = 'fa_progress';
  var maxUnlocked = 1;       // 已解锁的最高关（1-based，用于关卡选择/继续冒险）

  function loadProgress() {
    try {
      var v = parseInt(localStorage.getItem(LS_PROGRESS) || '1', 10);
      if (v >= 1 && v <= FA.LEVELS.length) maxUnlocked = v;
    } catch (e) {}
  }
  function unlockLevel(idx1based) {
    if (idx1based > maxUnlocked) {
      maxUnlocked = Math.min(idx1based, FA.LEVELS.length);
      try { localStorage.setItem(LS_PROGRESS, String(maxUnlocked)); } catch (e) {}
    }
  }

  /* ---------------- 关卡装载 ---------------- */
  function loadLevel(idx) {
    currentLevel = idx;
    level = FA.LEVELS[idx];
    platforms = level.platforms.map(function (p) {
      return { x: p.x, y: p.y, w: p.w, h: p.h, type: p.type };
    });
    coins = level.coins.map(function (c) { return new FA.Coin(c.x, c.y); });
    enemies = level.enemies.map(function (e) { return new FA.Enemy(e); });
    particles = [];
    player = new FA.Player(level.playerStart.x, level.playerStart.y);
    camera = new FA.Camera(VIEW_W, level.width);
    coinsCollected = 0;
  }

  // 从关卡选择 / 继续冒险进入：分数从零累计
  function startLevel(idx) {
    lives = 3; score = 0;
    levelStartScore = 0;
    loadLevel(idx);
    setState(STATE.PLAYING);
  }

  // 旧的开始方式：从第一关全新开始
  function startGame() {
    startLevel(0);
  }

  // 过关后进入下一关：分数延续累计
  function nextLevel() {
    var carry = score;
    startLevel(currentLevel + 1);
    score = carry;
    levelStartScore = carry;
  }

  // GAMEOVER 后重试本关：恢复本关开始时的分数
  function retryLevel() {
    lives = 3;
    score = levelStartScore;
    loadLevel(currentLevel);
    setState(STATE.PLAYING);
  }

  function respawn() {
    // 重置玩家与敌人；已收集的金币保留，避免重复刷分
    enemies.forEach(function (e) {
      e.alive = true; e.dieTimer = 0;
      e.x = e.homeX; e.dir = 1;
    });
    player.reset();
    setState(STATE.PLAYING);
  }

  /* ---------------- 状态与按钮 ---------------- */
  function setState(s) {
    state = s;
    buttons = [];
    FA.Input.clear();
    if (s === STATE.MENU) {
      showLevelSelect = false;
      if (maxUnlocked > 1) {
        addButton('继续冒险 · 第' + maxUnlocked + '关', function () { startLevel(maxUnlocked - 1); });
        addButton('开始新冒险', function () { startLevel(0); });
        addButton('选择关卡', function () { showLevelSelect = true; });
      } else {
        addButton('开始冒险', function () { startLevel(0); });
        addButton('选择关卡', function () { showLevelSelect = true; });
      }
      addButton('游戏说明', function () { showHelp = !showHelp; });
    } else if (s === STATE.PAUSED) {
      addButton('继续游戏', function () { setState(STATE.PLAYING); });
      addButton('重新开始', function () { startLevel(currentLevel); });
      addButton('返回主页', function () { setState(STATE.MENU); });
    } else if (s === STATE.WIN) {
      var last = currentLevel >= FA.LEVELS.length - 1;
      if (last) {
        addButton('再来一次', function () { startLevel(0); });
      } else {
        addButton('进入下一关 ▶', nextLevel);
      }
      addButton('返回主页', function () { setState(STATE.MENU); });
    } else if (s === STATE.GAMEOVER) {
      addButton('重试本关', retryLevel);
      addButton('返回主页', function () { setState(STATE.MENU); });
    }
  }

  function addButton(label, action) {
    buttons.push({ label: label, action: action,
      w: 240, h: 52,
      x: VIEW_W / 2 - 120,
      y: 0 // 绘制时计算
    });
  }

  // 关卡选择网格用：指定位置的按钮
  function addButtonAt(label, action, x, y, w, h) {
    buttons.push({ label: label, action: action, w: w, h: h, x: x, y: y });
  }

  /* ---------------- 更新 ---------------- */
  function update() {
    tick++;
    flagWave += 0.08;
    if (state !== STATE.PLAYING) { updateParticles(); return; }

    player.update(FA.Input, PHYSICS);
    player.updateState();

    // 移动 + 平台碰撞（死亡后的尸体直接坠落穿出世界，不再参与碰撞）
    if (player.state !== 'dead') {
      FA.Collision.moveAndCollide(player, platforms);
    }

    // 掉出世界
    if (player.y > VIEW_H + 160) { killPlayer(); return; }

    // 金币
    var pb = { x: player.x, y: player.y, w: player.w, h: player.h };
    coins.forEach(function (c) {
      c.update(tick);
      if (!c.collected && FA.Collision.circleRect(c.x, c.y, c.r + 4, pb)) {
        c.collected = true;
        coinsCollected++;
        score += 100;
        FA.Audio.coin();
        burst(c.x, c.y, '#ffd95e', 8);
      }
    });

    // 敌人
    enemies.forEach(function (e) {
      e.update();
      if (!e.alive || player.state === 'dead') return;
      var eb = e.hitbox();
      if (!FA.Collision.aabb(pb, eb)) return;
      var stomping = player.vy > 1.5 && (player.y + player.h) - eb.y < 20;
      if (stomping) {
        e.alive = false;
        player.vy = -8.5;
        score += 200;
        FA.Audio.stomp();
        burst(e.x + e.w / 2, e.y + e.h / 2, '#a08b77', 12);
      } else if (player.hurt()) {
        lives--;
        FA.Audio.hurt();
        burst(player.x + player.w / 2, player.y + player.h / 2, '#ff6b6b', 10);
        if (lives <= 0) {
          player.state = 'dead';
          player.vy = -9;
          setTimeout(function () { FA.Audio.over(); }, 300);
          setTimeout(function () { setState(STATE.GAMEOVER); }, 1100);
        }
      }
    });

    // 终点
    var goal = level.goal;
    var gbox = { x: goal.x, y: goal.y - 140, w: 12, h: 180 };
    if (FA.Collision.aabb(pb, gbox)) {
      score += lives * 500;
      FA.Audio.win();
      burst(goal.x + 6, goal.y - 120, '#57e389', 26);
      unlockLevel(currentLevel + 2); // 解锁下一关
      setState(STATE.WIN);
      return;
    }

    camera.follow(player.x + player.w / 2);
    updateParticles();
  }

  function killPlayer() {
    if (player.state === 'dead') return; // 尸体不重复扣命（坠落出世界时防重入）
    lives--;
    FA.Audio.hurt();
    if (lives <= 0) {
      FA.Audio.over();
      setState(STATE.GAMEOVER);
    } else {
      respawn();
    }
  }

  function burst(x, y, color, n) {
    for (var i = 0; i < n; i++) {
      particles.push({
        x: x, y: y,
        vx: (Math.random() - 0.5) * 6,
        vy: -Math.random() * 5 - 1,
        life: 26 + Math.random() * 14,
        color: color,
        size: 2 + Math.random() * 3
      });
    }
  }

  function updateParticles() {
    for (var i = particles.length - 1; i >= 0; i--) {
      var p = particles[i];
      p.x += p.vx; p.y += p.vy;
      p.vy += 0.25; p.life--;
      if (p.life <= 0) particles.splice(i, 1);
    }
  }

  /* ---------------- 绘制 ---------------- */
  function draw() {
    drawBackground();
    if (state === STATE.MENU) { drawMenu(); return; }

    // 世界（随摄像机平移）
    ctx.save();
    ctx.translate(-Math.round(camera.x), 0);
    platforms.forEach(drawPlatform);
    drawGoal();
    coins.forEach(function (c) { c.draw(ctx); });
    enemies.forEach(function (e) { e.draw(ctx); });
    player.draw(ctx);
    particles.forEach(function (p) {
      ctx.globalAlpha = Math.max(0, p.life / 30);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      ctx.globalAlpha = 1;
    });
    ctx.restore();

    // HUD 需要的数据以快照传入（level/lives 等是模块内部变量）
    FA.HUD.draw(ctx, { lives: lives, score: score, coinsCollected: coinsCollected, level: level, player: player });

    if (state === STATE.PAUSED) drawPause();
    else if (state === STATE.WIN) drawWin();
    else if (state === STATE.GAMEOVER) drawGameOver();
  }

  function drawBackground() {
    // 天空
    var sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    sky.addColorStop(0, '#7ec8f7');
    sky.addColorStop(0.65, '#b8e4ff');
    sky.addColorStop(1, '#dff3ff');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);

    // 太阳
    ctx.fillStyle = 'rgba(255, 236, 150, .9)';
    ctx.beginPath(); ctx.arc(810, 90, 42, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255, 236, 150, .35)';
    ctx.beginPath(); ctx.arc(810, 90, 58, 0, Math.PI * 2); ctx.fill();

    var cam = camera ? camera.x : 0;
    // 云（慢速视差）
    ctx.fillStyle = 'rgba(255,255,255,.85)';
    for (var i = 0; i < 7; i++) {
      var cx = ((i * 560 + 120) - cam * 0.25) % (VIEW_W + 400) - 200;
      var cy = 50 + (i % 3) * 55;
      puff(cx, cy, 0.9 + (i % 3) * 0.35);
    }
    // 远山（中速视差）
    ctx.fillStyle = '#9ecf9a';
    for (var m = 0; m < 10; m++) {
      var mx = m * 620 - cam * 0.4;
      hill(mx, 480, 300, 130);
      hill(mx + 310, 480, 220, 90);
    }
    // 树丛（快速视差）
    ctx.fillStyle = '#79b877';
    for (var t = 0; t < 16; t++) {
      var tx = t * 340 - cam * 0.7;
      hill(tx, 482, 130, 62);
      hill(tx + 170, 482, 90, 42);
    }
  }

  function puff(x, y, s) {
    ctx.beginPath();
    ctx.arc(x, y, 18 * s, 0, Math.PI * 2);
    ctx.arc(x + 22 * s, y - 8 * s, 22 * s, 0, Math.PI * 2);
    ctx.arc(x + 46 * s, y, 17 * s, 0, Math.PI * 2);
    ctx.arc(x + 24 * s, y + 8 * s, 20 * s, 0, Math.PI * 2);
    ctx.fill();
  }

  function hill(x, baseY, w, h) {
    if (x > VIEW_W + w || x + w < -w) return;
    ctx.beginPath();
    ctx.moveTo(x, baseY);
    ctx.quadraticCurveTo(x + w / 2, baseY - h * 2, x + w, baseY);
    ctx.closePath();
    ctx.fill();
  }

  function drawPlatform(p) {
    if (p.x - camera.x > VIEW_W + 50 || p.x + p.w - camera.x < -50) return;
    if (p.type === 'ground') {
      ctx.fillStyle = '#a9713d';
      ctx.fillRect(p.x, p.y + 14, p.w, p.h - 14);
      ctx.fillStyle = '#8a5a2e';
      for (var i = 0; i < p.w; i += 46) {
        ctx.fillRect(p.x + i + 6, p.y + 26, 22, 8);
        ctx.fillRect(p.x + i + 28, p.y + 44, 16, 7);
      }
      ctx.fillStyle = '#5fb85f';
      ctx.fillRect(p.x, p.y, p.w, 16);
      ctx.fillStyle = '#79d179';
      for (var j = 0; j < p.w; j += 26) {
        ctx.fillRect(p.x + j, p.y, 13, 5);
      }
    } else {
      ctx.fillStyle = '#7a5230';
      FA.Enemy.prototype.roundRect.call(null, ctx, p.x, p.y, p.w, p.h, 6);
      ctx.fill();
      ctx.fillStyle = '#5fb85f';
      FA.Enemy.prototype.roundRect.call(null, ctx, p.x, p.y, p.w, 9, 5);
      ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,.18)';
      ctx.fillRect(p.x + 8, p.y + p.h - 4, p.w - 16, 2);
    }
  }

  function drawGoal() {
    var g = level.goal;
    // 旗杆
    ctx.fillStyle = '#c9cdd6';
    ctx.fillRect(g.x, g.y - 140, 6, 184);
    ctx.fillStyle = '#e8b23a';
    ctx.beginPath(); ctx.arc(g.x + 3, g.y - 144, 6, 0, Math.PI * 2); ctx.fill();
    // 旗面（飘动）
    ctx.fillStyle = '#e5484d';
    ctx.beginPath();
    ctx.moveTo(g.x + 6, g.y - 132);
    for (var i = 0; i <= 60; i += 6) {
      ctx.lineTo(g.x + 6 + i, g.y - 132 + Math.sin(flagWave + i * 0.12) * 4);
    }
    for (var k = 60; k >= 0; k -= 6) {
      ctx.lineTo(g.x + 6 + k, g.y - 96 + Math.sin(flagWave + k * 0.12) * 4);
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('GOAL', g.x + 34, g.y - 108);
  }

  /* ---------------- 覆盖界面 ---------------- */
  var showHelp = false;
  var showLevelSelect = false;

  function panel(h) {
    ctx.fillStyle = 'rgba(8, 16, 32, .55)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    var y = VIEW_H / 2 - h / 2;
    ctx.fillStyle = 'rgba(16, 28, 52, .94)';
    ctx.strokeStyle = 'rgba(120, 170, 255, .4)';
    ctx.lineWidth = 2;
    roundRect(ctx, VIEW_W / 2 - 300, y, 600, h, 18);
    ctx.fill(); ctx.stroke();
    return y;
  }

  function drawButtons(startY, gap) {
    gap = gap || 66;
    buttons.forEach(function (b, i) {
      b.y = startY + i * gap;
      var hovered = false;
      ctx.fillStyle = i === 0 ? '#3f8cff' : 'rgba(58, 88, 140, .55)';
      roundRect(ctx, b.x, b.y, b.w, b.h, 12);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 1.5;
      roundRect(ctx, b.x, b.y, b.w, b.h, 12);
      ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 19px sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2 + 1);
    });
  }

  function drawTitle(text, sub) {
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = 'bold 52px sans-serif';
    var grad = ctx.createLinearGradient(0, 120, 0, 180);
    grad.addColorStop(0, '#ffe9a8'); grad.addColorStop(1, '#ffb84d');
    ctx.fillStyle = grad;
    ctx.fillText(text, VIEW_W / 2, 150);
    if (sub) {
      ctx.font = '16px sans-serif';
      ctx.fillStyle = '#9fc4ef';
      ctx.fillText(sub, VIEW_W / 2, 195);
    }
  }

  function drawMenu() {
    // 深色遮罩压暗天空，保证文字可读性
    ctx.fillStyle = 'rgba(8, 16, 34, .52)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    drawTitle('奇幻冒险岛', 'FANTASY ADVENTURE ISLAND · 2D 横版平台闯关 · 共 ' + FA.LEVELS.length + ' 关');

    if (showLevelSelect) { drawLevelSelect(); return; }

    // 按钮数量自适应布局：可用区 [330, 522]，4 按钮时整体上移并省略装饰与提示
    var n = buttons.length;
    var compact = n >= 4;
    if (!compact) {
      // 装饰：小冒险家 + 金币
      var demo = new FA.Player(VIEW_W / 2 - 17, 300);
      demo.face = 1; demo.state = 'idle';
      demo.draw(ctx);
      var coin = new FA.Coin(VIEW_W / 2 + 70, 316);
      coin.update(tick); coin.draw(ctx);
    }

    if (!showHelp) {
      var step = compact ? 56 : 66;
      var total = (n - 1) * step + 52;
      var top = compact ? 306 : Math.round(330 + (192 - total) / 2);
      drawButtons(top, step);
      if (!compact) {
        ctx.fillStyle = '#cfe0ff';
        ctx.font = '14px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('按 Enter 或点击按钮开始 · 通关任意一关即解锁下一关', VIEW_W / 2, 531);
      }
    } else {
      // 说明面板
      ctx.fillStyle = 'rgba(14, 26, 48, .92)';
      ctx.strokeStyle = 'rgba(120, 170, 255, .45)';
      ctx.lineWidth = 2;
      roundRect(ctx, VIEW_W / 2 - 280, 288, 560, 174, 14);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 17px sans-serif';
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      var lines = [
        '← → / A D ：左右移动',
        '空格 / W / ↑ ：跳跃（长按跳得更高）',
        '踩到敌人头顶可以击败它',
        '碰到敌人侧面或掉进坑里会损失生命',
        '到达旗帜过关并解锁下一关，难度逐关提升'
      ];
      lines.forEach(function (l, i) { ctx.fillText(l, VIEW_W / 2 - 250, 318 + i * 30); });
      buttons = [];
      addButton('返回', function () { showHelp = false; setState(STATE.MENU); });
      drawButtons(472);
    }
  }

  /* 关卡选择网格（V2.0.2）：面板高度随关数自适应，网格与返回按钮均收在面板内 */
  function drawLevelSelect() {
    var cols = 3, cellW = 170, cellH = 50, gapX = 20, gapY = 12;
    var BACK_H = 42, backGap = 14;
    var rows = Math.ceil(FA.LEVELS.length / cols);
    var gridH = rows * cellH + (rows - 1) * gapY;
    var contentTop = 275;                       // 标题下方内容起点
    var panelH = Math.max(250, (contentTop - 232) + gridH + backGap + BACK_H + 16);
    ctx.fillStyle = 'rgba(14, 26, 48, .92)';
    ctx.strokeStyle = 'rgba(120, 170, 255, .45)';
    ctx.lineWidth = 2;
    roundRect(ctx, VIEW_W / 2 - 300, 232, 600, panelH, 16);
    ctx.fill(); ctx.stroke();
    var panelBottom = 232 + panelH;
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('选择关卡', VIEW_W / 2, 262);

    buttons = [];
    var startX = VIEW_W / 2 - (cols * cellW + (cols - 1) * gapX) / 2;
    var totalH = gridH + backGap + BACK_H;
    var startY = Math.round(contentTop + Math.max(0, (panelBottom - 16 - contentTop - totalH) / 2));
    FA.LEVELS.forEach(function (lv, i) {
      var col = i % cols, row = Math.floor(i / cols);
      var x = startX + col * (cellW + gapX);
      var y = startY + row * (cellH + gapY);
      var unlocked = i + 1 <= maxUnlocked;
      var cleared = i + 1 < maxUnlocked;
      addButtonAt(unlocked ? (cleared ? '✓ ' : '') + lv.name.replace(/^第.关 · /, '') : '🔒 ???',
        unlocked ? (function (idx) { return function () { startLevel(idx); }; })(i) : null,
        x, y, cellW, cellH);
      var b = buttons[buttons.length - 1];
      ctx.fillStyle = unlocked ? (cleared ? 'rgba(58, 88, 140, .55)' : '#3f8cff') : 'rgba(70, 80, 100, .45)';
      roundRect(ctx, b.x, b.y, b.w, b.h, 12);
      ctx.fill();
      ctx.strokeStyle = unlocked ? 'rgba(255,255,255,.35)' : 'rgba(255,255,255,.12)';
      ctx.lineWidth = 1.5;
      roundRect(ctx, b.x, b.y, b.w, b.h, 12);
      ctx.stroke();
      ctx.fillStyle = unlocked ? '#fff' : 'rgba(255,255,255,.45)';
      ctx.font = unlocked ? 'bold 16px sans-serif' : '15px sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2 + 1);
    });

    // 返回按钮（追加，不清空关卡按钮；保证与面板底边留有 ≥16px）
    var backY = startY + gridH + backGap;
    var backBtn = { label: '返回', action: function () { setState(STATE.MENU); }, w: 180, h: BACK_H, x: VIEW_W / 2 - 90, y: backY };
    buttons.push(backBtn);
    var bb = backBtn;
    ctx.fillStyle = 'rgba(58, 88, 140, .55)';
    roundRect(ctx, bb.x, bb.y, bb.w, bb.h, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 1.5;
    roundRect(ctx, bb.x, bb.y, bb.w, bb.h, 12);
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 17px sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(bb.label, bb.x + bb.w / 2, bb.y + bb.h / 2 + 1);
  }

  function drawPause() {
    panel(280);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 34px sans-serif';
    ctx.fillText('游戏暂停', VIEW_W / 2, VIEW_H / 2 - 92);
    drawButtons(VIEW_H / 2 - 40);
  }

  function drawWin() {
    var last = currentLevel >= FA.LEVELS.length - 1;
    panel(330);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = 'bold 36px sans-serif';
    ctx.fillStyle = '#ffd95e';
    ctx.fillText(last ? '🏆 全部通关！' : '第 ' + (currentLevel + 1) + ' 关通过！', VIEW_W / 2, VIEW_H / 2 - 108);
    ctx.font = '18px sans-serif';
    ctx.fillStyle = '#dfe9ff';
    ctx.fillText(last
      ? '你征服了全部 ' + FA.LEVELS.length + ' 个关卡，冒险岛恢复和平！'
      : '下一关：' + FA.LEVELS[currentLevel + 1].name, VIEW_W / 2, VIEW_H / 2 - 66);
    ctx.fillText('累计得分：' + score, VIEW_W / 2, VIEW_H / 2 - 34);
    ctx.fillText('收集金币：' + coinsCollected + ' / ' + coins.length, VIEW_W / 2, VIEW_H / 2 - 2);
    ctx.fillStyle = '#9fd0ff';
    ctx.fillText('剩余生命奖励：+' + (lives * 500), VIEW_W / 2, VIEW_H / 2 + 30);
    drawButtons(VIEW_H / 2 + 66);
  }

  function drawGameOver() {
    panel(300);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = 'bold 40px sans-serif';
    ctx.fillStyle = '#ff6b6b';
    ctx.fillText('GAME OVER', VIEW_W / 2, VIEW_H / 2 - 92);
    ctx.font = '18px sans-serif';
    ctx.fillStyle = '#dfe9ff';
    ctx.fillText('得分：' + score + ' · ' + level.name, VIEW_W / 2, VIEW_H / 2 - 44);
    drawButtons(VIEW_H / 2 + 6);
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  /* ---------------- 输入事件 ---------------- */
  function pointer(e) {
    var rect = canvas.getBoundingClientRect();
    var cx = (e.touches ? e.touches[0].clientX : e.clientX) - rect.left;
    var cy = (e.touches ? e.touches[0].clientY : e.clientY) - rect.top;
    return { x: cx * VIEW_W / rect.width, y: cy * VIEW_H / rect.height };
  }

  function onPointerDown(e) {
    e.preventDefault();
    if (state === STATE.MENU || state === STATE.PAUSED || state === STATE.WIN || state === STATE.GAMEOVER) {
      var pt = pointer(e);
      for (var i = 0; i < buttons.length; i++) {
        var b = buttons[i];
        if (pt.x >= b.x && pt.x <= b.x + b.w && pt.y >= b.y && pt.y <= b.y + b.h) {
          if (b.action) b.action();
          return;
        }
      }
    }
  }

  /* ---------------- 供 main 调用 ---------------- */
  var that = {
    init: function (canvasEl) {
      canvas = canvasEl;
      ctx = canvas.getContext('2d');
      // 高清渲染：按设备像素比放大画布分辨率，逻辑坐标仍是 960x540
      var dpr = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
      canvas.width = VIEW_W * dpr;
      canvas.height = VIEW_H * dpr;
      ctx.scale(dpr, dpr);
      loadProgress();
      loadLevel(0);
      setState(STATE.MENU);

      canvas.addEventListener('mousedown', onPointerDown);
      canvas.addEventListener('touchstart', onPointerDown, { passive: false });

      FA.Input.on('confirm', function () {
        if (state === STATE.MENU) startLevel(0);
        else if (state === STATE.WIN) {
          if (currentLevel >= FA.LEVELS.length - 1) startLevel(0); else nextLevel();
        }
        else if (state === STATE.GAMEOVER) retryLevel();
      });
      FA.Input.on('pause', function () {
        if (state === STATE.PLAYING) setState(STATE.PAUSED);
        else if (state === STATE.PAUSED) setState(STATE.PLAYING);
      });
      FA.Input.on('restart', function () {
        if (state === STATE.PLAYING || state === STATE.PAUSED) startLevel(currentLevel);
      });

      // 装饰云
      for (var i = 0; i < 7; i++) clouds.push(i);
    },
    loop: function () {
      update();
      draw();
      requestAnimationFrame(that.loop);
    },
    debug: function () {
      return {
        state: state,
        levelIndex: currentLevel, levelCount: FA.LEVELS.length,
        px: player ? Math.round(player.x) : -1,
        py: player ? Math.round(player.y) : -1,
        vx: player ? Math.round(player.vx * 100) / 100 : 0,
        vy: player ? Math.round(player.vy * 100) / 100 : 0,
        grounded: player ? !!player.isGrounded : false,
        pstate: player ? player.state : '',
        inv: player ? player.invincible : 0,
        enemies: enemies.map(function (e) { return { x: Math.round(e.x), y: e.y, alive: e.alive }; }),
        lives: lives, score: score,
        maxUnlocked: maxUnlocked
      };
    },
    // 测试/调试：直接进入指定关（0-based）
    startLevel: startLevel
  };
  return that;
})();
