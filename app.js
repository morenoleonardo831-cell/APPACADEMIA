const STORAGE_KEY = "spa_data_v4";
const RANKS = ["E", "D", "C", "B", "A", "S", "SS", "Monarch"];
const ACHIEVEMENTS = [
  { id: "first_training", name: "Primeiro Sangue", rarity: "Comum", test: (g) => g.totalTrainings >= 1 },
  { id: "streak_7", name: "Fogo Interior", rarity: "Raro", test: (g) => g.streak >= 7 },
  { id: "streak_30", name: "Inquebravel", rarity: "Epico", test: (g) => g.streak >= 30 },
  { id: "volume_100", name: "Centena de Ferro", rarity: "Comum", test: (g) => g.totalVolume >= 100 },
  { id: "quick_40", name: "Blitz", rarity: "Raro", test: (g) => g.bestFast <= 40 },
  { id: "train_100", name: "Hunter Veterano", rarity: "Lendario", test: (g) => g.totalTrainings >= 100 },
  { id: "records_10", name: "Quebrador de Limites", rarity: "Epico", test: (g) => g.personalRecords >= 10 },
];
const MEDALS = [
  { id: "bronze_hunter", name: "Bronze Hunter", test: (g) => g.totalTrainings >= 5 },
  { id: "silver_hunter", name: "Silver Hunter", test: (g) => g.totalTrainings >= 20 },
  { id: "gold_hunter", name: "Gold Hunter", test: (g) => g.totalTrainings >= 50 },
  { id: "elite_hunter", name: "Elite Hunter", test: (g) => g.totalVolume >= 25000 },
  { id: "shadow_monarch", name: "Shadow Monarch", test: (g) => g.rank === "Monarch" && g.level >= 25 },
];
const state = {
  workouts: [],
  sessions: [],
  activeSession: null,
  timers: {},
  gamification: {
    username: "Hunter",
    xp: 0,
    level: 1,
    rank: "E",
    streak: 0,
    bestStreak: 0,
    attributes: { strength: 10, endurance: 10, consistency: 10 },
    achievements: [],
    medals: [],
    personalRecords: {},
    historyXpToday: {},
    missionRewards: {},
  },
};
const el = {
  tabs: document.querySelectorAll(".tab-btn"),
  panels: { treinos: by("tab-treinos"), executar: by("tab-executar"), evolucao: by("tab-evolucao"), dashboard: by("tab-dashboard"), status: by("tab-status"), backup: by("tab-backup") },
  workoutsList: by("workouts-list"),
  addWorkoutBtn: by("add-workout-btn"),
  newWorkoutName: by("new-workout-name"),
  newWorkoutDay: by("new-workout-day"),
  newWorkoutGroup: by("new-workout-group"),
  newWorkoutGoal: by("new-workout-goal"),
  newWorkoutLevel: by("new-workout-level"),
  newWorkoutType: by("new-workout-type"),
  startWorkoutSelect: by("start-workout-select"),
  sessionBodyWeight: by("session-bodyweight"),
  sessionEnergy: by("session-energy"),
  sessionNotes: by("session-notes"),
  startSessionBtn: by("start-session-btn"),
  activeSession: by("active-session"),
  evolutionExerciseSelect: by("evolution-exercise-select"),
  evolutionOutput: by("evolution-output"),
  evolutionChart: by("evolution-chart"),
  historyList: by("history-list"),
  dashboardOutput: by("dashboard-output"),
  statusOutput: by("status-output"),
  usernameInput: by("username-input"),
  exportBtn: by("export-btn"),
  importFile: by("import-file"),
  resetAppBtn: by("reset-app-btn"),
  confirmModal: by("confirm-modal"),
  resetConfirmText: by("reset-confirm-text"),
  cancelResetBtn: by("cancel-reset-btn"),
  confirmResetBtn: by("confirm-reset-btn"),
  resetLoading: by("reset-loading"),
  statRank: by("stat-rank"),
  statLevel: by("stat-level"),
  statStreak: by("stat-streak"),
  xpText: by("xp-text"),
  xpFill: by("xp-fill"),
  toast: by("toast"),
  levelupOverlay: by("levelup-overlay"),
  levelupText: by("levelup-text"),
  exerciseTemplate: by("exercise-template"),
};
function by(id) { return document.getElementById(id); }
const uid = () => Math.random().toString(36).slice(2, 11);
const nowIso = () => new Date().toISOString();
const dayKey = (iso) => new Date(iso).toISOString().slice(0, 10);
const fmtSec = (s) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
const fmtDate = (iso) => new Date(iso).toLocaleString("pt-BR");
const xpForLevel = (l) => 120 + (l - 1) * 80;
function toast(msg) { el.toast.textContent = msg; el.toast.classList.remove("hidden"); setTimeout(() => el.toast.classList.add("hidden"), 2400); }
function vibrate() { if (navigator.vibrate) navigator.vibrate([110, 70, 110]); }
function tone(freq = 820, ms = 180) { try { const c = new (window.AudioContext || window.webkitAudioContext)(); const o = c.createOscillator(); const g = c.createGain(); o.type = "triangle"; o.frequency.value = freq; g.gain.value = .07; o.connect(g); g.connect(c.destination); o.start(); setTimeout(() => { o.stop(); c.close(); }, ms); } catch {} }
function showLevelUp(level) { el.levelupText.textContent = `Level ${level}`; el.levelupOverlay.classList.remove("hidden"); vibrate(); tone(980, 260); setTimeout(() => el.levelupOverlay.classList.add("hidden"), 1200); }
function saveState() { localStorage.setItem(STORAGE_KEY, JSON.stringify({ workouts: state.workouts, sessions: state.sessions, gamification: state.gamification })); }
function loadState() {
  const raw = localStorage.getItem(STORAGE_KEY); if (!raw) return;
  try {
    const p = JSON.parse(raw);
    state.workouts = Array.isArray(p.workouts) ? p.workouts : [];
    state.sessions = Array.isArray(p.sessions) ? p.sessions : [];
    state.gamification = { ...state.gamification, ...(p.gamification || {}), attributes: { ...state.gamification.attributes, ...(p.gamification?.attributes || {}) } };
  } catch {}
}
function switchTab(tab) { el.tabs.forEach((b) => b.classList.toggle("active", b.dataset.tab === tab)); Object.entries(el.panels).forEach(([k, p]) => p.classList.toggle("active", k === tab)); }
function ytThumb(url) { if (!url) return ""; const m = url.match(/(?:v=|youtu\.be\/)([A-Za-z0-9_-]{6,})/); return m ? `https://img.youtube.com/vi/${m[1]}/hqdefault.jpg` : ""; }
function ensureExerciseDefaults(ex) { if (!Array.isArray(ex.sets) || !ex.sets.length) ex.sets = [{ reps: 10, weight: 0, completed: false }]; if (!ex.restSeconds) ex.restSeconds = 60; if (!ex.rpe) ex.rpe = 7; }
function computeStreak() {
  if (!state.sessions.length) return 0;
  const days = [...new Set(state.sessions.map((s) => dayKey(s.date)))].sort(); let streak = 1;
  for (let i = days.length - 1; i > 0; i--) { const d = (new Date(days[i]) - new Date(days[i - 1])) / 86400000; if (d === 1) streak++; else break; }
  return streak;
}
function metrics() {
  const totalTrainings = state.sessions.length;
  const totalVolume = state.sessions.reduce((a, s) => a + (s.totalVolume || 0), 0);
  const bestFast = state.sessions.reduce((m, s) => Math.min(m, s.durationMin || 9999), 9999);
  const streak = computeStreak();
  const personalRecords = Object.keys(state.gamification.personalRecords).length;
  const weeks = {};
  state.sessions.forEach((s) => { const d = new Date(s.date); const k = `${d.getFullYear()}-${Math.ceil((d.getDate() + 6 - d.getDay()) / 7)}`; weeks[k] = (weeks[k] || 0) + 1; });
  const avgFrequency = totalTrainings ? Object.values(weeks).reduce((a, b) => a + b, 0) / Math.max(1, Object.keys(weeks).length) : 0;
  return { totalTrainings, totalVolume, bestFast, streak, personalRecords, avgFrequency, rank: state.gamification.rank, level: state.gamification.level };
}
function gainXp(amount, reason) {
  if (amount <= 0) return;
  const g = state.gamification; g.xp += amount;
  const today = dayKey(nowIso()); g.historyXpToday[today] = (g.historyXpToday[today] || 0) + amount;
  toast(`+${amount} XP • ${reason}`); tone(760, 130);
  let need = xpForLevel(g.level);
  while (g.xp >= need) { g.xp -= need; g.level += 1; g.attributes.strength += 2; g.attributes.endurance += 2; g.attributes.consistency += 1; showLevelUp(g.level); need = xpForLevel(g.level); }
}
function updateRank() {
  const m = metrics(); const score = (m.totalTrainings * 4) + (m.totalVolume / 180) + (m.streak * 5) + (m.avgFrequency * 20) + (state.gamification.level * 6);
  let i = 0; if (score >= 60) i = 1; if (score >= 140) i = 2; if (score >= 260) i = 3; if (score >= 420) i = 4; if (score >= 650) i = 5; if (score >= 900) i = 6; if (score >= 1300) i = 7;
  const r = RANKS[i]; if (r !== state.gamification.rank) { state.gamification.rank = r; toast(`Rank elevado para ${r}`); vibrate(); }
}
function getMissions() {
  const today = dayKey(nowIso());
  const t = state.sessions.filter((s) => dayKey(s.date) === today);
  const sets = t.reduce((a, s) => a + s.exercises.reduce((ea, ex) => ea + ex.sets.length, 0), 0);
  const hasRecord = t.some((s) => s.gainedRecord);
  const start = new Date(); start.setDate(start.getDate() - 6);
  const w = state.sessions.filter((s) => new Date(s.date) >= start);
  return {
    daily: [
      { id: "d1", label: "Complete 1 treino hoje", done: t.length >= 1, xp: 40 },
      { id: "d2", label: "Faca 20 series hoje", done: sets >= 20, xp: 35 },
      { id: "d3", label: "Bata um recorde hoje", done: hasRecord, xp: 45 },
    ],
    weekly: [
      { id: "w1", label: "Treine 5 dias na semana", done: new Set(w.map((s) => dayKey(s.date))).size >= 5, xp: 120 },
      { id: "w2", label: "Complete 5 treinos na semana", done: w.length >= 5, xp: 100 },
    ],
  };
}
function applyMissions() {
  const g = state.gamification; const missions = getMissions();
  [...missions.daily, ...missions.weekly].forEach((m) => {
    const key = `${m.id}-${dayKey(nowIso())}`;
    if (m.done && !g.missionRewards[key]) { g.missionRewards[key] = true; gainXp(m.xp, `Missao: ${m.label}`); }
  });
}
function evaluateRewards() {
  const g = state.gamification; const m = metrics();
  ACHIEVEMENTS.forEach((a) => { if (!g.achievements.includes(a.id) && a.test(m)) { g.achievements.push(a.id); gainXp(35, `Conquista: ${a.name}`); toast(`Conquista: ${a.name}`); } });
  MEDALS.forEach((md) => { if (!g.medals.includes(md.id) && md.test({ ...m, rank: g.rank, level: g.level })) { g.medals.push(md.id); gainXp(55, `Medalha: ${md.name}`); toast(`Medalha: ${md.name}`); } });
}
function createExerciseEditor(workout, exercise) {
  ensureExerciseDefaults(exercise);
  const f = el.exerciseTemplate.content.cloneNode(true); const card = f.querySelector(".exercise");
  const name = f.querySelector(".ex-name"), rest = f.querySelector(".ex-rest"), rpe = f.querySelector(".ex-rpe"), video = f.querySelector(".ex-video"), exNotes = f.querySelector(".ex-notes"), execNotes = f.querySelector(".ex-exec-notes"), setsList = f.querySelector(".sets-list"), addSet = f.querySelector(".add-set"), remove = f.querySelector(".remove-exercise"), thumbWrap = f.querySelector(".thumb-wrap");
  name.value = exercise.name || ""; rest.value = exercise.restSeconds || 60; rpe.value = exercise.rpe || 7; video.value = exercise.youtubeUrl || ""; exNotes.value = exercise.notes || ""; execNotes.value = exercise.executionNotes || "";
  const thumb = () => { const t = ytThumb(video.value.trim()); thumbWrap.innerHTML = t ? `<a href="${video.value.trim()}" target="_blank" rel="noopener"><img src="${t}" alt="thumb" /></a>` : ""; };
  const sync = () => { exercise.name = name.value.trim(); exercise.restSeconds = Math.max(5, Number(rest.value) || 60); exercise.rpe = Math.min(10, Math.max(1, Number(rpe.value) || 7)); exercise.youtubeUrl = video.value.trim(); exercise.notes = exNotes.value.trim(); exercise.executionNotes = execNotes.value.trim(); saveState(); };
  const renderSets = () => {
    setsList.innerHTML = "";
    exercise.sets.forEach((set, i) => {
      const r = document.createElement("div"); r.className = "set-row";
      r.innerHTML = `<span class="badge">Serie ${i + 1}</span><input type="number" min="0" step="0.5" value="${set.weight ?? 0}"/><input type="number" min="0" value="${set.reps ?? 0}"/><label><input type="checkbox" ${set.completed ? "checked" : ""}/> Feita</label>`;
      const inp = r.querySelectorAll("input");
      inp[0].addEventListener("input", () => { set.weight = Number(inp[0].value) || 0; saveState(); });
      inp[1].addEventListener("input", () => { set.reps = Number(inp[1].value) || 0; saveState(); });
      inp[2].addEventListener("change", () => { set.completed = inp[2].checked; saveState(); });
      setsList.appendChild(r);
    });
  };
  [name, rest, rpe, video, exNotes, execNotes].forEach((i) => i.addEventListener("input", () => { sync(); thumb(); }));
  addSet.addEventListener("click", () => { exercise.sets.push({ reps: 10, weight: 0, completed: false }); renderSets(); saveState(); });
  remove.addEventListener("click", () => { workout.exercises = workout.exercises.filter((e) => e.id !== exercise.id); saveState(); renderAll(); });
  renderSets(); thumb(); return card;
}
function renderWorkouts() {
  el.workoutsList.innerHTML = "";
  if (!state.workouts.length) { el.workoutsList.innerHTML = `<div class="card muted">Sem treinos cadastrados.</div>`; return; }
  state.workouts.forEach((w) => {
    const c = document.createElement("article"); c.className = "card hologram";
    c.innerHTML = `<div class="workout-head"><input value="${w.name}" maxlength="40" /><button class="danger small">Excluir</button></div><div class="workout-meta"><span>Dia: ${w.dayOfWeek || "-"}</span><span>Grupo: ${w.muscleGroup || "-"}</span><span>Objetivo: ${w.goal || "-"}</span><span>Nivel: ${w.level || "-"}</span></div><div class="exercise-list"></div><button class="secondary small add-ex">+ Exercicio</button>`;
    const n = c.querySelector("input"), d = c.querySelector(".danger"), a = c.querySelector(".add-ex"), l = c.querySelector(".exercise-list");
    n.addEventListener("input", () => { w.name = n.value.trim() || "Treino"; saveState(); renderExecutionControls(); });
    d.addEventListener("click", () => { state.workouts = state.workouts.filter((x) => x.id !== w.id); saveState(); renderAll(); });
    a.addEventListener("click", () => { w.exercises.push({ id: uid(), name: "", restSeconds: 60, rpe: 7, youtubeUrl: "", executionNotes: "", notes: "", sets: [{ reps: 10, weight: 0, completed: false }] }); saveState(); renderAll(); });
    w.exercises.forEach((ex) => l.appendChild(createExerciseEditor(w, ex)));
    el.workoutsList.appendChild(c);
  });
}
function renderExecutionControls() {
  el.startWorkoutSelect.innerHTML = "";
  if (!state.workouts.length) { el.startWorkoutSelect.innerHTML = '<option value="">Cadastre um treino primeiro</option>'; return; }
  state.workouts.forEach((w) => { const op = document.createElement("option"); op.value = w.id; op.textContent = `${w.name} (${w.dayOfWeek || "sem dia"})`; el.startWorkoutSelect.appendChild(op); });
}
function startTimer(id, sec, labelId) {
  pauseTimer(id); const t = state.timers[id] || { remain: sec }; if (!t.remain || t.remain <= 0) t.remain = sec; state.timers[id] = t;
  t.interval = setInterval(() => { t.remain -= 1; const l = document.getElementById(labelId); if (l) l.textContent = fmtSec(Math.max(0, t.remain)); if (t.remain <= 0) { clearInterval(t.interval); t.interval = null; vibrate(); tone(930, 260); } }, 1000);
}
function pauseTimer(id) { const t = state.timers[id]; if (t?.interval) clearInterval(t.interval); if (t) t.interval = null; }
function resetTimer(id, sec, labelId) { pauseTimer(id); state.timers[id] = { remain: sec, interval: null }; const l = document.getElementById(labelId); if (l) l.textContent = fmtSec(sec); }
function buildSessionExerciseCard(ex, i) {
  const c = document.createElement("article"); c.className = "card hologram"; const tid = `${ex.id}-timer`;
  c.innerHTML = `<h3>${i + 1}. ${ex.name || "Exercicio"}</h3><p class="muted">Descanso: ${ex.restSeconds}s | RPE: ${ex.rpe || "-"}</p>${ex.youtubeUrl ? `<div class="thumb-wrap"><a href="${ex.youtubeUrl}" target="_blank" rel="noopener"><img src="${ytThumb(ex.youtubeUrl)}" alt="video" /></a></div>` : ""}<div class="sets-run"></div><div class="timer-box"><div class="timer-display" id="${tid}">${fmtSec(ex.restSeconds || 60)}</div><div class="timer-actions"><button class="primary start">Iniciar</button><button class="secondary pause">Pausar</button><button class="secondary reset">Reiniciar</button><button class="danger skip">Pular</button></div></div><div class="inline-form" style="margin-top:8px;"><button class="secondary done">Concluir exercicio</button><label><input type="checkbox" class="skipped"/> Exercicio pulado</label></div>`;
  const run = c.querySelector(".sets-run");
  ex.sets.forEach((s, si) => {
    const r = document.createElement("div"); r.className = "set-row";
    r.innerHTML = `<span class="badge">Serie ${si + 1}</span><input type="number" min="0" step="0.5" value="${s.weight || 0}"/><input type="number" min="0" value="${s.reps || 0}"/><label><input type="checkbox" ${s.completed ? "checked" : ""}/> OK</label>`;
    const inp = r.querySelectorAll("input");
    inp[0].addEventListener("input", () => { s.weight = Number(inp[0].value) || 0; });
    inp[1].addEventListener("input", () => { s.reps = Number(inp[1].value) || 0; });
    inp[2].addEventListener("change", () => { s.completed = inp[2].checked; if (s.completed) gainXp(4, "Serie concluida"); if (s.completed && state.activeSession?.autoRest) startTimer(ex.id, ex.restSeconds || 60, tid); });
    run.appendChild(r);
  });
  c.querySelector(".done").addEventListener("click", () => { ex.completed = true; gainXp(10, "Exercicio concluido"); });
  c.querySelector(".skipped").addEventListener("change", (e) => { ex.skipped = e.target.checked; });
  c.querySelector(".start").addEventListener("click", () => startTimer(ex.id, ex.restSeconds || 60, tid));
  c.querySelector(".pause").addEventListener("click", () => pauseTimer(ex.id));
  c.querySelector(".reset").addEventListener("click", () => resetTimer(ex.id, ex.restSeconds || 60, tid));
  c.querySelector(".skip").addEventListener("click", () => { pauseTimer(ex.id); document.getElementById(tid).textContent = "00:00"; vibrate(); tone(930, 260); });
  resetTimer(ex.id, ex.restSeconds || 60, tid);
  return c;
}
function startSession() {
  const w = state.workouts.find((x) => x.id === el.startWorkoutSelect.value); if (!w) return;
  state.activeSession = {
    id: uid(), workoutId: w.id, workoutName: w.name, date: nowIso(), type: w.type || "", bodyWeight: Number(el.sessionBodyWeight.value) || 0,
    energy: el.sessionEnergy.value || "", generalNotes: el.sessionNotes.value.trim(), startTs: Date.now(), autoRest: true,
    exercises: w.exercises.map((ex) => ({ id: uid(), exerciseId: ex.id, name: ex.name, restSeconds: ex.restSeconds || 60, rpe: ex.rpe || 7, youtubeUrl: ex.youtubeUrl || "", executionNotes: ex.executionNotes || "", notes: ex.notes || "", skipped: false, completed: false, sets: (ex.sets || []).map((s) => ({ reps: s.reps || 0, weight: s.weight || 0, completed: false })) })),
  };
  renderActiveSession();
}
function checkRecords(session) {
  let rec = false;
  session.exercises.forEach((ex) => {
    const top = Math.max(...ex.sets.map((s) => s.weight || 0), 0); if (!ex.name) return;
    const prev = state.gamification.personalRecords[ex.name] || 0;
    if (top > prev) { state.gamification.personalRecords[ex.name] = top; rec = true; gainXp(20, `Recorde em ${ex.name}`); }
  });
  session.gainedRecord = rec;
}
function finishSession() {
  if (!state.activeSession) return;
  const s = state.activeSession;
  s.durationMin = Math.max(1, Math.round((Date.now() - s.startTs) / 60000));
  s.exercisesSkipped = s.exercises.filter((e) => e.skipped).length;
  s.exercisesDone = s.exercises.filter((e) => !e.skipped).length;
  s.totalVolume = s.exercises.reduce((a, ex) => a + ex.sets.reduce((ea, st) => ea + (st.weight || 0) * (st.reps || 0), 0), 0);
  checkRecords(s);
  state.sessions.push({ ...s });
  state.activeSession = null;
  gainXp(50, "Treino concluido"); if (s.durationMin <= 40) gainXp(15, "Treino rapido"); if (computeStreak() >= 7) gainXp(100, "Sequencia semanal");
  state.gamification.streak = computeStreak(); state.gamification.bestStreak = Math.max(state.gamification.bestStreak || 0, state.gamification.streak);
  updateRank(); evaluateRewards(); applyMissions();
  saveState(); renderAll(); toast("Treino salvo");
}
function renderActiveSession() {
  el.activeSession.innerHTML = ""; if (!state.activeSession) return;
  const t = document.createElement("div"); t.className = "card hologram";
  t.innerHTML = `<h2>${state.activeSession.workoutName}</h2><p class="muted">${fmtDate(state.activeSession.date)}</p><label><input id="auto-rest" type="checkbox" ${state.activeSession.autoRest ? "checked" : ""}/> Iniciar descanso automaticamente ao concluir serie</label><button id="finish-session" class="primary full">Finalizar treino e salvar resumo</button>`;
  t.querySelector("#auto-rest").addEventListener("change", (e) => { state.activeSession.autoRest = e.target.checked; });
  t.querySelector("#finish-session").addEventListener("click", finishSession);
  el.activeSession.appendChild(t);
  state.activeSession.exercises.forEach((ex, i) => el.activeSession.appendChild(buildSessionExerciseCard(ex, i)));
}
function evolutionFor(name) {
  const rows = state.sessions.map((s) => ({ date: s.date, ex: s.exercises.find((e) => (e.name || "").toLowerCase() === name.toLowerCase()) })).filter((x) => x.ex).sort((a, b) => new Date(a.date) - new Date(b.date));
  if (!rows.length) return null;
  const sets = rows.flatMap((r) => r.ex.sets || []); const last = rows[rows.length - 1].ex;
  const maxWeight = Math.max(...sets.map((s) => s.weight || 0)); const avgReps = sets.reduce((a, s) => a + (s.reps || 0), 0) / Math.max(1, sets.length); const bestVolume = Math.max(...rows.map((r) => (r.ex.sets || []).reduce((a, s) => a + (s.reps || 0) * (s.weight || 0), 0)));
  const firstWeight = rows[0].ex.sets[0]?.weight || 0; const lastWeight = last.sets[0]?.weight || 0;
  return { lastWeight, maxWeight, avgReps, bestVolume, deltaKg: lastWeight - firstWeight, compare: rows.length > 1 ? `${rows[rows.length - 2].ex.sets[0]?.weight || 0}kg -> ${lastWeight}kg` : `${lastWeight}kg`, dates: rows.map((r) => `${new Date(r.date).toLocaleDateString("pt-BR")}: ${r.ex.sets[0]?.weight || 0}kg`), weights: rows.map((r) => r.ex.sets[0]?.weight || 0), volumes: rows.map((r) => (r.ex.sets || []).reduce((a, s) => a + (s.reps || 0) * (s.weight || 0), 0)), labels: rows.map((r) => new Date(r.date).toLocaleDateString("pt-BR")) };
}
function drawEvolutionChart(data) {
  const c = el.evolutionChart; if (!c) return; const ctx = c.getContext("2d");
  const dpr = window.devicePixelRatio || 1; c.width = c.clientWidth * dpr; c.height = 180 * dpr; ctx.scale(dpr, dpr);
  const vw = c.clientWidth, vh = 180; ctx.clearRect(0, 0, vw, vh); ctx.fillStyle = "#0d1430"; ctx.fillRect(0, 0, vw, vh);
  if (!data || !data.labels.length) return;
  const pad = 24, maxY = Math.max(1, ...data.weights, ...data.volumes), stepX = data.labels.length > 1 ? (vw - pad * 2) / (data.labels.length - 1) : 1, y = (v) => vh - pad - ((v / maxY) * (vh - pad * 2));
  ctx.strokeStyle = "#3a4a93"; ctx.beginPath(); ctx.moveTo(pad, pad); ctx.lineTo(pad, vh - pad); ctx.lineTo(vw - pad, vh - pad); ctx.stroke();
  const draw = (arr, color) => { ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.beginPath(); arr.forEach((v, i) => { const px = pad + i * stepX, py = y(v); if (!i) ctx.moveTo(px, py); else ctx.lineTo(px, py); }); ctx.stroke(); };
  draw(data.weights, "#30d6ff"); draw(data.volumes, "#7e4dff");
}
function renderEvolutionControls() {
  const names = new Set(); state.workouts.forEach((w) => w.exercises.forEach((e) => e.name && names.add(e.name))); state.sessions.forEach((s) => s.exercises.forEach((e) => e.name && names.add(e.name)));
  el.evolutionExerciseSelect.innerHTML = "<option value=''>Selecione</option>"; [...names].sort((a, b) => a.localeCompare(b, "pt-BR")).forEach((n) => { const o = document.createElement("option"); o.value = n; o.textContent = n; el.evolutionExerciseSelect.appendChild(o); });
}
function renderEvolution() {
  const n = el.evolutionExerciseSelect.value; if (!n) { el.evolutionOutput.textContent = "Selecione um exercicio."; drawEvolutionChart(null); return; }
  const d = evolutionFor(n); if (!d) { el.evolutionOutput.textContent = "Sem historico para este exercicio."; drawEvolutionChart(null); return; }
  el.evolutionOutput.innerHTML = `<div class="metric">Ultima carga: <strong>${d.lastWeight}kg</strong></div><div class="metric">Maior carga: <strong>${d.maxWeight}kg</strong></div><div class="metric">Media de repeticoes: <strong>${d.avgReps.toFixed(1)}</strong></div><div class="metric">Melhor desempenho: <strong>${d.bestVolume.toFixed(0)} kg</strong></div><div class="metric">Evolucao em kg: <strong>${d.deltaKg >= 0 ? "+" : ""}${d.deltaKg.toFixed(1)}kg</strong></div><div class="metric">Comparacao anterior x atual: <strong>${d.compare}</strong></div><div class="metric">Evolucao por data:<br>${d.dates.join("<br>")}</div>`;
  drawEvolutionChart(d);
}
function renderHistory() {
  el.historyList.innerHTML = ""; if (!state.sessions.length) { el.historyList.innerHTML = '<div class="card muted">Sem historico salvo.</div>'; return; }
  [...state.sessions].sort((a, b) => new Date(b.date) - new Date(a.date)).forEach((s) => {
    const prev = [...state.sessions].filter((x) => x.workoutId === s.workoutId && new Date(x.date) < new Date(s.date)).sort((a, b) => new Date(b.date) - new Date(a.date))[0];
    const delta = (s.totalVolume || 0) - (prev?.totalVolume || 0);
    const c = document.createElement("article"); c.className = "card hologram";
    c.innerHTML = `<h3>${s.workoutName}</h3><p class="muted">${fmtDate(s.date)} • Duracao: ${s.durationMin || 0} min • Volume: ${(s.totalVolume || 0).toFixed(0)}kg</p><p class="muted">Peso corporal: ${s.bodyWeight || 0}kg • Energia: ${s.energy || "-"} • Pulados: ${s.exercisesSkipped || 0}</p><p class="muted">Evolucao vs anterior: ${delta >= 0 ? "+" : ""}${delta.toFixed(0)}kg</p>`;
    el.historyList.appendChild(c);
  });
}
function renderDashboard() {
  const m = metrics(); const totalVolume = state.sessions.reduce((a, s) => a + (s.totalVolume || 0), 0); const avgTime = state.sessions.length ? state.sessions.reduce((a, s) => a + (s.durationMin || 0), 0) / state.sessions.length : 0;
  const last = [...state.sessions].sort((a, b) => new Date(b.date) - new Date(a.date))[0]; const next = state.workouts.sort((a, b) => (a.exercises?.length || 0) - (b.exercises?.length || 0))[0]?.name || "-";
  const counts = {}; state.sessions.forEach((s) => s.exercises.forEach((e) => { if (!e.skipped && e.name) counts[e.name] = (counts[e.name] || 0) + 1; }));
  const most = Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] || "-"; const topEvo = Object.keys(counts).map((n) => ({ n, d: evolutionFor(n) })).filter((x) => x.d).sort((a, b) => b.d.deltaKg - a.d.deltaKg)[0]?.n || "-";
  const missions = getMissions(); const dailyNext = missions.daily.find((x) => !x.done)?.label || "Todas concluidas"; const xpToday = state.gamification.historyXpToday[dayKey(nowIso())] || 0;
  el.dashboardOutput.innerHTML = `<div class="metric">Rank atual: <strong>${state.gamification.rank}</strong></div><div class="metric">Total de treinos: <strong>${m.totalTrainings}</strong></div><div class="metric">Frequencia semanal: <strong>${m.avgFrequency.toFixed(1)}/semana</strong></div><div class="metric">Tempo medio: <strong>${avgTime.toFixed(1)} min</strong></div><div class="metric">Exercicio mais feito: <strong>${most}</strong></div><div class="metric">Maior evolucao: <strong>${topEvo}</strong></div><div class="metric">Volume total: <strong>${totalVolume.toFixed(0)} kg</strong></div><div class="metric">Ultimo treino: <strong>${last ? `${last.workoutName} (${new Date(last.date).toLocaleDateString("pt-BR")})` : "-"}</strong></div><div class="metric">Missao diaria atual: <strong>${dailyNext}</strong></div><div class="metric">XP do dia: <strong>${xpToday}</strong></div><div class="metric">Sequencia atual: <strong>${state.gamification.streak} dias</strong></div><div class="metric">Proximo treino sugerido: <strong>${next}</strong></div>`;
}
function renderStatus() {
  const g = state.gamification; const missions = getMissions();
  const ach = g.achievements.map((id) => ACHIEVEMENTS.find((a) => a.id === id)).filter(Boolean).map((a) => `• ${a.name} (${a.rarity})`).join("<br>") || "Nenhuma";
  const med = g.medals.map((id) => MEDALS.find((m) => m.id === id)?.name).filter(Boolean).map((n) => `• ${n}`).join("<br>") || "Nenhuma";
  const volume = state.sessions.reduce((a, s) => a + (s.totalVolume || 0), 0);
  el.statusOutput.innerHTML = `<div class="metric">Hunter: <strong>${g.username}</strong></div><div class="metric">Rank: <strong>${g.rank}</strong></div><div class="metric">Level: <strong>${g.level}</strong></div><div class="metric">Forca: <strong>${g.attributes.strength}</strong></div><div class="metric">Resistencia: <strong>${g.attributes.endurance}</strong></div><div class="metric">Consistencia: <strong>${g.attributes.consistency}</strong></div><div class="metric">Volume total: <strong>${volume.toFixed(0)} kg</strong></div><div class="metric">Sequencia atual: <strong>${g.streak} dias</strong> 🔥</div><div class="metric">Conquistas:<br>${ach}</div><div class="metric">Medalhas:<br>${med}</div><div class="metric">Missoes diarias:<br>${missions.daily.map((m) => `${m.done ? "✅" : "⬜"} ${m.label}`).join("<br>")}</div><div class="metric">Missoes semanais:<br>${missions.weekly.map((m) => `${m.done ? "✅" : "⬜"} ${m.label}`).join("<br>")}</div>`;
  el.usernameInput.value = g.username;
}
function renderStats() {
  const g = state.gamification; const need = xpForLevel(g.level);
  el.statRank.textContent = g.rank; el.statLevel.textContent = g.level; el.statStreak.textContent = `${g.streak}d`;
  el.xpText.textContent = `${g.xp} / ${need}`; el.xpFill.style.width = `${Math.min(100, (g.xp / need) * 100)}%`;
}
function exportJson() {
  const data = { workouts: state.workouts, sessions: state.sessions, gamification: state.gamification, exportedAt: nowIso() };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }); const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = `smartplaceacademy-backup-${new Date().toISOString().slice(0, 10)}.json`; a.click(); URL.revokeObjectURL(a.href);
}
function importJson(file) {
  const r = new FileReader();
  r.onload = () => { try { const p = JSON.parse(r.result); if (!Array.isArray(p.workouts) || !Array.isArray(p.sessions)) throw new Error(); state.workouts = p.workouts; state.sessions = p.sessions; state.gamification = { ...state.gamification, ...(p.gamification || {}) }; saveState(); renderAll(); toast("Backup importado"); } catch { alert("Arquivo de backup invalido."); } };
  r.readAsText(file);
}
async function clearIndexedDbSafely() {
  if (!window.indexedDB || !indexedDB.databases) return;
  try { const dbs = await indexedDB.databases(); await Promise.all((dbs || []).map((d) => d.name).filter(Boolean).map((n) => new Promise((ok) => { const req = indexedDB.deleteDatabase(n); req.onsuccess = req.onerror = req.onblocked = () => ok(); }))); } catch {}
}
async function clearAllAppData() {
  Object.values(state.timers).forEach((t) => t?.interval && clearInterval(t.interval));
  try { localStorage.clear(); } catch {}
  try { sessionStorage.clear(); } catch {}
  await clearIndexedDbSafely();
  if (window.caches) { try { const keys = await caches.keys(); await Promise.all(keys.map((k) => caches.delete(k))); } catch {} }
}
function openResetModal() { el.resetConfirmText.value = ""; el.resetLoading.classList.add("hidden"); el.confirmModal.classList.remove("hidden"); }
function closeResetModal() { el.confirmModal.classList.add("hidden"); }
async function confirmResetFlow() {
  if (el.resetConfirmText.value.trim().toUpperCase() !== "APAGAR") { alert("Digite APAGAR para confirmar."); return; }
  if (!confirm("Confirmacao final: deseja realmente apagar tudo e reiniciar o app?")) return;
  el.resetLoading.classList.remove("hidden"); el.confirmResetBtn.disabled = true; el.cancelResetBtn.disabled = true; await clearAllAppData(); setTimeout(() => { window.location.href = "./"; }, 700);
}
function bindEvents() {
  el.tabs.forEach((b) => b.addEventListener("click", () => switchTab(b.dataset.tab)));
  el.addWorkoutBtn.addEventListener("click", () => {
    const name = el.newWorkoutName.value.trim(); if (!name) return;
    state.workouts.push({ id: uid(), name, dayOfWeek: el.newWorkoutDay.value, muscleGroup: el.newWorkoutGroup.value.trim(), goal: el.newWorkoutGoal.value.trim(), level: el.newWorkoutLevel.value, type: el.newWorkoutType.value.trim(), exercises: [] });
    el.newWorkoutName.value = ""; saveState(); renderAll();
  });
  el.startSessionBtn.addEventListener("click", startSession);
  el.evolutionExerciseSelect.addEventListener("change", renderEvolution);
  el.exportBtn.addEventListener("click", exportJson);
  el.importFile.addEventListener("change", (e) => { if (e.target.files?.[0]) importJson(e.target.files[0]); });
  el.resetAppBtn.addEventListener("click", openResetModal);
  el.cancelResetBtn.addEventListener("click", closeResetModal);
  el.confirmResetBtn.addEventListener("click", confirmResetFlow);
  el.usernameInput.addEventListener("input", () => { state.gamification.username = el.usernameInput.value.trim() || "Hunter"; saveState(); renderStatus(); });
}
function renderAll() {
  state.gamification.streak = computeStreak();
  state.gamification.bestStreak = Math.max(state.gamification.bestStreak || 0, state.gamification.streak);
  updateRank(); evaluateRewards(); applyMissions();
  renderStats(); renderWorkouts(); renderExecutionControls(); renderActiveSession(); renderEvolutionControls(); renderEvolution(); renderHistory(); renderDashboard(); renderStatus();
  saveState();
}
function registerPwa() { if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {}); }
function init() { loadState(); bindEvents(); renderAll(); registerPwa(); }
init();
