(function(){

const db = window.supabaseClient;

const termForm = document.getElementById("termForm");
const termMessage = document.getElementById("termMessage");
const termsTableBody = document.getElementById("termsTableBody");
const saveTermButton = document.getElementById("saveTermButton");

async function checkAdmin() {
  const { data: sessionData } =
    await db.auth.getSession();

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


async function loadTerms() {
  const { data, error } = await db
    .from("academic_terms")
    .select("*")
    .order("academic_year", { ascending: false });

  if (error) {
    termsTableBody.innerHTML =
      "<tr><td colspan='6'>Unable to load terms.</td></tr>";

    console.error(error);
    return;
  }

  if (!data || data.length === 0) {
    termsTableBody.innerHTML =
      "<tr><td colspan='6'>No academic terms created yet.</td></tr>";
    return;
  }

  termsTableBody.innerHTML = "";

  data.forEach(function (term) {
    const row = document.createElement("tr");

    
row.innerHTML = `
  <td>${term.academic_year}</td>
  <td>${term.term}</td>
  <td>${term.start_date || "Not set"}</td>
  <td>${term.end_date || "Not set"}</td>
  <td>
    <span class="status-badge status-${term.status}">
      ${term.status}
    </span>
  </td>
  <td>
    <button class="edit-term-btn" data-id="${term.id}">
      Edit
    </button>
    <button class="delete-term-btn" data-id="${term.id}">
  Delete
</button>
  </td>
`;

row.querySelector(".edit-term-btn").addEventListener("click", function () {
  openEditForm(term);
});


row.querySelector(".delete-term-btn").addEventListener("click", function () {
  deleteTerm(term);
});

    termsTableBody.appendChild(row);
  });
}

termForm.addEventListener("submit", async function (event) {
  event.preventDefault();

  saveTermButton.disabled = true;
  termMessage.textContent = "Saving academic term...";

  const academicYear =
    document.getElementById("academicYear").value.trim();

  const termName =
    document.getElementById("termName").value;

  const termStatus =
    document.getElementById("termStatus").value;

  const startDate =
  document.getElementById("startDate").value;

const endDate =
  document.getElementById("endDate").value;

if (endDate < startDate) {
  termMessage.textContent =
    "End date must be after the start date.";
  
  saveTermButton.disabled = false;
  return;
}

const { error } = await db
  .from("academic_terms")
  .insert({
    academic_year: academicYear,
    term: termName,
    start_date: startDate,
    end_date: endDate,
    status: termStatus
  });
  if (error) {
    termMessage.textContent = error.message;
    saveTermButton.disabled = false;
    return;
  }

  termMessage.textContent = "Academic term saved successfully.";

  termForm.reset();

  await loadTerms();

  saveTermButton.disabled = false;
});

document.getElementById("logoutButton")
  .addEventListener("click", async function () {
    await db.auth.signOut();
    window.location.href = "index.html";
  });

async function startTermsPage() {
  const isAdmin = await checkAdmin();

  if (!isAdmin) return;

  await loadTerms();
}

startTermsPage();

function openEditForm(term) {
  document.getElementById("editTermId").value = term.id;

  document.getElementById("editAcademicYear").value =
    term.academic_year;

  document.getElementById("editTermName").value =
    term.term;

  document.getElementById("editStartDate").value =
    term.start_date || "";

  document.getElementById("editEndDate").value =
    term.end_date || "";

  document.getElementById("editTermStatus").value =
    term.status;

  document.getElementById("editTermMessage").textContent = "";

  const editSection = document.getElementById("editTermSection");

  editSection.style.display = "block";

  editSection.scrollIntoView({
    behavior: "smooth",
    block: "start"
  });
}


// UPDATE ACADEMIC TERM

const editTermForm = document.getElementById("editTermForm");

editTermForm.addEventListener("submit", async function (event) {
  event.preventDefault();

  const updateButton =
    document.getElementById("updateTermButton");

  const message =
    document.getElementById("editTermMessage");

  const termId =
    document.getElementById("editTermId").value;

  const academicYear =
    document.getElementById("editAcademicYear").value.trim();

  const termName =
    document.getElementById("editTermName").value;

  const startDate =
    document.getElementById("editStartDate").value;

  const endDate =
    document.getElementById("editEndDate").value;

  const status =
    document.getElementById("editTermStatus").value;

  if (endDate < startDate) {
    message.textContent =
      "End date must be after the start date.";
    return;
  }

  updateButton.disabled = true;
  message.textContent = "Updating academic term...";

  const { error } = await db
    .from("academic_terms")
    .update({
      academic_year: academicYear,
      term: termName,
      start_date: startDate,
      end_date: endDate,
      status: status
    })
    .eq("id", termId);

  if (error) {
    message.textContent = error.message;
    updateButton.disabled = false;
    return;
  }

  message.textContent =
    "Academic term updated successfully.";

  await loadTerms();

  document.getElementById("editTermSection").style.display = "none";

  editTermForm.reset();
  updateButton.disabled = false;
});


// CANCEL EDITING

document.getElementById("cancelEditButton")
  .addEventListener("click", function () {

    document.getElementById("editTermSection").style.display = "none";

    editTermForm.reset();

    document.getElementById("editTermMessage").textContent = "";
  });

async function deleteTerm(term) {
  const confirmed = confirm(
    "Are you sure you want to delete " +
    term.academic_year + " " + term.term +
    "?\n\nThis action cannot be undone."
  );

  if (!confirmed) return;

  const { error } = await db
    .from("academic_terms")
    .delete()
    .eq("id", term.id);

  if (error) {
    alert(
      "Unable to delete this academic term.\n\n" +
      error.message
    );
    return;
  }

  alert("Academic term deleted successfully.");

  await loadTerms();
}

})();
