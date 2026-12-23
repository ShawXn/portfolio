/* ============================================================
   校园集市 · 单页应用
   技术：原生 HTML/CSS/JavaScript + Supabase
   说明：代码按“工具函数 → API → 页面 → 事件”的顺序组织，
        方便小白按章节阅读和修改。
   ============================================================ */
(function () {
  "use strict";

  /* ---------------- 基础工具 ---------------- */
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const app = $("#app");
  const modalRoot = $("#modal-root");
  const toastRoot = $("#toast-root");

  const CFG = window.APP_CONFIG || {};
  const BUCKET = CFG.STORAGE_BUCKET || "listing-images";
  const PAGE_SIZE = CFG.PAGE_SIZE || 12;

  const state = {
    demo: true,
    client: null,
    supabaseUrl: CFG.SUPABASE_URL || "",
    user: null,
    profile: null,
    categories: [],
    filters: { q: "", category: "", campus: "", condition: "", sort: "newest" },
    page: 0,
    homeListings: [],
    homeHasMore: false,
    favorites: new Set(),
    orders: [],
    orderTab: "buy",
    currentListing: null,
    currentChat: null,
    chatChannel: null,
    orderChannel: null,
    pendingFiles: [],
    previewUrls: [],
    authTab: "login",
    authBusy: false,
    booted: false
  };

  const CAMPUSES = ["东校区", "西校区", "南校区", "北校区"];
  const CONDITIONS = ["全新", "几乎全新", "轻微使用痕迹", "明显使用痕迹"];
  const REPORT_REASONS = ["虚假信息", "违禁物品", "价格欺诈", "骚扰/辱骂", "其他"];

  const CAT_EMOJI = {
    book: "📚", device: "💻", home: "🏠", shirt: "👕",
    sport: "🏀", music: "🎸", beauty: "💄", more: "✨"
  };

  // 没有图片时使用的占位图（内联 SVG，避免额外请求）
  const PLACEHOLDER = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600"><rect width="800" height="600" fill="#e8f3ee"/><g fill="none" stroke="#1f6f5c" stroke-width="8" opacity=".45"><rect x="300" y="210" width="200" height="160" rx="16"/><path d="M300 250h200M340 210v-30h120v30"/><circle cx="400" cy="320" r="26"/></g><text x="400" y="450" text-anchor="middle" font-family="Microsoft YaHei" font-size="26" fill="#6b7c76">暂无图片</text></svg>`
  );

  function esc(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#039;");
  }
  function fmtPrice(n) {
    const num = Number(n || 0);
    return num % 1 === 0 ? String(num) : num.toFixed(2);
  }
  function timeAgo(iso) {
    if (!iso) return "刚刚";
    const t = new Date(iso).getTime();
    if (!Number.isFinite(t)) return "刚刚";
    const diff = Math.max(0, Date.now() - t);
    const min = Math.floor(diff / 60000);
    if (min < 1) return "刚刚";
    if (min < 60) return `${min} 分钟前`;
    const h = Math.floor(min / 60);
    if (h < 24) return `${h} 小时前`;
    const d = Math.floor(h / 24);
    if (d < 7) return `${d} 天前`;
    return new Date(t).toLocaleDateString("zh-CN", { month: "numeric", day: "numeric" });
  }
  function initial(name) { return String(name || "同").trim().slice(0, 1); }
  function avatarColor(name) {
    const colors = ["#1f6f5c", "#c25b3a", "#3d5a80", "#7a5a18", "#6b4e71", "#2c7a7b"];
    let hash = 0;
    for (const ch of String(name || "?")) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
    return colors[hash % colors.length];
  }
  function avatar(name, cls = "") {
    return `<span class="avatar ${cls}" style="background:${avatarColor(name)}">${esc(initial(name))}</span>`;
  }
  function svgIcon(name, cls = "icon") {
    return `<svg class="${cls}" aria-hidden="true"><use href="#i-${name}"></use></svg>`;
  }
  function catEmoji(icon) { return CAT_EMOJI[icon] || "✨"; }
  function isConfigured() {
    return !CFG.DEMO_MODE &&
      CFG.SUPABASE_URL && !String(CFG.SUPABASE_URL).includes("YOUR-") &&
      CFG.SUPABASE_ANON_KEY && !String(CFG.SUPABASE_ANON_KEY).includes("YOUR-");
  }
  function imageUrl(listing) {
    const imgs = (listing && listing.listing_images) || [];
    const first = imgs.slice().sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0))[0];
    const path = first && first.storage_path;
    if (!path) return PLACEHOLDER;
    if (/^(https?:|data:|assets\/|blob:)/.test(path)) return path;
    return `${state.supabaseUrl}/storage/v1/object/public/${BUCKET}/${String(path).replace(/^\/+/, "")}`;
  }
  function categoryName(listing) {
    if (listing && listing.categories) return listing.categories.name;
    const c = state.categories.find((x) => Number(x.id) === Number(listing && listing.category_id));
    return c ? c.name : "其他";
  }
  function categoryIcon(listing) {
    if (listing && listing.categories) return listing.categories.icon;
    const c = state.categories.find((x) => Number(x.id) === Number(listing && listing.category_id));
    return c ? c.icon : "more";
  }
  function sellerOf(listing) {
    if (listing && listing.profiles) return listing.profiles;
    if (state.demo && listing) {
      const p = demo.profiles().find((x) => x.id === listing.seller_id);
      if (p) return p;
    }
    return {};
  }
  function uuid() {
    if (window.crypto && typeof window.crypto.randomUUID === "function") return window.crypto.randomUUID();
    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
      const r = Math.random() * 16 | 0;
      return (c === "x" ? r : (r & 0x3 | 0x8)).toString(16);
    });
  }
  function toast(message, type = "success") {
    const el = document.createElement("div");
    el.className = `toast ${type === "error" ? "error" : type === "warn" ? "warn" : ""}`;
    el.innerHTML = `${svgIcon(type === "error" ? "x" : "check")}<span>${esc(message)}</span>`;
    toastRoot.appendChild(el);
    setTimeout(() => { el.style.opacity = "0"; el.style.transform = "translateY(6px)"; }, 3200);
    setTimeout(() => el.remove(), 3600);
  }
  function authError(message) {
    const m = String(message || "");
    if (/Invalid login credentials/i.test(m)) return "邮箱或密码不正确，请再试一次。";
    if (/Email not confirmed/i.test(m)) return "邮箱还没有确认：请到邮箱点击确认链接，或在 Supabase 关闭 Confirm email。";
    if (/User already registered/i.test(m)) return "这个邮箱已经注册过了，直接登录即可。";
    if (/Password should be at least/i.test(m)) return "密码至少需要 6 位。";
    if (/rate limit|too many/i.test(m)) return "操作太频繁，请稍等一分钟再试。";
    if (/duplicate key|23505/i.test(m)) return "数据已经存在，请勿重复提交。";
    return m || "操作失败，请稍后再试。";
  }
  function dbError(error) {
    if (!error) return "未知错误";
    if (error.code === "42P01") return "数据表不存在，请先在 SQL Editor 运行 01_schema.sql。";
    if (error.code === "42501" || /row-level security/i.test(error.message || "")) {
      return "被 RLS 权限策略拦截了：请确认已运行 02_policies.sql，并检查当前账号。";
    }
    if (error.code === "23505") return "这条记录已经存在，或商品已被其他同学抢先下单。";
    return error.message || String(error);
  }

  /* ---------------- 路由 ---------------- */
  function currentRoute() {
    const raw = (location.hash || "#/home").replace(/^#\/?/, "");
    const [name, id] = raw.split("/");
    return { name: name || "home", id: id || "" };
  }
  async function route() {
    if (!state.booted) return;
    const r = currentRoute();
    if (state.chatChannel) { try { state.client.removeChannel(state.chatChannel); } catch (_) {} state.chatChannel = null; }
    state.currentChat = null;
    if (r.name === "listing") return pageDetail(r.id);
    if (r.name === "publish") return pagePublish();
    if (r.name === "favorites") return pageFavorites();
    if (r.name === "orders") return pageOrders();
    if (r.name === "profile") return pageProfile();
    if (r.name === "admin") return pageAdmin();
    if (r.name === "login") return pageLogin();
    return pageHome();
  }
  function go(hash) { location.hash = hash; }
  function requireAuth() {
    if (state.user) return true;
    sessionStorage.setItem("afterLogin", location.hash || "#/home");
    go("#/login");
    toast("请先登录，再继续操作。", "warn");
    return false;
  }

  /* ---------------- Supabase API ---------------- */
  const LISTING_SELECT = `
    id, seller_id, category_id, title, description, price, original_price, condition,
    campus, location, status, view_count, favorite_count, created_at, updated_at,
    categories!listings_category_id_fkey(id, name, icon),
    profiles!listings_seller_id_fkey(id, nickname, avatar_url, campus, website_url, contact_wechat, contact_qq, created_at),
    listing_images(id, storage_path, sort_order)
  `;
  const CARD_SELECT = `
    id, seller_id, category_id, title, price, original_price, condition, campus,
    status, favorite_count, created_at,
    categories!listings_category_id_fkey(id, name, icon),
    profiles!listings_seller_id_fkey(id, nickname, avatar_url, campus),
    listing_images(id, storage_path, sort_order)
  `;

  const demo = {
    profiles: () => window.DEMO_DATA.profiles,
    categories: () => window.DEMO_DATA.categories,
    listings: () => window.DEMO_DATA.listings,
    orders: () => window.DEMO_DATA.orders,
    messages: () => window.DEMO_DATA.messages,
    favorites: () => window.DEMO_DATA.favorites,
    reports: () => window.DEMO_DATA.reports
  };

  const api = {
    async listCategories() {
      if (state.demo) return demo.categories();
      const { data, error } = await state.client.from("categories").select("*").order("sort_order");
      if (error) throw error;
      return data || [];
    },

    async listListings(filters, page = 0) {
      if (state.demo) {
        let rows = demo.listings().filter((l) => l.status === "active");
        const q = (filters.q || "").trim().toLowerCase();
        if (q) rows = rows.filter((l) => (l.title + " " + l.description).toLowerCase().includes(q));
        if (filters.category) rows = rows.filter((l) => Number(l.category_id) === Number(filters.category));
        if (filters.campus) rows = rows.filter((l) => l.campus === filters.campus);
        if (filters.condition) rows = rows.filter((l) => l.condition === filters.condition);
        rows = rows.slice();
        if (filters.sort === "price_asc") rows.sort((a, b) => a.price - b.price);
        else if (filters.sort === "price_desc") rows.sort((a, b) => b.price - a.price);
        else if (filters.sort === "popular") rows.sort((a, b) => b.favorite_count - a.favorite_count);
        else rows.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
        return rows.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE).map((l) => ({
          ...l,
          categories: demo.categories().find((c) => c.id === l.category_id),
          profiles: demo.profiles().find((p) => p.id === l.seller_id)
        }));
      }
      let q = state.client.from("listings").select(CARD_SELECT).eq("status", "active");
      const term = String(filters.q || "").replace(/[%,()]/g, " ").trim();
      if (term) q = q.or(`title.ilike.%${term}%,description.ilike.%${term}%`);
      if (filters.category) q = q.eq("category_id", Number(filters.category));
      if (filters.campus) q = q.eq("campus", filters.campus);
      if (filters.condition) q = q.eq("condition", filters.condition);
      if (filters.sort === "price_asc") q = q.order("price", { ascending: true });
      else if (filters.sort === "price_desc") q = q.order("price", { ascending: false });
      else if (filters.sort === "popular") q = q.order("favorite_count", { ascending: false });
      else q = q.order("created_at", { ascending: false });
      q = q.range(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE - 1);
      const { data, error } = await q;
      if (error) throw error;
      return data || [];
    },

    async getListing(id) {
      if (state.demo) {
        const l = demo.listings().find((x) => x.id === id);
        return l ? { ...l, categories: demo.categories().find((c) => c.id === l.category_id), profiles: demo.profiles().find((p) => p.id === l.seller_id) } : null;
      }
      const { data, error } = await state.client.from("listings").select(LISTING_SELECT).eq("id", id).maybeSingle();
      if (error) throw error;
      return data;
    },

    async incrementView(id) {
      if (state.demo) {
        const l = demo.listings().find((x) => x.id === id);
        if (l) l.view_count = (l.view_count || 0) + 1;
        return;
      }
      try { await state.client.rpc("increment_listing_view", { p_listing_id: id }); } catch (_) {}
    },

    async listFavorites() {
      if (state.demo) {
        return demo.favorites()
          .filter((f) => f.user_id === state.user.id)
          .map((f) => demo.listings().find((l) => l.id === f.listing_id))
          .filter(Boolean)
          .map((l) => ({ ...l, categories: demo.categories().find((c) => c.id === l.category_id), profiles: demo.profiles().find((p) => p.id === l.seller_id) }));
      }
      const { data, error } = await state.client
        .from("favorites")
        .select("listing_id, created_at")
        .eq("user_id", state.user.id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      const ids = (data || []).map((r) => r.listing_id);
      if (!ids.length) return [];
      const { data: rows, error: listError } = await state.client
        .from("listings")
        .select(CARD_SELECT)
        .in("id", ids);
      if (listError) throw listError;
      const byId = new Map((rows || []).map((l) => [l.id, l]));
      return ids.map((id) => byId.get(id)).filter(Boolean);
    },

    async loadFavoriteIds() {
      if (!state.user) { state.favorites = new Set(); return; }
      if (state.demo) {
        state.favorites = new Set(demo.favorites().filter((f) => f.user_id === state.user.id).map((f) => f.listing_id));
        return;
      }
      const { data, error } = await state.client.from("favorites").select("listing_id").eq("user_id", state.user.id);
      if (!error) state.favorites = new Set((data || []).map((r) => r.listing_id));
    },

    async toggleFavorite(listing) {
      if (!state.user) {
        sessionStorage.setItem("afterLogin", location.hash);
        go("#/login");
        toast("登录后就可以收藏啦。", "warn");
        return null;
      }
      const has = state.favorites.has(listing.id);
      if (state.demo) {
        const arr = demo.favorites();
        if (has) {
          const idx = arr.findIndex((f) => f.user_id === state.user.id && f.listing_id === listing.id);
          if (idx >= 0) arr.splice(idx, 1);
          state.favorites.delete(listing.id);
          const l = demo.listings().find((x) => x.id === listing.id);
          if (l) l.favorite_count = Math.max(0, (l.favorite_count || 1) - 1);
        } else {
          arr.push({ user_id: state.user.id, listing_id: listing.id, created_at: new Date().toISOString() });
          state.favorites.add(listing.id);
          const l = demo.listings().find((x) => x.id === listing.id);
          if (l) l.favorite_count = (l.favorite_count || 0) + 1;
        }
        return !has;
      }
      if (has) {
        const { error } = await state.client.from("favorites").delete().eq("user_id", state.user.id).eq("listing_id", listing.id);
        if (error) throw error;
        state.favorites.delete(listing.id);
        listing.favorite_count = Math.max(0, (listing.favorite_count || 1) - 1);
        return false;
      }
      const { error } = await state.client.from("favorites").insert({ user_id: state.user.id, listing_id: listing.id });
      if (error) throw error;
      state.favorites.add(listing.id);
      listing.favorite_count = (listing.favorite_count || 0) + 1;
      return true;
    },

    async createListing(payload) {
      if (state.demo) {
        const l = {
          id: "l" + Date.now(), ...payload,
          status: "active", view_count: 0, favorite_count: 0,
          created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
          listing_images: []
        };
        demo.listings().unshift(l);
        return l;
      }
      const { data, error } = await state.client.from("listings").insert(payload).select().single();
      if (error) throw error;
      return data;
    },

    async uploadImage(file, listingId) {
      if (state.demo) return URL.createObjectURL(file);
      const ext = (file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
      const path = `${state.user.id}/${listingId}/${uuid()}.${ext}`;
      const { error } = await state.client.storage.from(BUCKET).upload(path, file, { cacheControl: "3600", upsert: false });
      if (error) throw error;
      return path;
    },

    async addListingImage(listingId, path, sortOrder) {
      if (state.demo) {
        const l = demo.listings().find((x) => x.id === listingId);
        if (l) l.listing_images.push({ id: "img" + Date.now() + sortOrder, storage_path: path, sort_order: sortOrder });
        return;
      }
      const { error } = await state.client.from("listing_images").insert({ listing_id: listingId, storage_path: path, sort_order: sortOrder });
      if (error) throw error;
    },

    async listMyListings() {
      if (!state.user) return [];
      if (state.demo) {
        return demo.listings()
          .filter((l) => l.seller_id === state.user.id)
          .map((l) => ({ ...l, categories: demo.categories().find((c) => c.id === l.category_id), profiles: demo.profiles().find((p) => p.id === l.seller_id) }))
          .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
      }
      const { data, error } = await state.client.from("listings").select(CARD_SELECT).eq("seller_id", state.user.id).order("created_at", { ascending: false });
      if (error) throw error;
      return data || [];
    },

    async updateListing(id, patch) {
      if (state.demo) {
        const l = demo.listings().find((x) => x.id === id);
        if (l) Object.assign(l, patch, { updated_at: new Date().toISOString() });
        return;
      }
      const { error } = await state.client.from("listings").update(patch).eq("id", id);
      if (error) throw error;
    },

    async deleteListing(id) {
      if (state.demo) {
        const idx = demo.listings().findIndex((x) => x.id === id);
        if (idx >= 0) demo.listings().splice(idx, 1);
        return;
      }
      const { error } = await state.client.from("listings").delete().eq("id", id);
      if (error) throw error;
    },

    async createOrder(listing, message) {
      const payload = {
        listing_id: listing.id,
        buyer_id: state.user.id,
        seller_id: listing.seller_id,
        price: listing.price,
        message: message || ""
      };
      if (state.demo) {
        const exists = demo.orders().some((o) => o.listing_id === listing.id && ["pending", "confirmed"].includes(o.status));
        if (exists) throw new Error("这件商品已经被预订了。");
        const o = {
          id: "o" + Date.now(), ...payload, status: "pending",
          created_at: new Date().toISOString(), updated_at: new Date().toISOString(), completed_at: null
        };
        demo.orders().unshift(o);
        const l = demo.listings().find((x) => x.id === listing.id);
        if (l) l.status = "reserved";
        return o;
      }
      const { data, error } = await state.client.from("orders").insert(payload).select().single();
      if (error) throw error;
      return data;
    },

    async listOrders() {
      if (!state.user) return [];
      if (state.demo) {
        return demo.orders()
          .filter((o) => o.buyer_id === state.user.id || o.seller_id === state.user.id)
          .map((o) => ({
            ...o,
            listings: demo.listings().find((l) => l.id === o.listing_id),
            buyer: demo.profiles().find((p) => p.id === o.buyer_id),
            seller: demo.profiles().find((p) => p.id === o.seller_id)
          }))
          .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
      }
      const { data, error } = await state.client
        .from("orders")
        .select(`
          id, listing_id, buyer_id, seller_id, price, status, message, created_at, updated_at, completed_at,
          listings!orders_listing_id_fkey(id, title, listing_images(storage_path, sort_order)),
          buyer:profiles!orders_buyer_id_fkey(id, nickname, campus, contact_wechat, contact_qq),
          seller:profiles!orders_seller_id_fkey(id, nickname, campus, contact_wechat, contact_qq)
        `)
        .or(`buyer_id.eq.${state.user.id},seller_id.eq.${state.user.id}`)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data || [];
    },

    async updateOrderStatus(id, status) {
      if (state.demo) {
        const o = demo.orders().find((x) => x.id === id);
        if (o) {
          o.status = status;
          o.updated_at = new Date().toISOString();
          if (status === "completed") o.completed_at = new Date().toISOString();
          const l = demo.listings().find((x) => x.id === o.listing_id);
          if (l) {
            if (status === "completed") l.status = "sold";
            if (status === "cancelled") l.status = "active";
            if (status === "confirmed") l.status = "reserved";
          }
        }
        return;
      }
      const { error } = await state.client.from("orders").update({ status }).eq("id", id);
      if (error) throw error;
    },

    async listMessages(orderId) {
      if (state.demo) {
        return demo.messages()
          .filter((m) => m.order_id === orderId)
          .map((m) => ({ ...m, profiles: demo.profiles().find((p) => p.id === m.sender_id) }));
      }
      const { data, error } = await state.client
        .from("messages")
        .select("id, order_id, sender_id, content, created_at, profiles!messages_sender_id_fkey(nickname)")
        .eq("order_id", orderId)
        .order("created_at");
      if (error) throw error;
      return data || [];
    },

    async sendMessage(orderId, content) {
      if (state.demo) {
        const m = { id: "m" + Date.now(), order_id: orderId, sender_id: state.user.id, content, created_at: new Date().toISOString() };
        demo.messages().push(m);
        return { ...m, profiles: state.profile };
      }
      const { data, error } = await state.client.from("messages").insert({ order_id: orderId, sender_id: state.user.id, content }).select("id, order_id, sender_id, content, created_at").single();
      if (error) throw error;
      return { ...data, profiles: state.profile };
    },

    async updateProfile(patch) {
      if (state.demo) {
        Object.assign(state.profile, patch);
        const p = demo.profiles().find((x) => x.id === state.user.id);
        if (p) Object.assign(p, patch);
        return;
      }
      const { error } = await state.client.from("profiles").update(patch).eq("id", state.user.id);
      if (error) throw error;
      state.profile = { ...state.profile, ...patch };
    },

    async submitReport(listingId, reason, detail) {
      if (state.demo) {
        demo.reports().unshift({
          id: "r" + Date.now(), listing_id: listingId, reporter_id: state.user.id,
          reason, detail, status: "pending", created_at: new Date().toISOString(), handled_at: null
        });
        return;
      }
      const { error } = await state.client.from("reports").insert({ listing_id: listingId, reporter_id: state.user.id, reason, detail });
      if (error) throw error;
    },

    async listReports() {
      if (state.demo) {
        return demo.reports().map((r) => ({
          ...r,
          listings: demo.listings().find((l) => l.id === r.listing_id),
          profiles: demo.profiles().find((p) => p.id === r.reporter_id)
        }));
      }
      const { data, error } = await state.client
        .from("reports")
        .select(`
          id, listing_id, reporter_id, reason, detail, status, created_at, handled_at,
          listings!reports_listing_id_fkey(id, title, status, seller_id),
          profiles!reports_reporter_id_fkey(nickname)
        `)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data || [];
    },

    async updateReport(id, status) {
      if (state.demo) {
        const r = demo.reports().find((x) => x.id === id);
        if (r) { r.status = status; r.handled_at = new Date().toISOString(); }
        return;
      }
      const { error } = await state.client.from("reports").update({ status, handled_at: new Date().toISOString() }).eq("id", id);
      if (error) throw error;
    },

    async adminCounts() {
      if (state.demo) {
        return {
          users: demo.profiles().length,
          listings: demo.listings().filter((l) => l.status === "active").length,
          reports: demo.reports().filter((r) => r.status === "pending").length
        };
      }
      const [u, l, r] = await Promise.all([
        state.client.from("profiles").select("*", { count: "exact", head: true }),
        state.client.from("listings").select("*", { count: "exact", head: true }).eq("status", "active"),
        state.client.from("reports").select("*", { count: "exact", head: true }).eq("status", "pending")
      ]);
      return { users: u.count || 0, listings: l.count || 0, reports: r.count || 0 };
    },

    async getProfile(user) {
      const { data, error } = await state.client.from("profiles").select("*").eq("id", user.id).maybeSingle();
      if (error) throw error;
      if (data) return data;
      const nickname = (user.user_metadata && user.user_metadata.nickname) || (user.email || "新同学").split("@")[0];
      const { data: created, error: createError } = await state.client.from("profiles").insert({ id: user.id, nickname }).select().single();
      if (createError) throw createError;
      return created;
    },

    async signIn(email, password) {
      const { data, error } = await state.client.auth.signInWithPassword({ email, password });
      if (error) throw error;
      return data;
    },

    async signUp(email, password, nickname) {
      const { data, error } = await state.client.auth.signUp({
        email, password, options: { data: { nickname } }
      });
      if (error) throw error;
      return data;
    },

    async signOut() {
      if (state.demo) { state.user = null; state.profile = null; state.favorites = new Set(); return; }
      await state.client.auth.signOut();
    }
  };

  /* ---------------- 用户与初始化 ---------------- */
  async function loadUser(user) {
    state.user = user;
    try {
      state.profile = await api.getProfile(user);
    } catch (e) {
      state.profile = { id: user.id, nickname: (user.email || "新同学").split("@")[0], campus: "东校区", role: "student" };
      toast("读取个人资料失败：" + dbError(e), "warn");
    }
    await api.loadFavoriteIds();
    subscribeOrders();
  }

  // 只有真实模式才加载 Supabase SDK；演示模式不依赖外网，打开就能看。
  function ensureSupabaseSdk() {
    if (window.supabase && window.supabase.createClient) return Promise.resolve(true);
    return new Promise((resolve) => {
      const script = document.createElement("script");
      script.src = CFG.SUPABASE_CDN || "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2";
      script.async = true;
      let done = false;
      const finish = (ok) => { if (done) return; done = true; resolve(ok); };
      script.onload = () => finish(!!(window.supabase && window.supabase.createClient));
      script.onerror = () => finish(false);
      document.head.appendChild(script);
      setTimeout(() => finish(!!(window.supabase && window.supabase.createClient)), 8000);
    });
  }

  function subscribeOrders() {
    if (state.demo || !state.user || state.orderChannel) return;
    try {
      state.orderChannel = state.client
        .channel("my-order-notifications")
        .on("postgres_changes", { event: "INSERT", schema: "public", table: "orders", filter: `seller_id=eq.${state.user.id}` }, () => {
          toast("有同学对你的商品发起了交易申请，去「我的订单」看看。");
        })
        .subscribe();
    } catch (_) {}
  }

  async function init() {
    state.demo = !isConfigured();
    if (!state.demo) {
      const ok = await ensureSupabaseSdk();
      if (!ok) {
        state.demo = true;
        toast("Supabase SDK 没有加载成功，已进入演示模式。请检查网络，或把 SDK 下载到本地 vendor 目录。", "warn");
      }
    }
    if (state.demo) {
      state.categories = demo.categories();
      const guest = new URLSearchParams(location.search).get("guest") === "1";
      if (!guest) {
        state.user = { id: "p1", email: "demo@campus.edu", user_metadata: { nickname: "林小满" } };
        state.profile = demo.profiles().find((p) => p.id === "p1");
      }
      await api.loadFavoriteIds();
    } else {
      state.client = window.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY);
      try {
        state.categories = await api.listCategories();
      } catch (e) {
        state.categories = demo.categories();
        toast("读取分类失败：" + dbError(e), "warn");
      }
      const { data } = await state.client.auth.getSession();
      if (data && data.session && data.session.user) await loadUser(data.session.user);
      state.client.auth.onAuthStateChange((event, session) => {
        setTimeout(async () => {
          if (event === "SIGNED_OUT" || !session) {
            state.user = null; state.profile = null; state.favorites = new Set();
          } else if (session.user && (!state.user || state.user.id !== session.user.id)) {
            await loadUser(session.user);
          }
          if (state.booted) route();
        }, 0);
      });
    }
    state.booted = true;
    if (!location.hash) history.replaceState(null, "", "#/home");
    window.addEventListener("hashchange", route);
    bindEvents();
    route();
  }

  /* ---------------- 通用渲染 ---------------- */
  function demoBanner() {
    if (!state.demo) return "";
    return `<div class="demo-banner"><div class="wrap"><span class="dot"></span><span>演示模式：当前使用内置示例数据，刷新后恢复初始状态。填写 <b>js/config.js</b> 并关闭 DEMO_MODE 后，即可连接真实数据库。</span></div></div>`;
  }

  function header() {
    const r = currentRoute();
    const active = (name) => r.name === name ? "active" : "";
    const userArea = state.user
      ? `<a class="user-chip" href="#/profile" title="个人中心">${avatar(state.profile && state.profile.nickname)}<span>${esc(state.profile ? state.profile.nickname : "同学")}</span></a>
         <button class="btn ghost sm" data-action="logout" title="退出登录">${svgIcon("logout")}<span>退出</span></button>`
      : `<a class="btn ghost sm" href="#/login">登录 / 注册</a>`;
    const adminLink = state.profile && state.profile.role === "admin"
      ? `<a class="nav-link ${active("admin")}" href="#/admin">管理后台</a>` : "";
    return `<header class="site-header"><div class="wrap nav">
      <a class="brand" href="#/home"><span class="brand-mark">${svgIcon("store", "")}</span><span>校园集市</span></a>
      <nav class="nav-links">
        <a class="nav-link ${active("home")}" href="#/home">首页</a>
        <a class="nav-link ${active("publish")}" href="#/publish">发布闲置</a>
        <a class="nav-link ${active("favorites")}" href="#/favorites">我的收藏</a>
        <a class="nav-link ${active("orders")}" href="#/orders">我的订单</a>
        ${adminLink}
      </nav>
      <div class="nav-right">${userArea}</div>
    </div></header>`;
  }

  function footer() {
    return `<footer class="site-footer"><div class="wrap">
      <div class="footer-grid">
        <div class="footer-brand">
          <div class="brand"><span class="brand-mark">${svgIcon("store", "")}</span><span>校园集市</span></div>
          <p>一个只面向本校学生的二手闲置信息与交易平台。让闲置流动起来，也让每一次交易更简单、更安心。</p>
        </div>
        <div class="footer-links">
          <div class="footer-col"><h4>逛一逛</h4><a href="#/home">全部闲置</a><a href="#/publish">发布闲置</a><a href="#/favorites">我的收藏</a></div>
          <div class="footer-col"><h4>关于项目</h4><a href="#/home">需求与设计</a><a href="#/home">数据库说明</a><a href="https://supabase.com/docs" target="_blank" rel="noopener">Supabase 文档</a></div>
          <div class="footer-col"><h4>联系</h4><span>课程作业 · 软件工程</span><span>【你的姓名 / 学号】</span><span>【你的个人网站】</span></div>
        </div>
      </div>
      <div class="footer-bottom"><span>© 2026 校园集市 · 课程设计作品</span><span>交易请选择校内公共场所，注意人身与财物安全。</span></div>
    </div></footer>`;
  }

  function shell(content) {
    app.innerHTML = `${demoBanner()}${header()}<main>${content}</main>${footer()}`;
  }

  function loading(text = "正在加载…") {
    return `<div class="loading"><span class="spinner"></span>${text}</div>`;
  }

  function emptyState(title, text, cta = "") {
    return `<div class="empty"><div class="empty-icon">${svgIcon("box")}</div><h3>${esc(title)}</h3><p>${esc(text)}</p>${cta}</div>`;
  }

  function errorState(message) {
    return `<div class="page"><div class="wrap">${emptyState("加载失败", message, `<button class="btn" data-action="reload">重新加载</button>`)}</div></div>`;
  }

  function listingCard(l, opts = {}) {
    const fav = state.favorites.has(l.id);
    const own = state.user && l.seller_id === state.user.id;
    const seller = sellerOf(l);
    return `<a class="listing-card" href="#/listing/${esc(l.id)}">
      <div class="card-media">
        <img src="${esc(imageUrl(l))}" alt="${esc(l.title)}" loading="lazy" />
        <span class="badge condition">${esc(l.condition)}</span>
        ${own ? `<span class="badge own">我发布的</span>` : ""}
        <button class="fav-btn ${fav ? "active" : ""}" data-action="fav" data-id="${esc(l.id)}" title="${fav ? "取消收藏" : "收藏"}" aria-label="收藏">${svgIcon("heart")}</button>
      </div>
      <div class="card-body">
        <div class="card-price"><span class="price"><span class="rmb">¥</span>${fmtPrice(l.price)}</span>${l.original_price ? `<span class="original">¥${fmtPrice(l.original_price)}</span>` : ""}</div>
        <h3 class="card-title">${esc(l.title)}</h3>
        <div class="card-meta">${svgIcon("location")}<span>${esc(l.campus)}</span><span class="sep">·</span><span>${esc(seller.nickname || "同学")}</span>
          <span class="card-fav-count">${svgIcon("heart")}${l.favorite_count || 0}</span>
        </div>
      </div>
    </a>`;
  }

  function catChip(c) {
    return `<a class="cat-item ${Number(state.filters.category) === Number(c.id) ? "active" : ""}" href="#/home" data-action="cat" data-id="${c.id}">
      <span class="cat-emoji">${catEmoji(c.icon)}</span><span>${esc(c.name)}</span>
    </a>`;
  }

  /* ---------------- 首页 ---------------- */
  async function pageHome() {
    shell(`<div class="page"><div class="wrap">${loading("正在挑选今天的好东西…")}</div></div>`);
    try {
      const listings = await api.listListings(state.filters, 0);
      state.homeListings = listings;
      state.page = 0;
      state.homeHasMore = listings.length === PAGE_SIZE;
      renderHome();
    } catch (e) {
      shell(errorState(dbError(e)));
    }
  }

  function renderHome() {
    const listings = state.homeListings;
    const heroItems = listings.slice(0, 3);
    const heroCards = heroItems.length
      ? heroItems.map((l, i) => `<a class="float-card fc-${i + 1}" href="#/listing/${esc(l.id)}">
          <img src="${esc(imageUrl(l))}" alt="${esc(l.title)}" />
          <span class="fc-tag">${esc(l.condition)}</span>
          <div class="fc-body"><div class="fc-title">${esc(l.title)}</div><div class="fc-price">¥${fmtPrice(l.price)}</div></div>
        </a>`).join("")
      : `<div class="float-card fc-1"><div style="aspect-ratio:4/3;border-radius:13px;background:var(--green-100);display:grid;place-items:center;color:var(--green-700)">${svgIcon("box")}</div><div class="fc-body"><div class="fc-title">等你发布第一件</div><div class="fc-price">¥ 0</div></div></div>
         <div class="float-card fc-2"><div style="aspect-ratio:4/3;border-radius:13px;background:#fdf0e6;display:grid;place-items:center;color:#c25b3a">${svgIcon("tag")}</div><div class="fc-body"><div class="fc-title">让闲置流动起来</div><div class="fc-price">校园面交</div></div></div>
         <div class="float-card fc-3"><div style="aspect-ratio:4/3;border-radius:13px;background:#eaf0f6;display:grid;place-items:center;color:#3d5a80">${svgIcon("user")}</div><div class="fc-body"><div class="fc-title">只面向本校同学</div><div class="fc-price">更安心</div></div></div>`;

    const catHTML = state.categories.map(catChip).join("");
    const activeCat = state.categories.find((c) => Number(c.id) === Number(state.filters.category));
    const catChips = [
      `<button class="chip ${!state.filters.category ? "active" : ""}" data-action="cat" data-id="">全部</button>`,
      ...state.categories.map((c) => `<button class="chip ${Number(state.filters.category) === Number(c.id) ? "active" : ""}" data-action="cat" data-id="${c.id}">${esc(c.name)}</button>`)
    ].join("");
    const campusChips = ["全部校区", ...CAMPUSES].map((c) => {
      const val = c === "全部校区" ? "" : c;
      return `<button class="chip ${state.filters.campus === val ? "active" : ""}" data-action="campus" data-value="${esc(val)}">${esc(c)}</button>`;
    }).join("");
    const conditionOptions = ["全部成色", ...CONDITIONS].map((c) => {
      const val = c === "全部成色" ? "" : c;
      return `<option value="${esc(val)}" ${state.filters.condition === val ? "selected" : ""}>${esc(c)}</option>`;
    }).join("");
    const sortOptions = [["newest", "最新发布"], ["price_asc", "价格从低到高"], ["price_desc", "价格从高到低"], ["popular", "最受欢迎"]]
      .map(([v, t]) => `<option value="${v}" ${state.filters.sort === v ? "selected" : ""}>${t}</option>`).join("");

    const searchChip = state.filters.q
      ? `<button class="chip active" data-action="clear-search">搜索：${esc(state.filters.q)} ×</button>` : "";

    shell(`
      <section class="hero"><div class="wrap hero-grid">
        <div>
          <div class="eyebrow"><span class="dot"></span>只面向本校学生的二手集市</div>
          <h1>让闲置，<br/>在校园里<span class="hl">继续发光</span>。</h1>
          <p class="lead">教材、耳机、单车、台灯……那些你用不上却还很好的东西，也许正是另一个同学今天需要的。</p>
          <form class="searchbar" data-form="search">
            ${svgIcon("search")}
            <input name="q" value="${esc(state.filters.q)}" placeholder="搜一搜：数据结构、降噪耳机、自行车…" aria-label="搜索闲置" />
            <button class="btn orange" type="submit">搜闲置</button>
          </form>
          <div class="hero-stats">
            <div class="hero-stat"><strong>${listings.length}${state.homeHasMore ? "+" : ""}</strong><span>件在售闲置</span></div>
            <div class="hero-stat"><strong>${state.categories.length}</strong><span>个物品分类</span></div>
            <div class="hero-stat"><strong>0</strong><span>元平台手续费</span></div>
          </div>
        </div>
        <div class="hero-visual">${heroCards}<div class="hero-sticker">校内<br/>面交</div></div>
      </div></section>

      <section class="category-section"><div class="wrap"><div class="category-grid">${catHTML}</div></div></section>

      <section class="section"><div class="wrap">
        <div class="section-head">
          <div><h2>${activeCat ? esc(activeCat.name) : "刚刚上架"}</h2><p>${activeCat ? "看看这个分类里有什么好东西" : "离你最近的闲置，可能就在隔壁宿舍"}</p></div>
          <a class="link-arrow" href="#/publish">我也要卖 ${svgIcon("arrow")}</a>
        </div>
        <div class="filter-bar">
          ${catChips}
          <span class="filter-spacer"></span>
          ${searchChip}
          ${campusChips}
          <select class="select" data-select="condition" aria-label="成色筛选">${conditionOptions}</select>
          <select class="select" data-select="sort" aria-label="排序">${sortOptions}</select>
        </div>
        <div id="listing-grid" class="listing-grid">${listings.length ? listings.map((l) => listingCard(l)).join("") : emptyState("这里还没有闲置", "换个筛选条件，或者成为第一个发布的人。", `<a class="btn" href="#/publish">发布第一件闲置</a>`)}</div>
        ${state.homeHasMore ? `<div class="center" style="margin-top:22px"><button class="btn ghost" data-action="load-more">加载更多</button></div>` : ""}
      </div></section>
    `);
  }

  async function loadMore() {
    state.page += 1;
    try {
      const more = await api.listListings(state.filters, state.page);
      state.homeListings = state.homeListings.concat(more);
      state.homeHasMore = more.length === PAGE_SIZE;
      const grid = $("#listing-grid");
      if (grid) grid.innerHTML = state.homeListings.map((l) => listingCard(l)).join("");
      const btn = $('[data-action="load-more"]');
      if (!state.homeHasMore && btn) btn.parentElement.remove();
    } catch (e) {
      state.page -= 1;
      toast(dbError(e), "error");
    }
  }

  function setFilter(patch) {
    Object.assign(state.filters, patch);
    pageHome();
  }

  /* ---------------- 商品详情 ---------------- */
  async function pageDetail(id) {
    shell(`<div class="page"><div class="wrap">${loading("正在打开这件闲置…")}</div></div>`);
    let l;
    try {
      l = await api.getListing(id);
    } catch (e) {
      shell(errorState(dbError(e)));
      return;
    }
    if (!l) {
      shell(`<div class="page"><div class="wrap">${emptyState("这件闲置不在了", "它可能已经被卖掉、被下架，或者链接不正确。", `<a class="btn" href="#/home">回到首页</a>`)}</div></div>`);
      return;
    }
    state.currentListing = l;
    api.incrementView(l.id);
    const seller = sellerOf(l);
    const isOwner = state.user && l.seller_id === state.user.id;
    const fav = state.favorites.has(l.id);
    const imgs = (l.listing_images || []).slice().sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0));
    const imgList = imgs.length ? imgs : [{ storage_path: "", sort_order: 0 }];
    const canBuy = l.status === "active" && !isOwner;
    const statusText = l.status === "reserved" ? "已被预订" : l.status === "sold" ? "已售出" : "正在出售";
    const buyLabel = isOwner ? "这是你发布的商品" : l.status === "reserved" ? "手慢了，已被预订" : l.status === "sold" ? "这件已经售出" : "我想要";
    const contactHTML = state.user
      ? `<div class="contact-row">${seller.contact_wechat ? `<span class="contact-pill">微信：${esc(seller.contact_wechat)}</span>` : ""}${seller.contact_qq ? `<span class="contact-pill">QQ：${esc(seller.contact_qq)}</span>` : ""}${!seller.contact_wechat && !seller.contact_qq ? `<span class="contact-pill">对方还没有留下联系方式，先发一条交易申请吧</span>` : ""}</div>`
      : `<div class="contact-row"><span class="contact-pill">登录后查看卖家联系方式</span></div>`;

    shell(`
      <div class="page"><div class="wrap">
        <div class="breadcrumb"><a href="#/home">首页</a><span>/</span><a href="#/home" data-action="cat" data-id="${l.category_id}">${esc(categoryName(l))}</a><span>/</span><span>${esc(l.title)}</span></div>
        <div class="detail-grid">
          <div>
            <div class="gallery-main"><img id="gallery-main-img" src="${esc(imageUrl({ listing_images: [imgList[0]] }))}" alt="${esc(l.title)}" /></div>
            ${imgList.length > 1 ? `<div class="thumbs">${imgList.map((img, i) => `<button class="thumb ${i === 0 ? "active" : ""}" data-action="thumb" data-src="${esc(imageUrl({ listing_images: [img] }))}"><img src="${esc(imageUrl({ listing_images: [img] }))}" alt="图片 ${i + 1}" /></button>`).join("")}</div>` : ""}
            <div class="detail-desc"><h3>商品描述</h3><p>${esc(l.description || "卖家还没有填写描述。")}</p></div>
            <div class="detail-side-note">浏览 ${l.view_count || 0} 次 · 收藏 ${l.favorite_count || 0} 次 · 发布于 ${timeAgo(l.created_at)}</div>
          </div>
          <aside class="detail-panel">
            <div class="badges">
              <span class="badge status ${esc(l.status)}">${esc(statusText)}</span>
              <span class="badge" style="background:var(--green-100);color:var(--green-800)">${esc(l.condition)}</span>
              <span class="badge" style="background:#f6f1e7;color:#7a6440">${esc(categoryName(l))}</span>
            </div>
            <h1>${esc(l.title)}</h1>
            <div class="detail-price"><span class="price"><span class="rmb">¥</span>${fmtPrice(l.price)}</span>${l.original_price ? `<span class="original">原价 ¥${fmtPrice(l.original_price)}</span>` : ""}</div>
            <div class="detail-meta">
              <div class="meta-item">${svgIcon("location")}<span>${esc(l.campus)}${l.location ? " · " + esc(l.location) : ""}</span></div>
              <div class="meta-item">${svgIcon("clock")}<span>${timeAgo(l.created_at)}发布</span></div>
              <div class="meta-item">${svgIcon("tag")}<span>${esc(l.condition)}</span></div>
              <div class="meta-item">${svgIcon("shield")}<span>建议校内公共场所面交</span></div>
            </div>
            <div class="seller-card">
              ${avatar(seller.nickname || "同学")}
              <div class="seller-info">
                <div class="name">${esc(seller.nickname || "同学")} ${isOwner ? `<span class="badge status" style="font-size:10px">我</span>` : ""}</div>
                <div class="sub">${esc(seller.campus || l.campus)} · ${seller.created_at ? new Date(seller.created_at).toLocaleDateString("zh-CN", { year: "numeric", month: "numeric" }) + "加入" : "校园用户"}</div>
              </div>
              ${seller.website_url ? `<a class="btn ghost sm" href="${esc(seller.website_url)}" target="_blank" rel="noopener">${svgIcon("globe")}个人主页</a>` : ""}
            </div>
            ${contactHTML}
            <div class="detail-actions">
              <button class="btn ghost" data-action="fav" data-id="${esc(l.id)}">${svgIcon("heart")}${fav ? "已收藏" : "收藏"}</button>
              ${isOwner
                ? `<button class="btn" data-action="owner-status" data-id="${esc(l.id)}" data-status="${l.status === "hidden" ? "active" : "hidden"}">${l.status === "hidden" ? "重新上架" : "下架商品"}</button>`
                : `<button class="btn orange" data-action="want" data-id="${esc(l.id)}" ${canBuy ? "" : "disabled"}>${esc(buyLabel)}</button>`}
            </div>
            <div class="safety-note">${svgIcon("shield")}<span>不要提前转账、不要扫陌生二维码。建议在图书馆、食堂、宿舍楼下等公共场所当面验货交易。</span></div>
            ${!isOwner && state.user ? `<div class="center" style="margin-top:12px"><button class="btn ghost sm" data-action="report" data-id="${esc(l.id)}">举报这件商品</button></div>` : ""}
          </aside>
        </div>
      </div></div>
    `);
  }

  /* ---------------- 发布 ---------------- */
  async function pagePublish() {
    if (!requireAuth()) return;
    state.pendingFiles = [];
    state.previewUrls.forEach((u) => { try { URL.revokeObjectURL(u); } catch (_) {} });
    state.previewUrls = [];
    const catOptions = state.categories.map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join("");
    const campusOptions = CAMPUSES.map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join("");
    const conditionOptions = CONDITIONS.map((c) => `<option value="${esc(c)}" ${c === "轻微使用痕迹" ? "selected" : ""}>${esc(c)}</option>`).join("");
    shell(`
      <div class="page"><div class="wrap">
        <div class="breadcrumb"><a href="#/home">首页</a><span>/</span><span>发布闲置</span></div>
        <div class="publish-grid">
          <div class="panel">
            <h2>发布一件闲置</h2>
            <p class="panel-sub">认真写描述、拍清楚照片，会更快遇到它的下一位主人。</p>
            <form data-form="publish" novalidate>
              <div class="form-grid">
                <div class="field full"><label>商品标题 <span class="req">*</span></label><input class="input" name="title" maxlength="60" placeholder="例如：《数据结构》教材 + 习题册，笔记很全" required /><div class="hint">2-60 个字，写清楚品牌、型号和关键卖点。</div></div>
                <div class="field"><label>分类 <span class="req">*</span></label><select class="select full" name="category_id" required>${catOptions}</select></div>
                <div class="field"><label>成色 <span class="req">*</span></label><select class="select full" name="condition" required>${conditionOptions}</select></div>
                <div class="field"><label>售价（元）<span class="req">*</span></label><input class="input" name="price" type="number" min="0" step="0.01" placeholder="18" required /></div>
                <div class="field"><label>原价（元，选填）</label><input class="input" name="original_price" type="number" min="0" step="0.01" placeholder="79" /></div>
                <div class="field"><label>校区 <span class="req">*</span></label><select class="select full" name="campus" required>${campusOptions}</select></div>
                <div class="field"><label>具体地点（选填）</label><input class="input" name="location" maxlength="60" placeholder="图书馆一楼大厅 / 西区 3 号楼下" /></div>
                <div class="field full"><label>商品描述 <span class="req">*</span></label><textarea class="textarea" name="description" maxlength="2000" placeholder="购买时间、使用情况、瑕疵、配件、交易方式……写清楚可以少很多来回沟通。" required></textarea><div class="hint">1-2000 字。建议写清楚“为什么出”和“有没有瑕疵”。</div></div>
                <div class="field full">
                  <label>商品图片 <span class="req">*</span></label>
                  <label class="upload" for="image-input">
                    <div>${svgIcon("camera")}</div>
                    <strong>点击上传商品图片</strong>
                    <span>支持 JPG / PNG / WebP，最多 4 张，每张不超过 5MB</span>
                    <input id="image-input" type="file" accept="image/jpeg,image/png,image/webp" multiple data-input="images" />
                  </label>
                  <div class="preview-grid" id="preview-grid"></div>
                </div>
              </div>
              <div class="form-actions">
                <button class="btn lg" type="submit" id="publish-submit">${svgIcon("plus")}发布闲置</button>
                <a class="btn ghost lg" href="#/home">取消</a>
                <span class="small muted" id="publish-hint"></span>
              </div>
            </form>
          </div>
          <aside class="side-tips">
            <h3>发布小贴士</h3>
            <ol>
              <li>标题写“品牌 + 型号 + 关键成色”，比“出闲置”更容易被搜到。</li>
              <li>第一张图尽量干净、光线充足，最好能看清瑕疵。</li>
              <li>价格可以参考同款二手价，标“可小刀”会更容易成交。</li>
              <li>只约校内公共场所面交，验货后再付款。</li>
            </ol>
            <div class="tip-note">发布后可以在「个人中心 → 我的发布」里下架、标记已售或删除。</div>
          </aside>
        </div>
      </div></div>
    `);
  }

  async function handlePublish(form) {
    const fd = new FormData(form);
    const title = String(fd.get("title") || "").trim();
    const description = String(fd.get("description") || "").trim();
    const price = Number(fd.get("price"));
    const original = fd.get("original_price") ? Number(fd.get("original_price")) : null;
    if (title.length < 2) return toast("标题至少写 2 个字。", "warn");
    if (!description) return toast("请写一点商品描述。", "warn");
    if (!Number.isFinite(price) || price < 0) return toast("请填写正确的售价。", "warn");
    if (original != null && (!Number.isFinite(original) || original < price)) return toast("原价不能低于售价。", "warn");
    if (!state.pendingFiles.length) return toast("请至少上传一张商品图片。", "warn");

    const btn = $("#publish-submit");
    const hint = $("#publish-hint");
    if (btn) btn.disabled = true;
    if (hint) hint.textContent = "正在发布，请稍候…";
    const payload = {
      seller_id: state.user.id,
      category_id: Number(fd.get("category_id")),
      title, description, price,
      original_price: original,
      condition: String(fd.get("condition")),
      campus: String(fd.get("campus")),
      location: String(fd.get("location") || ""),
      status: "active"
    };
    try {
      const listing = await api.createListing(payload);
      let uploadFailed = false;
      for (let i = 0; i < state.pendingFiles.length; i++) {
        try {
          const path = await api.uploadImage(state.pendingFiles[i], listing.id);
          await api.addListingImage(listing.id, path, i);
        } catch (e) {
          uploadFailed = true;
          console.error("upload failed", e);
        }
      }
      if (hint) hint.textContent = "";
      toast(uploadFailed ? "商品已发布，但部分图片上传失败，可以在详情页重新发布。" : "发布成功，去看看吧。", uploadFailed ? "warn" : "success");
      go(`#/listing/${listing.id}`);
    } catch (e) {
      if (btn) btn.disabled = false;
      if (hint) hint.textContent = "";
      toast("发布失败：" + dbError(e), "error");
    }
  }

  function handleImages(files) {
    const accepted = [];
    for (const file of Array.from(files || [])) {
      if (state.pendingFiles.length + accepted.length >= 4) { toast("最多上传 4 张图片。", "warn"); break; }
      if (!/^image\/(jpeg|png|webp)$/.test(file.type)) { toast(`${file.name} 不是支持的图片格式。`, "warn"); continue; }
      if (file.size > 5 * 1024 * 1024) { toast(`${file.name} 超过 5MB。`, "warn"); continue; }
      accepted.push(file);
    }
    state.pendingFiles = state.pendingFiles.concat(accepted);
    renderPreviews();
  }

  function renderPreviews() {
    const grid = $("#preview-grid");
    if (!grid) return;
    state.previewUrls.forEach((u) => { try { URL.revokeObjectURL(u); } catch (_) {} });
    state.previewUrls = [];
    grid.innerHTML = state.pendingFiles.map((f, i) => {
      const url = URL.createObjectURL(f);
      state.previewUrls.push(url);
      return `<div class="preview-item"><img src="${url}" alt="预览图 ${i + 1}" /><button type="button" data-action="remove-preview" data-index="${i}" aria-label="移除">${svgIcon("x")}</button></div>`;
    }).join("");
  }

  function removePreview(index) {
    state.pendingFiles.splice(index, 1);
    renderPreviews();
  }

  /* ---------------- 收藏 ---------------- */
  async function pageFavorites() {
    if (!requireAuth()) return;
    shell(`<div class="page"><div class="wrap">${loading()}</div></div>`);
    try {
      const rows = await api.listFavorites();
      shell(`<div class="page"><div class="wrap">
        <div class="breadcrumb"><a href="#/home">首页</a><span>/</span><span>我的收藏</span></div>
        <div class="section-head"><div><h2>我的收藏</h2><p>先收着，等发生活费再买。</p></div><span class="small muted">${rows.length} 件</span></div>
        <div class="listing-grid">${rows.length ? rows.map((l) => listingCard(l)).join("") : emptyState("还没有收藏", "看到喜欢的闲置，点一下卡片右上角的小爱心。", `<a class="btn" href="#/home">去逛逛</a>`)}</div>
      </div></div>`);
    } catch (e) {
      shell(errorState(dbError(e)));
    }
  }

  /* ---------------- 订单 ---------------- */
  async function pageOrders() {
    if (!requireAuth()) return;
    shell(`<div class="page"><div class="wrap">${loading("正在整理你的交易…")}</div></div>`);
    try {
      state.orders = await api.listOrders();
      renderOrders();
    } catch (e) {
      shell(errorState(dbError(e)));
    }
  }

  function statusLabel(s) {
    return { pending: "待确认", confirmed: "已确认", completed: "已完成", cancelled: "已取消" }[s] || s;
  }
  function renderOrders() {
    const uid = state.user.id;
    const buy = state.orders.filter((o) => o.buyer_id === uid);
    const sell = state.orders.filter((o) => o.seller_id === uid);
    const list = state.orderTab === "buy" ? buy : sell;
    const tabs = `<div class="tabs">
      <button class="tab ${state.orderTab === "buy" ? "active" : ""}" data-action="order-tab" data-tab="buy">我买到的 <span class="count">${buy.length}</span></button>
      <button class="tab ${state.orderTab === "sell" ? "active" : ""}" data-action="order-tab" data-tab="sell">我卖出的 <span class="count">${sell.length}</span></button>
    </div>`;
    shell(`<div class="page"><div class="wrap">
      <div class="breadcrumb"><a href="#/home">首页</a><span>/</span><span>我的订单</span></div>
      <div class="section-head"><div><h2>我的订单</h2><p>确认交易后，记得当面验货再完成。</p></div><a class="link-arrow" href="#/home">继续逛逛 ${svgIcon("arrow")}</a></div>
      ${tabs}
      <div id="order-list" class="order-list">${list.length ? list.map((o) => orderCard(o, state.orderTab)).join("") : emptyState(state.orderTab === "buy" ? "还没有买过东西" : "还没有卖出东西", state.orderTab === "buy" ? "看到喜欢的商品，点「我想要」发起交易。" : "发布一件闲置，等同学来找你。", state.orderTab === "buy" ? `<a class="btn" href="#/home">去逛逛</a>` : `<a class="btn" href="#/publish">发布闲置</a>`)}</div>
    </div></div>`);
  }

  function orderCard(o, role) {
    const uid = state.user.id;
    const isBuyer = o.buyer_id === uid;
    const other = isBuyer ? o.seller : o.buyer;
    const l = o.listings || {};
    const canConfirm = !isBuyer && o.status === "pending";
    const canComplete = o.status === "confirmed";
    const canCancel = ["pending", "confirmed"].includes(o.status);
    return `<div class="order-card">
      <img class="order-thumb" src="${esc(imageUrl(l))}" alt="${esc(l.title || "商品")}" />
      <div class="order-main">
        <div class="order-top"><h3>${esc(l.title || "商品已删除")}</h3><span class="badge status ${esc(o.status)}">${esc(statusLabel(o.status))}</span></div>
        <div class="order-sub"><span>${isBuyer ? "卖家" : "买家"}：${esc(other ? other.nickname : "同学")}</span><span>${timeAgo(o.created_at)}</span><span>订单号 ${esc(String(o.id).slice(0, 8))}</span></div>
        <div class="order-sub" style="margin-top:4px"><span class="order-price">¥${fmtPrice(o.price)}</span>${o.message ? `<span>留言：${esc(o.message)}</span>` : ""}</div>
      </div>
      <div class="order-actions">
        <div class="row">
          ${canConfirm ? `<button class="btn sm" data-action="order-status" data-id="${esc(o.id)}" data-status="confirmed">确认交易</button>` : ""}
          ${canComplete ? `<button class="btn sm" data-action="order-status" data-id="${esc(o.id)}" data-status="completed">完成交易</button>` : ""}
          ${canCancel ? `<button class="btn ghost sm" data-action="order-status" data-id="${esc(o.id)}" data-status="cancelled">取消</button>` : ""}
        </div>
        <button class="btn soft sm" data-action="chat" data-id="${esc(o.id)}">${svgIcon("chat")}留言</button>
      </div>
    </div>`;
  }

  async function updateOrder(id, status) {
    const label = { confirmed: "确认这笔交易", completed: "标记为已完成", cancelled: "取消这笔交易" }[status] || "更新状态";
    confirmModal(label, status === "cancelled" ? "取消后商品会重新回到货架，确定吗？" : "确认后双方都会看到最新状态。", async () => {
      try {
        await api.updateOrderStatus(id, status);
        state.orders = await api.listOrders();
        renderOrders();
        toast("订单状态已更新。");
      } catch (e) {
        toast("更新失败：" + dbError(e), "error");
      }
    });
  }

  /* ---------------- 个人中心 ---------------- */
  async function pageProfile() {
    if (!requireAuth()) return;
    shell(`<div class="page"><div class="wrap">${loading("正在打开个人中心…")}</div></div>`);
    try {
      const [mine, orders] = await Promise.all([api.listMyListings(), api.listOrders()]);
      state.orders = orders;
      const p = state.profile;
      const uid = state.user.id;
      const sold = orders.filter((o) => o.seller_id === uid && o.status === "completed").length;
      const bought = orders.filter((o) => o.buyer_id === uid && o.status === "completed").length;
      shell(`<div class="page"><div class="wrap">
        <div class="profile-hero">
          ${avatar(p.nickname, "lg")}
          <div class="p-info">
            <h1>${esc(p.nickname)} ${p.role === "admin" ? `<span class="badge status" style="background:rgba(255,255,255,.16);color:#fff">管理员</span>` : ""}</h1>
            <div class="p-sub">${esc(p.campus || "未填写校区")} · ${esc(state.user.email || "")}</div>
            <div class="p-bio">${esc(p.bio || "还没有写个人简介。")}</div>
          </div>
          <div class="p-actions"><a class="btn orange sm" href="#/publish">${svgIcon("plus")}发布闲置</a><button class="btn ghost sm" data-action="logout" style="color:#fff;border-color:rgba(255,255,255,.3)">${svgIcon("logout")}退出</button></div>
        </div>
        <div class="profile-stats">
          <div class="stat-card"><strong>${mine.length}</strong><span>发布</span></div>
          <div class="stat-card"><strong>${sold}</strong><span>卖出</span></div>
          <div class="stat-card"><strong>${bought}</strong><span>买到</span></div>
          <div class="stat-card"><strong>${state.favorites.size}</strong><span>收藏</span></div>
        </div>
        <div class="profile-layout">
          <div class="panel">
            <h2>资料设置</h2><p class="panel-sub">这些信息会展示在商品详情页，方便同学联系你。</p>
            <form data-form="profile">
              <div class="form-grid">
                <div class="field"><label>昵称</label><input class="input" name="nickname" value="${esc(p.nickname)}" maxlength="20" required /></div>
                <div class="field"><label>校区</label><select class="select full" name="campus">${CAMPUSES.map((c) => `<option ${p.campus === c ? "selected" : ""}>${c}</option>`).join("")}</select></div>
                <div class="field"><label>微信号</label><input class="input" name="contact_wechat" value="${esc(p.contact_wechat || "")}" maxlength="40" placeholder="方便买家联系你" /></div>
                <div class="field"><label>QQ</label><input class="input" name="contact_qq" value="${esc(p.contact_qq || "")}" maxlength="20" placeholder="选填" /></div>
                <div class="field full"><label>个人简介</label><textarea class="textarea" name="bio" maxlength="120" style="min-height:80px" placeholder="一句话介绍自己">${esc(p.bio || "")}</textarea></div>
                <div class="field full"><label>个人网站（选填）</label><input class="input" name="website_url" value="${esc(p.website_url || "")}" maxlength="120" placeholder="https://your-site.com" /><div class="hint">可以填你的作品集、博客或小组项目主页，会显示在卖家名片上。</div></div>
              </div>
              <div class="form-actions"><button class="btn" type="submit">保存资料</button></div>
            </form>
          </div>
          <div class="panel">
            <h2>我的发布</h2><p class="panel-sub">下架后别人看不到，但你可以随时重新上架。</p>
            <div id="my-listings">${mine.length ? mine.map((l) => myListingRow(l)).join("") : emptyState("还没有发布", "把宿舍里吃灰的东西拍一拍，可能就有人需要。", `<a class="btn sm" href="#/publish">发布第一件</a>`)}</div>
          </div>
        </div>
      </div></div>`);
    } catch (e) {
      shell(errorState(dbError(e)));
    }
  }

  function myListingRow(l) {
    const status = l.status === "active" ? "在售" : l.status === "reserved" ? "已预订" : l.status === "sold" ? "已售出" : "已下架";
    return `<div class="my-listing">
      <img src="${esc(imageUrl(l))}" alt="${esc(l.title)}" />
      <div class="ml-main"><div class="ml-title">${esc(l.title)}</div><div class="ml-meta"><span>¥${fmtPrice(l.price)}</span><span class="badge status ${esc(l.status)}" style="font-size:10px">${status}</span><span>${timeAgo(l.created_at)}</span></div></div>
      <div class="ml-actions">
        <a class="btn ghost sm" href="#/listing/${esc(l.id)}">查看</a>
        ${["active", "hidden"].includes(l.status) ? `<button class="btn soft sm" data-action="owner-status" data-id="${esc(l.id)}" data-status="${l.status === "active" ? "hidden" : "active"}">${l.status === "active" ? "下架" : "上架"}</button>` : ""}
        ${l.status === "active" ? `<button class="btn soft sm" data-action="owner-status" data-id="${esc(l.id)}" data-status="sold">标记已售</button>` : ""}
        <button class="btn danger sm" data-action="owner-delete" data-id="${esc(l.id)}">删除</button>
      </div>
    </div>`;
  }

  async function saveProfile(form) {
    const fd = new FormData(form);
    const nickname = String(fd.get("nickname") || "").trim();
    if (!nickname) return toast("昵称不能为空。", "warn");
    try {
      await api.updateProfile({
        nickname,
        campus: String(fd.get("campus") || "东校区"),
        contact_wechat: String(fd.get("contact_wechat") || "").trim(),
        contact_qq: String(fd.get("contact_qq") || "").trim(),
        bio: String(fd.get("bio") || "").trim(),
        website_url: String(fd.get("website_url") || "").trim()
      });
      toast("资料已保存。");
      pageProfile();
    } catch (e) {
      toast("保存失败：" + dbError(e), "error");
    }
  }

  /* ---------------- 管理后台 ---------------- */
  async function pageAdmin() {
    if (!requireAuth()) return;
    if (!state.profile || state.profile.role !== "admin") {
      shell(`<div class="page"><div class="wrap">${emptyState("没有访问权限", "管理后台只对管理员开放。你可以在 Supabase SQL Editor 中把自己的角色改为 admin。", `<a class="btn" href="#/home">回到首页</a>`)}</div></div>`);
      return;
    }
    shell(`<div class="page"><div class="wrap">${loading("正在加载管理数据…")}</div></div>`);
    try {
      const [reports, counts] = await Promise.all([api.listReports(), api.adminCounts()]);
      shell(`<div class="page"><div class="wrap">
        <div class="breadcrumb"><a href="#/home">首页</a><span>/</span><span>管理后台</span></div>
        <div class="section-head"><div><h2>管理后台</h2><p>处理举报、维护校园集市的内容安全。</p></div></div>
        <div class="admin-stats">
          <div class="stat-card"><strong>${counts.reports}</strong><span>待处理举报</span></div>
          <div class="stat-card"><strong>${counts.listings}</strong><span>在售商品</span></div>
          <div class="stat-card"><strong>${counts.users}</strong><span>注册用户</span></div>
        </div>
        <div class="panel">
          <h2>举报处理</h2><p class="panel-sub">隐藏商品后，它会从首页消失；卖家仍然可以在个人中心看到并重新上架。</p>
          ${reports.length ? `<table class="admin-table"><thead><tr><th>商品</th><th>原因</th><th>举报人</th><th>状态</th><th>操作</th></tr></thead><tbody>
            ${reports.map((r) => `<tr>
              <td><a href="#/listing/${esc(r.listing_id)}" style="font-weight:700">${esc(r.listings ? r.listings.title : r.listing_id)}</a><div class="small muted">${timeAgo(r.created_at)}</div></td>
              <td><div class="reason">${esc(r.reason)}</div><div class="detail">${esc(r.detail || "")}</div></td>
              <td>${esc(r.profiles ? r.profiles.nickname : "同学")}</td>
              <td><span class="badge status ${r.status === "pending" ? "pending" : "completed"}">${r.status === "pending" ? "待处理" : r.status === "resolved" ? "已处理" : "已忽略"}</span></td>
              <td><div class="row-actions">
                ${r.status === "pending" ? `<button class="btn danger sm" data-action="admin-hide" data-report="${esc(r.id)}" data-listing="${esc(r.listing_id)}">隐藏商品</button><button class="btn ghost sm" data-action="admin-dismiss" data-report="${esc(r.id)}">忽略</button>` : `<span class="small muted">已处理</span>`}
              </div></td>
            </tr>`).join("")}
          </tbody></table>` : emptyState("没有举报", "目前校园集市很和谐。", "")}
        </div>
      </div></div>`);
    } catch (e) {
      shell(errorState(dbError(e)));
    }
  }

  async function adminHide(reportId, listingId) {
    confirmModal("隐藏这件商品", "商品会从首页消失，举报会标记为已处理。", async () => {
      try {
        await api.updateListing(listingId, { status: "hidden" });
        await api.updateReport(reportId, "resolved");
        toast("已隐藏商品并处理举报。");
        pageAdmin();
      } catch (e) { toast("操作失败：" + dbError(e), "error"); }
    });
  }

  async function adminDismiss(reportId) {
    try {
      await api.updateReport(reportId, "dismissed");
      toast("已忽略这条举报。");
      pageAdmin();
    } catch (e) { toast("操作失败：" + dbError(e), "error"); }
  }

  /* ---------------- 登录 / 注册 ---------------- */
  function pageLogin() {
    if (state.user) { go("#/profile"); return; }
    const isLogin = state.authTab === "login";
    shell(`<div class="auth-wrap"><div class="wrap">
      <div class="auth-card">
        <div class="auth-side">
          <a class="brand" href="#/home" style="color:#fff"><span class="brand-mark" style="background:rgba(255,255,255,.12)">${svgIcon("store", "")}</span><span>校园集市</span></a>
          <h2>把闲置，<br/>交给下一位同学。</h2>
          <p>用校园邮箱注册，发布、收藏、下单、留言，一次登录全部搞定。</p>
          <ul>
            <li>${svgIcon("check")}只面向本校学生的交易场景</li>
            <li>${svgIcon("check")}数据库行级权限，只能改自己的内容</li>
            <li>${svgIcon("check")}商品图片云端存储，换设备也能看</li>
            <li>${svgIcon("check")}交易留言实时同步，不用加好友</li>
          </ul>
        </div>
        <div class="auth-form">
          <h1>${isLogin ? "欢迎回来" : "创建校园账号"}</h1>
          <p class="sub">${isLogin ? "登录后继续逛校园集市。" : "建议使用学校邮箱，方便同学确认身份。"}</p>
          <div class="auth-tabs">
            <button class="auth-tab ${isLogin ? "active" : ""}" data-action="auth-tab" data-tab="login">登录</button>
            <button class="auth-tab ${!isLogin ? "active" : ""}" data-action="auth-tab" data-tab="register">注册</button>
          </div>
          ${isLogin ? `<form data-form="login">
            <div class="field"><label>邮箱</label><input class="input" type="email" name="email" placeholder="you@campus.edu" required /></div>
            <div class="field"><label>密码</label><input class="input" type="password" name="password" placeholder="至少 6 位" required /></div>
            <button class="btn block lg" type="submit">登录</button>
          </form>` : `<form data-form="register">
            <div class="field"><label>昵称</label><input class="input" name="nickname" maxlength="20" placeholder="同学怎么称呼你？" required /></div>
            <div class="field"><label>邮箱</label><input class="input" type="email" name="email" placeholder="you@campus.edu" required /></div>
            <div class="field"><label>密码</label><input class="input" type="password" name="password" placeholder="至少 6 位" required /></div>
            <div class="field"><label>确认密码</label><input class="input" type="password" name="confirm" placeholder="再输一次" required /></div>
            <button class="btn block lg" type="submit">注册</button>
          </form>`}
          <div class="auth-note">${state.demo ? "演示模式：不会真的创建账号，可以直接进入演示身份。" : "注册后如果收不到邮件，请检查垃圾箱，或在 Supabase 关闭 Confirm email。"}</div>
          ${state.demo ? `<button class="btn ghost block demo-enter" data-action="demo-enter">以演示身份进入</button>` : ""}
        </div>
      </div>
    </div></div>`);
  }

  async function handleLogin(form) {
    const fd = new FormData(form);
    const email = String(fd.get("email") || "").trim();
    const password = String(fd.get("password") || "");
    if (!email || !password) return toast("请填写邮箱和密码。", "warn");
    if (state.demo) return toast("演示模式请点击下方「以演示身份进入」。", "warn");
    const btn = form.querySelector('button[type="submit"]');
    if (btn) btn.disabled = true;
    try {
      await api.signIn(email, password);
      const next = sessionStorage.getItem("afterLogin") || "#/home";
      sessionStorage.removeItem("afterLogin");
      toast("登录成功。");
      go(next);
    } catch (e) {
      if (btn) btn.disabled = false;
      toast(authError(e.message), "error");
    }
  }

  async function handleRegister(form) {
    const fd = new FormData(form);
    const nickname = String(fd.get("nickname") || "").trim();
    const email = String(fd.get("email") || "").trim();
    const password = String(fd.get("password") || "");
    const confirm = String(fd.get("confirm") || "");
    if (!nickname) return toast("请先起一个昵称。", "warn");
    if (!email) return toast("请填写邮箱。", "warn");
    if (password.length < 6) return toast("密码至少 6 位。", "warn");
    if (password !== confirm) return toast("两次输入的密码不一致。", "warn");
    if (state.demo) return toast("演示模式不会真的注册，请点击「以演示身份进入」。", "warn");
    const btn = form.querySelector('button[type="submit"]');
    if (btn) btn.disabled = true;
    try {
      const data = await api.signUp(email, password, nickname);
      if (data && data.session) {
        toast("注册成功，欢迎加入校园集市。");
        go("#/home");
      } else {
        toast("注册成功，请到邮箱点击确认链接后再登录。", "success");
        state.authTab = "login";
        pageLogin();
      }
    } catch (e) {
      if (btn) btn.disabled = false;
      toast(authError(e.message), "error");
    }
  }

  function enterDemo() {
    state.demo = true;
    state.user = { id: "p1", email: "demo@campus.edu", user_metadata: { nickname: "林小满" } };
    state.profile = demo.profiles().find((p) => p.id === "p1");
    api.loadFavoriteIds();
    toast("已进入演示身份：林小满。");
    go("#/home");
  }

  async function logout() {
    try {
      await api.signOut();
      state.user = null; state.profile = null; state.favorites = new Set();
      if (state.orderChannel && state.client) { try { state.client.removeChannel(state.orderChannel); } catch (_) {} state.orderChannel = null; }
      toast("已退出登录。");
      go("#/home");
    } catch (e) { toast("退出失败：" + dbError(e), "error"); }
  }

  /* ---------------- 弹窗 ---------------- */
  function openModal(html, wide = false) {
    modalRoot.innerHTML = `<div class="modal-backdrop" data-action="backdrop"><div class="modal ${wide ? "wide" : ""}" role="dialog" aria-modal="true">${html}</div></div>`;
    document.body.style.overflow = "hidden";
  }
  function closeModal() {
    modalRoot.innerHTML = "";
    document.body.style.overflow = "";
    if (state.chatChannel && state.client) { try { state.client.removeChannel(state.chatChannel); } catch (_) {} }
    state.chatChannel = null;
    state.currentChat = null;
  }
  function confirmModal(title, text, onConfirm) {
    openModal(`<div class="modal-head"><h3>${esc(title)}</h3><button class="modal-close" data-action="close-modal">${svgIcon("x")}</button></div>
      <div class="modal-body"><p style="margin:0;color:#52645e;font-size:14px">${esc(text)}</p></div>
      <div class="modal-foot"><button class="btn ghost" data-action="close-modal">再想想</button><button class="btn" id="confirm-ok">确定</button></div>`);
    const ok = $("#confirm-ok");
    if (ok) ok.addEventListener("click", async () => { ok.disabled = true; await onConfirm(); closeModal(); }, { once: true });
  }

  function openOrderModal(listing) {
    openModal(`<div class="modal-head"><h3>发起交易申请</h3><button class="modal-close" data-action="close-modal">${svgIcon("x")}</button></div>
      <form data-form="order" data-id="${esc(listing.id)}">
        <div class="modal-body">
          <div style="display:flex;gap:12px;align-items:center;padding:10px;background:var(--green-50);border-radius:12px;margin-bottom:16px">
            <img src="${esc(imageUrl(listing))}" alt="" style="width:76px;height:60px;border-radius:8px;object-fit:cover" />
            <div><div style="font-weight:700;font-size:14px">${esc(listing.title)}</div><div class="price" style="font-size:22px"><span class="rmb">¥</span>${fmtPrice(listing.price)}</div></div>
          </div>
          <div class="field"><label>给卖家留言</label><textarea class="textarea" name="message" maxlength="200" style="min-height:90px" placeholder="例如：同学你好，我今晚 7 点可以在图书馆门口交易，方便吗？"></textarea><div class="hint">写清楚方便交易的时间和地点，成交率更高。</div></div>
          <div class="safety-note" style="margin-top:12px">${svgIcon("shield")}<span>平台不收取费用，也不支持线上付款。请务必当面验货后再转账。</span></div>
        </div>
        <div class="modal-foot"><button class="btn ghost" type="button" data-action="close-modal">取消</button><button class="btn orange" type="submit">发送申请</button></div>
      </form>`);
  }

  async function submitOrder(form) {
    const id = form.dataset.id;
    const listing = state.currentListing && state.currentListing.id === id ? state.currentListing : await api.getListing(id);
    if (!listing) return toast("商品不存在。", "error");
    const message = String(new FormData(form).get("message") || "").trim();
    const btn = form.querySelector('button[type="submit"]');
    if (btn) btn.disabled = true;
    try {
      await api.createOrder(listing, message);
      closeModal();
      toast("交易申请已发送，去「我的订单」看进度。");
      go("#/orders");
    } catch (e) {
      if (btn) btn.disabled = false;
      toast(dbError(e), "error");
    }
  }

  function openReportModal(listing) {
    openModal(`<div class="modal-head"><h3>举报商品</h3><button class="modal-close" data-action="close-modal">${svgIcon("x")}</button></div>
      <form data-form="report" data-id="${esc(listing.id)}">
        <div class="modal-body">
          <div class="field"><label>举报原因</label><select class="select full" name="reason">${REPORT_REASONS.map((r) => `<option>${r}</option>`).join("")}</select></div>
          <div class="field" style="margin-top:12px"><label>补充说明</label><textarea class="textarea" name="detail" maxlength="300" style="min-height:90px" placeholder="请描述具体问题，方便管理员判断。"></textarea></div>
          <p class="small muted" style="margin:12px 0 0">恶意举报会影响你的账号信用，请如实填写。</p>
        </div>
        <div class="modal-foot"><button class="btn ghost" type="button" data-action="close-modal">取消</button><button class="btn danger" type="submit">提交举报</button></div>
      </form>`);
  }

  async function submitReport(form) {
    const fd = new FormData(form);
    try {
      await api.submitReport(form.dataset.id, String(fd.get("reason")), String(fd.get("detail") || "").trim());
      closeModal();
      toast("举报已提交，管理员会尽快处理。");
    } catch (e) {
      toast("提交失败：" + dbError(e), "error");
    }
  }

  /* ---------------- 留言 ---------------- */
  async function openChat(orderId) {
    const order = state.orders.find((o) => o.id === orderId);
    if (!order) return toast("订单不存在。", "error");
    const other = order.buyer_id === state.user.id ? order.seller : order.buyer;
    openModal(`<div class="modal-head"><h3>交易留言 · ${esc(other ? other.nickname : "对方")}</h3><button class="modal-close" data-action="close-modal">${svgIcon("x")}</button></div>
      <div class="modal-body">
        <div class="small muted" style="margin-bottom:12px">商品：${esc(order.listings ? order.listings.title : "")} · 订单号 ${esc(String(order.id).slice(0, 8))}</div>
        <div class="chat-box">
          <div class="chat-messages" id="chat-messages">${loading("加载留言…")}</div>
          <form class="chat-input" data-form="chat" data-id="${esc(orderId)}"><input name="content" maxlength="500" placeholder="输入留言，约个时间地点…" autocomplete="off" /><button class="btn sm" type="submit">发送</button></form>
        </div>
      </div>`, true);
    state.currentChat = { orderId, messages: [] };
    try {
      const messages = await api.listMessages(orderId);
      if (!state.currentChat || state.currentChat.orderId !== orderId) return;
      state.currentChat.messages = messages;
      renderChatMessages();
      subscribeChat(orderId);
    } catch (e) {
      const box = $("#chat-messages");
      if (box) box.innerHTML = `<div class="chat-empty">留言加载失败：${esc(dbError(e))}</div>`;
    }
  }

  function renderChatMessages() {
    const box = $("#chat-messages");
    if (!box || !state.currentChat) return;
    const uid = state.user.id;
    const msgs = state.currentChat.messages;
    box.innerHTML = msgs.length ? msgs.map((m) => `<div class="msg ${m.sender_id === uid ? "me" : ""}">${esc(m.content)}<span class="msg-time">${timeAgo(m.created_at)}</span></div>`).join("") : `<div class="chat-empty">还没有留言，先打个招呼吧。</div>`;
    box.scrollTop = box.scrollHeight;
  }

  function subscribeChat(orderId) {
    if (state.demo || !state.client || state.chatChannel) return;
    state.chatChannel = state.client
      .channel(`chat-${orderId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter: `order_id=eq.${orderId}` }, async (payload) => {
        if (!state.currentChat || state.currentChat.orderId !== orderId) return;
        if (state.currentChat.messages.some((m) => m.id === payload.new.id)) return;
        try {
          const { data } = await state.client.from("messages").select("id, order_id, sender_id, content, created_at, profiles!messages_sender_id_fkey(nickname)").eq("id", payload.new.id).single();
          if (data) { state.currentChat.messages.push(data); renderChatMessages(); }
        } catch (_) {}
      })
      .subscribe();
  }

  async function sendChat(form) {
    const content = String(new FormData(form).get("content") || "").trim();
    if (!content) return;
    if (!state.currentChat) return;
    const input = form.querySelector("input");
    const btn = form.querySelector("button");
    if (input) input.disabled = true;
    if (btn) btn.disabled = true;
    try {
      const m = await api.sendMessage(state.currentChat.orderId, content);
      if (!state.currentChat.messages.some((x) => x.id === m.id)) state.currentChat.messages.push(m);
      renderChatMessages();
      if (input) { input.value = ""; input.disabled = false; input.focus(); }
      if (btn) btn.disabled = false;
    } catch (e) {
      if (input) input.disabled = false;
      if (btn) btn.disabled = false;
      toast("留言发送失败：" + dbError(e), "error");
    }
  }

  /* ---------------- 事件绑定 ---------------- */
  function bindEvents() {
    document.addEventListener("click", async (e) => {
      const actionEl = e.target.closest("[data-action]");
      if (!actionEl) return;
      const action = actionEl.dataset.action;
      if (action === "backdrop") {
        if (e.target === actionEl) closeModal();
        return;
      }
      if (action === "close-modal") { closeModal(); return; }
      if (action === "fav") {
        e.preventDefault(); e.stopPropagation();
        const id = actionEl.dataset.id;
        const listing = state.homeListings.find((l) => l.id === id) || (state.currentListing && state.currentListing.id === id ? state.currentListing : null);
        if (!listing) return;
        try {
          const now = await api.toggleFavorite(listing);
          if (now == null) return;
          toast(now ? "已收藏，降价了会更容易找到它。" : "已取消收藏。");
          if (currentRoute().name === "home") renderHome();
          else if (currentRoute().name === "listing") pageDetail(id);
          else if (currentRoute().name === "favorites") pageFavorites();
        } catch (err) { toast("收藏失败：" + dbError(err), "error"); }
        return;
      }
      if (action === "cat") {
        e.preventDefault();
        const id = actionEl.dataset.id;
        state.filters.category = id ? Number(id) : "";
        pageHome();
        return;
      }
      if (action === "campus") { setFilter({ campus: actionEl.dataset.value || "" }); return; }
      if (action === "clear-search") { setFilter({ q: "" }); return; }
      if (action === "load-more") { loadMore(); return; }
      if (action === "thumb") {
        const src = actionEl.dataset.src;
        const main = $("#gallery-main-img");
        if (main) main.src = src;
        $$(".thumb").forEach((t) => t.classList.remove("active"));
        actionEl.classList.add("active");
        return;
      }
      if (action === "want") {
        e.preventDefault();
        if (!requireAuth()) return;
        const l = state.currentListing;
        if (l) openOrderModal(l);
        return;
      }
      if (action === "report") {
        e.preventDefault();
        if (!requireAuth()) return;
        if (state.currentListing) openReportModal(state.currentListing);
        return;
      }
      if (action === "owner-status") {
        e.preventDefault();
        const id = actionEl.dataset.id;
        const status = actionEl.dataset.status;
        confirmModal("更新商品状态", status === "hidden" ? "下架后其他同学看不到这件商品，确定吗？" : status === "sold" ? "标记为已售后，商品会从首页消失，确定吗？" : "重新上架这件商品？", async () => {
          try {
            await api.updateListing(id, { status });
            toast("商品状态已更新。");
            if (currentRoute().name === "listing") pageDetail(id);
            else pageProfile();
          } catch (err) { toast("更新失败：" + dbError(err), "error"); }
        });
        return;
      }
      if (action === "owner-delete") {
        e.preventDefault();
        const id = actionEl.dataset.id;
        confirmModal("删除商品", "删除后无法恢复，商品图片也不会自动删除。确定删除吗？", async () => {
          try {
            await api.deleteListing(id);
            toast("商品已删除。");
            pageProfile();
          } catch (err) { toast("删除失败：" + dbError(err), "error"); }
        });
        return;
      }
      if (action === "order-tab") { state.orderTab = actionEl.dataset.tab; renderOrders(); return; }
      if (action === "order-status") {
        e.preventDefault();
        updateOrder(actionEl.dataset.id, actionEl.dataset.status);
        return;
      }
      if (action === "chat") { e.preventDefault(); openChat(actionEl.dataset.id); return; }
      if (action === "logout") { e.preventDefault(); logout(); return; }
      if (action === "demo-enter") { enterDemo(); return; }
      if (action === "auth-tab") { state.authTab = actionEl.dataset.tab; pageLogin(); return; }
      if (action === "reload") { route(); return; }
      if (action === "remove-preview") { removePreview(Number(actionEl.dataset.index)); return; }
      if (action === "admin-hide") { adminHide(actionEl.dataset.report, actionEl.dataset.listing); return; }
      if (action === "admin-dismiss") { adminDismiss(actionEl.dataset.report); return; }
    });

    document.addEventListener("submit", async (e) => {
      const form = e.target.closest("form[data-form]");
      if (!form) return;
      e.preventDefault();
      const type = form.dataset.form;
      if (type === "search") {
        const q = String(new FormData(form).get("q") || "").trim();
        setFilter({ q });
      } else if (type === "publish") {
        handlePublish(form);
      } else if (type === "order") {
        submitOrder(form);
      } else if (type === "report") {
        submitReport(form);
      } else if (type === "profile") {
        saveProfile(form);
      } else if (type === "login") {
        handleLogin(form);
      } else if (type === "register") {
        handleRegister(form);
      } else if (type === "chat") {
        sendChat(form);
      }
    });

    document.addEventListener("change", (e) => {
      const sel = e.target.closest("[data-select]");
      if (sel) {
        const key = sel.dataset.select;
        state.filters[key] = sel.value;
        pageHome();
        return;
      }
      if (e.target.matches('[data-input="images"]')) {
        handleImages(e.target.files);
      }
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeModal();
    });
  }

  // 启动
  document.addEventListener("DOMContentLoaded", init);
})();
