(function(){

const db = window.supabaseClient;

const subjectForm = document.getElementById("subjectForm");
const subjectMessage = document.getElementById("subjectMessage");
const subjectsTableBody = document.getElementById("subjectsTableBody");
const saveSubjectButton = document.getElementById("saveSubjectButton");

const editSubjectForm = document.getElementById("editSubjectForm");
const editSubjectSection = document.getElementById("editSubjectSection");
const editSubjectMessage = document.getElementById("editSubjectMessage");
const updateSubjectButton = document.getElementById("updateSubjectButton");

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

// LOAD SUBJECTS

async function loadSubjects() {
  const { data, error } = await db
    .from("subjects")
    .select("*")
    .order("subject_name", { ascending: true });

  if (error) {
    subjectsTableBody.innerHTML =
      "<tr><td colspan='2'>Unable to load subjects.</td></tr>";

    console.error(error);
    return;
  }

  if (!data || data.length === 0) {
    subjectsTableBody.innerHTML =
      "<tr><td colspan='2'>No subjects registered yet.</td></tr>";

    return;
  }

  subjectsTableBody.innerHTML = "";

  data.forEach(function (subject) {
    const row = document.createElement("tr");

    const nameCell = document.createElement("td");
    nameCell.textContent = subject.subject_name;

    const actionCell = document.createElement("td");

    const editButton = document.createElement("button");
    editButton.textContent = "Edit";
    editButton.className = "edit-subject-btn";

    editButton.addEventListener("click", function () {
      openEditSubjectForm(subject);
    });

    const deleteButton = document.createElement("button");
    deleteButton.textContent = "Delete";
    deleteButton.className = "delete-subject-btn";

    deleteButton.addEventListener("click", function () {
      deleteSubject(subject);
    });

    actionCell.appendChild(editButton);
    actionCell.appendChild(deleteButton);

    row.appendChild(nameCell);
    row.appendChild(actionCell);

    subjectsTableBody.appendChild(row);
  });
}

// REGISTER SUBJECT

subjectForm.addEventListener("submit", async function (event) {
  event.preventDefault();

  saveSubjectButton.disabled = true;
  subjectMessage.textContent = "Saving subject...";

  const subjectName =
    document.getElementById("subjectName").value.trim();

  if (!subjectName) {
    subjectMessage.textContent = "Enter a subject name.";
    saveSubjectButton.disabled = false;
    return;
  }

  const { error } = await db
    .from("subjects")
    .insert({
      subject_name: subjectName
    });

  if (error) {
    subjectMessage.textContent = error.message;
    saveSubjectButton.disabled = false;
    return;
  }

  subjectMessage.textContent = "Subject registered successfully.";

  subjectForm.reset();

  await loadSubjects();

  saveSubjectButton.disabled = false;
});

// OPEN EDIT FORM

function openEditSubjectForm(subject) {
  document.getElementById("editSubjectId").value = subject.id;

  document.getElementById("editSubjectName").value =
    subject.subject_name;

  editSubjectMessage.textContent = "";

  editSubjectSection.style.display = "block";

  editSubjectSection.scrollIntoView({
    behavior: "smooth",
    block: "start"
  });
}

// UPDATE SUBJECT

editSubjectForm.addEventListener("submit", async function (event) {
  event.preventDefault();

  updateSubjectButton.disabled = true;
  editSubjectMessage.textContent = "Updating subject...";

  const subjectId =
    document.getElementById("editSubjectId").value;

  const subjectName =
    document.getElementById("editSubjectName").value.trim();

  if (!subjectName) {
    editSubjectMessage.textContent = "Enter a subject name.";
    updateSubjectButton.disabled = false;
    return;
  }

  const { error } = await db
    .from("subjects")
    .update({
      subject_name: subjectName
    })
    .eq("id", subjectId);

  if (error) {
    editSubjectMessage.textContent = error.message;
    updateSubjectButton.disabled = false;
    return;
  }

  editSubjectMessage.textContent = "Subject updated successfully.";

  await loadSubjects();

  editSubjectSection.style.display = "none";
  editSubjectForm.reset();

  updateSubjectButton.disabled = false;
});

// CANCEL EDIT

document.getElementById("cancelSubjectEditButton")
  .addEventListener("click", function () {
    editSubjectSection.style.display = "none";
    editSubjectForm.reset();
    editSubjectMessage.textContent = "";
  });

// DELETE SUBJECT

async function deleteSubject(subject) {
  const confirmed = confirm(
    "Are you sure you want to delete " +
    subject.subject_name +
    "?\n\nThis action cannot be undone."
  );

  if (!confirmed) return;

  const { error } = await db
    .from("subjects")
    .delete()
    .eq("id", subject.id);

  if (error) {
    alert(
      "Unable to delete this subject.\n\n" +
      error.message
    );

    return;
  }

  alert("Subject deleted successfully.");

  await loadSubjects();
}

// LOGOUT

document.getElementById("logoutButton")
  .addEventListener("click", async function () {
    await db.auth.signOut();
    window.location.href = "index.html";
  });

// START PAGE

async function startSubjectsPage() {
  const isAdmin = await checkAdmin();

  if (!isAdmin) return;

  await loadSubjects();
}

startSubjectsPage();

})();
