/* 攻略データベースの画面。data.js（GUIDE）と tips.js（GUIDE_TIPS）を読み、#/… の行き先ごとにページを作る */
(() => {
  "use strict";
  const G = window.GUIDE, TIPS = window.GUIDE_TIPS.filter(t => !t.place), PLACE_TIPS = window.GUIDE_TIPS.filter(t => t.place);
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const main = $("#main");
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fmt = n => Number(n).toLocaleString("ja-JP");
  const by = (list, key) => new Map(list.map(x => [x[key], x]));
  const store = { get(k) { try { return localStorage.getItem("tamerslife-guide-" + k); } catch { return null; } }, set(k, v) { try { localStorage.setItem("tamerslife-guide-" + k, v); } catch { /* 保存できない設定でも読めるようにする */ } } };

  /* ---------- ネタバレの確認 ---------- */
  const gate = $("#gate");
  if (!document.documentElement.classList.contains("agreed")) $("#gate-yes").focus();
  $("#gate-yes").addEventListener("click", () => { store.set("agree", "1"); document.documentElement.classList.add("agreed"); main.focus({ preventScroll: true }); });
  gate.addEventListener("keydown", e => {
    if (e.key !== "Tab") return;
    const items = $$("button, a", gate), last = items.length - 1, i = items.indexOf(document.activeElement);
    if (e.shiftKey && i <= 0) { e.preventDefault(); items[last].focus(); } else if (!e.shiftKey && i === last) { e.preventDefault(); items[0].focus(); }
  });

  /* ---------- 引きやすい形にする ---------- */
  const M = by(G.monsters, "n"), MI = by(G.monsters, "i"), P = by(G.places, "n"), B = by(G.bosses, "n"), Q = by(G.quests, "id"), R = by(G.recipes, "n"), T = by(TIPS, "id"), GEAR = by(G.gear, "n");
  const F = G.families, WEAPONS = ["剣", "つえ", "弓", "むち", "鎌"];
  const RES = ["大弱点", "弱点", "等倍", "耐性", "強耐性", "無効"];
  const FAMILY_MEMBERS = Object.fromEntries(F.map(f => [f, G.monsters.filter(m => m.f[0] === f)]));
  const groupsOf = name => Object.entries(G.groups).filter(([, l]) => l.includes(name)).map(([g]) => g);
  const LOOSE = { "落とし物": "食材になる落とし物", "干物": "好きな干物", "ゆで物": "好きなゆで物" };

  let owned = new Set((store.get("owned") || "").split(",").filter(Boolean).map(Number));
  const setOwned = (id, on) => { on ? owned.add(id) : owned.delete(id); store.set("owned", [...owned].join(",")); };

  /* ---------- リンクと部品 ---------- */
  const enc = encodeURIComponent;
  const href = (k, n) => ({ m: () => `#/m/${M.get(n)?.i}`, i: () => `#/i/${enc(n)}`, p: () => `#/p/${enc(n)}`, b: () => `#/b/${enc(n)}`, q: () => `#/quests/${enc(n)}`, j: () => `#/j/${enc(n)}`, s: () => `#/s/${enc(n)}`, t: () => ({ boss: "#/bosses", requests: "#/quests/daily", hanane: `#/p/${enc("花根の迷宮")}` })[n] || `#/tips/${n}` }[k])();
  const link = (k, n, label) => `<a href="${href(k, n)}">${esc(label || (k === "q" ? `${Q.get(n).s}「${Q.get(n).t}」` : n))}</a>`;
  const rich = text => esc(text).replace(/\[\[(\w):([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_, k, n, l) => link(k, n, l)).replace(/「(<a [^>]*>[^<]*「[^<]*」<\/a>)」/g, "$1");
  const richHtml = text => text.replace(/\[\[(\w):([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_, k, n, l) => link(k, n, l));
  const pic = (m, size = 84, cls = "pic") => `<img class="${cls}" src="monster-icons/monster_${String(m.i).padStart(3, "0")}.webp" width="${size}" height="${size}" alt="" loading="lazy">`;
  const fam = f => `<img class="fam" src="img/fam${F.indexOf(f) + 1}.webp" alt="" width="20" height="20">${f}`;
  const fams = list => list.map(fam).join(" ");
  const ml = (n, label) => { const m = M.get(n); return `<a class="ml" href="#/m/${m.i}">${pic(m, 28, "")}${esc(label || n)}</a>`; };
  const item = (n, c) => (G.items[n] || G.groups[n] || n === "系統のかけら" ? link("i", n) : esc(LOOSE[n] || n)) + (c > 1 ? `×${c}` : "");
  const mats = list => list.map(([n, c]) => item(n, c || 1)).join("・") || "—";
  const ul = (list, cls = "list") => list.length ? `<ul class="${cls}">${list.map(x => `<li>${x}</li>`).join("")}</ul>` : "";
  const table = (head, body, cls = "stack") => `<div class="scroll"><table class="${cls}"><thead><tr>${head.map(h => `<th${/^#/.test(h) ? ' class="num"' : ""}>${h.replace("#", "")}</th>`).join("")}</tr></thead><tbody>${body.map(r => `<tr>${r.map((c, i) => `<td${/^#/.test(head[i]) ? ' class="num"' : ""}${i ? ` data-l="${head[i].replace("#", "")}"` : ""}>${c}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
  const resist = x => `<div class="resist">${[...F, ...G.ailments].map((n, i) => `<div class="r${x[i]}"><b>${n === "デバフ" ? "弱体" : n}</b>${RES[x[i]]}</div>`).join("")}</div>`;
  const options = (list, now) => list.map(([v, l]) => `<option value="${esc(v)}"${String(v) === String(now) ? " selected" : ""}>${esc(l)}</option>`).join("");
  const page = (title, html) => { document.title = `${title}｜テイマーズライフ 攻略データベース`; main.innerHTML = html; };
  const crumb = (h, l) => `<p class="crumb"><a href="#/${h}">${l}</a></p>`;

  /* ---------- 入手の方法 ---------- */
  const CH = G.chapters;
  const lastCh = m => m.w.length ? Math.min(...m.w.map(w => CH.indexOf(w[5]))) : 9;
  const namedOf = new Map(), pairOf = new Map();
  G.named.forEach(([c, a, b]) => { if (!namedOf.has(c)) namedOf.set(c, []); namedOf.get(c).push([a, b]); const k = a + "×" + b; if (!pairOf.has(k)) pairOf.set(k, c); });
  const gridOf = new Map();
  G.table.forEach((row, i) => row.forEach((c, j) => { if (!gridOf.has(c)) gridOf.set(c, []); gridOf.get(c).push([F[i], F[j]]); }));
  /** 1体目 a・2体目 b を、この順で置いたときに生まれる魔物（種族どうし → 片方が系統 → 系統どうし → 早見表） */
  const child = (a, b) => pairOf.get(a.n + "×" + b.n) || pairOf.get(a.n + "×" + b.f[0]) || pairOf.get(a.f[0] + "×" + b.n) || pairOf.get(a.f[0] + "×" + b.f[0]) || G.table[F.indexOf(a.f[0])][F.indexOf(b.f[0])];
  const isTop = m => m.top || (m.from && M.get(m.from).top);
  const ways = m => { const w = []; if (m.w.length) w.push("wild"); if (m.from) w.push("evo"); if (namedOf.has(m.n) || gridOf.has(m.n)) w.push("breed"); if (m.h) w.push("hana"); return w; };
  const WAY = { wild: "野生", evo: "進化", breed: "配合", hana: "花根の迷宮" };
  const tag = w => `<span class="tag ${w}">${WAY[w]}</span>`;
  const wildText = m => { const best = m.w.reduce((a, b) => score(a) <= score(b) ? a : b); return best; };
  const score = w => CH.indexOf(w[5]) * 2 + (w[4] === "よく出る" ? 0 : w[4] === "ふつう" ? .5 : 1.5);

  /** それぞれの魔物を、いちばん楽に手に入れる手間の目安を求める（野生は章とまれさ、進化は元＋1、配合は親2体の和＋1） */
  const cost = new Map(), plan = new Map();
  const baseCost = m => m.w.length ? 1 + score(wildText(m)) : m.h ? 16 + (m.h[0][0] === "出る" ? 0 : m.h[0][0] === "まれ" ? 3 : 9) : Infinity;
  const sources = new Map();
  const isFam = n => F.includes(n);
  /** 材料の書き方（種族か系統）から、その魔物が本当に生まれる、いちばん楽な2体を選ぶ */
  const bestPair = (c, a, b) => {
    const pool = n => isFam(n) ? [...FAMILY_MEMBERS[n]].sort((x, y) => cost.get(x.n) - cost.get(y.n)).slice(0, 14) : [M.get(n)];
    let best = null;
    const B2 = pool(b);
    for (const x of pool(a)) for (const y of B2) { const v = cost.get(x.n) + cost.get(y.n); if (v < (best ? best.v : Infinity) && child(x, y) === c) best = { v, a: x.n, b: y.n }; }
    return best;
  };
  function solve() {
    G.monsters.forEach(m => { cost.set(m.n, baseCost(m)); sources.set(m.n, [...(namedOf.get(m.n) || []), ...(gridOf.get(m.n) || [])]); });
    for (let round = 0, moved = true; moved && round < 30; round++) {
      moved = false;
      for (const m of G.monsters) {
        let v = cost.get(m.n);
        if (m.from) v = Math.min(v, cost.get(m.from) + 1);
        for (const [a, b] of sources.get(m.n)) { const p = bestPair(m.n, a, b); if (p) v = Math.min(v, p.v + 1); }
        if (v < cost.get(m.n)) { cost.set(m.n, v); moved = true; }
      }
    }
  }
  /** チャートで選べる作り方。いちばん楽なものが先頭 */
  function methods(name) {
    if (plan.has(name)) return plan.get(name);
    const m = M.get(name), list = [];
    if (m.w.length) { const w = wildText(m); list.push({ k: "wild", v: baseCost(m), label: `野生で仲間にする（${w[0]}）` }); }
    if (m.from) list.push({ k: "evo", v: cost.get(m.from) + 1, label: `${m.from}から進化`, kids: [m.from] });
    for (const [a, b] of sources.get(name)) { const p = bestPair(name, a, b); if (p) list.push({ k: "breed", v: p.v + 1, label: `${isFam(a) ? a + "の系統" : a} × ${isFam(b) ? b + "の系統" : b}`, kids: [p.a, p.b], any: [isFam(a) && a, isFam(b) && b] }); }
    if (m.h) list.push({ k: "hana", v: m.w.length ? 99 : baseCost(m), label: "花根の迷宮（クリア後）" });
    list.sort((x, y) => x.v - y.v);
    if (m.w.length) list.sort((x, y) => (y.k === "wild") - (x.k === "wild"));
    plan.set(name, list);
    return list;
  }

  /* ---------- ホーム ---------- */
  /** ストアの名前とマーク（1色の物は 24×24 の線、色つきの物は絵の中身。Simple Icons と gilbarbara/logos、どちらも CC0）。並びは表示の順 */
  const STORES = {
    apple: ["App Store", "M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701"],
    google: ["Google Play", '<path fill="#ea4335" d="M119.553 134.916L1.06 259.061a32.14 32.14 0 0 0 47.062 19.071l133.327-75.934z"/><path fill="#fbbc04" d="M239.37 113.814L181.715 80.79l-64.898 56.95l65.162 64.28l57.216-32.67a31.345 31.345 0 0 0 0-55.537z"/><path fill="#4285f4" d="M1.06 23.487A30.6 30.6 0 0 0 0 31.61v219.327a32.3 32.3 0 0 0 1.06 8.124l122.555-120.966z"/><path fill="#34a853" d="m120.436 141.274l61.278-60.483L48.564 4.503A32.85 32.85 0 0 0 32.051 0C17.644-.028 4.978 9.534 1.06 23.399z"/>', "0 0 256 283"],
    steam: ["Steam", id => `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#111d2e"/><stop offset=".4" stop-color="#0a1b48"/><stop offset=".74" stop-color="#144b7e"/><stop offset="1" stop-color="#1387b8"/></linearGradient><circle cx="12" cy="12" r="11.5" fill="#fff"/><path fill="url(#${id})" d="M11.979 0C5.678 0 .511 4.86.022 11.037l6.432 2.658c.545-.371 1.203-.59 1.912-.59.063 0 .125.004.188.006l2.861-4.142V8.91c0-2.495 2.028-4.524 4.524-4.524 2.494 0 4.524 2.031 4.524 4.527s-2.03 4.525-4.524 4.525h-.105l-4.076 2.911c0 .052.004.105.004.159 0 1.875-1.515 3.396-3.39 3.396-1.635 0-3.016-1.173-3.331-2.727L.436 15.27C1.862 20.307 6.486 24 11.979 24c6.627 0 11.999-5.373 11.999-12S18.605 0 11.979 0zM7.54 18.21l-1.473-.61c.262.543.714.999 1.314 1.25 1.297.539 2.793-.076 3.332-1.375.263-.63.264-1.319.005-1.949s-.75-1.121-1.377-1.383c-.624-.26-1.29-.249-1.878-.03l1.523.63c.956.4 1.409 1.5 1.009 2.455-.397.957-1.497 1.41-2.454 1.012H7.54zm11.415-9.303c0-1.662-1.353-3.015-3.015-3.015-1.665 0-3.015 1.353-3.015 3.015 0 1.665 1.35 3.015 3.015 3.015 1.663 0 3.015-1.35 3.015-3.015zm-5.273-.005c0-1.252 1.013-2.266 2.265-2.266 1.249 0 2.266 1.014 2.266 2.266 0 1.251-1.017 2.265-2.266 2.265-1.253 0-2.265-1.014-2.265-2.265z"/>`],
    epic: ["Epic Games Store", "M3.537 0C2.165 0 1.66.506 1.66 1.879V18.44a4.262 4.262 0 00.02.433c.031.3.037.59.316.92.027.033.311.245.311.245.153.075.258.13.43.2l8.335 3.491c.433.199.614.276.928.27h.002c.314.006.495-.071.928-.27l8.335-3.492c.172-.07.277-.124.43-.2 0 0 .284-.211.311-.243.28-.33.285-.621.316-.92a4.261 4.261 0 00.02-.434V1.879c0-1.373-.506-1.88-1.878-1.88zm13.366 3.11h.68c1.138 0 1.688.553 1.688 1.696v1.88h-1.374v-1.8c0-.369-.17-.54-.523-.54h-.235c-.367 0-.537.17-.537.539v5.81c0 .369.17.54.537.54h.262c.353 0 .523-.171.523-.54V8.619h1.373v2.143c0 1.144-.562 1.71-1.7 1.71h-.694c-1.138 0-1.7-.566-1.7-1.71V4.82c0-1.144.562-1.709 1.7-1.709zm-12.186.08h3.114v1.274H6.117v2.603h1.648v1.275H6.117v2.774h1.74v1.275h-3.14zm3.816 0h2.198c1.138 0 1.7.564 1.7 1.708v2.445c0 1.144-.562 1.71-1.7 1.71h-.799v3.338h-1.4zm4.53 0h1.4v9.201h-1.4zm-3.13 1.235v3.392h.575c.354 0 .523-.171.523-.54V4.965c0-.368-.17-.54-.523-.54zm-3.74 10.147a1.708 1.708 0 01.591.108 1.745 1.745 0 01.49.299l-.452.546a1.247 1.247 0 00-.308-.195.91.91 0 00-.363-.068.658.658 0 00-.28.06.703.703 0 00-.224.163.783.783 0 00-.151.243.799.799 0 00-.056.299v.008a.852.852 0 00.056.31.7.7 0 00.157.245.736.736 0 00.238.16.774.774 0 00.303.058.79.79 0 00.445-.116v-.339h-.548v-.565H7.37v1.255a2.019 2.019 0 01-.524.307 1.789 1.789 0 01-.683.123 1.642 1.642 0 01-.602-.107 1.46 1.46 0 01-.478-.3 1.371 1.371 0 01-.318-.455 1.438 1.438 0 01-.115-.58v-.008a1.426 1.426 0 01.113-.57 1.449 1.449 0 01.312-.46 1.418 1.418 0 01.474-.309 1.58 1.58 0 01.598-.111 1.708 1.708 0 01.045 0zm11.963.008a2.006 2.006 0 01.612.094 1.61 1.61 0 01.507.277l-.386.546a1.562 1.562 0 00-.39-.205 1.178 1.178 0 00-.388-.07.347.347 0 00-.208.052.154.154 0 00-.07.127v.008a.158.158 0 00.022.084.198.198 0 00.076.066.831.831 0 00.147.06c.062.02.14.04.236.061a3.389 3.389 0 01.43.122 1.292 1.292 0 01.328.17.678.678 0 01.207.24.739.739 0 01.071.337v.008a.865.865 0 01-.081.382.82.82 0 01-.229.285 1.032 1.032 0 01-.353.18 1.606 1.606 0 01-.46.061 2.16 2.16 0 01-.71-.116 1.718 1.718 0 01-.593-.346l.43-.514c.277.223.578.335.9.335a.457.457 0 00.236-.05.157.157 0 00.082-.142v-.008a.15.15 0 00-.02-.077.204.204 0 00-.073-.066.753.753 0 00-.143-.062 2.45 2.45 0 00-.233-.062 5.036 5.036 0 01-.413-.113 1.26 1.26 0 01-.331-.16.72.72 0 01-.222-.243.73.73 0 01-.082-.36v-.008a.863.863 0 01.074-.359.794.794 0 01.214-.283 1.007 1.007 0 01.34-.185 1.423 1.423 0 01.448-.066 2.006 2.006 0 01.025 0zm-9.358.025h.742l1.183 2.81h-.825l-.203-.499H8.623l-.198.498h-.81zm2.197.02h.814l.663 1.08.663-1.08h.814v2.79h-.766v-1.602l-.711 1.091h-.016l-.707-1.083v1.593h-.754zm3.469 0h2.235v.658h-1.473v.422h1.334v.61h-1.334v.442h1.493v.658h-2.255zm-5.3.897l-.315.793h.624zm-1.145 5.19h8.014l-4.09 1.348z"],
  };
  const dateText = d => { const [y, m, day] = d.split("-").map(Number); return `<time datetime="${d}">${y}年${m}月${day}日</time>`; };
  let markCount = 0;
  const storeMark = (k, label) => { const [name, x, box = "0 0 24 24"] = STORES[k]; return `<svg class="store" viewBox="${box}" ${label ? `role="img" aria-label="${name}で配信中"` : 'aria-hidden="true"'}>${typeof x === "function" ? x("mark" + ++markCount) : x[0] === "<" ? x : `<path d="${x}"/>`}</svg>`; };
  function update(u, i) {
    const on = Object.keys(STORES).filter(k => k in u.s);
    return `<details${i || innerWidth <= 640 ? "" : " open"}><summary><b>Ver. ${u.v}</b><span class="small">${dateText(u.d)}掲載</span><span class="stores">${on.filter(k => u.s[k]).map(k => storeMark(k, true)).join("")}</span></summary>${ul(u.l)}<h3>配信日</h3><dl class="released">${on.map(k => `<div${u.s[k] ? "" : ' class="wait"'}><dt>${storeMark(k)}${STORES[k][0]}</dt><dd>${u.s[k] ? dateText(u.s[k]) : "配信待ち"}</dd></div>`).join("")}</dl></details>`;
  }
  const TABS = [["", "ホーム"], ["monsters", "魔物"], ["skills", "技"], ["breed", "配合"], ["places", "マップ"], ["tips/jobs", "主人公"], ["items", "アイテム"], ["recipes", "レシピ"], ["bosses", "ボス"], ["quests", "縁の頼み"], ["tips", "TIPS"]];
  function home() {
    const n = owned.size, icon = (x) => `<img src="${x}" alt="" loading="lazy">`, mi = i => `monster-icons/monster_${String(i).padStart(3, "0")}.webp`;
    const tile = ([h, t, x]) => `<a href="#/${h}">${icon(x)}<b>${t}</b></a>`, boss = n => `img/boss/${n}.webp`;
    const tip = (id, x) => [`tips/${id}`, T.get(id).t, x];
    const MENU = [
      ["魔物", [["monsters", "魔物一覧", mi(1)], ["skills", "技一覧", mi(97)], ["breed", "配合チャート", mi(291)], ["breed/table", "系統配合表", mi(61)]]],
      ["マップ・ボス", [["places", "マップ一覧", boss("ハナウララ")], ["bosses", "ボス一覧", boss("カカシオー")]]],
      ["主人公", [tip("jobs", "img/job/流れ者.webp"), ["gear", "最強装備", boss("ツクモヨロイ")], tip("forge", mi(200))]],
      ["アイテム・レシピ", [["items", "アイテム一覧", mi(150)], ["recipes", "レシピ一覧", mi(120)]]],
      ["TIPS", [["start", boss("ライウンガ")], ["catch", mi(5)], ["breed", mi(21)], ["level", mi(30)], ["money", mi(110)], ["farm", mi(45)], ["build", mi(75)]].map(x => tip(...x))],
      ["頼みごと・行事", [["quests", "縁の頼み一覧", mi(90)], tip("events", mi(135)), tip("dex", mi(210))]],
      ["クリア後", [[`p/${enc("花根の迷宮")}`, "花根の迷宮", mi(250)], tip("trial", boss("ハクロウガ"))]],
    ];
    page("ホーム", `<section class="hero"><h1>攻略データベース</h1><p>検索欄に言葉を入れると、その言葉を含むページを探せます。</p></section>
<h2>アップデート情報</h2><div class="card updates">${window.GUIDE_UPDATES.map(update).join("")}</div>
${MENU.map(([h, l]) => `<h2>${h}</h2><nav class="menu" aria-label="${h}">${l.map(tile).join("")}</nav>`).join("")}
<h2>図鑑の達成状況</h2><div class="card"><p><b class="num">${n}</b> / 300種</p><div class="progress"><i style="width:${n / 3}%"></i></div>
<p class="small">魔物一覧でチェックを付けた数です。</p><p class="more chips"><a href="#/monsters?have=no">未入手の魔物</a></p></div>`);
  }

  /* ---------- 魔物一覧 ---------- */
  const writeQuery = (base, q) => { const s = Object.entries(q).filter(([, v]) => v !== "" && v != null).map(([k, v]) => `${k}=${enc(v)}`).join("&"); history.replaceState(history.state, "", `#/${base}${s ? "?" + s : ""}`); };
  const filterBar = fields => `<div class="filters">${fields.map(([k, l, opts, now]) => `<label>${l}${opts ? `<select data-k="${k}">${options(opts, now)}</select>` : `<input type="search" data-k="${k}" value="${esc(now || "")}" autocomplete="off">`}</label>`).join("")}</div>`;
  const bindFilters = (base, q, draw) => { $$("[data-k]", main).forEach(el => el.addEventListener("input", () => { q[el.dataset.k] = el.value; writeQuery(base, q); draw(); })); draw(); };
  const kana = s => String(s).toLowerCase().replace(/[ぁ-ゖ]/g, c => String.fromCharCode(c.charCodeAt(0) + 96)).replace(/\s/g, "");
  const allSkills = m => [...m.sk, ...(m.from ? M.get(m.from).sk : []), ...(G.familySkills[m.f[0]] || [])];
  const mcard = (m, extra) => `<div class="mcard${owned.has(m.i) ? " have" : ""}"><a href="#/m/${m.i}"><span class="no">${m.i}</span>${pic(m)}<b>${m.n}</b><span class="meta">${fams(m.f)}</span><span class="meta">${extra || ways(m).filter(w => w !== "hana" || !m.w.length).map(tag).join(" ")}</span></a><label class="have-box"><input type="checkbox" data-own="${m.i}"${owned.has(m.i) ? " checked" : ""} aria-label="${m.n}を仲間にした"></label></div>`;
  function monsters(q) {
    page("魔物一覧", `<h1>魔物一覧</h1><p class="lead">魔物を選ぶと、入手方法や進化条件、能力が分かります。仲間にした魔物は右上の四角にチェックを付けて記録できます。覚えさせたい技が決まっているときは<a href="#/skills">技一覧</a>が便利です。</p>${filterBar([
      ["q", "名前", null, q.q], ["f", "系統", [["", "すべて"], ...F.map(f => [f, f])], q.f], ["way", "入手方法", [["", "すべて"], ["wild", "野生で出現"], ["evo", "進化"], ["breed", "配合"], ["only", "配合のみ"], ["hana", "花根の迷宮（クリア後）"]], q.way],
      ["ch", "野生で出る章", [["", "すべて"], ...CH.slice(0, 6).map(c => [c, c])], q.ch], ["have", "仲間にしたか", [["", "すべて"], ["no", "まだ"], ["yes", "仲間にした"]], q.have],
      ["sort", "並べ替え", [["", "図鑑の番号順"], ...G.stats.map((s, i) => [i, s + "が高い順"])], q.sort], ["role", "役割", [["", "すべて"], ["heal", "回復の技を覚える"], ["phys", "物理が得意"], ["magic", "呪文が得意"], ["wall", "守りが高い"]], q.role], ["skill", "覚える技の名前・効果", null, q.skill]])}<p class="count" id="count" aria-live="polite"></p><div class="mgrid" id="list"></div>`);
    bindFilters("monsters", q, () => {
      const key = kana(q.q || ""), sk = kana(q.skill || ""), s = m => m.s, rank = i => [...G.monsters].sort((a, b) => b.s[i] - a.s[i]).slice(0, 75);
      const roleSet = { phys: 2, magic: 4, wall: 3 }[q.role] !== undefined ? new Set(rank({ phys: 2, magic: 4, wall: 3 }[q.role])) : null;
      let list = G.monsters.filter(m => (!key || kana(m.n).includes(key)) && (!q.f || m.f.includes(q.f)) && (!q.have || (q.have === "yes") === owned.has(m.i)) && (!q.ch || m.w.some(w => w[5] === q.ch))
        && (!q.way || (q.way === "only" ? !m.w.length && !m.from && !m.h : ways(m).includes(q.way))) && (!roleSet || roleSet.has(m)) && (q.role !== "heal" || allSkills(m).some(x => G.skills[x]?.[1] === "回復")) && (!sk || allSkills(m).some(x => kana(x + G.skills[x][1] + G.skills[x][5]).includes(sk))));
      const sort = q.sort === undefined || q.sort === "" ? (q.role ? { heal: 5, phys: 2, magic: 4, wall: 3 }[q.role] : -1) : +q.sort;
      if (sort >= 0) list = [...list].sort((a, b) => s(b)[sort] - s(a)[sort]);
      $("#count").textContent = `${list.length}種${sort >= 0 ? `（${G.stats[sort]}はLv 99の値）` : ""}`;
      $("#list").innerHTML = list.map(m => mcard(m, sort >= 0 ? `${G.stats[sort]} ${fmt(m.s[sort])}` : "")).join("") || "<p>条件に合う魔物が見つかりません。</p>";
    });
  }
  const maxStat = G.stats.map((_, i) => Math.max(...G.monsters.map(m => m.s[i])));
  const sorted = G.stats.map((_, i) => G.monsters.map(m => m.s[i]).sort((a, b) => b - a));
  const skillTable = names => table(["技", "系統", "対象", "#威力", "#MP", "効果"], names.filter(n => G.skills[n]).map(n => { const s = G.skills[n]; return [`<b>${link("s", n)}</b>`, s[0] ? fam(s[0]) : "—", `${s[1]}・${s[2]}`, s[3] || "—", s[4], esc(s[5])]; }));
  function monster(id) {
    const m = MI.get(+id); if (!m) return home();
    const evos = G.monsters.filter(x => x.from === m.n), w = ways(m), used = G.named.filter(r => r[1] === m.n || r[2] === m.n);
    const where = m.w.length ? `<div class="card way"><h3>${tag("wild")}野生で仲間にする</h3>${table(["場所", "階", "Lv", "出やすさ"], [...m.w].sort((a, b) => score(a) - score(b)).map(x => [link("p", x[0]), x[1] === "野原" ? "—" : x[1], x[2] === x[3] ? x[2] : `${x[2]}〜${x[3]}`, x[4]]))}</div>` : "";
    const evo = m.from ? `<div class="card way"><h3>${tag("evo")}${ml(m.from)}から進化</h3>${evoHtml(m.ev)}</div>` : "";
    const famRows = (sources.get(m.n) || []);
    const breedHtml = famRows.length ? `<div class="card way"><h3>${tag("breed")}配合で生まれる</h3>${ul(famRows.map(([a, b]) => { const p = bestPair(m.n, a, b); return `${mat(a)} × ${mat(b)}${p && (isFam(a) || isFam(b)) ? `<br><span class="small">例: </span>${ml(p.a)} × ${ml(p.b)}` : ""}`; }))}<p class="more"><a class="button-primary" href="#/breed/${m.i}">配合チャートを見る</a></p></div>` : "";
    const hana = m.h ? `<div class="card way"><h3>${tag("hana")}クリア後</h3>${ul(m.h.map(([g, cs]) => `${link("p", "花根の迷宮")}: ${cs.length > 6 ? "2色が混ざった花" : cs.map(c => `${[...c].map(fam).join(" × ")}の色の花`).join("、")}${g === "出る" ? "" : `（${g}）`}`))}</div>` : "";
    page(m.n, `${crumb("monsters", "魔物一覧")}<div class="mhead">${pic(m, 150)}<div><h1>${m.n}</h1><p class="facts"><span>No. ${m.i}</span><span>${fams(m.f)}の系統</span><span>大きさ ${m.sz}</span><span>成長 ${m.gr}</span></p><p class="quote">${esc(m.t)}</p>
<label class="have-line"><input type="checkbox" data-own="${m.i}"${owned.has(m.i) ? " checked" : ""}>仲間にした</label></div></div>
<h2>入手方法</h2>${where}${evo}${breedHtml}${hana}
${evos.length ? `<h2>進化先</h2>${evos.map(e => `<div class="card way"><h3>${ml(e.n)}に進化</h3>${evoHtml(e.ev)}</div>`).join("")}` : ""}
<div class="cols two"><section><h2>能力（Lv 99）</h2><div class="card">${G.stats.map((s, i) => `<div class="stat"><span>${s}</span><span class="track"><i style="width:${m.s[i] / maxStat[i] * 100}%"></i></span><b>${fmt(m.s[i])}</b><small>${sorted[i].indexOf(m.s[i]) + 1}位</small></div>`).join("")}<p class="small more">棒の長さは300種の中で最も高い魔物と比べた割合です。配合で受け継いだ能力や、料理で上げた能力は含みません。</p></div></section>
<section><h2>弱点と耐性</h2><div class="card">${resist(m.x)}</div></section></div>
<h2>好物・落とし物・持ち場</h2><div class="card">${ul([`好物: ${item(m.fav)}（食べさせると疲れも取れる）`, `落とし物: ${item(m.d)}`, `珍しい落とし物: ${item(m.rd)}${G.items[m.rd]?.u ? `<br><span class="small">${rich(G.items[m.rd].u)}</span>` : ""}`, m.jobs.length ? `得意な持ち場: ${[...m.jobs].sort((a, b) => b[1] - a[1]).map(([n, c]) => `${n}<span aria-label="${c}つ星">${"★".repeat(c)}</span>`).join("・")}` : ""].filter(Boolean))}</div>
<h2>覚える技</h2>${m.sk.length ? skillTable(m.sk) : `<p>この魔物だけが覚える技はありません。</p>`}${m.from && M.get(m.from).sk.length ? `<h3>進化前の${m.from}が覚える技</h3>${skillTable(M.get(m.from).sk)}` : ""}<details class="more"><summary>${m.f[0]}の系統に共通の技（スキルボードの系統のエリアで覚える）</summary>${skillTable(G.familySkills[m.f[0]])}</details>
<h2>使用する配合</h2>${used.length ? ul(used.map(([c, a, b]) => `${mat(a)} × ${mat(b)} → ${ml(c)}`)) : ""}<p class="small more">ここにない組み合わせは${m.f[0]}の系統として配合します。生まれる魔物は<a href="#/breed/table">系統配合表</a>で確認できます。</p>`);
  }
  const mat = n => isFam(n) ? `<span class="ml">${fam(n)}の系統ならどれでも</span>` : ml(n);
  function evoHtml(e) {
    let out = `<p><b>Lv ${e.lv}以上</b>で、${rich(e.t)}</p>`;
    const r = e.i && R.get(e.i);
    if (r) out += `<div class="more">${ul([`${item(e.i)}のレシピ: ${rich(r.h)}`, `材料: ${mats(r.m)}`, ...r.m.map(([n]) => `${item(n)}の入手先: ${shortHow(n)}`)])}</div>`;
    return out;
  }
  const shortHow = n => { const h = G.items[n]?.h; if (!h) return G.groups[n] ? `${G.groups[n].map(x => item(x)).join("・")}のうちどれか` : esc(LOOSE[n] ? "どれでもよい" : "—"); return h.slice(0, 3).map(rich).join(" ／ ") + (h.length > 3 ? ` ほか${h.length - 3}件` : ""); };

  /* ---------- 技 ---------- */
  /** 技ごとに、覚える魔物（own）・共通で覚える系統（fam）・どの魔物も覚える（all）・主人公の職業（jobs）をまとめる */
  const SK = new Map(Object.entries(G.skills).map(([n, s]) => [n, { n, f: s[0], k: s[1], t: s[2], p: s[3], mp: s[4], d: s[5], own: [], fam: "", jobs: [] }]));
  G.monsters.forEach(m => m.sk.forEach(s => SK.get(s).own.push(m)));
  F.forEach(f => G.familySkills[f].forEach(s => { SK.get(s).fam = f; }));
  SK.forEach(s => { s.all = !s.own.length && !s.fam; });
  G.jobs.forEach(j => j.sk.forEach(([lv, n, k, f, tg, p, mp, d]) => { if (!SK.has(n)) SK.set(n, { n, f, k, t: tg, p, mp, d, own: [], fam: "", jobs: [] }); SK.get(n).jobs.push([j.n, lv]); }));
  const USE = [["", "すべて"], ["heal", "HP回復"], ["cure", "状態異常の治療"], ["revive", "復活"], ["物理", "物理攻撃"], ["呪文", "呪文攻撃"], ["ブレス", "ブレス攻撃"], ["バフ", "能力強化"], ["デバフ", "敵の弱体"], ["状態異常", "状態異常"], ["そのほか", "そのほか"]];
  const useOf = (s, u) => !u || (u === "heal" ? s.k === "回復" && (s.p > 0 || /HPを/.test(s.d)) && !/^.*倒れた仲間に呼びかけ|祈りをささげ/.test(s.d) : u === "cure" ? s.k === "回復" && /治|目を覚まさせ|眠りから覚まし/.test(s.d) : u === "revive" ? /復活/.test(s.d) : s.k === u);
  const early = s => s.own.length ? Math.min(...s.own.map(m => cost.get(m.n))) : s.jobs.length ? s.jobs[0][1] : 0;
  /** その魔物を手に入れる、いちばん楽な方法を短く書く */
  const getText = m => { const o = [...methods(m.n)].sort((a, b) => a.v - b.v)[0]; if (!o) return ""; if (o.k === "wild") { const w = wildText(m); return `${tag("wild")} ${link("p", w[0])}（${w[5]}）`; } if (o.k === "evo") return `${tag("evo")} ${ml(m.from)}から`; if (o.k === "hana") return `${tag("hana")} クリア後`; return `${tag("breed")} ${o.kids.map((k, i) => o.any[i] ? `${fam(o.any[i])}の系統` : ml(k)).join(" × ")}`; };
  const learner = s => s.own.length ? s.own.map(m => `${ml(m.n)}<br><span class="small">${getText(m)}</span>`).join("<br>") : s.fam ? `${fam(s.fam)}の系統の魔物すべて` : s.all && !s.jobs.length ? "すべての魔物" : s.jobs.map(([j, lv]) => `${link("j", j)}（Lv ${lv}）`).join("・");
  function skills(q) {
    page("技一覧", `<h1>技一覧</h1><p class="lead">技の効果と、その技を覚える魔物・職業をまとめました。技を選ぶと、覚える魔物の入手方法やほかの魔物に引き継ぐ方法が分かります。</p>
<div class="chips" role="group" aria-label="技の種類">${USE.map(([v, l]) => `<button type="button" data-use="${v}" aria-pressed="${v === (q.u || "")}">${l}</button>`).join("")}</div>${filterBar([
      ["q", "技の名前・効果・魔物", null, q.q], ["f", "技の系統", [["", "すべて"], ...F.map(f => [f, f]), ["none", "系統なし"]], q.f], ["t", "対象", [["", "すべて"], ["全体", "全体"], ["1", "1体"], ["自分", "自分"], ["ランダム", "ランダム"]], q.t],
      ["who", "覚えるのは", [["", "魔物"], ["hero", "主人公"], ["all", "すべて"]], q.who], ["sort", "並べ替え", [["", "魔物が手に入りやすい順"], ["p", "威力・回復量が高い順"], ["mp", "消費MPが少ない順"]], q.sort]])}<p class="count" id="count" aria-live="polite"></p><div id="list"></div>`);
    const draw = () => {
      const key = kana(q.q || "");
      const list = [...SK.values()].filter(s => useOf(s, q.u) && (!q.f || (q.f === "none" ? !s.f : s.f === q.f)) && (!q.t || s.t.includes(q.t)) && (q.who === "all" || (q.who === "hero") === s.jobs.length > 0) && (!key || kana(s.n + s.d + s.k + s.own.map(m => m.n).join()).includes(key)))
        .sort((a, b) => (q.sort === "p" ? b.p - a.p : q.sort === "mp" ? a.mp - b.mp : 0) || early(a) - early(b));
      $("#count").textContent = `${list.length}件`;
      $("#list").innerHTML = list.length ? table(["技", q.who === "hero" ? "覚える職業" : "覚える魔物", "効果", "対象", "#威力", "#MP"], list.map(s => [`<b>${link("s", s.n)}</b>${s.f ? `<br><span class="small">${fam(s.f)}</span>` : ""}`, learner(s), esc(s.d), `${s.k}・${s.t}`, s.p || "—", s.mp])) : "<p>条件に合う技が見つかりません。</p>";
    };
    $$("[data-use]", main).forEach(b => b.addEventListener("click", () => { q.u = b.dataset.use; writeQuery("skills", q); $$("[data-use]", main).forEach(x => x.setAttribute("aria-pressed", x === b)); draw(); }));
    bindFilters("skills", q, draw);
  }
  function skill(n) {
    const s = SK.get(n); if (!s) return skills({});
    const evos = s.own.flatMap(m => G.monsters.filter(e => e.from === m.n)), same = [...SK.values()].filter(x => x !== s && x.k === s.k && x.t === s.t && !x.jobs.length === !s.jobs.length && (s.k === "回復" || x.f === s.f)).sort((a, b) => early(a) - early(b));
    const way = m => `<div class="card way"><h3>${ml(m.n)}</h3><p>${getText(m)}</p><p class="more chips"><a href="#/m/${m.i}">入手方法の詳細</a>${sources.get(m.n).length || m.from ? `<a href="#/breed/${m.i}">配合チャート</a>` : ""}</p></div>`;
    const kids = s.own.map(m => { const l = G.named.filter(r => r[1] === m.n || r[2] === m.n), a = F.indexOf(m.f[0]);
      return `<h3>${m.n}を材料にする配合</h3>${l.length ? ul(l.map(([c, x, y]) => `${mat(x)} × ${mat(y)} → ${ml(c)}`)) : ""}<details class="more"><summary>そのほかの相手と配合したとき</summary>${table(["もう1体の系統", "1体目が" + m.n, "2体目が" + m.n], F.map((f, i) => [fam(f), ml(G.table[a][i]), ml(G.table[i][a])]))}</details>`; }).join("");
    page(n, `${crumb("skills", "技一覧")}<h1>${n}</h1><p class="facts"><span>${s.k}</span><span>${s.f ? fam(s.f) + "の系統" : "系統なし"}</span><span>対象 ${s.t}</span>${s.p ? `<span>${s.k === "回復" ? "回復の強さ" : "威力"} ${fmt(s.p)}</span>` : ""}<span>MP ${s.mp}</span></p><div class="card" style="margin-top:14px"><p>${esc(s.d)}</p></div>
${s.jobs.length ? `<h2>覚える職業</h2><div class="card">${ul(s.jobs.map(([j, lv]) => `${link("j", j)}: Lv ${lv}`))}<p class="small">一度覚えた技はほかの職業に変えても使えます。</p></div>` : `<h2>覚える魔物</h2>${s.own.length ? s.own.map(way).join("") + (evos.length ? `<p>進化した${evos.map(e => ml(e.n)).join("・")}も覚えられます。</p>` : "") : `<div class="card"><p>${s.fam ? `${fam(s.fam)}の系統の魔物なら、どれでも覚えられます。系統を2つ持つ魔物は先に書かれているほうの系統として扱います。` : "どの魔物も覚えられます。"}技のパネルはスキルボードの${s.fam ? "系統のエリア" : "中央のエリア"}にあります。</p>${s.fam ? `<p class="more chips"><a href="#/monsters?f=${enc(s.fam)}">${s.fam}の系統の魔物</a></p>` : ""}</div>`}`}
${s.own.length ? `<h2>ほかの魔物に引き継ぐ方法</h2><div class="card"><ol class="steps"><li>${s.own.map(m => ml(m.n)).join("か")}を仲間にします。</li><li>この技を覚えさせたい魔物と配合します。配合は夏の章をクリアするとできるようになります。</li><li>生まれる魔物の候補から、覚えさせたい魔物と同じ種族を選びます。種族はそのままで、この技も覚えられるようになります。親が進化した魔物なら、候補には進化前の種族が出ます。配合でしか生まれない特別な魔物は、親と同じ種族としては選べません。</li><li>生まれた魔物を育て、スキルボードで「${n}」のパネルを開けます。</li></ol><p class="small">この技は生まれた魔物の子や孫にも引き継げます。詳しくは${link("t", "breed", "配合・進化の仕様")}をご覧ください。</p></div>${kids}` : ""}
${same.length ? `<h2>似た技</h2>${table(["技", s.jobs.length ? "覚える職業" : "覚える魔物", "効果", "#威力", "#MP"], same.slice(0, 12).map(x => [`<b>${link("s", x.n)}</b>`, learner(x), esc(x.d), x.p || "—", x.mp]))}` : ""}`);
  }

  /* ---------- 配合チャート ---------- */
  let chosen = {}, chartGoal = 0;
  const breedTabs = now => `<div class="chips" style="margin:10px 0 16px">${[["breed", "配合チャート"], ["breed/table", "系統配合表"], ["tips/breed", "配合・進化の仕様"]].map(([h, l]) => `<a href="#/${h}"${now === h ? ' aria-current="page"' : ""}>${l}</a>`).join("")}</div>`;
  function breed(q) {
    page("配合チャート", `<h1>配合チャート</h1><p class="lead">作りたい魔物を選ぶと、必要な組み合わせを、野生で仲間にできる魔物までさかのぼって確認できます。</p>${breedTabs("breed")}${filterBar([["q", "作りたい魔物の名前", null, q.q], ["f", "系統", [["", "すべて"], ...F.map(f => [f, f])], q.f], ["g", "魔物の種類", [["top", "配合限定の魔物とその進化"], ["nowild", "野生では出ない魔物"], ["all", "すべて"]], q.g || "top"]])}<p class="count" id="count" aria-live="polite"></p><div class="mgrid" id="list"></div>`);
    bindFilters("breed", q, () => {
      const key = kana(q.q || ""), g = q.g || "top";
      const list = G.monsters.filter(m => (key || g === "all" || (g === "top" ? isTop(m) : !m.w.length)) && (!q.f || m.f.includes(q.f)) && (!key || kana(m.n).includes(key)));
      $("#count").textContent = `${list.length}種`;
      $("#list").innerHTML = list.map(m => mcard(m).replace(`#/m/${m.i}"`, `#/breed/${m.i}"`)).join("") || "<p>条件に合う魔物が見つかりません。</p>";
    });
  }
  /** チャートに出てくる魔物の技。親の技は、子もスキルボードで覚えられる */
  const heir = kin => { const l = [...kin].flatMap(n => M.get(n).sk.map(s => [s, n])).sort((a, b) => (SK.get(b[0]).k === "回復") - (SK.get(a[0]).k === "回復"));
    return l.length ? `<details class="more"><summary>この作り方で覚えられる技（${l.length}）</summary><p class="small">材料にした魔物の技も生まれた魔物のスキルボードで覚えられます。材料を別の魔物に替えると、覚えられる技も変わります。</p>${table(["技", "もとの魔物", "種類", "効果"], l.map(([s, n]) => [`<b>${link("s", s)}</b>`, ml(n), SK.get(s).k, esc(SK.get(s).d)]))}</details>` : ""; };
  function chart(id) {
    const m = MI.get(+id); if (!m) return breed({});
    if (chartGoal !== m.i) { chosen = {}; chartGoal = m.i; }
    const need = new Map(), kin = new Set(); let breeds = 0, evos = 0;
    const node = (name, path, anyFam, trail) => {
      const x = M.get(name), list = methods(name).filter(o => !o.kids || !o.kids.some(k => trail.includes(k))), i = Math.min(chosen[path] || 0, list.length - 1), o = list[i];
      if (!o) return `<div class="node">${pic(x, 46, "")}<div class="nm">${link("m", name)}</div></div>`;
      kin.add(name); if (x.from) kin.add(x.from); if (o.k === "breed") breeds++; if (o.k === "evo") evos++;
      if (!o.kids) need.set(name, (need.get(name) || 0) + 1);
      let how = "";
      if (o.k === "wild") { const w = wildText(x); how = `${link("p", w[0])}${w[1] === "野原" ? "" : " " + w[1]}・Lv ${w[2] === w[3] ? w[2] : `${w[2]}〜${w[3]}`}・${w[4]}`; }
      if (o.k === "evo") how = `Lv ${x.ev.lv}以上で、${rich(x.ev.t)}`;
      if (o.k === "hana") how = `クリア後、${x.h[0][1].slice(0, 2).join("か")}の色の花で${link("p", "花根の迷宮")}へ`;
      if (o.k === "breed") how = "下の2体を、どちらもLv 20以上に育てて配合";
      const pick = list.length > 1 ? `<select data-path="${path}" aria-label="${name}の入手方法">${list.map((y, n) => `<option value="${n}"${n === i ? " selected" : ""}>${WAY[y.k]}: ${esc(y.label)}</option>`).join("")}</select>` : "";
      const kids = o.kids ? `<ul>${o.kids.map((k, n) => `<li>${node(k, path + "." + i + "_" + n, o.any && o.any[n], [...trail, name])}</li>`).join("")}</ul>` : "";
      return `<div class="node${path === "0" ? " goal" : ""}">${pic(x, 46, "")}<div class="nm">${link("m", name)}${tag(o.k)}${anyFam ? `<span class="any">${anyFam}の系統ならどれでもOK</span>` : ""}</div><div class="how">${how}${pick ? "<br>" + pick : ""}</div></div>${kids}`;
    };
    const tree = node(m.n, "0", null, []);
    page(`${m.n}の配合チャート`, `${crumb("breed", "配合チャート")}<h1>${m.n}の配合チャート</h1><p class="lead">手間の少ない作り方を表示しています。選択欄がある魔物は、別の入手方法に切り替えられます。</p>
<div class="card"><p><b>配合 ${breeds}回・進化 ${evos}回</b></p><p>最初に用意する魔物: <span class="mlist">${[...need].map(([n, c]) => ml(n) + (c > 1 ? `×${c}` : "")).join(" ")}</span></p></div><div class="chart more">${tree}</div>${heir(kin)}
<p class="small">「どれでもOK」と表示された魔物は、同じ系統の別の魔物でも代わりになります。ただし、特定の組み合わせに当てはまる2体だと、別の魔物が生まれます。</p><p class="more chips"><a href="#/m/${m.i}">${m.n}の詳細</a></p>`);
    $$("[data-path]", main).forEach(el => el.addEventListener("change", () => { const path = el.dataset.path, x = $(".chart").scrollLeft; chosen[path] = +el.value; chart(id); $(".chart").scrollLeft = x; $(`[data-path="${path}"]`)?.focus({ preventScroll: true }); }));
  }
  function grid() {
    page("系統配合表", `<h1>配合チャート</h1>${breedTabs("breed/table")}<p class="lead">特定の組み合わせに当てはまらない2体からは、系統の組み合わせに応じてこの魔物が生まれます。縦が1体目、横が2体目です。</p><div class="scroll"><table class="grid10"><thead><tr><th>1＼2</th>${F.map(f => `<th>${fam(f)}</th>`).join("")}</tr></thead><tbody>${G.table.map((r, i) => `<tr><th>${fam(F[i])}</th>${r.map(n => `<td><a href="#/m/${M.get(n).i}">${pic(M.get(n), 38, "")}${n}</a></td>`).join("")}</tr>`).join("")}</tbody></table></div>`);
  }

  /* ---------- 場所 ---------- */
  const REGIONS = [...new Set(G.places.map(p => p.r))];
  function places() {
    page("マップ一覧", `<h1>マップ一覧</h1><p class="lead">地図か一覧から場所を選ぶと、出る魔物や宝箱の中身、取れる素材、階ごとの地図が分かります。</p>
<div class="scroll"><div class="world"><img src="img/world.webp" width="1600" height="893" alt="四季の地方に囲まれた、こもれび村のまわりの世界地図">${G.places.filter(p => p.x !== null).map(p => `<a href="#/p/${enc(p.n)}" style="left:${p.x / 28}%;top:${p.y / 16}%">${p.n}</a>`).join("")}</div></div>
${REGIONS.map(r => `<h2>${r}</h2>${table(["場所", "種類", "行ける時期", "出る魔物のLv"], G.places.filter(p => p.r === r).map(p => [link("p", p.n), p.k, rich(p.o), p.w.length ? `${Math.min(...p.w.map(w => w[1]))}〜${Math.max(...p.w.map(w => w[2]))}` : p.n === "花根の迷宮" ? "59〜99" : "出ない"]))}`).join("")}`);
  }
  function place(n) {
    const p = P.get(n); if (!p) return places();
    const quests = G.quests.filter(q => q.st.some(s => s.includes(`[[p:${n}]]`)) || q.p === n);
    const chestRows = {};
    p.c.forEach(([at, it, c, e]) => { (chestRows[at] = chestRows[at] || []).push(item(it, c) + (e ? `（「${e}」付き）` : "")); });
    page(n, `${crumb("places", "マップ一覧")}<h1>${n}</h1><p class="facts"><span>${p.r}</span><span>${p.k}</span>${p.farm ? `<span>${p.farm}がある</span>` : ""}</p>
<div class="card">${ul([`行ける時期: ${rich(p.o)}`, p.to.length ? `つながる場所: ${p.to.map(x => link("p", x)).join("・")}` : "", p.b.length ? `ボス: ${p.b.map(x => link("b", x)).join("・")}` : "", p.rnd ? "入るたびに、形と宝箱の中身が変わる。道しるべはない" : ""].filter(Boolean))}</div>
${p.w.length ? `<h2>出現する魔物</h2>${p.w.map(([f, a, b, ms]) => `<div class="card way"><h3>${f === "野原" ? "野原" : f}<span class="small">Lv ${a === b ? a : `${a}〜${b}`}</span></h3>${["よく出る", "ふつう", "まれ"].map(r => { const l = ms.filter(x => x[1] === r); return l.length ? `<p class="small">${r}</p><div class="mlist">${l.map(x => ml(x[0]) + (owned.has(M.get(x[0]).i) ? '<span class="small" title="仲間にした">✓</span>' : "")).join("")}</div>` : ""; }).join("")}</div>`).join("")}` : ""}
${PLACE_TIPS.filter(t => t.place === n).map(t => tipBody(t)).join("")}
<div id="maps"></div>
${Object.keys(chestRows).length ? `<h2>宝箱</h2>${table(["場所", "中身"], Object.entries(chestRows).map(([a, l]) => [esc(a), l.join("・")]))}` : ""}
${p.g.length ? `<h2>光る所の素材</h2><div class="card">${ul(p.g.map(([i, f]) => item(i) + (f ? `（${f}）` : "")))}</div>` : ""}
${quests.length ? `<h2>関連する縁の頼み</h2>${ul(quests.map(q => link("q", q.id)))}` : ""}`);
    loadMaps(() => location.hash.split("?")[0] === `#/p/${enc(n)}` && drawMaps(n));
  }
  let mapState = 0;
  function loadMaps(done) {
    if (window.GUIDE_MAPS) return done();
    const s = document.createElement("script"); s.src = "maps.js?v=20270102"; s.onload = done; document.head.append(s);
  }
  const GROUND = { "#": "#4b4037", "T": "#4f6b3c", ".": "#d8c49a", ",": "#a9bd78", "~": "#7fb0c4", "=": "#a9783f", "B": "#8c5f42", "F": "#b58e54", "h": "#dda93c", "i": "#cfe6ee", "s": "#d3a35c", "w": "#bcd6b4" };
  const MARK = { C: "宝", P: "敵", E: "出", D: "段", G: "光", L: "灯", S: "仕", B: "家", "!": "奥" };
  function drawMaps(n) {
    const floors = window.GUIDE_MAPS[n], box = $("#maps"); if (!floors || !box) return;
    box.innerHTML = `<h2>地図</h2>${floors.length > 1 ? `<div class="chips" role="group" aria-label="階">${floors.map((f, i) => `<button type="button" data-floor="${i}">${f.n || "全体"}</button>`).join("")}</div>` : ""}<div class="mapbox" tabindex="0" aria-label="地図"><div class="mapin"></div></div><ul class="legend"></ul>`;
    const show = i => {
      const f = floors[i], cell = 10, width = Math.max(300, Math.min(1100, f.w * 16)), inner = $(".mapin", box);
      $$("[data-floor]", box).forEach(b => b.setAttribute("aria-pressed", +b.dataset.floor === i));
      const c = document.createElement("canvas"), g = c.getContext("2d"); c.width = f.w * cell; c.height = f.h * cell;
      f.r.forEach((row, y) => { let x = 0; for (const [, ch, k] of row.matchAll(/(\D)(\d*)/g)) { const len = +k || 1; g.fillStyle = GROUND[ch] || GROUND["."]; g.fillRect(x * cell, y * cell, len * cell, cell); x += len; } });
      inner.style.width = width + "px"; inner.replaceChildren(c);
      const numbered = {}, legend = [];
      f.m.forEach(([t, x, y, name]) => {
        if (t === "!") return;
        const key = t + name; let label = MARK[t];
        if (!(key in numbered) || t === "C") { if ("CESB".includes(t)) { numbered[t] = (numbered[t] || 0) + 1; label += numbered[t]; } numbered[key] = label; legend.push([t, label, name]); } else label = numbered[key];
        const s = document.createElement("span"); s.className = "mk " + t; s.textContent = label; s.title = name; s.style.left = (x + .5) / f.w * 100 + "%"; s.style.top = (y + .5) / f.h * 100 + "%"; inner.append(s);
      });
      const itemOf = s => { const m = s.match(/^(.+?)(?:×(\d+))?$/); return G.items[m[1]] ? item(m[1], +m[2] || 1) : esc(s); };
      $(".legend", box).innerHTML = legend.map(([t, l, name]) => `<li><span class="mk ${t}">${l}</span><span>${t === "P" && B.has(name) ? "ボス " + link("b", name) : t === "C" ? itemOf(name) : esc(name)}</span></li>`).join("");
    };
    $$("[data-floor]", box).forEach(b => b.addEventListener("click", () => show(+b.dataset.floor)));
    show(0);
  }

  /* ---------- 装備 ---------- */
  const MAIN = { "剣": 2, "弓": 2, "むち": 2, "鎌": 2, "つえ": 4, "よろい": 3, "衣": 3 };
  const KINDS = [...WEAPONS, "よろい", "衣", "お守り", "お礼の武器と服"];
  const kindOf = g => g.k === "武器" || g.k === "服" ? "お礼の武器と服" : g.k;
  const story = g => g.r <= 5;
  const power = g => MAIN[g.k] !== undefined ? g.s[MAIN[g.k]] : 0;
  const statText = g => g.s.map((v, i) => v ? `${G.stats[i]} ＋${fmt(v)}` : "").filter(Boolean).join("・");
  const howGear = g => [...g.h.map(rich), ...(g.m.length ? [`鍛冶屋: ${mats(g.m)}`] : []), ...(!g.h.length && !g.m.length ? (G.items[g.n]?.h || []).map(rich) : [])].join("<br>");
  const heroTabs = now => `<div class="chips" style="margin:10px 0 16px">${[["tips/jobs", "職業一覧"], ["gear", "最強装備"], ["tips/forge", "鍛冶屋の効果一覧"]].map(([h, l]) => `<a href="#/${h}"${now === h ? ' aria-current="page"' : ""}>${l}</a>`).join("")}</div>`;
  const J = by(G.jobs, "n"), jobTop = () => G.stats.map((_, i) => Math.max(...G.jobs.map(j => j.s[i])));
  function job(n) {
    const j = J.get(n); if (!j) return tip("jobs");
    const top = jobTop(), next = G.jobs.filter(x => x.k === "上級の職業" && x.o.includes(n));
    page(n, `${crumb("tips/jobs", "職業一覧")}<div class="mhead"><img class="pic" src="img/job/${enc(n)}.webp" alt=""><div><h1>${n}</h1><p class="facts"><span>${j.k}</span></p></div></div>
<div class="card" style="margin-top:14px">${ul([`就く条件: ${esc(j.o)}`, `特徴: ${esc(j.e)}`, `使える装備: ${[...j.w, ...j.a].map(k => `<a href="#/gear?k=${enc(k)}">${k}</a>`).join("・")}`, next.length ? `この職業から目指せる上級の職業: ${next.map(x => link("j", x.n)).join("・")}` : ""].filter(Boolean))}</div>
<h2>能力（Lv 99）</h2><div class="card">${j.s.map((v, i) => `<div class="stat"><span>${G.stats[i]}</span><span class="track"><i style="width:${v / top[i] * 100}%"></i></span><b>${fmt(v)}</b><small>${G.jobs.filter(x => x.s[i] > v).length + 1}位</small></div>`).join("")}<p class="small more">棒の長さはその能力が最も高い職業と比べた割合です。装備、スキルボード、料理で上がる分は含みません。</p></div>
<h2>覚える技</h2>${table(["技", "#Lv", "系統", "対象", "#威力", "#MP", "効果"], j.sk.map(s => [`<b>${link("s", s[1])}</b>`, s[0], s[3] ? fam(s[3]) : "—", `${s[2]}・${s[4]}`, s[5] || "—", s[6], esc(s[7])]))}`);
  }
  function gear(q) {
    const k = q.k || "剣", now = q.t || "";
    const best = WEAPONS.concat("よろい", "衣").map(kd => { const l = G.gear.filter(g => g.k === kd).sort((a, b) => power(b) - power(a)); return [kd, l[0], l.find(story)]; });
    page("最強装備", `<h1>最強装備</h1>${heroTabs("gear")}<p class="lead">主人公が装備する武器・服・お守りです。使える種類は${link("t", "jobs", "職業")}によって違います。強さは鍛える前の値で比べています。</p>
<h2>種類別の最強</h2><div class="best">${best.map(([kd, a, b]) => `<div class="card"><p class="k">${kd}</p><p><b>${link("i", a.n)}</b><br><span class="small">${statText(a)}</span></p><p class="small more">クリア前の最強: ${link("i", b.n)}（${G.stats[MAIN[kd]]} ＋${fmt(power(b))}）</p></div>`).join("")}</div>
<h2>装備一覧（強い順）</h2><div class="chips">${KINDS.map(x => `<button type="button" data-kind="${x}" aria-pressed="${x === k}">${x}</button>`).join("")}</div>${filterBar([["t", "手に入る時期", [["", "すべて"], ["story", "クリア前"], ["after", "クリア後"]], now]])}<div id="list"></div>`);
    $$("[data-kind]", main).forEach(b => b.addEventListener("click", () => { q.k = b.dataset.kind; writeQuery("gear", q); $$("[data-kind]", main).forEach(x => x.setAttribute("aria-pressed", x === b)); draw(); }));
    const draw = () => {
      const kd = q.k || "剣", stat = MAIN[kd], list = G.gear.filter(g => kindOf(g) === kd && (!q.t || (q.t === "story") === story(g)));
      if (stat !== undefined) { list.sort((a, b) => power(b) - power(a)); const top = Math.max(...G.gear.filter(g => g.k === kd).map(power)); $("#list").innerHTML = table(["名前", `#${G.stats[stat]}`, "能力", "入手方法", "特徴"], list.map(g => [link("i", g.n), `${fmt(power(g))}<br><span class="bar"><i style="width:${power(g) / top * 100}%"></i></span>`, statText(g), howGear(g), (g.by ? `${ml(g.by)}の珍しい落とし物から作る専用装備。` : "") + esc([g.note, g.d].filter(Boolean).join("。"))])); return; }
      list.sort((a, b) => b.r - a.r || Math.max(...b.s) - Math.max(...a.s));
      $("#list").innerHTML = table(["名前", "能力", "特徴", "入手方法"], list.map(g => [link("i", g.n), statText(g), (g.by ? `${ml(g.by)}の珍しい落とし物から作る専用装備。` : "") + esc([g.note, g.d].filter(Boolean).join("。")), howGear(g)]));
    };
    bindFilters("gear", q, draw);
  }

  /* ---------- レシピ ---------- */
  const isEvo = r => /に進化する$/.test(r.e);
  function recipes(q) {
    const kinds = [["", "すべて"], ["stat", "能力が上がる料理"], ["battle", "戦闘で使う料理"], ["evo", "進化に使う細工物"], ["craft", "そのほかの細工物"], ["dry", "干物・ゆで物・おやつ"]];
    page("レシピ一覧", `<h1>レシピ一覧</h1><p class="lead">料理と細工物のレシピの入手先・材料・効果をまとめました。材料を選ぶと、その入手方法が分かります。</p>${filterBar([["q", "名前・材料・魔物の名前", null, q.q], ["k", "種類", kinds, q.k], ["h", "レシピの入手先", [["", "すべて"], ["レシピ屋", "レシピ屋"], ["農場便り", "農場便り"], ["仲間にすると", "魔物を仲間にして覚える"], ["頼みごと", "頼みごとのお礼"], ["花根", "花根の迷宮"]], q.h], ["s", "上がる能力", [["", "すべて"], ...G.stats.map((s) => [s, s])], q.s]])}<p class="count" id="count" aria-live="polite"></p><div id="list"></div>`);
    bindFilters("recipes", q, () => {
      const key = kana(q.q || "");
      let list = G.recipes.filter(r => (!key || kana(r.n + r.m.map(x => x[0]).join() + r.e + r.h).includes(key)) && (!q.h || r.h.includes(q.h)) && (!q.s || r.st[q.s])
        && (!q.k || { stat: r.k === "料理", battle: r.k === "戦闘の料理", evo: isEvo(r), craft: r.k === "細工物" && !isEvo(r), dry: ["干物", "ゆで物", "おやつ"].includes(r.k) }[q.k]));
      if (q.s) list = [...list].sort((a, b) => b.st[q.s] - a.st[q.s]);
      $("#count").textContent = `${list.length}件`;
      $("#list").innerHTML = table(["名前", "レシピの入手先", "材料", "効果", "#売り値"], list.map(r => [`<b>${link("i", r.n)}</b><br><span class="small">${r.w}</span>`, rich(r.h), mats(r.m), effect(r), G.items[r.n].v ? fmt(G.items[r.n].v) + " G" : "—"]));
    });
  }
  const effect = r => r.e ? rich(r.e.replace(/^—$/, "")) || "売るか、素材として使う" : "売るか、素材として使う";

  /* ---------- 素材・品 ---------- */
  const ITEM_KINDS = ["落とし物", "珍しい落とし物", "食材", "作物", "種", "調味料・店の商品", "迷宮の素材", "鉱石・木材", "系統のかけら", "ボスの素材", "クリア後の素材", "道具・鈴"];
  function items(q) {
    page("アイテム一覧", `<h1>アイテム一覧</h1><p class="lead">素材や道具の入手方法と使い道をまとめました。料理と細工物は${'<a href="#/recipes">レシピ</a>'}、武器と服は${'<a href="#/gear">装備</a>'}のページに載せています。</p>${filterBar([["q", "名前・落とす魔物", null, q.q], ["k", "種類", [["", "すべて"], ...ITEM_KINDS.map(k => [k, k])], q.k]])}<p class="count" id="count" aria-live="polite"></p><div id="list"></div>`);
    bindFilters("items", q, () => {
      const key = kana(q.q || ""), list = Object.values(G.items).filter(i => ITEM_KINDS.includes(i.k) && (!q.k || i.k === q.k) && (!key || kana(i.n + (i.h || []).join()).includes(key))), cut = !key && !q.k ? list.slice(0, 80) : list;
      $("#count").textContent = `${list.length}件${cut.length < list.length ? `（最初の${cut.length}件を表示しています。種類か名前で絞り込めます）` : ""}`;
      $("#list").innerHTML = table(["名前", "入手方法", "使い道", "#売り値"], cut.map(i => [`<b>${link("i", i.n)}</b><br><span class="small">${i.k}</span>`, shortHow(i.n), i.u ? rich(i.u) : useText(i.n), i.v ? fmt(i.v) + " G" : "—"]));
    });
  }
  /* 持ち場の強化（TIPS の「施設の強化費用」と同じ）と、武器・服の強化に使う素材 */
  const POST_UP = { "木材": "Lv 3", "こけ": "村の持ち場 Lv 3", "柔らかいつる": "春の農場の持ち場 Lv 3", "貝殻": "夏の農場の持ち場 Lv 3", "木の実": "秋の農場の持ち場 Lv 3", "毛皮": "冬の農場の持ち場 Lv 3", "石材": "Lv 4", "鉄の鉱石": "Lv 4", "銀の鉱石": "Lv 5", "星の鉱石": "Lv 5" };
  const GEAR_UP = ["鉄の鉱石", "銅の鉱石", "銀の鉱石", "星の鉱石", "根のしずく", "深根の結晶", "四季のかけら"];
  const strengthen = n => [GEAR_UP.includes(n) ? link("t", "forge", "武器・服の強化") : "", POST_UP[n] ? `${link("t", "build", "持ち場の強化")}（${POST_UP[n]}）` : ""].filter(Boolean);
  const uses = n => {
    const names = [n, ...groupsOf(n), ...(/のかけら$/.test(n) && n !== "四季のかけら" ? ["系統のかけら"] : [])], has = l => l.some(([x]) => names.includes(x)), count = l => l.find(([x]) => names.includes(x))[1];
    return { r: G.recipes.filter(r => has(r.m)).map(r => [r.n, count(r.m)]), g: G.gear.filter(g => has(g.m)).map(g => [g.n, count(g.m)]), f: G.forge.filter(f => has(f[2])), b: G.builds.filter(b => has(b[4])), e: G.monsters.filter(m => m.ev?.i === n), fav: G.monsters.filter(m => m.fav === n) };
  };
  const useText = n => { const u = uses(n), out = []; if (u.r.length) out.push("料理・細工: " + u.r.slice(0, 4).map(x => link("i", x[0])).join("・") + (u.r.length > 4 ? ` ほか${u.r.length - 4}件` : "")); if (u.g.length) out.push("装備: " + u.g.slice(0, 2).map(x => link("i", x[0])).join("・") + (u.g.length > 2 ? ` ほか${u.g.length - 2}件` : "")); if (u.f.length) out.push("鍛冶屋の効果: " + u.f.map(f => f[0]).slice(0, 3).join("・")); if (u.b.length) out.push("大工に頼む仕事"); out.push(...strengthen(n)); return out.join("<br>") || "—"; };
  function itemPage(n) {
    if (G.groups[n] || n === "系統のかけら") { const l = G.groups[n] || F.map(f => f + "のかけら"); page(n, `${crumb("items", "アイテム一覧")}<h1>${n}</h1><p class="lead">次のうち、どれか1種類を使います。</p>${table(["名前", "入手方法"], l.map(x => [item(x), (G.items[x]?.h || []).map(rich).join("<br>")]))}`); return; }
    const i = G.items[n]; if (!i) return items({});
    const r = R.get(n), g = GEAR.get(n), u = uses(n), back = g ? ["gear", "最強装備"] : r ? ["recipes", "レシピ"] : ["items", "アイテム一覧"];
    page(n, `${crumb(...back)}<h1>${n}</h1><p class="facts"><span>${g ? g.k : i.k}</span>${i.v ? `<span>売り値 ${fmt(i.v)} G</span>` : ""}</p>${i.d ? `<p class="quote">${esc(i.d)}</p>` : ""}
${g ? `<h2>能力</h2><div class="card">${statText(g) ? `<p><b>${statText(g)}</b></p>` : ""}${g.note ? `<p>${esc(g.note)}</p>` : ""}${g.by ? `<p>${ml(g.by)}の珍しい落とし物から作る専用装備</p>` : ""}</div>` : ""}
${r ? `<h2>レシピ</h2><div class="card">${ul([`入手先: ${rich(r.h)}`, `作る場所: ${r.w}`, `効果: ${effect(r)}`])}</div><h3>材料と入手先</h3>${table(["材料", "#数", "入手先"], r.m.map(([m, c]) => [item(m), c, shortHow(m)]))}` : g && g.m.length ? `<h2>鍛冶屋に渡す素材</h2>${table(["素材", "#数", "入手先"], g.m.map(([m, c]) => [item(m), c, shortHow(m)]))}` : ""}
${i.h && !(r && i.h.length === 1) ? `<h2>入手方法</h2><div class="card">${ul(i.h.map(rich))}</div>` : ""}
${i.u || u.r.length || u.g.length || u.f.length || u.b.length || u.e.length || u.fav.length || strengthen(n).length ? `<h2>使い道</h2><div class="card">${i.u ? `<p>${rich(i.u)}</p>` : ""}${u.e.length ? `<h3>進化に使う魔物</h3><div class="mlist">${u.e.map(m => `${ml(m.from)}→${ml(m.n)}`).join("　")}</div>` : ""}${u.r.length ? `<h3>料理・細工物</h3>${ul(u.r.map(([x, c]) => `${link("i", x)}（${c}つ使う）`))}` : ""}${u.g.length ? `<h3>装備</h3>${ul(u.g.map(([x, c]) => `${link("i", x)}（${c}つ使う）`))}` : ""}${u.f.length ? `<h3>鍛冶屋の効果</h3>${ul(u.f.map(f => `${f[0]}（${f[1]}）: ${esc(f[3])}`))}` : ""}${u.b.length ? `<h3>大工に頼む仕事</h3>${ul(u.b.map(b => `${b[1]}${b[2] ? " Lv " + b[2] : ""}`))}` : ""}${strengthen(n).length ? `<h3>強化</h3>${ul(strengthen(n))}` : ""}${u.fav.length ? `<h3>好物の魔物</h3><div class="mlist">${u.fav.map(m => ml(m.n)).join("")}</div>` : ""}</div>` : ""}`);
  }

  /* ---------- ボス・縁の頼み ---------- */
  const weak = x => [...F, ...G.ailments].map((n, i) => [n, +x[i]]);
  const weakText = b => { const l = weak(b.x).slice(0, 10).filter(w => w[1] < 2).sort((a, c) => a[1] - c[1]); return l.length ? l.map(w => fam(w[0]) + (w[1] === 0 ? "（大弱点）" : "")).join(" ") : "なし"; };
  function bosses() {
    page("ボス一覧", `<h1>ボス一覧</h1><p class="lead">物語で戦うボスのLvと弱点をまとめました。ボスを選ぶと、耐性やもらえる素材も分かります。</p>${CH.filter(c => G.bosses.some(b => b.c === c)).map(c => `<h2>${c}</h2><div class="boss">${G.bosses.filter(b => b.c === c).map(b => `<a href="#/b/${enc(b.n)}"><img src="img/boss/${enc(b.n)}.webp" alt="" loading="lazy"><b>${b.n}</b><span class="small">Lv ${b.lv}・${b.p}</span><span class="small">弱点: ${weakText(b)}</span></a>`).join("")}</div>`).join("")}`);
  }
  function boss(n) {
    const b = B.get(n); if (!b) return bosses();
    const ws = F.filter((f, i) => b.x[i] < 2), rec = ws.length ? G.monsters.filter(m => m.w.some(w => CH.indexOf(w[5]) <= CH.indexOf(b.c)) && allSkills(m).some(s => ws.includes(G.skills[s]?.[0]) && G.skills[s][3] > 0)).sort((a, c) => (c.x[F.indexOf(b.f[0])] - a.x[F.indexOf(b.f[0])]) || Math.max(c.s[2], c.s[4]) - Math.max(a.s[2], a.s[4])).slice(0, 8) : [];
    page(n, `${crumb("bosses", "ボス")}<div class="mhead"><img class="pic" src="img/boss/${enc(n)}.webp" alt=""><div><h1>${n}</h1><p class="facts"><span>${b.c}</span><span>Lv ${b.lv}</span><span>${fams(b.f)}の系統</span><span>${link("p", b.p)}</span></p>${b.w ? `<p>お供: ${M.has(b.w[0]) ? ml(b.w[0]) : esc(b.w[0])}が${b.w[1]}体</p>` : ""}</div></div>
<h2>弱点と耐性</h2><div class="card">${resist(b.x)}</div>
<h2>弱点を突ける魔物</h2><div class="card">${rec.length ? `<p class="small">この章までに野生で出る魔物</p><div class="mlist">${rec.map(m => ml(m.n)).join("")}</div>` : ws.length ? "<p>この章までに野生で出る魔物の中に、弱点を突ける攻撃の技を覚えるものはいません。</p>" : "<p>弱点の系統がありません。効きやすい状態異常や下げられる能力を確認しましょう。</p>"}</div>
<h2>入手できる素材</h2><div class="card"><p>${item(b.d)}</p>${uses(b.d).g.length ? `<p class="small">作れる装備: ${uses(b.d).g.map(x => link("i", x[0])).join("・")}</p>` : uses(b.d).r.length ? `<p class="small">作れる料理: ${uses(b.d).r.map(x => link("i", x[0])).join("・")}</p>` : ""}</div>
${b.re.length ? `<h2>クリア後の再戦</h2>${table(["戦い", "Lv", "手に入る素材"], b.re.map(([v, l, d]) => [{ "ペア": "四季の座・神2柱", "連戦": "四季の座・神4柱の連戦", "神の試練": "ほこらの神の試練" }[v] || v, l, item(d)]))}` : ""}`);
  }
  function quests(open) {
    const series = [...new Set(G.quests.map(q => q.s))];
    page("縁の頼み", `<h1>縁の頼み一覧</h1><p class="lead">こもれび村の掲示板で受けられる、村の人たちの連続した頼みごとです。1話を終えると、次の話を受けられるようになります。</p><p class="more chips"><a href="#/quests/daily">日替わりの頼みごと</a></p>${series.map(s => { const l = G.quests.filter(q => q.s === s); return `<h2>${s}<span class="small">　${l[0].w}</span></h2><div class="quests">${l.map(q => `<details id="q-${esc(q.id)}"${q.id === open ? " open" : ""}><summary>第${q.no}話 ${esc(q.t)}</summary><p class="small">受けられる時期: ${rich(q.o)}</p><ol class="steps">${q.st.map(x => `<li>${rich(x)}</li>`).join("")}</ol><p><b>お礼:</b> ${q.r.map(r => `${item(r)}${GEAR.get(r)?.note ? `<span class="small">（${esc(GEAR.get(r).note)}）</span>` : GEAR.get(r) && statText(GEAR.get(r)) ? `<span class="small">（${statText(GEAR.get(r))}）</span>` : ""}`).join("・")}</p></details>`).join("")}</div>`; }).join("")}<h2 id="q-daily">日替わりの頼みごと</h2><ul class="list"><li>掲示板には毎朝、日替わりの頼みごとが貼られます。内容は「集める」「倒す」「届ける」の3種類です。</li><li>期限はなく、いつでもやめられます。ただし、同時に受けられる数には限りがあります。</li><li>ほかでは手に入らないレシピを、お礼としてもらえることがあります: <a href="#/recipes?h=${enc("頼みごと")}">お礼のレシピ一覧</a></li></ul>`);
    if (open) requestAnimationFrame(() => document.getElementById("q-" + open)?.scrollIntoView());
  }

  /* ---------- コツ ---------- */
  const hanaChips = () => F.map(f => `<a href="#/monsters?f=${enc(f)}&way=hana">${fam(f)}の色</a>`).join("");
  const POSTS = [["畑", "4つの農場", "作物"], ["小屋", "こもれび村", "ミルク・ふわ毛・置いた魔物の落とし物"], ["台所", "こもれび村の家", "料理"], ["工房", "こもれび村", "細工物・鈴"], ["鉱山", "こもれび村", "石材・鉱石"], ["木こり場", "こもれび村", "木材・木の実・古木のこぶ"], ["水場", "4つの農場", "魚"], ["巣箱", "春の農場", "蜜・花の蜜・蜜ろう"], ["干し場", "夏の農場", "干物"], ["田んぼ", "秋の農場", "米・わら・もち米"], ["湯の釜", "冬の農場", "ゆで物・湯の花"]];
  const BUILD = { "かかし": "作物がよく育ち、巣箱で取れる量が増える", "井戸": "畑と田んぼで取れる量が増える", "水車": "水場・小屋・工房・鉱山・木こり場で取れる量が増える", "かまど": "台所・干し場・湯の釜でできる量が増える", "わら床": "牧場の魔物の疲れが取れやすくなる", "訓練場": "牧場に残した魔物にも経験値が入る", "太鼓やぐら": "戦闘の経験値が増える", "星見台": "魔物が仲間になりやすくなる", "市場の看板": "出荷箱で売れる値段が上がる", "台所の棚": "料理を300個まで持てる", "台所の棚 2段": "料理を600個まで持てる", "台所の棚 3段": "料理を999個まで持てる", "作業台を広げる": "家で銅の鈴と魔物餌を作れる", "書斎": "自分で作るとき、おまけが付くことがある", "二階の寝室": "冒険中の最大HPと最大MPが10%増える", "大きな作業台": "家で銀の鈴を作れる", "物見の塔": "遠くからでも光る所が見えるようになる", "牧場の水路": "牧場の魔物の疲れがさらに取れやすくなる", "牧場の水飲み場": "牧場の魔物の疲れがさらに取れやすくなる", "村の橋": "掲示板の頼みごとが1日4枚に増える", "広場の石畳": "行事の景品がよくなる", "鍛冶屋の大きな炉": "お守りの打ち直しが半額になる" };
  const BLOCKS = {
    chapters: () => table(["章", "ボス（Lv）", "野生の魔物のLv", "魔物が出る場所"], CH.slice(0, 6).map(c => { const ws = G.monsters.flatMap(m => m.w.filter(w => w[5] === c)); return [`<b>${c}</b>`, G.bosses.filter(b => b.c === c).map(b => `${link("b", b.n)}（${b.lv}）`).join("・"), `${Math.min(...ws.map(w => w[2]))}〜${Math.max(...ws.map(w => w[3]))}`, [...new Set(ws.map(w => w[0]))].map(x => link("p", x)).join("・")]; })),
    profit: () => { const val = n => G.items[n]?.v || 0, l = G.recipes.map(r => ({ r, p: val(r.n) - r.m.reduce((s, [n, c]) => s + val(n) * c, 0) })).filter(x => x.p > 0 && !x.r.m.some(([n]) => LOOSE[n] || G.groups[n] || ["珍しい落とし物", "ボスの素材"].includes(G.items[n]?.k))).sort((a, b) => b.p - a.p).slice(0, 20); return table(["名前", "#利益", "材料", "レシピの入手先"], l.map(x => [link("i", x.r.n), `${fmt(x.p)} G<br><span class="bar"><i style="width:${x.p / l[0].p * 100}%"></i></span>`, mats(x.r.m), rich(x.r.h)])); },
    posts: () => table(["持ち場", "場所", "手に入る物", "得意な魔物"], POSTS.map(([p, at, out]) => { const l = G.monsters.filter(m => m.jobs.some(j => j[0] === p)).map(m => [m, m.jobs.find(j => j[0] === p)[1]]), top = Math.max(...l.map(x => x[1])); return [`<b>${p}</b>`, at, out, `<span class="mlist">${l.filter(x => x[1] === top).sort((a, b) => cost.get(a[0].n) - cost.get(b[0].n)).slice(0, 5).map(x => ml(x[0].n)).join("")}</span><span class="small">${"★".repeat(top)}（入手しやすい順）</span>`]; })),
    crops: () => table(["作物", "育て方", "#売り値", "種"], Object.values(G.items).filter(i => i.k === "作物").map(i => { const seed = Object.values(G.items).find(x => x.k === "種" && (x.n === i.n + "の種" || (i.h || []).some(h => h.includes(`[[i:${x.n}]]`)) || x.d?.includes(`、${i.n}が育つ`))); return [item(i.n), (i.h || []).filter(h => h.includes("畑")).map(rich).join("<br>"), fmt(i.v || 0) + " G", seed ? item(seed.n) + "<br>" + (seed.h || []).map(rich).join("<br>") : "—"]; })),
    builds: () => ["改良", "増築", "村の立て直し"].map(k => `<h3>${{ "改良": "牧場の改良", "増築": "家の増築", "村の立て直し": "村の立て直し" }[k]}</h3>${table(["名前", "#費用", "材料", "効果"], G.builds.filter(b => b[0] === k).map(b => [`${b[1]}${b[2] ? ` Lv ${b[2]}` : ""}${b[5] ? `<br><span class="small">${b[5] === "クリア後" ? b[5] : b[5] + (b[5] === "終章" ? "から" : "の章から")}</span>` : ""}`, `${fmt(b[3])} G`, mats(b[4]), BUILD[b[1]] || "村の見た目がきれいになる"]))}`).join(""),
    forge: () => table(["効果", "付けられる装備", "必要な素材", "説明"], G.forge.map(f => [`<b>${f[0]}</b>`, f[1], mats(f[2]), esc(f[3])])),
    rewards: () => ["仲間", "見た"].map(k => `<h2>${k === "仲間" ? "仲間にした種族の数" : "見つけた種族の数"}</h2>${table(["#種族の数", "もらえる物"], [...new Set(G.rewards.filter(r => r[0] === k).map(r => r[1]))].map(n => [`${n}種`, G.rewards.filter(r => r[0] === k && r[1] === n).map(r => rich(r[2])).join("・")]), "")}`).join(""),
    hana: hanaChips,
    jobs: () => { const top = jobTop();
      return `${["最初の職業", "基本の職業", "上級の職業"].map(k => `<h2>${k}</h2><nav class="menu" aria-label="${k}">${G.jobs.filter(j => j.k === k).map(j => `<a href="${href("j", j.n)}"><img src="img/job/${enc(j.n)}.webp" alt="" loading="lazy"><b>${j.n}</b></a>`).join("")}</nav>`).join("")}
<h2>能力の比較（Lv 99）</h2><div class="scroll"><table class="jobstat"><thead><tr><th>職業</th>${G.stats.map(s => `<th class="num">${s.replace("魔力", "<wbr>魔力")}</th>`).join("")}</tr></thead><tbody>${G.jobs.map(j => `<tr><th>${link("j", j.n)}</th>${j.s.map((v, i) => `<td class="num${v === top[i] ? " most" : ""}">${fmt(v)}</td>`).join("")}</tr>`).join("")}</tbody></table></div><p class="small more">色の付いた数字は、その能力が最も高い職業です。装備、スキルボード、料理で上がる分は含みません。</p>`; },
  };
  function tips() { page("TIPS", `<h1>TIPS</h1><p class="lead">育成や配合のしくみと、効率のよい進め方をまとめました。</p><div class="gates">${TIPS.filter(t => !t.hero).map(t => `<a href="#/tips/${t.id}" style="grid-template-columns:1fr"><span><b>${t.t}</b><span>${t.s}</span></span></a>`).join("")}</div>`); }
  const tipBody = t => richHtml(t.b.replace(/\{\{(\w+)\}\}/g, (_, k) => BLOCKS[k]()));
  function tip(id) { const t = T.get(id); if (!t) return tips(); page(t.t, t.hero ? `<h1>${t.t}</h1>${heroTabs(`tips/${id}`)}${tipBody(t)}` : `${crumb("tips", "TIPS")}<h1>${t.t}</h1>${tipBody(t)}`); }

  /* ---------- 検索 ---------- */
  /** 読む文の形にそろえる。文字の数は変えない（見つけた位置を、もとの文にそのまま使う） */
  const fold = s => s.toLowerCase().replace(/[ぁ-ゖ]/g, c => String.fromCharCode(c.charCodeAt(0) + 96)).replace(/[！-～]/g, c => String.fromCharCode(c.charCodeAt(0) - 65248).toLowerCase());
  const SAME = { "蘇生": "復活", "生き返": "復活", "合成": "配合", "お金稼ぎ": "金策", "レベリング": "レベル上げ", "経験値稼ぎ": "レベル上げ", "図鑑報酬": "ごほうび" };
  const plain = s => String(s || "").replace(/\[\[\w:([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_, n, l) => l || n);
  let docs = null;
  const DOC_KINDS = ["魔物", "技", "アイテム", "場所", "ボス", "職業", "縁の頼み", "TIPS"];
  /** すべてのページの文を集める。最初に検索したときに1回だけ作る */
  function allDocs() {
    if (docs) return docs;
    const list = [], add = (k, t, h, parts, m) => list.push({ k, t, h, x: parts.filter(Boolean).map(plain).join("。").replace(/。{2,}/g, "。"), m }), names = l => l.map(([n, c]) => n + (c > 1 ? `×${c}` : "")).join("・");
    G.monsters.forEach(m => add("魔物", m.n, href("m", m.n), [`${m.f.join("・")}の系統`, m.w.length && "野生: " + [...new Set(m.w.map(w => `${w[0]}（${w[5]}）`))].join("・"), m.from && `${m.from}から進化: ${m.ev.t}`, (namedOf.get(m.n) || []).length && "配合: " + namedOf.get(m.n).map(([a, b]) => `${a}×${b}`).join("・"), m.sk.length && "技: " + m.sk.map(s => `${s}（${G.skills[s][1]}）`).join("・"), `好物: ${m.fav}`, `落とし物: ${m.d}・${m.rd}`, m.jobs.length && `得意な持ち場: ${m.jobs.map(j => j[0]).join("・")}`, m.t], m));
    SK.forEach(s => add("技", s.n, href("s", s.n), [s.d, `${s.k}・${s.t}${s.f ? `・${s.f}の系統` : ""}`, s.own.length && "覚える魔物: " + s.own.map(m => m.n).join("・"), s.fam && `${s.fam}の系統の魔物が覚える`, s.jobs.length && "覚える職業: " + s.jobs.map(j => j[0]).join("・")]));
    Object.values(G.items).forEach(i => { const r = R.get(i.n), g = GEAR.get(i.n); add("アイテム", i.n, href("i", i.n), [g ? g.k : i.k, r && r.e, g && statText(g), g && g.note, g && g.by && `${g.by}の珍しい落とし物から作る専用装備`, (i.d || g?.d), i.u, r ? `レシピ: ${r.h}` : (i.h || []).join("・"), r && `材料: ${names(r.m)}`, g && g.m.length && `素材: ${names(g.m)}`]); });
    G.places.forEach(p => add("場所", p.n, href("p", p.n), [`${p.r}・${p.k}`, p.o, p.w.length && "出現: " + [...new Set(p.w.flatMap(w => w[3].map(x => x[0])))].join("・"), p.b.length && `ボス: ${p.b.join("・")}`, p.g.length && "素材: " + [...new Set(p.g.map(x => x[0]))].join("・"), p.c.length && "宝箱: " + [...new Set(p.c.map(x => x[1]))].join("・")]));
    G.bosses.forEach(b => add("ボス", b.n, href("b", b.n), [`${b.c}・Lv ${b.lv}・${b.f.join("・")}の系統`, b.p, `弱点: ${F.filter((f, i) => b.x[i] < 2).join("・") || "なし"}`, `素材: ${b.d}`]));
    G.jobs.forEach(j => add("職業", j.n, href("j", j.n), [j.k, j.e, j.o, `使える装備: ${[...j.w, ...j.a].join("・")}`]));
    G.quests.forEach(q => add("縁の頼み", `${q.s}「${q.t}」`, href("q", q.id), [`依頼主: ${q.w}`, q.sum, q.st.join("。"), `お礼: ${q.r.map(String).join("・")}`]));
    const tpl = document.createElement("template");
    [...TIPS, ...PLACE_TIPS].forEach(t => {
      tpl.innerHTML = tipBody(t); const title = t.t || t.place; let cur = { t: title, x: [] }; const secs = [cur];
      [...tpl.content.children].forEach(el => { if (el.tagName === "H2") { cur = { t: el.textContent, at: el.textContent, x: [] }; secs.push(cur); } else { $$("td, th, li, p, h3", el).forEach(x => x.append(" ")); cur.x.push(el.textContent.replace(/\s+/g, " ").trim()); } });
      secs.filter(s => s.x.some(Boolean)).forEach(s => add("TIPS", s.at ? `${title}｜${s.t}` : title, `${t.place ? href("p", t.place) : `#/tips/${t.id}`}${s.at ? `?at=${enc(s.at)}` : ""}`, s.x));
    });
    list.forEach(d => { d.ft = fold(d.t); d.fx = fold(d.x); });
    return docs = list;
  }
  const words = s => String(s || "").trim().split(/\s+/).filter(Boolean).map(w => fold(SAME[w] || w));
  function find(text) {
    const ws = words(text); if (!ws.length) return [];
    const whole = ws.join("");
    return allDocs().filter(d => ws.every(w => d.ft.includes(w) || d.fx.includes(w))).map(d => [d, d.ft === whole ? 4 : d.ft.startsWith(ws[0]) ? 3 : ws.every(w => d.ft.includes(w)) ? 2 : ws.some(w => d.ft.includes(w)) ? 1 : 0]).sort((a, b) => b[1] - a[1]);
  }
  const marked = (s, ws) => { const f = fold(s); let out = "", i = 0; while (i < s.length) { const w = ws.find(w => f.startsWith(w, i)); if (w) { out += `<mark>${esc(s.slice(i, i + w.length))}</mark>`; i += w.length; } else out += esc(s[i++]); } return out; };
  const snippet = (d, ws) => { const at = Math.min(...ws.map(w => d.fx.indexOf(w)).filter(i => i >= 0)), from = at === Infinity ? 0 : Math.max(0, at - 24); return (from ? "…" : "") + marked(d.x.slice(from, from + 90), ws) + (from + 90 < d.x.length ? "…" : ""); };
  function search(q) {
    page("検索結果", `<h1>検索結果</h1>${filterBar([["q", "検索する言葉（空白で区切ると絞り込めます）", null, q.q]])}<div id="list"></div>`);
    const draw = () => {
      const ws = words(q.q), hits = find(q.q), menu = ws.length ? INDEX.filter(x => x[2] === "メニュー" && x[0].includes(kana(SAME[q.q] || q.q))) : [], of = k => hits.filter(h => h[0].k === k);
      const kinds = DOC_KINDS.filter(k => of(k).length).sort((a, b) => of(b)[0][1] - of(a)[0][1]), now = kinds.includes(q.k) ? q.k : "";
      $("#list").innerHTML = !ws.length ? "<p>検索する言葉を入力してください。</p>" : !hits.length && !menu.length ? "<p>見つかりませんでした。短い言葉や別の言い方で検索してください。</p>" : `<div class="chips" role="group" aria-label="種類">${[["", "すべて", hits.length], ...kinds.map(k => [k, k, of(k).length])].map(([v, l, n]) => `<button type="button" data-kind="${v}" aria-pressed="${v === now}">${l}（${n}）</button>`).join("")}</div>
${menu.length && !now ? `<p class="more chips">${menu.map(x => `<a href="${x[3]}">${esc(x[1])}</a>`).join("")}</p>` : ""}${(now ? [now] : kinds).map(k => { const l = of(k), cut = now ? l : l.slice(0, 8); return `<h2>${k}<span class="small">　${l.length}件</span></h2><div class="hits">${cut.map(([d]) => `<a href="${d.h}">${d.m ? pic(d.m, 40, "") : ""}<span><b>${marked(d.t, ws)}</b><span>${snippet(d, ws)}</span></span></a>`).join("")}</div>${cut.length < l.length ? `<p class="more chips"><button type="button" data-kind="${k}">${k}の検索結果をすべて表示</button></p>` : ""}`; }).join("")}`;
      $$("[data-kind]", main).forEach(b => b.addEventListener("click", () => { q.k = b.dataset.kind; writeQuery("search", q); draw(); scrollTo(0, 0); }));
    };
    bindFilters("search", q, draw);
  }
  const INDEX = [...[["魔物一覧", "monsters"], ["技一覧", "skills"], ["回復の技の一覧", "skills?u=heal"], ["配合チャート", "breed"], ["系統配合表", "breed/table"], ["マップ一覧・地図", "places"], ["最強装備", "gear"], ["武器・服・お守りの一覧", "gear"], ["レシピ一覧（料理・細工物）", "recipes"], ["アイテム一覧（素材・道具）", "items"], ["ボス一覧", "bosses"], ["縁の頼み一覧", "quests"], ["日替わりの頼みごと", "quests/daily"], ["進化する魔物の一覧", "monsters?way=evo"]].map(([t, h]) => [t, "メニュー", "#/" + h]), ...G.monsters.map(m => [m.n, "魔物", href("m", m.n), m]), ...[...SK.keys()].map(n => [n, "技", href("s", n)]), ...G.places.map(p => [p.n, "場所", href("p", p.n)]), ...G.bosses.map(b => [b.n, "ボス", href("b", b.n)]), ...G.jobs.map(j => [j.n, "職業", href("j", j.n)]), ...Object.values(G.items).map(i => [i.n, i.k, href("i", i.n)]), ...G.quests.map(q => [q.t, "縁の頼み", href("q", q.id)]), ...TIPS.map(t => [t.t, "TIPS", `#/tips/${t.id}`])].map(x => [kana(x[0]), ...x]);
  const input = $("#search"), box = $("#suggest"); let pickAt = -1;
  const suggest = () => {
    const key = kana(input.value); pickAt = -1; if (!key) { box.hidden = true; return; }
    const hits = INDEX.filter(x => x[0].includes(key)).sort((a, b) => (b[0] === key) - (a[0] === key) || (b[2] === "メニュー") - (a[2] === "メニュー") || b[0].startsWith(key) - a[0].startsWith(key) || a[0].length - b[0].length).slice(0, 24);
    const n = find(input.value).length;
    const top = n ? `<a class="full" href="#/search?q=${enc(input.value.trim())}"><span>「${esc(input.value.trim())}」を含むページをすべて表示</span><small>${n}件</small></a>` : "";
    box.innerHTML = top + hits.map(x => `<a href="${x[3]}">${x[4] ? pic(x[4], 28, "") : ""}<span>${esc(x[1])}</span><small>${x[2]}</small></a>`).join("") || "<p>見つかりませんでした。別の言葉で検索してください。</p>"; box.hidden = false;
  };
  input.addEventListener("input", suggest); input.addEventListener("focus", suggest);
  input.addEventListener("keydown", e => { const l = $$("a", box); if (e.key === "Escape") { box.hidden = true; } else if ((e.key === "ArrowDown" || e.key === "ArrowUp") && l.length) { e.preventDefault(); pickAt = (pickAt + (e.key === "ArrowDown" ? 1 : -1) + l.length) % l.length; l.forEach((a, i) => a.classList.toggle("on", i === pickAt)); l[pickAt].scrollIntoView({ block: "nearest" }); } });
  $("#search-form").addEventListener("submit", e => { e.preventDefault(); const l = $$("a", box), text = input.value.trim(); if (!text) return; location.hash = l[pickAt] ? l[pickAt].getAttribute("href") : `#/search?q=${enc(text)}`; closeSearch(); });
  const closeSearch = () => { box.hidden = true; input.value = ""; input.blur(); };
  document.addEventListener("click", e => { if (e.target.closest("#suggest a")) closeSearch(); else if (!e.target.closest("#search-form")) box.hidden = true; });
  document.addEventListener("change", e => { const id = e.target.dataset?.own; if (!id) return; setOwned(+id, e.target.checked); e.target.closest(".mcard")?.classList.toggle("have", e.target.checked); });

  /* ---------- 行き先 ---------- */
  const scrolls = new Map(); let now = "", back = false;
  addEventListener("popstate", () => { back = true; });
  addEventListener("scroll", () => scrolls.set(now, scrollY), { passive: true });
  function route() {
    const raw = location.hash.replace(/^#\/?/, ""), [path, query = ""] = raw.split("?"), q = Object.fromEntries(new URLSearchParams(query));
    let parts; try { parts = path.split("/").map(decodeURIComponent); } catch { parts = [""]; }
    const [a, b] = parts;
    const view = { "": home, monsters: () => monsters(q), m: () => monster(b), breed: () => b === "table" ? grid() : b ? chart(b) : breed(q), places, p: () => place(b), gear: () => gear(q), recipes: () => recipes(q), items: () => items(q), i: () => itemPage(b), bosses, b: () => boss(b), j: () => job(b), skills: () => skills(q), s: () => skill(b), search: () => search(q), quests: () => quests(b), tips: () => b ? tip(b) : tips() }[a] || home;
    now = raw; view();
    const tab = { m: "monsters", s: "skills", p: "places", b: "bosses", gear: "tips/jobs", j: "tips/jobs", tips: T.get(b)?.hero ? "tips/jobs" : "tips", i: GEAR.has(b) ? "tips/jobs" : R.has(b) ? "recipes" : "items" }[a] || a || "";
    $("#tabs").innerHTML = TABS.map(([h, l]) => `<a href="#/${h}"${h === tab ? ' aria-current="page"' : ""}>${l}</a>`).join("");
    const cur = $("#tabs [aria-current]"); if (cur) $("#tabs").scrollLeft = cur.offsetLeft - $("#tabs").clientWidth / 2 + cur.clientWidth / 2;
    if (!(a === "quests" && b)) scrollTo(0, back ? scrolls.get(raw) || 0 : 0);
    if (q.at && !scrolls.has(raw)) $$("#main h2").find(x => x.textContent === q.at)?.scrollIntoView();
    back = false;
  }
  if ("scrollRestoration" in history) history.scrollRestoration = "manual";
  addEventListener("hashchange", () => { route(); if (document.documentElement.classList.contains("agreed") && document.activeElement === document.body) main.focus({ preventScroll: true }); });
  solve();
  route();
  window.GUIDE_CHECK = { child, methods, cost };
})();
