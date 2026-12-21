// =====================================================
// progress.js  -  Progress Card and passing probability
//                 (teacher view of each student)
// =====================================================

(function () {
  "use strict";

  // Do nothing if the page is not ready, so login can never be affected.
  if (
    !document.getElementById("detailAttempts") ||
    typeof window.showStudentDetail !== "function" ||
    typeof db === "undefined"
  ) {
    console.warn("progress.js: the page is not ready, Progress Card not loaded.");
    return;
  }

  // ---------- helpers ----------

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

  function band(p) {
    return p >= 50 ? "good" : p >= 40 ? "mid" : "bad";
  }

  function pctSpan(p) {
    return el("span", "pc-" + band(p), p + "%");
  }

  function mean(list) {
    return list.length
      ? Math.round(list.reduce((a, b) => a + b, 0) / list.length)
      : null;
  }

  function markText(row) {
    if (!row) return "Not marked";
    return Number(row.score) + " / " + Number(row.max_score);
  }

  function cell(content) {
    const td = el("td");
    if (content instanceof Node) {
      td.appendChild(content);
    } else {
      td.textContent =
        content === null || content === undefined ? "" : String(content);
    }
    return td;
  }

  function table(headers, rows) {

    const wrap = el("div", "table-wrap");
    const t = el("table", "pc-table");

    const head = el("tr");

    headers.forEach(h => head.appendChild(el("th", "", h)));

    t.appendChild(head);

    rows.forEach(cells => {
      const tr = el("tr");
      cells.forEach(c => tr.appendChild(cell(c)));
      t.appendChild(tr);
    });

    wrap.appendChild(t);

    return wrap;
  }

  // ---------- passing probability (same formula students see) ----------

  const PASS_MARK = 50;   // ACCA pass mark
  const MIN_MARKED = 3;   // marked attempts needed for an estimate

  function passingProbability(averagePercent) {

    const p = 1 / (1 + Math.exp(-(averagePercent - PASS_MARK) / 7));

    return Math.min(99, Math.max(1, Math.round(p * 100)));
  }

  function probBand(probability) {

    if (probability >= 75) return { cls: "pp-high", label: "Strong position" };

    if (probability >= 50) return { cls: "pp-mid", label: "On track – keep improving" };

    if (probability >= 30) return { cls: "pp-low", label: "At risk – more practice needed" };

    return { cls: "pp-vlow", label: "Needs urgent attention" };
  }

  function probCard(title, average, enough, emptyText, basisText) {

    const card = el("div", "pc-prob");

    card.appendChild(el("h4", "", title));

    if (!enough || average === null || average === undefined) {

      card.appendChild(el("p", "muted", emptyText));

      return card;
    }

    const p = passingProbability(Number(average));
    const b = probBand(p);

    card.appendChild(el("div", "pc-prob-value " + b.cls, p + "%"));
    card.appendChild(el("div", "pc-prob-label " + b.cls, b.label));

    const meter = el("div", "pc-bar");
    const fill = el("div", "fill-" + b.cls);
    fill.style.width = p + "%";
    meter.appendChild(fill);
    card.appendChild(meter);

    card.appendChild(
      el("p", "muted", basisText + " Average score: " + average + "%.")
    );

    return card;
  }

  // ---------- styles ----------

  const style = document.createElement("style");

  style.textContent = `
.pc-card { border: 2px solid #c7d2fe; border-radius: 14px; padding: 22px; background: #fff; margin: 16px 0 10px; }
.pc-card * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }

.pc-head { display: flex; justify-content: space-between; flex-wrap: wrap; gap: 10px;
  border-bottom: 3px solid #4f46e5; padding-bottom: 12px; margin-bottom: 14px; }
.pc-head h2 { margin: 0 0 4px; color: #3730a3; }

.pc-tiles { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 10px; margin: 14px 0; }
.pc-tile { border: 1px solid #e2e8f0; border-radius: 10px; padding: 12px; text-align: center; background: #f8fafc; }
.pc-tile .n { font-size: 24px; font-weight: bold; color: #4f46e5; }
.pc-tile .l { font-size: 12px; color: #64748b; }

.pc-probs { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 12px; margin: 14px 0; }
.pc-prob { border: 1px solid #e2e8f0; border-radius: 12px; padding: 16px; background: #fff; }
.pc-prob h4 { margin: 0 0 8px; color: #3730a3; }
.pc-prob-value { font-size: 40px; font-weight: bold; line-height: 1.1; }
.pc-prob-label { font-weight: bold; margin: 2px 0 10px; }

.pp-high { color: #16a34a; }
.pp-mid { color: #d97706; }
.pp-low { color: #ea580c; }
.pp-vlow { color: #dc2626; }

.fill-pp-high { background: #16a34a; height: 100%; }
.fill-pp-mid { background: #f59e0b; height: 100%; }
.fill-pp-low { background: #f97316; height: 100%; }
.fill-pp-vlow { background: #dc2626; height: 100%; }

.pc-card h3 { color: #3730a3; margin: 20px 0 6px; }

.pc-table { width: 100%; border-collapse: collapse; font-size: 13px; margin: 8px 0 18px; }
.pc-table th, .pc-table td { text-align: left; padding: 7px 9px; border-bottom: 1px solid #e2e8f0; vertical-align: top; }
.pc-table th { background: #e0e7ff; color: #3730a3; }

.pc-good { color: #15803d; font-weight: bold; }
.pc-mid { color: #b45309; font-weight: bold; }
.pc-bad { color: #b91c1c; font-weight: bold; }

.pc-bar { height: 8px; background: #e2e8f0; border-radius: 5px; overflow: hidden; min-width: 90px; }
.pc-bar div { height: 100%; }
.pc-bar .good { background: #16a34a; }
.pc-bar .mid { background: #f59e0b; }
.pc-bar .bad { background: #dc2626; }

.pc-tag { display: inline-block; padding: 2px 8px; border-radius: 10px; font-size: 11px; font-weight: bold; background: #e0e7ff; color: #3730a3; }
.pc-tag.hw { background: #ffedd5; color: #9a3412; }

.pc-foot { font-size: 12px; color: #64748b; margin-top: 14px; border-top: 1px solid #e2e8f0; padding-top: 8px; }
.pc-actions { margin: 8px 0; }

.pp-cell { font-weight: bold; white-space: normal; }

#printSheet { display: none; }

@media print {
  body.print-card > *:not(#printSheet) { display: none !important; }
  body.print-card #printSheet { display: block !important; }
  body.print-card { background: #fff !important; }
  .no-print { display: none !important; }
  .pc-card { border: none; padding: 0; }
  .table-wrap { overflow: visible; }
}
`;

  document.head.appendChild(style);

  // ---------- place the card above the detailed attempts ----------

  const detailAttempts = document.getElementById("detailAttempts");

  const cardBox = el("div");

  const subHeading = el("h3", "", "Detailed attempts and answers");
  subHeading.style.marginTop = "26px";

  detailAttempts.parentNode.insertBefore(cardBox, detailAttempts);
  detailAttempts.parentNode.insertBefore(subHeading, detailAttempts);

  // Show the card whenever a student is opened

  const baseShowStudentDetail = window.showStudentDetail;

  let currentId = null;

  window.showStudentDetail = function (student) {

    const result = baseShowStudentDetail(student);

    loadCard(student);

    return result;
  };

  async function loadCard(student) {

    currentId = student.student_id;

    cardBox.replaceChildren(el("p", "muted", "Loading progress card..."));

    const [att, qs, ex] = await Promise.all([
      db.rpc("teacher_student_attempts", { p_student_id: student.student_id }),
      db.from("questions")
        .select("id, title, topic, category, is_published"),
      db.rpc("teacher_student_exam_results", { p_student_id: student.student_id })
    ]);

    // The teacher may have clicked a different student meanwhile.
    if (currentId !== student.student_id) return;

    if (att.error) {
      cardBox.replaceChildren(
        el("p", "error", "Unable to load the progress card: " + att.error.message)
      );
      return;
    }

    renderCard(student, att.data || [], qs.error ? null : qs.data || [], ex);
  }

  // ---------- build the card ----------

  function renderCard(student, attemptRows, questionRows, exRes) {

    // Group the attempts by question

    const byQuestion = new Map();

    attemptRows.forEach(r => {

      if (!byQuestion.has(r.question_id)) {
        byQuestion.set(r.question_id, {
          id: r.question_id,
          title: r.question_title,
          topic: r.question_topic || "",
          category: r.category,
          attempts: []
        });
      }

      byQuestion.get(r.question_id).attempts.push(r);
    });

    const items = Array.from(byQuestion.values());

    items.forEach(q => {

      q.attempts.sort((a, b) => a.attempt_number - b.attempt_number);

      const marked = q.attempts.filter(
        a => a.score !== null && a.score !== undefined
      );

      q.latest = marked.length ? marked[marked.length - 1] : null;

      q.best = marked.length
        ? marked.reduce((top, a) =>
            percentOf(a.score, a.max_score) > percentOf(top.score, top.max_score)
              ? a : top)
        : null;
    });

    items.sort((a, b) =>
      (a.category === "homework" ? 1 : 0) - (b.category === "homework" ? 1 : 0) ||
      a.topic.localeCompare(b.topic) ||
      a.title.localeCompare(b.title)
    );

    const markedItems = items.filter(q => q.latest);

    const avgLatest = mean(markedItems.map(q => percentOf(q.latest.score, q.latest.max_score)));
    const avgBest = mean(markedItems.map(q => percentOf(q.best.score, q.best.max_score)));

    // Average over every marked attempt (this is what the student sees)

    const allMarkedPercents = attemptRows
      .filter(a => a.score !== null && a.score !== undefined)
      .map(a => percentOf(a.score, a.max_score));

    const markedCount = allMarkedPercents.length;

    const avgAll = markedCount
      ? Math.round(allMarkedPercents.reduce((a, b) => a + b, 0) / markedCount * 10) / 10
      : null;

    // Questions this student has not attempted

    const notAttempted = questionRows
      ? questionRows.filter(q => q.is_published && !byQuestion.has(q.id))
      : null;

    // Mock exams

    let exams = null;

    if (!exRes.error) {
      exams = exRes.data || [];
    }

    const markedExams = exams
      ? exams.filter(e =>
          e.status === "marked" &&
          e.total_score !== null && e.total_score !== undefined)
      : [];

    const examPercents = markedExams.map(e => percentOf(e.total_score, e.total_max));

    const avgExam = mean(examPercents);

    // ----- the card -----

    const card = el("div", "pc-card");

    const name = student.full_name || student.email || "Student";

    const head = el("div", "pc-head");

    const headLeft = el("div");
    headLeft.appendChild(el("h2", "", "Progress Card"));
    headLeft.appendChild(el("div", "", name));
    headLeft.appendChild(el("div", "muted", student.email || ""));

    const headRight = el("div");
    headRight.style.textAlign = "right";
    headRight.appendChild(el("strong", "", "SBR Practice Academy"));
    headRight.appendChild(
      el("div", "muted",
        new Date().toLocaleDateString("en-GB", {
          day: "numeric", month: "long", year: "numeric"
        }))
    );

    head.append(headLeft, headRight);

    card.appendChild(head);

    // Summary tiles

    const tiles = el("div", "pc-tiles");

    function tile(number, label) {
      const t = el("div", "pc-tile");
      t.appendChild(el("div", "n", number));
      t.appendChild(el("div", "l", label));
      tiles.appendChild(t);
    }

    tile(String(items.length), "Questions attempted");
    tile(notAttempted ? String(notAttempted.length) : "–", "Not attempted");
    tile(String(attemptRows.length), "Total attempts");
    tile(avgLatest === null ? "–" : avgLatest + "%", "Average (latest attempts)");
    tile(avgBest === null ? "–" : avgBest + "%", "Average (best attempts)");
    tile(avgExam === null ? "–" : avgExam + "%", "Mock exam average");

    card.appendChild(tiles);

    // Passing probability

    card.appendChild(el("h3", "", "Passing probability"));

    const probs = el("div", "pc-probs");

    probs.appendChild(
      probCard(
        "Practice & Homework",
        avgAll,
        markedCount >= MIN_MARKED,
        "Not enough data yet. " + MIN_MARKED +
          " marked attempts are needed for an estimate. This student has " +
          markedCount + ".",
        "Based on " + markedCount + " marked attempts."
      )
    );

    probs.appendChild(
      probCard(
        "Mock Exams",
        avgExam,
        markedExams.length > 0,
        exams === null
          ? "Mock exam results are not available yet."
          : "No marked mock exam yet.",
        "Based on " + markedExams.length + " marked mock exam" +
          (markedExams.length === 1 ? "." : "s.")
      )
    );

    card.appendChild(probs);

    // Question-by-question table

    card.appendChild(el("h3", "", "Questions attempted"));

    if (items.length === 0) {

      card.appendChild(el("p", "muted", "This student has not attempted any questions yet."));

    } else {

      const rows = items.map((q, i) => {

        const tag = el("span", "pc-tag" + (q.category === "homework" ? " hw" : ""),
          q.category === "homework" ? "Homework" : "Practice");

        return [
          String(i + 1),
          q.title,
          q.topic || "–",
          tag,
          String(q.attempts.length),
          markText(q.latest),
          q.latest ? pctSpan(percentOf(q.latest.score, q.latest.max_score)) : "–",
          markText(q.best),
          q.best ? pctSpan(percentOf(q.best.score, q.best.max_score)) : "–"
        ];
      });

      card.appendChild(
        table(
          ["#", "Question", "Standard / topic", "Type", "Attempts",
           "Latest mark", "Latest %", "Best mark", "Best %"],
          rows
        )
      );
    }

    // Performance by standard

    if (markedItems.length > 0) {

      card.appendChild(el("h3", "", "Performance by standard / topic"));

      const groups = new Map();

      markedItems.forEach(q => {

        const key = q.topic || "No topic";

        if (!groups.has(key)) groups.set(key, []);

        groups.get(key).push(percentOf(q.best.score, q.best.max_score));
      });

      const rows = Array.from(groups.entries())
        .sort((a, b) => a[0].localeCompare(b[0], undefined, { numeric: true }))
        .map(([topic, list]) => {

          const avg = mean(list);

          const bar = el("div", "pc-bar");
          const fill = el("div", band(avg));
          fill.style.width = Math.min(100, avg) + "%";
          bar.appendChild(fill);

          return [topic, String(list.length), pctSpan(avg), bar];
        });

      card.appendChild(
        table(["Standard / topic", "Questions", "Average (best attempts)", ""], rows)
      );
    }

    // Mock exams

    card.appendChild(el("h3", "", "Mock exams"));

    if (exams === null) {

      card.appendChild(
        el("p", "muted", "Mock exam results are not available yet.")
      );

    } else if (exams.length === 0) {

      card.appendChild(el("p", "muted", "This student has not taken any mock exam."));

    } else {

      const STATUS = {
        in_progress: "In progress",
        submitted: "Submitted – not marked",
        marked: "Marked"
      };

      const rows = exams.map(e => {

        const hasScore = e.total_score !== null && e.total_score !== undefined;

        return [
          e.title,
          STATUS[e.status] || e.status,
          hasScore ? Number(e.total_score) + " / " + Number(e.total_max) : "–",
          hasScore ? pctSpan(percentOf(e.total_score, e.total_max)) : "–",
          String(e.violations),
          e.results_released ? "Yes" : "No"
        ];
      });

      card.appendChild(
        table(["Exam", "Status", "Mark", "%", "Warnings", "Released to student"], rows)
      );
    }

    // Not attempted

    if (notAttempted && notAttempted.length > 0) {

      const details = el("details");

      details.appendChild(
        el("summary", "", "Questions not attempted (" + notAttempted.length + ")")
      );

      const ul = el("ul");

      notAttempted.forEach(q =>
        ul.appendChild(
          el("li", "",
            q.title + (q.topic ? "  –  " + q.topic : "") +
            (q.category === "homework" ? "  (Homework)" : ""))
        )
      );

      details.appendChild(ul);

      card.appendChild(details);
    }

    card.appendChild(
      el("div", "pc-foot",
        "Prepared by Geo Charis Joseph, ACCA Faculty. " +
        "Marks are from AI marking and are indicative only. " +
        "Passing probability is an estimate based on the ACCA pass mark of " +
        PASS_MARK + "% and is not a prediction or guarantee of the exam result. " +
        "Percentages: green 50% or more, amber 40–49%, red below 40%.")
    );

    // Print button (hidden when printing)

    const actions = el("div", "pc-actions no-print");

    const printButton = el("button", "", "Print / Save as PDF");

    printButton.addEventListener("click", () => printCard(card));

    actions.appendChild(printButton);

    card.insertBefore(actions, card.firstChild);

    cardBox.replaceChildren(card);
  }

  // ---------- printing ----------

  function printCard(card) {

    const sheet = el("div");
    sheet.id = "printSheet";

    sheet.appendChild(card.cloneNode(true));

    document.body.appendChild(sheet);

    document.body.classList.add("print-card");

    function cleanup() {
      document.body.classList.remove("print-card");
      sheet.remove();
      window.removeEventListener("afterprint", cleanup);
    }

    window.addEventListener("afterprint", cleanup);

    window.print();
  }

  // =====================================================
  // STUDENT RESULTS LIST: PASSING PROBABILITY COLUMNS
  // =====================================================

  function probabilityCell(average, enough) {

    const td = el("td", "pp-cell");

    if (!enough || average === null || average === undefined) {
      td.textContent = enough === false ? "Not enough data" : "–";
      td.style.fontWeight = "normal";
      td.style.color = "#64748b";
      return td;
    }

    const p = passingProbability(Number(average));
    const b = probBand(p);

    td.classList.add(b.cls);
    td.textContent = p + "% – " + b.label.split(" – ")[0];

    return td;
  }

  function addProbabilityColumns() {

    const box = document.getElementById("studentTable");

    if (!box) return;

    const tbl = box.querySelector("table");

    if (!tbl || tbl.dataset.probAdded) return;

    tbl.dataset.probAdded = "1";

    const rowsData = typeof studentRows !== "undefined" ? studentRows : [];

    tbl.querySelectorAll("tr").forEach((tr, index) => {

      if (index === 0) {

        [
          "Passing probability – Practice + Homework",
          "Passing probability – Mock Exams"
        ].forEach(text => tr.appendChild(el("th", "", text)));

        return;
      }

      const emailCell = tr.children[1];

      const email = emailCell ? emailCell.textContent : "";

      const data = rowsData.find(r => (r.email || "") === email);

      if (!data) {
        tr.appendChild(el("td", "", "–"));
        tr.appendChild(el("td", "", "–"));
        return;
      }

      tr.appendChild(
        probabilityCell(
          data.average_percent,
          Number(data.marked_attempts || 0) >= MIN_MARKED
        )
      );

      tr.appendChild(
        probabilityCell(
          data.exam_percent,
          data.exam_percent !== null && data.exam_percent !== undefined
        )
      );
    });
  }

  if (typeof window.renderStudentTable === "function") {

    const baseRender = window.renderStudentTable;

    window.renderStudentTable = function () {
      baseRender();
      addProbabilityColumns();
    };

    // The search box keeps its own reference to the original function,
    // so add the columns again after each search.
    const search = document.getElementById("studentSearch");

    if (search) search.addEventListener("input", addProbabilityColumns);
  }

})();
