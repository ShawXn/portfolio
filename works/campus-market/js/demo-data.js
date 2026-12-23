/* 内置演示数据：只用于界面预览和 PPT 截图，不会写入数据库。 */
(function () {
  const daysAgo = (n) => new Date(Date.now() - n * 86400000).toISOString();

  const profiles = [
    {
      id: "p1", nickname: "林小满", email: "demo@campus.edu", campus: "东校区",
      contact_wechat: "linxiaoman", contact_qq: "12345678", role: "student",
      bio: "计算机学院大三，正在把闲置变成别人的刚需。", website_url: "https://example.com",
      created_at: daysAgo(120)
    },
    {
      id: "p2", nickname: "陈屿", email: "chenyu@campus.edu", campus: "西校区",
      contact_wechat: "chenyu_02", contact_qq: "87654321", role: "student",
      bio: "机械学院，骑行和数码爱好者。", website_url: "",
      created_at: daysAgo(200)
    },
    {
      id: "p3", nickname: "周知夏", email: "zhixia@campus.edu", campus: "东校区",
      contact_wechat: "zhixia_03", contact_qq: "22334455", role: "student",
      bio: "外国语学院大四，毕业前清空宿舍。", website_url: "",
      created_at: daysAgo(300)
    },
    {
      id: "p4", nickname: "许一川", email: "yichuan@campus.edu", campus: "南校区",
      contact_wechat: "yichuan_04", contact_qq: "66778899", role: "admin",
      bio: "设计学院研一，校园集市管理员。", website_url: "https://example.com",
      created_at: daysAgo(400)
    }
  ];

  const categories = [
    { id: 1, name: "教材书籍", icon: "book", sort_order: 1 },
    { id: 2, name: "数码电子", icon: "device", sort_order: 2 },
    { id: 3, name: "生活用品", icon: "home", sort_order: 3 },
    { id: 4, name: "服饰鞋包", icon: "shirt", sort_order: 4 },
    { id: 5, name: "运动户外", icon: "sport", sort_order: 5 },
    { id: 6, name: "乐器文娱", icon: "music", sort_order: 6 },
    { id: 7, name: "美妆个护", icon: "beauty", sort_order: 7 },
    { id: 8, name: "其他", icon: "more", sort_order: 8 }
  ];

  const listings = [
    {
      id: "l1", seller_id: "p1", category_id: 1, title: "《数据结构》教材 + 习题册，笔记很全",
      description: "大一上用的 C 语言版教材，重点章节有手写笔记，习题册只写了前两章。期末 92 分，笔记可以直接接着用。东校区图书馆前面交。",
      price: 18, original_price: 79, condition: "轻微使用痕迹", campus: "东校区",
      location: "图书馆一楼大厅", status: "active", view_count: 86, favorite_count: 12,
      created_at: daysAgo(1), updated_at: daysAgo(1),
      listing_images: [{ storage_path: "assets/demo/book.png", sort_order: 0 }]
    },
    {
      id: "l2", seller_id: "p2", category_id: 2, title: "Sony WH-1000XM4 头戴降噪耳机",
      description: "去年双十一买的，音质和降噪都很能打。耳罩没有脱皮，配件盒、数据线、飞机转接头都在。因为换了入耳式所以出。西校区当面验货。",
      price: 899, original_price: 2299, condition: "轻微使用痕迹", campus: "西校区",
      location: "西区 3 号宿舍楼下", status: "reserved", view_count: 231, favorite_count: 23,
      created_at: daysAgo(2), updated_at: daysAgo(1),
      listing_images: [{ storage_path: "assets/demo/headphones.png", sort_order: 0 }]
    },
    {
      id: "l3", seller_id: "p2", category_id: 5, title: "捷安特 ATX 山地自行车，通勤很稳",
      description: "骑了一年半，刚换过刹车皮和链条。车架 M 码，适合 165-180。送车锁和打气筒。仅限东校区车棚看车，不邮寄。",
      price: 650, original_price: 1899, condition: "明显使用痕迹", campus: "东校区",
      location: "东区自行车棚", status: "active", view_count: 154, favorite_count: 18,
      created_at: daysAgo(3), updated_at: daysAgo(2),
      listing_images: [{ storage_path: "assets/demo/bike.png", sort_order: 0 }]
    },
    {
      id: "l4", seller_id: "p3", category_id: 3, title: "宜家护眼台灯，三档色温",
      description: "宿舍书桌用了一个学期，功能完好，灯罩没有划痕。可以调暖光/中性光/冷光，晚上赶 due 很舒服。南校区自提。",
      price: 35, original_price: 79, condition: "几乎全新", campus: "南校区",
      location: "南苑 6 栋", status: "active", view_count: 42, favorite_count: 9,
      created_at: daysAgo(4), updated_at: daysAgo(4),
      listing_images: [{ storage_path: "assets/demo/lamp.png", sort_order: 0 }]
    },
    {
      id: "l5", seller_id: "p4", category_id: 6, title: "雅马哈 F310 民谣吉他，送琴包和变调夹",
      description: "入门经典款，手感很好。琴颈没有变形，品丝磨损正常。因为要搬宿舍所以出，附赠加厚琴包、变调夹、备用琴弦。可约东区操场试弹。",
      price: 420, original_price: 1280, condition: "轻微使用痕迹", campus: "东校区",
      location: "东区操场看台", status: "active", view_count: 198, favorite_count: 15,
      created_at: daysAgo(5), updated_at: daysAgo(5),
      listing_images: [{ storage_path: "assets/demo/guitar.png", sort_order: 0 }]
    },
    {
      id: "l6", seller_id: "p1", category_id: 2, title: "87 键机械键盘，茶轴，带 RGB",
      description: "自用备用键盘，茶轴段落感适中，适合在宿舍打字。键帽没有打油，送一根 Type-C 线。可小刀，东区面交。",
      price: 160, original_price: 399, condition: "轻微使用痕迹", campus: "东校区",
      location: "东区食堂二楼", status: "active", view_count: 73, favorite_count: 11,
      created_at: daysAgo(6), updated_at: daysAgo(6),
      listing_images: [{ storage_path: "assets/demo/keyboard.png", sort_order: 0 }]
    },
    {
      id: "l7", seller_id: "p3", category_id: 4, title: "北面 1996 冲锋衣，女款 S 码",
      description: "专柜买的，只穿过两次，尺码买小了。藏青色，防风防水，秋冬通勤很实用。已出，留作记录。",
      price: 280, original_price: 1099, condition: "几乎全新", campus: "南校区",
      location: "南苑 6 栋", status: "sold", view_count: 320, favorite_count: 7,
      created_at: daysAgo(8), updated_at: daysAgo(2),
      listing_images: [{ storage_path: "assets/demo/jacket.png", sort_order: 0 }]
    },
    {
      id: "l8", seller_id: "p4", category_id: 5, title: "尤尼克斯羽毛球拍，适合新手",
      description: "碳素拍，4U 重量，拉 24 磅。送手胶和拍套。东区体育馆约球，顺便试拍。",
      price: 120, original_price: 450, condition: "明显使用痕迹", campus: "东校区",
      location: "东区体育馆", status: "active", view_count: 66, favorite_count: 14,
      created_at: daysAgo(9), updated_at: daysAgo(9),
      listing_images: [{ storage_path: "assets/demo/racket.png", sort_order: 0 }]
    }
  ];

  const orders = [
    {
      id: "o1", listing_id: "l2", buyer_id: "p3", seller_id: "p2", price: 899,
      status: "confirmed", message: "今晚 7 点西区食堂门口可以吗？",
      created_at: daysAgo(1), updated_at: daysAgo(1), completed_at: null
    },
    {
      id: "o2", listing_id: "l7", buyer_id: "p1", seller_id: "p3", price: 280,
      status: "completed", message: "周末南苑门口交易，谢谢学姐。",
      created_at: daysAgo(6), updated_at: daysAgo(4), completed_at: daysAgo(4)
    },
    {
      id: "o3", listing_id: "l1", buyer_id: "p2", seller_id: "p1", price: 18,
      status: "pending", message: "同学，教材还有吗？我明天下课来取。",
      created_at: daysAgo(1), updated_at: daysAgo(1), completed_at: null
    }
  ];

  const messages = [
    { id: "m1", order_id: "o1", sender_id: "p3", content: "你好，耳机还在吗？", created_at: daysAgo(1) },
    { id: "m2", order_id: "o1", sender_id: "p2", content: "在的，今晚 7 点西区食堂门口可以吗？", created_at: daysAgo(1) },
    { id: "m3", order_id: "o1", sender_id: "p3", content: "可以，我穿黑色外套。", created_at: daysAgo(1) },
    { id: "m4", order_id: "o3", sender_id: "p2", content: "同学，教材还有吗？我明天下课来取。", created_at: daysAgo(1) },
    { id: "m5", order_id: "o3", sender_id: "p1", content: "在的，可以约图书馆门口。", created_at: daysAgo(1) }
  ];

  const favorites = [
    { user_id: "p1", listing_id: "l2", created_at: daysAgo(1) },
    { user_id: "p1", listing_id: "l3", created_at: daysAgo(2) },
    { user_id: "p1", listing_id: "l4", created_at: daysAgo(3) },
    { user_id: "p1", listing_id: "l5", created_at: daysAgo(4) }
  ];

  const reports = [
    {
      id: "r1", listing_id: "l8", reporter_id: "p3", reason: "虚假信息",
      detail: "描述和图片不一致，疑似盗图。", status: "pending",
      created_at: daysAgo(1), handled_at: null
    }
  ];

  window.DEMO_DATA = { profiles, categories, listings, orders, messages, favorites, reports };
})();
