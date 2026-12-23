/* ============================================================
   输入系统：键盘 + 触屏按钮统一为按键状态
   ============================================================ */
window.FA = window.FA || {};

FA.Input = (function () {
  var keys = { left: false, right: false, jump: false };
  var jumpPressed = false;   // 本次按下事件（用于起跳触发）
  var handlers = {};         // 附加动作：confirm / pause / restart

  function keyToAction(code) {
    switch (code) {
      case 'ArrowLeft': case 'KeyA': return 'left';
      case 'ArrowRight': case 'KeyD': return 'right';
      case 'Space': case 'ArrowUp': case 'KeyW': return 'jump';
    }
    return null;
  }
  function keyToCommand(code) {
    switch (code) {
      case 'Enter': return 'confirm';
      case 'Escape': return 'pause';
      case 'KeyR': return 'restart';
    }
    return null;
  }

  window.addEventListener('keydown', function (e) {
    var a = keyToAction(e.code);
    if (a) {
      e.preventDefault();
      if (a === 'jump' && !keys.jump) jumpPressed = true;
      keys[a] = true;
      return;
    }
    var c = keyToCommand(e.code);
    if (c) { e.preventDefault(); if (handlers[c]) handlers[c](); }
  });

  window.addEventListener('keyup', function (e) {
    var a = keyToAction(e.code);
    if (a) keys[a] = false;
  });

  // 触屏按钮
  function bindTouch(id, action) {
    var el = document.getElementById(id);
    if (!el) return;
    var on = function (e) {
      e.preventDefault();
      if (action === 'jump' && !keys.jump) jumpPressed = true;
      keys[action] = true;
    };
    var off = function (e) { e.preventDefault(); keys[action] = false; };
    el.addEventListener('touchstart', on, { passive: false });
    el.addEventListener('touchend', off, { passive: false });
    el.addEventListener('touchcancel', off, { passive: false });
    el.addEventListener('mousedown', on);
    el.addEventListener('mouseup', off);
    el.addEventListener('mouseleave', off);
  }

  return {
    keys: keys,
    bindTouch: bindTouch,
    on: function (cmd, fn) { handlers[cmd] = fn; },
    consumeJump: function () { var j = jumpPressed; jumpPressed = false; return j; },
    clear: function () { keys.left = keys.right = keys.jump = false; jumpPressed = false; }
  };
})();
