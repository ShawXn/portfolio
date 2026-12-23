/* ============================================================
   校园集市 · 连接配置
   1. 打开 Supabase 控制台 → Project Settings → API
   2. 复制 Project URL 和 anon public key 填到下面
   3. 把 DEMO_MODE 改成 false
   注意：anon key 可以公开；service_role key 绝对不能写进前端！
   ============================================================ */
window.APP_CONFIG = {
  SUPABASE_URL: "https://gzmuwguhmsbravjiqzoh.supabase.co",
  SUPABASE_ANON_KEY: "sb_publishable_dkl4ZfIu24m3spjNCPJJsg_UPhfo3ae",

  // true：使用内置示例数据，只预览界面，不写入数据库
  // false：连接真实的 Supabase 项目
  DEMO_MODE: true,

  // 图片桶名称，和 SQL 脚本中创建的一致
  STORAGE_BUCKET: "listing-images",

  // 首页每页加载数量
  PAGE_SIZE: 12
};
