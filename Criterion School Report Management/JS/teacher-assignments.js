
const db = window.supabaseClient;

const primaryTeacher = document.getElementById("primaryTeacher");
const primaryClass = document.getElementById("primaryClass");
const primaryTerm = document.getElementById("primaryTerm");

const secondaryTeacher = document.getElementById("secondaryTeacher");
const secondaryClass = document.getElementById("secondaryClass");
const secondarySubject = document.getElementById("secondarySubject");

const primaryAssignmentForm = document.getElementById("primaryAssignmentForm");
const secondaryAssignmentForm = document.getElementById("secondaryAssignmentForm");

const primaryAssignmentMessage = document.getElementById("primaryAssignmentMessage");
const secondaryAssignmentMessage = document.getElementById("secondaryAssignmentMessage");

const primaryAssignmentsTable = document.getElementById("primaryAssignmentsTable");
const secondaryAssignmentsTable = document.getElementById("secondaryAssignmentsTable");

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, character => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[character]);
}

function showMessage(element, message, success = false) {
  element.textContent = message;
  element.style.color = success ? "green" : "red";
}

async function checkAdminAccess() {
  const { data: { user }, error } = await db.auth.getUser();

  if (error || !user) {
    window.location.href = "index.html";
    return false;
  }

  const { data: profile, error: profileError } = await db
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (profileError || !profile || profile.role !== "admin") {
    alert("You are not authorized to access Teacher Assignments.");
    window.location.href = "index.html";
    return false;
  }

  return true;
}

async function loadTeachers() {
  const { data, error } = await db
    .from("profiles")
    .select("id, full_name")
    .eq("role", "class_teacher")
    .order("full_name");

  if (error) {
    console.error(error);
    return;
  }

  const options = '<option value="">Select Teacher</option>' +
    data.map(teacher =>
      `<option value="${teacher.id}">${escapeHTML(teacher.full_name)}</option>`
    ).join("");

  primaryTeacher.innerHTML = options;
  secondaryTeacher.innerHTML = options;
}

async function loadPrimaryClasses() {
  const { data, error } = await db
    .from("classes")
    .select("id, class_name")
    .eq("section", "Primary")
    .order("class_name");

  if (error) {
    console.error(error);
    return;
  }

  primaryClass.innerHTML =
    '<option value="">Select Class</option>' +
    data.map(item =>
      `<option value="${item.id}">${escapeHTML(item.class_name)}</option>`
    ).join("");
}

async function loadSecondaryClasses() {
  const { data, error } = await db
    .from("classes")
    .select("id, class_name")
    .eq("section", "Secondary")
    .order("class_name");

  if (error) {
    console.error(error);
    return;
  }

  secondaryClass.innerHTML =
    '<option value="">Select Class</option>' +
    data.map(item =>
      `<option value="${item.id}">${escapeHTML(item.class_name)}</option>`
    ).join("");
}

async function loadAcademicTerms() {
  const { data, error } = await db
    .from("academic_terms")
    .select("id, academic_year, term")
    .order("academic_year", { ascending: false });

  if (error) {
    console.error(error);
    return;
  }

  primaryTerm.innerHTML =
    '<option value="">Select Academic Term</option>' +
    data.map(item =>
      `<option value="${item.id}">${escapeHTML(item.academic_year)} - ${escapeHTML(item.term)}</option>`
    ).join("");
}

async function loadSecondarySubjects() {
  const classId = secondaryClass.value;

  secondarySubject.innerHTML = '<option value="">Select Subject</option>';

  if (!classId) return;

  const { data, error } = await db
    .from("class_subjects")
    .select(`
      id,
      subjects!inner(subject_name)
    `)
    .eq("class_id", classId);

  if (error) {
    console.error(error);
    showMessage(secondaryAssignmentMessage, error.message);
    return;
  }

  secondarySubject.innerHTML =
    '<option value="">Select Subject</option>' +
    data.map(item =>
      `<option value="${item.id}">${escapeHTML(item.subjects.subject_name)}</option>`
    ).join("");
}


async function loadPrimaryAssignments() {

    primaryAssignmentsTable.innerHTML =
        '<tr><td colspan="4">Loading assignments...</td></tr>';

    const { data: assignments, error } = await db
        .from("primary_class_teacher_assignments")
        .select("*");

    if (error) {
        console.error(error);
        primaryAssignmentsTable.innerHTML =
            `<tr><td colspan="4">${escapeHTML(error.message)}</td></tr>`;
        return;
    }

    if (!assignments.length) {
        primaryAssignmentsTable.innerHTML =
            '<tr><td colspan="4">No primary class teacher assignments yet.</td></tr>';
        return;
    }

    const [teachers, classes, terms] = await Promise.all([

        db.from("profiles").select("id, full_name"),

        db.from("classes").select("id, class_name"),

        db.from("academic_terms").select("id, academic_year, term")

    ]);

    if (teachers.error || classes.error || terms.error) {
        console.error(teachers.error || classes.error || terms.error);

        primaryAssignmentsTable.innerHTML =
            '<tr><td colspan="4">Could not load assignment details.</td></tr>';

        return;
    }

    const teacherMap = Object.fromEntries(
        teachers.data.map(item => [item.id, item.full_name])
    );

    const classMap = Object.fromEntries(
        classes.data.map(item => [item.id, item.class_name])
    );

    const termMap = Object.fromEntries(
        terms.data.map(item => [
            item.id,
            `${item.academic_year} - ${item.term}`
        ])
    );

    primaryAssignmentsTable.innerHTML = assignments.map(item => `

        <tr>
            <td>${escapeHTML(teacherMap[item.teacher_id] || "Unknown Teacher")}</td>

            <td>${escapeHTML(classMap[item.class_id] || "Unknown Class")}</td>

            <td>${escapeHTML(termMap[item.academic_term_id] || "Unknown Term")}</td>

            <td>
                <button type="button"
                    onclick="deletePrimaryAssignment('${item.id}')">
                    Delete
                </button>
            </td>
        </tr>

    `).join("");

}


async function loadSecondaryAssignments() {

    secondaryAssignmentsTable.innerHTML =
        '<tr><td colspan="4">Loading assignments...</td></tr>';

    const { data: assignments, error } = await db
        .from("secondary_teacher_assignments")
        .select("*");

    if (error) {
        console.error(error);

        secondaryAssignmentsTable.innerHTML =
            `<tr><td colspan="4">${escapeHTML(error.message)}</td></tr>`;

        return;
    }

    if (!assignments.length) {
        secondaryAssignmentsTable.innerHTML =
            '<tr><td colspan="4">No secondary subject teacher assignments yet.</td></tr>';

        return;
    }

    const [
        teachers,
        classSubjects,
        classes,
        subjects
    ] = await Promise.all([

        db.from("profiles").select("id, full_name"),

        db.from("class_subjects").select("id, class_id, subject_id"),

        db.from("classes").select("id, class_name"),

        db.from("subjects").select("id, subject_name")

    ]);

    const queryErrors = [
        teachers.error,
        classSubjects.error,
        classes.error,
        subjects.error
    ].filter(Boolean);

    if (queryErrors.length) {
        console.error(queryErrors);

        secondaryAssignmentsTable.innerHTML =
            '<tr><td colspan="4">Could not load assignment details.</td></tr>';

        return;
    }

    const teacherMap = Object.fromEntries(
        teachers.data.map(item => [item.id, item.full_name])
    );

    const classSubjectMap = Object.fromEntries(
        classSubjects.data.map(item => [item.id, item])
    );

    const classMap = Object.fromEntries(
        classes.data.map(item => [item.id, item.class_name])
    );

    const subjectMap = Object.fromEntries(
        subjects.data.map(item => [item.id, item.subject_name])
    );

    secondaryAssignmentsTable.innerHTML = assignments.map(item => {

        const classSubject =
            classSubjectMap[item.class_subject_id];

        const className = classSubject
            ? classMap[classSubject.class_id]
            : "Unknown Class";

        const subjectName = classSubject
            ? subjectMap[classSubject.subject_id]
            : "Unknown Subject";

        return `
            <tr>
                <td>${escapeHTML(teacherMap[item.teacher_id] || "Unknown Teacher")}</td>

                <td>${escapeHTML(className || "Unknown Class")}</td>

                <td>${escapeHTML(subjectName || "Unknown Subject")}</td>

                <td>
                    <button type="button"
                        onclick="deleteSecondaryAssignment('${item.id}')">
                        Delete
                    </button>
                </td>
            </tr>
        `;

    }).join("");

}

primaryAssignmentForm.addEventListener("submit", async function(event) {
  event.preventDefault();

  const teacherId = primaryTeacher.value;
  const classId = primaryClass.value;
  const termId = primaryTerm.value;

  showMessage(primaryAssignmentMessage, "Saving assignment...");

  const { error } = await db
    .from("primary_class_teacher_assignments")
    .insert({
      teacher_id: teacherId,
      class_id: classId,
      academic_term_id: termId
    });

  if (error) {
    showMessage(primaryAssignmentMessage, error.message);
    return;
  }

  showMessage(primaryAssignmentMessage, "Primary class teacher assigned successfully.", true);

  primaryAssignmentForm.reset();
  await loadPrimaryAssignments();
});

secondaryClass.addEventListener("change", loadSecondarySubjects);

secondaryAssignmentForm.addEventListener("submit", async function(event) {
  event.preventDefault();

  const teacherId = secondaryTeacher.value;
  const classSubjectId = secondarySubject.value;

  showMessage(secondaryAssignmentMessage, "Saving assignment...");

  const { error } = await db
    .from("secondary_teacher_assignments")
    .insert({
      teacher_id: teacherId,
      class_subject_id: classSubjectId
    });

  if (error) {
    showMessage(secondaryAssignmentMessage, error.message);
    return;
  }

  showMessage(secondaryAssignmentMessage, "Secondary subject teacher assigned successfully.", true);

  secondaryAssignmentForm.reset();
  secondarySubject.innerHTML = '<option value="">Select Subject</option>';

  await loadSecondaryAssignments();
});

async function deletePrimaryAssignment(id) {
  if (!confirm("Delete this primary class teacher assignment?")) return;

  const { error } = await db
    .from("primary_class_teacher_assignments")
    .delete()
    .eq("id", id);

  if (error) {
    alert(error.message);
    return;
  }

  await loadPrimaryAssignments();
}

async function deleteSecondaryAssignment(id) {
  if (!confirm("Delete this secondary subject teacher assignment?")) return;

  const { error } = await db
    .from("secondary_teacher_assignments")
    .delete()
    .eq("id", id);

  if (error) {
    alert(error.message);
    return;
  }

  await loadSecondaryAssignments();
}

window.deletePrimaryAssignment = deletePrimaryAssignment;
window.deleteSecondaryAssignment = deleteSecondaryAssignment;

async function initializeTeacherAssignments() {
  const allowed = await checkAdminAccess();

  if (!allowed) return;

  await Promise.all([
    loadTeachers(),
    loadPrimaryClasses(),
    loadSecondaryClasses(),
    loadAcademicTerms(),
    loadPrimaryAssignments(),
    loadSecondaryAssignments()
  ]);
}

initializeTeacherAssignments();
