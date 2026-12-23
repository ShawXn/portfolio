/* ============================================================
   个人作品集 · 数据层（data.js）
   - 线上内容：固化在本文件的 DEFAULTS 中（PUBLISHED_REV 为发布版本号）
   - 未发布的修改：localStorage（键 pb_site_v1），仅当前浏览器可见（草稿）
   - 上传的图片/附件：IndexedDB（库名 pb_files）；固化发布后进入
     内置文件表 BUILTIN_FILES，所有访客可见
   - 数据流：访客打开页面 → 读最新固化的 DEFAULTS；本浏览器若保存过
     草稿且线上未更新 → 叠加显示草稿；线上版本更新 → 旧草稿自动作废
   - 固化流程：编辑模式下点「导出到全站」→ 把 site-data.json 发给
     AI 助手 → 写入 DEFAULTS 并将 PUBLISHED_REV +1 → 重新发布
   ============================================================ */

var PB = (function () {
  var LS_KEY = 'pb_site_v1';
  var LS_EDIT = 'pb_edit_mode';
  var LS_MIGRATED = 'pb_migrated_v2';
  var LS_SEEN_REV = 'pb_seen_rev';
  // 网站固化的内容版本号：每固化一次导出数据并重新发布，此数字 +1。
  // 各浏览器记录见过的版本号，线上版本更高时本地草稿/旧缓存自动作废。
  var PUBLISHED_REV = 10;
  // 固化发布时由 AI 助手填充的内置文件表：id -> { name, type, data(dataURL) }
  var BUILTIN_FILES = {};
  var DB_NAME = 'pb_files';
  var DB_STORE = 'files';

  /* ---------------- 默认内容（首次打开时使用） ---------------- */
  var DEFAULTS = {
    profile: {
      name: '肖芯柠',
      org: '经济学院 · 数字经济 2502 班',
      sid: '1025007547',
      direction: 'AI 辅助编程',
      academic: '学业成绩稳定在中上水平，数字经济核心课程均顺利通过',
      interest: '效率工具、教育科技',
      hobbies: '折腾数码和效率工具；玩独立游戏（最爱像素风的平台跳跃）；看小说和科幻电影，戴耳机听歌写代码',
      contact: '2632200832@qq.com',
      motto: '正在把"想法"一个个变成"能跑起来的产品"。这个网站上的每一个链接，都是我亲手点过"发布"的。',
      intro: '经济学院学生，编程从大学的一点 Python 自学起步，现在能用 AI 协作走完"需求 → 原型 → 编码 → 调试 → 部署 → 迭代"的完整流程。这个网站最早是《数智编程技术基础及应用》的课程作业，现在放着课程里做的游戏、工具和网站，也有课程之外顺手写的东西——以及踩过的坑。',
      avatar: '' // 头像图片的文件 id，上传后自动填入
    },
    milestones: [
      { date: '2025.09', text: '入学经济学院。课余自己翻教程学过一点 Python，写过抓取课表的小脚本——从没做出过一个"完整的东西"。' },
      { date: '2026.09', text: '《数智编程技术基础及应用》开课，写下人生第一个 HTML 页面：一个只有三段文字的自我介绍，改了半天对不齐。' },
      { date: '2026.09', text: '个人作品集网站上线。养成"改一点、发一版、马上自己点开验证"的习惯，网址从此没变过。' },
      { date: '2026.09', text: '第一次完整跑通"想法 → 上线"：和 AI 协作做出保险推荐原型 OntoMatch，学会了把需求拆成一条条说清楚。' },
      { date: '2026.09', text: '把课程小游戏重构成六关闯关制的《奇幻冒险岛》：进度保存、难度递进、关卡选择——第一次体会到"迭代一个自己爱的项目"有多上头。' },
      { date: '2026.10', text: '按课程实践要求，一周用 React + TypeScript 做完 4 个实用工具并部署两种平台，作品集上公网可访问的链接达到 6 个。' },
      { date: '2026.11', text: '对照网站美化方法论给全站做"去 AI 味"改版：占位内容全部换成真实经历，校园集市项目上线——作品集发展到 7 个可体验的项目。' }
    ],
    skills: [
      { name: 'HTML / CSS / 响应式页面', level: 65, note: '熟悉' },
      { name: 'JavaScript 与 Canvas 游戏开发', level: 55, note: '熟悉' },
      { name: 'React + TypeScript（Vite / Tailwind）', level: 45, note: '入门' },
      { name: 'Python 数据处理', level: 40, note: '了解' },
      { name: '部署与发布（WorkBuddy / Netlify）', level: 70, note: '熟悉' }
    ],
    tags: [
      { text: 'AI 对话编程' }, { text: '提示词设计' }, { text: '需求拆解' },
      { text: 'Canvas 游戏开发' }, { text: 'React + TypeScript' }, { text: 'Git 版本管理' },
      { text: '双平台部署' }, { text: '自动化仿真测试' }
    ],
    assignments: [
      {
        date: '2026-09-25',
        title: '作业一：静态个人主页',
        task: '用 HTML/CSS 做一个响应式个人主页，包含自我介绍与作品链接。',
        idea: '先在纸上画了三段式布局的线框图（导航 / 介绍 / 底部），配色只定了"不要蓝紫渐变"，最后选了暖白纸底配绿色高亮——因为看起来不像模板。',
        process: '最大的坑是移动端导航溢出：五个栏目在手机上挤成两行还错位。用媒体查询 + 汉堡菜单解决，顺手理解了 Flex 与盒模型。',
        reflect: '第一次知道"写完在自己手机上打开"和"在电脑上看着还行"是两回事。以后所有页面默认先做窄屏适配。',
        images: [],
        files: []
      },
      {
        date: '2026-10-23',
        title: '作业二：个人工具开发（4 个 React 应用）',
        task: '按《个人工具开发》实践要求，完成待办事项（进阶版）、Markdown 笔记、番茄钟、天气查询，掌握至少两种部署方式并提交公网链接。',
        idea: '四个工具统一用 React 18 + TypeScript + Vite + Tailwind 一套技术栈，避免每个项目换一套写法；天气查询用免 key 的 Open-Meteo API，省去注册和密钥管理。',
        process: 'npm install 在中文路径下报 esbuild 校验错误，卡了半小时——最后用 --ignore-scripts 装过，运行不受影响。番茄钟的通知权限要用户手动授权，第一次做浏览器通知 API。',
        reflect: '收获最大的是"一套工程脚手架复制四份"的效率：第二个工具起，搭骨架的时间从半天缩到十分钟。部署时把作品集短暂覆盖过一次，从此记住"同一工作区只托管一个站点，其余走子路径"。',
        images: [],
        files: []
      },
      {
        date: '2026-10-24',
        title: '作业三：网站部署与公网发布',
        task: '掌握至少两种部署方式，确保每个项目都有公网可访问的链接。',
        idea: '方式一用 WorkBuddy 托管主站（Node 静态服务 + 固定域名）；方式二用 Netlify Drop 拖拽部署待办清单，对比两种平台在操作成本上的差异。',
        process: 'Netlify 发布完自己能打开，发给同学却是 401 跳登录页——新账号项目默认是"私有可见性"。在控制台把 Visitor access 改成 Public 才解决。',
        reflect: '部署不等于上线：自己能访问 ≠ 别人能访问，验证链接一定要换个无登录的环境打开一次。',
        images: [],
        files: []
      }
    ],
    projects: [
      {
        title: '奇幻冒险岛 —— 2D 横版平台闯关小游戏（V2.0 六关版）',
        desc: '原创横版平台跳跃游戏：奔跑、跳跃、踩踏敌人、收集金币，六关闯关制（森林入口 → 藤蔓阶梯 → 岩谷回廊 → 云桥天梯 → 熔岩裂缝 → 暮色王座）。通关解锁下一关、进度自动保存、分数跨关累计；难度四维递进：坑宽 80→100px、敌人 8→20 只、敌速 1.15→1.7、地形要素逐关解锁。支持键盘与移动端虚拟按键。',
        link: './works/fantasy-adventure/index.html',
        tech: 'HTML5 Canvas + 原生 JavaScript，零依赖零外部素材（角色/场景程序化绘制，音效由 WebAudio 合成）。输入/物理/AABB碰撞/摄像机/状态机模块化分离，经 11 轮无头端到端仿真压测修出真实 bug。',
        images: []
      },
      {
        title: '待办清单 · 进阶版',
        desc: '不只是打勾：每条待办带描述、截止日期、优先级和分类，支持按状态/优先级/分类多条件筛选、模糊搜索，顶部实时显示完成率。数据存浏览器本地，刷新不丢。',
        link: './tools/todo-app/',
        tech: 'React 18 + TypeScript + Zustand 状态管理 + Tailwind CSS + date-fns；LocalStorage 持久化。',
        images: ['assets/img/tool-todo.png']
      },
      {
        title: 'Markdown 笔记',
        desc: '左边写、右边实时预览的分栏笔记：支持标题/列表/表格/图片等常用语法，代码块带语法高亮；笔记列表支持搜索与一键删除。',
        link: './tools/markdown-notes/',
        tech: 'React 18 + TypeScript + react-markdown + react-syntax-highlighter；LocalStorage 持久化。',
        images: ['assets/img/tool-notes.png']
      },
      {
        title: '番茄钟',
        desc: '25 分钟专注 + 5 分钟休息的圆环倒计时，支持开始/暂停/重置；时间到弹浏览器通知并播放提示音；自动统计今日与本周完成的番茄数。',
        link: './tools/pomodoro-timer/',
        tech: 'React 18 + TypeScript + Web Audio API + Notification API；LocalStorage 持久化。',
        images: ['assets/img/tool-pomodoro.png']
      },
      {
        title: '天气查询',
        desc: '输入城市名即查当前天气与未来 5 日预报，支持浏览器一键定位；常用城市可收藏，下次打开直接看。',
        link: './tools/weather-app/',
        tech: 'React 18 + TypeScript + Open-Meteo 免费 API（免密钥）+ Geolocation；LocalStorage 持久化。',
        images: ['assets/img/tool-weather.png']
      },
      {
        title: '校园集市 —— 校园二手闲置交易平台',
        desc: '面向本校学生的二手闲置信息与交易平台：邮箱注册登录、发布闲置（图片上传）、浏览与搜索商品、下单与订单通知、交易留言实时推送。完整的数据库课程设计：8 张业务表 + 主键/外键/CHECK/索引/触发器，RLS 行级安全控制权限（匿名只能看、登录只能改自己的、管理员可管理）。',
        link: './works/campus-market/',
        tech: '原生 HTML/CSS/JavaScript（无框架无构建）；Supabase 全家桶：Auth 邮箱认证、PostgreSQL 数据库、RLS 行级安全、Storage 图片存储（按用户目录隔离）、Realtime 实时订阅。配套交付需求分析/数据库设计文档与建库 SQL 脚本。',
        images: ['assets/img/campus-home.jpg']
      },
      {
        title: '智保匹配 OntoMatch —— AI 驱动的保险智能推荐系统（原型）',
        desc: '面向"非标体"人群（甲状腺结节、乳腺结节、高血压等）的保险智能推荐演示平台。输入基本信息与健康异常后，系统做保障缺口分析、多产品核保预测对比，并给出可解释的推荐结论——每条推荐都附完整推理链，可追溯到条款原文。',
        link: './works/insurance-recommendation.html',
        tech: '纯前端实现：基于"本体论 + 规则推理"的可解释推荐引擎，内置十余款真实医疗险产品知识库（JSON 结构化条款）；单文件 HTML/CSS/JS，无后端依赖。',
        images: []
      }
    ],
    processItems: [
      {
        type: '需求',
        date: '2026-09-10',
        title: '把小游戏从"能玩"升级成"想一直玩"',
        content: 'V1 版只有三个不连贯的关卡，死了从头再来，玩两把就不想打开了。给自己定的需求：① 关卡连贯可解锁；② 进度自动保存；③ 难度要有曲线（第一关谁都能过，第六关会死很多次）。据此定出六关主题与四维难度参数（坑宽/敌数/敌速/地形要素）。',
        images: []
      },
      {
        type: '提示词',
        date: '2026-11-07',
        title: '用"禁止清单"让 AI 做出不像 AI 的页面',
        content: '让 AI 做网页，默认产物永远是蓝紫渐变 + Hero 三卡片。这次改版我把要求写成约束：① 禁止蓝紫渐变与 Tailwind 默认色，主色用暖白纸感 + 绿色高亮；② 背景禁止纯平，必须加噪点纹理；③ 文案必须口语化、带具体数字，禁止"提升生产力""卓越体验"这类空话；④ 装饰图标禁止用 Emoji。对照《Vibe Coding 网站美化技巧》的 7 个方法逐条落地——你现在看到的这个页面就是成果。',
        images: []
      },
      {
        type: '问题与解决',
        date: '2026-10-23',
        title: 'npm install 在中文路径下装不上依赖',
        content: '在"个人作品网站/course-projects"目录装依赖，esbuild 的 postinstall 校验脚本报 ENOENT。排查发现是中文路径 + spawn 组合的兼容问题。解法：npm install --ignore-scripts 跳过安装脚本（esbuild 二进制随平台包已就位，运行不受影响），四个项目全部构建成功。',
        images: []
      },
      {
        type: '问题与解决',
        date: '2026-10-24',
        title: 'Netlify 链接发给同学却是 401',
        content: 'Netlify Drop 部署完，自己浏览器能打开，同学说打不开、跳登录页。搜了才知道新账号项目默认"私有可见性"（Private），访客一律 401。到控制台 Project configuration → Visitor access → Public 改完才真正公开。教训：验证部署必须用无登录环境。',
        images: []
      },
      {
        type: '问题与解决',
        date: '2026-09-27',
        title: '游戏菜单按钮散落了一屏',
        content: '关卡选择面板点"返回"后，主菜单上凭空散布着 7 个错位的按钮。定位到根因：返回按钮只把面板标志位关掉，没有重建菜单按钮数组，绘制函数拿着关卡网格的坐标画菜单。修复方案是关闭覆盖层一律走统一的状态机入口。顺手修掉了游戏说明页的同款隐患——同一种 bug 出现两次，就该想想是不是模式问题。',
        images: []
      }
    ],
    iterations: [
      /* ---- 奇幻冒险岛 ---- */
      {
        project: '奇幻冒险岛',
        date: '2026-09-20',
        version: 'V2.0',
        what: '游戏从三关重构成六关闯关制：新增关卡选择面板、通关解锁、进度自动保存、分数跨关累计。',
        why: 'V1 死了从头再来，玩家（我自己）流失率 100%。',
        result: '第一次有了"打完一关想打下一关"的反馈；也让难度设计有了抓手——每关改参数就能调曲线。',
        next: '做无头仿真压测，把隐藏 bug 在发布前跑出来。',
        images: []
      },
      {
        project: '奇幻冒险岛',
        date: '2026-09-26',
        version: '仿真压测',
        what: '写无头端到端仿真脚本，用真实输入驱动真实游戏循环逐帧跑关，前后迭代 11 版。',
        why: '"我自己玩着没问题"不等于没问题，要脚本跑过才算数。',
        result: '修出 3 个肉眼很难发现的真实 bug：尸体碰撞、生命重入扣减、擦角瞬移。',
        next: '让 bot 学会让行，把后几关也自动跑通。',
        images: []
      },
      {
        project: '奇幻冒险岛',
        date: '2026-09-27',
        version: 'V2.0.1',
        what: '主菜单按钮布局改为按数量自适应。',
        why: 'V2.0 新增第三个按钮后，按钮区总高超出 540 画布，与提示行重叠。',
        result: '复测菜单与提示行互不重叠。',
        next: '关卡选择面板还没查，可能有同款问题。',
        images: []
      },
      {
        project: '奇幻冒险岛',
        date: '2026-09-27',
        version: 'V2.0.3',
        what: '修复"返回主菜单后按钮散落一屏"：关闭覆盖层一律走状态机重建按钮数组。',
        why: '浏览器完整复现用户路径后定位根因——返回只改标志位、不重建按钮。',
        result: '关卡选择、游戏说明两条返回路径全部回归通过；发现并修掉同款隐患。',
        next: '以后同类覆盖层一律收口到 setState。',
        images: []
      },
      /* ---- 待办清单 ---- */
      {
        project: '待办清单',
        date: '2026-10-21',
        version: 'V1.0',
        what: '基础版：待办的增删改查 + 完成打勾，LocalStorage 持久化。',
        why: '先跑通最小可用版本，再往上叠功能。',
        result: '刷新不丢数据，骨架立住了。',
        next: '只会打勾的工具自己都不想用，得加管理维度。',
        images: []
      },
      {
        project: '待办清单',
        date: '2026-10-22',
        version: 'V1.1',
        what: '每条待办增加描述、截止日期、优先级、分类；支持多条件筛选、模糊搜索、完成率统计。',
        why: '任务一多，平铺列表根本找不到今天要办的事。',
        result: '筛选、搜索、顶部统计三件套齐了，界面立住了。',
        next: '并入作品集子路径，和别的工具统一入口。',
        images: []
      },
      {
        project: '待办清单',
        date: '2026-10-23',
        version: 'V1.2',
        what: '构建 base 改为相对路径，以 /tools/todo-app/ 子路径并入作品集。',
        why: '单独建站时部署工具把作品集覆盖过一次，统一改子路径托管。',
        result: '主站一个域名承载全部项目，链接固定不变。',
        next: '补 Netlify 第二部署方式拿双平台链接。',
        images: []
      },
      /* ---- Markdown 笔记 ---- */
      {
        project: 'Markdown 笔记',
        date: '2026-10-22',
        version: 'V1.0',
        what: '左写右预览的分栏编辑器，支持常用 Markdown 语法，LocalStorage 保存。',
        why: '课程实践项目，先验证 react-markdown 实时渲染方案可行。',
        result: '输入即渲染，延迟无感。',
        next: '代码块还是纯文本，对程序员笔记来说不够用。',
        images: []
      },
      {
        project: 'Markdown 笔记',
        date: '2026-10-23',
        version: 'V1.1',
        what: '代码块加语法高亮（react-syntax-highlighter）；笔记列表增加搜索与一键删除。',
        why: '贴代码没有高亮就没法当开发笔记用。',
        result: '代码即时带色渲染；多条笔记也能一秒定位。',
        next: '支持导出 .md 文件。',
        images: []
      },
      /* ---- 番茄钟 ---- */
      {
        project: '番茄钟',
        date: '2026-10-22',
        version: 'V1.0',
        what: '25/5 分钟圆环倒计时，开始/暂停/重置。',
        why: '最小版本先跑通计时核心。',
        result: '倒计时精度验证无误。',
        next: '切去干别的就错过结束时间，必须加提醒。',
        images: []
      },
      {
        project: '番茄钟',
        date: '2026-10-23',
        version: 'V1.1',
        what: '结束弹浏览器通知（Notification API）+ 播放提示音（Web Audio）；新增今日/本周完成统计。',
        why: '专注时人在别的窗口，光靠看屏幕不行。',
        result: '挂后台也能准时提醒；统计数让自己有点凑数的小动力。',
        next: '支持自定义时长档位。',
        images: []
      },
      /* ---- 天气查询 ---- */
      {
        project: '天气查询',
        date: '2026-10-22',
        version: 'V1.0',
        what: '城市搜索 + 当前天气 + 5 日预报，数据来自 Open-Meteo 免费 API（免密钥）。',
        why: '课程指定天气应用；选免 key 渠道省掉注册流程和密钥泄露风险。',
        result: '实测查北京返回真实数据（10° 晴），API 链路完整可用。',
        next: '每次都输城市太麻烦，加定位和收藏。',
        images: []
      },
      {
        project: '天气查询',
        date: '2026-10-23',
        version: 'V1.1',
        what: '浏览器一键定位（Geolocation）+ 常用城市收藏；顺手修复构建目录路径笔误导致的打包失败。',
        why: '高频用户（我自己）应该打开就看到本地天气。',
        result: '打开即定位，收藏城市一键切换。',
        next: '加降水提醒。',
        images: []
      },
      /* ---- 校园集市 ---- */
      {
        project: '校园集市',
        date: '2026-11-07',
        version: 'V1.1',
        what: '线上部署副本切换到演示模式（内置示例数据）。',
        why: 'Supabase 免费层项目闲置被自动暂停，接口全部失联，访客打开报"加载失败"。',
        result: '界面完整可点、流程可演示，在线体验链接保证打得开；源码保留真实数据库配置。',
        next: '恢复 Supabase 项目后一键切回真实数据库模式。',
        images: []
      },
      /* ---- 智保匹配 OntoMatch ---- */
      {
        project: '智保匹配 OntoMatch',
        date: '2026-09-22',
        version: 'V1.0',
        what: '定位从"通用保险推荐"收敛为聚焦"非标体"人群（甲状腺结节、乳腺结节、高血压等）。',
        why: '健康人群哪儿都能买保险，真正找不到产品的恰恰是带异常指标的人——痛点更锐利。',
        result: '产品知识库围绕非标体核保重建，每条推荐结论附带可解释推理链。',
        next: '扩充产品库覆盖面。',
        images: []
      },
      {
        project: '智保匹配 OntoMatch',
        date: '2026-09-26',
        version: 'V1.1',
        what: '随作品集上线固化：单文件实现、零后端依赖，访客打开即用。',
        why: '作品集要求在线体验链接必须随时可打开。',
        result: '作为作品集第一批项目上线公网。',
        next: '评估接入云端数据层。',
        images: []
      },
      /* ---- 个人作品集（本站） ---- */
      {
        project: '个人作品集（本站）',
        date: '2026-10-24',
        version: '工具集并入',
        what: '4 个 React 工具以 /tools/ 子路径并入主站，项目页新增入口。',
        why: '单独建站时部署工具把本站覆盖过一次——同一工作区只允许一个站点。',
        result: '一个域名承载全部项目，公网可访问链接达到 6 个，也成了"两种部署方式"作业的方式一。',
        next: '每个工具补真实运行截图与独立卡片。',
        images: []
      },
      {
        project: '个人作品集（本站）',
        date: '2026-11-07',
        version: '去AI味改版',
        what: '全站占位内容替换为真实经历，工具拆成独立卡片并配运行截图，背景加噪点纹理，导航图标从 Emoji 换成编号，迭代记录按项目分组。',
        why: '对照《Vibe Coding 网站美化技巧》自查：内容空洞、纯平背景、Emoji 图标全是典型 AI 味。',
        result: '每个板块都有可查证的真实细节，视觉脱离模板感。',
        next: '给标志性成果页补游戏录屏或 GIF。',
        images: []
      }
    ],
    showcase: {
      title: '奇幻冒险岛 —— 六关闯关制横版游戏',
      problem: '课程小游戏通常是"一个关卡玩一次就删"的作业。我想做的是一个能让人主动打开第二次的游戏：有目标感（解锁下一关）、有成长感（难度爬坡）、有记忆点（进度不会丢）。',
      users: '同学和老师——点开链接 3 秒内要能上手，不需要任何说明；也给自己：一个愿意反复打磨的练手项目。',
      solution: '六关主题渐进（森林 → 藤蔓 → 岩谷 → 云桥 → 熔岩 → 暮色），四维难度参数逐关递进；关卡数据与逻辑完全解耦（levels.js），调难度只改数据不碰引擎。用 Canvas 程序化绘制所有角色与场景，零外部素材，音效用 WebAudio 现场合成。',
      features: '① 六关闯关 + 通关解锁；② 进度自动保存（localStorage）；③ 分数跨关累计；④ 踩踏敌人 / 收集金币 / 陷阱与终点旗；⑤ 关卡选择面板；⑥ 暂停 / 通关结算 / 失败重试；⑦ 移动端虚拟按键。',
      stack: 'HTML5 Canvas + 原生 JavaScript（ES5 风格，零依赖）。模块化：输入 / 物理 / AABB 碰撞 / 摄像机 / 状态机各自独立文件；经 11 轮无头端到端仿真压测（真实输入驱动真实游戏循环）修出尸体碰撞、生命重入扣减、擦角瞬移等真实 bug。',
      link: './works/fantasy-adventure/index.html',
      retrospect: '做得好的：数据驱动关卡 + 统一状态机，让 V2.0 的大改没有伤到引擎；仿真压测把"我玩着没问题"变成"脚本跑过也没问题"。踩过的坑：让 bot 模拟人类走位比想象难一个数量级，让行策略最终没收敛——但也证明了 4 个关卡本身可通关，是 bot 不行不是游戏不行。如果重做：一开始就把覆盖层关闭动作全部收口到状态机，能省掉一次全局散落 bug。',
      images: []
    },
    reviewSections: [
      { title: '能力变化', content: '学期初：只会照抄 Python 脚本，连 <div> 怎么对齐都要搜。现在：能独立走完"需求 → 原型 → 编码 → 调试 → 部署 → 迭代"整条链，遇到报错先自己读堆栈，读不懂再带着上下文问 AI。React 还只是"能照着做"，但游戏引擎那 3000 行原生 JS 是真的一行行啃下来的。' },
      { title: '有效方法', content: '① 先跑通最小版本再迭代：游戏 V1 虽然糙，但物理和碰撞框架是对的，V2.0 六关只是在上面加数据；② 改一点发一版马上验证：网址固定 + 版本号递增，每次改动 3 分钟内就能在手机上看到效果；③ 给 AI 划清边界：需求拆成一条条、禁止项写清楚，产出质量立刻不一样。' },
      { title: '失败经验', content: '环境折腾花掉的时间比想象多：中文路径让 npm 装不上依赖、esbuild 报错查了半小时；部署时把作品集覆盖过一次（好在恢复了），Netlify 私有可见性 401 害我重发了一遍才发现原因。游戏里最痛的是按钮散落 bug——同一个模式错了两处才学会"同类问题要找共同根因"。' },
      { title: '后续计划', content: '① 给游戏加新机制（二段跳 / 移动平台）并把仿真 bot 的让行策略收敛掉；② 学一点后端，让番茄钟的统计能跨设备同步；③ 继续打磨这个网站的设计——下一版想给标志性成果页加一段游戏录屏。' }
    ],
    about: {
      attribution: '本站代码在与 AI 协作中完成：AI 负责生成代码框架、排查报错、解释 API；需求定义、方案取舍、每一步发布验证和内容真实性由本人负责。游戏引擎核心逻辑（物理/碰撞/状态机）逐行读过并亲手修过 bug。本站不含任何密钥、密码与隐私数据；所有项目链接均为本人部署、公网可访问。'
    }
  };

  /* ---------------- 表单结构定义 ---------------- */
  var SCHEMA = {
    profile: [
      { key: 'name', label: '姓名 / 展示名', type: 'text' },
      { key: 'org', label: '院系班级', type: 'text' },
      { key: 'sid', label: '学号', type: 'text' },
      { key: 'direction', label: '学习方向', type: 'text' },
      { key: 'academic', label: '学业情况', type: 'text' },
      { key: 'interest', label: '兴趣领域', type: 'text' },
      { key: 'hobbies', label: '爱好（课余喜欢做什么）', type: 'textarea' },
      { key: 'contact', label: '联系方式', type: 'text' },
      { key: 'motto', label: '一句话介绍', type: 'textarea' },
      { key: 'intro', label: '作品集简介（首页段落）', type: 'textarea' },
      { key: 'avatar', label: '头像照片', type: 'image' }
    ],
    milestones: [
      { key: 'date', label: '时间节点', type: 'text' },
      { key: 'text', label: '经历描述', type: 'textarea' }
    ],
    skills: [
      { key: 'name', label: '技能名称', type: 'text' },
      { key: 'level', label: '掌握程度（0-100 的数字）', type: 'text' },
      { key: 'note', label: '程度说明（了解/熟悉/掌握）', type: 'text' }
    ],
    tags: [{ key: 'text', label: '标签文字', type: 'text' }],
    assignments: [
      { key: 'date', label: '提交时间', type: 'text' },
      { key: 'title', label: '作业标题', type: 'text' },
      { key: 'task', label: '任务要求', type: 'textarea' },
      { key: 'idea', label: '我的思路', type: 'textarea' },
      { key: 'process', label: '过程与问题解决', type: 'textarea' },
      { key: 'reflect', label: '反思与收获', type: 'textarea' },
      { key: 'images', label: '成果截图（可上传多张）', type: 'images' },
      { key: 'files', label: '附件（代码包 / 文档等）', type: 'files' }
    ],
    projects: [
      { key: 'title', label: '项目名称', type: 'text' },
      { key: 'desc', label: '功能说明', type: 'textarea' },
      { key: 'link', label: '在线体验链接', type: 'text' },
      { key: 'tech', label: '技术与工具说明', type: 'textarea' },
      { key: 'images', label: '关键页面截图（可上传多张）', type: 'images' }
    ],
    processItems: [
      { key: 'type', label: '类型（需求 / 原型 / 提示词 / 版本记录 / 问题与解决）', type: 'text' },
      { key: 'date', label: '日期', type: 'text' },
      { key: 'title', label: '标题', type: 'text' },
      { key: 'content', label: '详细内容', type: 'textarea' },
      { key: 'images', label: '配图（可上传多张）', type: 'images' }
    ],
    iterations: [
      { key: 'project', label: '所属项目', type: 'text' },
      { key: 'date', label: '日期', type: 'text' },
      { key: 'version', label: '版本号', type: 'text' },
      { key: 'what', label: '改了什么', type: 'textarea' },
      { key: 'why', label: '为什么改', type: 'textarea' },
      { key: 'result', label: '效果如何', type: 'textarea' },
      { key: 'next', label: '下一步是什么', type: 'textarea' },
      { key: 'images', label: '前后对比截图（可上传多张）', type: 'images' }
    ],
    showcase: [
      { key: 'title', label: '成果名称', type: 'text' },
      { key: 'problem', label: '问题', type: 'textarea' },
      { key: 'users', label: '用户', type: 'textarea' },
      { key: 'solution', label: '方案', type: 'textarea' },
      { key: 'features', label: '核心功能', type: 'textarea' },
      { key: 'stack', label: '技术栈', type: 'textarea' },
      { key: 'link', label: '在线演示链接', type: 'text' },
      { key: 'retrospect', label: '复盘', type: 'textarea' },
      { key: 'images', label: '演示截图（可上传多张）', type: 'images' }
    ],
    reviewSections: [
      { key: 'title', label: '小节标题', type: 'text' },
      { key: 'content', label: '内容', type: 'textarea' }
    ]
  };

  /* ---------------- 内部状态 ---------------- */
  var data = null;
  var db = null;
  var urlCache = {};
  var listeners = [];
  var dbReady = null;

  // 清理历史版本遗留的示例占位条目（标题以【示例】开头的），避免旧浏览器缓存
  // 的示例数据一直覆盖新默认内容；若清空后为空则回退到最新默认值。
  // emptyFallback=true 时（仅版本迁移执行一次），旧版"空列表"也回退默认内容
  // （修复用户曾误删示例条目导致的项目列表为空）；之后用户主动清空的列表会被尊重。
  function sanitizeSampleItems(merged, emptyFallback) {
    for (var key in DEFAULTS) {
      if (!Array.isArray(DEFAULTS[key]) || !Array.isArray(merged[key])) continue;
      var def = DEFAULTS[key];
      var saved = merged[key];
      var filtered = saved.filter(function (it) {
        return !(it && typeof it.title === 'string' && it.title.indexOf('【示例】') === 0);
      });
      if (filtered.length !== saved.length) {
        merged[key] = filtered.length ? filtered : clone(def);
      } else if (emptyFallback && filtered.length === 0 && def.length > 0) {
        merged[key] = clone(def);
      }
    }
  }

  function loadData() {
    var seen = 0, raw = null;
    try {
      seen = parseInt(localStorage.getItem(LS_SEEN_REV) || '0', 10) || 0;
      raw = localStorage.getItem(LS_KEY);
    } catch (e) {}
    // 线上发布了更新的固化内容：本浏览器保存的旧数据/草稿一律作废，
    // 保证每位访客（包括站长自己）看到的都是最新发布内容。
    if (seen < PUBLISHED_REV) {
      if (raw) { try { localStorage.removeItem(LS_KEY); } catch (e) {} }
      try { localStorage.setItem(LS_SEEN_REV, String(PUBLISHED_REV)); } catch (e) {}
      data = clone(DEFAULTS);
      return;
    }
    if (raw) {
      try {
        var saved = JSON.parse(raw);
        var merged = deepMerge(clone(DEFAULTS), saved);
        var needMigrate = !localStorage.getItem(LS_MIGRATED);
        sanitizeSampleItems(merged, needMigrate);
        data = merged;
        if (needMigrate) {
          localStorage.setItem(LS_MIGRATED, '1');
          persist(); // 把修复后的数据写回 localStorage，避免下次加载丢失
        }
        return;
      } catch (e) { /* 数据损坏则回退默认 */ }
    }
    data = clone(DEFAULTS);
  }

  function persist() {
    try {
      localStorage.setItem(LS_KEY, JSON.stringify(data));
    } catch (e) {
      alert('保存失败：浏览器存储空间不足。请删除部分已上传的大图片，或减少文字内容。');
    }
  }

  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  function deepMerge(base, saved) {
    if (Array.isArray(base)) return Array.isArray(saved) ? saved : base;
    if (base && typeof base === 'object') {
      var out = {};
      for (var k in base) {
        out[k] = (saved && Object.prototype.hasOwnProperty.call(saved, k))
          ? deepMerge(base[k], saved[k]) : base[k];
      }
      // 保留新增的键
      for (var k2 in (saved || {})) {
        if (!(k2 in out)) out[k2] = saved[k2];
      }
      return out;
    }
    return saved === undefined || saved === null ? base : saved;
  }

  function changed() {
    persist();
    listeners.forEach(function (fn) { try { fn(); } catch (e) { console.error(e); } });
  }

  /* ---------------- IndexedDB：上传文件存储 ---------------- */
  function openDB() {
    if (dbReady) return dbReady;
    dbReady = new Promise(function (resolve) {
      if (typeof indexedDB === 'undefined' || !indexedDB) { resolve(null); return; }
      var req;
      try { req = indexedDB.open(DB_NAME, 1); }
      catch (e) { resolve(null); return; }
      req.onupgradeneeded = function (e) {
        e.target.result.createObjectStore(DB_STORE, { keyPath: 'id' });
      };
      req.onsuccess = function (e) { db = e.target.result; resolve(db); };
      req.onerror = function () { resolve(null); };
    });
    return dbReady;
  }

  function saveFile(file) {
    return openDB().then(function (database) {
      return new Promise(function (resolve, reject) {
        if (!database) { reject(new Error('IndexedDB 不可用')); return; }
        var id = 'f' + Date.now() + '_' + Math.random().toString(36).slice(2, 8);
        var tx = database.transaction(DB_STORE, 'readwrite');
        tx.objectStore(DB_STORE).put({ id: id, name: file.name, type: file.type, blob: file });
        tx.oncomplete = function () { resolve(id); };
        tx.onerror = function () { reject(tx.error); };
      });
    });
  }

  function getFile(id) {
    // 含 "/" 的 id 视为站内磁盘资源相对路径（如 assets/img/xxx.png）
    if (id && id.indexOf('/') >= 0) {
      var ext = id.slice(id.lastIndexOf('.')).toLowerCase();
      var mime = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
        '.gif': 'image/gif', '.webp': 'image/webp', '.svg': 'image/svg+xml' }[ext] || '';
      if (mime) return Promise.resolve({ id: id, name: id.slice(id.lastIndexOf('/') + 1), type: mime, blob: null });
    }
    // 固化发布的内置文件：无需 IndexedDB，所有访客可见
    if (BUILTIN_FILES[id]) {
      return Promise.resolve({ id: id, name: BUILTIN_FILES[id].name, type: BUILTIN_FILES[id].type, blob: null });
    }
    return openDB().then(function (database) {
      return new Promise(function (resolve) {
        if (!database) { resolve(null); return; }
        var req = database.transaction(DB_STORE).objectStore(DB_STORE).get(id);
        req.onsuccess = function () { resolve(req.result || null); };
        req.onerror = function () { resolve(null); };
      });
    });
  }

  function getFileURL(id) {
    if (!id) return Promise.resolve('');
    // 含 "/" 的 id 视为站内磁盘资源相对路径（如 assets/img/xxx.png），直接返回
    if (id.indexOf('/') >= 0) return Promise.resolve(id);
    // 固化发布的内置文件直接使用 dataURL
    if (BUILTIN_FILES[id]) return Promise.resolve(BUILTIN_FILES[id].data);
    if (urlCache[id]) return Promise.resolve(urlCache[id]);
    return getFile(id).then(function (rec) {
      if (!rec) return '';
      var url = URL.createObjectURL(rec.blob);
      urlCache[id] = url;
      return url;
    });
  }

  function deleteFile(id) {
    if (urlCache[id]) { try { URL.revokeObjectURL(urlCache[id]); } catch (e) {} delete urlCache[id]; }
    return openDB().then(function (database) {
      return new Promise(function (resolve) {
        if (!database) { resolve(); return; }
        var tx = database.transaction(DB_STORE, 'readwrite');
        tx.objectStore(DB_STORE).delete(id);
        tx.oncomplete = function () { resolve(); };
        tx.onerror = function () { resolve(); };
      });
    });
  }

  /* ---------------- 读写 API ---------------- */
  function get(key) {
    if (!data) loadData();
    return data[key];
  }

  function set(key, value) {
    data[key] = value;
    changed();
  }

  function findById(key, id) {
    var list = get(key) || [];
    for (var i = 0; i < list.length; i++) if (list[i]._id === id) return list[i];
    return null;
  }

  // 为集合中每项补充 _id（便于编辑/删除定位）
  function ensureIds(key) {
    var list = get(key);
    if (!Array.isArray(list)) return;
    list.forEach(function (item, i) {
      if (!item._id) item._id = 'i' + Date.now() + '_' + i + '_' + Math.random().toString(36).slice(2, 6);
    });
  }

  function saveItem(key, item) {
    ensureIds(key);
    var list = get(key);
    var idx = list.findIndex(function (x) { return x._id === item._id; });
    if (idx >= 0) list[idx] = item; else list.push(item);
    changed();
  }

  function deleteItem(key, id) {
    var list = get(key);
    var idx = list.findIndex(function (x) { return x._id === id; });
    if (idx >= 0) {
      // 同步删除关联的上传文件
      ['images', 'files'].forEach(function (f) {
        (list[idx][f] || []).forEach(function (fid) { if (fid) deleteFile(fid); });
      });
      list.splice(idx, 1);
      changed();
    }
  }

  function moveItem(key, id, dir) {
    var list = get(key);
    var idx = list.findIndex(function (x) { return x._id === id; });
    var target = idx + dir;
    if (idx < 0 || target < 0 || target >= list.length) return;
    var t = list[idx]; list[idx] = list[target]; list[target] = t;
    changed();
  }

  function onChange(fn) { listeners.push(fn); }

  function getSchema(key) { return SCHEMA[key] || null; }

  /* ---------------- 编辑模式 ---------------- */
  function isEditMode() {
    try { return localStorage.getItem(LS_EDIT) === '1'; } catch (e) { return false; }
  }
  function setEditMode(on) {
    try {
      if (on) localStorage.setItem(LS_EDIT, '1');
      else localStorage.removeItem(LS_EDIT);
    } catch (e) {}
    // 通知页面重绘，让编辑按钮立即出现/消失
    listeners.forEach(function (fn) { try { fn(); } catch (e) { console.error(e); } });
  }

  /* ---------------- 导出 / 导入 / 重置 ---------------- */
  function blobToDataURL(blob) {
    return new Promise(function (resolve) {
      var r = new FileReader();
      r.onload = function () { resolve(r.result); };
      r.onerror = function () { resolve(''); };
      r.readAsDataURL(blob);
    });
  }
  function dataURLToBlob(durl) {
    try {
      var parts = durl.split(',');
      var mime = parts[0].match(/:(.*?);/)[1];
      var bin = atob(parts[1]);
      var arr = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      return new Blob([arr], { type: mime });
    } catch (e) { return null; }
  }

  function exportAll() {
    return openDB().then(function (database) {
      var files = [];
      var p = database
        ? new Promise(function (resolve) {
            var req = database.transaction(DB_STORE).objectStore(DB_STORE).getAll();
            req.onsuccess = function () { resolve(req.result || []); };
            req.onerror = function () { resolve([]); };
          })
        : Promise.resolve([]);
      return p.then(function (recs) {
        return Promise.all(recs.map(function (rec) {
          return blobToDataURL(rec.blob).then(function (durl) {
            files.push({ id: rec.id, name: rec.name, type: rec.type, data: durl });
          });
        })).then(function () {
          return JSON.stringify({ version: 1, exportedAt: new Date().toISOString(), data: data, files: files }, null, 2);
        });
      });
    });
  }

  function importAll(jsonText) {
    var obj;
    try { obj = JSON.parse(jsonText); } catch (e) { return Promise.reject(new Error('文件不是有效的备份 JSON')); }
    if (!obj || !obj.data) return Promise.reject(new Error('备份文件缺少 data 字段'));
    data = deepMerge(clone(DEFAULTS), obj.data);
    persist();
    return openDB().then(function (database) {
      return Promise.all((obj.files || []).map(function (f) {
        var blob = f.data ? dataURLToBlob(f.data) : null;
        if (!blob || !database) return null;
        return new Promise(function (resolve) {
          var tx = database.transaction(DB_STORE, 'readwrite');
          tx.objectStore(DB_STORE).put({ id: f.id, name: f.name, type: f.type, blob: blob });
          tx.oncomplete = function () { resolve(); };
          tx.onerror = function () { resolve(); };
        });
      }));
    }).then(function () {
      changed();
    });
  }

  function resetAll() {
    data = clone(DEFAULTS);
    persist();
    changed();
  }

  /* ---------------- 草稿状态（未发布的本地修改） ---------------- */
  function hasDraft() {
    try {
      var seen = parseInt(localStorage.getItem(LS_SEEN_REV) || '0', 10) || 0;
      return !!localStorage.getItem(LS_KEY) && seen >= PUBLISHED_REV;
    } catch (e) { return false; }
  }
  // 放弃本浏览器未发布的修改，回到线上最新固化内容（不写回 localStorage）
  function discardDraft() {
    try { localStorage.removeItem(LS_KEY); } catch (e) {}
    data = clone(DEFAULTS);
    listeners.forEach(function (fn) { try { fn(); } catch (e) { console.error(e); } });
  }

  /* ---------------- 启动 ---------------- */
  if (!data) loadData();

  return {
    get: get, set: set, saveItem: saveItem, deleteItem: deleteItem, moveItem: moveItem,
    findById: findById, ensureIds: ensureIds, onChange: onChange, getSchema: getSchema,
    saveFile: saveFile, getFileURL: getFileURL, deleteFile: deleteFile, getFile: getFile,
    isEditMode: isEditMode, setEditMode: setEditMode,
    exportAll: exportAll, importAll: importAll, resetAll: resetAll,
    hasDraft: hasDraft, discardDraft: discardDraft,
    MAX_FILE_MB: 8
  };
})();
