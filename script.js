const $ = (s) => document.querySelector(s);
const list = $("#list"), chips = $("#chips"), sheet = $("#sheet");
let cat = -1, query = "", lastFocus = null;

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

/* التبديل الصريح بين الوضع الداكن والوضع الأبيض فقط (وليس حسب الجهاز) */
const root = document.documentElement;
function normalizeTheme(val) {
  return val === "light" ? "light" : "dark";
}
try {
  root.dataset.theme = normalizeTheme(localStorage.getItem("theme"));
} catch (e) {
  root.dataset.theme = "dark";
}

function paintTheme() {
  const isDark = normalizeTheme(root.dataset.theme) === "dark";
  $("#theme").innerHTML = isDark
    ? '<span aria-hidden="true">☀</span><span>أبيض</span>'
    : '<span aria-hidden="true">☾</span><span>داكن</span>';
  $("#theme").setAttribute("aria-pressed", String(!isDark));
}

$("#theme").onclick = () => {
  const next = normalizeTheme(root.dataset.theme) === "dark" ? "light" : "dark";
  root.dataset.theme = next;
  try { localStorage.setItem("theme", next); } catch (e) {}
  paintTheme();
};
paintTheme();

/* التصنيفات */
function paintChips() {
  chips.innerHTML = "";
  ["الكل", ...CATEGORIES].forEach((name, i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = name;
    b.setAttribute("aria-pressed", String(i - 1 === cat));
    b.onclick = () => { cat = i - 1; paintChips(); render(); };
    chips.appendChild(b);
  });
}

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

function render() {
  list.innerHTML = "";
  const q = query.trim();
  const shown = APPS.filter(a => (cat < 0 || a.cat === cat) && (!q || a.name.includes(q) || a.desc.includes(q)));
  if (!shown.length) {
    list.innerHTML = '<p class="empty">لا توجد تطبيقات مطابقة لبحثك.</p>';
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
$("#q").oninput = (e) => { query = e.target.value; render(); };

/* نافذة التفاصيل */
function openSheet(a, from) {
  lastFocus = from;
  $("#sIcon").src = `Icons/${a.id}.jpg`;
  $("#sName").textContent = a.name;
  $("#sCat").textContent = CATEGORIES[a.cat];
  $("#sDesc").textContent = a.desc;
  const ins = $("#sInstall"), off = a.available === false;
  ins.classList.toggle("off", off);
  ins.textContent = off ? "غير متاح حالياً" : "تثبيت التطبيق";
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

paintChips();
render();