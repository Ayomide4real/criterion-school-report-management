(function(){

const db = window.supabaseClient;

const classSubjectForm = document.getElementById("classSubjectForm");
const classSelect = document.getElementById("classSelect");
const subjectSelect = document.getElementById("subjectSelect");
const classSubjectMessage = document.getElementById("classSubjectMessage");
const classSubjectsTableBody = document.getElementById("classSubjectsTableBody");
const saveButton = document.getElementById("saveClassSubjectButton");
 const classSubjectSearch = document.getElementById("classSubjectSearch");
let classSubjectRecords = [];

// Check administrator access
async function checkAdmin() {
  const { data: sessionData, error: sessionError } =
    await db.auth.getSession();

  if (sessionError || !sessionData.session) {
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

// Load classes
async function loadClasses() {
  const { data, error } = await db
    .from("classes")
    .select("id, class_name, section")
    .order("class_name");

  if (error) {
    classSelect.innerHTML =
      '<option value="">Unable to load classes</option>';
    console.error(error);
    return;
  }

  classSelect.innerHTML =
    '<option value="">Select Class</option>';

  data.forEach((item) => {
    const option = document.createElement("option");
    option.value = item.id;
    option.textContent =
      item.class_name + " (" + item.section + ")";
    classSelect.appendChild(option);
  });
}

// Load subjects
async function loadSubjects() {
  const { data, error } = await db
    .from("subjects")
    .select("id, subject_name")
    .order("subject_name");

  if (error) {
    subjectSelect.innerHTML =
      '<option value="">Unable to load subjects</option>';
    console.error(error);
    return;
  }

  subjectSelect.innerHTML =
    '<option value="">Select Subject</option>';

  data.forEach((item) => {
    const option = document.createElement("option");
    option.value = item.id;
    option.textContent = item.subject_name;
    subjectSelect.appendChild(option);
  });
}

// Load existing class-subject assignments
async function loadClassSubjects() {
  classSubjectsTableBody.innerHTML =
    '<tr><td colspan="5">Loading class subjects...</td></tr>';
  
  const { data, error } = await db
    .from("class_subjects")
    .select(`
      id,
      classes(class_name, section),
      subjects(subject_name)
    `)
    .order("created_at", { ascending: false });
  
  if (error) {
    classSubjectsTableBody.innerHTML =
      '<tr><td colspan="5">Unable to load records.</td></tr>';
    console.error(error);
    return;
  }
  
  classSubjectRecords = data || [];
  
  renderClassSubjects(classSubjectRecords);
}

// Display class-subject records
function renderClassSubjects(records) {
  classSubjectsTableBody.innerHTML = "";
  
  if (records.length === 0) {
    classSubjectsTableBody.innerHTML =
      '<tr><td colspan="5">No matching records found.</td></tr>';
    return;
  }
  
  records.forEach((item, index) => {
    const row = document.createElement("tr");
    
    const serialCell = document.createElement("td");
    serialCell.textContent = index + 1;
    
    const classCell = document.createElement("td");
    classCell.textContent =
      item.classes?.class_name || "Unknown";
    
    const sectionCell = document.createElement("td");
    sectionCell.textContent =
      item.classes?.section || "Unknown";
    
    const subjectCell = document.createElement("td");
    subjectCell.textContent =
      item.subjects?.subject_name || "Unknown";
    
    const actionCell = document.createElement("td");
    const deleteButton = document.createElement("button");
    
    deleteButton.textContent = "Delete";
    deleteButton.className = "delete-button";
    
    deleteButton.addEventListener("click", () => {
      deleteClassSubject(item.id);
    });
    
    actionCell.appendChild(deleteButton);
    
    row.appendChild(serialCell);
    row.appendChild(classCell);
    row.appendChild(sectionCell);
    row.appendChild(subjectCell);
    row.appendChild(actionCell);
    
    classSubjectsTableBody.appendChild(row);
  });
}
// Search class-subject assignments
classSubjectSearch.addEventListener("input", function () {
  const searchTerm = this.value.trim().toLowerCase();

  const filteredRecords = classSubjectRecords.filter((item) => {
    const className = item.classes?.class_name || "";
    const subjectName = item.subjects?.subject_name || "";
    const section = item.classes?.section || "";

    return (
      className.toLowerCase().includes(searchTerm) ||
      subjectName.toLowerCase().includes(searchTerm) ||
      section.toLowerCase().includes(searchTerm)
    );
  });

  renderClassSubjects(filteredRecords);
});
// Assign subject to class
classSubjectForm.addEventListener("submit", async function (event) {
  event.preventDefault();

  const classId = classSelect.value;
  const subjectId = subjectSelect.value;

  if (!classId || !subjectId) {
    classSubjectMessage.textContent =
      "Please select a class and subject.";
    return;
  }

  saveButton.disabled = true;
  saveButton.textContent = "Assigning...";
  classSubjectMessage.textContent = "";

  const { error } = await db
    .from("class_subjects")
    .insert({
      class_id: classId,
      subject_id: subjectId
    });

  if (error) {
    if (error.code === "23505") {
      classSubjectMessage.textContent =
        "This subject has already been assigned to this class.";
    } else {
      classSubjectMessage.textContent = error.message;
    }

    saveButton.disabled = false;
    saveButton.textContent = "Assign Subject";
    return;
  }

  classSubjectMessage.textContent =
    "Subject assigned successfully.";

  classSubjectForm.reset();

  await loadClassSubjects();

  saveButton.disabled = false;
  saveButton.textContent = "Assign Subject";
});

// Delete class-subject assignment
async function deleteClassSubject(id) {
  const confirmed = confirm(
    "Are you sure you want to remove this subject from the class?"
  );

  if (!confirmed) return;

  const { error } = await db
    .from("class_subjects")
    .delete()
    .eq("id", id);

  if (error) {
    alert("Unable to delete assignment: " + error.message);
    return;
  }

  alert("Subject assignment removed successfully.");

  await loadClassSubjects();
}



// Start page
async function initializePage() {
  const allowed = await checkAdmin();

  if (!allowed) return;

  await Promise.all([
    loadClasses(),
    loadSubjects(),
    loadClassSubjects()
  ]);
}

initializePage();

})();
