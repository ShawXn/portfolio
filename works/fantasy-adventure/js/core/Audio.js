/* 极简音效：WebAudio 合成，无外部音频文件 */
window.FA = window.FA || {};

FA.Audio = (function () {
  var ctx = null;

  function ensure() {
    if (ctx) return ctx;
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (AC) ctx = new AC();
    } catch (e) { ctx = null; }
    return ctx;
  }

  function tone(freq, dur, type, vol, slideTo) {
    var c = ensure();
    if (!c) return;
    try {
      if (c.state === 'suspended') c.resume();
      var o = c.createOscillator();
      var g = c.createGain();
      o.type = type || 'square';
      o.frequency.setValueAtTime(freq, c.currentTime);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, c.currentTime + dur);
      g.gain.setValueAtTime(vol || 0.04, c.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
      o.connect(g); g.connect(c.destination);
      o.start(); o.stop(c.currentTime + dur);
    } catch (e) { /* 忽略音频错误 */ }
  }

  return {
    jump:  function () { tone(300, 0.16, 'square', 0.035, 560); },
    coin:  function () { tone(880, 0.09, 'sine', 0.05); setTimeout(function(){ tone(1320, 0.12, 'sine', 0.05); }, 70); },
    stomp: function () { tone(220, 0.12, 'square', 0.05, 90); },
    hurt:  function () { tone(200, 0.25, 'sawtooth', 0.05, 70); },
    win:   function () { [523, 659, 784, 1047].forEach(function (f, i) { setTimeout(function(){ tone(f, 0.18, 'square', 0.045); }, i * 130); }); },
    over:  function () { [392, 330, 262, 196].forEach(function (f, i) { setTimeout(function(){ tone(f, 0.22, 'square', 0.045); }, i * 160); }); }
  };
})();
