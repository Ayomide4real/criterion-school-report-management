(function(){

const db = window.supabaseClient;

const studentForm = document.getElementById("studentForm");
const studentMessage = document.getElementById("studentMessage");
const studentsTableBody = document.getElementById("studentsTableBody");
const saveStudentButton = document.getElementById("saveStudentButton");
const studentSearch = document.getElementById("studentSearch");

const editStudentForm = document.getElementById("editStudentForm");
const editStudentSection = document.getElementById("editStudentSection");
const editStudentMessage = document.getElementById("editStudentMessage");
const updateStudentButton = document.getElementById("updateStudentButton");

let allStudents = [];
let allClasses = [];

// ADMIN AUTHENTICATION

async function checkAdmin() {
  const { data: sessionData } = await db.auth.getSession();

  if (!sessionData.session) {
    window.location.href = "index.html";
    return false;
  }

  const user = sessionData.session.user;

  const { data: profile, error } = await db
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (error || !profile || profile.role !== "admin") {
    await db.auth.signOut();
    window.location.href = "index.html";
    return false;
  }

  return true;
}

// LOAD CLASSES INTO SELECT FIELDS

async function loadClasses() {
  const { data, error } = await db
    .from("classes")
    .select("id, class_name, section")
    .order("class_name", { ascending: true });

  if (error) {
    console.error("Error loading classes:", error);
    studentMessage.textContent = "Unable to load classes.";
    return false;
  }

  allClasses = data || [];

  const classSelects = [
    document.getElementById("studentClass"),
    document.getElementById("editStudentClass")
  ];

  classSelects.forEach(function (select) {
    select.innerHTML = '<option value="">Select Class</option>';

    allClasses.forEach(function (schoolClass) {
      const option = document.createElement("option");

      option.value = schoolClass.id;
      option.textContent =
        schoolClass.class_name + " (" + schoolClass.section + ")";

      select.appendChild(option);
    });
  });

  return true;
}

// LOAD STUDENTS

async function loadStudents() {
  studentsTableBody.innerHTML =
    "<tr><td colspan='7'>Loading students...</td></tr>";

  const { data, error } = await db
    .from("students")
    .select(`
      id,
      admission_number,
      full_name,
      gender,
      date_of_birth,
      date_admitted,
      status,
      parent_email,
      class_id,
      classes(class_name)
    `)
    .order("full_name", { ascending: true });

  if (error) {
    console.error("Error loading students:", error);

    studentsTableBody.innerHTML =
      "<tr><td colspan='7'>Unable to load students.</td></tr>";

    return;
  }

  allStudents = data || [];

  displayStudents(allStudents);
}

// DISPLAY STUDENTS

function displayStudents(students) {
  studentsTableBody.innerHTML = "";

  if (!students || students.length === 0) {
    studentsTableBody.innerHTML =
      "<tr><td colspan='7'>No students found.</td></tr>";

    return;
  }

  students.forEach(function (student) {
    const row = document.createElement("tr");

    const admissionCell = document.createElement("td");
    admissionCell.textContent = student.admission_number;

    const nameCell = document.createElement("td");
    nameCell.textContent = student.full_name;

    const genderCell = document.createElement("td");
    genderCell.textContent = student.gender || "Not specified";

    const classCell = document.createElement("td");
    classCell.textContent =
      student.classes?.class_name || "Unassigned";

    const emailCell = document.createElement("td");
    emailCell.textContent = student.parent_email || "Not provided";

    const statusCell = document.createElement("td");

    const statusBadge = document.createElement("span");
    statusBadge.textContent = student.status;
    statusBadge.className =
      "status-badge status-" + student.status;

    statusCell.appendChild(statusBadge);

    const actionCell = document.createElement("td");

    const editButton = document.createElement("button");
    editButton.textContent = "Edit";
    editButton.className = "edit-student-btn";

    editButton.addEventListener("click", function () {
      openEditStudentForm(student);
    });

    const deleteButton = document.createElement("button");
    deleteButton.textContent = "Delete";
    deleteButton.className = "delete-student-btn";

    deleteButton.addEventListener("click", function () {
      deleteStudent(student);
    });

    actionCell.appendChild(editButton);
    actionCell.appendChild(deleteButton);

    row.appendChild(admissionCell);
    row.appendChild(nameCell);
    row.appendChild(genderCell);
    row.appendChild(classCell);
    row.appendChild(emailCell);
    row.appendChild(statusCell);
    row.appendChild(actionCell);

    studentsTableBody.appendChild(row);
  });
}

// REGISTER STUDENT

studentForm.addEventListener("submit", async function (event) {
  event.preventDefault();

  saveStudentButton.disabled = true;
  studentMessage.textContent = "Registering student...";

  const admissionNumber =
    document.getElementById("admissionNumber").value.trim();

  const fullName =
    document.getElementById("fullName").value.trim();

  const gender =
    document.getElementById("gender").value;

  const dateOfBirth =
    document.getElementById("dateOfBirth").value || null;

  const dateAdmitted =
    document.getElementById("dateAdmitted").value;

  const parentEmail =
    document.getElementById("parentEmail").value.trim().toLowerCase() || null;

  const classId =
    document.getElementById("studentClass").value;

  const status =
    document.getElementById("studentStatus").value;

  if (!admissionNumber || !fullName || !dateAdmitted || !classId) {
    studentMessage.textContent =
      "Please complete all required fields.";

    saveStudentButton.disabled = false;
    return;
  }

  const { error } = await db
    .from("students")
    .insert({
      admission_number: admissionNumber,
      full_name: fullName,
      gender: gender,
      date_of_birth: dateOfBirth,
      date_admitted: dateAdmitted,
      parent_email: parentEmail,
      class_id: classId,
      status: status
    });

  if (error) {
    studentMessage.textContent = error.message;
    saveStudentButton.disabled = false;
    return;
  }

  studentMessage.textContent =
    "Student registered successfully.";

  studentForm.reset();

  await loadStudents();

  saveStudentButton.disabled = false;
});

// SEARCH STUDENTS

studentSearch.addEventListener("input", function () {
  const searchValue = studentSearch.value.trim().toLowerCase();

  const filteredStudents = allStudents.filter(function (student) {
    return (
      student.full_name.toLowerCase().includes(searchValue) ||
      student.admission_number.toLowerCase().includes(searchValue) ||
      (student.classes?.class_name || "")
        .toLowerCase().includes(searchValue) ||
      (student.parent_email || "").toLowerCase().includes(searchValue)
    );
  });

  displayStudents(filteredStudents);
});

// OPEN EDIT FORM

function openEditStudentForm(student) {
  document.getElementById("editStudentId").value = student.id;

  document.getElementById("editAdmissionNumber").value =
    student.admission_number;

  document.getElementById("editFullName").value =
    student.full_name;

  document.getElementById("editGender").value =
    student.gender || "";

  document.getElementById("editDateOfBirth").value =
    student.date_of_birth || "";

  document.getElementById("editDateAdmitted").value =
    student.date_admitted || "";

  document.getElementById("editParentEmail").value =
    student.parent_email || "";

  document.getElementById("editStudentClass").value =
    student.class_id || "";

  document.getElementById("editStudentStatus").value =
    student.status;

  editStudentMessage.textContent = "";

  editStudentSection.style.display = "block";

  editStudentSection.scrollIntoView({
    behavior: "smooth",
    block: "start"
  });
}

// UPDATE STUDENT

editStudentForm.addEventListener("submit", async function (event) {
  event.preventDefault();

  updateStudentButton.disabled = true;
  editStudentMessage.textContent = "Updating student...";

  const studentId =
    document.getElementById("editStudentId").value;

  const admissionNumber =
    document.getElementById("editAdmissionNumber").value.trim();

  const fullName =
    document.getElementById("editFullName").value.trim();

  const gender =
    document.getElementById("editGender").value;

  const dateOfBirth =
    document.getElementById("editDateOfBirth").value || null;

  const dateAdmitted =
    document.getElementById("editDateAdmitted").value;

  const parentEmail =
    document.getElementById("editParentEmail").value.trim().toLowerCase() || null;

  const classId =
    document.getElementById("editStudentClass").value;

  const status =
    document.getElementById("editStudentStatus").value;

  const { error } = await db
    .from("students")
    .update({
      admission_number: admissionNumber,
      full_name: fullName,
      gender: gender,
      date_of_birth: dateOfBirth,
      date_admitted: dateAdmitted,
      parent_email: parentEmail,
      class_id: classId,
      status: status
    })
    .eq("id", studentId);

  if (error) {
    editStudentMessage.textContent = error.message;
    updateStudentButton.disabled = false;
    return;
  }

  editStudentMessage.textContent =
    "Student updated successfully.";

  await loadStudents();

  editStudentSection.style.display = "none";
  editStudentForm.reset();

  updateStudentButton.disabled = false;
});

// CANCEL EDIT

document.getElementById("cancelStudentEditButton")
  .addEventListener("click", function () {
    editStudentSection.style.display = "none";
    editStudentForm.reset();
    editStudentMessage.textContent = "";
  });

// DELETE STUDENT

async function deleteStudent(student) {
  const confirmed = confirm(
    "Are you sure you want to delete " +
    student.full_name +
    "?\n\nThis action cannot be undone."
  );

  if (!confirmed) return;

  const { error } = await db
    .from("students")
    .delete()
    .eq("id", student.id);

  if (error) {
    alert(
      "Unable to delete this student.\n\n" +
      error.message
    );

    return;
  }

  alert("Student deleted successfully.");

  await loadStudents();
}

// LOGOUT

document.getElementById("logoutButton")
  .addEventListener("click", async function () {
    await db.auth.signOut();
    window.location.href = "index.html";
  });

// START PAGE

async function startStudentsPage() {
  const isAdmin = await checkAdmin();

  if (!isAdmin) return;

  const classesLoaded = await loadClasses();

  if (!classesLoaded) return;

  await loadStudents();
}

startStudentsPage();

})();
