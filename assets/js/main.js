/* 个人作品集 · 交互脚本（原生 JS，无需依赖） */

// 移动端汉堡菜单
document.addEventListener('DOMContentLoaded', function () {
  var toggle = document.querySelector('.nav-toggle');
  var list = document.querySelector('.nav-list');
  if (toggle && list) {
    toggle.addEventListener('click', function () {
      list.classList.toggle('open');
    });
    // 点击菜单项后自动收起
    list.querySelectorAll('a').forEach(function (a) {
      a.addEventListener('click', function () { list.classList.remove('open'); });
    });
  }

  // 当前页面导航高亮
  var page = location.pathname.split('/').pop() || 'index.html';
  document.querySelectorAll('.nav-list a').forEach(function (a) {
    if (a.getAttribute('href') === page) a.classList.add('active');
  });

  // 页脚自动更新年份
  var y = document.getElementById('year');
  if (y) y.textContent = new Date().getFullYear();

  // 高对比度阅读模式开关
  var rmBtn = document.getElementById('rm-toggle');
  if (rmBtn) {
    var applyRM = function (on) {
      document.documentElement.classList.toggle('reading-mode', on);
      rmBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
    };
    rmBtn.addEventListener('click', function () {
      var on = !document.documentElement.classList.contains('reading-mode');
      applyRM(on);
      try {
        if (on) localStorage.setItem('readingMode', '1');
        else localStorage.removeItem('readingMode');
      } catch (e) { /* 隐私模式下静默失败 */ }
    });
  }
});
