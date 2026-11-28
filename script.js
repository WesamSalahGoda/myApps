const $ = (s) => document.querySelector(s);
const list = $("#list"), chips = $("#chips"), sheet = $("#sheet");
let cat = -1, query = "", lastFocus = null;

/* الوضع الداكن/الفاتح */
const root = document.documentElement;
try { const t = localStorage.getItem("theme"); if (t) root.dataset.theme = t; } catch (e) {}
function paintTheme() { $("#theme").textContent = root.dataset.theme === "dark" ? "☀" : "☾"; }
$("#theme").onclick = () => {
  root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark";
  try { localStorage.setItem("theme", root.dataset.theme); } catch (e) {}
  paintTheme();
};
paintTheme();

/* التصنيفات */
function paintChips() {
  chips.innerHTML = "";
  ["الكل", ...CATEGORIES].forEach((name, i) => {
    const b = document.createElement("button");
    b.textContent = name;
    b.setAttribute("aria-pressed", String(i - 1 === cat));
    b.onclick = () => { cat = i - 1; paintChips(); render(); };
    chips.appendChild(b);
  });
}

/* القائمة */
function card(a) {
  const b = document.createElement("button");
  b.className = "card" + (a.available === false ? " off" : "");
  b.innerHTML = `<img src="Icons/${a.id}.jpg" alt="" loading="lazy"><span></span>`;
  b.lastChild.textContent = a.name;
  if (a.available === false) { const t = document.createElement("em"); t.textContent = "غير متاح"; b.appendChild(t); }
  b.onclick = () => openSheet(a, b);
  return b;
}
function render() {
  list.innerHTML = "";
  const q = query.trim();
  const shown = APPS.filter(a => (cat < 0 || a.cat === cat) && (!q || a.name.includes(q) || a.desc.includes(q)));
  if (!shown.length) { list.innerHTML = '<p class="empty">لا توجد تطبيقات مطابقة لبحثك.</p>'; return; }
  CATEGORIES.forEach((name, i) => {
    const items = shown.filter(a => a.cat === i);
    if (!items.length) return;
    const h = document.createElement("h2"); h.textContent = name;
    const g = document.createElement("div"); g.className = "grid";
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
  ins.textContent = off ? "غير متاح حالياً" : "تثبيت";
  if (off) { ins.removeAttribute("href"); ins.removeAttribute("download"); ins.setAttribute("aria-disabled", "true"); }
  else { ins.href = APK_BASE + a.id + ".apk"; ins.setAttribute("download", ""); ins.removeAttribute("aria-disabled"); }
  sheet.hidden = false;
  $("#close").focus();
}
function closeSheet() { sheet.hidden = true; if (lastFocus) lastFocus.focus(); }
$("#close").onclick = closeSheet;
sheet.onclick = (e) => { if (e.target === sheet) closeSheet(); };
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !sheet.hidden) closeSheet(); });

paintChips();
render();
