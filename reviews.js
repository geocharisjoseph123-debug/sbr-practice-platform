// reviews.js - faculty reviews with teacher approval
(function () {
  "use strict";

  const home = document.getElementById("tab-home");
  const teacherArea = document.getElementById("teacherArea");
  if (!home || !teacherArea || typeof db === "undefined") return;

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  const starText = n => "★".repeat(n) + "☆".repeat(5 - n);

  function reviewCard(r) {
    const card = el("div", "question");
    const stars = el("div", "", starText(r.stars));
    stars.style.cssText = "color:#f59e0b;font-size:22px";
    const comment = el("p", "", r.comment);
    comment.style.whiteSpace = "pre-wrap";
    // Only the teacher's list contains names.
    if (r.full_name) card.appendChild(el("strong", "", r.full_name));
    card.append(stars, comment);
    return card;
  }

  // ---------- student: write and read reviews ----------

  let chosen = 0;

  const starRow = el("div");
  const starButtons = [1, 2, 3, 4, 5].map(n => {
    const button = el("button", "", "☆");
    button.type = "button";
    button.title = n + " out of 5";
    button.style.cssText =
      "background:none;color:#f59e0b;font-size:34px;padding:0 4px";
    button.addEventListener("click", () => setStars(n));
    starRow.appendChild(button);
    return button;
  });

  function setStars(n) {
    chosen = n;
    starButtons.forEach((b, i) => { b.textContent = i < n ? "★" : "☆"; });
  }

  const comment = el("textarea");
  comment.maxLength = 1000;
  comment.placeholder = "Write your comment here...";
  comment.style.minHeight = "90px";

  const send = el("button", "", "Submit review");
  const status = el("p", "muted");
  const list = el("div");
  const average = el("p", "muted");

  const box = el("div", "form-box");
  box.append(
    el("h3", "", "Rate your faculty – Geo Charis Joseph"),
    starRow, comment, send, status
  );
  home.append(box, el("h3", "", "Student reviews"), average, list);

  send.addEventListener("click", async () => {
    status.className = "error";
    if (!chosen) {
      status.textContent = "Please choose the stars first.";
      return;
    }
    send.disabled = true;
    const { error } = await db.rpc("save_my_review",
      { p_stars: chosen, p_comment: comment.value });
    send.disabled = false;
    if (error) {
      status.textContent = "Could not save: " + error.message;
      return;
    }
    status.className = "success";
    status.textContent =
      "Thank you! Your review will be visible after your teacher approves it.";
  });

  async function loadHome() {
    // Clear first, so one student never sees another's form.
    setStars(0);
    comment.value = "";
    status.textContent = "";

    const [mine, all] = await Promise.all(
      [db.rpc("my_review"), db.rpc("approved_reviews")]);

    if (mine.data) {
      setStars(mine.data.stars);
      comment.value = mine.data.comment;
      status.className = "muted";
      status.textContent = mine.data.approved
        ? "Your review is visible to all. Changing it needs approval again."
        : "Your review is waiting for approval.";
    }

    const rows = all.data || [];
    list.replaceChildren(...rows.map(reviewCard));
    average.textContent = rows.length
      ? "Average: " +
        (rows.reduce((s, r) => s + r.stars, 0) / rows.length).toFixed(1) +
        " / 5 from " + rows.length + " review(s)"
      : "No reviews yet.";
  }

  // ---------- teacher: approve reviews ----------

  const tab = el("button", "tab", "Reviews");
  tab.dataset.ttab = "reviews";
  teacherArea.querySelector(".tabs").appendChild(tab);

  const panel = el("div", "panel orange hidden");
  const message = el("p", "muted");
  const all = el("div");
  panel.append(el("h2", "", "Student Reviews"), message, all);
  teacherArea.appendChild(panel);

  const baseShow = window.showTeacherTab;
  window.showTeacherTab = function (name) {
    baseShow(name);
    panel.classList.toggle("hidden", name !== "reviews");
    if (name === "reviews") loadTeacher();
  };
  tab.addEventListener("click", () => window.showTeacherTab("reviews"));

  async function loadTeacher() {
    message.textContent = "";
    all.textContent = "Loading reviews...";
    const { data, error } = await db.rpc("teacher_reviews");
    if (error) {
      all.textContent = "Unable to load reviews: " + error.message;
      return;
    }
    all.replaceChildren();
    if (!data.length) all.textContent = "No reviews yet.";

    data.forEach(r => {
      const card = reviewCard(r);
      const button = el("button", r.approved ? "secondary" : "",
        r.approved ? "Hide from students" : "Approve");
      button.addEventListener("click", async () => {
        button.disabled = true;
        const { error } = await db.rpc("teacher_set_review",
          { p_id: r.id, p_approved: !r.approved });
        if (error) {
          button.disabled = false;
          message.className = "error";
          message.textContent = error.message;
          return;
        }
        loadTeacher();
      });
      card.append(el("span", "badge " + (r.approved ? "good" : "due"),
        r.approved ? "Visible to all" : "Waiting"), button);
      all.appendChild(card);
    });
  }

  db.auth.onAuthStateChange((event, session) => {
    if (session && (event === "SIGNED_IN" || event === "INITIAL_SESSION")) {
      setTimeout(loadHome, 0);
    }
  });
})();
