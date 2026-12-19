(async () => {
const { characters, settings } = await loadPublished() ?? await loadData().catch(() => clean({ characters: defaults }));
applySettings(settings);
const $ = id => document.getElementById(id);
const stage = $("stage"), n = characters.length;
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const mod = i => ((i % n) + n) % n;
let target = 0, pos = 0, frame = 0, drag = null, busy = false;

function fillPortrait(el, c) {
  el.style.setProperty("--c", c.color || "#63b8df");
  const art = document.createElement("span");
  art.className = "art";
  art.textContent = c.emoji || "？";
  el.replaceChildren(art);
  if (c.image) {
    const img = new Image();
    img.className = "art";
    img.alt = c.name;
    img.onload = () => art.remove(); // 透過画像の後ろに絵文字を残さない
    img.onerror = () => img.remove();
    img.src = c.image;
    el.append(img);
  }
}

const cards = characters.map((c, i) => {
  const card = document.createElement("div");
  card.className = "card";
  card.dataset.i = i;
  const p = document.createElement("div");
  p.className = "portrait";
  fillPortrait(p, c);
  const name = document.createElement("span");
  name.className = "name";
  name.textContent = c.name;
  p.append(name);
  card.append(p);
  stage.append(card);
  return card;
});

// pos（連続値）から各カードを円周上に配置する
function draw() {
  const step = Math.PI * 2 / Math.min(Math.max(n, 3), 8);
  const radius = Math.min(stage.clientWidth * .39, 460);
  cards.forEach((card, i) => {
    let d = mod(i - pos);
    if (d > n / 2) d -= n;
    const a = d * step, depth = (Math.cos(a) + 1) / 2;
    const scale = .28 + .72 * depth ** 3;
    card.style.transform = `translate(-50%,-50%) translate(${Math.sin(a) * radius}px,${-(1 - depth) * stage.clientHeight * .34}px) scale(${scale})`;
    card.style.zIndex = Math.round(depth * 100);
    card.style.filter = `brightness(${.4 + .6 * depth})`;
    // 9体以上は奥側を隠す
    const opacity = n > 8 ? Math.max(0, Math.min(1, 4 - Math.abs(d))) : 1;
    card.style.opacity = opacity;
    card.style.pointerEvents = opacity ? "" : "none";
  });
}

function animate() {
  pos += (target - pos) * (reduced.matches ? 1 : .16);
  if (Math.abs(target - pos) < .002) pos = target;
  draw();
  frame = pos === target ? 0 : requestAnimationFrame(animate);
}

function goTo(t) {
  if (!n) return;
  target = t;
  const c = characters[mod(t)];
  cards.forEach((card, i) => card.classList.toggle("active", i === mod(t)));
  document.documentElement.style.setProperty("--accent", c.color || "#63b8df");
  $("currentName").textContent = c.name;
  $("currentTitle").textContent = c.title || "";
  $("chart").innerHTML = bars(c);
  $("position").textContent = `${mod(t) + 1} / ${n}`;
  if (!frame) frame = requestAnimationFrame(animate);
}
const move = dir => { if (n > 1) goTo(target + dir); };

const hero = $("detailImage"), detail = $("detailScreen"), select = $("selectScreen");
const time = ms => reduced.matches ? 0 : ms;
const ease = "cubic-bezier(.65,0,.25,1)";
let from = "";

async function decide() {
  if (!n || busy) return;
  busy = true;
  pos = target; draw();
  const c = characters[mod(target)], card = cards[mod(target)];
  const r = card.getBoundingClientRect();
  fillPortrait(hero, c);
  $("detailName").textContent = c.name;
  $("detailTitle").textContent = c.title || "";
  $("detailRadar").innerHTML = radar(c);
  $("detailDesc").textContent = c.desc || "";
  const songUrl = c.song && nanaUrl(c.song.url), songBox = $("detailSong");
  songBox.hidden = !songUrl;
  if (songUrl) {
    songBox.href = songUrl;
    $("songTitle").textContent = c.song.title || "テーマソング";
    $("songArtist").textContent = c.song.artist || "";
  }
  detail.hidden = false;
  detail.scrollTop = 0;
  // 選んだカードと同じ縦横比で大きくする
  const h = Math.min(innerHeight * .74, 720, hero.parentElement.clientWidth * r.height / r.width);
  hero.style.height = h + "px";
  hero.style.width = h * r.width / r.height + "px";
  const to = hero.getBoundingClientRect(), k = r.width / to.width;
  hero.style.fontSize = parseFloat(getComputedStyle(card.firstChild).fontSize) / k + "px";
  from = `translate(${r.left - to.left}px,${r.top - to.top}px) scale(${k})`;
  select.classList.add("leaving");
  select.inert = true;
  detail.classList.add("open");
  await hero.animate([{ transform: from }, { transform: "none" }], { duration: time(800), easing: ease }).finished;
  $("back").focus();
  busy = false;
}

async function back() {
  if (busy) return;
  busy = true;
  detail.scrollTop = 0;
  detail.classList.remove("open");
  select.classList.remove("leaving");
  const anim = hero.animate([{ transform: "none" }, { transform: from }], { duration: time(600), easing: ease, fill: "forwards" });
  await anim.finished;
  detail.hidden = true;
  anim.cancel();
  select.inert = false;
  busy = false;
}

// ドラッグ／スワイプで回転、タップで選択（中央なら決定）
stage.onpointerdown = e => {
  if (e.target.closest("button") || !n) return;
  drag = { x: e.clientX, start: pos, moved: false, card: e.target.closest(".card") };
  stage.setPointerCapture(e.pointerId);
};
stage.onpointermove = e => {
  if (!drag) return;
  const dx = e.clientX - drag.x;
  if (Math.abs(dx) > 8) drag.moved = true;
  if (drag.moved && n > 1) { pos = target = drag.start - dx / 160; draw(); }
};
stage.onpointerup = stage.onpointercancel = e => {
  if (!drag) return;
  const { moved, card } = drag;
  drag = null;
  if (moved) return goTo(Math.round(target));
  if (!card || e.type === "pointercancel") return goTo(Math.round(target));
  let d = mod(+card.dataset.i - mod(target));
  if (d > n / 2) d -= n;
  d ? goTo(target + d) : decide();
};

$("prev").onclick = () => move(-1);
$("next").onclick = () => move(1);
$("decide").onclick = decide;
$("back").onclick = back;
addEventListener("resize", draw);
addEventListener("keydown", e => {
  if (!$("detailScreen").hidden) {
    if (e.key === "Escape" || e.key === "Backspace") back();
    return;
  }
  if (e.key === "ArrowLeft") move(-1);
  if (e.key === "ArrowRight") move(1);
  if (e.key === "Enter" && e.target.tagName !== "BUTTON") decide();
});

$("empty").hidden = n > 0;
$("decide").disabled = !n;
$("prev").hidden = $("next").hidden = n < 2;
goTo(0);
addEventListener("pageshow", e => e.persisted && location.reload());
})();
