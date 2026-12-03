(function () {
  "use strict";

  const STORAGE_KEY = "codealpha_cgpa_calculator_v1";

  const GRADE_TABLES = {
    4: [
      ["A+", 4.0], ["A", 4.0], ["A-", 3.7],
      ["B+", 3.3], ["B", 3.0], ["B-", 2.7],
      ["C+", 2.3], ["C", 2.0], ["C-", 1.7],
      ["D+", 1.3], ["D", 1.0], ["F", 0.0]
    ],
    10: [
      ["O", 10.0], ["A+", 9.0], ["A", 8.0],
      ["B+", 7.0], ["B", 6.0], ["C", 5.0],
      ["P", 4.0], ["F", 0.0]
    ]
  };

  let nextId = 1;
  function uid() {
    return "id_" + (nextId++);
  }

  function createCourse(name = "", grade = "", credits = "") {
    return { id: uid(), name, grade, credits };
  }

  function createSemester(courses) {
    return {
      id: uid(),
      courses: courses && courses.length ? courses : [createCourse(), createCourse(), createCourse()]
    };
  }

  function defaultState() {
    return {
      scale: 10,
      prevCredits: "",
      prevCgpa: "",
      semesters: [createSemester()]
    };
  }

  function loadState() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultState();
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.semesters) || parsed.semesters.length === 0) {
        return defaultState();
      }
      return {
        scale: parsed.scale === 4 ? 4 : 10,
        prevCredits: parsed.prevCredits ?? "",
        prevCgpa: parsed.prevCgpa ?? "",
        semesters: parsed.semesters.map(function (sem) {
          return createSemester(
            Array.isArray(sem.courses) && sem.courses.length
              ? sem.courses.map(function (c) {
                  return createCourse(c.name || "", c.grade || "", c.credits || "");
                })
              : [createCourse()]
          );
        })
      };
    } catch (_) {
      return defaultState();
    }
  }

  function saveState() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) {
      // Ignore storage errors in restricted browsing modes
    }
  }

  function resolveGradePoint(rawGrade, scale) {
    const token = String(rawGrade || "").trim().toUpperCase();
    if (!token) {
      return { empty: true, valid: true, point: 0 };
    }
    const table = GRADE_TABLES[scale];
    for (let i = 0; i < table.length; i++) {
      if (table[i][0] === token) {
        return { empty: false, valid: true, point: table[i][1] };
      }
    }
    const num = Number(token);
    if (!Number.isNaN(num) && Number.isFinite(num) && num >= 0 && num <= scale) {
      return { empty: false, valid: true, point: num };
    }
    return { empty: false, valid: false, point: 0 };
  }

  function parseCredits(rawCredits) {
    const text = String(rawCredits || "").trim();
    if (!text) {
      return { empty: true, valid: true, value: 0 };
    }
    const num = Number(text);
    if (!Number.isNaN(num) && Number.isFinite(num) && num > 0 && num <= 50) {
      return { empty: false, valid: true, value: num };
    }
    return { empty: false, valid: false, value: 0 };
  }

  let state = loadState();

  const elScale = document.getElementById("scale-select");
  const elScaleBadge = document.getElementById("scale-badge");
  const elScaleRef = document.getElementById("scale-reference");
  const elPrevCredits = document.getElementById("prev-credits");
  const elPrevCgpa = document.getElementById("prev-cgpa");
  const elSemesters = document.getElementById("semesters-container");
  const elFinalCgpa = document.getElementById("final-cgpa");
  const elFinalCgpaMax = document.getElementById("final-cgpa-max");
  const elCgpaProgress = document.getElementById("cgpa-progress");
  const elOverallCredits = document.getElementById("overall-credits");
  const elOverallPoints = document.getElementById("overall-points");
  const elOverallSemesters = document.getElementById("overall-semesters");
  const elOverallCourses = document.getElementById("overall-courses");
  const elSummaryTbody = document.getElementById("summary-tbody");
  const elValidationBanner = document.getElementById("validation-banner");

  function renderScaleInfo() {
    elScale.value = String(state.scale);
    elScaleBadge.textContent = state.scale + ".0 Scale";
    elPrevCgpa.max = String(state.scale);
    const pairs = GRADE_TABLES[state.scale]
      .map(function (entry) {
        return entry[0] + " = " + entry[1].toFixed(1);
      })
      .join(", ");
    elScaleRef.textContent =
      "Accepted grades: " + pairs + " — or enter any numeric grade point (0 to " + state.scale + ").";
  }

  function renderSemesters() {
    elSemesters.innerHTML = "";

    state.semesters.forEach(function (semester, semIdx) {
      const card = document.createElement("section");
      card.className = "card semester-card";
      card.dataset.semesterId = semester.id;

      const header = document.createElement("div");
      header.className = "semester-header";

      const titleWrap = document.createElement("div");
      titleWrap.className = "semester-title-wrap";
      const h3 = document.createElement("h3");
      h3.textContent = "Semester " + (semIdx + 1);
      titleWrap.appendChild(h3);

      const stats = document.createElement("div");
      stats.className = "semester-stats";
      stats.innerHTML =
        '<span class="semester-gpa-pill">GPA: <span data-sem-gpa>0.00</span></span>' +
        '<span>Running CGPA: <strong data-sem-running>0.00</strong></span>';

      if (state.semesters.length > 1) {
        const removeSemBtn = document.createElement("button");
        removeSemBtn.type = "button";
        removeSemBtn.className = "btn btn-danger-ghost no-print";
        removeSemBtn.textContent = "Remove";
        removeSemBtn.addEventListener("click", function () {
          state.semesters = state.semesters.filter(function (s) {
            return s.id !== semester.id;
          });
          saveState();
          renderSemesters();
          recalculate();
        });
        stats.appendChild(removeSemBtn);
      }

      header.appendChild(titleWrap);
      header.appendChild(stats);
      card.appendChild(header);

      const colsHeader = document.createElement("div");
      colsHeader.className = "courses-header";
      colsHeader.innerHTML =
        "<span>Course Name</span><span>Grade</span><span>Credits</span><span style='text-align:right'>Grade Pts</span><span></span>";
      card.appendChild(colsHeader);

      const list = document.createElement("div");
      list.className = "courses-list";

      semester.courses.forEach(function (course, courseIdx) {
        const row = document.createElement("div");
        row.className = "course-row";
        row.dataset.courseId = course.id;

        const nameInput = document.createElement("input");
        nameInput.type = "text";
        nameInput.placeholder = "Course " + (courseIdx + 1) + " (optional)";
        nameInput.value = course.name;
        nameInput.dataset.field = "name";
        nameInput.setAttribute("aria-label", "Semester " + (semIdx + 1) + " Course " + (courseIdx + 1) + " name");
        nameInput.addEventListener("input", function (e) {
          course.name = e.target.value;
          saveState();
        });

        const gradeInput = document.createElement("input");
        gradeInput.type = "text";
        gradeInput.placeholder = state.scale === 10 ? "e.g. A+ or 9" : "e.g. A- or 3.7";
        gradeInput.value = course.grade;
        gradeInput.dataset.field = "grade";
        gradeInput.setAttribute("aria-label", "Semester " + (semIdx + 1) + " Course " + (courseIdx + 1) + " grade");
        gradeInput.addEventListener("input", function (e) {
          course.grade = e.target.value;
          saveState();
          recalculate();
        });

        const creditsInput = document.createElement("input");
        creditsInput.type = "number";
        creditsInput.min = "0.5";
        creditsInput.max = "50";
        creditsInput.step = "0.5";
        creditsInput.placeholder = "e.g. 3";
        creditsInput.value = course.credits;
        creditsInput.dataset.field = "credits";
        creditsInput.setAttribute("aria-label", "Semester " + (semIdx + 1) + " Course " + (courseIdx + 1) + " credit hours");
        creditsInput.addEventListener("input", function (e) {
          course.credits = e.target.value;
          saveState();
          recalculate();
        });

        const earned = document.createElement("span");
        earned.className = "earned-cell";
        earned.dataset.courseEarned = "true";
        earned.textContent = "—";

        const delBtn = document.createElement("button");
        delBtn.type = "button";
        delBtn.className = "btn btn-icon no-print";
        delBtn.title = "Remove course";
        delBtn.setAttribute("aria-label", "Remove course " + (courseIdx + 1));
        delBtn.textContent = "×";
        delBtn.disabled = semester.courses.length <= 1;
        delBtn.addEventListener("click", function () {
          if (semester.courses.length <= 1) return;
          semester.courses = semester.courses.filter(function (c) {
            return c.id !== course.id;
          });
          saveState();
          renderSemesters();
          recalculate();
        });

        row.appendChild(nameInput);
        row.appendChild(gradeInput);
        row.appendChild(creditsInput);
        row.appendChild(earned);
        row.appendChild(delBtn);
        list.appendChild(row);
      });

      card.appendChild(list);

      const footer = document.createElement("div");
      footer.className = "semester-footer";

      const totals = document.createElement("div");
      totals.className = "semester-totals";
      totals.innerHTML =
        'Total Credits: <strong data-sem-credits>0.00</strong> &nbsp;|&nbsp; Total Grade Points: <strong data-sem-points>0.00</strong>';

      const addCourseBtn = document.createElement("button");
      addCourseBtn.type = "button";
      addCourseBtn.className = "btn btn-secondary no-print";
      addCourseBtn.textContent = "+ Add Course";
      addCourseBtn.addEventListener("click", function () {
        semester.courses.push(createCourse());
        saveState();
        renderSemesters();
        recalculate();
      });

      footer.appendChild(totals);
      footer.appendChild(addCourseBtn);
      card.appendChild(footer);

      elSemesters.appendChild(card);
    });
  }

  function recalculate() {
    let hasError = false;
    let errorMessages = [];

    let cumulativeCredits = 0;
    let cumulativePoints = 0;

    const rawPrevCred = String(state.prevCredits || "").trim();
    const rawPrevCgpa = String(state.prevCgpa || "").trim();

    elPrevCredits.classList.remove("is-invalid");
    elPrevCgpa.classList.remove("is-invalid");

    let validPrevCred = false;
    let prevCredVal = 0;
    if (rawPrevCred !== "") {
      const pc = Number(rawPrevCred);
      if (Number.isNaN(pc) || !Number.isFinite(pc) || pc < 0 || pc > 1000) {
        hasError = true;
        elPrevCredits.classList.add("is-invalid");
        errorMessages.push("Previous total credits must be between 0 and 1000.");
      } else {
        validPrevCred = true;
        prevCredVal = pc;
      }
    }

    let validPrevCgpa = false;
    let prevCgpaVal = 0;
    if (rawPrevCgpa !== "") {
      const pg = Number(rawPrevCgpa);
      if (Number.isNaN(pg) || !Number.isFinite(pg) || pg < 0 || pg > state.scale) {
        hasError = true;
        elPrevCgpa.classList.add("is-invalid");
        errorMessages.push("Previous CGPA must be between 0 and " + state.scale + ".");
      } else {
        validPrevCgpa = true;
        prevCgpaVal = pg;
      }
    }

    const includePrevious = validPrevCred && prevCredVal > 0 && validPrevCgpa;
    if (includePrevious) {
      cumulativeCredits += prevCredVal;
      cumulativePoints += prevCredVal * prevCgpaVal;
    }

    let totalCoursesCount = 0;
    const summaryRows = [];

    state.semesters.forEach(function (semester, semIdx) {
      const semCard = elSemesters.querySelector('[data-semester-id="' + semester.id + '"]');
      let semCredits = 0;
      let semPoints = 0;

      semester.courses.forEach(function (course, courseIdx) {
        const row = semCard ? semCard.querySelector('[data-course-id="' + course.id + '"]') : null;
        const gradeInput = row ? row.querySelector('[data-field="grade"]') : null;
        const creditsInput = row ? row.querySelector('[data-field="credits"]') : null;
        const earnedEl = row ? row.querySelector('[data-course-earned]') : null;

        const gRes = resolveGradePoint(course.grade, state.scale);
        const cRes = parseCredits(course.credits);

        if (gradeInput) gradeInput.classList.toggle("is-invalid", !gRes.valid);
        if (creditsInput) creditsInput.classList.toggle("is-invalid", !cRes.valid);

        if (!gRes.valid) {
          hasError = true;
          errorMessages.push("Semester " + (semIdx + 1) + ", Course " + (courseIdx + 1) + ": invalid grade.");
        }
        if (!cRes.valid) {
          hasError = true;
          errorMessages.push("Semester " + (semIdx + 1) + ", Course " + (courseIdx + 1) + ": credits must be > 0.");
        }

        if (!gRes.empty && gRes.valid && !cRes.empty && cRes.valid) {
          const pts = gRes.point * cRes.value;
          semCredits += cRes.value;
          semPoints += pts;
          totalCoursesCount += 1;
          if (earnedEl) earnedEl.textContent = pts.toFixed(2);
        } else {
          if (earnedEl) earnedEl.textContent = "—";
        }
      });

      const semGpa = semCredits > 0 ? semPoints / semCredits : 0;
      cumulativeCredits += semCredits;
      cumulativePoints += semPoints;
      const runningCgpa = cumulativeCredits > 0 ? cumulativePoints / cumulativeCredits : 0;

      if (semCard) {
        semCard.querySelector("[data-sem-gpa]").textContent = semGpa.toFixed(2);
        semCard.querySelector("[data-sem-running]").textContent = runningCgpa.toFixed(2);
        semCard.querySelector("[data-sem-credits]").textContent = semCredits.toFixed(2);
        semCard.querySelector("[data-sem-points]").textContent = semPoints.toFixed(2);
      }

      summaryRows.push({
        label: "Semester " + (semIdx + 1),
        credits: semCredits,
        points: semPoints,
        gpa: semGpa
      });
    });

    const finalCgpa = cumulativeCredits > 0 ? cumulativePoints / cumulativeCredits : 0;
    const pct = Math.min(100, Math.max(0, (finalCgpa / state.scale) * 100));

    elFinalCgpa.textContent = finalCgpa.toFixed(2);
    elFinalCgpaMax.textContent = "/ " + state.scale.toFixed(2);
    elCgpaProgress.style.width = pct.toFixed(1) + "%";
    elOverallCredits.textContent = cumulativeCredits.toFixed(2);
    elOverallPoints.textContent = cumulativePoints.toFixed(2);
    elOverallSemesters.textContent = String(state.semesters.length);
    elOverallCourses.textContent = String(totalCoursesCount);

    elSummaryTbody.innerHTML = "";
    if (includePrevious) {
      const trPrev = document.createElement("tr");
      trPrev.innerHTML =
        "<td>Previous Record</td>" +
        '<td class="num">' + prevCredVal.toFixed(2) + "</td>" +
        '<td class="num">' + (prevCredVal * prevCgpaVal).toFixed(2) + "</td>" +
        '<td class="num">' + prevCgpaVal.toFixed(2) + "</td>";
      elSummaryTbody.appendChild(trPrev);
    }

    summaryRows.forEach(function (r) {
      const tr = document.createElement("tr");
      tr.innerHTML =
        "<td>" + r.label + "</td>" +
        '<td class="num">' + r.credits.toFixed(2) + "</td>" +
        '<td class="num">' + r.points.toFixed(2) + "</td>" +
        '<td class="num"><strong>' + r.gpa.toFixed(2) + "</strong></td>";
      elSummaryTbody.appendChild(tr);
    });

    if (hasError) {
      elValidationBanner.hidden = false;
      elValidationBanner.textContent = errorMessages[0];
    } else {
      elValidationBanner.hidden = true;
      elValidationBanner.textContent = "";
    }
  }

  elScale.addEventListener("change", function (e) {
    state.scale = Number(e.target.value) === 4 ? 4 : 10;
    saveState();
    renderScaleInfo();
    renderSemesters();
    recalculate();
  });

  elPrevCredits.addEventListener("input", function (e) {
    state.prevCredits = e.target.value;
    saveState();
    recalculate();
  });

  elPrevCgpa.addEventListener("input", function (e) {
    state.prevCgpa = e.target.value;
    saveState();
    recalculate();
  });

  document.getElementById("btn-add-semester").addEventListener("click", function () {
    state.semesters.push(createSemester());
    saveState();
    renderSemesters();
    recalculate();
  });

  document.getElementById("btn-sample").addEventListener("click", function () {
    state = {
      scale: 10,
      prevCredits: "",
      prevCgpa: "",
      semesters: [
        createSemester([
          createCourse("Data Structures", "O", "4"),
          createCourse("Discrete Mathematics", "A+", "4"),
          createCourse("Digital Logic", "A", "3"),
          createCourse("Communication Skills", "B+", "2")
        ]),
        createSemester([
          createCourse("Operating Systems", "A+", "4"),
          createCourse("Database Systems", "O", "4"),
          createCourse("Computer Networks", "A", "3")
        ])
      ]
    };
    saveState();
    elPrevCredits.value = "";
    elPrevCgpa.value = "";
    renderScaleInfo();
    renderSemesters();
    recalculate();
  });

  document.getElementById("btn-print").addEventListener("click", function () {
    window.print();
  });

  document.getElementById("btn-reset").addEventListener("click", function () {
    state = defaultState();
    saveState();
    elPrevCredits.value = "";
    elPrevCgpa.value = "";
    renderScaleInfo();
    renderSemesters();
    recalculate();
  });

  elPrevCredits.value = state.prevCredits;
  elPrevCgpa.value = state.prevCgpa;
  renderScaleInfo();
  renderSemesters();
  recalculate();
})();
