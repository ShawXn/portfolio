/* ============================================================
   个人作品集 · 编辑框架（admin.js）
   依赖 data.js。提供：
   - 编辑模式开关（页头"⚙ 设置"按钮 + 悬浮球）
   - 通用表单弹窗（文本 / 多行文本 / 图片上传 / 附件上传）
   - PB.renderList：把集合渲染到页面，并自动附带 编辑/删除/排序
   - PB.bindText：填充 [data-bind] 文本，编辑模式下点击可修改
   ============================================================ */

(function () {
  var esc = function (s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  };

  /* ================= 弹窗（Modal） ================= */
  var modalEl = null;

  function openModal(title, bodyHTML, footHTML) {
    closeModal();
    modalEl = document.createElement('div');
    modalEl.className = 'pb-overlay';
    modalEl.innerHTML =
      '<div class="pb-modal" role="dialog" aria-modal="true">' +
      '  <div class="pb-modal-head"><b>' + esc(title) + '</b>' +
      '    <button type="button" class="pb-modal-close" aria-label="关闭">✕</button></div>' +
      '  <div class="pb-modal-body">' + bodyHTML + '</div>' +
      '  <div class="pb-modal-foot">' + footHTML + '</div>' +
      '</div>';
    document.body.appendChild(modalEl);
    modalEl.querySelector('.pb-modal-close').addEventListener('click', closeModal);
    modalEl.addEventListener('click', function (e) { if (e.target === modalEl) closeModal(); });
    return modalEl;
  }
  function closeModal() { if (modalEl) { modalEl.remove(); modalEl = null; } }

  /* ================= 上传组件 ================= */
  // state: { ids:[], removed:[], added:[] }
  function fileFieldHTML(field, ids) {
    return '<div class="pb-up" data-field="' + field + '">' +
      '<div class="pb-up-list"></div>' +
      '<label class="pb-up-add">＋ 上传文件' +
      '<input type="file" multiple accept="image/*,.pdf,.zip,.doc,.docx,.md,.txt" hidden>' +
      '</label></div>';
  }

  function renderUpList(container, ids, isImage) {
    var listEl = container.querySelector('.pb-up-list');
    listEl.innerHTML = '';
    ids.forEach(function (fid) {
      var item = document.createElement('div');
      item.className = 'pb-up-item' + (isImage ? ' img' : '');
      item.dataset.fid = fid;
      if (isImage) {
        PB.getFileURL(fid).then(function (url) {
          if (url) item.style.backgroundImage = 'url("' + url + '")';
        });
      } else {
        PB.getFile(fid).then(function (rec) {
          item.innerHTML = '📄 ' + esc(rec ? rec.name : '文件');
        });
      }
      var del = document.createElement('button');
      del.type = 'button'; del.className = 'pb-up-del'; del.textContent = '✕'; del.title = '移除';
      del.addEventListener('click', function () {
        var i = ids.indexOf(fid);
        if (i >= 0) ids.splice(i, 1);
        container.dataset.removed = (container.dataset.removed || '') + ' ' + fid;
        renderUpList(container, ids, isImage);
      });
      item.appendChild(del);
      listEl.appendChild(item);
    });
  }

  function buildField(field, value) {
    var v = value == null ? '' : value;
    var wrap = document.createElement('div');
    wrap.className = 'pb-field';
    var label = '<label class="pb-label">' + esc(field.label) + '</label>';
    if (field.type === 'textarea') {
      wrap.innerHTML = label + '<textarea class="pb-input" rows="4" data-key="' + field.key + '">' + esc(v) + '</textarea>';
    } else if (field.type === 'image' || field.type === 'images' || field.type === 'files') {
      var ids = Array.isArray(v) ? v.slice() : (v ? [v] : []);
      wrap.innerHTML = label + fileFieldHTML(field.key, ids);
      var up = wrap.querySelector('.pb-up');
      var isImg = field.type !== 'files';
      up.dataset.ids = JSON.stringify(ids);
      up.dataset.kind = isImg ? 'image' : 'file';
      renderUpList(up, ids, isImg);
      var input = up.querySelector('input[type=file]');
      input.addEventListener('change', function () {
        Array.prototype.forEach.call(input.files, function (f) {
          if (f.size > PB.MAX_FILE_MB * 1024 * 1024) {
            alert('文件「' + f.name + '」超过 ' + PB.MAX_FILE_MB + 'MB，已跳过。请压缩后再上传。');
            return;
          }
          PB.saveFile(f).then(function (id) {
            var cur = JSON.parse(up.dataset.ids);
            cur.push(id);
            up.dataset.ids = JSON.stringify(cur);
            up.dataset.added = (up.dataset.added || '') + ' ' + id;
            renderUpList(up, cur, up.dataset.kind === 'image');
          }).catch(function () {
            alert('上传失败：当前浏览器不支持本地存储，请改用 Chrome / Edge。');
          });
        });
        input.value = '';
      });
    } else {
      wrap.innerHTML = label + '<input class="pb-input" type="text" data-key="' + field.key + '" value="' + esc(v) + '">';
    }
    return wrap;
  }

  // 从表单中收集值
  function collectValues(form) {
    var out = {};
    form.querySelectorAll('[data-key]').forEach(function (el) {
      out[el.dataset.key] = el.value;
    });
    form.querySelectorAll('.pb-up').forEach(function (up) {
      out[up.dataset.field] = JSON.parse(up.dataset.ids || '[]');
      // 清理被移除/新增但未持久关联的文件：这里移除的一律删除
      (up.dataset.removed || '').trim().split(/\s+/).filter(Boolean).forEach(function (fid) {
        PB.deleteFile(fid);
      });
    });
    return out;
  }

  /* ================= 对象编辑表单 ================= */
  function editObject(key, item, onDone) {
    var schema = PB.getSchema(key);
    if (!schema) return;
    var formHTML = '<form class="pb-form" id="pb-form"></form>';
    openModal(item ? '编辑内容' : '新增内容', formHTML,
      '<button type="button" class="pb-btn" data-act="cancel">取消</button>' +
      '<button type="button" class="pb-btn primary" data-act="save">保存</button>');
    var form = modalEl.querySelector('#pb-form');
    schema.forEach(function (f) {
      form.appendChild(buildField(f, item ? item[f.key] : (f.type === 'images' || f.type === 'files' ? [] : '')));
    });
    modalEl.querySelector('[data-act=cancel]').addEventListener('click', closeModal);
    modalEl.querySelector('[data-act=save]').addEventListener('click', function () {
      var vals = collectValues(form);
      var target = item ? Object.assign({}, item) : { _id: 'i' + Date.now() + '_' + Math.random().toString(36).slice(2, 6) };
      for (var k in vals) {
        if (Array.isArray(vals[k])) target[k] = vals[k];
        else if (typeof vals[k] === 'string') target[k] = vals[k].trim();
      }
      if (!PB.get(key)) PB.set(key, []);
      if (Array.isArray(PB.get(key))) {
        PB.saveItem(key, target);
      } else {
        // 单对象（如 showcase）：合并保存
        var obj = Object.assign({}, PB.get(key), target);
        delete obj._id;
        PB.set(key, obj);
      }
      closeModal();
      if (onDone) onDone();
    });
  }

  /* ================= 文本编辑（data-bind） ================= */
  function bindText() {
    document.querySelectorAll('[data-bind]').forEach(function (el) {
      var path = el.dataset.bind.split('.');
      var val = PB.get(path[0]);
      for (var i = 1; i < path.length; i++) {
        if (val == null) break;
        val = val[path[i]];
      }
      if (val != null && el.textContent !== String(val)) el.textContent = val;
    });
  }

  function editBind(path, el) {
    var parts = path.split('.');
    var obj = PB.get(parts[0]);
    for (var i = 1; i < parts.length - 1; i++) obj = obj ? obj[parts[i]] : null;
    var leaf = parts[parts.length - 1];
    var oldVal = obj ? (obj[leaf] || '') : '';
    var isLong = oldVal.length > 40 || el.tagName === 'P' || el.tagName === 'DIV';
    openModal('修改文字',
      '<div class="pb-field"><label class="pb-label">内容</label>' +
      (isLong
        ? '<textarea class="pb-input" rows="6" id="pb-single">' + esc(oldVal) + '</textarea>'
        : '<input class="pb-input" type="text" id="pb-single" value="' + esc(oldVal) + '">') +
      '</div>',
      '<button type="button" class="pb-btn" data-act="cancel">取消</button>' +
      '<button type="button" class="pb-btn primary" data-act="save">保存</button>');
    modalEl.querySelector('[data-act=cancel]').addEventListener('click', closeModal);
    modalEl.querySelector('[data-act=save]').addEventListener('click', function () {
      obj[leaf] = modalEl.querySelector('#pb-single').value.trim();
      PB.set(parts[0], obj);
      closeModal();
    });
  }

  /* ================= 列表渲染 ================= */
  // PB.renderList('assignments', '#assign-list', function(item){ return '<div>...</div>'; })
  function renderList(key, containerSel, renderer, emptyText) {
    var container = document.querySelector(containerSel);
    if (!container) return;
    function draw() {
      PB.ensureIds(key);
      var list = PB.get(key) || [];
      var editMode = PB.isEditMode();
      var html = list.map(function (item) {
        return '<div class="pb-item" data-c="' + key + '" data-id="' + item._id + '">' +
          renderer(item) +
          (editMode
            ? '<div class="pb-item-tools">' +
              '<button class="pb-tool" data-act="up" title="上移">↑</button>' +
              '<button class="pb-tool" data-act="down" title="下移">↓</button>' +
              '<button class="pb-tool" data-act="edit" title="编辑">✏️</button>' +
              '<button class="pb-tool danger" data-act="del" title="删除">🗑️</button>' +
              '</div>'
            : '') +
          '</div>';
      }).join('');
      if (!list.length) {
        html = '<div class="pb-empty">' + esc(emptyText || '暂无内容') + '</div>';
      }
      if (editMode) {
        html += '<button class="pb-add" data-act="add">＋ 新增一条</button>';
      }
      container.innerHTML = html;
    }
    draw();
    PB.onChange(draw);
    container.addEventListener('click', function (e) {
      var addBtn = e.target.closest('.pb-add');
      if (addBtn) { editObject(key, null); return; }
      var btn = e.target.closest('.pb-tool');
      if (!btn) return;
      var itemEl = btn.closest('.pb-item');
      var id = itemEl.dataset.id;
      var item = PB.findById(key, id);
      if (!item) return;
      var act = btn.dataset.act;
      if (act === 'edit') editObject(key, item);
      else if (act === 'del') {
        if (confirm('确定删除这一条吗？相关的上传图片和附件也会一并删除。')) PB.deleteItem(key, id);
      } else if (act === 'up') PB.moveItem(key, id, -1);
      else if (act === 'down') PB.moveItem(key, id, 1);
    });
  }

  // 渲染集合内的图片/附件（用于页面展示）
  function mediaHTML(ids, ctx) {
    if (!ids || !ids.length) return '';
    var html = '<div class="pb-media ' + (ctx || '') + '">';
    ids.forEach(function (fid) {
      html += '<div class="pb-media-item" data-fid="' + esc(fid) + '"><span class="pb-media-loading">加载中…</span></div>';
    });
    html += '</div>';
    // 异步填充图片或附件链接
    setTimeout(function () {
      ids.forEach(function (fid) {
        var el = document.querySelector('[data-fid="' + fid + '"]');
        if (!el) return;
        PB.getFile(fid).then(function (rec) {
          if (!rec) { el.innerHTML = '<span class="pb-media-loading">文件已丢失，请重新上传</span>'; return; }
          if (/^image\//.test(rec.type)) {
            return PB.getFileURL(fid).then(function (url) {
              el.innerHTML = '<img src="' + url + '" alt="' + esc(rec.name) + '" loading="lazy">';
            });
          }
          el.innerHTML = '<a class="pb-filelink" href="#" data-dl="1">📎 ' + esc(rec.name) + '</a>';
          el.querySelector('a').addEventListener('click', function (ev) {
            ev.preventDefault();
            PB.getFileURL(fid).then(function (url) {
              var a = document.createElement('a');
              a.href = url; a.download = rec.name; a.click();
            });
          });
        });
      });
    }, 0);
    return html;
  }

  /* ================= 设置面板 ================= */
  function openSettings() {
    var formHTML = '<form class="pb-form" id="pb-form"></form>';
    openModal('个人信息设置', formHTML,
      '<div style="display:flex;flex-wrap:wrap;gap:8px;width:100%">' +
      '<button type="button" class="pb-btn" data-act="export">⬇ 导出备份</button>' +
      '<button type="button" class="pb-btn" data-act="import">⬆ 导入备份</button>' +
      '<button type="button" class="pb-btn danger" data-act="reset">恢复默认内容</button>' +
      '</div>' +
      '<div style="display:flex;gap:8px">' +
      '<button type="button" class="pb-btn" data-act="cancel">取消</button>' +
      '<button type="button" class="pb-btn primary" data-act="save">保存</button>' +
      '</div>');
    var form = modalEl.querySelector('#pb-form');
    var profile = clone(PB.get('profile'));
    PB.getSchema('profile').forEach(function (f) {
      form.appendChild(buildField(f, profile[f.key]));
    });
    modalEl.querySelector('[data-act=cancel]').addEventListener('click', closeModal);
    modalEl.querySelector('[data-act=save]').addEventListener('click', function () {
      var vals = collectValues(form);
      Object.assign(profile, vals);
      PB.set('profile', profile);
      closeModal();
    });
    modalEl.querySelector('[data-act=export]').addEventListener('click', function () {
      PB.exportAll().then(function (text) {
        var blob = new Blob([text], { type: 'application/json' });
        var a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = '作品集备份-' + new Date().toISOString().slice(0, 10) + '.json';
        a.click();
      });
    });
    modalEl.querySelector('[data-act=import]').addEventListener('click', function () {
      var input = document.createElement('input');
      input.type = 'file'; input.accept = '.json';
      input.addEventListener('change', function () {
        var f = input.files[0];
        if (!f) return;
        var r = new FileReader();
        r.onload = function () {
          PB.importAll(r.result).then(function () {
            alert('导入成功！');
            closeModal();
          }).catch(function (err) { alert('导入失败：' + err.message); });
        };
        r.readAsText(f);
      });
      input.click();
    });
    modalEl.querySelector('[data-act=reset]').addEventListener('click', function () {
      if (confirm('恢复默认会清空你修改过的全部文字内容和已上传的文件，确定吗？')) {
        PB.resetAll();
        closeModal();
      }
    });
  }

  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  /* ================= 编辑模式 UI ================= */
  function buildChrome() {
    // 页头设置按钮
    var headerContainer = document.querySelector('.site-header .container');
    if (headerContainer && !document.getElementById('pb-settings-btn')) {
      var btn = document.createElement('button');
      btn.id = 'pb-settings-btn';
      btn.className = 'pb-settings-btn';
      btn.innerHTML = '⚙ <span>设置</span>';
      btn.addEventListener('click', openSettings);
      headerContainer.appendChild(btn);
    }

    // 编辑模式悬浮球
    var fab = document.createElement('button');
    fab.className = 'pb-fab';
    fab.addEventListener('click', function () {
      var on = !PB.isEditMode();
      PB.setEditMode(on);
      applyEditMode();
    });
    document.body.appendChild(fab);

    // 编辑模式提示条
    var bar = document.createElement('div');
    bar.className = 'pb-editbar';
    bar.innerHTML = '✏️ 编辑模式：点击带虚线的文字即可修改；各列表可新增 / 编辑 / 删除 / 排序。' +
      '<span class="pb-draft-badge" id="pb-draft-badge" hidden>有未发布的修改</span>' +
      '<button type="button" class="pb-editbar-btn" id="pb-publish-btn" hidden title="导出全部内容，固化后所有访客可见">📤 导出到全站</button>' +
      '<button type="button" class="pb-editbar-btn" id="pb-discard-btn" hidden title="放弃本浏览器未发布的修改">放弃修改</button>' +
      '<button type="button" class="pb-editbar-done">完成</button>';
    document.body.appendChild(bar);
    bar.querySelector('.pb-editbar-done').addEventListener('click', function () {
      PB.setEditMode(false);
      applyEditMode();
    });
    bar.querySelector('#pb-publish-btn').addEventListener('click', function () {
      PB.exportAll().then(function (text) {
        var blob = new Blob([text], { type: 'application/json' });
        var a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'site-data.json';
        a.click();
        alert('已下载 site-data.json ✅\n\n把它发给 AI 助手并说「固化发布」，发布成功后：\n1. 所有访问者打开网址都会看到你当前的修改；\n2. 本浏览器保存的草稿会自动清除。\n\n注意：发布前这些修改只有你自己能看到。');
      }).catch(function () {
        alert('导出失败，请重试。');
      });
    });
    bar.querySelector('#pb-discard-btn').addEventListener('click', function () {
      if (confirm('放弃未发布的修改？\n\n本浏览器保存的草稿会被清空，页面恢复为线上最新发布内容（网站本身不受影响）。')) {
        PB.discardDraft();
        bindText();
        refreshDraftState();
      }
    });

    applyEditMode();
    PB.onChange(refreshDraftState);
  }

  // 刷新"未发布修改"徽标与按钮的显示状态
  function refreshDraftState() {
    var has = false;
    try { has = PB.hasDraft(); } catch (e) {}
    ['pb-draft-badge', 'pb-publish-btn', 'pb-discard-btn'].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.hidden = !has;
    });
  }

  function applyEditMode() {
    var on = PB.isEditMode();
    document.body.classList.toggle('pb-editing', on);
    var fab = document.querySelector('.pb-fab');
    if (fab) fab.textContent = on ? '✕' : '✏️';
    if (on) bindText();
  }

  /* ================= 启动 ================= */
  document.addEventListener('DOMContentLoaded', function () {
    bindText();
    // 面向访客的个人网站不显示任何编辑管理界面（设置按钮/悬浮球/编辑条）。
    // 仅当网址带 ?edit=1 时才注入，供站主自己修改内容使用。
    var editRequested = /[?&]edit=1(?:&|$)/.test(location.search);
    if (editRequested) buildChrome();
    // 编辑模式下，点击带 data-bind 的文字可修改
    document.addEventListener('click', function (e) {
      if (!PB.isEditMode()) return;
      var el = e.target.closest('[data-bind]');
      if (el && !e.target.closest('a') && !e.target.closest('button')) {
        e.preventDefault();
        editBind(el.dataset.bind, el);
      }
    });
  });

  // 暴露 API
  window.PBUI = {
    renderList: renderList,
    mediaHTML: mediaHTML,
    editObject: editObject,
    editSettings: openSettings,
    esc: esc
  };
})();
