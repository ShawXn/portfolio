/* 摄像机：水平跟随玩家，限制在世界范围内 */
window.FA = window.FA || {};

FA.Camera = function (viewW, worldW) {
  this.viewW = viewW;
  this.worldW = worldW;
  this.x = 0;
};

FA.Camera.prototype.follow = function (targetX) {
  var want = targetX - this.viewW * 0.42;
  this.x = Math.max(0, Math.min(this.worldW - this.viewW, want));
};
