const $ = (s) => document.querySelector(s);
const list = $("#list"), catSelect = $("#catSelect"), sheet = $("#sheet");

/*
 * قيم الفلترة:
 * "all"       => جميع التطبيقات
 * "available" => التطبيقات المتاحة
 * رقم (0..n)  => فهرس التصنيف داخل CATEGORIES
 */
let filterMode = "all", lastFocus = null;

/* منع التكبير والتصغير في الصفحة */
document.addEventListener("gesturestart", (e) => e.preventDefault(), { passive: false });
document.addEventListener("gesturechange", (e) => e.preventDefault(), { passive: false });
document.addEventListener("gestureend", (e) => e.preventDefault(), { passive: false });
document.addEventListener("touchmove", (e) => {
  if (e.touches && e.touches.length > 1) e.preventDefault();
}, { passive: false });
document.addEventListener("wheel", (e) => {
  if (e.ctrlKey) e.preventDefault();
}, { passive: false });
document.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && ["+", "-", "=", "0"].includes(e.key)) {
    e.preventDefault();
  }
});

/* التبديل الصريح بين الوضع الفاتح والوضع الداكن (الافتراضي: الفاتح، وليس حسب النظام) */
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
}

$("#theme").onclick = () => {
  const next = normalizeTheme(root.dataset.theme) === "dark" ? "light" : "dark";
  root.dataset.theme = next;
  try { localStorage.setItem("theme", next); } catch (e) {}
  paintTheme();
};
paintTheme();

/* قائمة التصنيفات المنسدلة */
function buildCategorySelect() {
  catSelect.innerHTML = "";

  const optAll = document.createElement("option");
  optAll.value = "all";
  optAll.textContent = "جميع التطبيقات";
  catSelect.appendChild(optAll);

  const optAvail = document.createElement("option");
  optAvail.value = "available";
  optAvail.textContent = "التطبيقات المتاحة";
  catSelect.appendChild(optAvail);

  CATEGORIES.forEach((name, idx) => {
    const opt = document.createElement("option");
    opt.value = String(idx);
    opt.textContent = name;
    catSelect.appendChild(opt);
  });

  catSelect.value = filterMode;
}

catSelect.addEventListener("change", () => {
  filterMode = catSelect.value;
  render();
});

/* القائمة */
function card(a) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "card" + (a.available === false ? " off" : "");
  b.innerHTML = `<img src="Icons/${a.id}.jpg" alt="" loading="lazy"><span></span>`;
  b.lastChild.textContent = a.name;
  if (a.available === false) {
    const t = document.createElement("em");
    t.textContent = "غير متاح";
    b.appendChild(t);
  }
  b.onclick = () => openSheet(a, b);
  return b;
}

function matchesFilter(app) {
  if (filterMode === "all") return true;
  if (filterMode === "available") return app.available !== false;
  return app.cat === Number(filterMode);
}

function render() {
  list.innerHTML = "";
  const shown = APPS.filter(matchesFilter);
  if (!shown.length) {
    list.innerHTML = '<p class="empty">لا توجد تطبيقات مطابقة لهذا الاختيار.</p>';
    return;
  }
  CATEGORIES.forEach((name, i) => {
    const items = shown.filter(a => a.cat === i);
    if (!items.length) return;
    const h = document.createElement("h2");
    h.textContent = name;
    const g = document.createElement("div");
    g.className = "grid";
    items.forEach(a => g.appendChild(card(a)));
    list.append(h, g);
  });
}

/* عرض الوصف مع تلوين السطر الثاني إن وُجد */
function renderDesc(el, rawDesc) {
  el.textContent = "";
  const text = rawDesc || "";
  const breakIndex = text.indexOf("\n");
  if (breakIndex === -1) {
    el.textContent = text;
    return;
  }
  const firstPart = text.slice(0, breakIndex);
  const secondPart = text.slice(breakIndex + 1);

  el.appendChild(document.createTextNode(firstPart));
  if (secondPart) {
    el.appendChild(document.createElement("br"));
    const span = document.createElement("span");
    span.className = "desc-second-line";
    span.textContent = secondPart;
    el.appendChild(span);
  }
}

/* عرض سطر التنبيه المخصص للتطبيق إن وُجد */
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

/* نافذة التفاصيل */
function openSheet(a, from) {
  lastFocus = from;
  $("#sIcon").src = `Icons/${a.id}.jpg`;
  $("#sName").textContent = a.name;
  $("#sCat").textContent = CATEGORIES[a.cat];
  renderDesc($("#sDesc"), a.desc);
  renderNoteLine($("#sNoteLine"), a.noteLine);
  const ins = $("#sInstall"), off = a.available === false;
  ins.classList.toggle("off", off);
  ins.textContent = off ? "غير متاح حالياً" : "تنزيل وتثبيت التطبيق";
  if (off) {
    ins.removeAttribute("href");
    ins.removeAttribute("download");
    ins.setAttribute("aria-disabled", "true");
  } else {
    ins.href = APK_BASE + a.id + ".apk";
    ins.setAttribute("download", "");
    ins.removeAttribute("aria-disabled");
  }
  paintShots(a);
  shotsBox.scrollLeft = 0;
  sheet.hidden = false;
}

/* لقطات الشاشة */
const shotsBox = $("#sShots"), viewer = $("#viewer"), vImg = $("#vImg");
let gallery = [], gi = 0, viewerFrom = null;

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
    b.onclick = () => openViewer(gallery.indexOf(src), b);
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

function openViewer(i, from) {
  if (!gallery.length) return;
  viewerFrom = from;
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