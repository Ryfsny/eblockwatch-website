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
  let meetOpen = false; // the 15-minute meeting sheet at the top: stays unfolded while the page redraws
  const openBox = new Set(); // which MacGyver entries are unfolded; they stay unfolded while the page redraws
  const SIGNED = /^Signed: sheet (\d+) item (\d+)/i; // a person's tick on one item of a 15-minute meeting sheet
  const OK_BY = /^Answer for (Andre|Mariel) to OK/i; // Claude's answer says whose OK it needs: architecture is Mariel's, the rest Andre's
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
  // THE ROBOT (Andre, 1 Dec 2026): "My whole project is either green, amber, that means something to be done, or red,
  // it's an emergency." Green = going to plan. Amber = something to be done. Red = an emergency. Pictures before words.
  const LIT = { green: "#2e9e5b", amber: "#e8a700", red: "#d9432f", none: "#aab3bf" };
  const TINT = { green: GREEN, amber: AMBER, red: RED, none: GREY };
  const SAYS = { green: "On plan", amber: "In progress", red: "Needs a person" };
  const AIS = ["claude", "chatgpt", "grok"];
  // THE DATE'S OWN COLOUR (Andre, 1 Dec): the time to the ETA is divided into green, amber and red. Red: the date has
  // passed. Amber: the last third of the time (the last 7 days when no start is known). Green: time in hand.
  function zone(eta, start, today) {
    if (!eta) return null;
    if (eta < today) return "red";
    const e = Date.parse(eta), n = Date.parse(today), s0 = start ? Date.parse(String(start).slice(0, 10)) : NaN;
    if (s0 === s0 && e > s0) return (e - n) <= (e - s0) / 3 ? "amber" : "green";
    return (e - n) / 864e5 <= 7 ? "amber" : "green";
  }
  const shortDate = (d) => new Date(d + "T12:00:00").toLocaleDateString([], { day: "numeric", month: "short" });
  // WHEN IT WAS HANDED IN (Andre, 3 Dec): "the time and date of the activity that was handed in ... maybe some things are
  // getting old". Shown on every MacGyver entry and every line under it. Display only; an unreadable date shows nothing.
  const whenSaid = (d) => { const t = d ? new Date(d) : null; if (!t || isNaN(t.getTime())) return ""; return t.toLocaleDateString([], { day: "numeric", month: "short" }) + " " + t.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false }); };
  const RANK = { red: 3, amber: 2, green: 1, none: 0 };
  const worst = (xs) => xs.reduce((a, b) => RANK[b || "none"] > RANK[a] ? b : a, "none");
  const tint = (robot) => TINT[robot || "none"];
  const avg = (xs) => xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : null;

  function compute(data) {
    const filing = data.filing || {}, progress = data.progress || {}, thinking = data.thinking || {}, allSteps = data.steps || {}, agree = data.agree || {};
    const today = new Date().toISOString().slice(0, 10);
    // THE LAYER OF A JOB (Andre, 1 Dec): the layers are the order of priority, the bottom of the pyramid first.
    const tileBand = {}; for (const tl of data.tiles || []) tileBand[tl.key] = BANDS.findIndex((b) => b.key === tl.band);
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
      // The task's robot, and in two or three words what it needs.
      const overdue = steps.some((x) => x.state === "open" && x.due && x.due < today);
      const bugOpen = steps.some((x) => x.kind === "bug" && x.state === "open");
      const missing = ["andre", "mariel"].filter((w) => !opened.has(w)).map((w) => NAMES[w]).join(" and ");
      const st = t.status || "";
      const finished = !stopped && (bullseyeDone || (done && !bKept.length));
      // A date is a date only when Andre or Mariel set it (Andre, 1 Dec: "we can't just suck our thumbs and create an ETA").
      // A date Claude wrote is a proposal: shown faintly, and it colours nothing. No agreed date is not a fault.
      const eta = (data.due || {})[t.id] || null, etaProposed = eta ? null : ((data.due_proposed || {})[t.id] || null);
      const dateRobot = finished ? "green" : zone(eta, t.created_at, today);
      // WHO IT WAITS FOR (Andre, 1 Dec): one, two or three names next to the colour. Click Done and your name leaves.
      const people2 = (xs) => [...new Set(xs.flatMap((w) => w === "both" ? ["andre", "mariel"] : [w]))];
      // TRIAGE (1 Dec, after Andre: "you haven't triaged this properly"). A job waits for whoever holds it:
      //  - not yet agreed by both: the one whose yes is missing;
      //  - work not finished: its owner (a person: red; an AI: amber; an AI that is not connected to the room: red, for Andre);
      //  - work finished: the two sign-offs. Finished means every step ticked, or the owner set 100%, or it is reported or live.
      // A task filed under "Rules and notices" is not a job: nobody is waited for.
      const owner0 = f.owner || t.assigned_to, isRule = f.tile === "rules";
      const connected = (w) => !AIS.includes(w) || w === "claude" || !!(data.checks && data.checks[w]);
      const isBuild = t.category === "test_build" || t.category === "live";
      const workDone = kept.length ? open.length === 0 : ((p && p.percent >= 100) || /^reported|^live,/.test(st));
      let waiting = [], why = "";
      if (stopped || finished || isRule) waiting = [];
      else if (!counted) { waiting = ["andre", "mariel"].filter((w) => !opened.has(w)); why = "needs a yes"; }
      // Mariel and Andre, 1 Dec: an analysis or design job needs no approval to go live; nothing of it goes live. Once both
      // have said yes it is simply worked. Only a job that builds or changes the system (test_build, live) waits for an approval.
      else if (isBuild && st === "waiting for Andre") { waiting = ["andre"]; why = "needs approval to build"; }
      else if (isBuild && st === "waiting for approval") { waiting = ["mariel"]; why = "needs approval to build"; }
      else if (open.length) { waiting = people2(open.map((x) => x.owner)); why = "step to do"; }
      else if (pending.length) { waiting = ["andre", "mariel"].filter((w) => pending.some((x) => !x.agreedBy.has(w))); why = "extra to tick in"; }
      else if (!workDone && !done) { waiting = people2([owner0]); why = AIS.includes(owner0) ? "being worked on" : "to do"; }
      else if (!done) { waiting = ["andre", "mariel"].filter((w) => !signed.has(w)); why = "finished: sign off"; }
      else { waiting = ["andre", "mariel"].filter((w) => !hit.has(w)); why = "sign off Bullseye"; }
      // An AI that is not connected to the room cannot do anything: the job is stuck until Andre connects it or gives it away.
      const stuck = waiting.filter((w) => !connected(w));
      if (stuck.length) { waiting = ["andre"]; why = `${NAMES[stuck[0]]} is not connected: connect it or give the job away`; }
      // THE ROBOT (Andre, 1 Dec, his second and final word on red): "Red is somebody's asked me to do something and it
      // needs to be done before they can carry on working... Permissions is a red." RED: the job waits for a person
      // (Andre or Mariel), or it is stopped, late or has a bug. AMBER: in progress, nobody waiting on a person: an AI is
      // working, or a tile or a date is still to be chosen. GREEN: on plan, or done.
      const needsPerson = waiting.some((w) => w === "andre" || w === "mariel");
      let robot = "green", need = "on plan";
      if (isRule) { robot = "green"; need = "rule or notice, not a job"; }
      else if (stopped) { robot = "red"; need = st; }
      else if (finished) { robot = "green"; need = "done"; }
      else if (overdue || dateRobot === "red") { robot = "red"; need = "late"; }
      else if (bugOpen) { robot = "red"; need = "bug open"; }
      else if (needsPerson) { robot = "red"; need = why; }
      else if (waiting.length) { robot = "amber"; need = why; }
      else if (!f.tile) { robot = "amber"; need = "choose a tile"; }
      else if (dateRobot === "amber") { robot = "amber"; need = "due soon"; }
      return { ...t, robot, need, eta, etaProposed, dateRobot, waiting, finished, isRule, band: f.tile && tileBand[f.tile] >= 0 ? tileBand[f.tile] : 99, tile: f.tile || null, owner: f.owner || t.assigned_to, stopped, ws, answered: WS.filter((w) => ws[w.key]).length,
        steps, kept, bKept, pending, total, bTotal, openSteps: open.length, nextStep: open[0] || null, opened, signed, hit, counted, done, bullseye, bullseyeDone,
        percent, setByHand: !!p && !kept.length, note: p ? p.note : "" };
    });
    const jobs = tasks.filter((t) => !t.isRule);
    const proposed = jobs.filter((t) => !t.stopped && !t.counted);
    const live = jobs.filter((t) => !t.stopped && t.counted);
    const count = (xs) => ({ red: xs.filter((t) => t.robot === "red").length, amber: xs.filter((t) => t.robot === "amber").length, green: xs.filter((t) => t.robot === "green").length });
    const tiles = (data.tiles || []).map((tile) => {
      const all = tasks.filter((t) => t.tile === tile.key), mine = all.filter((t) => !t.stopped && t.counted && !t.isRule);
      const percent = avg(mine.map((t) => t.percent));
      // The tile's robot: the worst light among its tasks; red too when its ETA has passed and it is not finished.
      const complete = all.length > 0 && all.every((t) => t.finished);
      const first = all.map((t) => t.created_at).filter(Boolean).sort()[0];
      const dateRobot = complete ? "green" : zone(tile.eta, first, today);
      // No grey (Andre, 1 Dec): a tile with nothing agreed yet, or with no date, has something to be done, so amber.
      let robot = complete || tile.key === "rules" ? "green" : worst([...all.map((t) => t.robot), dateRobot || "green", all.length ? "green" : "amber"]);
      return { ...tile, tasks: all, counts: count(all.filter((t) => !t.isRule)), robot, dateRobot, open: mine.filter((t) => t.percent < 100).length, done: mine.filter((t) => t.percent === 100).length,
        percent, bullseye: avg(mine.filter((t) => t.bullseye != null).map((t) => t.bullseye)) };
    });
    const unfiled = jobs.filter((t) => !t.tile && !t.stopped);
    const bands = BANDS.map((b) => {
      const mine = tiles.filter((t) => t.band === b.key && t.percent != null), all = tiles.filter((t) => t.band === b.key);
      const bandJobs = all.flatMap((t) => t.tasks).filter((t) => !t.isRule);
      return { ...b, n: BANDS.indexOf(b) + 1, tiles: all, jobs: bandJobs, counts: count(bandJobs), robot: worst(all.map((t) => t.robot)), percent: avg(mine.map((t) => t.percent)) };
    });
    const withTasks = tiles.filter((t) => t.percent != null), withB = tiles.filter((t) => t.bullseye != null);
    const pyramid = { percent: avg(withTasks.map((t) => t.percent)), bullseye: avg(withB.map((t) => t.bullseye)), counted: withTasks.length, bands,
      robot: worst([...tiles.map((t) => t.robot), ...jobs.map((t) => t.robot)]), counts: count(jobs) };
    const people = {};
    for (const who of PEOPLE) {
      // What is in a person's box: what they own, and what waits for their own yes or sign-off. Emergencies first.
      const mine = jobs.filter((t) => t.waiting.includes(who) || owns(t, who));
      const open = mine.filter((t) => !(t.robot === "green" && t.need === "done")).sort((a, b) => (b.waiting.includes(who) ? 1 : 0) - (a.waiting.includes(who) ? 1 : 0) || a.band - b.band || RANK[b.robot] - RANK[a.robot] || a.id - b.id);
      people[who] = { who, name: NAMES[who], total: mine.length, done: mine.length - open.length, open: open.length, counts: count(open), robot: open.length ? worst(open.map((t) => t.robot)) : "green",
        percent: mine.length ? Math.round((mine.length - open.length) * 100 / mine.length) : null, next: open[0] || null, list: open };
    }
    return { tasks, live, proposed, tiles, unfiled, pyramid, people };
  }
  // Whose box a task sits in. "Both" holds the two-approval work: owned by both, or built and waiting for both to test.
  function owns(t, who) { return t.owner === who || (t.owner === "both" && (who === "andre" || who === "mariel" || who === "both")); }

  // What waits for this person's own yes: a task they have not yet agreed to, or one ready for their sign-off.
  function waitsFor(t, who) {
    if (who !== "andre" && who !== "mariel") return false;
    if (t.stopped) return false;
    if (!t.opened.has(who)) return true;
    return t.counted && !t.done && !t.signed.has(who) && t.openSteps === 0 && t.percent >= 99;
  }

  function el(tag, cls, text) { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
  const SVG = "http://www.w3.org/2000/svg";
  function svgEl(tag, attrs, text) { const n = document.createElementNS(SVG, tag); for (const k in attrs) n.setAttribute(k, attrs[k]); if (text != null) n.textContent = text; return n; }
  const pct = (p) => p == null ? "—" : p + "%";

  // The robot itself: three lights, one lit.
  function robotIcon(robot, cls) {
    const r = robot || "none", svg = svgEl("svg", { viewBox: "0 0 24 62", class: "robot " + (cls || ""), role: "img", "aria-label": SAYS[r] });
    svg.append(svgEl("rect", { x: 1, y: 1, width: 22, height: 60, rx: 7, fill: "#1c232d" }));
    [["red", 12], ["amber", 31], ["green", 50]].forEach(([k, y]) => svg.append(svgEl("circle", { cx: 12, cy: y, r: 7.5, fill: r === k ? LIT[k] : "#46505e" })));
    return svg;
  }
  function dot(robot) { const d = el("span", "dot"); d.style.background = LIT[robot || "none"]; return d; }
  // Three dots with a number each: emergencies, to do, on plan.
  function countsRow(c) {
    const row = el("span", "counts");
    for (const k of ["red", "amber", "green"]) { const i = el("span", "count" + (c[k] ? "" : " zero")); i.append(dot(k), el("span", "", String(c[k]))); i.title = SAYS[k]; row.append(i); }
    return row;
  }
  function dateChip(eta, robot, proposed) {
    const c = el("span", "date-chip");
    if (eta) { c.style.background = tint(robot || "green"); c.append(dot(robot || "green"), el("span", "", shortDate(eta))); }
    else { c.classList.add("undated"); c.append(el("span", "", proposed ? `proposed ${shortDate(proposed)}` : "date to be agreed")); }
    return c;
  }
  // What the signed-in person's Done does for this job: their yes, their step, their tick-in, their approval, their sign-off.
  function myDone(t, who, opts) {
    if (!t.waiting.includes(who) || !(who === "andre" || who === "mariel")) return null;
    if (!t.opened.has(who)) return () => opts.onAgree(t, "start");
    if (t.status === "waiting for Andre" || t.status === "waiting for approval") return opts.onApprove ? () => opts.onApprove(t) : null;
    const mine = (t.done ? t.bKept : t.kept).find((x) => x.state === "open" && (x.owner === who || x.owner === "both"));
    if (mine) return () => opts.onTick(mine, "done");
    const extra = t.pending.find((x) => !x.agreedBy.has(who));
    if (extra && !t.openSteps) return () => opts.onAgreeStep(extra);
    if (!t.openSteps && !t.done) return () => opts.onAgree(t, "done");
    if (!t.openSteps && t.done) return () => opts.onAgree(t, "bullseye");
    return null;
  }
  // The names next to the colour. Your own name is a button: Done.
  function whoRow(t, opts) {
    const row = el("span", "who-row");
    if (t.finished) { row.append(el("span", "who done", "Done ✓")); return row; }
    for (const w of t.waiting) {
      const act = w === opts.who ? myDone(t, w, opts) : null;
      // An AI's open step can be ticked by a person: "we appoint to AI, click and done".
      const aiStep = AIS.includes(w) && (opts.who === "andre" || opts.who === "mariel") ? (t.done ? t.bKept : t.kept).find((x) => x.state === "open" && x.owner === w) : null;
      if (act || aiStep) {
        const b = el("button", "who me", `${NAMES[w]} · Done ✓`); b.type = "button";
        b.onclick = (e) => { e.preventDefault(); e.stopPropagation(); b.disabled = true; if (act) act(); else opts.onTick(aiStep, "done"); };
        row.append(b);
      } else row.append(el("span", "who", NAMES[w] || w));
    }
    return row;
  }
  // THE WAY IN (Andre, 1 Dec): "look for all the red dots and go and click on the red dots". Three big buttons, one per
  // colour, each with its number. Click one and the list below shows only those jobs, emergencies first.
  function lightsBar(counts, picked, onPick, yours) {
    const bar = el("div", "lights");
    for (const k of ["red", "amber", "green"]) {
      const b = el("button", "light" + (picked === "__robot_" + k ? " on" : "")); b.type = "button"; b.style.background = tint(k); b.style.borderColor = LIT[k];
      const d = dot(k); d.classList.add("big"); b.append(d, el("span", "light-n", String(counts[k])), el("span", "light-t", k === "red" ? "All: needs a person" : SAYS[k]));
      if (k === "red" && yours) b.append(el("span", "light-you", `${yours} need you`));
      b.onclick = () => onPick(picked === "__robot_" + k ? null : "__robot_" + k);
      bar.append(b);
    }
    return bar;
  }
  // TRIAGE WITH A NAME ON IT (Andre, 1 Dec): "the red button should be all, or a name on it whose red button it belongs
  // to. So it gives accountability." One button per name the work waits for: red for Andre and Mariel, amber for an AI.
  function namesBar(c, picked, onPick) {
    const bar = el("div", "lights names");
    for (const w of PEOPLE) {
      if (w === "both") continue;
      const n = c.tasks.filter((t) => t.waiting.includes(w)).length; if (!n) continue;
      const k = AIS.includes(w) ? "amber" : "red";
      const b = el("button", "light name" + (picked === "__wait_" + w ? " on" : "")); b.type = "button"; b.style.background = tint(k); b.style.borderColor = LIT[k];
      b.append(dot(k), el("span", "light-t", NAMES[w]), el("span", "light-n", String(n)));
      b.onclick = () => onPick(picked === "__wait_" + w ? null : "__wait_" + w);
      bar.append(b);
    }
    return bar;
  }
  // THE MACGYVER BOX (Andre, 1 Dec): "an open chat spot... where we will put in our problems and look for and triage them
  // into the correct spots... right at the top." Anyone signed in drops a problem, a fix or an adjustment here. It is kept
  // as a room message whose heading starts "MacGyver:". It is sorted when a job is made from it (a task that answers it).
  function macgyverBox(data, c, opts) {
    const wrap = el("div", "macgyver");
    const form = el("form", "macgyver-form"), input = el("input"), go = el("button", "main", "Drop it in");
    input.maxLength = 1500; input.required = true; input.placeholder = "A problem or a question. Drop it here: Claude answers under it.";
    go.type = "submit";
    form.onsubmit = (e) => { e.preventDefault(); const v = input.value.trim(); if (!v || !opts.onBox) return; go.disabled = true; opts.onBox(v); };
    form.append(el("span", "macgyver-label", "🧰 MacGyver box"), input, go);
    wrap.append(form);
    // HOW IT WORKS, BRIEF AND FOLDED AWAY (Andre, 1 Dec: "very brief, pointed... I don't like cluttered writing").
    const how = el("details", "how macgyver-how"); how.append(el("summary", "", "How the box works"));
    const steps = el("ol", "");
    for (const t of ["Drop a problem or a question in the box.", "Claude answers under it. Tap the entry to read.", "Reply there to talk it through.",
      "The OK: Mariel for architecture, Andre for the rest.", "It becomes a job. The other one presses \"I agree\".", "No job needed? Press \"Answered: close it\"."]) steps.append(el("li", "", t));
    const key = el("div", "macgyver-sum");
    for (const [k, word] of [["amber", "Claude to answer"], ["red", "your OK needed"], ["green", "solved"]]) { const i = el("span", "legend-item"); i.append(dot(k), el("span", "", " " + word)); key.append(i); }
    how.append(steps, key, el("p", "meta", "Claude answers when Andre speaks to it, and each morning."));
    wrap.append(how);
    // THE BOX IS AN INDEX (Andre, 1 Dec): "as soon as [it] has been triaged, it mustn't disappear... It must fall in under a
    // listing of color of where those problems are... once they turn green, the problem is solved." Every entry stays.
    // THE BOX IS A THINK TANK, AND THE LINE TO CLAUDE (Andre, 1 Dec): "Claude should answer the stuff that goes into the
    // MacGyver room... it comes back as an answer in the MacGyver box. And then from there, it is discussed... if it's
    // architectural, then Mariel should okay it. And if it's anything else, I should also okay it... then we hit the button
    // and it goes to triage to a spot." So under every entry: Claude's answer, the talk about it, and one button for the
    // person whose OK it is. The button makes it a job. Colours: amber while Claude owes an answer, red while it waits for a
    // person's OK, then the colour of its job, green when solved or answered.
    const all = data.box || (data.messages || []).filter((m) => m.kind === "advice" && /^MacGyver:/i.test(m.title || ""));
    const items = all.filter((m) => !m.reply_to && /^MacGyver:/i.test(m.title || ""));
    if (items.length) {
      const person = (w) => w === "andre" || w === "mariel", flat = (x) => String(x.body || x.title || "").replace(/\s+/g, " ").trim();
      const rows = items.map((m) => {
        const thread = all.filter((x) => Number(x.reply_to) === Number(m.id)).sort((x, y) => x.id - y.id);
        const jobs = c.tasks.filter((t) => Number(t.reply_to) === Number(m.id)), live = jobs.filter((t) => !t.finished);
        const job = live.slice().sort((x, y) => RANK[y.robot] - RANK[x.robot])[0] || jobs[0] || null;
        const lastClaude = thread.filter((x) => x.author === "claude").pop() || null, lastPerson = thread.filter((x) => person(x.author) && !SIGNED.test(x.title || "")).pop() || null;
        const answer = thread.filter((x) => x.author === "claude" && OK_BY.test(x.title || "")).pop() || null;
        const okBy = answer ? OK_BY.exec(answer.title)[1].toLowerCase() : null;
        const closed = thread.some((x) => person(x.author) && /^Closed:/i.test(x.title || ""));
        const owesClaude = !lastClaude || (lastPerson && lastPerson.id > lastClaude.id);
        let robot, says, canOk = false;
        if (jobs.length) { robot = live.length ? worst(live.map((t) => t.robot)) : "green"; says = live.length ? `job #${job.id}: ${job.need}` : "solved"; }
        else if (closed) { robot = "green"; says = "answered"; }
        else if (owesClaude) { robot = "amber"; says = "Claude to answer"; }
        else if (answer) { robot = "red"; says = `${NAMES[okBy]} to OK`; canOk = true; }
        else { robot = "amber"; says = "being discussed"; }
        return { m, thread, job, robot, says, answer, okBy, canOk, closed };
      }).sort((x, y) => RANK[y.robot] - RANK[x.robot] || y.m.id - x.m.id);
      const n = (k) => rows.filter((r) => r.robot === k).length, sum = el("div", "macgyver-sum");
      for (const [k, word] of [["red", "need a person"], ["amber", "with Claude or being worked"], ["green", "solved"]]) { const i = el("span", "legend-item"); i.append(dot(k), el("strong", "", String(n(k))), el("span", "", " " + word)); sum.append(i); }
      const line = (r) => {
        const box = el("details", "macgyver-thread"); box.open = openBox.has(r.m.id); box.ontoggle = () => { if (box.open) openBox.add(r.m.id); else openBox.delete(r.m.id); };
        const row = el("summary", "macgyver-item"); row.style.borderColor = LIT[r.robot]; row.style.background = tint(r.robot);
        const words = flat(r.m).replace(/^MacGyver:\s*/i, "");
        row.append(dot(r.robot), el("span", "macgyver-text", `${NAMES[r.m.author] || r.m.author}: ${words.length > 160 ? words.slice(0, 157) + "..." : words}`), el("span", "meta macgyver-when", whenSaid(r.m.created_at)), el("span", "macgyver-says", (r.robot === "green" ? "✓ " : r.job ? "→ " : "") + r.says));
        const inside = el("div", "macgyver-talk");
        const said = (who, text, cls, at) => { const d = el("div", "macgyver-said" + (cls ? " " + cls : "")); const w = whenSaid(at); if (w) d.append(el("span", "meta macgyver-when", w + " "), el("span", "", " ")); d.append(el("strong", "", (NAMES[who] || who) + ": "), el("span", "", text)); return d; };
        inside.append(said(r.m.author, String(r.m.body || r.m.title).replace(/^MacGyver:\s*/i, ""), "", r.m.created_at));
        for (const x of r.thread) {
          if (/^Closed:/i.test(x.title || "")) inside.append(said(x.author, "closed it: answered, no job needed.", "closed", x.created_at));
          else inside.append(said(x.author, String(x.body || x.title), x.author === "claude" ? "claude" + (r.answer && x.id === r.answer.id ? " answer" : "") : "", x.created_at));
        }
        if (r.job) {
          // AGREE, CLICK, DONE (Andre, 1 Dec): "we say agree with it, and then we click it, and then it's done." The second
          // yes is given right here in the box: one OK made the job, the other person's "I agree" opens it.
          const acts = el("div", "row macgyver-acts"), yes = ["andre", "mariel"].filter((w) => r.job.opened.has(w));
          if (!r.job.counted) acts.append(el("span", "meta", yes.length ? `Agreed so far: ${yes.map((w) => NAMES[w]).join(" and ")}.` : "Nobody has agreed yet."));
          if (person(opts.who) && !r.job.opened.has(opts.who) && !r.job.stopped && opts.onAgree) { const ag = el("button", "main", "✔ I agree"); ag.type = "button"; ag.onclick = () => { ag.disabled = true; opts.onAgree(r.job, "start"); }; acts.append(ag); }
          const go = el("button", "small", `Open job #${r.job.id}`); go.type = "button"; go.onclick = () => opts.onPick("__task_" + r.job.id); acts.append(go);
          inside.append(acts);
        }
        else if (!r.closed) {
          const form = el("form", "macgyver-form reply"), input = el("input"), send = el("button", "small", "Reply");
          input.maxLength = 1500; input.required = true; input.placeholder = "Your opinion, or ask more. Claude answers here."; send.type = "submit";
          form.onsubmit = (e) => { e.preventDefault(); const v = input.value.trim(); if (!v || !opts.onBoxReply) return; send.disabled = true; opts.onBoxReply(r.m, v); };
          form.append(input, send);
          const acts = el("div", "row macgyver-acts");
          if (r.canOk) {
            const ok = el("button", "main", opts.who === r.okBy ? "✔ OK: send it to triage" : `${NAMES[r.okBy]} to OK`); ok.type = "button"; ok.disabled = opts.who !== r.okBy || !opts.onBoxJob;
            if (ok.disabled) ok.title = `Only ${NAMES[r.okBy]} can OK this one.`;
            ok.onclick = () => { ok.disabled = true; opts.onBoxJob(r.m, r.answer, r.okBy); };
            acts.append(ok);
          }
          if (person(opts.who) && opts.onBoxClose) { const done = el("button", "small", "Answered: close it"); done.type = "button"; done.onclick = () => { done.disabled = true; opts.onBoxClose(r.m); }; acts.append(done); }
          inside.append(form, acts);
        }
        box.append(row, inside);
        return box;
      };
      // THE 15-MINUTE MEETING, ONE CLICK FROM THE TOP (Andre, 3 Dec): "the URL there to make the decision is next to the
      // MacGyver link at the top... once you're in, you're in." Same page, same sign-in: it unfolds the newest sign-off
      // sheet kept under the "15-minute meeting" label, with the one button that signs it.
      const meet = rows.find((r) => /15-minute meeting/i.test(r.m.title || ""));
      if (meet) {
        const sheet = meet.answer || meet.thread[meet.thread.length - 1] || meet.m;
        const m = el("details", "macgyver-meet"); m.id = "meeting"; m.open = meetOpen || (typeof location !== "undefined" && location.hash === "#meeting"); m.ontoggle = () => { meetOpen = m.open; };
        const s = el("summary", ""); s.append(el("strong", "", "🗓 15-minute meeting"), el("span", "meta", ` sheet of ${whenSaid(sheet.created_at)} · ${meet.says}`));
        // THE MEETING IS A FORM (Andre, 3 Dec): "a formal meeting with all the preparation... go through this within 15
        // minutes and tick off, and it must stand." Every numbered item of the sheet gets a tick for Andre and a tick for
        // Mariel. A tick is a line that person writes under the label through their own sign-in, so it stands for good.
        const parts = String(sheet.body || "").split(/\n\s*\n/), items = [], rest = [];
        for (const p of parts) { const h = /^(\d+)\.\s+([^\n]+)\n?([\s\S]*)$/.exec(p.trim()); if (h) items.push({ n: Number(h[1]), title: h[2], text: h[3] }); else if (items.length) rest.push(p.trim()); }
        const signed = {}; for (const x of meet.thread) { const g = SIGNED.exec(x.title || ""); if (g && person(x.author) && Number(g[1]) === Number(sheet.id)) (signed[g[2]] = signed[g[2]] || new Set()).add(x.author); }
        const both = items.filter((it) => signed[it.n] && signed[it.n].has("andre") && signed[it.n].has("mariel")).length;
        s.append(el("span", "meet-count", ` ${both} of ${items.length} signed by both`));
        m.append(s, el("div", "meet-head", `Executive meeting · sheet ${sheet.id} · ${whenSaid(sheet.created_at)} · 15 minutes: recap, sign off, move on.`));
        for (const it of items) {
          const row = el("div", "meet-item"), who = signed[it.n] || new Set();
          if (who.has("andre") && who.has("mariel")) row.classList.add("both");
          row.append(el("div", "meet-title", `${it.n}. ${it.title}`));
          for (const ln of it.text.split(/(?=Gain:|Risk:)/)) if (ln.trim()) row.append(el("div", "meet-line", ln.trim()));
          const ticks = el("div", "row meet-ticks");
          for (const w of ["andre", "mariel"]) {
            if (who.has(w)) ticks.append(el("span", "meet-yes", `✔ ${NAMES[w]}`));
            else if (opts.who === w && opts.onMeetSign) { const b = el("button", "main small", `✔ ${NAMES[w]}: sign`); b.type = "button"; b.onclick = () => { b.disabled = true; opts.onMeetSign(meet.m, sheet, it); }; ticks.append(b); }
            else ticks.append(el("span", "meet-no", `☐ ${NAMES[w]}`));
          }
          row.append(ticks); m.append(row);
        }
        if (!items.length) m.append(el("div", "macgyver-said claude answer", String(sheet.body || sheet.title)));
        if (rest.length) m.append(el("div", "meet-rest", rest.join("\n")));
        form.after(m);
      }
      const list = el("div", "macgyver-list");
      // The diagrams stay near the top: the five most urgent entries show, the rest fold away under "more".
      const openRows = rows.filter((x) => x.robot !== "green");
      for (const r of openRows.slice(0, 5)) list.append(line(r));
      if (openRows.length > 5) { const more = el("details", "macgyver-solved"), s1 = el("summary", ""); s1.append(dot(worst(openRows.slice(5).map((r) => r.robot))), el("span", "", ` ${openRows.length - 5} more`)); more.append(s1); for (const r of openRows.slice(5)) more.append(line(r)); list.append(more); }
      const solved = rows.filter((x) => x.robot === "green");
      if (solved.length) { const fold = el("details", "macgyver-solved"), s2 = el("summary", ""); s2.append(dot("green"), el("span", "", ` Solved (${solved.length})`)); fold.append(s2); for (const r of solved) fold.append(line(r)); list.append(fold); }
      wrap.append(sum, list);
    }
    return wrap;
  }
  // Which jobs a pick shows below, most urgent first, and the heading for them.
  function pickList(c, picked, who) {
    if (!picked) return null;
    const mine = (t) => t.waiting.includes(who) ? 1 : 0;
    const urgent = (a, b) => RANK[b.robot] - RANK[a.robot] || mine(b) - mine(a) || a.id - b.id;
    let list, head;
    if (picked === "__unfiled") { list = c.unfiled; head = "No tile yet"; }
    else if (picked.startsWith("__robot_")) { const k = picked.slice(8); list = c.tasks.filter((t) => t.robot === k); head = `${SAYS[k]} (${list.length})`; }
    else if (picked.startsWith("__wait_")) { const w = picked.slice(7); list = c.tasks.filter((t) => t.waiting.includes(w)); head = `Waiting for ${NAMES[w] || w} (${list.length})`; }
    else if (picked.startsWith("__task_")) { list = c.tasks.filter((t) => String(t.id) === picked.slice(7)); head = list.length ? `#${list[0].id} ${list[0].title}` : "Tasks"; }
    else if (picked.startsWith("__band_")) { const b = c.pyramid.bands.find((x) => x.key === picked.slice(7)); list = b ? b.jobs : []; head = b ? `Layer ${b.n}: ${b.short} (${list.length})` : "Tasks";
      return { order: list.slice().sort((x, y) => mine(y) - mine(x) || urgent(x, y)).map((t) => t.id), head }; }
    else if (picked.startsWith("__person_")) { const p = c.people[picked.slice(9)]; list = p ? p.list : []; head = p ? `For ${p.name} (${list.length})` : "Tasks"; }
    else { const tile = c.tiles.find((x) => x.key === picked); list = tile ? tile.tasks : []; head = tile ? `${tile.name} (${list.length})` : "Tasks"; }
    return { order: list.slice().sort(urgent).map((t) => t.id), head };
  }
  function robotChip(t) { const c = el("span", "robot-chip"); c.style.background = tint(t.robot); c.append(dot(t.robot), el("span", "", t.need)); return c; }

  // THE INDEX (Andre, 1 Dec): "the diagram must be just basically an index... It should actually be very easy if I looked
  // at the diagram." The layers are the order of priority, the bottom of the pyramid (the outside of the board) first.
  // Each layer carries its number, its robot colour and, in a red circle, how many of its jobs wait for the person who
  // is looking. Tap a layer and its jobs come up underneath. The lowest layer with a job for you is marked: start there.
  function indexOf(py, who) {
    const mine = py.bands.map((b) => (who === "andre" || who === "mariel") ? b.jobs.filter((t) => t.waiting.includes(who)).length : 0);
    return { mine, start: mine.findIndex((n) => n > 0) };
  }
  function hit(g, label, on, go) {
    g.setAttribute("class", "hit" + (on ? " on" : "")); g.setAttribute("role", "button"); g.setAttribute("tabindex", "0"); g.setAttribute("aria-label", label);
    g.append(svgEl("title", {}, label));
    g.onclick = go; g.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(); } };
    return g;
  }
  function badge(x, y, n, r) {
    const g = svgEl("g", {});
    g.append(svgEl("circle", { cx: x, cy: y, r, fill: LIT.red, stroke: "#fff", "stroke-width": 2 }), svgEl("text", { x, y: y + r * 0.36, "text-anchor": "middle", "font-size": r * 1.05, "font-weight": 800, fill: "#fff" }, String(n)));
    return g;
  }
  function bandSays(b, n, who) { return `Layer ${b.n}, ${b.short}: ${n ? n + " for you, " : ""}${b.counts.red} needing a person, ${b.jobs.length} jobs`; }
  function bandPick(b, o) {
    if (b.key === "target" && !b.jobs.length) return (o.who === "andre" || o.who === "mariel") ? "__wait_" + o.who : "__robot_red";
    return "__band_" + b.key;
  }
  // THE PYRAMID. Five layers, the target at the top; the number at the top is worked out from the tiles.
  function pyramidSvg(py, o) {
    const W = 610, H = 330, top = 20, bottom = 310, n = py.bands.length, h = (bottom - top) / n, cx = 207, base = 370, ix = indexOf(py, o.who);
    const svg = svgEl("svg", { viewBox: `0 0 ${W} ${H}`, role: "group", "aria-label": `Pyramid: ${pct(py.percent)} to the target. Tap a layer to see its jobs.` });
    py.bands.forEach((b, i) => {
      const y0 = bottom - i * h, y1 = y0 - h, w0 = base * (1 - i / n), w1 = base * (1 - (i + 1) / n), key = bandPick(b, o), on = o.picked === key && key.startsWith("__band_");
      const pts = `${cx - w0 / 2},${y0} ${cx + w0 / 2},${y0} ${cx + w1 / 2},${y1} ${cx - w1 / 2},${y1}`;
      const last = i === n - 1, fill = last ? TARGET : tint(b.robot), p = last ? py.percent : b.percent, name = last ? b.short : `${b.n} ${b.short}`;
      const g = hit(svgEl("g", {}), last ? `The target: ${pct(py.percent)}. ${bandSays(b, ix.mine[i], o.who)}` : bandSays(b, ix.mine[i], o.who), on, () => o.onPick(o.picked === key ? null : key));
      g.append(svgEl("polygon", { points: pts, fill, stroke: on || ix.start === i ? INK : "#fff", "stroke-width": on || ix.start === i ? 4 : 3 }));
      const y = y0 - h / 2 + 5, inside = w1 > 240;
      if (inside) g.append(svgEl("text", { x: cx, y, "text-anchor": "middle", "font-size": 15, "font-weight": 700, fill: INK }, `${name} ${pct(p)}`));
      else {
        g.append(svgEl("text", { x: cx, y, "text-anchor": "middle", "font-size": 14, "font-weight": 700, fill: INK }, pct(p)));
        g.append(svgEl("line", { x1: cx + w0 / 2 + 2, y1: y - 4, x2: cx + base / 2 + 14, y2: y - 4, stroke: "#9aa5b4", "stroke-width": 1 }));
        g.append(svgEl("text", { x: cx + base / 2 + 18, y, "font-size": 14, "font-weight": 700, class: "pic-label" }, name));
      }
      if (ix.mine[i]) g.append(badge(W - 26, y - 5, ix.mine[i], 16));
      if (ix.start === i) g.append(svgEl("text", { x: Math.max(2, cx - w0 / 2 - 20), y: y + 1, "font-size": 18, "font-weight": 800, fill: LIT.red }, "▶"));
      svg.append(g);
    });
    return svg;
  }
  // THE DARTBOARD. The layers are the rings, the first one on the outside; the target is the centre.
  function dartboardSvg(py, o) {
    const S = 330, c = S / 2, rings = py.bands.slice(0, -1), outer = 155, step = (outer - 30) / rings.length, ix = indexOf(py, o.who);
    const svg = svgEl("svg", { viewBox: `0 0 ${S} ${S}`, role: "group", "aria-label": `Dartboard: ${pct(py.percent)} at the centre. Tap a ring to see its jobs.` });
    rings.forEach((b, i) => {
      const r = outer - i * step, key = bandPick(b, o), on = o.picked === key;
      const g = hit(svgEl("g", {}), bandSays(b, ix.mine[i], o.who), on, () => o.onPick(on ? null : key));
      g.append(svgEl("circle", { cx: c, cy: c, r, fill: tint(b.robot), stroke: on || ix.start === i ? INK : "#fff", "stroke-width": on || ix.start === i ? 4 : 3 }));
      g.append(svgEl("text", { x: c, y: c - r + step / 2 + 4, "text-anchor": "middle", "font-size": 11, "font-weight": 700, fill: INK }, `${b.n} ${b.short} ${pct(b.percent)}`));
      if (ix.mine[i]) g.append(badge(c, c + r - step / 2, ix.mine[i], 11));
      svg.append(g);
    });
    const li = py.bands.length - 1, tb = py.bands[li], tk = bandPick(tb, o), ton = o.picked === tk && tk.startsWith("__band_") || ix.start === li;
    const g = hit(svgEl("g", {}), `The target: ${pct(py.percent)}. ${bandSays(tb, ix.mine[li], o.who)}`, ton, () => o.onPick(o.picked === tk ? null : tk));
    g.append(svgEl("circle", { cx: c, cy: c, r: 30, fill: TARGET, stroke: ton ? INK : "#fff", "stroke-width": ton ? 4 : 3 }));
    g.append(svgEl("text", { x: c, y: c + (ix.mine[li] ? -3 : 5), "text-anchor": "middle", "font-size": 14, "font-weight": 700, fill: INK }, pct(py.percent)));
    if (ix.mine[li]) g.append(badge(c, c + 16, ix.mine[li], 10));
    svg.append(g);
    return svg;
  }
  // The one line under the diagrams: where to start, as a button.
  function indexLine(py, o) {
    const ix = indexOf(py, o.who), line = el("div", "index-line");
    if (ix.start >= 0) {
      const b = py.bands[ix.start], go = el("button", "index-go"); go.type = "button"; go.style.borderColor = LIT.red; go.style.background = tint("red");
      go.append(el("span", "index-arrow", "▶"), el("span", "", `Start at layer ${b.n}: ${b.short}`), el("span", "index-n", String(ix.mine[ix.start])), el("span", "", "for you"));
      go.onclick = () => o.onPick("__band_" + b.key);
      line.append(go);
    } else if (o.who === "andre" || o.who === "mariel") { const ok = el("span", "index-ok"); ok.append(dot("green"), el("span", "", " Nothing waits for you in any layer")); line.append(ok); }
    line.append(el("span", "meta", "Bottom layer first. A red number is your jobs in that layer. Tap a layer."));
    return line;
  }

  // THE LEGEND (Mariel, room task 93; Andre's robot, 1 Dec): three lights, two words each. The rest is folded away.
  function legend(c) {
    const box = el("div", "legend");
    const row = el("div", "legend-row");
    for (const k of ["green", "amber", "red"]) { const i = el("span", "legend-item"); i.append(dot(k), el("strong", "", SAYS[k])); row.append(i); }
    const more = el("details", "how"); more.append(el("summary", "", "How it works"));
    for (const line of [
      "Red: a person must click before work can carry on (a yes, an approval, your step, an extra to tick in, a sign-off), or the job is stopped, late or has a bug. Amber: in progress with nobody waiting on a person (an AI is working, or a tile or a date is still to be chosen). Green: on plan, or done. The worst light below sets the light above.",
      "Dates: a date is agreed by Andre and Mariel together, once the work is decided; nobody guesses one. An agreed date is green while there is time, amber in the last third of the time (or the last 7 days), red once it has passed. A date Claude suggests shows as 'proposed' and colours nothing.",
      "Names: next to each colour are the names the job is waiting for. Press Done and your name leaves. When no name is left, the job is done.",
      "100% is when every task on the board is signed off by both Andre and Mariel. Nothing is typed: a task is its ticked hours over its total, a tile is the average of its tasks, the target is the average of the tiles that have tasks.",
      "The diagrams are the index. The layers are the order of priority: start at the bottom of the pyramid, which is the outside ring of the board, and work up to the target. A red number on a layer is how many of its jobs wait for you. Tap a layer and its jobs come up underneath, yours first.",
      "Layers, pyramid from the bottom and dartboard from the outside in: Foundations (system health, back office), Join and know (member groups, live activity), Watch and respond (control map, situation room, smart tracking, trips, local crime), Voice, money, reach (business, marketing and sales, eblockshop), then the target.",
    ]) more.append(el("p", "", line));
    box.append(row, more);
    return box;
  }

  function tileCard(tile, onPick, picked) {
    const b = el("button", "tile" + (picked ? " on" : ""));
    b.type = "button"; b.style.background = tint(tile.robot);
    const foot = el("div", "tile-count");
    if (tile.key === "rules") foot.append(el("span", "", `${tile.tasks.length} kept here, off the board`));
    else if (tile.tasks.length) foot.append(countsRow(tile.counts)); else foot.append(el("span", "", "nothing yet"));
    if (tile.key !== "__unfiled" && tile.key !== "rules") foot.append(dateChip(tile.eta, tile.dateRobot));
    if (tile.bullseye != null) foot.append(el("span", "", ` bullseye ${tile.bullseye}%`));
    b.append(robotIcon(tile.robot), el("div", "tile-name", tile.name), el("div", "tile-goal", tile.goal), el("div", "tile-pct", pct(tile.percent)), foot);
    b.onclick = () => onPick(tile.key);
    return b;
  }
  function taskLine(t, opts) {
    const line = el("label", "next");
    const tick = el("input"); tick.type = "checkbox"; tick.checked = t.nextStep ? false : t.percent >= 99;
    tick.disabled = t.nextStep ? !mayTick(t.nextStep, opts.who) : !mayProgress(t.owner, opts.who);
    tick.onchange = () => { tick.disabled = true; if (t.nextStep) opts.onTick(t.nextStep, "done"); else opts.onProgress(t, tick.checked ? 100 : 0, tick.checked ? "ticked off" : "unticked"); };
    const what = t.nextStep ? `#${t.id} ${t.title} → ${t.nextStep.text} (${t.nextStep.hours} h, ${NAMES[t.nextStep.owner] || t.nextStep.owner})` : `#${t.id} ${t.title}`;
    line.append(tick, dot(t.robot), el("span", "", what), el("span", "meta", ` ${t.percent}%`));
    return line;
  }
  function personBox(p, opts) {
    const box = el("div", "person");
    box.style.borderTop = "6px solid " + LIT[p.robot || "none"];
    const top = el("div", "person-top"); top.append(robotIcon(p.robot), el("div", "person-name", p.name)); box.append(top);
    if (p.total) box.append(countsRow(p.counts)); else box.append(el("div", "meta", "nothing yet"));
    if (p.next) { const r = el("div", "robot-row"); r.append(robotChip(p.next), dateChip(p.next.eta, p.next.dateRobot, p.next.etaProposed), whoRow(p.next, opts)); box.append(taskLine(p.next, opts), r); }
    if (p.who === opts.who || (p.who === "both" && (opts.who === "andre" || opts.who === "mariel"))) {
      const b = el("button", "main small", "What now?"); b.type = "button"; b.onclick = () => opts.onWhatNow(p); box.append(b);
    }
    if (p.open) { const more = el("button", "small", `See all ${p.open}`); more.type = "button"; more.onclick = () => opts.onList(p); box.append(more); }
    return box;
  }
  // "In a spare moment, click and it says: this is what you've got to do now to get there."
  function whatNowCard(p, opts) {
    const card = el("div", "card whatnow");
    card.append(el("div", "meta", `What now, ${p.name}?`));
    const t = p.next;
    if (!t) { card.append(el("div", "title", "Nothing open for you. Pick a tile and add something, or rest.")); return card; }
    const rr = el("div", "robot-row"); rr.append(robotChip(t), dateChip(t.eta, t.dateRobot, t.etaProposed), whoRow(t, opts));
    card.append(rr, el("div", "title", `#${t.id} ${t.title}`));
    if (t.body) card.append(el("div", "body", t.body));
    card.append(el("div", "meta", `${t.tile ? opts.tileName(t.tile) : "no tile yet"} · ${t.percent}%`));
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
    head.append(robotIcon(c.pyramid.robot, "big"), el("div", "dash-title", pct(c.pyramid.percent)), el("div", "dash-sub", "to the target"), lightsBar(c.pyramid.counts, o.picked, o.onPick, c.tasks.filter((t) => t.robot === "red" && t.waiting.includes(o.who)).length));
    if (c.pyramid.bullseye != null) head.append(el("div", "dash-bull", `Bullseye ${pct(c.pyramid.bullseye)}`));
    // THE DIAGRAMS AT THE TOP (Andre, 1 Dec): the pyramid and the dartboard are the index of where the work is.
    const pics = el("div", "dash-pics");
    const left = el("figure", "pic"); left.append(pyramidSvg(c.pyramid, o));
    const right = el("figure", "pic dart"); right.append(dartboardSvg(c.pyramid, o));
    pics.append(left, right);
    root.append(head, macgyverBox(data, c, o), pics, indexLine(c.pyramid, o), namesBar(c, o.picked, o.onPick));
    // THE SURFACE (Andre, 1 Dec): "they should actually come to the front so you don't have to search". The page puts the
    // picked jobs in here, right under the buttons.
    const surface = el("div", "surface"); surface.id = "surface";
    if (o.picked) {
      const bar = el("div", "row surface-bar"); const b = el("button", "main small", "✕ Show everything again"); b.type = "button"; b.onclick = () => o.onPick(null); bar.append(b);
      const tile = c.tiles.find((t) => t.key === o.picked);
      if (tile && o.onTileEta) { const lab = el("label", "date-set"); const d = el("input"); d.type = "date"; d.value = tile.eta || ""; d.onchange = () => { if (d.value) o.onTileEta(tile, d.value); }; lab.append(el("span", "", `${tile.name} ETA `), d); bar.append(lab); }
      surface.append(bar);
    }
    root.append(surface);
    // START HERE: the signed-in person's most urgent job, with their Done button. Done brings up the next one.
    const me = c.people[o.who];
    if (me) {
      const start = el("div", "start"); start.style.borderColor = LIT[me.robot];
      if (me.next) {
        const t = me.next, rr = el("div", "robot-row"); rr.append(robotChip(t), dateChip(t.eta, t.dateRobot, t.etaProposed), whoRow(t, o));
        const all = el("button", "small", `See all my ${me.open}`); all.type = "button"; all.onclick = () => o.onList(me);
        start.append(el("div", "start-label", `${me.name}, start here`), el("div", "start-title", `#${t.id} ${t.title}`), rr, all);
      } else start.append(el("div", "start-label", `${me.name}: nothing waits for you`), dot("green"));
      root.append(start);
    }
    root.append(legend(c));
    root.append(el("h2", "", "Tiles: tap one"));
    const grid = el("div", "tiles");
    for (const t of c.tiles) grid.append(tileCard(t, o.onPick, o.picked === t.key));
    if (c.unfiled.length) {
      const u = { key: "__unfiled", name: "No tile yet", goal: "Choose a tile for each", percent: null, tasks: c.unfiled, counts: { red: 0, amber: c.unfiled.length, green: 0 }, robot: "amber",
        open: c.unfiled.filter((t) => t.percent < 100).length, done: c.unfiled.filter((t) => t.percent === 100).length };
      grid.append(tileCard(u, o.onPick, o.picked === "__unfiled"));
    }
    root.append(grid);
    root.append(el("h2", "", "Who does what next"));
    const row = el("div", "people");
    for (const who of PEOPLE) row.append(personBox(c.people[who], o));
    root.append(row);
    if (c.proposed.length) {
      const fold = el("details", "proposed-fold"); fold.open = c.proposed.length <= 6;
      const sum = el("summary", ""); sum.append(dot("amber"), el("span", "", ` Waiting for a yes (${c.proposed.length})`)); fold.append(sum);
      const list = el("div", "proposed");
      for (const t of c.proposed) { const card = el("div", "card"); card.style.borderLeft = "6px solid " + LIT[t.robot]; const rr = el("div", "robot-row"); rr.append(dateChip(t.eta, t.dateRobot, t.etaProposed), whoRow(t, o)); card.append(rr, el("div", "title", `#${t.id} ${t.title}`)); list.append(card); }
      fold.append(list); root.append(fold);
    }
    const slot = el("div", "whatnow-slot"); root.append(slot);
    if (openWhatNow && c.people[openWhatNow]) slot.replaceChildren(whatNowCard(c.people[openWhatNow], o));
    return c;
  }
  function showWhatNow(root, p, opts) { openWhatNow = p.who; const slot = root.querySelector(".whatnow-slot"); slot.replaceChildren(whatNowCard(p, opts)); slot.scrollIntoView({ block: "nearest" }); }

  // Whose click counts (the database refuses the rest): a step is ticked by its owner; Both by either; an AI's by a person.
  const mayTick = (x, who) => (who === "andre" || who === "mariel") && (x.owner === who || x.owner === "both" || AIS.includes(x.owner));
  const mayProgress = (owner, who) => (who === "andre" || who === "mariel") && (owner === who || owner === "both" || AIS.includes(owner));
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
      const tick = el("input"); tick.type = "checkbox"; tick.checked = x.state === "done"; tick.disabled = x.state === "dropped" || !x.joined || !mayTick(x, opts.who);
      if (!mayTick(x, opts.who)) tick.title = `Only ${NAMES[x.owner] || x.owner} can tick this`;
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
    if (opts.onDue) { const lab = el("label", "date-set"); const d = el("input"); d.type = "date"; d.value = me.eta || ""; d.onchange = () => { if (d.value) opts.onDue(t, d.value); }; lab.append(el("span", "", "ETA "), d); row.append(lab); }
    if (me.kept && me.kept.length) row.append(el("span", "meta", `${me.percent}% from its steps`));
    else {
      const steps = el("div", "steps");
      for (const s of STEPS) {
        const b = el("button", "small" + (me.percent === s ? " on" : ""), s + "%"); b.type = "button";
        b.title = me.setByHand ? `Set by ${NAMES[(data.progress[t.id] || {}).by] || "a person"}` : "Follows the task's status until someone sets it, or until it has steps";
        b.disabled = !mayProgress(me.owner || t.assigned_to, opts.who);
        b.onclick = () => opts.onProgress(t, s, "set below");
        steps.append(b);
      }
      row.append(steps);
    }
    if (me.stopped) row.append(el("span", "meta", "Stopped: not counted."));
    const wrap = el("div"); wrap.append(agreeBlock(me, opts), row, thinkTank(me, opts, false), stepsBlock(me, opts, false));
    return wrap;
  }

  // Puts the robot on a task card below: a coloured edge and a chip that says in a few words what it needs.
  function robotOn(card, t, data, opts) {
    const me = compute(data).tasks.find((x) => x.id === t.id); if (!me) return;
    const rr = el("div", "robot-row"); rr.append(robotChip(me), dateChip(me.eta, me.dateRobot, me.etaProposed), whoRow(me, opts || {}));
    card.style.borderLeft = "6px solid " + LIT[me.robot]; card.prepend(rr);
  }
  window.Dashboard = { compute, render, showWhatNow, taskControls, robotOn, pickList, NAMES, PEOPLE, WS, statusPercent };
})();
