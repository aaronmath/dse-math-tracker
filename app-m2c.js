function renderWeak() {
  if (typeof paintHkSpan === "function") paintHkSpan();
  paintWeakChips();
  const wp = document.getElementById("weakPaper");
  if (wp && prefs.weakPaper && [...wp.options].some(o => o.value === prefs.weakPaper && !o.disabled)) wp.value = prefs.weakPaper;
  const hkBtn = document.getElementById("hkRefBtn");
  if (hkBtn) {
    hkBtn.textContent = prefs.hkRef ? "全港參照　開" : "全港參照　關";
    hkBtn.classList.toggle("on-toggle", !!prefs.hkRef);
  }
  if (typeof paintMetricButtons === "function") paintMetricButtons();
  const oldBtn = document.getElementById("oldSyllBtn");
  if (oldBtn) {
    oldBtn.textContent = prefs.includeOld ? "含舊課程　開" : "含舊課程　關";
    oldBtn.classList.toggle("on-toggle", !!prefs.includeOld);
  }
  const legendSum = document.querySelector("#view-ability .axis-legend summary");
  if (legendSum) {
    const n = axesFor(weakPaperId()).length;
    legendSum.textContent = n + " 軸課題對照";
  }
  renderRadar();
  renderTagFocus();
  const paper = weakPaperId();
  const items0 = excerptItems();
  const box = document.getElementById("weakBox");
  if (markedPaperCount(paper) === 0) {
    box.innerHTML = "<p class=\"hint\">去進度標記" + paperLabel(paper) + "先出圖同功課。</p>";
    return;
  }
  let items = items0;
  if (radarAxis) {
    const ax = axesFor(weakPaperId()).find(a => a.id === radarAxis);
    if (ax) items = items.filter(it => it.axisPart === ax.part && ax.topics.includes(it.topic));
  }
  const arrange = document.getElementById("weakArrange").value;
  const emptyHint = prefs.weakMing ? "未有明返題。" : "未有符合色插嘅能力記錄。";
  if (!items.length && !(box.dataset.topic || "")) {
    box.innerHTML = "<p class=\"hint\">" + emptyHint + "</p>";
    return;
  }
  items = sortWeakList(items, arrange);
  const head = "<thead><tr><th>年</th><th>題</th><th>部</th><th>課題</th><th>命中率</th><th></th><th>錯因</th></tr></thead>";
  const MIX_CAP = 120;
  const showAll = box.dataset.all === "1";
  const tableBlock = list => "<div style=\"overflow:auto\"><table class=\"data-table\">" + head + "<tbody>" + list.map(itemRowHtml).join("") + "</tbody></table></div>";
  const capNote = (shown, total) => {
    if (total <= shown) return "<p class=\"hint\">列出 " + shown + " 題</p>";
    return "<p class=\"hint\">列出 " + shown + "／" + total + " 題　<button type=\"button\" class=\"ghost\" id=\"weakMore\">顯示其餘 " + (total - shown) + " 題</button></p>";
  };
  const nextHtml = topic => topicNextHtml(paper, topic, head);
  if (arrange === "year") {
    const years = [...new Set(items.map(x => x.y))].sort((a, b) => b - a);
    const total = items.length;
    const vis = showAll || total <= MIX_CAP ? items : items.slice(0, MIX_CAP);
    let html = capNote(vis.length, total);
    years.forEach(y => {
      const list = vis.filter(x => x.y === y);
      if (!list.length) return;
      html += "<h3 class=\"sec-title\">" + y + "（" + list.length + "）</h3>" + tableBlock(list);
    });
    const focus = box.dataset.topic || "";
    if (focus) html += nextHtml(focus);
    box.innerHTML = html || "<p class=\"hint\">" + emptyHint + "</p>";
    return;
  }
  const counts = {};
  items.forEach(it => { counts[it.topic] = (counts[it.topic] || 0) + 1; });
  const ranked = Object.entries(counts).sort((a, b) => b[1] - a[1]);
  const top = ranked.slice(0, 8);
  const rest = ranked.slice(8).reduce((n, x) => n + x[1], 0);
  const max = top[0] ? top[0][1] : 1;
  const bars = top.map(([t, n]) =>
    "<div class=\"bar-row\" data-weak-topic=\"" + esc(t) + "\"><span>" + esc(topicLabel(t)) + "</span><div class=\"bar-track\"><i style=\"width:" + Math.round(n * 100 / max) + "%\"></i></div><b>" + n + "</b></div>"
  ).join("") + (rest ? "<div class=\"sub\">其他課題 " + rest + " 題</div>" : "");
  const focus = box.dataset.topic || "";
  const pool = focus ? items.filter(x => x.topic === focus) : items;
  const vis = (focus || showAll || pool.length <= MIX_CAP) ? pool : pool.slice(0, MIX_CAP);
  const mingLab = prefs.weakMing ? "明返　" : "";
  box.innerHTML = bars + (focus ? "<p class=\"hint\">而家睇：" + mingLab + esc(topicLabel(focus)) + "　<button class=\"ghost\" id=\"weakClear\">顯示全部</button></p>" : (prefs.weakMing ? "<p class=\"hint\">而家睇明返。撘課題條出未做建議。</p>" : "<p class=\"hint\">撘課題條先出未做建議（淺→深）。</p>")) +
    capNote(vis.length, pool.length) +
    tableBlock(vis) +
    (focus ? nextHtml(focus) : "");
}

function topicNextUnseen(paper, topic, limit) {
  const today = todayIso();
  const out = [];
  if (paper === "p1") {
    for (const y of YEARS) {
      if (getDate("p1", y) === today) continue;
      for (const q of allQs("p1", y)) {
        if (p1MainTopic(y, q) !== topic) continue;
        if (skipOldQ(y, q, topic)) continue;
        if (getCell("p1", y, q).s) continue;
        const subs = p1Subs(y, q);
        const sec = (subs[0] && subs[0].sec) || (q <= 9 ? "甲一" : q <= 14 ? "甲二" : "乙");
        out.push({ paper: "p1", y: y, q: q, topic: topic, part: sec, pct: p1HitPct(y, q) });
      }
    }
  } else if (paper === "m2") {
    const want = M2_FILTER_ALIAS[topic] || [topic];
    const seen = new Set();
    for (const x of m2Items()) {
      if (!want.includes(x.topic)) continue;
      const k = x.y + ":" + x.q;
      if (seen.has(k)) continue;
      seen.add(k);
      if (getDate("m2", x.y) === today) continue;
      if (getCell("m2", x.y, x.q).s) continue;
      out.push({ paper: "m2", y: x.y, q: x.q, topic: m2MainTopic(x.y, x.q) || x.topic, part: x.sec || "", pct: m2HitPct(x.y, x.q) });
    }
  } else {
    for (const it of (P2_TOPICS.items || [])) {
      if (it.topic !== topic) continue;
      if (isHexQ(it.y, it.q) || skipOldQ(it.y, it.q, it.topic)) continue;
      if (getDate("p2", it.y) === today) continue;
      if (getCell("p2", it.y, it.q).s) continue;
      out.push({ paper: "p2", y: it.y, q: it.q, topic: topic, part: it.part || (it.q <= 30 ? "甲" : "乙"), pct: p2Hit(it.y, it.q) });
    }
  }
  out.sort((a, b) => {
    const ap = a.pct == null ? -1 : a.pct, bp = b.pct == null ? -1 : b.pct;
    if (ap !== bp) return bp - ap;
    return b.y - a.y || a.q - b.q;
  });
  return out.slice(0, limit || 5);
}
function topicSpanLabel() {
  return prefs.hkSpan === "5" && typeof hkSpanLabel === "function" ? hkSpanLabel() : "所有合計";
}
function inHkSpan(y) {
  if (prefs.hkSpan !== "5" || typeof hkSpanYears !== "function") return true;
  const ys = hkSpanYears();
  return !ys || ys.indexOf(+y) >= 0;
}
function renderItemTopics() {
  const paper = document.getElementById("itemPaper").value;
  const wrap = document.getElementById("itemTopicBox");
  const box = document.getElementById("itemTopics");
  const sum = document.getElementById("itemTopicSummary");
  if (!wrap || !box) return;
  paintItemP1TopicBtn();
  if (typeof paintHkSpan === "function") paintHkSpan();
  if (wrap.dataset.paper !== paper) { wrap.open = false; wrap.dataset.paper = paper; }
  if (paper === "p1") {
    wrap.hidden = false;
    if (sum) sum.textContent = "卷一課題表現（" + topicSpanLabel() + "）";
    const rows = sortTopicRows(window.P1_TOPICS && P1_TOPICS.freq || []).map(f => {
      const items = p1Items().filter(x => p1PartOfSec(x.sec) === f.part && x.topic === f.topic && inHkSpan(x.y));
      const qs = {};
      items.forEach(x => { qs[x.y + ":" + x.q] = 1; });
      if (prefs.hkSpan === "5" && Object.keys(qs).length < 2) return { part: f.part, topic: f.topic, avg: null, n: Object.keys(qs).length, old: OLD_TOPICS.has(f.topic) };
      let hk = 0, m = 0, n = 0;
      items.forEach(x => {
        if (x.hk == null || x.hk === "" || !x.marks) return;
        hk += x.hk; m += x.marks; n++;
      });
      if (!m) return null;
      return { part: f.part, topic: f.topic, avg: hk / m * 100, n: n, old: OLD_TOPICS.has(f.topic) };
    }).filter(Boolean).sort((a, b) => (b.avg == null ? -1 : b.avg) - (a.avg == null ? -1 : a.avg) || a.part.localeCompare(b.part));
    box.innerHTML = "<div style=\"overflow:auto\"><table class=\"data-table\"><thead><tr><th>部</th><th>課題</th><th>平均得分率</th><th>分部數</th></tr></thead><tbody>" +
      rows.map(r => "<tr class=\"" + (r.avg == null ? "" : bandClass(r.avg)) + "\"><td>" + sectionLabel(r.part) + "</td><td>" + esc(topicLabel(r.topic)) + (r.old ? "　<span class='sub'>舊課程</span>" : "") + "</td><td>" + (r.avg == null ? "—" : Math.round(r.avg) + "%") + "</td><td>" + r.n + "</td></tr>").join("") +
      "</tbody></table></div><p class=\"hint\">按全港得分率（分數加權）由高至低。綠 ≥60%、黃 41–59%、紅 ≤40%。近 5 年少過 2 題顯示 —。</p>";
    return;
  }
  if (paper === "m2") {
    wrap.hidden = false;
    if (sum) sum.textContent = "M2 課題表現（" + topicSpanLabel() + "）";
    const rows = ((window.M2_TOPICS && M2_TOPICS.freq) || []).map(f => {
      const items = m2Items().filter(x => x.topic === f.topic && inHkSpan(x.y));
      const qs = {};
      items.forEach(x => { qs[x.y + ":" + x.q] = 1; });
      const ax = M2_AXES.find(a => a.topics.includes(f.topic));
      if (prefs.hkSpan === "5" && Object.keys(qs).length < 2) return { part: ax ? axisLabel(ax.name) : "", topic: f.topic, avg: null, n: Object.keys(qs).length };
      let hk = 0, m = 0, n = 0;
      items.forEach(x => {
        if (x.hk == null || x.hk === "" || !x.marks) return;
        hk += Number(x.hk); m += x.marks; n++;
      });
      if (!m) return null;
      return { part: ax ? axisLabel(ax.name) : "", topic: f.topic, avg: hk / m * 100, n: n };
    }).filter(Boolean).sort((a, b) => (b.avg == null ? -1 : b.avg) - (a.avg == null ? -1 : a.avg) || a.topic.localeCompare(b.topic));
    box.innerHTML = "<div style=\"overflow:auto\"><table class=\"data-table\"><thead><tr><th>軸</th><th>課題</th><th>平均得分率</th><th>分部數</th></tr></thead><tbody>" +
      rows.map(r => "<tr class=\"" + (r.avg == null ? "" : bandClass(r.avg)) + "\"><td>" + esc(r.part) + "</td><td>" + esc(topicLabel(r.topic)) + "</td><td>" + (r.avg == null ? "—" : Math.round(r.avg) + "%") + "</td><td>" + r.n + "</td></tr>").join("") +
      "</tbody></table></div><p class=\"hint\">按全港得分率（分數加權）由高至低。綠 ≥60%、黃 41–59%、紅 ≤40%。近 5 年少過 2 題顯示 —。樣本／練習唔入。</p>";
    return;
  }
  if (paper !== "p2") { wrap.hidden = true; box.innerHTML = ""; return; }
  wrap.hidden = false;
  if (sum) sum.textContent = "卷二課題表現（" + topicSpanLabel() + "）";
  const rows = sortTopicRows(P2_TOPICS.freq || []).map(f => {
    const items = (P2_TOPICS.items || []).filter(x => x.part === f.part && x.topic === f.topic && inHkSpan(x.y));
    if (prefs.hkSpan === "5" && items.length < 2) return { part: f.part, topic: f.topic, avg: null, n: items.length, old: OLD_TOPICS.has(f.topic) };
    const pcts = items.map(x => p2Hit(x.y, x.q)).filter(p => p != null);
    if (!pcts.length) return null;
    const avg = pcts.reduce((a, b) => a + b, 0) / pcts.length;
    return { part: f.part, topic: f.topic, avg: avg, n: pcts.length, old: OLD_TOPICS.has(f.topic) };
  }).filter(Boolean).sort((a, b) => (b.avg == null ? -1 : b.avg) - (a.avg == null ? -1 : a.avg) || a.part.localeCompare(b.part));
  box.innerHTML = "<div style=\"overflow:auto\"><table class=\"data-table\"><thead><tr><th>部</th><th>課題</th><th>平均命中率</th><th>題數</th></tr></thead><tbody>" +
    rows.map(r => "<tr class=\"" + (r.avg == null ? "" : bandClass(r.avg)) + "\"><td>" + sectionLabel(r.part) + "</td><td>" + esc(topicLabel(r.topic)) + (r.old ? "　<span class='sub'>舊課程</span>" : "") + "</td><td>" + (r.avg == null ? "—" : Math.round(r.avg) + "%") + "</td><td>" + r.n + "</td></tr>").join("") +
    "</tbody></table></div><p class=\"hint\">按全港命中率由高至低。綠 ≥60%、黃 41–59%、紅 ≤40%。近 5 年少過 2 題顯示 —。</p>";
}

const STRANDS = [
  { id: "alg", zh: "數與代數", en: "Number and Algebra", color: "#8c6a3a", ink: "#fff" },
  { id: "meas", zh: "度量圖形", en: "Measures and Figures", color: "#5d738c", ink: "#fff" },
  { id: "coord", zh: "坐標幾何", en: "Coordinate Geometry", color: "#a65d3f", ink: "#fff" },
  { id: "stat", zh: "統計與概率", en: "Statistics and Probability", color: "#1f6f6a", ink: "#fff" }
];
const M2_STRANDS = [
  { id: "m2-base", zh: "基礎知識", en: "Foundation", color: "#d9d0c3", ink: "#1c1915" },
  { id: "m2-trig", zh: "三角學", en: "Trigonometry", color: "#5d738c", ink: "#fff" },
  { id: "m2-diff", zh: "微分", en: "Differentiation", color: "#1f6f6a", ink: "#fff" },
  { id: "m2-int", zh: "積分", en: "Integration", color: "#a65d3f", ink: "#fff" },
  { id: "m2-alg", zh: "矩陣與方程組", en: "Matrices and Systems", color: "#7d6a8a", ink: "#fff" },
  { id: "m2-vec", zh: "向量", en: "Vectors", color: "#6b7040", ink: "#fff" }
];
const strandPick = {};
function strandOfTopic(paper, part, topic) {
  if (paper === "m2") {
    const ax = M2_AXES.find(a => a.topics.includes(topic));
    return ax ? ax.id : "";
  }
  const ax = axisOf(part, topic) || AXES.find(a => a.topics.includes(topic));
  if (!ax) return "";
  if (ax.id === "a-alg" || ax.id === "b-alg") return "alg";
  if (ax.id === "a-meas" || ax.id === "b-shape") return "meas";
  if (ax.id === "a-coord" || ax.id === "b-coord") return "coord";
  if (ax.id === "a-stat" || ax.id === "b-stat") return "stat";
  return "";
}
function strandYearStat(paper, year, cat) {
  const marks = {};
  const got = {};
  const base = {};
  cat.forEach(c => { marks[c.id] = 0; got[c.id] = 0; base[c.id] = 0; });
  if (paper === "p2") {
    (P2_TOPICS.items || []).filter(x => x.y === year).forEach(x => {
      const id = strandOfTopic(paper, x.part, x.topic);
      if (!id || !Object.prototype.hasOwnProperty.call(marks, id)) return;
      marks[id] += 1;
      const pct = p2Hit(year, x.q);
      if (pct != null) { got[id] += pct; base[id] += 100; }
    });
  } else {
    const items = paper === "p1" ? p1Items() : m2Items();
    items.filter(x => x.y === year && x.marks).forEach(x => {
      const part = paper === "p1" ? p1PartOfSec(x.sec) : "";
      const id = strandOfTopic(paper, part, x.topic);
      if (!id || !Object.prototype.hasOwnProperty.call(marks, id)) return;
      marks[id] += +x.marks;
      if (x.hk != null && x.hk !== "") { got[id] += +x.hk; base[id] += +x.marks; }
    });
  }
  const total = cat.reduce((s, c) => s + marks[c.id], 0) || 1;
  const share = {};
  const rate = {};
  cat.forEach(c => {
    share[c.id] = marks[c.id] / total * 100;
    rate[c.id] = base[c.id] ? got[c.id] / base[c.id] * 100 : null;
  });
  return { year: year, share: share, rate: rate, marks: marks, got: got, base: base };
}
function strandBar(cat, share, thin) {
  return "<div class=\"strand-bar" + (thin ? " thin" : "") + "\">" + cat.map(c => {
    const w = share[c.id] || 0;
    const lab = !thin && w >= 14 ? Math.round(w) + "%" : "";
    return "<span style=\"flex:0 0 " + w + "%;background:" + c.color + ";color:" + c.ink + "\">" + lab + "</span>";
  }).join("") + "</div>";
}
function strandName(c) { return prefs.lang === "en" ? c.en : c.zh; }
function strandSentence(cat, pooled, first, last) {
  let top = cat[0], low = null;
  cat.forEach(c => {
    if ((pooled.share[c.id] || 0) > (pooled.share[top.id] || 0)) top = c;
    if (pooled.rate[c.id] == null) return;
    if (!low || pooled.rate[c.id] < pooled.rate[low.id]) low = c;
  });
  let s = strandName(top) + "佔比 " + Math.round(pooled.share[top.id] || 0) + "%";
  if (low) s += "，得分率最低是" + strandName(low) + " " + Math.round(pooled.rate[low.id]) + "%";
  s += "。";
  if (!first || !last || first.year === last.year) return s + "結構穩定。";
  let up = null, down = null;
  cat.forEach(c => {
    const d = (last.share[c.id] || 0) - (first.share[c.id] || 0);
    if (!up || d > up.d) up = { c: c, d: d };
    if (!down || d < down.d) down = { c: c, d: d };
  });
  if (up.d < 3 && down.d > -3) return s + "結構穩定。";
  const bits = [];
  if (up.d >= 3) bits.push(strandName(up.c) + "佔比升 " + Math.round(up.d) + "%");
  if (down.d <= -3) bits.push(strandName(down.c) + "佔比跌 " + Math.round(-down.d) + "%");
  return s + bits.join("，") + "。";
}
function renderStrandShare() {
  const box = document.getElementById("strandBox");
  const body = document.getElementById("strandBody");
  const fromSel = document.getElementById("strandFrom");
  const toSel = document.getElementById("strandTo");
  if (!box || !body || !fromSel || !toSel) return;
  const paper = document.getElementById("itemPaper").value;
  if (paper === "m1") { box.hidden = true; return; }
  box.hidden = false;
  const cat = paper === "m2" ? M2_STRANDS : STRANDS;
  const years = YEARS.filter(y => {
    if (paper === "p2") return (P2_TOPICS.items || []).some(x => x.y === y);
    if (paper === "p1") return p1Items().some(x => x.y === y && x.marks);
    return m2Items().some(x => x.y === y && x.marks);
  });
  if (!years.length) { body.innerHTML = "<p class=\"hint\">未有資料</p>"; return; }
  const recent = years.slice(-5);
  const pick = strandPick[paper] || { from: recent[0], to: recent[recent.length - 1] };
  let from = years.includes(pick.from) ? pick.from : recent[0];
  let to = years.includes(pick.to) ? pick.to : recent[recent.length - 1];
  if (from > to) { const t = from; from = to; to = t; }
  strandPick[paper] = { from: from, to: to };
  const opt = years.slice().reverse().map(y => "<option value=\"" + y + "\">" + y + "</option>").join("");
  fromSel.innerHTML = opt;
  toSel.innerHTML = opt;
  fromSel.value = String(from);
  toSel.value = String(to);
  const span = years.filter(y => y >= from && y <= to);
  const rows = span.map(y => strandYearStat(paper, y, cat));
  const pooledMarks = {};
  const pooledGot = {};
  const pooledBase = {};
  cat.forEach(c => { pooledMarks[c.id] = 0; pooledGot[c.id] = 0; pooledBase[c.id] = 0; });
  rows.forEach(r => cat.forEach(c => {
    pooledMarks[c.id] += r.marks[c.id];
    pooledGot[c.id] += r.got[c.id];
    pooledBase[c.id] += r.base[c.id];
  }));
  const total = cat.reduce((s, c) => s + pooledMarks[c.id], 0) || 1;
  const pooled = { share: {}, rate: {} };
  cat.forEach(c => {
    pooled.share[c.id] = pooledMarks[c.id] / total * 100;
    pooled.rate[c.id] = pooledBase[c.id] ? pooledGot[c.id] / pooledBase[c.id] * 100 : null;
  });
  const legend = "<div class=\"strand-legend\">" + cat.map(c => {
    const rate = pooled.rate[c.id] == null ? "—" : Math.round(pooled.rate[c.id]) + "%";
    return "<span><b style=\"background:" + c.color + "\"></b>" + esc(strandName(c)) + " " + Math.round(pooled.share[c.id] || 0) + "% · 得分率 " + rate + "</span>";
  }).join("") + "</div>";
  const yearsHtml = rows.slice().reverse().map(r => "<div class=\"strand-year\"><em>" + r.year + "</em>" + strandBar(cat, r.share, true) + "</div>").join("");
  body.innerHTML = strandBar(cat, pooled.share, false) + legend + yearsHtml +
    "<p class=\"hint\">" + esc(strandSentence(cat, pooled, rows[0], rows[rows.length - 1])) + "</p>";
}
const _renderItemsStrand = renderItems;
renderItems = function () {
  const paper = document.getElementById("itemPaper").value;
  const freq = document.getElementById("freqBox");
  if (freq) freq.hidden = paper === "m1";
  try { _renderItemsStrand(); } catch (e) { console.error(e); }
  try { if (typeof renderItemFreq === "function") renderItemFreq(); } catch (e) { console.error(e); }
  try { if (typeof renderScatter === "function") renderScatter(); } catch (e) { console.error(e); }
  try { renderStrandShare(); } catch (e) { console.error(e); }
};
const itemPaperEl = document.getElementById("itemPaper");
if (itemPaperEl) itemPaperEl.addEventListener("change", () => renderItems());
const itemJumps = document.getElementById("itemJumps");
if (itemJumps) itemJumps.addEventListener("click", function (e) {
  const btn = e.target.closest("[data-item-jump]");
  if (!btn) return;
  const el = document.getElementById(btn.dataset.itemJump);
  if (!el) return;
  if (el.tagName === "DETAILS") el.open = true;
  el.scrollIntoView({ behavior: "smooth", block: "start" });
  if (btn.dataset.itemJump === "freqBox") el.open = true;
});
let scatterPick = "";
const scatterBody = document.getElementById("scatterBody");
if (scatterBody && !scatterBody.dataset.bound) {
  scatterBody.dataset.bound = "1";
  scatterBody.addEventListener("click", function (e) {
    const dot = e.target.closest(".scatter-dot");
    if (!dot) return;
    scatterPick = scatterPick === dot.dataset.topic ? "" : dot.dataset.topic;
    renderScatter();
  });
}
try { renderStrandShare(); } catch (e) {}
const strandBoxEl = document.getElementById("strandBox");
if (strandBoxEl && !strandBoxEl.dataset.bound) {
  strandBoxEl.dataset.bound = "1";
  strandBoxEl.addEventListener("change", e => {
    if (e.target.id !== "strandFrom" && e.target.id !== "strandTo") return;
    const paper = document.getElementById("itemPaper").value;
    strandPick[paper] = { from: +document.getElementById("strandFrom").value, to: +document.getElementById("strandTo").value };
    renderStrandShare();
  });
}

function renderTagFocus() {
  const el = document.getElementById("tagFocus");
  if (!el) return;
  const paper = weakPaperId();
  const items = [];
  YEARS.forEach(y => {
    allQs(paper, y).forEach(q => {
      const c = getCell(paper, y, q);
      if (!(c.s === 1 || c.s === 2)) return;
      const tags = c.tags || [];
      if (!tags.length) return;
      let topic = "";
      let axisPart = "";
      if (paper === "p1") {
        topic = p1MainTopic(y, q) || "";
        const subs = p1Subs(y, q);
        axisPart = p1PartOfSec((subs[0] && subs[0].sec) || "");
      } else if (paper === "m2") {
        topic = m2MainTopic(y, q) || "";
        axisPart = "M2";
      } else {
        if (isHexQ(y, q)) return;
        topic = topicOf(y, q) || "";
        axisPart = q <= 30 ? "甲" : "乙";
      }
      if (!topic || topic === "未分類" || skipOldTopic(topic)) return;
      items.push({ topic: topic, axisPart: axisPart, tags: tags });
    });
  });
  let rows = items;
  if (radarAxis) {
    const ax = axesFor(paper).find(a => a.id === radarAxis);
    if (ax) rows = rows.filter(it => it.axisPart === ax.part && ax.topics.includes(it.topic));
  }
  const byTopic = new Map();
  rows.forEach(it => {
    const row = byTopic.get(it.topic) || { n: 0, tags: {} };
    row.n += 1;
    it.tags.forEach(id => { row.tags[id] = (row.tags[id] || 0) + 1; });
    byTopic.set(it.topic, row);
  });
  const ranked = [];
  byTopic.forEach((row, topic) => {
    if (row.n < 3) return;
    let best = "", bestN = 0;
    Object.keys(row.tags).forEach(id => { if (row.tags[id] > bestN) { best = id; bestN = row.tags[id]; } });
    if (!bestN) return;
    const name = (TAGS.find(t => t[0] === best) || [])[1] || best;
    ranked.push({ topic: topic, name: name, n: bestN, total: row.n });
  });
  ranked.sort((a, b) => b.n - a.n || b.total - a.total || a.topic.localeCompare(b.topic, "zh"));
  const top = ranked.slice(0, 8);
  if (!top.length) { el.hidden = true; el.innerHTML = ""; return; }
  el.hidden = false;
  el.innerHTML = "<h3 class=\"sec-title\">錯因</h3>" + top.map(r =>
    "<div class=\"tag-line\"><span>" + esc(topicLabel(r.topic)) + "</span><b>" + esc(r.name) + " " + r.n + "/" + r.total + "</b></div>"
  ).join("");
}
function classEligible(pr, paper) {
  return markedCountOf(pr, paper) >= classMinFor(paper);
}

(function () {
  const el = document.querySelector("#view-ability .axis-legend summary");
  try {
    if (el && typeof weakPaperId === "function")
      el.textContent = weakPaperId() === "m2" ? "6 軸課題對照" : "8 軸課題對照";
  } catch (e) {}
  try {
    if (typeof currentView !== "undefined" && currentView === "ability" && typeof renderRadar === "function") renderRadar();
    if (typeof currentView !== "undefined" && currentView === "items" && typeof renderItemTopics === "function") renderItemTopics();
  } catch (e) {}
})();


function scatterRows(paper) {
  const by = {};
  const items = paper === "p2" ? (window.P2_TOPICS && P2_TOPICS.items || []) : paper === "m2" ? m2Items() : p1Items();
  items.forEach(function (x) {
    if (paper === "p2") {
      const rate = p2Hit(x.y, x.q);
      if (rate == null) return;
      const a = by[x.topic] || (by[x.topic] = { topic: x.topic, w: 0, s: 0, n: 0 });
      a.w += 1; a.s += rate; a.n += 1;
    } else {
      if (x.hk == null || x.hk === "" || !x.marks) return;
      const a = by[x.topic] || (by[x.topic] = { topic: x.topic, w: 0, s: 0, n: 0 });
      a.w += Number(x.marks) || 0;
      a.s += Number(x.hk) / x.marks * 100 * (Number(x.marks) || 0);
      a.n += 1;
    }
  });
  return Object.keys(by).map(function (k) {
    const a = by[k];
    return { topic: a.topic, avg: a.w ? a.s / a.w : null, weight: a.w, n: a.n };
  }).filter(function (r) { return r.avg != null && r.n >= 2; });
}
function topicYearRates(paper, topic) {
  const pack = paper === "p1" ? window.P1_TOPICS : paper === "m2" ? window.M2_TOPICS : window.P2_TOPICS;
  const years = (pack && pack.years) || [];
  const items = paper === "p2" ? (pack.items || []) : paper === "m2" ? m2Items() : p1Items();
  return years.map(function (y) {
    const list = items.filter(function (x) { return x.topic === topic && x.y === y; });
    if (!list.length) return { y: y, rate: null, marks: 0 };
    if (paper === "p2") {
      const rates = list.map(function (x) { return p2Hit(x.y, x.q); }).filter(function (r) { return r != null; });
      return { y: y, rate: rates.length ? rates.reduce(function (a, b) { return a + b; }, 0) / rates.length : null, marks: list.length };
    }
    let hk = 0, m = 0;
    list.forEach(function (x) { if (x.hk != null && x.hk !== "" && x.marks) { hk += Number(x.hk); m += Number(x.marks); } });
    return { y: y, rate: m ? hk / m * 100 : null, marks: m };
  });
}
function topicTrendSvg(paper, topic) {
  const rows = topicYearRates(paper, topic);
  const W = 640, H = 168, L = 36, R = 12, T = 18, B = 28;
  const n = rows.length || 1;
  const xOf = function (i) { return L + i / Math.max(1, n - 1) * (W - L - R); };
  const yOf = function (v) { return T + (1 - v / 100) * (H - T - B); };
  const color = function (avg) {
    const b = bandOf(avg);
    return b === "hi" ? "#2c6b38" : b === "lo" ? "#a33b2c" : "#8a6a12";
  };
  let lines = "", pts = "";
  for (let i = 0; i < rows.length; i++) {
    const a = rows[i];
    if (a.rate == null) continue;
    let j = i + 1;
    while (j < rows.length && rows[j].rate == null) j++;
    if (j < rows.length && j === i + 1) {
      lines += "<line x1=\"" + xOf(i).toFixed(1) + "\" y1=\"" + yOf(a.rate).toFixed(1) + "\" x2=\"" + xOf(j).toFixed(1) + "\" y2=\"" + yOf(rows[j].rate).toFixed(1) + "\" stroke=\"#1c1915\" stroke-width=\"1.5\" />";
    }
    pts += "<circle cx=\"" + xOf(i).toFixed(1) + "\" cy=\"" + yOf(a.rate).toFixed(1) + "\" r=\"4\" fill=\"" + color(a.rate) + "\" />";
    pts += "<text x=\"" + xOf(i).toFixed(1) + "\" y=\"" + (yOf(a.rate) - 7).toFixed(1) + "\" text-anchor=\"middle\">" + Math.round(a.rate) + "</text>";
  }
  const years = rows.filter(function (_, i) { return i % 2 === 0 || i === rows.length - 1; }).map(function (r) {
    const i = rows.indexOf(r);
    return "<text x=\"" + xOf(i).toFixed(1) + "\" y=\"" + (H - 8) + "\" text-anchor=\"middle\">" + String(r.y).slice(2) + "</text>";
  }).join("");
  const named = typeof topicLabel === "function" ? topicLabel(topic) : topic;
  const got = rows.filter(function (r) { return r.rate != null; });
  const marks = got.reduce(function (n, r) { return n + r.marks; }, 0);
  const avg = marks ? got.reduce(function (n, r) { return n + r.rate * r.marks; }, 0) / marks : 0;
  const first = rows[0] ? rows[0].y : "";
  const last = rows.length ? rows[rows.length - 1].y : "";
  const unit = paper === "p2" ? "題" : "分";
  const sum = first + "–" + last + "　出過 " + got.length + " 年　平均 " + Math.round(avg) + "%　合計 " + marks + " " + unit;
  return "<h4 class=\"scatter-trend-h\">" + esc(named) + "</h4><div class=\"scatter-wrap\"><svg class=\"scatter-svg trend\" viewBox=\"0 0 " + W + " " + H + "\">" +
    "<line x1=\"" + L + "\" y1=\"" + yOf(60) + "\" x2=\"" + (W - R) + "\" y2=\"" + yOf(60) + "\" stroke=\"#efe8dc\" />" +
    "<line x1=\"" + L + "\" y1=\"" + yOf(40) + "\" x2=\"" + (W - R) + "\" y2=\"" + yOf(40) + "\" stroke=\"#efe8dc\" />" +
    lines + pts + years + "</svg></div><p class=\"scatter-note hint\">" + esc(sum) + "。沒有出題的年份留空，不連線。</p>";
}
function renderScatter() {
  const paper = document.getElementById("itemPaper").value;
  const box = document.getElementById("scatterBox");
  const body = document.getElementById("scatterBody");
  const sum = document.getElementById("scatterSummary");
  if (!box || !body) return;
  if (paper === "m1") { box.hidden = true; body.innerHTML = ""; return; }
  box.hidden = false;
  const title = paper === "p1" ? "卷一課題難度與佔分" : paper === "m2" ? "M2 課題難度與佔分" : "卷二課題難度與題數";
  if (sum) sum.textContent = title;
  const rows = scatterRows(paper);
  if (!rows.length) { body.innerHTML = "<p class=\"hint\">資料不足。</p>"; return; }
  const maxW = Math.max.apply(null, rows.map(function (r) { return r.weight; }));
  const yMax = Math.ceil(maxW / 10) * 10 || 10;
  const W = 640, H = 380, L = 52, R = 16, T = 22, B = 36;
  const xOf = function (v) { return L + v / 100 * (W - L - R); };
  const yOf = function (v) { return T + (1 - v / yMax) * (H - T - B); };
  const color = function (avg) {
    const b = bandOf(avg);
    return b === "hi" ? "#2c6b38" : b === "lo" ? "#a33b2c" : "#8a6a12";
  };
  const priority = rows.slice().sort(function (a, b) { return (b.weight * (100 - b.avg)) - (a.weight * (100 - a.avg)); }).slice(0, 5);
  const labelSet = {};
  priority.forEach(function (r) { labelSet[r.topic] = 1; });
  const dots = rows.map(function (r) {
    const x = xOf(r.avg), y = yOf(r.weight);
    const name = typeof topicLabel === "function" ? topicLabel(r.topic) : r.topic;
    const on = scatterPick === r.topic ? " on" : "";
    const label = labelSet[r.topic] || scatterPick === r.topic
      ? "<text x=\"" + (x + 8) + "\" y=\"" + (y - 6) + "\">" + esc(name) + "</text>" : "";
    return "<circle class=\"scatter-dot" + on + "\" data-topic=\"" + esc(r.topic) + "\" cx=\"" + x.toFixed(1) + "\" cy=\"" + y.toFixed(1) + "\" r=\"5\" fill=\"" + color(r.avg) + "\"></circle>" + label;
  }).join("");
  const grid = [0, 25, 50, 75, 100].map(function (v) {
    return "<line x1=\"" + xOf(v) + "\" y1=\"" + T + "\" x2=\"" + xOf(v) + "\" y2=\"" + (H - B) + "\" stroke=\"#efe8dc\" />" +
      "<text x=\"" + xOf(v) + "\" y=\"" + (H - 14) + "\" text-anchor=\"middle\">" + v + "</text>";
  }).join("");
  const yTicks = [0, yMax / 2, yMax].map(function (v) {
    return "<text x=\"" + (L - 8) + "\" y=\"" + (yOf(v) + 4) + "\" text-anchor=\"end\">" + Math.round(v) + "</text>";
  }).join("");
  const quads = "<text class=\"scatter-quad\" x=\"" + (L + 8) + "\" y=\"" + (T + 14) + "\">常考難</text>" +
    "<text class=\"scatter-quad\" x=\"" + (W - R - 8) + "\" y=\"" + (T + 14) + "\" text-anchor=\"end\">常考易</text>" +
    "<text class=\"scatter-quad\" x=\"" + (L + 8) + "\" y=\"" + (H - B - 8) + "\">少考難</text>" +
    "<text class=\"scatter-quad\" x=\"" + (W - R - 8) + "\" y=\"" + (H - B - 8) + "\" text-anchor=\"end\">少考易</text>";
  const svg = "<div class=\"scatter-wrap\"><svg class=\"scatter-svg\" viewBox=\"0 0 " + W + " " + H + "\">" +
    grid + yTicks + quads + dots +
    "<text x=\"" + ((L + W - R) / 2) + "\" y=\"" + (H - 2) + "\" text-anchor=\"middle\">得分率 %</text>" +
    "<text x=\"14\" y=\"" + ((T + H - B) / 2) + "\" text-anchor=\"middle\" transform=\"rotate(-90 14 " + ((T + H - B) / 2) + ")\">" + (paper === "p2" ? "題數" : "合計佔分") + "</text>" +
    "</svg></div>";
  const trend = scatterPick ? topicTrendSvg(paper, scatterPick) : "<p class=\"scatter-pick hint\">撳圓點睇該課題全部年份的得分率。沒有出題的年份留空。</p>";
  body.innerHTML = svg + trend +
    "<p class=\"scatter-note hint\">只標 5 個最常考又最難的課題。圓點一樣大。顏色：綠 ≥60%、黃 41–59%、紅 ≤40%。少於 2 題不出。</p>";
}
function renderItemFreq() {
  const paper = document.getElementById("itemPaper").value;
  const box = document.getElementById("freqBox");
  const body = document.getElementById("freqBody");
  const sum = document.getElementById("freqSummary");
  const btn = document.getElementById("freqBandBtn");
  if (!box || !body) return;
  const wasOpen = box.open;
  const pack = paper === "p1" ? window.P1_TOPICS : paper === "m2" ? window.M2_TOPICS : paper === "p2" ? window.P2_TOPICS : null;
  if (!pack || !pack.items) { box.hidden = true; body.innerHTML = ""; return; }
  box.hidden = false;
  box.open = wasOpen;
  const isMc = paper === "p2";
  const allYears = pack.years || [];
  const years = allYears.slice().reverse();
  const yIdx = allYears.map(function (_, i) { return i; }).reverse();
  const recentIdx = allYears.map(function (_, i) { return i; }).slice(-5);
  const metric = isMc ? "命中率" : "得分率";
  const title = paper === "p1" ? "卷一課題佔分及頻率" : paper === "m2" ? "M2 課題佔分及頻率" : "卷二課題題數";
  if (sum) sum.textContent = title;
  if (btn) {
    btn.textContent = prefs.mcFreqBand ? metric + "色階　開" : metric + "色階　關";
    btn.classList.toggle("on-toggle", !!prefs.mcFreqBand);
  }
  const yearRate = {};
  if (prefs.mcFreqBand) {
    const items = paper === "p1" ? p1Items() : paper === "m2" ? m2Items() : (pack.items || []);
    items.forEach(function (x) {
      let rate = null, w = 1, part = x.part || "";
      if (isMc) rate = p2Hit(x.y, x.q);
      else {
        if (x.hk == null || x.hk === "" || !x.marks) return;
        rate = Number(x.hk) / x.marks * 100;
        w = x.marks;
        part = paper === "p1" ? p1PartOfSec(x.sec) : "M2";
      }
      if (rate == null) return;
      const k = part + "\n" + x.topic + "\n" + x.y;
      const a = yearRate[k] || (yearRate[k] = { s: 0, w: 0 });
      a.s += rate * w;
      a.w += w;
    });
  }
  const live = {};
  const liveOrder = [];
  const src = paper === "p1" ? p1Items() : paper === "m2" ? m2Items() : (pack.items || []);
  src.forEach(function (x) {
    const part = paper === "p1" ? p1PartOfSec(x.sec) : paper === "m2" ? "M2" : (x.part || "");
    const k = part + "\n" + x.topic;
    if (!live[k]) { live[k] = { part: part, topic: x.topic, years: allYears.map(function () { return 0; }), total: 0 }; liveOrder.push(k); }
    const i = allYears.indexOf(x.y);
    const n = isMc ? 1 : (Number(x.marks) || 0);
    if (i >= 0) { live[k].years[i] += n; live[k].total += n; }
  });
  let rows = liveOrder.map(function (k) { return live[k]; });
  if (isMc && prefs.mcIncludeOld === false) rows = rows.filter(function (r) { return !OLD_TOPICS.has(r.topic); });
  if (typeof sortTopicRows === "function" && paper !== "m2") rows = sortTopicRows(rows);
  if (paper === "m2") {
    const order = (window.M2_TOPIC_ORDER || []);
    rows.sort(function (a, b) { return order.indexOf(a.topic) - order.indexOf(b.topic); });
  }
  const partCls = "sticky-col freq-part";
  const topicCls = paper === "m2" ? "sticky-col freq-topic freq-topic-only" : "sticky-col freq-topic";
  const head = "<thead><tr>" + (paper === "m2" ? "" : "<th class=\"" + partCls + "\">部分</th>") + "<th class=\"" + topicCls + "\">課題</th>" +
    years.map(function (y) { return "<th>" + String(y).slice(2) + "</th>"; }).join("") + "<th class=\"freq-sum\">合計</th></tr></thead>";
  const span = years.length + (paper === "m2" ? 2 : 3);
  const bodyHtml = rows.map(function (r, idx) {
    const topic = typeof topicLabel === "function" ? topicLabel(r.topic) : r.topic;
    const recent = recentIdx.reduce(function (n, i) { return n + (r.years[i] || 0); }, 0);
    const rare = recent < (isMc ? 3 : 6) ? " rare" : "";
    let part = r.part;
    if (paper === "m2") {
      const ax = (window.M2_AXES || []).find(function (a) { return a.topics.includes(r.topic); });
      part = ax ? (typeof axisLabel === "function" ? axisLabel(ax.name) : ax.name) : "";
    } else if (typeof sectionLabel === "function") part = sectionLabel(part);
    const cells = yIdx.map(function (i) {
      const n = r.years[i] || 0;
      if (!n) return "<td></td>";
      if (!prefs.mcFreqBand) return "<td>" + n + "</td>";
      const keyPart = paper === "m2" ? "M2" : r.part;
      const a = yearRate[keyPart + "\n" + r.topic + "\n" + allYears[i]];
      const rate = a && a.w ? a.s / a.w : null;
      return "<td class=\"" + bandClass(rate) + "\">" + n + "</td>";
    }).join("");
    let group = "";
    if (paper === "m2") {
      const axOf = function (topic) {
        const ax = (window.M2_AXES || []).find(function (a) { return a.topics.includes(topic); });
        return ax ? (typeof axisLabel === "function" ? axisLabel(ax.name) : ax.name) : "";
      };
      const name = axOf(r.topic);
      const prevName = idx ? axOf(rows[idx - 1].topic) : "";
      if (name && name !== prevName) group = "<tr class=\"freq-axis-row\"><td colspan=\"" + span + "\">" + esc(name) + "</td></tr>";
    }
    const partCell = paper === "m2" ? "" : "<td class=\"" + partCls + "\">" + esc(part) + "</td>";
    return group + "<tr>" + partCell + "<td class=\"" + topicCls + rare + "\">" + esc(topic) + "</td>" + cells + "<td class=\"freq-sum\">" + r.total + "</td></tr>";
  }).join("");
  const rareHint = isMc ? "近五年合計少於 3 題" : "近五年合計少於 6 分";
  body.innerHTML = "<div class=\"freq-scroll\"><table class=\"data-table freq-table\">" + head + "<tbody>" + bodyHtml + "</tbody></table></div>" +
    "<p class=\"hint\">" + rareHint + "的課題底用淺灰，文字顏色不變。色階打開後，有數字的年份格按該年" + metric + "上色：綠 ≥60%、黃 41–59%、紅 ≤40%。空白不上色。數字是每年" + (isMc ? "題數" : "佔分") + "。</p>";
}
