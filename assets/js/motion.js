/* ============================================================
   首页动效（原生 JS，无依赖）
   - 标题逐字入场、终端打字、数字滚动、滚动揭示、
     技能条生长、跑马灯、顶部阅读进度、卡片微倾斜
   全部为渐进增强：JS 不执行时页面依然完整可读。
   ============================================================ */
(function () {
  'use strict';

  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------------- 1. 标题逐字入场 ---------------- */
  function splitTitle() {
    var el = document.querySelector('.hero-name span[data-bind]');
    if (!el) return;
    var text = (el.textContent || '').trim();
    if (!text) return;
    if (reduce) return;
    el.innerHTML = text.split('').map(function (ch, i) {
      var delay = 0.08 + i * 0.07;
      return '<span class="ch" style="animation-delay:' + delay.toFixed(2) + 's">' +
        (ch === ' ' ? '&nbsp;' : ch) + '</span>';
    }).join('');
  }

  /* ---------------- 2. 终端打字 ---------------- */
  var TERM_LINES = [
    { t: '$ ls projects/', cls: 'cmd' },
    { t: '奇幻冒险岛   待办清单   Markdown笔记', cls: '' },
    { t: '番茄钟       天气查询   校园集市   OntoMatch', cls: '' },
    { t: '$ cat 最近在改.txt', cls: 'cmd' },
    { t: '首页的渐变太像模板了，换成纸感 + 动效', cls: '' },
    { t: '$ npm run deploy', cls: 'cmd' },
    { t: '✓ 构建完成  2.1s', cls: 'ok' },
    { t: '✓ 已上线    GitHub Pages', cls: 'ok' }
  ];

  function typeTerminal() {
    var box = document.getElementById('term-body');
    if (!box) return;

    if (reduce) {
      box.innerHTML = TERM_LINES.map(function (l) {
        return '<span class="' + l.cls + '">' + l.t + '</span>';
      }).join('\n');
      return;
    }

    var li = 0, ci = 0, lineEl = null;
    var caret = document.createElement('span');
    caret.className = 'caret';

    function pushLine() {
      lineEl = document.createElement('span');
      lineEl.className = TERM_LINES[li].cls;
      box.appendChild(lineEl);
      if (li < TERM_LINES.length - 1) box.appendChild(document.createTextNode('\n'));
      box.appendChild(caret);
      ci = 0;
    }

    function step() {
      if (li >= TERM_LINES.length) { return; }
      var target = TERM_LINES[li].t;
      if (!lineEl) pushLine();

      if (ci < target.length) {
        lineEl.textContent = target.slice(0, ++ci);
        var ch = target.charAt(ci - 1);
        var wait = ch === ' ' ? 18 : 26;
        setTimeout(step, wait);
      } else {
        li++;
        lineEl = null;
        setTimeout(step, 260);
      }
    }
    setTimeout(step, 700);
  }

  /* ---------------- 3. 数字滚动 ---------------- */
  function animateCount(el, to, duration) {
    if (reduce) { el.textContent = to; return; }
    var start = performance.now();
    function tick(now) {
      var p = Math.min(1, (now - start) / duration);
      var eased = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(to * eased);
      if (p < 1) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  function fillStats() {
    var map = {
      projects: (PB.get('projects') || []).length,
      iterations: (PB.get('iterations') || []).length,
      milestones: (PB.get('milestones') || []).length
    };
    var nodes = document.querySelectorAll('[data-count]');
    Array.prototype.forEach.call(nodes, function (n) {
      var k = n.getAttribute('data-count');
      if (typeof map[k] === 'number') n.setAttribute('data-to', map[k]);
    });
  }

  /* ---------------- 4. 跑马灯 ---------------- */
  function fillMarquee() {
    var track = document.getElementById('marquee-track');
    if (!track) return;
    var names = (PB.get('projects') || []).map(function (p) {
      return String(p.title || '').split(/\s*——|\s*·\s*/)[0].trim();
    }).filter(Boolean);
    var tags = (PB.get('tags') || []).map(function (t) { return t.text; });
    var items = names.concat(tags);
    if (!items.length) return;
    var half = items.map(function (t) {
      return '<span>' + PBUI.esc(t) + '</span>';
    }).join('');
    track.innerHTML = half + half;
  }

  /* ---------------- 5. 滚动揭示 + 技能条生长 + 数字 ---------------- */
  function setupReveal() {
    var targets = document.querySelectorAll('.reveal');
    var list = Array.prototype.slice.call(targets);

    // 技能条先归零，进入视口再生长
    var bars = document.querySelectorAll('.skill-bar i');
    Array.prototype.forEach.call(bars, function (b) {
      b.setAttribute('data-final', b.getAttribute('data-level') || '0');
      b.style.width = '0%';
    });

    var statNodes = document.querySelectorAll('[data-count]');
    var statsDone = false;

    if (!('IntersectionObserver' in window) || reduce) {
      list.forEach(function (n) { n.classList.add('in'); });
      Array.prototype.forEach.call(bars, function (b) {
        b.style.width = (b.getAttribute('data-final') || 0) + '%';
      });
      Array.prototype.forEach.call(statNodes, function (n) {
        n.textContent = n.getAttribute('data-to') || '0';
      });
      return;
    }

    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        e.target.classList.add('in');
        io.unobserve(e.target);

        // 区块内的技能条
        Array.prototype.forEach.call(e.target.querySelectorAll('.skill-bar i'), function (b) {
          setTimeout(function () {
            b.style.width = (b.getAttribute('data-final') || 0) + '%';
          }, 120);
        });
      });
    }, { threshold: .12, rootMargin: '0px 0px -8% 0px' });

    list.forEach(function (n) { io.observe(n); });

    // 数字条单独观察
    var statsSec = document.getElementById('stats');
    if (statsSec) {
      var io2 = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          if (!e.isIntersecting || statsDone) return;
          statsDone = true;
          Array.prototype.forEach.call(statNodes, function (n, i) {
            var to = parseInt(n.getAttribute('data-to'), 10);
            if (isNaN(to)) return;
            setTimeout(function () { animateCount(n, to, 900); }, i * 90);
          });
          io2.disconnect();
        });
      }, { threshold: .3 });
      io2.observe(statsSec);
    }
  }

  /* ---------------- 6. 顶部阅读进度 ---------------- */
  function setupProgress() {
    var bar = document.getElementById('read-progress');
    if (!bar) return;
    function onScroll() {
      var h = document.documentElement.scrollHeight - window.innerHeight;
      var p = h > 0 ? (window.scrollY / h) * 100 : 0;
      bar.style.width = Math.min(100, Math.max(0, p)) + '%';
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    onScroll();
  }

  /* ---------------- 7. 终端卡片跟随鼠标微倾斜 ---------------- */
  function setupTilt() {
    var card = document.getElementById('hero-term');
    if (!card || reduce) return;
    if (window.matchMedia && window.matchMedia('(hover: none)').matches) return;

    card.addEventListener('pointermove', function (ev) {
      var r = card.getBoundingClientRect();
      var dx = (ev.clientX - r.left) / r.width - .5;
      var dy = (ev.clientY - r.top) / r.height - .5;
      card.style.transform = 'rotate(-1.2deg) rotateY(' + (dx * 5).toFixed(2) +
        'deg) rotateX(' + (-dy * 5).toFixed(2) + 'deg)';
    });
    card.addEventListener('pointerleave', function () {
      card.style.transform = 'rotate(-1.2deg)';
    });
  }

  /* ---------------- 9. 子页面专属画风（按页头编号分发） ---------------- */

  var SPRING = 'cubic-bezier(.3, 1.3, .4, 1)';
  var ROTS = [-0.9, 0.7, -0.5, 1.1, -0.8, 0.4, -1.2, 0.8];

  // 入场动画挂错峰延迟，播完解除填充（fx-done），常驻 transform 交回 CSS 变量
  function armFx(node, cls, delay) {
    node.classList.add(cls);
    node.style.animationDelay = delay.toFixed(2) + 's';
    node.addEventListener('animationend', function h(e) {
      if (e.target !== node) return;
      node.classList.add('fx-done');
      node.style.animationDelay = '';
      node.removeEventListener('animationend', h);
    });
  }

  function pageCards() {
    return Array.prototype.slice.call(document.querySelectorAll('.tl-card, .grid .card'));
  }

  // 01 钉板作业纸：随机微旋转 + 图钉（CSS 画）+ 落纸入场
  function setupPinboard() {
    document.body.classList.add('fx-page-01');
    pageCards().forEach(function (c, i) {
      c.style.setProperty('--rot', ROTS[i % ROTS.length] + 'deg');
      armFx(c, 'fx-pin', 0.1 + i * 0.11);
    });
  }

  // 02 牌堆抽卡：重叠 + 随机旋转，点击整卡抽出放大
  function setupDeck() {
    document.body.classList.add('fx-page-02');
    // renderList 把卡包在 .pb-item 里：微旋转与胶带都作用于包装层
    var cards = Array.prototype.slice.call(document.querySelectorAll('.grid > .pb-item'));
    cards.forEach(function (c, i) {
      c.style.setProperty('--rot', ROTS[i % ROTS.length] + 'deg');
      armFx(c, 'fx-deal', 0.08 + i * 0.1);
      // 胶带贴角
      var tape = document.createElement('i');
      tape.className = 'washi ' + (i % 2 ? 'tr' : 'tl');
      c.style.position = 'relative';
      c.appendChild(tape);
      armFx(tape, 'in', 0.4 + i * 0.1);
    });
    if (window.matchMedia && window.matchMedia('(max-width: 860px)').matches) return;

    var box = null;

    function openLightbox(item) {
      if (PB.isEditMode && PB.isEditMode()) return;
      var frame = document.createElement('div');
      frame.className = 'lightbox-frame';
      var card = item.querySelector('.card');
      if (card) frame.appendChild(card.cloneNode(true));
      var btn = document.createElement('button');
      btn.className = 'lightbox-close';
      btn.setAttribute('aria-label', '关闭');
      btn.innerHTML = '&times;';
      frame.appendChild(btn);
      box = document.createElement('div');
      box.className = 'lightbox';
      box.appendChild(frame);
      document.body.appendChild(box);
      document.body.classList.add('lb-open');

      function close() {
        if (!box) return;
        var b = box;
        box = null;
        b.classList.add('leaving');
        document.body.classList.remove('lb-open');
        setTimeout(function () { b.parentNode && b.parentNode.removeChild(b); }, 230);
      }
      box.addEventListener('click', function (e) {
        if (e.target === box || e.target === btn || btn.contains(e.target)) close();
      });
      document.addEventListener('keydown', function esc(e) {
        if (e.key !== 'Escape') return;
        close();
        document.removeEventListener('keydown', esc);
      });
    }

    cards.forEach(function (c) {
      c.addEventListener('click', function (e) {
        if (e.target.closest && e.target.closest('a')) return; // 卡内链接正常跳转
        if (PB.isEditMode && PB.isEditMode()) return;           // 编辑模式不弹灯箱
        openLightbox(c);
      });
    });
  }

  // 03 拍立得桌面：白框散放 + 显影
  function setupPolaroid() {
    document.body.classList.add('fx-page-03');
    pageCards().forEach(function (c, i) {
      c.style.setProperty('--rot', ROTS[(i + 3) % ROTS.length] + 'deg');
      armFx(c, 'fx-develop', 0.1 + i * 0.13);
    });
  }

  // 04 对话气泡流：左右交错 + 弹出
  function setupBubbles() {
    document.body.classList.add('fx-page-04');
    var items = document.querySelectorAll('.timeline .tl-item');
    Array.prototype.forEach.call(items, function (it, i) {
      var card = it.querySelector('.tl-card');
      if (card) armFx(card, 'fx-pop', 0.05 + i * 0.07);
    });
  }

  // 05 手电筒聚光灯：暗纱 + 光斑跟随鼠标（空闲时缓慢漂移）
  function setupFlashlight() {
    if (reduce) return;
    document.body.classList.add('fx-page-05');
    var layer = document.createElement('div');
    layer.className = 'spotlight';
    document.body.appendChild(layer);

    var mx = null, my = null, idleT = 0, lastMove = 0;
    function place(x, y) {
      layer.style.setProperty('--sx', x.toFixed(0) + 'px');
      layer.style.setProperty('--sy', y.toFixed(0) + 'px');
    }
    window.addEventListener('pointermove', function (e) {
      mx = e.clientX; my = e.clientY; lastMove = Date.now();
      place(mx, my);
    }, { passive: true });
    // 空闲漂移：无鼠标输入时光斑自己慢慢走
    (function drift() {
      var now = Date.now();
      if (now - lastMove > 2600) {
        var t = idleT = idleT + 0.008;
        place(
          window.innerWidth * (0.5 + 0.33 * Math.sin(t * 0.9) * Math.cos(t * 0.37)),
          window.innerHeight * (0.42 + 0.28 * Math.sin(t * 0.6 + 1.2))
        );
      } else { idleT = 0; }
      setTimeout(drift, 16);
    })();
  }

  // 06 抽认卡：卡片改双面，点击 3D 翻转看全文
  function setupFlipcards() {
    document.body.classList.add('fx-page-06');
    var cards = Array.prototype.slice.call(document.querySelectorAll('.section .card'));
    cards.forEach(function (card) {
      if (card.closest('#attribution') || card.classList.contains('fx-flipcard')) return;
      var h3 = card.querySelector('h3');
      if (!h3) return;
      var kids = Array.prototype.slice.call(card.childNodes);
      var front = document.createElement('div');
      front.className = 'flip-face flip-front';
      var back = document.createElement('div');
      back.className = 'flip-face flip-back';
      front.appendChild(h3.cloneNode(true));
      kids.forEach(function (n) {
        if (n === h3 || (n.nodeType === 1 && n.tagName === 'H3')) return;
        back.appendChild(n.cloneNode(true));
      });
      var hint = document.createElement('p');
      hint.className = 'flip-hint';
      hint.textContent = '点击翻面 ↻';
      front.appendChild(hint);
      var firstP = card.querySelector('p:not(.flip-hint)');
      if (firstP) front.insertBefore(firstP.cloneNode(true), hint);

      var inner = document.createElement('div');
      inner.className = 'flip-inner';
      inner.appendChild(front);
      inner.appendChild(back);
      card.innerHTML = '';
      card.appendChild(inner);
      card.classList.add('fx-flipcard');
      card.addEventListener('click', function (e) {
        if (e.target.closest && e.target.closest('a')) return;
        if (PB.isEditMode && PB.isEditMode()) return; // 编辑模式：点击直接改文字，不翻面
        card.classList.toggle('flipped');
      });
    });
  }

  function initPageFx() {
    var idx = document.querySelector('.page-index');
    if (!idx) return;
    var n = (idx.textContent || '').trim();
    var map = {
      '01': setupPinboard,
      '02': setupDeck,
      '03': setupPolaroid,
      '04': setupBubbles,
      '06': setupFlipcards
    };
    if (map[n]) map[n]();
  }

  /* ---------------- 8. 子页面：标题逐字 + 自动揭示 + 时间线生长 ---------------- */
  function splitPageTitle() {
    var h1 = document.querySelector('.page-head h1');
    if (!h1 || reduce) return;
    var text = (h1.textContent || '').trim();
    if (!text || h1.querySelector('.ch')) return;
    h1.innerHTML = text.split('').map(function (ch, i) {
      return '<span class="ch" style="animation-delay:' + (0.04 + i * 0.06).toFixed(2) + 's">' +
        (ch === ' ' ? '&nbsp;' : ch) + '</span>';
    }).join('');
  }

  // 给区块 / 网格卡片自动挂上进场类，无需改每个页面的 HTML
  function setupAutoReveal() {
    var hasIO = 'IntersectionObserver' in window && !reduce;

    var sections = document.querySelectorAll('.section');
    Array.prototype.forEach.call(sections, function (s) {
      if (!s.classList.contains('reveal')) s.classList.add('reveal');
    });

    // 网格里的卡片错峰进场（已有专属入场动效的卡片交给专属动效）
    var grids = document.querySelectorAll('.grid');
    Array.prototype.forEach.call(grids, function (g) {
      var kids = g.children;
      for (var i = 0; i < kids.length; i++) {
        if (/(^|\s)fx-(pin|deal|develop|pop)(\s|$)/.test(kids[i].className)) continue;
        kids[i].classList.add('stagger');
        kids[i].style.transitionDelay = (i * 70) + 'ms';
      }
    });

    var extra = document.querySelectorAll('.iter-group-head, .section .card:not(.stagger)');
    Array.prototype.forEach.call(extra, function (n) {
      if (/(^|\s)fx-(pin|deal|develop|pop)(\s|$)/.test(n.className)) return;
      n.classList.add('stagger');
    });

    var all = document.querySelectorAll(
      '.reveal, .stagger, .fx-pin, .fx-deal, .fx-develop, .fx-pop');

    if (!hasIO) {
      Array.prototype.forEach.call(all, function (n) {
        n.classList.add('in');
        if (/(^|\s)fx-(pin|deal|develop|pop)(\s|$)/.test(n.className)) n.classList.add('fx-done');
      });
      return;
    }

    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        e.target.classList.add('in');
        io.unobserve(e.target);
      });
    }, { threshold: .1, rootMargin: '0px 0px -6% 0px' });

    Array.prototype.forEach.call(all, function (n) { io.observe(n); });
  }

  // 时间线：进度线跟着滚动长，节点越过 80% 视口高度就点亮
  function setupTimeline() {
    var lines = document.querySelectorAll('.timeline');
    if (!lines.length) return;

    function draw() {
      Array.prototype.forEach.call(lines, function (line) {
        var r = line.getBoundingClientRect();
        var anchor = window.innerHeight * 0.62;
        var p = (anchor - r.top) / Math.max(1, r.height);
        p = Math.max(0, Math.min(1, p));
        line.style.setProperty('--tl-progress', (p * 100).toFixed(1) + '%');

        var items = line.querySelectorAll('.tl-item');
        Array.prototype.forEach.call(items, function (it) {
          if (it.getBoundingClientRect().top < window.innerHeight * 0.84) {
            it.classList.add('lit');
          }
        });
      });
    }

    window.addEventListener('scroll', draw, { passive: true });
    window.addEventListener('resize', draw);
    draw();
  }

  // 顶栏滚动收缩
  function setupHeader() {
    var head = document.querySelector('.site-header');
    if (!head) return;
    function onScroll() {
      head.classList.toggle('scrolled', window.scrollY > 12);
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  /* ---------------- 启动 ---------------- */
  function boot() {
    splitTitle();
    splitPageTitle();
    initPageFx();
    typeTerminal();
    fillStats();
    fillMarquee();
    setupReveal();
    setupProgress();
    setupTilt();
    setupAutoReveal();
    setupTimeline();
    setupHeader();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { setTimeout(boot, 60); });
  } else {
    setTimeout(boot, 60);
  }
})();
