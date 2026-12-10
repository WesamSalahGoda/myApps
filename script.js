const $ = (s) => document.querySelector(s);
const list = $("#list"), catSelect = $("#catSelect"), searchInput = $("#searchInput"), sheet = $("#sheet");
const WHATSAPP_NUMBER = "201013742974";
const COUNTER_NS = "wesamsalahgoda_myapps_v1";

let filterMode = "all", searchQuery = "", currentApp = null, selectedRating = 5;

/* منع التكبير والتصغير في الصفحة */
document.addEventListener("gesturestart", (e) => e.preventDefault(), { passive: false });
document.addEventListener("touchmove", (e) => {
  if (e.touches && e.touches.length > 1) e.preventDefault();
}, { passive: false });
document.addEventListener("wheel", (e) => {
  if (e.ctrlKey) e.preventDefault();
}, { passive: false });
document.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && ["+", "-", "=", "0"].includes(e.key)) e.preventDefault();
});

/* التبديل الصريح بين الوضع الأبيض الفاتح والوضع الداكن */
const root = document.documentElement;
function normalizeTheme(val) {
  return val === "dark" ? "dark" : "light";
}
try {
  root.dataset.theme = normalizeTheme(localStorage.getItem("theme"));
} catch (e) {
  root.dataset.theme = "light";
}

function paintTheme() {
  const isDark = normalizeTheme(root.dataset.theme) === "dark";
  $("#theme").innerHTML = isDark
    ? '<span aria-hidden="true">☀</span><span>فاتح</span>'
    : '<span aria-hidden="true">☾</span><span>داكن</span>';
  $("#theme").setAttribute("aria-pressed", String(isDark));
  const metaScheme = document.querySelector('meta[name="color-scheme"]');
  if (metaScheme) metaScheme.content = isDark ? "dark" : "light";
}

$("#theme").onclick = () => {
  const next = normalizeTheme(root.dataset.theme) === "dark" ? "light" : "dark";
  root.dataset.theme = next;
  try { localStorage.setItem("theme", next); } catch (e) {}
  paintTheme();
};
paintTheme();

/* =========================================================
   نظام الإحصائيات (عدادات التصفح والتحميل لكل تطبيق وللموقع)
   ========================================================= */
const statsCache = JSON.parse(localStorage.getItem("myapps_stats_cache") || "{}");

function saveStatsCache() {
  try { localStorage.setItem("myapps_stats_cache", JSON.stringify(statsCache)); } catch (e) {}
}

async function hitCounter(key, increment = false) {
  const endpoint = increment ? "up" : "get";
  try {
    const res = await fetch(`https://api.counterapi.dev/v1/${COUNTER_NS}/${key}/${endpoint}`);
    if (!res.ok) throw new Error();
    const data = await res.json();
    const count = Number(data.count) || 0;
    statsCache[key] = count;
    saveStatsCache();
    return count;
  } catch (e) {
    if (increment) {
      statsCache[key] = (statsCache[key] || 0) + 1;
      saveStatsCache();
    }
    return statsCache[key] || 0;
  }
}

function formatNum(n) {
  return new Intl.NumberFormat("en-US").format(n || 0);
}

async function initGlobalStats() {
  $("#statTotalApps").textContent = formatNum(APPS.length);
  $("#statAvailApps").textContent = formatNum(APPS.filter(a => a.available !== false).length);

  // تسجيل زيارة الصفحة مرة واحدة في الجلسة
  const visitedKey = "session_visited_site";
  const isNewVisit = !sessionStorage.getItem(visitedKey);
  if (isNewVisit) sessionStorage.setItem(visitedKey, "1");

  const siteViews = await hitCounter("site_views", isNewVisit);
  const totalDownloads = await hitCounter("total_downloads", false);

  $("#statTotalViews").textContent = formatNum(siteViews);
  $("#statTotalDownloads").textContent = formatNum(totalDownloads);

  // تحديث عدادات التطبيقات في الخلفية
  for (const app of APPS) {
    const v = await hitCounter(`view_${app.id}`, false);
    const d = await hitCounter(`dl_${app.id}`, false);
    updateCardStatsUI(app.id, v, d);
  }
}

function updateCardStatsUI(appId, views, downloads) {
  const el = document.querySelector(`[data-stats-id="${appId}"]`);
  if (el) {
    el.innerHTML = `<span title="المشاهدات">👁️ ${formatNum(views)}</span><span title="التحميلات">📥 ${formatNum(downloads)}</span>`;
  }
}

/* =========================================================
   قائمة التصنيفات والبحث
   ========================================================= */
function buildCategorySelect() {
  catSelect.innerHTML = "";
  const opts = [
    { v: "all", t: `جميع التطبيقات (${APPS.length})` },
    { v: "available", t: `التطبيقات المتاحة (${APPS.filter(a => a.available !== false).length})` }
  ];
  CATEGORIES.forEach((name, idx) => {
    const count = APPS.filter(a => a.cat === idx).length;
    opts.push({ v: String(idx), t: `${name} (${count})` });
  });
  opts.forEach(o => {
    const opt = document.createElement("option");
    opt.value = o.v;
    opt.textContent = o.t;
    catSelect.appendChild(opt);
  });
  catSelect.value = filterMode;
}

catSelect.addEventListener("change", () => {
  filterMode = catSelect.value;
  render();
});

searchInput.addEventListener("input", () => {
  searchQuery = searchInput.value.trim().toLowerCase();
  render();
});

function card(a) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "card" + (a.available === false ? " off" : "");

  const views = statsCache[`view_${a.id}`] || 0;
  const dls = statsCache[`dl_${a.id}`] || 0;

  b.innerHTML = `
    <img src="Icons/${a.id}.jpg" alt="" loading="lazy">
    <span class="app-title"></span>
    ${a.available === false ? "<em>غير متاح</em>" : ""}
    <div class="card-stats" data-stats-id="${a.id}">
      <span title="المشاهدات">👁️ ${formatNum(views)}</span>
      <span title="التحميلات">📥 ${formatNum(dls)}</span>
    </div>
  `;
  b.querySelector(".app-title").textContent = a.name;
  b.onclick = () => openSheet(a, b);
  return b;
}

function matchesFilter(app) {
  const catOk = filterMode === "all"
    ? true
    : filterMode === "available"
      ? app.available !== false
      : app.cat === Number(filterMode);
  if (!catOk) return false;
  if (!searchQuery) return true;
  return app.name.toLowerCase().includes(searchQuery) || (app.desc || "").toLowerCase().includes(searchQuery);
}

function render() {
  list.innerHTML = "";
  const shown = APPS.filter(matchesFilter);
  if (!shown.length) {
    list.innerHTML = '<p class="empty">لا توجد تطبيقات مطابقة لبحثك أو اختيارك الحالي.</p>';
    return;
  }
  CATEGORIES.forEach((name, i) => {
    const items = shown.filter(a => a.cat === i);
    if (!items.length) return;
    const h = document.createElement("h2");
    h.innerHTML = `<span>${name}</span><small>${items.length} تطبيق</small>`;
    const g = document.createElement("div");
    g.className = "grid";
    items.forEach(a => g.appendChild(card(a)));
    list.append(h, g);
  });
}

/* =========================================================
   تنسيق وصف التطبيق باحترافية
   ========================================================= */
function renderFormattedDesc(el, rawDesc) {
  el.innerHTML = "";
  const lines = (rawDesc || "").split(/\r?\n/).map(l => l.trim()).filter(Boolean);

  lines.forEach(line => {
    // التحقق إن كان السطر يبدأ برمز تعبيري أو نقطة
    const bulletMatch = line.match(/^([\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}•\-*]+)\s*(.+)$/u);

    if (line.endsWith(":") || line.endsWith("：")) {
      const h = document.createElement("h4");
      h.className = "desc-heading";
      h.textContent = line;
      el.appendChild(h);
    } else if (bulletMatch && lines.length > 1) {
      const item = document.createElement("div");
      item.className = "desc-bullet";
      const icon = document.createElement("span");
      icon.className = "desc-bullet-icon";
      icon.textContent = bulletMatch[1];
      const txt = document.createElement("span");
      txt.textContent = bulletMatch[2];
      item.append(icon, txt);
      el.appendChild(item);
    } else {
      const p = document.createElement("p");
      p.className = "desc-para";
      p.textContent = line;
      el.appendChild(p);
    }
  });
}

function renderNoteLine(el, noteLine) {
  const cleanNote = (noteLine || "").trim();
  if (!cleanNote) {
    el.textContent = "";
    el.hidden = true;
    return;
  }
  el.textContent = cleanNote;
  el.hidden = false;
}

/* =========================================================
   التعليقات والتقييمات
   ========================================================= */
function renderComments(app) {
  const box = $("#sCommentsList");
  const countEl = $("#sCommentsCount");
  const comments = Array.isArray(app.comments) ? app.comments : [];

  box.innerHTML = "";
  countEl.textContent = comments.length ? `${comments.length} تعليق` : "";

  if (!comments.length) {
    box.innerHTML = '<p class="no-comments">كن أول من يشارك رأيه أو اقتراحه حول هذا التطبيق!</p>';
    return;
  }

  comments.forEach(c => {
    const stars = "★".repeat(Math.min(Math.max(c.rating || 5, 1), 5)) + "☆".repeat(5 - Math.min(Math.max(c.rating || 5, 1), 5));
    const item = document.createElement("div");
    item.className = "comment-item";
    item.innerHTML = `
      <div class="comment-top">
        <span class="comment-author"></span>
        <span class="comment-stars" aria-label="التقييم">${stars}</span>
      </div>
      <p class="comment-body"></p>
    `;
    item.querySelector(".comment-author").textContent = c.user || "مستخدم للتطبيق";
    item.querySelector(".comment-body").textContent = c.text || "";
    box.appendChild(item);
  });
}

// التحكم في نجوم التقييم
document.querySelectorAll("#starRating button").forEach(btn => {
  btn.onclick = () => {
    selectedRating = Number(btn.dataset.val);
    document.querySelectorAll("#starRating button").forEach(b => {
      b.classList.toggle("active", Number(b.dataset.val) <= selectedRating);
    });
  };
});

// إرسال التعليق عبر واتساب
$("#commentForm").onsubmit = (e) => {
  e.preventDefault();
  if (!currentApp) return;
  const userName = $("#cUserName").value.trim() || "مستخدم";
  const commentText = $("#cUserText").value.trim();
  if (!commentText) return;

  const starsText = "⭐".repeat(selectedRating);
  const msg =
    `السلام عليكم م / وسام،\n` +
    `تعليق جديد من صفحة «تطبيقاتي»:\n\n` +
    `📱 التطبيق: *${currentApp.name}*\n` +
    `👤 الاسم: ${userName}\n` +
    `🌟 التقييم: ${starsText} (${selectedRating}/5)\n` +
    `💬 التعليق:\n${commentText}`;

  const waUrl = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(msg)}`;
  window.open(waUrl, "_blank", "noopener");
  $("#cUserText").value = "";
};

/* =========================================================
   نافذة التفاصيل
   ========================================================= */
async function openSheet(a) {
  currentApp = a;
  $("#sIcon").src = `Icons/${a.id}.jpg`;
  $("#sName").textContent = a.name;
  $("#sCat").textContent = CATEGORIES[a.cat];
  renderFormattedDesc($("#sDesc"), a.desc);
  renderNoteLine($("#sNoteLine"), a.noteLine);
  renderComments(a);

  // تحديث وعرض إحصائيات التطبيق
  const curViews = statsCache[`view_${a.id}`] || 0;
  const curDls = statsCache[`dl_${a.id}`] || 0;
  $("#sViewsBadge").textContent = `👁️ ${formatNum(curViews)} مشاهدة`;
  $("#sDownloadsBadge").textContent = `📥 ${formatNum(curDls)} تحميل`;

  const ins = $("#sInstall"), off = a.available === false;
  ins.classList.toggle("off", off);
  ins.textContent = off ? "غير متاح حالياً" : "تنزيل وتثبيت التطبيق (APK)";
  if (off) {
    ins.removeAttribute("href");
    ins.removeAttribute("download");
    ins.onclick = null;
  } else {
    ins.href = APK_BASE + a.id + ".apk";
    ins.setAttribute("download", "");
    ins.onclick = async () => {
      const newDls = await hitCounter(`dl_${a.id}`, true);
      const newTotalDls = await hitCounter("total_downloads", true);
      $("#sDownloadsBadge").textContent = `📥 ${formatNum(newDls)} تحميل`;
      $("#statTotalDownloads").textContent = formatNum(newTotalDls);
      updateCardStatsUI(a.id, statsCache[`view_${a.id}`] || 0, newDls);
    };
  }

  paintShots(a);
  $("#sShots").scrollLeft = 0;
  sheet.hidden = false;

  // تسجيل مشاهدة التطبيق
  const updatedViews = await hitCounter(`view_${a.id}`, true);
  $("#sViewsBadge").textContent = `👁️ ${formatNum(updatedViews)} مشاهدة`;
  updateCardStatsUI(a.id, updatedViews, statsCache[`dl_${a.id}`] || 0);
}

/* لقطات الشاشة */
const shotsBox = $("#sShots"), viewer = $("#viewer"), vImg = $("#vImg");
let gallery = [], gi = 0;

function paintShots(a) {
  shotsBox.innerHTML = "";
  gallery = [];
  const n = Math.min(Math.max(parseInt(a.shots, 10) || 0, 0), 12);
  for (let i = 1; i <= n; i++) {
    const src = `Shots/${a.id}/${i}.jpg`;
    const b = document.createElement("button");
    b.type = "button";
    b.setAttribute("aria-label", `تكبير لقطة الشاشة ${i} من ${n}`);
    const im = new Image();
    im.alt = "";
    im.loading = "lazy";
    im.src = src;
    im.onerror = () => {
      b.remove();
      gallery = gallery.filter(s => s !== src);
      shotsBox.hidden = !shotsBox.children.length;
    };
    b.appendChild(im);
    b.onclick = () => openViewer(gallery.indexOf(src));
    gallery.push(src);
    shotsBox.appendChild(b);
  }
  shotsBox.hidden = !n;
}

function showShot(i) {
  gi = (i + gallery.length) % gallery.length;
  vImg.src = gallery[gi];
  $("#vCount").textContent = `${gi + 1} / ${gallery.length}`;
  viewer.classList.toggle("single", gallery.length < 2);
}

function openViewer(i) {
  if (!gallery.length) return;
  showShot(Math.max(i, 0));
  viewer.hidden = false;
}

function closeViewer() {
  viewer.hidden = true;
  vImg.removeAttribute("src");
}

$("#vClose").onclick = closeViewer;
$("#vNext").onclick = () => showShot(gi + 1);
$("#vPrev").onclick = () => showShot(gi - 1);
viewer.onclick = (e) => { if (e.target === viewer) closeViewer(); };

let tx = null;
viewer.addEventListener("touchstart", (e) => { tx = e.touches[0].clientX; }, { passive: true });
viewer.addEventListener("touchend", (e) => {
  if (tx === null) return;
  const d = e.changedTouches[0].clientX - tx;
  tx = null;
  if (Math.abs(d) > 50) showShot(d < 0 ? gi + 1 : gi - 1);
}, { passive: true });

function closeSheet() {
  sheet.hidden = true;
  currentApp = null;
}

$("#close").onclick = closeSheet;
sheet.onclick = (e) => { if (e.target === sheet) closeSheet(); };

document.addEventListener("keydown", (e) => {
  if (!viewer.hidden) {
    if (e.key === "Escape") closeViewer();
    else if (e.key === "ArrowLeft") showShot(gi + 1);
    else if (e.key === "ArrowRight") showShot(gi - 1);
    return;
  }
  if (e.key === "Escape" && !sheet.hidden) closeSheet();
});

buildCategorySelect();
render();
initGlobalStats();