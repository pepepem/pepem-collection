// 編集中のデータは IndexedDB、公開版は data.json を読み込む
function db(mode, run) {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open("charselect", 1);
    open.onupgradeneeded = () => open.result.createObjectStore("kv");
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const tx = open.result.transaction("kv", mode);
      const req = run(tx.objectStore("kv"));
      tx.oncomplete = () => { open.result.close(); resolve(req.result); };
      tx.onabort = () => { open.result.close(); reject(tx.error); };
    };
  });
}
const get = key => db("readonly", s => s.get(key));
const put = (key, value) => db("readwrite", s => s.put(value, key));
const defaultSettings = { bg: "#080b10", tint: 22, bgImage: "" };

// nanaのURLだけ許可（それ以外は空文字）
function nanaUrl(v) {
  try {
    const u = new URL(String(v).trim());
    const ok = u.protocol === "https:" && !u.username && !u.password && ["nana-music.com", "www.nana-music.com"].includes(u.hostname);
    return ok ? u.href : "";
  } catch { return ""; }
}

// 形式をそろえる（旧データ・読み込んだJSONの両方に使う）
function clean(data, labels = defaultLabels) {
  if (!Array.isArray(data?.characters)) throw new Error("形式が違います");
  const text = v => typeof v === "string" ? v : "";
  const color = (v, d) => /^#[0-9a-f]{6}$/i.test(v) ? v : d;
  const value = v => Math.min(10, Math.max(0, Number(v) || 0));
  const s = data.settings || {};
  const songOf = o => { const url = nanaUrl(o?.url); return url ? { url, title: text(o.title).slice(0, 80), artist: text(o.artist).slice(0, 60) } : null; };
  return {
    characters: data.characters.map(c => ({ ...(songOf(c.song) && { song: songOf(c.song) }),
      id: text(c.id), name: text(c.name), title: text(c.title), desc: text(c.desc),
      emoji: text(c.emoji), image: text(c.image), color: color(c.color, "#63b8df"),
      stats: (Array.isArray(c.stats?.[0]) ? c.stats : labels.map((l, i) => [l, c.stats?.[i] ?? 5]))
        .slice(0, 8).map(([l, v]) => [text(l), value(v)])
    })),
    settings: { bg: color(s.bg, defaultSettings.bg), tint: Math.min(60, Math.max(0, Number(s.tint ?? 22) || 0)),
      bgImage: /^data:image\/[\w+.-]+;base64,[\w+/=]+$/.test(s.bgImage) ? s.bgImage : "" }
  };
}
async function loadData() {
  const [characters, labels, settings] = await Promise.all([get("characters"), get("labels"), get("settings")]);
  return clean({ characters: characters ?? defaults, settings }, labels ?? defaultLabels);
}
const loadPublished = () => fetch("data.json", { cache: "no-cache" })
  .then(r => r.ok ? r.json().then(d => clean(d)) : null).catch(() => null);

function applySettings(s) {
  const style = document.documentElement.style;
  style.setProperty("--bg", s.bg);
  style.setProperty("--tint", s.tint + "%");
  style.setProperty("--bgimg", s.bgImage ? `url("${s.bgImage}")` : "none");
}

const esc = t => String(t).replace(/[&<>"]/g, m => `&#${m.charCodeAt(0)};`);

// ステータスバー（選択画面）
const bars = c => c.stats.map(([l, v]) =>
  `<div class="bar"><span>${esc(l)}</span><i><b style="width:${v * 10}%;background:${c.color}"></b></i><em>${v}</em></div>`).join("");

// レーダーチャート（詳細画面）。2項目以下はバー表示
function radar(c) {
  const n = c.stats.length;
  if (n < 3) return bars(c);
  const pt = (i, r) => { const a = i / n * Math.PI * 2 - Math.PI / 2; return [160 + Math.cos(a) * r, 120 + Math.sin(a) * r]; };
  const poly = r => c.stats.map((s, i) => pt(i, r(s)).join()).join(" ");
  return `<svg viewBox="0 0 320 240">`
    + [20,40,60,80].map(r => `<polygon points="${poly(() => r)}" fill="none" stroke="#42647c" stroke-width=".8"/>`).join("")
    + `<polygon points="${poly(s => s[1] * 8)}" fill="${c.color}" fill-opacity=".35" stroke="${c.color}" stroke-width="2"/>`
    + c.stats.map(([l, v], i) => { const [x, y] = pt(i, 100); return `<text x="${x}" y="${y}" text-anchor="middle" dominant-baseline="middle" font-size="11" fill="#cfdce8">${esc(l)} ${v}</text>`; }).join("")
    + "</svg>";
}
