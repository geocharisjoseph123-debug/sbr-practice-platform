// =====================================================
// exam.js  -  Mock Exams for SBR Practice Academy
// =====================================================

(function () {
  "use strict";

  // Do nothing if the page is not ready, so login can never be affected.
  if (
    !document.getElementById("studentArea") ||
    !document.getElementById("teacherArea") ||
    typeof window.showTab !== "function" ||
    typeof window.showTeacherTab !== "function" ||
    typeof db === "undefined"
  ) {
    console.warn("exam.js: the page is not ready, Mock Exams not loaded.");
    return;
  }

  // ---------- small helpers ----------

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function fmtDateTime(iso) {
    return new Date(iso).toLocaleString("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    });
  }

  function pad(n) {
    return String(n).padStart(2, "0");
  }

  function fmtClock(ms) {
    const total = Math.max(0, Math.ceil(ms / 1000));
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    return (h > 0 ? h + ":" + pad(m) : pad(m)) + ":" + pad(s);
  }

  function wordCount(text) {
    const t = text.trim();
    return t ? t.split(/\s+/).length : 0;
  }

  function percentOf(score, max) {
    return Number(max) > 0
      ? Math.round(Number(score) / Number(max) * 100)
      : 0;
  }

  const S = { active: null };

  // ---------- styles ----------

  const style = document.createElement("style");

  style.textContent = `
.panel.pink { border-top-color: #ec4899; }

.exam-actions { margin-top: 12px; display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }

.score-line { font-size: 26px; font-weight: bold; color: #4f46e5; margin: 6px 0; }
.pre { white-space: pre-wrap; line-height: 1.5; }

.result-q {
  border: 1px solid #e2e8f0; border-radius: 10px; padding: 16px;
  margin: 14px 0; background: #fcfcff;
}
.result-q h4 { margin: 14px 0 4px; color: #3730a3; }
.result-q ul { margin: 4px 0; padding-left: 20px; }

.small-input { width: 110px !important; display: inline-block !important; margin: 4px 8px 4px 0 !important; }

.exam-modal-back {
  position: fixed; inset: 0; background: #0f172acc; z-index: 9000;
  display: flex; align-items: center; justify-content: center; padding: 16px;
}
.exam-modal-back.hidden { display: none; }

.exam-modal {
  background: #fff; border-radius: 14px; max-width: 640px; width: 100%;
  max-height: 90vh; overflow: auto; padding: 26px;
}
.exam-modal h2 { margin-top: 0; }
.exam-modal ul { padding-left: 20px; line-height: 1.6; }

#examOverlay {
  position: fixed; inset: 0; z-index: 99999; background: #f8fafc;
  overflow-y: auto; user-select: none; -webkit-user-select: none;
  font-family: Arial, sans-serif; color: #1e293b;
}

#examOverlay textarea {
  user-select: text; -webkit-user-select: text;
  width: 100%; min-height: 240px; padding: 12px; margin: 8px 0 0;
  border: 1px solid #cbd5e1; border-radius: 8px; font: inherit;
}

.exam-bar {
  position: sticky; top: 0; z-index: 5;
  background: linear-gradient(120deg, #4f46e5, #0ea5e9); color: #fff;
  padding: 12px 5%; display: flex; justify-content: space-between;
  align-items: center; gap: 16px; flex-wrap: wrap;
}
.exam-title { font-weight: bold; font-size: 18px; }
.exam-save { font-size: 12px; color: #e0f2fe; }
.exam-viol { font-size: 13px; }
.exam-timer {
  font-size: 30px; font-weight: bold; background: #ffffff26;
  border-radius: 10px; padding: 4px 16px; font-variant-numeric: tabular-nums;
}
.exam-timer.low { background: #dc2626; }

.exam-body { max-width: 900px; margin: 24px auto; padding: 0 16px 60px; }

.exam-note {
  background: #eef2ff; border: 1px solid #c7d2fe; border-radius: 10px;
  padding: 14px 16px; margin-bottom: 14px; line-height: 1.5;
}
.exam-note.rules { background: #fffbeb; border-color: #fde68a; color: #92400e; }

.exam-q {
  background: #fff; border: 1px solid #e2e8f0; border-radius: 12px;
  padding: 20px; margin: 16px 0;
}
.exam-q h3 { margin: 0 0 8px; color: #3730a3; }
.exam-qtext { white-space: pre-wrap; line-height: 1.5; }
.exam-count { font-size: 12px; color: #64748b; text-align: right; margin-top: 4px; }

.exam-warn {
  position: fixed; inset: 0; z-index: 100000; background: #7f1d1def;
  display: flex; align-items: center; justify-content: center;
  text-align: center; padding: 24px;
}
.exam-warn.hidden { display: none; }
.exam-warn-box {
  background: #fff; color: #1e293b; max-width: 520px; border-radius: 14px; padding: 28px;
}

.exam-toast {
  position: fixed; bottom: 24px; left: 50%; transform: translateX(-50%);
  background: #1e293b; color: #fff; padding: 10px 18px; border-radius: 8px;
  z-index: 100001; font-size: 14px;
}

@media print { #examOverlay { display: none !important; } }
`;

  document.head.appendChild(style);

  // ---------- add the tabs and panels ----------

  const studentArea = document.getElementById("studentArea");
  const teacherArea = document.getElementById("teacherArea");

  // Student tab and panel

  const studentTab = el("button", "tab", "Mock Exams");
  studentTab.dataset.tab = "exams";
  studentArea.querySelector(".tabs").appendChild(studentTab);

  const studentPanel = el("div", "panel pink hidden");
  studentPanel.id = "tab-exams";

  studentPanel.appendChild(el("h2", "", "Mock Exams"));

  studentPanel.appendChild(
    el("p", "muted",
      "Timed exams. You have only one attempt at each exam. After you attempt an exam, your score appears here once your teacher releases the results.")
  );

  const filterWrap = el("div");

  const filterSelect = document.createElement("select");

  [
    ["", "All exams"],
    ["not-attempted", "Not attempted"],
    ["attempted", "Attempted"]
  ].forEach(([value, label]) => {
    const option = el("option", "", label);
    option.value = value;
    filterSelect.appendChild(option);
  });

  filterWrap.append(el("label", "", "Status"), filterSelect);

  const studentList = el("div");
  studentList.textContent = "Loading exams...";

  const resultBox = el("div", "hidden");

  studentPanel.append(filterWrap, studentList, resultBox);

  studentArea.appendChild(studentPanel);

  studentTab.addEventListener("click", () => window.showTab("exams"));

  // Teacher tab and panel

  const teacherTab = el("button", "tab", "Mock Exams");
  teacherTab.dataset.ttab = "exams";
  teacherArea.querySelector(".tabs").appendChild(teacherTab);

  const teacherPanel = el("div", "panel pink hidden");
  teacherPanel.id = "teacherExamsPanel";

  teacherArea.appendChild(teacherPanel);

  teacherTab.addEventListener("click", () => window.showTeacherTab("exams"));

  // Make the existing tab functions aware of the new panels

  const baseShowTab = window.showTab;

  window.showTab = function (name) {

    baseShowTab(name);

    studentPanel.classList.toggle("hidden", name !== "exams");

    if (name === "exams") loadStudentExams();
  };

  const baseShowTeacherTab = window.showTeacherTab;

  window.showTeacherTab = function (name) {

    baseShowTeacherTab(name);

    teacherPanel.classList.toggle("hidden", name !== "exams");

    if (name === "exams") loadTeacherExams();
  };

  // =====================================================
  // STUDENT: LIST OF EXAMS
  // =====================================================

  let examRows = [];
  let examServerOffset = 0;

  async function loadStudentExams() {

    if (S.active) return;

    showList();

    studentList.textContent = "Loading exams...";

    const { data, error } = await db.rpc("list_my_exams");

    if (error) {
      studentList.textContent = "Unable to load exams: " + error.message;
      return;
    }

    examRows = data || [];

    if (examRows.length > 0) {
      examServerOffset = Date.parse(examRows[0].server_now) - Date.now();
    }

    renderStudentExams();
  }

  function renderStudentExams() {

    studentList.replaceChildren();

    if (examRows.length === 0) {
      studentList.textContent = "No mock exams have been scheduled yet.";
      return;
    }

    const filter = filterSelect.value;

    const rows = examRows.filter(e => {
      const attempted = Boolean(e.attempt_status);
      if (filter === "attempted") return attempted;
      if (filter === "not-attempted") return !attempted;
      return true;
    });

    if (rows.length === 0) {
      studentList.textContent = "No exams match your filter.";
      return;
    }

    const now = Date.now() + examServerOffset;

    rows.forEach(e => studentList.appendChild(buildExamCard(e, now)));
  }

  filterSelect.addEventListener("change", renderStudentExams);

  function showList() {
    resultBox.classList.add("hidden");
    filterWrap.classList.remove("hidden");
    studentList.classList.remove("hidden");
  }

  function buildExamCard(e, serverNow) {

    const card = el("div", "question");

    card.appendChild(el("h3", "", e.title));

    card.appendChild(
      el("p", "muted",
        e.duration_minutes + " minutes  |  " +
        e.question_count + " questions  |  " +
        e.total_marks + " marks")
    );

    card.appendChild(
      el("p", "muted",
        "Opens: " + fmtDateTime(e.opens_at) +
        "   Closes: " + fmtDateTime(e.closes_at))
    );

    const row = el("div", "exam-actions");

    function badge(text, cls) {
      row.appendChild(el("span", "badge " + cls, text));
    }

    const opens = Date.parse(e.opens_at);
    const closes = Date.parse(e.closes_at);

    const attempted = Boolean(e.attempt_status);

    if (attempted) {

      badge("Attempted", "good");

      const stillRunning =
        e.attempt_status === "in_progress" &&
        Date.parse(e.deadline_at) > serverNow;

      if (stillRunning) {

        badge("In progress – timer is running", "due");

        const resume = el("button", "", "Resume Exam");
        resume.addEventListener("click", () => showRules(e, true));
        row.appendChild(resume);

      } else if (
        e.results_released &&
        e.attempt_status === "marked" &&
        e.my_score !== null && e.my_score !== undefined
      ) {

        const percent = percentOf(e.my_score, e.my_max);

        badge(
          "Score: " + Number(e.my_score) + " / " + Number(e.my_max) +
          " (" + percent + "%)",
          percent >= 50 ? "good" : "weak"
        );

        const view = el("button", "secondary", "View results");
        view.addEventListener("click", () => showResult(e));
        row.appendChild(view);

      } else {

        badge("Results awaited", "due");
      }

    } else {

      badge("Not attempted", "none");

      if (serverNow < opens) {

        badge("Not open yet", "none");

      } else if (serverNow >= closes) {

        badge("Closed", "late");

      } else {

        badge("Open now", "good");

        const start = el("button", "", "Start Exam");
        start.addEventListener("click", () => showRules(e, false));
        row.appendChild(start);
      }
    }

    card.appendChild(row);

    return card;
  }

  // =====================================================
  // STUDENT: RESULTS OF ONE EXAM
  // =====================================================

  function addList(parent, title, items) {

    if (!Array.isArray(items) || items.length === 0) return;

    parent.appendChild(el("h4", "", title));

    const ul = el("ul");

    items.forEach(item => ul.appendChild(el("li", "", String(item))));

    parent.appendChild(ul);
  }

  async function showResult(e) {

    filterWrap.classList.add("hidden");
    studentList.classList.add("hidden");

    resultBox.classList.remove("hidden");
    resultBox.textContent = "Loading your results...";

    const { data, error } = await db.rpc("my_exam_result", {
      p_exam_id: e.exam_id
    });

    const back = el("button", "secondary", "← Back to Mock Exams");
    back.addEventListener("click", showList);

    resultBox.replaceChildren(back);

    if (error || !data) {

      resultBox.appendChild(
        el("p", "error", error ? error.message : "Results are not available.")
      );

      return;
    }

    resultBox.appendChild(el("h3", "", data.title));

    const total = percentOf(data.total_score, data.total_max);

    resultBox.appendChild(
      el("div", "score-line",
        Number(data.total_score) + " / " + Number(data.total_max) +
        "  (" + total + "%)")
    );

    (data.questions || []).forEach((q, index) => {

      const box = el("div", "result-q");

      box.appendChild(el("h3", "", "Question " + (index + 1) + "  (" + q.marks + " marks)"));

      box.appendChild(el("div", "pre", q.question_text));

      box.appendChild(el("h4", "", "Your answer"));

      box.appendChild(
        el("div", "answer-text",
          q.answer_text ? q.answer_text : "(No answer was given)")
      );

      box.appendChild(
        el("div", "score-line",
          "Marks: " +
          (q.score === null || q.score === undefined ? "–" : Number(q.score)) +
          " / " + q.marks)
      );

      const fb = q.feedback || {};

      addList(box, "Strengths", fb.strengths);
      addList(box, "Missing points", fb.missing_points);
      addList(box, "Improvement advice", fb.improvement_advice);

      box.appendChild(el("h4", "", "Model answer"));

      const model = el("div", "model-answer");
      model.appendChild(el("div", "model-answer-text", q.model_answer));

      box.appendChild(model);

      resultBox.appendChild(box);
    });

    resultBox.appendChild(
      el("p", "muted",
        "AI-generated marks are checked by your teacher and are indicative only.")
    );
  }

  // =====================================================
  // STUDENT: RULES DIALOG
  // =====================================================

  function showRules(e, resuming) {

    const back = el("div", "exam-modal-back");
    const box = el("div", "exam-modal");

    box.appendChild(el("h2", "", e.title));

    if (e.instructions) {
      const instr = el("div", "exam-note", e.instructions);
      instr.style.whiteSpace = "pre-wrap";
      box.appendChild(instr);
    }

    box.appendChild(
      el("p", "", resuming
        ? "You are resuming an exam in progress. The timer has kept running."
        : "You will have " + e.duration_minutes +
          " minutes once you click Start. The timer cannot be paused.")
    );

    const rules = el("ul");

    [
      "The exam opens in full-screen mode. Stay in it for the whole exam.",
      "Switching tabs or windows, or leaving full-screen, counts as a warning. At " +
        e.max_violations + " warning(s) your exam is submitted automatically.",
      "Copy, paste, right-click and printing are disabled. Type your own answers.",
      "Your answers save automatically. When the timer reaches zero, your answers are submitted automatically.",
      "Refreshing or closing the page does not stop the timer.",
      "You have only one attempt."
    ].forEach(text => rules.appendChild(el("li", "", text)));

    box.appendChild(rules);

    const msg = el("p", "error");

    const go = el("button", "", resuming ? "Resume Exam" : "I understand – Start Exam");
    const cancel = el("button", "secondary", "Cancel");
    cancel.style.marginLeft = "8px";

    cancel.addEventListener("click", () => back.remove());

    go.addEventListener("click", async () => {

      go.disabled = true;
      msg.textContent = "";

      // Full-screen must be requested straight from the click.

      let fullscreenOk = false;

      if (document.documentElement.requestFullscreen) {

        try {
          await document.documentElement.requestFullscreen();
          fullscreenOk = true;
        } catch (_) {
          msg.textContent =
            "Full-screen is required for the exam. Please allow it and try again.";
          go.disabled = false;
          return;
        }
      }

      const { data, error } = await db.rpc("start_exam", {
        p_exam_id: e.exam_id
      });

      if (error) {

        msg.textContent = error.message;

        go.disabled = false;

        if (document.fullscreenElement) {
          document.exitFullscreen().catch(() => {});
        }

        return;
      }

      back.remove();

      startSession(data, fullscreenOk);
    });

    box.append(msg, go, cancel);

    back.appendChild(box);

    document.body.appendChild(back);
  }

  // =====================================================
  // STUDENT: THE EXAM SCREEN
  // =====================================================

  function showToast(text) {

    const old = document.querySelector(".exam-toast");
    if (old) old.remove();

    const toast = el("div", "exam-toast", text);

    document.body.appendChild(toast);

    setTimeout(() => toast.remove(), 2500);
  }

  function addGuard(ctx, target, type, handler, options) {
    target.addEventListener(type, handler, options);
    ctx.guards.push([target, type, handler, options]);
  }

  function removeGuards(ctx) {
    ctx.guards.forEach(([target, type, handler, options]) =>
      target.removeEventListener(type, handler, options)
    );
    ctx.guards = [];
  }

  function startSession(data, fullscreenOk) {

    const overlay = el("div");
    overlay.id = "examOverlay";

    const ctx = {
      overlay: overlay,
      attemptId: data.attempt_id,
      maxViolations: data.max_violations,
      violations: data.violations || 0,
      endPerf:
        performance.now() +
        (Date.parse(data.deadline_at) - Date.parse(data.server_now)),
      fullscreenRequired: fullscreenOk,
      areas: new Map(),
      dirty: new Set(),
      guards: [],
      finished: false,
      leaveOpen: false,
      saveChain: Promise.resolve(true),
      debounce: null,
      timerId: null,
      saveTimerId: null
    };

    S.active = ctx;

    // ----- top bar -----

    const bar = el("div", "exam-bar");

    const left = el("div");
    left.appendChild(el("div", "exam-title", data.title));

    ctx.note = el("div", "exam-save", "Answers save automatically");
    left.appendChild(ctx.note);

    ctx.violBox = el("div", "exam-viol");

    ctx.timer = el("div", "exam-timer", "--:--");

    bar.append(left, ctx.violBox, ctx.timer);

    // ----- body -----

    const body = el("div", "exam-body");

    if (data.instructions) {
      const instr = el("div", "exam-note", data.instructions);
      instr.style.whiteSpace = "pre-wrap";
      body.appendChild(instr);
    }

    body.appendChild(
      el("div", "exam-note rules",
        "Stay on this screen. Leaving it is recorded as a warning, and at " +
        data.max_violations +
        " warning(s) the exam is submitted automatically. Copy and paste are disabled.")
    );

    const saved = new Map();

    (data.answers || []).forEach(a => saved.set(a.question_id, a.answer_text));

    (data.questions || []).forEach((q, index) => {

      const card = el("div", "exam-q");

      card.appendChild(
        el("h3", "", "Question " + (index + 1) + "  (" + q.marks + " marks)")
      );

      card.appendChild(el("div", "exam-qtext", q.question_text));

      const area = document.createElement("textarea");

      area.placeholder = "Type your answer here...";
      area.spellcheck = false;
      area.autocomplete = "off";
      area.value = saved.get(q.id) || "";

      const count = el("div", "exam-count",
        wordCount(area.value) + " words");

      area.addEventListener("input", () => {

        count.textContent = wordCount(area.value) + " words";

        ctx.dirty.add(q.id);

        ctx.note.textContent = "Unsaved changes...";

        clearTimeout(ctx.debounce);

        ctx.debounce = setTimeout(saveDirty, 1500);
      });

      ctx.areas.set(q.id, area);

      card.append(area, count);

      body.appendChild(card);
    });

    // ----- submit button (with in-page confirmation) -----

    const submitRow = el("div");

    const submitBtn = el("button", "", "Submit Exam");

    submitBtn.addEventListener("click", () => {

      submitRow.replaceChildren();

      submitRow.appendChild(
        el("p", "", "Submit now? You cannot change your answers afterwards.")
      );

      const yes = el("button", "", "Yes, submit my exam");
      const no = el("button", "secondary", "Go back");
      no.style.marginLeft = "8px";

      yes.addEventListener("click", () => finishExam("manual"));

      no.addEventListener("click", () => {
        submitRow.replaceChildren(submitBtn);
      });

      submitRow.append(yes, no);
    });

    submitRow.appendChild(submitBtn);

    body.appendChild(submitRow);

    // ----- warning layer -----

    ctx.warn = el("div", "exam-warn hidden");

    const warnBox = el("div", "exam-warn-box");

    ctx.warnTitle = el("h2", "", "Warning");
    ctx.warnText = el("p", "");
    ctx.warnButton = el("button", "", "Return to exam");

    ctx.warnButton.addEventListener("click", returnToExam);

    warnBox.append(ctx.warnTitle, ctx.warnText, ctx.warnButton);

    ctx.warn.appendChild(warnBox);

    overlay.append(bar, body, ctx.warn);

    document.body.appendChild(overlay);

    document.body.style.overflow = "hidden";

    updateViolations(ctx);

    installGuards(ctx);

    tick();

    ctx.timerId = setInterval(tick, 250);

    ctx.saveTimerId = setInterval(saveDirty, 15000);
  }

  function updateViolations(ctx) {

    ctx.violBox.textContent =
      "Warnings: " + ctx.violations + " of " + ctx.maxViolations +
      "  (exam is submitted at " + ctx.maxViolations + ")";
  }

  function tick() {

    const ctx = S.active;

    if (!ctx || ctx.finished) return;

    const left = ctx.endPerf - performance.now();

    ctx.timer.textContent = fmtClock(left);

    ctx.timer.classList.toggle("low", left < 5 * 60 * 1000);

    if (left <= 0) finishExam("time_expired");
  }

  // ----- saving -----

  function saveDirty() {

    const ctx = S.active;

    if (!ctx) return Promise.resolve(true);

    ctx.saveChain = ctx.saveChain.then(() => doSave(ctx));

    return ctx.saveChain;
  }

  async function doSave(ctx) {

    const ids = Array.from(ctx.dirty);

    if (ids.length === 0) return true;

    ctx.note.textContent = "Saving...";

    let ok = true;

    for (const id of ids) {

      const value = ctx.areas.get(id).value;

      const { error } = await db.rpc("save_exam_answer", {
        p_attempt_id: ctx.attemptId,
        p_question_id: id,
        p_answer: value
      });

      if (error) {

        ok = false;

        if (/time has ended/i.test(error.message) && !ctx.finished) {
          finishExam("server_closed");
        }

        break;
      }

      if (ctx.areas.get(id).value === value) ctx.dirty.delete(id);
    }

    ctx.note.textContent = ok
      ? "All answers saved at " + new Date().toLocaleTimeString()
      : "Could not save – check your internet connection";

    return ok;
  }

  // ----- security guards -----

  function installGuards(ctx) {

    const block = (e) => {
      e.preventDefault();
      showToast("This action is disabled during the exam.");
    };

    ["copy", "cut", "paste", "contextmenu", "drop", "dragstart"].forEach(type =>
      addGuard(ctx, ctx.overlay, type, block, true)
    );

    addGuard(ctx, ctx.overlay, "beforeinput", (e) => {

      if (/^insertFrom(Paste|Drop|Yank)/.test(e.inputType || "")) {
        e.preventDefault();
        showToast("Pasting is disabled during the exam.");
      }

    }, true);

    addGuard(ctx, document, "keydown", (e) => {

      const key = (e.key || "").toLowerCase();
      const mod = e.ctrlKey || e.metaKey;

      const blocked =
        e.key === "F12" ||
        (mod && ["c", "v", "x", "p", "s", "u"].includes(key)) ||
        (mod && e.shiftKey && ["i", "j", "c"].includes(key));

      if (blocked) {
        e.preventDefault();
        showToast("This shortcut is disabled during the exam.");
      }

    }, true);

    addGuard(ctx, document, "visibilitychange", () => {
      if (document.hidden) registerLeave("tab_hidden");
    });

    addGuard(ctx, window, "blur", () => registerLeave("window_blur"));

    addGuard(ctx, document, "fullscreenchange", () => {
      if (ctx.fullscreenRequired && !document.fullscreenElement) {
        registerLeave("fullscreen_exit");
      }
    });

    addGuard(ctx, window, "beforeunload", (e) => {
      e.preventDefault();
      e.returnValue = "";
    });
  }

  async function registerLeave(kind) {

    const ctx = S.active;

    if (!ctx || ctx.finished || ctx.leaveOpen) return;

    ctx.leaveOpen = true;

    ctx.warnTitle.textContent = "Please wait...";
    ctx.warnText.textContent = "Recording this warning.";
    ctx.warnButton.disabled = true;
    ctx.warn.classList.remove("hidden");

    // Save what the student has typed before anything else.
    await saveDirty();

    const { data, error } = await db.rpc("log_exam_violation", {
      p_attempt_id: ctx.attemptId,
      p_kind: kind
    });

    if (ctx.finished) return;

    if (!error && data) {

      ctx.violations = data.violations;

      updateViolations(ctx);

      if (data.status !== "in_progress") {
        finishExam("violations");
        return;
      }
    }

    ctx.warnTitle.textContent = "Warning " + ctx.violations +
      " of " + ctx.maxViolations;

    ctx.warnText.textContent =
      "You left the exam screen. This has been recorded. " +
      "At " + ctx.maxViolations +
      " warning(s) your exam is submitted automatically. " +
      "The timer is still running.";

    ctx.warnButton.disabled = false;
  }

  async function returnToExam() {

    const ctx = S.active;

    if (!ctx || ctx.finished) return;

    if (ctx.fullscreenRequired && !document.fullscreenElement) {

      try {
        await document.documentElement.requestFullscreen();
      } catch (_) {
        ctx.warnText.textContent =
          "Full-screen is required. Please allow full-screen and click the button again.";
        return;
      }
    }

    if (document.hidden) return;

    ctx.warn.classList.add("hidden");

    ctx.leaveOpen = false;
  }

  // ----- finishing the exam -----

  async function finishExam(reason) {

    const ctx = S.active;

    if (!ctx || ctx.finished) return;

    ctx.finished = true;

    clearInterval(ctx.timerId);
    clearInterval(ctx.saveTimerId);
    clearTimeout(ctx.debounce);

    ctx.areas.forEach(area => { area.disabled = true; });

    ctx.warn.classList.add("hidden");

    removeGuards(ctx);

    ctx.note.textContent = "Submitting your exam...";

    let saved = true;

    // If the server already closed the exam, there is nothing left to save.
    if (reason !== "server_closed" && reason !== "violations") {
      saved = await saveDirty();
    }

    let submitted = true;

    if (reason !== "violations") {

      const { error } = await db.rpc("submit_exam", {
        p_attempt_id: ctx.attemptId,
        p_reason: reason
      });

      submitted = !error;
    }

    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }

    showFinished(ctx, reason, saved, submitted);
  }

  function showFinished(ctx, reason, saved, submitted) {

    ctx.overlay.replaceChildren();

    const box = el("div", "exam-body");

    const card = el("div", "exam-q");

    let title = "Your exam has been submitted";
    let text = "Thank you. Your answers have been recorded. " +
               "Your result will appear in Mock Exams after your teacher releases it.";

    if (reason === "time_expired") {
      title = "Time is up – exam submitted";
      text = "The timer reached zero and your saved answers were submitted automatically. " +
             "Your result will appear after your teacher releases it.";
    }

    if (reason === "violations") {
      title = "Exam submitted automatically";
      text = "You left the exam screen too many times, so the exam was submitted " +
             "automatically with the answers you had saved. Your teacher can see this.";
    }

    if (!saved || !submitted) {
      text += " Note: there was a connection problem at the end. Your saved answers " +
              "are safe, and the server will submit them automatically at the deadline.";
    }

    card.append(el("h2", "", title), el("p", "", text));

    const done = el("button", "", "Back to Mock Exams");

    done.addEventListener("click", () => {

      ctx.overlay.remove();

      document.body.style.overflow = "";

      S.active = null;

      loadStudentExams();
    });

    card.appendChild(done);

    box.appendChild(card);

    ctx.overlay.appendChild(box);
  }

  // =====================================================
  // TEACHER: CREATE AND MANAGE EXAMS
  // =====================================================

  const tHead = el("div", "section-head");

  tHead.appendChild(el("h2", "", "Mock Exams"));

  const tToggle = el("button", "", "+ Create Mock Exam");

  tHead.appendChild(tToggle);

  const tMessage = el("p", "muted");

  const tForm = el("div", "form-box hidden");

  function field(labelText, input) {
    tForm.append(el("label", "", labelText), input);
  }

  const formHeading = el("h3", "", "Create a Mock Exam");
  tForm.appendChild(formHeading);

  let editingId = null;      // exam being edited (null = new exam)
  let editLocked = false;    // true when students have already attempted it
  let removedIds = [];       // saved questions removed while editing

  const fTitle = el("input");
  fTitle.placeholder = "Example: SBR Mock Exam 1";
  field("Exam title", fTitle);

  const fInstr = el("textarea");
  fInstr.style.minHeight = "90px";
  fInstr.placeholder = "Instructions shown to students (optional)";
  field("Instructions", fInstr);

  const fDuration = el("input");
  fDuration.type = "number";
  fDuration.min = "1";
  fDuration.max = "360";
  fDuration.placeholder = "Example: 90";
  field("Duration (minutes)", fDuration);

  const fOpens = el("input");
  fOpens.type = "datetime-local";
  field("Opens at", fOpens);

  const fCloses = el("input");
  fCloses.type = "datetime-local";
  field("Closes at (students cannot start after this)", fCloses);

  const fViol = document.createElement("select");

  [1, 2, 3, 4, 5].forEach(n => {
    const opt = el("option", "", n === 1
      ? "1 – submit the first time a student leaves the screen"
      : n + " – submit at the " + n + "th time a student leaves the screen");
    opt.value = String(n);
    if (n === 2) opt.selected = true;
    fViol.appendChild(opt);
  });

  field("Warnings allowed before auto-submit", fViol);

  tForm.appendChild(el("h3", "", "Questions"));

  const blocksBox = el("div");

  tForm.appendChild(blocksBox);

  const blocks = [];

  function renumber() {
    blocks.forEach((b, i) => {
      b.heading.textContent = "Question " + (i + 1);
    });
  }

  function addBlock() {

    const wrap = el("div", "question");

    const heading = el("h3", "", "Question");

    const text = document.createElement("textarea");
    text.placeholder = "Question text";

    const marks = el("input");
    marks.type = "number";
    marks.min = "1";
    marks.placeholder = "Marks, for example 25";

    const model = document.createElement("textarea");
    model.placeholder = "Model answer";

    const guide = document.createElement("textarea");
    guide.placeholder = "Marking guide (points and mark allocation)";

    const remove = el("button", "danger", "Remove question");

    const block = { wrap, heading, text, marks, model, guide };

    remove.addEventListener("click", () => {

      if (editLocked) {
        tMessage.className = "error";
        tMessage.textContent =
          "Students have attempted this exam, so questions cannot be removed.";
        tMessage.scrollIntoView({ block: "center" });
        return;
      }

      if (blocks.length === 1) {
        tMessage.className = "error";
        tMessage.textContent = "An exam needs at least one question.";
        return;
      }

      if (block.id) removedIds.push(block.id);

      blocks.splice(blocks.indexOf(block), 1);

      wrap.remove();

      renumber();
    });

    wrap.append(
      heading,
      el("label", "", "Question text"), text,
      el("label", "", "Marks"), marks,
      el("label", "", "Model answer"), model,
      el("label", "", "Marking guide"), guide,
      remove
    );

    blocks.push(block);

    blocksBox.appendChild(wrap);

    renumber();
  }

  const addBlockButton = el("button", "secondary", "+ Add another question");

  addBlockButton.addEventListener("click", addBlock);

  tForm.appendChild(addBlockButton);

  const publishLabel = el("label");

  const fPublish = el("input");
  fPublish.type = "checkbox";

  publishLabel.append(fPublish, " Publish this exam so students can see it");

  tForm.append(el("br"), publishLabel, el("br"), el("br"));

  const saveButton = el("button", "", "Save Exam");

  tForm.appendChild(saveButton);

  const tList = el("div");

  tList.textContent = "Loading exams...";

  teacherPanel.append(
    tHead,
    tMessage,
    tForm,
    el("h3", "", "All Mock Exams"),
    tList
  );

  tToggle.addEventListener("click", () => {

    const nowHidden = tForm.classList.toggle("hidden");

    if (nowHidden && editingId) resetForm();

    tToggle.textContent = nowHidden ? "+ Create Mock Exam" : "Close form";

    if (!nowHidden && blocks.length === 0) addBlock();
  });

  function resetForm() {

    editingId = null;
    editLocked = false;
    removedIds = [];
    formHeading.textContent = "Create a Mock Exam";
    saveButton.textContent = "Save Exam";
    addBlockButton.classList.remove("hidden");

    fTitle.value = "";
    fInstr.value = "";
    fDuration.value = "";
    fOpens.value = "";
    fCloses.value = "";
    fViol.value = "2";
    fPublish.checked = false;

    blocks.length = 0;

    blocksBox.replaceChildren();

    addBlock();
  }

  saveButton.addEventListener("click", async () => {

    function fail(text) {
      tMessage.className = "error";
      tMessage.textContent = text;
    }

    const title = fTitle.value.trim();
    const duration = Number(fDuration.value);

    if (!title) return fail("Please enter an exam title.");

    if (!duration || duration < 1 || duration > 360) {
      return fail("Duration must be between 1 and 360 minutes.");
    }

    if (!fOpens.value || !fCloses.value) {
      return fail("Please set when the exam opens and closes.");
    }

    const opens = new Date(fOpens.value);
    const closes = new Date(fCloses.value);

    if (!(closes > opens)) {
      return fail("The closing time must be after the opening time.");
    }

    const questionRows = [];

    for (let i = 0; i < blocks.length; i++) {

      const b = blocks[i];

      const marks = Number(b.marks.value);

      if (
        !b.text.value.trim() ||
        !b.model.value.trim() ||
        !b.guide.value.trim() ||
        !marks || marks < 1
      ) {
        return fail(
          "Question " + (i + 1) +
          " needs the question text, marks, model answer and marking guide."
        );
      }

      questionRows.push({
        id: b.id,
        sort_order: i + 1,
        question_text: b.text.value.trim(),
        marks: marks,
        model_answer: b.model.value.trim(),
        marking_guide: b.guide.value.trim()
      });
    }

    saveButton.disabled = true;

    tMessage.className = "muted";
    tMessage.textContent = "Saving exam...";

    try {

      const details = {
        title: title,
        instructions: fInstr.value.trim() || null,
        duration_minutes: duration,
        opens_at: opens.toISOString(),
        closes_at: closes.toISOString(),
        max_violations: Number(fViol.value),
        is_published: fPublish.checked
      };

      if (editingId) {

        await saveChanges(details, questionRows);

      } else {

        const { data: exam, error: examError } = await db
          .from("exams")
          .insert(details)
          .select("id")
          .single();

        if (examError) throw examError;

        const rows = questionRows.map(({ id, ...r }) => ({ ...r, exam_id: exam.id }));

        const { error: qError } = await db
          .from("exam_questions")
          .insert(rows);

        if (qError) {

          await db.from("exams").delete().eq("id", exam.id);

          throw qError;
        }
      }

      tMessage.className = "success";
      tMessage.textContent = editingId
        ? "Changes saved successfully."
        : "Mock exam saved successfully.";

      resetForm();

      tForm.classList.add("hidden");
      tToggle.textContent = "+ Create Mock Exam";

      await loadTeacherExams();

    } catch (error) {

      fail("Error: " + error.message);

    } finally {

      saveButton.disabled = false;
    }
  });

  // ----- editing an existing exam -----

  async function saveChanges(details, questionRows) {

    // .select() shows whether the database really changed the row.
    async function check(query) {
      const { data, error } = await query.select("id");
      if (error) throw error;
      if (!data || data.length === 0) {
        throw new Error("The database did not allow this change.");
      }
    }

    await check(db.from("exams").update(details).eq("id", editingId));

    for (let i = 0; i < questionRows.length; i++) {

      const { id, ...row } = questionRows[i];

      if (id) {
        await check(db.from("exam_questions").update(row).eq("id", id));
      } else {
        const { data, error } = await db
          .from("exam_questions")
          .insert({ ...row, exam_id: editingId })
          .select("id")
          .single();
        if (error) throw error;
        blocks[i].id = data.id;   // so a second Save does not add it twice
      }
    }

    for (const id of removedIds) {
      await check(db.from("exam_questions").delete().eq("id", id));
    }

    removedIds = [];
  }

  // Turns a saved time into the format of a date-and-time box.
  function toLocalInput(iso) {
    const d = new Date(iso);
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) +
      "T" + pad(d.getHours()) + ":" + pad(d.getMinutes());
  }

  async function editExam(examId) {

    tMessage.className = "muted";
    tMessage.textContent = "Opening exam...";

    const { data: exam, error } = await db
      .from("exams")
      .select("*, exam_questions(*)")
      .eq("id", examId)
      .single();

    const attempts = await db.rpc("teacher_exam_attempts", { p_exam_id: examId });

    if (error || attempts.error) {
      tMessage.className = "error";
      tMessage.textContent =
        "Could not open the exam: " + (error || attempts.error).message;
      return;
    }

    resetForm();

    editingId = examId;
    editLocked = (attempts.data || []).length > 0;

    fTitle.value = exam.title;
    fInstr.value = exam.instructions || "";
    fDuration.value = exam.duration_minutes;
    fOpens.value = toLocalInput(exam.opens_at);
    fCloses.value = toLocalInput(exam.closes_at);
    fViol.value = String(exam.max_violations);
    fPublish.checked = exam.is_published;

    blocks.length = 0;
    blocksBox.replaceChildren();

    exam.exam_questions
      .sort((a, b) => a.sort_order - b.sort_order)
      .forEach(q => {
        addBlock();
        const b = blocks[blocks.length - 1];
        b.id = q.id;
        b.text.value = q.question_text;
        b.marks.value = q.marks;
        b.model.value = q.model_answer;
        b.guide.value = q.marking_guide;
      });

    formHeading.textContent = "Edit Mock Exam";
    saveButton.textContent = "Save Changes";
    addBlockButton.classList.toggle("hidden", editLocked);

    tForm.classList.remove("hidden");
    tToggle.textContent = "Close form";

    tMessage.textContent = editLocked
      ? "Students have attempted this exam. You can edit the text, but not add or remove questions. Re-mark with AI if you change a question, marks or marking guide."
      : "Make your changes, then click Save Changes.";

    tMessage.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  // =====================================================
  // TEACHER: LIST, SUBMISSIONS, MARKING, RESULTS
  // =====================================================

  const REASONS = {
    manual: "Submitted by student",
    time_expired: "Timer ended",
    violations: "Auto-submitted (warnings)",
    server_closed: "Closed by server"
  };

  const KINDS = {
    tab_hidden: "Switched tab",
    window_blur: "Left the window",
    fullscreen_exit: "Left full-screen"
  };

  const STATUS_TEXT = {
    in_progress: "In progress",
    submitted: "Submitted – not marked",
    marked: "Marked"
  };

  function who(r) {
    return r.full_name || r.email || "Student";
  }

  async function markAttempt(attemptId) {

    const { error } = await db.functions.invoke("bright-processor", {
      body: { attempt_id: attemptId }
    });

    if (!error) return { ok: true };

    let detail = error.message;

    try {
      if (error.context && typeof error.context.json === "function") {
        const body = await error.context.json();
        if (body.error) detail = body.error;
      }
    } catch (_) {
      // Keep the original message.
    }

    return { ok: false, detail: detail };
  }

  function buildSubmissionsBox(exam) {

    const box = el("div", "form-box hidden");

    const tools = el("div", "exam-actions");
    const msg = el("p", "muted");
    const tableArea = el("div");
    const detailArea = el("div");

    const markAll = el("button", "", "Mark all submitted answers with AI");

    const release = el(
      "button",
      "secondary",
      exam.results_released
        ? "Hide results from students"
        : "Release results to students"
    );

    const refresh = el("button", "secondary", "Refresh");

    tools.append(markAll, release, refresh);

    box.append(tools, msg, tableArea, detailArea);

    let rows = [];

    async function loadTable() {

      tableArea.textContent = "Loading submissions...";

      const { data, error } = await db.rpc("teacher_exam_attempts", {
        p_exam_id: exam.id
      });

      if (error) {
        tableArea.textContent = "Unable to load submissions: " + error.message;
        return;
      }

      rows = data || [];

      tableArea.replaceChildren();

      if (rows.length === 0) {
        tableArea.textContent = "No student has started this exam yet.";
        return;
      }

      const wrap = el("div", "table-wrap");
      const table = el("table", "results-table");

      const head = el("tr");

      ["Student", "Status", "Warnings", "Score", "Actions"].forEach(text =>
        head.appendChild(el("th", "", text))
      );

      table.appendChild(head);

      rows.forEach(r => {

        const tr = el("tr");

        tr.appendChild(el("td", "", who(r)));

        const statusText =
          (STATUS_TEXT[r.status] || r.status) +
          (r.submit_reason && REASONS[r.submit_reason]
            ? " (" + REASONS[r.submit_reason] + ")"
            : "");

        tr.appendChild(el("td", "", statusText));

        tr.appendChild(el("td", "", String(r.violations)));

        tr.appendChild(
          el("td", "",
            r.total_score === null || r.total_score === undefined
              ? "–"
              : Number(r.total_score) + " / " + Number(r.total_max) +
                " (" + percentOf(r.total_score, r.total_max) + "%)")
        );

        const actions = el("td");

        const review = el("button", "secondary", "Review");
        review.style.padding = "6px 12px";
        review.addEventListener("click", () => showDetail(r));

        const mark = el(
          "button",
          "",
          r.status === "marked" ? "Re-mark with AI" : "Mark with AI"
        );

        mark.style.padding = "6px 12px";
        mark.style.marginLeft = "6px";
        mark.disabled = r.status === "in_progress";

        mark.addEventListener("click", async () => {

          mark.disabled = true;

          msg.className = "muted";
          msg.textContent = "Marking " + who(r) + "... this can take up to a minute.";

          const result = await markAttempt(r.attempt_id);

          if (result.ok) {
            msg.className = "success";
            msg.textContent = who(r) + " has been marked.";
          } else {
            msg.className = "error";
            msg.textContent = who(r) + ": " + result.detail;
          }

          await loadTable();
        });

        actions.append(review, mark);

        tr.appendChild(actions);

        table.appendChild(tr);
      });

      wrap.appendChild(table);

      tableArea.appendChild(wrap);
    }

    async function showDetail(r) {

      detailArea.replaceChildren(el("p", "muted", "Loading answers..."));

      const { data, error } = await db.rpc("teacher_exam_attempt_detail", {
        p_attempt_id: r.attempt_id
      });

      if (error || !data) {
        detailArea.replaceChildren(
          el("p", "error", error ? error.message : "Could not load this attempt.")
        );
        return;
      }

      detailArea.replaceChildren();

      detailArea.appendChild(el("h3", "", "Review: " + who(r)));

      const log = Array.isArray(data.violation_log) ? data.violation_log : [];

      if (log.length === 0) {

        detailArea.appendChild(el("p", "muted", "No warnings were recorded."));

      } else {

        detailArea.appendChild(el("h4", "", "Warnings recorded"));

        const ul = el("ul");

        log.forEach(item =>
          ul.appendChild(
            el("li", "",
              (KINDS[item.kind] || item.kind) + " – " + fmtDateTime(item.at))
          )
        );

        detailArea.appendChild(ul);
      }

      (data.questions || []).forEach((q, index) => {

        const card = el("div", "result-q");

        card.appendChild(
          el("h3", "", "Question " + (index + 1) + "  (" + q.marks + " marks)")
        );

        card.appendChild(el("div", "pre", q.question_text));

        card.appendChild(el("h4", "", "Student's answer"));

        card.appendChild(
          el("div", "answer-text",
            q.answer_text ? q.answer_text : "(No answer was given)")
        );

        const fb = q.feedback || {};

        addList(card, "AI strengths", fb.strengths);
        addList(card, "AI missing points", fb.missing_points);
        addList(card, "AI improvement advice", fb.improvement_advice);

        const scoreRow = el("div", "exam-actions");

        scoreRow.appendChild(el("strong", "", "Marks:"));

        const input = el("input", "small-input");
        input.type = "number";
        input.min = "0";
        input.max = String(q.marks);
        input.step = "0.5";
        input.value = q.score === null || q.score === undefined ? "" : q.score;

        const save = el("button", "", "Save score");
        const saved = el("span", "muted");

        save.addEventListener("click", async () => {

          const value = Number(input.value);

          if (input.value === "" || Number.isNaN(value)) {
            saved.className = "error";
            saved.textContent = "Enter a number.";
            return;
          }

          save.disabled = true;

          const { error } = await db.rpc("teacher_set_exam_answer_score", {
            p_attempt_id: r.attempt_id,
            p_question_id: q.id,
            p_score: value
          });

          save.disabled = false;

          if (error) {
            saved.className = "error";
            saved.textContent = error.message;
            return;
          }

          saved.className = "success";
          saved.textContent = "Saved (out of " + q.marks + ")";

          loadTable();
        });

        scoreRow.append(input, el("span", "muted", "/ " + q.marks), save, saved);

        card.appendChild(scoreRow);

        detailArea.appendChild(card);
      });

      detailArea.scrollIntoView({ behavior: "smooth", block: "start" });
    }

    markAll.addEventListener("click", async () => {

      const pending = rows.filter(r => r.status === "submitted");

      if (pending.length === 0) {
        msg.className = "muted";
        msg.textContent = "There is nothing waiting to be marked.";
        return;
      }

      markAll.disabled = true;

      let done = 0;
      const failed = [];

      for (let i = 0; i < pending.length; i++) {

        msg.className = "muted";

        msg.textContent =
          "Marking " + (i + 1) + " of " + pending.length +
          " (" + who(pending[i]) + ")... please keep this page open.";

        const result = await markAttempt(pending[i].attempt_id);

        if (result.ok) {
          done++;
        } else {
          failed.push(who(pending[i]) + ": " + result.detail);
        }
      }

      markAll.disabled = false;

      msg.className = failed.length ? "error" : "success";

      msg.textContent =
        done + " marked." +
        (failed.length ? " Not marked: " + failed.join("; ") : "");

      await loadTable();
    });

    release.addEventListener("click", async () => {

      release.disabled = true;

      const next = !exam.results_released;

      const { error } = await db
        .from("exams")
        .update({ results_released: next })
        .eq("id", exam.id);

      release.disabled = false;

      if (error) {
        msg.className = "error";
        msg.textContent = "Could not update: " + error.message;
        return;
      }

      exam.results_released = next;

      release.textContent = next
        ? "Hide results from students"
        : "Release results to students";

      msg.className = "success";

      msg.textContent = next
        ? "Results released. Students can now see the marks of marked attempts."
        : "Results hidden from students.";
    });

    refresh.addEventListener("click", loadTable);

    box.loadTable = loadTable;

    return box;
  }

  async function loadTeacherExams() {

    tList.textContent = "Loading exams...";

    const { data, error } = await db
      .from("exams")
      .select(
        "id, title, duration_minutes, opens_at, closes_at, " +
        "max_violations, is_published, results_released, " +
        "exam_questions(id, marks)"
      )
      .order("opens_at", { ascending: false });

    if (error) {
      tList.textContent = "Unable to load exams: " + error.message;
      return;
    }

    tList.replaceChildren();

    if (!data || data.length === 0) {
      tList.textContent = "No mock exams created yet.";
      return;
    }

    data.forEach(e => {

      const questions = e.exam_questions || [];

      const totalMarks = questions.reduce((sum, q) => sum + q.marks, 0);

      const card = el("div", "question");

      card.appendChild(el("h3", "", e.title));

      card.appendChild(
        el("p", "muted",
          e.duration_minutes + " minutes  |  " +
          questions.length + " questions  |  " +
          totalMarks + " marks  |  Auto-submit at warning " +
          e.max_violations)
      );

      card.appendChild(
        el("p", "muted",
          "Opens: " + fmtDateTime(e.opens_at) +
          "   Closes: " + fmtDateTime(e.closes_at) +
          "   |   " + (e.is_published ? "Published" : "Draft"))
      );

      const buttons = el("div", "exam-actions");

      const toggle = el("button", "secondary",
        e.is_published ? "Unpublish" : "Publish");

      toggle.addEventListener("click", async () => {

        toggle.disabled = true;

        const { error } = await db
          .from("exams")
          .update({ is_published: !e.is_published })
          .eq("id", e.id);

        if (error) alert("Update failed: " + error.message);

        await loadTeacherExams();
      });

      const subs = buildSubmissionsBox(e);

      const subsButton = el("button", "", "Submissions & Marking");

      subsButton.addEventListener("click", () => {

        const nowHidden = subs.classList.toggle("hidden");

        subsButton.textContent = nowHidden
          ? "Submissions & Marking"
          : "Close submissions";

        if (!nowHidden) subs.loadTable();
      });

      const remove = el("button", "danger", "Delete");

      remove.addEventListener("click", async () => {

        if (!confirm(
          "Delete this exam permanently? Any student attempts and answers will be deleted too."
        )) return;

        remove.disabled = true;

        const { error } = await db.from("exams").delete().eq("id", e.id);

        if (error) alert("Delete failed: " + error.message);

        await loadTeacherExams();
      });

      const edit = el("button", "secondary", "Edit");

      edit.addEventListener("click", () => editExam(e.id));

      buttons.append(subsButton, edit, toggle, remove);

      card.append(buttons, subs);

      tList.appendChild(card);
    });
  }

})();
