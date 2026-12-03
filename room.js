"use strict";
// The eblockwatch room. Signs in with email, password and a 6-digit authenticator code. Every rule is enforced by
// the room's own database; this page only shows and asks.
const URL_ = "https://fxtiizplzmcnprnpagop.supabase.co";
const PUBLIC_KEY = "sb_publishable_iwFDjqYH8269xKAd_tS0qg_nHmlYG9h"; // public by design; it opens nothing without a sign-in
if (window.top !== window.self) { document.body.textContent = ""; throw new Error("Not inside another page."); }
const $ = (id) => document.getElementById(id);
const NAMES = { andre:"Andre", mariel:"Mariel", grok:"Grok", chatgpt:"ChatGPT", claude:"Claude" };
const WORK = { design:"design", marketing:"marketing post", template_message:"template message", test_build:"build on the test copy", live:"going live", privacy:"privacy or member data", money:"money", legal:"legal" };
const MARIEL_MAY = ["design","marketing","template_message","test_build"];
const KINDS = { task:"task", advice:"advice", claim:"took a task", report:"report", live_report:"live report", approval:"approval", live_approval:"approval to go live", stop:"stop" };
let who = null, seen = "", armed = null, factor = null, timer = null, idle = null, picked = null, last = null;
// HOW LONG A SIGN-IN LASTS. 0 (as built 28 Nov): nothing is kept in the browser, closing or reloading the page signs you
// out, and so do 30 minutes without a touch. 24 (Andre's wish of 1 Dec, "logging in once every 24 hours"): the sign-in is
// kept in this browser for 24 hours, reloads and idle time included, then it asks again. The 6-digit code is still asked
// at every sign-in. Andre confirmed it on 1 Dec 2026 ("Yes, 24 hours"), knowing that an unlocked Mac or phone is then in
// the room as that person for the day. To go back to the stricter way, set this to 0 and publish.
const STAY_SIGNED_IN_HOURS = 24;
const STAY_MS = STAY_SIGNED_IN_HOURS * 60 * 60 * 1000, SINCE = "eblockwatch-room-since";
const sb = window.supabase.createClient(URL_, PUBLIC_KEY, { auth: { persistSession: STAY_MS > 0, autoRefreshToken: true, detectSessionInUrl: false } });
async function ok(promise) { const { data, error } = await promise; if (error) throw new Error(error.message); return data; }
const api = {
  read: () => ok(sb.rpc("ai_board_person_read", { p_since: null, p_limit: 200 })),
  post: (m) => ok(sb.rpc("ai_board_person_post", { p_kind: m.kind, p_title: m.title, p_body: m.body ?? "", p_reply_to: m.replyTo ?? null, p_assigned_to: m.assignedTo ?? null, p_category: m.category ?? null })),
  file: (task, tile, owner) => ok(sb.rpc("ai_board_person_file", { p_task: task, p_tile: tile, p_owner: owner })),
  progress: (task, percent, note) => ok(sb.rpc("ai_board_person_progress", { p_task: task, p_percent: percent, p_note: note ?? "" })),
  think: (task, w, text) => ok(sb.rpc("ai_board_person_think", { p_task: task, p_w: w, p_text: text })),
  step: (task, text, hours, owner, due, kind, level) => ok(sb.rpc("ai_board_person_step", { p_task: task, p_text: text, p_hours: hours, p_owner: owner, p_due: due, p_kind: kind, p_level: level })),
  agreeStep: (step) => ok(sb.rpc("ai_board_person_agree_step", { p_step: step })),
  due: (task, eta) => ok(sb.rpc("ai_board_person_due", { p_task: task, p_eta: eta })),
  eta: (tile, eta) => ok(sb.rpc("ai_board_person_eta", { p_tile: tile, p_eta: eta })),
  tick: (step, state) => ok(sb.rpc("ai_board_person_tick", { p_step: step, p_state: state })),
  agree: (task, stage) => ok(sb.rpc("ai_board_person_agree", { p_task: task, p_stage: stage })),
};
// The dashboard's hooks: file a task under a tile and an owner, set its percentage, pick a tile, ask "What now?".
const hooks = {
  onFile: (t, tile, owner) => run(() => api.file(t.id, tile, owner), "Filed."),
  onProgress: (t, percent, n) => run(() => api.progress(t.id, percent, n), percent === 100 ? "Ticked off." : "Set to " + percent + "%."),
  onThink: (t, w, text) => run(() => api.think(t.id, w, text), "Saved."),
  onStep: (t, text, hours, owner, due, kind, level) => run(() => api.step(t.id, text, hours, owner, due, kind, level), "Added."),
  onAgreeStep: (x) => run(() => api.agreeStep(x.id), "Your tick is recorded."),
  onApprove: (t) => run(() => api.post({ kind: "approval", title: "Approved to build and test", replyTo: t.id }), "Recorded."),
  onBox: (text) => run(async () => askClaude(await api.post({ kind: "advice", title: ("MacGyver: " + text).slice(0, 160), body: text })), "In the MacGyver box."),
  // THE THINK TANK IN THE BOX (Andre, 1 Dec): a reply under an entry; closing an answered question; and the OK that sends
  // a solution to triage as a job. The job is written by the person whose OK it is, so their yes is already counted.
  // Architecture (Mariel's OK) is a build job and goes through the build approvals; anything else (Andre's OK) is a design job.
  onBoxReply: (m, text) => run(async () => { await api.post({ kind: "advice", title: ("Reply: " + text).slice(0, 160), body: text, replyTo: m.id }); askClaude(m.id); }, "Added under the entry."),
  onMeetSign: (m, sheet, it) => run(() => api.post({ kind: "advice", title: ("Signed: sheet " + sheet.id + " item " + it.n + ": " + it.title).slice(0, 160), body: "Signed off in the 15-minute meeting.", replyTo: m.id }), "Your sign-off is recorded."),
  onBoxClose: (m) => run(() => api.post({ kind: "advice", title: "Closed: answered", body: "Answered. No job needed.", replyTo: m.id }), "Closed."),
  onBoxJob: (m, a, okBy) => run(() => api.post({ kind: "task", title: String(m.body || m.title).replace(/^MacGyver:\s*/i, "").replace(/\s+/g, " ").trim().slice(0, 150),
    body: ("From the MacGyver box, entry " + m.id + ".\n\nThe problem:\n" + (m.body || m.title) + "\n\nClaude's answer:\n" + (a.body || a.title)).slice(0, 3900),
    replyTo: m.id, assignedTo: "claude", category: okBy === "mariel" ? "test_build" : "design" }), "It is a job now. Claude files it under its layer."),
  onDue: (t, eta) => run(() => api.due(t.id, eta), "Date set."),
  onTileEta: (tile, eta) => run(() => api.eta(tile.key, eta), "Date set."),
  onTick: (x, state) => run(() => api.tick(x.id, state), state === "done" ? "Ticked." : state === "dropped" ? "Dropped." : "Unticked."),
  onAgree: (t, stage) => run(() => api.agree(t.id, stage), stage === "start" ? "Your yes is recorded." : "Your sign-off is recorded."),
  onPick: (key) => { picked = key; [0,1,2].forEach((k) => $("s" + k).classList.toggle("on", k === 2)); load(true).then(() => { if (key) $("surface").scrollIntoView({ behavior: "smooth", block: "start" }); }); },
  onWhatNow: (p) => Dashboard.showWhatNow($("dash"), p, { ...hooks, who, tileName: (k) => ((last?.tiles || []).find((x) => x.key === k) || {}).name || k }),
  onList: (p) => { picked = "__person_" + p.who; [0,1,2].forEach((k) => $("s" + k).classList.toggle("on", k === 2)); load(true).then(() => $("surface").scrollIntoView({ behavior: "smooth", block: "start" })); },
};
// Everything from the room is put on screen as plain text, never as page code.
function el(tag, cls, text) { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
let noteTimer;
function note(t) { const n = $("note"); n.textContent = t; n.style.display = "block"; clearTimeout(noteTimer); noteTimer = setTimeout(() => n.style.display = "none", 6000); }
// INSTANT ANSWERS (Andre, 1 Dec 2026: "when it's dropped in, comes here, answers and goes back there immediately").
// The room's answering program (box-answer) is live. Until Andre's AI key is set it says "not switched on" and the page stays quiet.
// When on: after an entry or a reply is saved, the room is asked to have Claude answer under it. If that fails, nothing
// is lost: the entry is kept and still waits for Claude.
const INSTANT_ANSWERS = true;   // on since 1 Dec 2026: Andre's go-ahead and Mariel's OK (room 210, 212). It answers once Andre's AI key is set.
function askClaude(entryId) {
  if (!INSTANT_ANSWERS || !entryId) return;
  sb.functions.invoke("box-answer", { body: { entry: Number(entryId) } })
    .then(({ data, error }) => { if (error || !data) throw new Error("no answer"); if (data.answered) note("Claude has answered."); else if (data.why !== "nothing waits for Claude" && data.why !== "not switched on") note("Claude could not answer at once. Your entry is kept."); })
    .catch(() => note("Claude could not answer at once. Your entry is kept."))
    .finally(() => load(true).catch(() => {}));
}
async function run(fn, done) { try { await fn(); if (done) note(done); await load(true); } catch (e) { note(e.message); } }

// A decision needs two taps.
function decide(row, id, label, cls, message, done) {
  const b = el("button", cls, armed === id + label ? "Tap again to confirm" : label);
  b.type = "button";
  b.onclick = () => { if (armed !== id + label) { armed = id + label; load(true); return; } armed = null; run(() => api.post(message), done); };
  row.append(b);
}
function chip(status) {
  const c = /^stopped/.test(status) ? "stopped" : /^waiting/.test(status) ? "wait" : /approved|live/.test(status) ? "ok" : "";
  return el("span", "chip " + c, status);
}
function taskCard(t) {
  const card = el("div", "card");
  card.append(el("div", "meta", `#${t.id} · from ${NAMES[t.author]} · for ${NAMES[t.assigned_to]} · ${WORK[t.category] ?? "kind not stated"}`), el("div", "title", t.title));
  if (t.body) card.append(el("div", "body", t.body));
  card.append(chip(t.status));
  if (t.assigned_to === "claude" || t.category) {
    const row = el("div", "row"), s = t.status, stoppedBy = s.startsWith("stopped by ") ? s.slice(11) : null;
    const approve = (label) => decide(row, t.id, label, "main", { kind:"approval", title:"Approved to build and test", replyTo:t.id }, "Recorded.");
    const mayApprove = who === "andre" || MARIEL_MAY.includes(t.category);
    if (s === "waiting for approval" || (s === "waiting for Andre" && who === "andre")) approve("Approve build and test");
    if (!mayApprove && s === "waiting for Andre") row.append(el("span", "meta", "Needs Andre's yes."));
    if (stoppedBy === "Mariel" || (stoppedBy === "Andre" && who === "andre")) approve("Restart");
    if (stoppedBy === "Andre" && who !== "andre") row.append(el("span", "meta", "Only Andre can restart this."));
    if (who === "andre" && s === "reported by Claude") decide(row, t.id, "Approve live change", "main", { kind:"live_approval", title:"Approved to go live", replyTo:t.id }, "Live change approved.");
    if (s !== "live, reported by Claude" && (!stoppedBy || (stoppedBy === "Mariel" && who === "andre"))) decide(row, t.id, "Stop", "stop", { kind:"stop", title:"Stopped", replyTo:t.id }, "Stopped.");
    card.append(row);
  }
  if (last && window.Dashboard) card.append(Dashboard.taskControls(t, last, { ...hooks, who }));
  if (last && window.Dashboard) Dashboard.robotOn(card, t, last, { ...hooks, who });
  return card;
}
const when = (at) => new Date(at).toLocaleString([], { day:"numeric", month:"short", hour:"2-digit", minute:"2-digit" });
// The log Andre reviews: what Mariel approved, when, and a way to stop it.
function marielCard(a, t) {
  const card = el("div", "card");
  card.append(el("div", "meta", `${when(a.created_at)} · task #${a.reply_to} · ${WORK[a.category] ?? "restart of work Andre approved"}`), el("div", "title", t ? t.title : "Task not shown"));
  if (!t) return card;
  card.append(chip(t.status));
  if (t.status !== "live, reported by Claude" && !t.status.startsWith("stopped by ")) {
    const row = el("div", "row");
    decide(row, "log" + a.id, "Stop", "stop", { kind:"stop", title:"Stopped", replyTo:t.id }, "Stopped.");
    card.append(row);
  }
  return card;
}
function fill(id, nodes, empty) { const box = $(id); box.replaceChildren(...(nodes.length ? nodes : [el("div", "card meta", empty)])); }

// NEVER WIPE WHAT SOMEONE IS TYPING (1 Dec 2026). The page checks the room every 7 seconds and redraws when anything
// changed. A redraw rebuilds every box, so it would empty the MacGyver box, a think-tank answer or a step while a person
// is still typing in it. So: while the cursor is in a box and a key was pressed in the last two minutes, the redraw waits.
// It happens on the first check after they finish. Their own button press always redraws at once.
let lastKey = 0;
document.addEventListener("input", () => { lastKey = Date.now(); }, true);
function holdRedraw(active, last, now) {
  if (!active || !/^(INPUT|TEXTAREA|SELECT)$/.test(active.tagName || "")) return false;
  if (active.type === "checkbox" || active.type === "button" || active.type === "submit") return false;
  return now - last < 120000;
}
async function load(force) {
  if (!who) return;
  const data = await api.read();
  const sig = JSON.stringify(data) + picked;
  if (!force && sig === seen) return;
  if (!force && holdRedraw(document.activeElement, lastKey, Date.now())) return;   // seen is left as it was: the redraw comes on a later check
  seen = sig; last = data;
  const all = data.messages, tasks = (data.tasks || all.filter((m) => m.kind === "task")).slice().reverse();
  const needs = tasks.filter((t) => (t.assigned_to === "claude" || t.category) && (t.status === "waiting for approval" || t.status === "stopped by Mariel" || (data.you === "andre" && (t.status === "waiting for Andre" || t.status === "stopped by Andre" || t.status === "reported by Claude"))));
  $("me").textContent = `Signed in as ${NAMES[data.you]}`;
  const mainEl = document.querySelector("main"); $("tabs").after(mainEl);   // back in its place before the picture is redrawn
  const dash = window.Dashboard ? Dashboard.render($("dash"), data, { ...hooks, who, picked }) : null;
  fill("approvals", needs.map((t) => taskCard(t)), "Nothing waits for you.");
  fill("marielLog", all.filter((m) => m.kind === "approval" && m.author === "mariel").reverse().map((a) => marielCard(a, tasks.find((t) => t.id === a.reply_to))), "Mariel has approved nothing yet.");
  $("checks").textContent = "Last check-in: " + ["grok","claude","chatgpt"].map((w) => `${NAMES[w]} ${data.checks?.[w] ? when(data.checks[w]) : "not yet"}`).join(" · ");
  let shown = tasks, head = "Tasks";
  const pl = dash ? Dashboard.pickList(dash, picked, who) : null;
  if (pl) { shown = pl.order.map((id) => tasks.find((x) => x.id === id)).filter(Boolean); head = pl.head; }
  mainEl.classList.toggle("focus", !!pl);
  if (pl && $("surface")) $("surface").append(mainEl);   // the picked jobs come to the front, under the buttons
  $("tasksHead").textContent = head;
  fill("tasks", shown.map((t) => taskCard(t)), picked ? "No tasks here yet." : "No tasks yet.");
  fill("messages", [...all].reverse().map((m) => {
    const c = el("div", "card");
    c.append(el("div", "meta", `#${m.id} · ${NAMES[m.author]} · ${KINDS[m.kind]}${m.reply_to ? " · answers #" + m.reply_to : ""} · ${new Date(m.created_at).toLocaleTimeString([], {hour:"2-digit", minute:"2-digit"})}`), el("div", "title", m.title));
    if (m.body) c.append(el("div", "body", m.body));
    return c;
  }), "No messages yet.");
  const labels = [`Approvals (${needs.length})`, `Messages (${all.length})`, `Tasks (${shown.length})`];
  const on = [0,1,2].find((i) => $("s" + i).classList.contains("on")) ?? 0;
  $("tabs").replaceChildren(...labels.map((l, i) => { const b = el("button", i === on ? "on" : "", l); b.type = "button";
    b.onclick = () => { [0,1,2].forEach((k) => $("s" + k).classList.toggle("on", k === i)); load(true); }; return b; }));
}

function show(id) { for (const f of ["signin","newpass","enrol","second","room"]) $(f).hidden = f !== id; }
async function out(why) {
  clearInterval(timer); clearTimeout(idle); who = armed = factor = null; seen = ""; picked = null; last = null;
  const mainEl = document.querySelector("main"); mainEl.classList.remove("focus"); $("tabs").after(mainEl);   // out of the surface before the picture is cleared
  try { localStorage.removeItem(SINCE); } catch (_) { /* no storage */ }
  for (const id of ["approvals","marielLog","messages","tasks","dash"]) $(id).replaceChildren();
  for (const id of ["password","pw1","pw2","code1","code2","title","body"]) $(id).value = "";
  $("qr").removeAttribute("src"); $("secret").textContent = ""; show("signin");
  try { await sb.auth.signOut({ scope: "local" }); } catch (_) { /* already out */ }
  if (why) note(why);
}
// Signed out after 30 minutes without a touch.
function touched() {
  if (!who) return; clearTimeout(idle);
  if (STAY_MS > 0) { let since = 0; try { since = Number(localStorage.getItem(SINCE) || 0); } catch (_) { /* no storage */ }
    idle = setTimeout(() => out(`Signed out after ${STAY_SIGNED_IN_HOURS} hours.`), Math.min(Math.max(since + STAY_MS - Date.now(), 0), 2147483647)); return; }
  idle = setTimeout(() => out("Signed out after 30 minutes."), 30 * 60 * 1000);
}
document.addEventListener("pointerdown", touched); document.addEventListener("keydown", touched);
async function openRoom() {
  const data = await api.read();           // refused unless this login is on the room's list and passed the code
  who = data.you; show("room"); touched();
  picked = "__wait_" + who; [0,1,2].forEach((k) => $("s" + k).classList.toggle("on", k === 2));   // your own jobs first
  await load(true);
  if (last && window.Dashboard && !Dashboard.compute(last).tasks.some((x) => x.waiting.includes(who))) { picked = null; [0,1,2].forEach((k) => $("s" + k).classList.toggle("on", k === 0)); await load(true); }
  timer = setInterval(() => load(false).catch((e) => note(e.message)), 7000);
}
function form(id, fn) { $(id).onsubmit = async (e) => { e.preventDefault(); const b = $(id).querySelector("button"); b.disabled = true; try { await fn(); } catch (err) { note(err.message); } finally { b.disabled = false; } }; }
async function enrol() {
  const list = await ok(sb.auth.mfa.listFactors());
  for (const f of list.all ?? []) if (f.status !== "verified") await ok(sb.auth.mfa.unenroll({ factorId: f.id }));
  const made = await ok(sb.auth.mfa.enroll({ factorType: "totp", friendlyName: "eblockwatch room" }));
  factor = made.id; $("qr").src = made.totp.qr_code; $("secret").textContent = made.totp.secret; show("enrol");
}
form("signin", async () => {
  await ok(sb.auth.signInWithPassword({ email: $("email").value.trim(), password: $("password").value }));
  $("password").value = "";
  const list = await ok(sb.auth.mfa.listFactors());
  const set = (list.totp ?? []).find((f) => f.status === "verified");
  if (set) { factor = set.id; show("second"); $("code2").focus(); } else show("newpass");
});
form("newpass", async () => {
  if ($("pw1").value !== $("pw2").value) throw new Error("The two passwords are not the same.");
  await ok(sb.auth.updateUser({ password: $("pw1").value }));
  $("pw1").value = $("pw2").value = ""; await enrol();
});
async function withCode(input) {
  await ok(sb.auth.mfa.challengeAndVerify({ factorId: factor, code: $(input).value.trim() }));
  $(input).value = ""; $("qr").removeAttribute("src"); $("secret").textContent = "";
  if (STAY_MS > 0) { try { localStorage.setItem(SINCE, String(Date.now())); } catch (_) { /* no storage */ } }
  try { await openRoom(); } catch (e) { await out("Your login is not on the room's list yet. Ask Andre."); }
}
form("enrol", () => withCode("code1"));
form("second", () => withCode("code2"));
$("out").onclick = () => out("Signed out.");
$("kind").onchange = () => { const task = $("kind").value === "task"; $("to").hidden = !task; $("work").hidden = !task; };
$("compose").onsubmit = (e) => {
  e.preventDefault();
  const task = $("kind").value === "task";
  run(async () => { await api.post({ kind:$("kind").value, title:$("title").value, body:$("body").value, assignedTo: task ? $("to").value : null, category: task ? ($("work").value || null) : null }); $("title").value = ""; $("body").value = ""; }, "Posted.");
};
// With a kept sign-in: on opening the page, go straight into the room if this browser signed in (with the code) inside the
// allowed time. Anything else, a missing or old sign-in, or the room refusing it, leaves you on the sign-in page.
if (STAY_MS > 0) (async () => {
  try {
    const since = Number(localStorage.getItem(SINCE) || 0);
    const { data } = await sb.auth.getSession();
    if (!data || !data.session) return;
    if (!since || Date.now() - since > STAY_MS) { await out(`Signed out after ${STAY_SIGNED_IN_HOURS} hours.`); return; }
    await openRoom();
  } catch (_) { show("signin"); }
})();
