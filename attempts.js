// =====================================================
// attempts.js  -  Teacher view: who attempted each question
// =====================================================

(function () {
  "use strict";

  // Do nothing if the page is not ready, so login can never be affected.
  if (
    !document.getElementById("teacherArea") ||
    typeof window.showTeacherTab !== "function" ||
    typeof db === "undefined"
  ) {
    console.warn("attempts.js: the page is not ready, not loaded.");
    return;
  }

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function percentOf(score, max) {
    return Number(max) > 0
      ? Math.round(Number(score) / Number(max) * 100)
      : 0;
  }

  function markText(score, max) {
    if (score === null || score === undefined) return "Not marked";
    return Number(score) + " / " + Number(max) +
           " (" + percentOf(score, max) + "%)";
  }

  // ---------- add the tab and panel ----------

  const teacherArea = document.getElementById("teacherArea");

  const tab = el("button", "tab", "Question Attempts");
  tab.dataset.ttab = "attempts";
  teacherArea.querySelector(".tabs").appendChild(tab);

  const panel = el("div", "panel purple hidden");
  panel.id = "teacherAttemptsPanel";
  teacherArea.appendChild(panel);

  tab.addEventListener("click", () => window.showTeacherTab("attempts"));

  const baseShowTeacherTab = window.showTeacherTab;

  window.showTeacherTab = function (name) {

    baseShowTeacherTab(name);

    panel.classList.toggle("hidden", name !== "attempts");

    if (name === "attempts") loadQuestionList();
  };

  // ---------- page layout ----------

  panel.appendChild(el("h2", "", "Question Attempts"));

  panel.appendChild(
    el("p", "muted",
      "Choose a question to see which students attempted it, their marks and their answers.")
  );

  const filters = el("div", "filter-row");

  function addFilter(labelText, select) {
    const wrap = el("div");
    wrap.append(el("label", "", labelText), select);
    filters.appendChild(wrap);
  }

  const typeSelect = document.createElement("select");

  [
    ["", "All types"],
    ["practice", "Practice questions"],
    ["homework", "Homework"]
  ].forEach(([value, label]) => {
    const option = el("option", "", label);
    option.value = value;
    typeSelect.appendChild(option);
  });

  const questionSelect = document.createElement("select");

  const statusSelect = document.createElement("select");

  [
    ["", "All students"],
    ["attempted", "Attempted"],
    ["not-attempted", "Not attempted"]
  ].forEach(([value, label]) => {
    const option = el("option", "", label);
    option.value = value;
    statusSelect.appendChild(option);
  });

  addFilter("Type", typeSelect);
  addFilter("Question", questionSelect);
  addFilter("Show", statusSelect);

  const refresh = el("button", "secondary", "Refresh");

  const summary = el("p", "muted");
  summary.style.marginTop = "14px";

  const results = el("div");

  panel.append(filters, refresh, summary, results);

  // ---------- data ----------

  let questions = [];
  let students = [];   // one entry per student for the chosen question

  async function loadQuestionList() {

    const chosen = questionSelect.value;

    const { data, error } = await db
      .from("questions")
      .select("id, title, topic, category")
      .order("created_at", { ascending: false });

    if (error) {
      results.textContent = "Unable to load questions: " + error.message;
      return;
    }

    questions = data || [];

    fillQuestionSelect(chosen);

    if (questionSelect.value) loadAttempts();
  }

  function fillQuestionSelect(keep) {

    questionSelect.replaceChildren();

    const first = el("option", "", "Choose a question...");
    first.value = "";
    questionSelect.appendChild(first);

    const type = typeSelect.value;

    questions
      .filter(q => !type || (q.category || "practice") === type)
      .forEach(q => {

        const kind = q.category === "homework" ? "Homework" : "Practice";

        const option = el("option", "",
          "[" + kind + "] " + q.title +
          (q.topic ? "  (" + q.topic + ")" : ""));

        option.value = q.id;

        questionSelect.appendChild(option);
      });

    if (keep && questions.some(q => q.id === keep)) {
      questionSelect.value = keep;
    }
  }

  async function loadAttempts() {

    const id = questionSelect.value;

    if (!id) {
      students = [];
      summary.textContent = "";
      results.textContent = "Choose a question above.";
      return;
    }

    results.textContent = "Loading...";
    summary.textContent = "";

    const { data, error } = await db.rpc("teacher_question_attempts", {
      p_question_id: id
    });

    if (error) {
      results.textContent =
        "Unable to load attempts: " + error.message;
      return;
    }

    // One entry per student, holding all of their attempts.

    const byStudent = new Map();

    (data || []).forEach(row => {

      if (!byStudent.has(row.student_id)) {
        byStudent.set(row.student_id, {
          id: row.student_id,
          name: row.full_name,
          email: row.email,
          attempts: []
        });
      }

      if (row.attempt_number !== null && row.attempt_number !== undefined) {
        byStudent.get(row.student_id).attempts.push({
          number: row.attempt_number,
          answer: row.answer_text,
          score: row.score,
          max: row.max_score
        });
      }
    });

    students = Array.from(byStudent.values());

    students.forEach(s => s.attempts.sort((a, b) => a.number - b.number));

    render();
  }

  // ---------- display ----------

  function render() {

    results.replaceChildren();

    const question = questions.find(q => q.id === questionSelect.value);

    const attemptedCount = students.filter(s => s.attempts.length > 0).length;

    summary.textContent =
      (question ? question.title + ":  " : "") +
      attemptedCount + " of " + students.length +
      " students have attempted this question.";

    const filter = statusSelect.value;

    const rows = students.filter(s => {
      const attempted = s.attempts.length > 0;
      if (filter === "attempted") return attempted;
      if (filter === "not-attempted") return !attempted;
      return true;
    });

    if (rows.length === 0) {
      results.textContent = "No students to show.";
      return;
    }

    const wrap = el("div", "table-wrap");
    const table = el("table", "results-table");

    const head = el("tr");

    [
      "Student",
      "Email",
      "Status",
      "Attempts",
      "Latest mark",
      "Best mark",
      "Answers"
    ].forEach(text => head.appendChild(el("th", "", text)));

    table.appendChild(head);

    rows.forEach(s => {

      const tr = el("tr");

      tr.appendChild(el("td", "", s.name || "(name not set)"));
      tr.appendChild(el("td", "", s.email || ""));

      const attempted = s.attempts.length > 0;

      const statusCell = el("td");

      statusCell.appendChild(
        el("span", "badge " + (attempted ? "good" : "none"),
          attempted ? "Attempted" : "Not attempted")
      );

      tr.appendChild(statusCell);

      tr.appendChild(el("td", "", String(s.attempts.length)));

      const marked = s.attempts.filter(
        a => a.score !== null && a.score !== undefined
      );

      if (marked.length === 0) {

        tr.appendChild(el("td", "", attempted ? "Not marked" : "–"));
        tr.appendChild(el("td", "", attempted ? "Not marked" : "–"));

      } else {

        const latest = marked[marked.length - 1];

        const best = marked.reduce((top, a) =>
          percentOf(a.score, a.max) > percentOf(top.score, top.max) ? a : top
        );

        tr.appendChild(el("td", "", markText(latest.score, latest.max)));
        tr.appendChild(el("td", "", markText(best.score, best.max)));
      }

      const actionCell = el("td");

      let detailRow = null;

      if (attempted) {

        const view = el("button", "secondary", "View answers");

        view.style.padding = "6px 12px";

        view.addEventListener("click", () => {

          const nowHidden = detailRow.classList.toggle("hidden");

          view.textContent = nowHidden ? "View answers" : "Hide answers";
        });

        actionCell.appendChild(view);
      }

      tr.appendChild(actionCell);

      table.appendChild(tr);

      // Hidden row holding every submitted answer

      if (attempted) {

        detailRow = el("tr", "hidden");

        const cell = el("td");
        cell.colSpan = 7;
        cell.style.whiteSpace = "normal";

        s.attempts.forEach(a => {

          const box = el("div", "question");

          box.appendChild(
            el("h3", "",
              "Attempt " + a.number + "  –  " + markText(a.score, a.max))
          );

          const answer = el("div", "answer-text",
            a.answer ? a.answer : "(Empty answer)");

          box.appendChild(answer);

          cell.appendChild(box);
        });

        detailRow.appendChild(cell);

        table.appendChild(detailRow);
      }
    });

    wrap.appendChild(table);

    results.appendChild(wrap);
  }

  typeSelect.addEventListener("change", () => {
    fillQuestionSelect("");
    loadAttempts();
  });

  questionSelect.addEventListener("change", loadAttempts);

  statusSelect.addEventListener("change", render);

  refresh.addEventListener("click", loadQuestionList);

  results.textContent = "Choose a question above.";

})();
