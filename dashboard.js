"use strict";
// THE ROOM DASHBOARD. One module, used by the practice page and the real room page.
// Andre, 30 Nov 2026: the visual at the top, the room's details underneath, linked like an Excel file; every task with
// its own percentage; a hand with fingers closing on one target; a dartboard with the sections as rings.
// Nothing at the top is typed by hand: a task's percentage is set below (or follows its status), a tile is the average
// of its tasks, the pyramid is the average of the tiles that have tasks. Everything from the room is put on screen as
// plain text, never as page code.
(function () {
  const NAMES = { andre:"Andre", mariel:"Mariel", both:"Both", grok:"Grok", chatgpt:"ChatGPT", claude:"Claude" };
  const PEOPLE = ["andre", "mariel", "both", "claude", "chatgpt", "grok"];
  const BANDS = [ // bottom of the pyramid first; the outer ring of the dartboard first
    { key:"foundations",       label:"Foundations: the machines run and are safe", short:"Foundations" },
    { key:"join_know",         label:"Join and know", short:"Join and know" },
    { key:"watch_respond",     label:"Watch and respond", short:"Watch and respond" },
    { key:"voice_money_reach", label:"Voice, money, reach", short:"Voice, money, reach" },
    { key:"target",            label:"The target", short:"The target" },
  ];
  const MARIEL_MAY = ["design", "marketing", "template_message", "test_build"];
  const STEPS = [0, 25, 50, 75, 100];
  let openWhatNow = null; // whose What now? card is open; it stays open while the page redraws
  // Andre, 1 Dec 2026: every task is discussed before it is built. The think tank asks the five W's, in this order.
  const WS = [
    { key:"why",  label:"Why",  ask:"Why do we need it? The operational requirement, for members." },
    { key:"what", label:"What", ask:"What must it achieve? Andre's and Mariel's input." },
    { key:"who",  label:"Who",  ask:"Who does it, who decides, who is it for?" },
    { key:"when", label:"When", ask:"By when, and what comes first?" },
    { key:"how",  label:"How",  ask:"How is it built? The structure: Mariel's." },
  ];

  // A task's own percentage: set by a person below, or read from where the task stands.
  function statusPercent(status) {
    if (status === "live, reported by Claude") return 100;
    if (status === "approved for live by Andre") return 90;
    if (status === "reported by Claude") return 75;
    if (status === "taken by Claude") return 50;
    if (/^approved by/.test(status)) return 25;
    return 0;
  }
  // Mariel, 30 Nov (room task 93): say what the colours and levels mean in a legend; labels in black only.
  const GREEN = "#8fd6a8", AMBER = "#f4d06f", RED = "#f3a599", GREY = "#d3dae3", TARGET = "#a9c9f2", INK = "#111";
  const colour = (p) => p == null ? GREY : p >= 70 ? GREEN : p >= 35 ? AMBER : RED;
  const avg = (xs) => xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : null;

  function compute(data) {
    const filing = data.filing || {}, progress = data.progress || {}, thinking = data.thinking || {}, allSteps = data.steps || {}, agree = data.agree || {};
    // Every task comes in data.tasks (so an old task never falls off the page); older servers send them in messages.
    const tasks = (data.tasks || (data.messages || []).filter((m) => m.kind === "task")).map((t) => {
      const f = filing[t.id] || {}, p = progress[t.id], ws = thinking[t.id] || {}, steps = allSteps[t.id] || [], ag = agree[t.id] || {};
      const stopped = /^stopped/.test(t.status || "");
      // Two yeses open a task, two yeses close it. The one who wrote it (Andre or Mariel) has said yes by writing it.
      const yes = (stage) => { const who = new Set(ag[stage] || []); if (stage === "start") { for (const w of (data.opened || {})[t.id] || []) who.add(w); if (t.author === "andre" || t.author === "mariel") who.add(t.author); } return who; };
      const opened = yes("start"), signed = yes("done");
      const counted = opened.has("andre") && opened.has("mariel"), done = signed.has("andre") && signed.has("mariel");
      // The task's own percentage: the time of the ticked steps over the total; else set by hand; else from its status.
      for (const x of steps) { x.agreedBy = new Set(x.agreed || []); x.joined = x.kind === "step" || (x.agreedBy.has("andre") && x.agreedBy.has("mariel")); }
      const pending = steps.filter((x) => !x.joined && x.state !== "dropped");
      const joined = steps.filter((x) => x.joined && x.state !== "dropped");
      // MVP steps make the task's percentage; Bullseye steps are the next level, counted apart (name a candidate).
      const kept = joined.filter((x) => x.level !== "bullseye"), total = kept.reduce((a, x) => a + Number(x.hours), 0);
      const bKept = joined.filter((x) => x.level === "bullseye"), bTotal = bKept.reduce((a, x) => a + Number(x.hours), 0);
      let percent = kept.length ? Math.round(kept.filter((x) => x.state === "done").reduce((a, x) => a + Number(x.hours), 0) * 100 / total) : (p ? p.percent : statusPercent(t.status || ""));
      if (done) percent = 100; else if (percent >= 100) percent = 99;   // 100 only with both sign-offs
      const hit = yes("bullseye"), bullseyeDone = hit.has("andre") && hit.has("mariel");
      let bullseye = bKept.length ? Math.round(bKept.filter((x) => x.state === "done").reduce((a, x) => a + Number(x.hours), 0) * 100 / bTotal) : null;
      if (bullseyeDone) bullseye = 100; else if (bullseye != null && bullseye >= 100) bullseye = 99;
      const open = (done ? bKept : kept).filter((x) => x.state === "open");
      return { ...t, tile: f.tile || null, owner: f.owner || t.assigned_to, stopped, ws, answered: WS.filter((w) => ws[w.key]).length,
        steps, kept, bKept, pending, total, bTotal, openSteps: open.length, nextStep: open[0] || null, opened, signed, hit, counted, done, bullseye, bullseyeDone,
        percent, setByHand: !!p && !kept.length, note: p ? p.note : "" };
    });
    const proposed = tasks.filter((t) => !t.stopped && !t.counted);
    const live = tasks.filter((t) => !t.stopped && t.counted);
    const tiles = (data.tiles || []).map((tile) => {
      const mine = live.filter((t) => t.tile === tile.key);
      return { ...tile, tasks: mine, open: mine.filter((t) => t.percent < 100).length, done: mine.filter((t) => t.percent === 100).length,
        percent: avg(mine.map((t) => t.percent)), bullseye: avg(mine.filter((t) => t.bullseye != null).map((t) => t.bullseye)) };
    });
    const unfiled = live.filter((t) => !t.tile);
    const bands = BANDS.map((b) => {
      const mine = tiles.filter((t) => t.band === b.key && t.percent != null);
      return { ...b, tiles: tiles.filter((t) => t.band === b.key), percent: avg(mine.map((t) => t.percent)) };
    });
    const withTasks = tiles.filter((t) => t.percent != null), withB = tiles.filter((t) => t.bullseye != null);
    const pyramid = { percent: avg(withTasks.map((t) => t.percent)), bullseye: avg(withB.map((t) => t.bullseye)), counted: withTasks.length, bands };
    const people = {};
    for (const who of PEOPLE) {
      const mine = live.filter((t) => owns(t, who));
      const open = mine.filter((t) => t.percent < 100).sort((a, b) => a.id - b.id);
      people[who] = { who, name: NAMES[who], total: mine.length, done: mine.length - open.length, open: open.length,
        percent: mine.length ? Math.round((mine.length - open.length) * 100 / mine.length) : null, next: open[0] || null, list: open };
    }
    return { tasks, live, proposed, tiles, unfiled, pyramid, people };
  }
  // Whose box a task sits in. "Both" holds the two-approval work: owned by both, or built and waiting for both to test.
  function owns(t, who) {
    if (who === "both") return t.owner === "both" || t.status === "reported by Claude";
    if (t.owner === who) return true;
    if (who === "andre" && (t.status === "waiting for Andre" || t.status === "approved for live by Andre")) return true;
    if (who === "mariel" && t.status === "waiting for approval" && MARIEL_MAY.includes(t.category)) return true;
    return false;
  }

  function el(tag, cls, text) { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
  const SVG = "http://www.w3.org/2000/svg";
  function svgEl(tag, attrs, text) { const n = document.createElementNS(SVG, tag); for (const k in attrs) n.setAttribute(k, attrs[k]); if (text != null) n.textContent = text; return n; }
  const pct = (p) => p == null ? "—" : p + "%";

  // THE ONE SPOT. Five bands, the target at the top, the number worked out from the tiles.
  function pyramidSvg(py) {
    // The pyramid takes the left two thirds; the upper, narrower bands carry their words beside them on the right.
    const W = 560, H = 330, top = 20, bottom = 310, n = py.bands.length, h = (bottom - top) / n, cx = 190, base = 370;
    const svg = svgEl("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": `Pyramid: ${pct(py.percent)} to the target` });
    py.bands.forEach((b, i) => {
      const y0 = bottom - i * h, y1 = y0 - h, w0 = base * (1 - i / n), w1 = base * (1 - (i + 1) / n);
      const pts = `${cx - w0 / 2},${y0} ${cx + w0 / 2},${y0} ${cx + w1 / 2},${y1} ${cx - w1 / 2},${y1}`;
      const fill = i === n - 1 ? TARGET : colour(b.percent), p = i === n - 1 ? py.percent : b.percent;
      svg.append(svgEl("polygon", { points: pts, fill, stroke: "#fff", "stroke-width": 3 }));
      const y = y0 - h / 2 + 5, inside = w1 > 240;
      if (inside) svg.append(svgEl("text", { x: cx, y, "text-anchor": "middle", "font-size": 14, "font-weight": 700, fill: INK }, `${b.short} ${pct(p)}`));
      else {
        svg.append(svgEl("text", { x: cx, y, "text-anchor": "middle", "font-size": 14, "font-weight": 700, fill: INK }, pct(p)));
        svg.append(svgEl("line", { x1: cx + w0 / 2 + 2, y1: y - 4, x2: cx + base / 2 + 14, y2: y - 4, stroke: "#9aa5b4", "stroke-width": 1 }));
        svg.append(svgEl("text", { x: cx + base / 2 + 18, y, "font-size": 13, "font-weight": 700, class: "pic-label" }, b.short));
      }
    });
    return svg;
  }
  // THE DARTBOARD. The sections are the rings, the target is the centre; everything comes to the centre.
  function dartboardSvg(py) {
    const S = 330, c = S / 2, rings = py.bands.slice(0, -1), outer = 155, step = (outer - 30) / rings.length;
    const svg = svgEl("svg", { viewBox: `0 0 ${S} ${S}`, role: "img", "aria-label": `Dartboard: ${pct(py.percent)} at the centre` });
    rings.forEach((b, i) => {
      const r = outer - i * step;
      svg.append(svgEl("circle", { cx: c, cy: c, r, fill: colour(b.percent), stroke: "#fff", "stroke-width": 3 }));
      svg.append(svgEl("text", { x: c, y: c - r + step / 2 + 4, "text-anchor": "middle", "font-size": 11, "font-weight": 700, fill: INK }, `${b.short} ${pct(b.percent)}`));
    });
    svg.append(svgEl("circle", { cx: c, cy: c, r: 30, fill: TARGET, stroke: "#fff", "stroke-width": 3 }));
    svg.append(svgEl("text", { x: c, y: c + 5, "text-anchor": "middle", "font-size": 14, "font-weight": 700, fill: INK }, pct(py.percent)));
    return svg;
  }

  // THE LEGEND (Mariel, room task 93): what each colour means and what each level of the pictures is.
  function legend() {
    const box = el("div", "legend");
    const chip = (c, text) => { const i = el("span", "legend-item"); const sw = el("span", "legend-sw"); sw.style.background = c; i.append(sw, el("span", "", text)); return i; };
    const colours = el("div", "legend-row"); colours.append(el("strong", "", "Colours:"), chip(GREEN, "70% or more done"), chip(AMBER, "35 to 69%"), chip(RED, "under 35%"), chip(GREY, "no agreed tasks yet"), chip(TARGET, "the target: every task signed off by both"));
    const levels = el("div", "legend-row"); levels.append(el("strong", "", "Levels:"),
      el("span", "", "Pyramid from the bottom, dartboard from the outside in: Foundations (system health, back office) → Join and know (member groups, live activity) → Watch and respond (control map, situation room, smart tracking, trips, local crime) → Voice, money, reach (business, marketing and sales, eblockshop) → the target. Each level is the average of its tiles."));
    box.append(colours, levels);
    return box;
  }

  function tileCard(tile, onPick, picked) {
    const b = el("button", "tile" + (picked ? " on" : ""));
    b.type = "button"; b.style.background = colour(tile.percent);
    b.append(el("div", "tile-name", tile.name), el("div", "tile-goal", tile.goal), el("div", "tile-pct", pct(tile.percent)),
      el("div", "tile-count", (tile.tasks.length ? `${tile.open} open · ${tile.done} done` : "no tasks yet") + (tile.eta ? ` · ETA ${tile.eta}` : "") + (tile.bullseye != null ? ` · bullseye ${tile.bullseye}%` : "")));
    b.onclick = () => onPick(tile.key);
    return b;
  }
  function taskLine(t, opts) {
    const line = el("label", "next");
    const tick = el("input"); tick.type = "checkbox"; tick.checked = t.nextStep ? false : t.percent >= 99;
    tick.onchange = () => { tick.disabled = true; if (t.nextStep) opts.onTick(t.nextStep, "done"); else opts.onProgress(t, tick.checked ? 100 : 0, tick.checked ? "ticked off" : "unticked"); };
    const what = t.nextStep ? `#${t.id} ${t.title} → ${t.nextStep.text} (${t.nextStep.hours} h, ${NAMES[t.nextStep.owner] || t.nextStep.owner})` : `#${t.id} ${t.title}`;
    line.append(tick, el("span", "", what), el("span", "meta", ` ${t.percent}% · ${t.answered}/5 W`));
    return line;
  }
  function personBox(p, opts) {
    const box = el("div", "person");
    box.append(el("div", "person-name", p.name), el("div", "person-pct", p.total ? `${p.percent}% of ${p.total} done` : "nothing filed"));
    if (p.next) { box.append(el("div", "meta", "Next:"), taskLine(p.next, opts)); } else box.append(el("div", "meta", "Nothing open."));
    if (p.who === opts.who || (p.who === "both" && (opts.who === "andre" || opts.who === "mariel"))) {
      const b = el("button", "main small", "What now?"); b.type = "button"; b.onclick = () => opts.onWhatNow(p); box.append(b);
    }
    const more = el("button", "small", p.open > 1 ? `All ${p.open} open` : "List"); more.type = "button"; more.onclick = () => opts.onList(p); box.append(more);
    return box;
  }
  // "In a spare moment, click and it says: this is what you've got to do now to get there."
  function whatNowCard(p, opts) {
    const card = el("div", "card whatnow");
    card.append(el("div", "meta", `What now, ${p.name}?`));
    const t = p.next;
    if (!t) { card.append(el("div", "title", "Nothing open for you. Pick a tile and add something, or rest.")); return card; }
    card.append(el("div", "title", `#${t.id} ${t.title}`));
    if (t.body) card.append(el("div", "body", t.body));
    card.append(el("div", "meta", `${t.tile ? "Tile: " + (opts.tileName(t.tile)) : "Not filed under a tile yet"} · ${t.status} · ${t.percent}%`));
    card.append(agreeBlock(t, opts), thinkTank(t, opts, true), stepsBlock(t, opts, true));
    card.append(taskLine(t, opts));
    const close = el("button", "small", "Close"); close.type = "button"; close.onclick = () => { openWhatNow = null; card.remove(); }; card.append(close);
    return card;
  }

  // Draws the dashboard into root. opts: who (signed-in person), picked (tile key or null), onPick(tileKey|null),
  // onProgress(task, percent, note), onWhatNow(person), onList(person).
  function render(root, data, opts) {
    const c = compute(data);
    const tileName = (k) => (c.tiles.find((t) => t.key === k) || {}).name || k;
    const o = { ...opts, tileName };
    root.replaceChildren();
    const head = el("div", "dash-head");
    head.append(el("div", "dash-title", `${pct(c.pyramid.percent)} to the target`),
      el("div", "dash-bull", c.pyramid.bullseye == null ? "Bullseye: no next-level steps yet" : `Bullseye ${pct(c.pyramid.bullseye)}`),
      el("div", "meta", c.pyramid.counted
        ? `100% is when every task on the board is signed off by both Andre and Mariel. Worked out, never typed: a task is its ticked hours over its total (100 only with both sign-offs); a tile is the average of its tasks; the target is the average of the ${c.pyramid.counted} tiles that have tasks.`
        : "No task is filed under a tile yet. File tasks below and the picture fills in."));
    root.append(head);
    const pics = el("div", "dash-pics");
    const left = el("figure", "pic"); left.append(pyramidSvg(c.pyramid), el("figcaption", "meta", "The one spot: everything ends up here."));
    const right = el("figure", "pic dart"); right.append(dartboardSvg(c.pyramid), el("figcaption", "meta", "The dartboard: the sections are the rings, the target is the centre."));
    pics.append(left, right); root.append(pics, legend());
    root.append(el("h2", "", `The fingers: ${c.tiles.length} tiles, each a named small goal with its own percentage. Tap one to see its tasks below.`));
    const grid = el("div", "tiles");
    for (const t of c.tiles) grid.append(tileCard(t, o.onPick, o.picked === t.key));
    if (c.unfiled.length) {
      const u = { key: "__unfiled", name: "Not filed yet", goal: "Give each task a tile below", percent: null, tasks: c.unfiled,
        open: c.unfiled.filter((t) => t.percent < 100).length, done: c.unfiled.filter((t) => t.percent === 100).length };
      grid.append(tileCard(u, o.onPick, o.picked === "__unfiled"));
    }
    root.append(grid);
    if (o.picked) { const b = el("button", "small", "Show all tasks again"); b.type = "button"; b.onclick = () => o.onPick(null); root.append(b); }
    root.append(el("h2", "", "The people and the AIs: what each must do next."));
    const row = el("div", "people");
    for (const who of PEOPLE) row.append(personBox(c.people[who], o));
    root.append(row);
    if (c.proposed.length) {
      root.append(el("h2", "", `Proposed, waiting for both to agree (${c.proposed.length}). Not in any percentage until then: no rabbit holes.`));
      const list = el("div", "proposed");
      for (const t of c.proposed) { const card = el("div", "card"); card.append(el("div", "meta", `#${t.id} · from ${NAMES[t.author]} · for ${NAMES[t.assigned_to]}`), el("div", "title", t.title), agreeBlock(t, o)); list.append(card); }
      root.append(list);
    }
    const slot = el("div", "whatnow-slot"); root.append(slot);
    if (openWhatNow && c.people[openWhatNow]) slot.replaceChildren(whatNowCard(c.people[openWhatNow], o));
    return c;
  }
  function showWhatNow(root, p, opts) { openWhatNow = p.who; const slot = root.querySelector(".whatnow-slot"); slot.replaceChildren(whatNowCard(p, opts)); slot.scrollIntoView({ block: "nearest" }); }

  // THE STEPS on a task: each with its time, owner, due date and tick box; a line to add one. The task's percentage follows.
  function stepsBlock(t, opts, open) {
    const box = el("details", "steps-box"); box.open = !!open;
    const doneH = t.kept.filter((x) => x.state === "done").reduce((a, x) => a + Number(x.hours), 0);
    const pend = (t.pending || []).length;
    const bDone = (t.bKept || []).filter((x) => x.state === "done").length;
    box.append(el("summary", "", (t.kept.length ? `MVP steps: ${t.kept.filter((x) => x.state === "done").length} of ${t.kept.length} ticked · ${doneH} of ${t.total} h` : "Steps: none yet · add the steps and their time")
      + ((t.bKept || []).length ? ` · Bullseye steps: ${bDone} of ${t.bKept.length}` : "") + (pend ? ` · ${pend} in the deviation box waiting for both` : "")));
    const KIND = { step:"", extra:"Extra", bug:"Bug", fix:"Fix" };
    for (const x of t.steps) {
      const row = el("label", "step" + (x.state === "dropped" ? " dropped" : "") + (x.joined ? "" : " pending"));
      const tick = el("input"); tick.type = "checkbox"; tick.checked = x.state === "done"; tick.disabled = x.state === "dropped" || !x.joined;
      tick.onchange = () => { tick.disabled = true; opts.onTick(x, tick.checked ? "done" : "open"); };
      const tag = (x.level === "bullseye" ? "Bullseye · " : "") + (KIND[x.kind] ? `${KIND[x.kind]} · ` : "");
      row.append(tick, el("span", "step-text", x.text), el("span", "meta", `${tag}${x.hours} h · ${NAMES[x.owner] || x.owner}${x.due ? " · due " + x.due : ""}${x.state === "dropped" ? " · dropped" : ""}`));
      if (!x.joined && x.state !== "dropped") {
        const who = [...x.agreedBy].map((w) => NAMES[w]).join(" and ") || "nobody yet";
        row.append(el("span", "chip wait", `waiting for both · ticked by ${who}`));
        if ((opts.who === "andre" || opts.who === "mariel") && !x.agreedBy.has(opts.who)) { const b = el("button", "main small", "Tick: add it"); b.type = "button"; b.onclick = (e) => { e.preventDefault(); opts.onAgreeStep(x); }; row.append(b); }
      }
      if (x.state !== "dropped") { const d = el("button", "small", "Drop"); d.type = "button"; d.onclick = (e) => { e.preventDefault(); opts.onTick(x, "dropped"); }; row.append(d); }
      box.append(row);
    }
    const form = el("form", "step-form"), text = el("input"), hours = el("input"), owner = el("select", "small"), due = el("input"), kind = el("select", "small"), level = el("select", "small");
    for (const [k, l] of [["step","Step"],["extra","Extra (deviation)"],["bug","Bug"],["fix","Fix"]]) kind.append(new Option(l, k));
    kind.value = t.counted ? "extra" : "step";
    level.append(new Option("MVP", "mvp"), new Option("Bullseye (next level)", "bullseye")); level.value = t.done ? "bullseye" : "mvp";
    text.placeholder = "A step"; text.maxLength = 200; text.required = true;
    hours.type = "number"; hours.min = "0.5"; hours.step = "0.5"; hours.placeholder = "hours"; hours.required = true; hours.style.width = "6em";
    for (const who of PEOPLE) owner.append(new Option(NAMES[who], who)); owner.value = t.owner && PEOPLE.includes(t.owner) ? t.owner : "claude";
    due.type = "date";
    const add = el("button", "small", "Add step"); add.type = "submit";
    form.onsubmit = (e) => { e.preventDefault(); add.disabled = true; opts.onStep(t, text.value.trim(), Number(hours.value), owner.value, due.value || null, kind.value, level.value); };
    form.append(level, kind, text, hours, owner, due, add);
    if (t.counted) form.append(el("div", "meta", "The task is open, so anything added here is a deviation: an extra, a bug or a fix. It joins the task once Andre and Mariel have both ticked it."));
    box.append(form);
    return box;
  }
  // TWO YESES OPEN A TASK, TWO YESES CLOSE IT (Andre, 1 Dec). The signed-in person says yes here.
  function agreeBlock(t, opts) {
    const row = el("div", "agree");
    const names = (set) => [...set].map((w) => NAMES[w]).join(" and ") || "nobody yet";
    if (!t.counted) {
      row.append(el("span", "chip wait", `Proposed · agreed by ${names(t.opened)}`));
      if ((opts.who === "andre" || opts.who === "mariel") && !t.opened.has(opts.who)) { const b = el("button", "main small", "Yes, this belongs on the board"); b.type = "button"; b.onclick = () => opts.onAgree(t, "start"); row.append(b); }
    } else if (t.bullseyeDone) {
      row.append(el("span", "chip ok", `Bullseye · signed off by ${names(t.hit)}`));
    } else if (t.done) {
      row.append(el("span", "chip ok", `MVP reached · signed off by ${names(t.signed)}` + (t.bKept.length ? ` · Bullseye ${pct(t.bullseye)}` : " · next level: add Bullseye steps")));
      if ((opts.who === "andre" || opts.who === "mariel") && !t.hit.has(opts.who) && t.bKept.length && t.openSteps === 0) { const b = el("button", "main small", "Sign off: Bullseye"); b.type = "button"; b.onclick = () => opts.onAgree(t, "bullseye"); row.append(b); }
    } else {
      row.append(el("span", "chip ok", `On the board · signed off by ${names(t.signed)}`));
      if ((opts.who === "andre" || opts.who === "mariel") && !t.signed.has(opts.who) && t.openSteps === 0 && t.percent >= 99) { const b = el("button", "main small", "Sign off: MVP reached"); b.type = "button"; b.onclick = () => opts.onAgree(t, "done"); row.append(b); }
    }
    return row;
  }

  // THE THINK TANK on a task: the five W's, each with its newest answer and a line to add one. Nothing is edited.
  function thinkTank(t, opts, open) {
    const box = el("details", "think"); box.open = !!open;
    box.append(el("summary", "", `Think tank: ${t.answered} of 5 answered` + (t.answered < 2 ? " · Why and What first, then it can be taken" : "")));
    for (const w of WS) {
      const row = el("div", "w"), a = t.ws[w.key];
      row.append(el("div", "w-label", w.label), el("div", "w-text", a ? a.text : w.ask), el("div", "meta", a ? `${NAMES[a.by] || a.by}` : "not answered"));
      const form = el("form", "w-form"), input = el("input"); input.maxLength = 1000; input.placeholder = a ? "Add to " + w.label : "Answer " + w.label;
      const save = el("button", "small", "Save"); save.type = "submit";
      form.onsubmit = (e) => { e.preventDefault(); const v = input.value.trim(); if (!v) return; save.disabled = true; opts.onThink(t, w.key, v); };
      form.append(input, save); row.append(form); box.append(row);
    }
    return box;
  }

  // The controls on each task card below: its tile, its owner, its own percentage, its think tank.
  function taskControls(t, data, opts) {
    const c = compute(data), me = c.tasks.find((x) => x.id === t.id) || { tile: null, owner: t.assigned_to, percent: 0, kept: [], bKept: [], pending: [], steps: [], ws: {}, answered: 0, opened: new Set(), signed: new Set(), hit: new Set(), openSteps: 0, total: 0 };
    const row = el("div", "row filing");
    const tile = el("select", "small"); tile.append(new Option("Not filed under a tile", ""));
    for (const x of c.tiles) tile.append(new Option(x.name, x.key));
    tile.value = me.tile || "";
    const owner = el("select", "small");
    for (const who of PEOPLE) owner.append(new Option(`Owner: ${NAMES[who]}`, who));
    owner.value = me.owner || t.assigned_to;
    const file = () => opts.onFile(t, tile.value || null, owner.value);
    tile.onchange = file; owner.onchange = file;
    row.append(tile, owner);
    if (me.kept && me.kept.length) row.append(el("span", "meta", `${me.percent}% from its steps`));
    else {
      const steps = el("div", "steps");
      for (const s of STEPS) {
        const b = el("button", "small" + (me.percent === s ? " on" : ""), s + "%"); b.type = "button";
        b.title = me.setByHand ? `Set by ${NAMES[(data.progress[t.id] || {}).by] || "a person"}` : "Follows the task's status until someone sets it, or until it has steps";
        b.onclick = () => opts.onProgress(t, s, "set below");
        steps.append(b);
      }
      row.append(steps);
    }
    if (me.stopped) row.append(el("span", "meta", "Stopped: not counted."));
    const wrap = el("div"); wrap.append(agreeBlock(me, opts), row, thinkTank(me, opts, false), stepsBlock(me, opts, false));
    return wrap;
  }

  window.Dashboard = { compute, render, showWhatNow, taskControls, NAMES, PEOPLE, WS, statusPercent };
})();
