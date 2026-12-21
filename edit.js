// =====================================================
// edit.js  -  Edit questions, homework, notes and mock exams
// =====================================================

(function () {
  "use strict";

  // Do nothing if the page is not ready, so login can never be affected.
  const teacherArea = document.getElementById("teacherArea");

  if (!teacherArea || typeof db === "undefined") {
    console.warn("edit.js: the page is not ready, editing not loaded.");
    return;
  }

  // ---------- helpers ----------

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function addField(form, labelText, control) {
    form.append(el("label", "", labelText), control);
  }

  function input(value, type, placeholder) {
    const i = document.createElement("input");
    if (type) i.type = type;
    if (placeholder) i.placeholder = placeholder;
    i.value = value === null || value === undefined ? "" : value;
    return i;
  }

  function area(value, height) {
    const t = document.createElement("textarea");
    t.value = value || "";
    if (height) t.style.minHeight = height;
    return t;
  }

  function select(options, value) {
    const s = document.createElement("select");

    options.forEach(([v, label]) => {
      const o = el("option", "", label);
      o.value = v;
      s.appendChild(o);
    });

    s.value = value;

    return s;
  }

  function pad(n) {
    return String(n).padStart(2, "0");
  }

  // ISO time -> value for a datetime-local box (in the teacher's own time)
  function toLocalInput(iso) {
    const d = new Date(iso);

    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" +
      pad(d.getDate()) + "T" + pad(d.getHours()) + ":" + pad(d.getMinutes());
  }

  function isSafeLink(value) {
    return typeof value === "string" && /^https?:\/\//i.test(value.trim());
  }

  // Adds the Save and Cancel buttons and runs onSave safely.
  function addActions(box, msg, saveLabel, onSave, onCancel) {

    const save = el("button", "", saveLabel);

    const cancel = el("button", "secondary", "Cancel");
    cancel.style.marginLeft = "8px";

    save.addEventListener("click", async () => {

      save.disabled = true;

      msg.className = "muted";
      msg.textContent = "Saving...";

      try {
        await onSave();
      } catch (error) {
        msg.className = "error";
        msg.textContent = (error && error.message) ? error.message : String(error);
      }

      save.disabled = false;
    });

    cancel.addEventListener("click", onCancel);

    box.append(msg, save, cancel);
  }

  // ---------- watch the lists and add an Edit button to each card ----------

  function watchList(getContainer, decorate) {

    let observed = null;

    function run(container) {
      clearTimeout(container._editTimer);
      container._editTimer = setTimeout(() => decorate(container), 60);
    }

    function attach() {

      const container = getContainer();

      if (!container || container === observed) return;

      observed = container;

      new MutationObserver(() => run(container))
        .observe(container, { childList: true });

      run(container);
    }

    attach();

    // The lists may be created a moment later by other scripts.
    new MutationObserver(attach)
      .observe(teacherArea, { childList: true, subtree: true });
  }

  function attachButtons(cards, records, openEditor) {

    const used = new Set();

    cards.forEach((card, i) => {

      if (card.dataset.editReady) return;

      const heading = card.querySelector("h3");
      const title = heading ? heading.textContent : "";

      let record = null;

      if (
        records[i] &&
        records[i].title === title &&
        !used.has(records[i].id)
      ) {
        record = records[i];
      } else {
        record = records.find(r => r.title === title && !used.has(r.id));
      }

      if (!record) return;

      used.add(record.id);

      card.dataset.editReady = "1";

      const button = el("button", "", "Edit");
      button.style.marginLeft = "8px";

      let formBox = null;

      function close() {
        if (formBox) formBox.remove();
        formBox = null;
        button.textContent = "Edit";
      }

      button.addEventListener("click", () => {

        if (formBox) {
          close();
          return;
        }

        formBox = el("div", "form-box");

        card.appendChild(formBox);

        button.textContent = "Close editor";

        openEditor(record.id, formBox, close);
      });

      const row = card.querySelector(".exam-actions");

      (row || card).appendChild(button);
    });
  }

  // =====================================================
  // QUESTIONS (practice and homework)
  // =====================================================

  async function decorateQuestions(list) {

    const cards = Array.from(list.querySelectorAll(":scope > .question"));

    if (cards.length === 0 || cards.every(c => c.dataset.editReady)) return;

    const { data, error } = await db
      .from("questions")
      .select("id, title")
      .order("created_at", { ascending: false });

    if (error || !data) return;

    attachButtons(cards, data, editQuestion);
  }

  async function editQuestion(id, box, close) {

    box.textContent = "Loading...";

    const [q, s] = await Promise.all([
      db.from("questions").select("*").eq("id", id).single(),
      db.from("question_solutions")
        .select("model_answer, marking_guide")
        .eq("question_id", id)
        .maybeSingle()
    ]);

    if (q.error) {
      box.textContent = "Unable to load this question: " + q.error.message;
      return;
    }

    const d = q.data;
    const sol = s.data || {};

    box.replaceChildren();

    box.appendChild(el("h3", "", "Edit question"));

    const fTitle = input(d.title);

    const fTopic = input(d.topic);
    fTopic.setAttribute("list", "standardList");

    const fCategory = select(
      [["practice", "Practice question"], ["homework", "Homework"]],
      d.category === "homework" ? "homework" : "practice"
    );

    const dueWrap = el("div");
    const fDue = input(d.due_date, "date");
    addField(dueWrap, "Homework due date (optional)", fDue);

    function syncDue() {
      dueWrap.classList.toggle("hidden", fCategory.value !== "homework");
    }

    fCategory.addEventListener("change", syncDue);
    syncDue();

    const fMarks = input(d.marks, "number");
    fMarks.min = "1";

    const fTime = input(d.time_limit_minutes, "number");
    fTime.min = "1";

    const fText = area(d.question_text, "160px");
    const fModel = area(sol.model_answer, "160px");
    const fGuide = area(sol.marking_guide, "160px");

    const publishLabel = el("label");
    const fPublish = document.createElement("input");
    fPublish.type = "checkbox";
    fPublish.checked = Boolean(d.is_published);
    publishLabel.append(fPublish, " Published (visible to students)");

    addField(box, "Question title", fTitle);
    addField(box, "Topic / Standard", fTopic);
    addField(box, "Type", fCategory);
    box.appendChild(dueWrap);
    addField(box, "Maximum marks", fMarks);
    addField(box, "Time limit (minutes)", fTime);
    addField(box, "Question text", fText);
    addField(box, "Model answer", fModel);
    addField(box, "Marking guide", fGuide);

    box.append(publishLabel, el("br"));

    box.appendChild(
      el("p", "muted",
        "Changing the marks or the marking guide affects future marking only. Marks already given are not changed.")
    );

    const msg = el("p", "muted");

    addActions(box, msg, "Save changes", async () => {

      const title = fTitle.value.trim();
      const topic = fTopic.value.trim();
      const marks = Number(fMarks.value);
      const category = fCategory.value;

      if (!title || !topic || !fText.value.trim() ||
          !fModel.value.trim() || !fGuide.value.trim()) {
        throw new Error("Please complete the title, topic, question, model answer and marking guide.");
      }

      if (!marks || marks < 1) {
        throw new Error("Marks must be 1 or more.");
      }

      const { error } = await db
        .from("questions")
        .update({
          title: title,
          topic: topic,
          category: category,
          due_date: category === "homework" ? (fDue.value || null) : null,
          marks: marks,
          time_limit_minutes: Number(fTime.value) || null,
          question_text: fText.value.trim(),
          is_published: fPublish.checked
        })
        .eq("id", id);

      if (error) throw error;

      const { data: existing } = await db
        .from("question_solutions")
        .select("question_id")
        .eq("question_id", id)
        .maybeSingle();

      const solution = {
        model_answer: fModel.value.trim(),
        marking_guide: fGuide.value.trim()
      };

      const result = existing
        ? await db.from("question_solutions").update(solution).eq("question_id", id)
        : await db.from("question_solutions").insert({ question_id: id, ...solution });

      if (result.error) throw result.error;

      msg.className = "success";
      msg.textContent = "Saved.";

      if (typeof window.loadTeacherQuestions === "function") {
        window.loadTeacherQuestions();
      } else {
        close();
      }
    }, close);
  }

  // =====================================================
  // NOTES
  // =====================================================

  async function decorateNotes(list) {

    const cards = Array.from(list.querySelectorAll(":scope > .question"));

    if (cards.length === 0 || cards.every(c => c.dataset.editReady)) return;

    const { data, error } = await db
      .from("notes")
      .select("id, title")
      .order("created_at", { ascending: false });

    if (error || !data) return;

    attachButtons(cards, data, editNote);
  }

  async function editNote(id, box, close) {

    box.textContent = "Loading...";

    const { data: d, error } = await db
      .from("notes")
      .select("*")
      .eq("id", id)
      .single();

    if (error) {
      box.textContent = "Unable to load this note: " + error.message;
      return;
    }

    box.replaceChildren();

    box.appendChild(el("h3", "", "Edit note"));

    const fTitle = input(d.title);

    const fTopic = input(d.topic);
    fTopic.setAttribute("list", "standardList");

    const fContent = area(d.content, "240px");

    const fLink = input(d.link_url, "url", "https://...");

    const publishLabel = el("label");
    const fPublish = document.createElement("input");
    fPublish.type = "checkbox";
    fPublish.checked = Boolean(d.is_published);
    publishLabel.append(fPublish, " Published (visible to students)");

    addField(box, "Note title", fTitle);
    addField(box, "Topic / Standard", fTopic);
    addField(box, "Note content", fContent);
    addField(box, "Link (optional)", fLink);

    box.append(publishLabel, el("br"));

    const msg = el("p", "muted");

    addActions(box, msg, "Save changes", async () => {

      const link = fLink.value.trim();

      if (!fTitle.value.trim() || !fTopic.value.trim() || !fContent.value.trim()) {
        throw new Error("Please enter a title, topic and note content.");
      }

      if (link && !isSafeLink(link)) {
        throw new Error("The link must start with http:// or https://");
      }

      const { error: saveError } = await db
        .from("notes")
        .update({
          title: fTitle.value.trim(),
          topic: fTopic.value.trim(),
          content: fContent.value.trim(),
          link_url: link || null,
          is_published: fPublish.checked
        })
        .eq("id", id);

      if (saveError) throw saveError;

      msg.className = "success";
      msg.textContent = "Saved.";

      if (typeof window.loadTeacherNotes === "function") {
        window.loadTeacherNotes();
      } else {
        close();
      }
    }, close);
  }

  // =====================================================
  // MOCK EXAMS
  // =====================================================

  async function decorateExams(list) {

    const cards = Array.from(list.querySelectorAll(":scope > .question"));

    if (cards.length === 0 || cards.every(c => c.dataset.editReady)) return;

    const { data, error } = await db
      .from("exams")
      .select("id, title")
      .order("opens_at", { ascending: false });

    if (error || !data) return;

    attachButtons(cards, data, editExam);
  }

  async function editExam(id, box, close) {

    box.textContent = "Loading...";

    const [ex, qs, at] = await Promise.all([
      db.from("exams").select("*").eq("id", id).single(),
      db.from("exam_questions").select("*").eq("exam_id", id).order("sort_order"),
      db.rpc("teacher_exam_attempts", { p_exam_id: id })
    ]);

    if (ex.error || qs.error) {
      box.textContent =
        "Unable to load this exam: " + (ex.error || qs.error).message;
      return;
    }

    const d = ex.data;

    // If we cannot check, play safe and lock the structure.
    const attemptCount = at.error ? null : (at.data || []).length;

    const locked = attemptCount === null || attemptCount > 0;

    box.replaceChildren();

    box.appendChild(el("h3", "", "Edit mock exam"));

    if (locked) {
      box.appendChild(
        el("div", "exam-note rules",
          attemptCount === null
            ? "Could not check whether students have started this exam, so the questions are locked. You can still fix wording, model answers and marking guides."
            : attemptCount + " student(s) have already started this exam. Marks cannot be changed and questions cannot be added or removed. You can still fix wording, model answers and marking guides. Marks already given are not changed. Use Re-mark with AI if you want them re-marked.")
      );
    }

    const fTitle = input(d.title);
    const fInstr = area(d.instructions, "90px");
    const fDuration = input(d.duration_minutes, "number");
    fDuration.min = "1";
    fDuration.max = "360";

    const fOpens = input(toLocalInput(d.opens_at), "datetime-local");
    const fCloses = input(toLocalInput(d.closes_at), "datetime-local");

    const fViol = select(
      [1, 2, 3, 4, 5].map(n => [String(n), n + " warning" + (n === 1 ? "" : "s") + " before auto-submit"]),
      String(d.max_violations)
    );

    const publishLabel = el("label");
    const fPublish = document.createElement("input");
    fPublish.type = "checkbox";
    fPublish.checked = Boolean(d.is_published);
    publishLabel.append(fPublish, " Published (visible to students)");

    addField(box, "Exam title", fTitle);
    addField(box, "Instructions", fInstr);
    addField(box, "Duration (minutes)", fDuration);
    addField(box, "Opens at", fOpens);
    addField(box, "Closes at", fCloses);
    addField(box, "Warnings allowed before auto-submit", fViol);

    box.append(publishLabel, el("br"));

    box.appendChild(el("h3", "", "Questions"));

    const msg = el("p", "muted");

    const blocksBox = el("div");

    box.appendChild(blocksBox);

    const blocks = [];

    function renumber() {

      let n = 0;

      blocks.forEach(b => {
        if (!b.removed) {
          n++;
          b.heading.textContent = "Question " + n;
        }
      });
    }

    function addBlock(data) {

      const wrap = el("div", "question");

      const heading = el("h3", "", "Question");

      const text = area(data ? data.question_text : "", "110px");

      const marks = input(data ? data.marks : "", "number");
      marks.min = "1";
      if (data && locked) marks.disabled = true;

      const model = area(data ? data.model_answer : "", "110px");
      const guide = area(data ? data.marking_guide : "", "110px");

      const block = {
        id: data ? data.id : null,
        wrap, heading, text, marks, model, guide,
        removed: false
      };

      wrap.append(
        heading,
        el("label", "", "Question text"), text,
        el("label", "", "Marks"), marks,
        el("label", "", "Model answer"), model,
        el("label", "", "Marking guide"), guide
      );

      if (!locked) {

        const remove = el("button", "danger", "Remove question");

        remove.addEventListener("click", () => {

          if (blocks.filter(b => !b.removed).length === 1) {
            msg.className = "error";
            msg.textContent = "An exam needs at least one question.";
            return;
          }

          block.removed = true;

          wrap.classList.add("hidden");

          renumber();
        });

        wrap.appendChild(remove);
      }

      blocks.push(block);

      blocksBox.appendChild(wrap);

      renumber();
    }

    (qs.data || []).forEach(q => addBlock(q));

    if (!locked) {

      const addButton = el("button", "secondary", "+ Add another question");

      addButton.addEventListener("click", () => addBlock(null));

      box.appendChild(addButton);
    }

    box.appendChild(el("br"));
    box.appendChild(el("br"));

    addActions(box, msg, "Save changes", async () => {

      const title = fTitle.value.trim();
      const duration = Number(fDuration.value);

      if (!title) throw new Error("Please enter an exam title.");

      if (!duration || duration < 1 || duration > 360) {
        throw new Error("Duration must be between 1 and 360 minutes.");
      }

      if (!fOpens.value || !fCloses.value) {
        throw new Error("Please set when the exam opens and closes.");
      }

      const opens = new Date(fOpens.value);
      const closes = new Date(fCloses.value);

      if (!(closes > opens)) {
        throw new Error("The closing time must be after the opening time.");
      }

      const active = blocks.filter(b => !b.removed);

      for (let i = 0; i < active.length; i++) {

        const b = active[i];

        const marks = Number(b.marks.value);

        if (
          !b.text.value.trim() ||
          !b.model.value.trim() ||
          !b.guide.value.trim() ||
          !marks || marks < 1
        ) {
          throw new Error(
            "Question " + (i + 1) +
            " needs the question text, marks, model answer and marking guide."
          );
        }
      }

      const { error: examError } = await db
        .from("exams")
        .update({
          title: title,
          instructions: fInstr.value.trim() || null,
          duration_minutes: duration,
          opens_at: opens.toISOString(),
          closes_at: closes.toISOString(),
          max_violations: Number(fViol.value),
          is_published: fPublish.checked
        })
        .eq("id", id);

      if (examError) throw examError;

      // Existing questions

      for (const b of blocks) {

        if (!b.id || b.removed) continue;

        const payload = {
          question_text: b.text.value.trim(),
          model_answer: b.model.value.trim(),
          marking_guide: b.guide.value.trim()
        };

        if (!locked) payload.marks = Number(b.marks.value);

        const { error } = await db
          .from("exam_questions")
          .update(payload)
          .eq("id", b.id);

        if (error) throw error;
      }

      if (!locked) {

        // Removed questions

        const removedIds = blocks
          .filter(b => b.id && b.removed)
          .map(b => b.id);

        if (removedIds.length > 0) {

          const { error } = await db
            .from("exam_questions")
            .delete()
            .in("id", removedIds);

          if (error) throw error;
        }

        // New questions

        let next = Math.max(0, ...(qs.data || []).map(q => q.sort_order)) + 1;

        const fresh = blocks
          .filter(b => !b.id && !b.removed)
          .map(b => ({
            exam_id: id,
            sort_order: next++,
            question_text: b.text.value.trim(),
            marks: Number(b.marks.value),
            model_answer: b.model.value.trim(),
            marking_guide: b.guide.value.trim()
          }));

        if (fresh.length > 0) {

          const { error } = await db.from("exam_questions").insert(fresh);

          if (error) throw error;
        }
      }

      msg.className = "success";
      msg.textContent = "Saved.";

      // Reload the exam list (this also closes the editor).
      if (typeof window.showTeacherTab === "function") {
        window.showTeacherTab("exams");
      } else {
        close();
      }
    }, close);
  }

  // ---------- start watching the three lists ----------

  watchList(() => document.getElementById("teacherQuestions"), decorateQuestions);

  watchList(() => document.getElementById("teacherNotes"), decorateNotes);

  watchList(() => {
    const panel = document.getElementById("teacherExamsPanel");
    return panel ? panel.lastElementChild : null;
  }, decorateExams);

})();
