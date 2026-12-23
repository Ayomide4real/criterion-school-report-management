(function(){

const db = window.supabaseClient;

const teacherForm = document.getElementById("teacherForm");
const teacherMessage = document.getElementById("teacherMessage");
const teachersTableBody = document.getElementById("teachersTableBody");
const saveTeacherButton = document.getElementById("saveTeacherButton");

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

// Load registered teachers
async function loadTeachers() {
  teachersTableBody.innerHTML =
    "<tr><td colspan='4'>Loading teachers...</td></tr>";

  const { data: teachers, error } = await db
    .from("profiles")
    .select("id, full_name, role, created_at")
    .eq("role", "class_teacher")
    .order("full_name", { ascending: true });

  if (error) {
    teachersTableBody.innerHTML =
      "<tr><td colspan='4'>Unable to load teachers.</td></tr>";

    console.error(error);
    return;
  }

  if (!teachers || teachers.length === 0) {
    teachersTableBody.innerHTML =
      "<tr><td colspan='4'>No teachers registered yet.</td></tr>";
    return;
  }

  // Get teacher email addresses from Auth through the function response.
  // The profiles table does not store email addresses.
  const { data: emailData, error: emailError } =
    await db.functions.invoke("list-teachers", {
      method: "GET"
    });

  if (emailError) {
    console.error("Teacher email lookup:", emailError);
  }

  const emailMap = {};

  if (emailData && emailData.teachers) {
    emailData.teachers.forEach(function (teacher) {
      emailMap[teacher.id] = teacher.email;
    });
  }

  teachersTableBody.innerHTML = "";

  teachers.forEach(function (teacher) {
    const row = document.createElement("tr");

    const createdDate = teacher.created_at
      ? new Date(teacher.created_at).toLocaleDateString()
      : "—";

    row.innerHTML = `
      <td>${escapeHTML(teacher.full_name)}</td>
      <td>${escapeHTML(emailMap[teacher.id] || "Not available")}</td>
      <td>Class Teacher</td>
      <td>${createdDate}</td>
    `;

    teachersTableBody.appendChild(row);
  });
}

// Prevent HTML injection in displayed names
function escapeHTML(value) {
  return String(value || "").replace(/[&<>"']/g, function (character) {
    return {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    }[character];
  });
}

// Create a teacher account
teacherForm.addEventListener("submit", async function (event) {
  event.preventDefault();

  const fullName =
    document.getElementById("teacherName").value.trim();

  const email =
    document.getElementById("teacherEmail").value.trim();

  const password =
    document.getElementById("teacherPassword").value;

  teacherMessage.textContent = "Creating teacher account...";
  saveTeacherButton.disabled = true;

  const { data, error } = await db.functions.invoke(
    "create-teacher",
    {
      body: {
        full_name: fullName,
        email: email,
        password: password
      }
    }
  );

  if (error || !data || !data.success) {
    teacherMessage.textContent =
      data?.error || error?.message || "Unable to create teacher account.";

    saveTeacherButton.disabled = false;
    return;
  }

  teacherMessage.textContent =
    "Teacher account created successfully.";

  teacherForm.reset();

  await loadTeachers();

  saveTeacherButton.disabled = false;
});



// Start page
async function startTeacherPage() {
  const allowed = await checkAdmin();

  if (!allowed) return;

  await loadTeachers();
}

startTeacherPage();

})();
