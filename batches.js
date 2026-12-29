// batches.js - Kannur and Calicut batches
(function () {
  "use strict";

  const BATCHES = ["Kannur", "Calicut"];
  const studentArea = document.getElementById("studentArea");
  const teacherArea = document.getElementById("teacherArea");
  if (!studentArea || !teacherArea || typeof db === "undefined") return;

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function choices(select, emptyText, value) {
    [""].concat(BATCHES).forEach(v => {
      const option = el("option", "", v || emptyText);
      option.value = v;
      select.appendChild(option);
    });
    select.value = value || "";
    return select;
  }

  // ---------- student: choose batch ----------

  const box = el("div", "form-box hidden");
  studentArea.insertBefore(box, studentArea.firstChild);

  async function showStudentBatch() {
    const { data, error } = await db.rpc("my_batch");
    box.replaceChildren();
    box.classList.add("hidden");
    if (error || !data || data.role === "teacher") return;
    box.classList.remove("hidden");

    if (data.batch) {
      box.appendChild(el("strong", "", "Your batch: " + data.batch));
      return;
    }

    const select = choices(el("select"), "Select your batch");
    const save = el("button", "", "Save batch");
    const msg = el("p", "muted",
      "Choose carefully. Only your teacher can change it later.");

    save.addEventListener("click", async () => {
      if (!select.value) return;
      save.disabled = true;
      const { error } = await db.rpc("set_my_batch", { p_batch: select.value });
      save.disabled = false;
      if (error) {
        msg.className = "error";
        msg.textContent = error.message;
        return;
      }
      showStudentBatch();
    });

    box.append(el("label", "", "Which batch are you in?"), select, save, msg);
  }

  // setTimeout: Supabase calls must not run inside this callback.
  db.auth.onAuthStateChange((event, session) => {
    if (session && (event === "SIGNED_IN" || event === "INITIAL_SESSION")) {
      setTimeout(showStudentBatch, 0);
    }
  });

  // ---------- teacher: Batches tab ----------

  const tab = el("button", "tab", "Batches");
  tab.dataset.ttab = "batches";
  teacherArea.querySelector(".tabs").appendChild(tab);

  const panel = el("div", "panel purple hidden");
  const message = el("p", "muted");
  const filter = choices(el("select"), "All batches");
  const students = el("div");
  const exams = el("div");

  panel.append(
    el("h2", "", "Batches"), message,
    el("h3", "", "Students and marks"),
    el("label", "", "Show batch"), filter, students,
    el("h3", "", "Which batch gets each mock exam?"), exams
  );
  teacherArea.appendChild(panel);

  const baseShow = window.showTeacherTab;
  window.showTeacherTab = function (name) {
    baseShow(name);
    panel.classList.toggle("hidden", name !== "batches");
    if (name === "batches") load();
  };
  tab.addEventListener("click", () => window.showTeacherTab("batches"));

  let rows = [];

  async function save(fn, args, select) {
    select.disabled = true;
    const { error } = await db.rpc(fn, args);
    select.disabled = false;
    message.className = error ? "error" : "success";
    message.textContent = error ? "Could not save: " + error.message : "Saved.";
    return !error;
  }

  function render() {
    const list = rows.filter(r => !filter.value || r.batch === filter.value);
    students.replaceChildren();
    if (!list.length) {
      students.textContent = "No students in this batch yet.";
      return;
    }
    const wrap = el("div", "table-wrap");
    const table = el("table", "results-table");
    const head = el("tr");
    ["Student", "Batch", "Practice + Homework %", "Mock Exam %"]
      .forEach(t => head.appendChild(el("th", "", t)));
    table.appendChild(head);

    list.forEach(r => {
      const tr = el("tr");
      const select = choices(el("select"), "Not set", r.batch);
      select.addEventListener("change", async () => {
        const ok = await save("teacher_set_student_batch",
          { p_student_id: r.student_id, p_batch: select.value || null }, select);
        if (ok) r.batch = select.value || null;
        render();
      });
      const cell = el("td");
      cell.appendChild(select);
      const pct = v => (v === null || v === undefined ? "–" : Number(v) + "%");
      tr.append(el("td", "", r.full_name || r.email || "Student"), cell,
        el("td", "", pct(r.average_percent)), el("td", "", pct(r.exam_percent)));
      table.appendChild(tr);
    });
    wrap.appendChild(table);
    students.appendChild(wrap);
  }

  filter.addEventListener("change", render);

  async function load() {
    message.textContent = "";
    students.textContent = "Loading...";
    exams.textContent = "Loading...";

    const [summary, batches, examList] = await Promise.all([
      db.rpc("teacher_student_summary"),
      db.rpc("teacher_student_batches"),
      db.from("exams").select("id, title, batch")
        .order("opens_at", { ascending: false })
    ]);

    const error = summary.error || batches.error || examList.error;
    if (error) {
      students.textContent = exams.textContent = "";
      message.className = "error";
      message.textContent = "Unable to load: " + error.message;
      return;
    }

    const map = new Map((batches.data || []).map(b => [b.student_id, b.batch]));
    rows = (summary.data || []).map(r => ({ ...r, batch: map.get(r.student_id) }));
    render();

    exams.replaceChildren();
    if (!examList.data.length) exams.textContent = "No mock exams yet.";

    examList.data.forEach(e => {
      const select = choices(el("select"), "Both batches", e.batch);
      select.addEventListener("change", () =>
        save("teacher_set_exam_batch",
          { p_exam_id: e.id, p_batch: select.value || null }, select));
      exams.append(el("label", "", e.title), select);
    });
  }
})();
