(function(){

const db = window.supabaseClient;

const classForm = document.getElementById("classForm");
const classMessage = document.getElementById("classMessage");
const classesTableBody = document.getElementById("classesTableBody");
const saveClassButton = document.getElementById("saveClassButton");
const editClassForm = document.getElementById("editClassForm");
const editClassSection = document.getElementById("editClassSection");
const editClassMessage = document.getElementById("editClassMessage");
const updateClassButton = document.getElementById("updateClassButton");

// CHECK ADMIN ACCESS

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

// LOAD REGISTERED CLASSES

async function loadClasses() {
  const { data, error } = await db
    .from("classes")
    .select("*")
    .order("class_name", { ascending: true });

  if (error) {
    classesTableBody.innerHTML =
      "<tr><td colspan='3'>Unable to load classes.</td></tr>";

    console.error(error);
    return;
  }

  if (!data || data.length === 0) {
    classesTableBody.innerHTML =
      "<tr><td colspan='3'>No classes registered yet.</td></tr>";
    return;
  }

  classesTableBody.innerHTML = "";

  data.forEach(function (schoolClass) {
    const row = document.createElement("tr");

    row.innerHTML = `
  <td>${schoolClass.class_name}</td>
  <td>${schoolClass.section}</td>
  <td>
    <button class="edit-class-btn">Edit</button>
    <button class="delete-class-btn">Delete</button>
  </td>
`;''

row.querySelector(".edit-class-btn")
  .addEventListener("click", function() {
    openEditClassForm(schoolClass);
  });
  
    row.querySelector(".delete-class-btn")
  .addEventListener("click", function () {
    deleteClass(schoolClass);
  });

    classesTableBody.appendChild(row);
  });
}

// ADD NEW CLASS

classForm.addEventListener("submit", async function (event) {
  event.preventDefault();

  saveClassButton.disabled = true;
  classMessage.textContent = "Saving class...";

  const className =
    document.getElementById("className").value.trim();

  const section =
    document.getElementById("classSection").value;

  const { error } = await db
    .from("classes")
    .insert({
      class_name: className,
      section: section
    });

  if (error) {
    classMessage.textContent = error.message;
    saveClassButton.disabled = false;
    return;
  }

  classMessage.textContent = "Class registered successfully.";

  classForm.reset();

  await loadClasses();

  saveClassButton.disabled = false;
});

// LOGOUT

document.getElementById("logoutButton")
  .addEventListener("click", async function () {
    await db.auth.signOut();
    window.location.href = "index.html";
  });

// START PAGE

async function startClassesPage() {
  const isAdmin = await checkAdmin();

  if (!isAdmin) return;

  await loadClasses();
}

startClassesPage();
function openEditClassForm(schoolClass) {
  document.getElementById("editClassId").value = schoolClass.id;

  document.getElementById("editClassName").value =
    schoolClass.class_name;

  document.getElementById("editClassSectionName").value =
    schoolClass.section;

  editClassMessage.textContent = "";

  editClassSection.style.display = "block";

  editClassSection.scrollIntoView({
    behavior: "smooth",
    block: "start"
  });
}

editClassForm.addEventListener("submit", async function (event) {
  event.preventDefault();

  updateClassButton.disabled = true;
  editClassMessage.textContent = "Updating class...";

  const classId = document.getElementById("editClassId").value;

  const className =
    document.getElementById("editClassName").value.trim();

  const section =
    document.getElementById("editClassSectionName").value;

  const { error } = await db
    .from("classes")
    .update({
      class_name: className,
      section: section
    })
    .eq("id", classId);

  if (error) {
    editClassMessage.textContent = error.message;
    updateClassButton.disabled = false;
    return;
  }

  editClassMessage.textContent = "Class updated successfully.";

  await loadClasses();

  editClassSection.style.display = "none";
  editClassForm.reset();

  updateClassButton.disabled = false;
});
 document.getElementById("cancelClassEditButton")
  .addEventListener("click", function () {
    editClassSection.style.display = "none";
    editClassForm.reset();
    editClassMessage.textContent = "";
  });
  
  async function deleteClass(schoolClass) {
  const confirmed = confirm(
    "Are you sure you want to delete " +
    schoolClass.class_name +
    "?\n\nThis action cannot be undone."
  );

  if (!confirmed) return;

  const { error } = await db
    .from("classes")
    .delete()
    .eq("id", schoolClass.id);

  if (error) {
    alert(
      "Unable to delete this class.\n\n" +
      error.message
    );
    return;
  }

  alert("Class deleted successfully.");

  await loadClasses();
}
})();
