/* 入口：初始化并启动游戏循环 */
window.addEventListener('DOMContentLoaded', function () {
  var canvas = document.getElementById('game');

  // 触屏设备显示虚拟按键
  if ('ontouchstart' in window || navigator.maxTouchPoints > 0) {
    var t = document.getElementById('touch');
    if (t) t.classList.add('show');
  }

  FA.Input.bindTouch('t-left', 'left');
  FA.Input.bindTouch('t-right', 'right');
  FA.Input.bindTouch('t-jump', 'jump');

  FA.Game.init(canvas);
  requestAnimationFrame(FA.Game.loop);
});
