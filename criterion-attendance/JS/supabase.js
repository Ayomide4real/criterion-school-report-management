const SUPABASE_URL = "https://idqdlfldscianssctvxy.supabase.co";

const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_bdVkluv7yCxtPi0kAYq85A_xkBKQFMM";

window.db = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY
);

console.log("Supabase client:", window.db);
// =====================================
// SUPABASE LOGIN AND AUTHENTICATION
// =====================================

const loginForm = document.getElementById("loginForm");
const loginPage = document.getElementById("login-page");
const mainApp = document.getElementById("mainApp");
const loginMessage = document.getElementById("loginMessage");
const loginButton = document.getElementById("loginButton");

// Load the user's profile
async function loadUserProfile(user) {
    const { data: profile, error } = await db
        .from("profiles")
        .select("id, full_name, email, role")
        .eq("id", user.id)
        .maybeSingle();

    if (error) {
        throw new Error("Unable to load your profile: " + error.message);
    }

    if (!profile) {
        throw new Error("No staff profile was found for this account.");
    }

    window.currentUserProfile = profile;
    
// Apply navigation permissions based on user role
applyRolePermissions(profile.role);

// Load classes and populate the class dropdowns
await window.loadClasses();

await loadDashboardData();
    document.getElementById("userFullName").textContent = profile.full_name;
    

document.getElementById("userRole").textContent = profile.role;

document.getElementById("userAvatar").textContent =
    profile.full_name.charAt(0).toUpperCase();

    loginPage.style.display = "none";
    mainApp.style.display = "flex";

    console.log("Logged in user:", profile.full_name);
    console.log("User role:", profile.role);
}

// Handle login form submission
loginForm.addEventListener("submit", async function(event) {
    event.preventDefault();
    showAppLoader("Signing in...");
    const email = document.getElementById("loginEmail").value.trim();
    const password = document.getElementById("loginPassword").value;

    loginButton.disabled = true;
    loginButton.textContent = "Logging in...";
    loginMessage.textContent = "";

    try {
        const { data, error } = await db.auth.signInWithPassword({
            email: email,
            password: password
        });

        if (error) {
            throw error;
        }

        await loadUserProfile(data.user);

    } catch (error) {
        await db.auth.signOut();

        loginMessage.textContent = error.message;
        loginMessage.style.color = "red";

    } finally {
        hideAppLoader();
        loginButton.disabled = false;
        loginButton.textContent = "Login";
    }
});

// Restore an existing login session
window.checkExistingSession = async function() {
    const { data, error } = await db.auth.getSession();

    if (error) {
        console.error("Session error:", error.message);
        return;
    }

    if (data.session) {
        try {
            await loadUserProfile(data.session.user);
        } catch (error) {
            console.error(error.message);
            await db.auth.signOut();
        }
    }
};


 /* LOAD CLASSES INTO ATTENDANCE DROPDOWN */



    // =====================================
// LOGOUT FUNCTION
// =====================================

const logoutButton = document.getElementById("logoutButton");

logoutButton.addEventListener("click", async function() {

    const confirmLogout = confirm("Are you sure you want to logout?");

    if (!confirmLogout) return;

    logoutButton.disabled = true;
    logoutButton.textContent = "Logging out...";

    const { error } = await db.auth.signOut();

    if (error) {
        alert("Logout failed: " + error.message);
        logoutButton.disabled = false;
        logoutButton.textContent = "Logout";
        return;
    }

    window.currentUserProfile = null;

    mainApp.style.display = "none";
    loginPage.style.display = "flex";

    loginForm.reset();

    loginMessage.textContent = "";
    logoutButton.disabled = false;
    logoutButton.textContent = "Logout";
});

    
// =====================================
// REGISTER STAFF WITH SUPABASE
// =====================================

const staffForm = document.getElementById("staffForm");

staffForm.addEventListener("submit", async function(event) {
    event.preventDefault();

    const staffName = document.getElementById("staffName").value.trim();
    const staffEmail = document.getElementById("staffEmail").value.trim();
    const staffPassword = document.getElementById("staffPassword").value;
    const staffRole = document.getElementById("staffRole").value;

    const staffMessage = document.getElementById("staffMessage");
    const submitButton = staffForm.querySelector('button[type="submit"]');

    submitButton.disabled = true;
    submitButton.textContent = "Registering...";
    staffMessage.textContent = "";

    try {
        const { data, error } = await db.functions.invoke(
    "swift-task",
            {
                body: {
                    full_name: staffName,
                    email: staffEmail,
                    password: staffPassword,
                    role: staffRole
                }
            }
        );

        if (error) {
    console.error("EDGE FUNCTION ERROR:", error);
    console.error("ERROR NAME:", error.name);
    console.error("ERROR MESSAGE:", error.message);
    console.error("ERROR CONTEXT:", error.context);
    console.error("ERROR CAUSE:", error.cause);
    
    if (error.context instanceof Response) {
        console.error("HTTP STATUS:", error.context.status);
        
        try {
            console.error(
                "RESPONSE BODY:",
                await error.context.clone().text()
            );
        } catch (e) {
            console.error("Could not read response body:", e);
        }
    }
    
    throw new Error(error.message);
}

        staffMessage.textContent = data.message;
        staffMessage.style.color = "green";

        staffForm.reset();
        await loadStaff();

        console.log("New staff registered:", data.staff);

    } catch (error) {
        staffMessage.textContent = error.message;
        staffMessage.style.color = "red";

        console.error("Staff registration error:", error);

    } finally {
        submitButton.disabled = false;
        submitButton.textContent = "Register Staff";
    }
});

    
    

// =====================================
// TEACHER-CLASS ASSIGNMENT
// =====================================

const assignmentForm = document.getElementById("assignmentForm");

const assignmentTeacher = document.getElementById("assignmentTeacher");
const assignmentClass = document.getElementById("assignmentClass");
const assignmentMessage = document.getElementById("assignmentMessage");
const assignmentTableBody = document.getElementById("assignmentTableBody");

// Load teachers and classes into dropdowns
async function loadAssignmentOptions() {

    assignmentTeacher.innerHTML =
        '<option value="">Loading teachers...</option>';

    assignmentClass.innerHTML =
        '<option value="">Loading classes...</option>';

    const { data: teachers, error: teacherError } = await db
        .from("profiles")
        .select("id, full_name")
        .eq("role", "class_teacher")
        .order("full_name");

    if (teacherError) {
        console.error("Teacher loading error:", teacherError);
        assignmentTeacher.innerHTML =
            '<option value="">Unable to load teachers</option>';
    } else {
        assignmentTeacher.innerHTML =
            '<option value="">Select a teacher</option>';

        teachers.forEach(function(teacher) {
            const option = document.createElement("option");
            option.value = teacher.id;
            option.textContent = teacher.full_name;
            assignmentTeacher.appendChild(option);
        });
    }

    const { data: classes, error: classError } = await db
        .from("classes")
        .select("id, name")
        .order("name");

    if (classError) {
        console.error("Class loading error:", classError);
        assignmentClass.innerHTML =
            '<option value="">Unable to load classes</option>';
    } else {
        assignmentClass.innerHTML =
            '<option value="">Select a class</option>';

        classes.forEach(function(classItem) {
            const option = document.createElement("option");
            option.value = classItem.id;
            option.textContent = classItem.name;
            assignmentClass.appendChild(option);
        });
    }
}

// Display existing assignments
async function loadAssignments() {

    assignmentTableBody.innerHTML =
        '<tr><td colspan="3">Loading assignments...</td></tr>';

    const { data: assignments, error } = await db
        .from("teacher_class_assignments")
        .select("id, teacher_id, class_id, assigned_at")
        .order("assigned_at", { ascending: false });

    if (error) {
        console.error("Assignment loading error:", error);

        assignmentTableBody.innerHTML =
            '<tr><td colspan="3">Unable to load assignments.</td></tr>';
        return;
    }

    const { data: teachers, error: teachersError } = await db
        .from("profiles")
        .select("id, full_name");

    const { data: classes, error: classesError } = await db
        .from("classes")
        .select("id, name");

    if (teachersError || classesError) {
        console.error("Could not load assignment details.");
        assignmentTableBody.innerHTML =
            '<tr><td colspan="3">Unable to load teacher or class details.</td></tr>';
        return;
    }

    assignmentTableBody.innerHTML = "";

    if (assignments.length === 0) {
        assignmentTableBody.innerHTML =
            '<tr><td colspan="3">No assignments yet.</td></tr>';
        return;
    }

    assignments.forEach(function(assignment) {

        const teacher = teachers.find(
            item => item.id === assignment.teacher_id
        );

        const classItem = classes.find(
            item => item.id === assignment.class_id
        );

        const row = document.createElement("tr");

        const teacherCell = document.createElement("td");
        teacherCell.textContent = teacher
            ? teacher.full_name
            : "Unknown teacher";

        const classCell = document.createElement("td");
        classCell.textContent = classItem
            ? classItem.name
            : "Unknown class";

        const dateCell = document.createElement("td");
        dateCell.textContent = new Date(
            assignment.assigned_at
        ).toLocaleDateString();

        row.appendChild(teacherCell);
        row.appendChild(classCell);
        row.appendChild(dateCell);

        assignmentTableBody.appendChild(row);
    });
}

// Save a teacher-class assignment
assignmentForm.addEventListener("submit", async function(event) {

    event.preventDefault();

    const teacherId = assignmentTeacher.value;
    const classId = assignmentClass.value;

    const button = document.getElementById("assignmentButton");

    button.disabled = true;
    button.textContent = "Assigning...";
    assignmentMessage.textContent = "";

    try {

        const { data: existing, error: checkError } = await db
            .from("teacher_class_assignments")
            .select("id")
            .eq("teacher_id", teacherId)
            .eq("class_id", classId)
            .maybeSingle();

        if (checkError) {
            throw checkError;
        }

        if (existing) {
            throw new Error("This teacher is already assigned to this class.");
        }

        const { error } = await db
            .from("teacher_class_assignments")
            .insert({
                teacher_id: teacherId,
                class_id: classId
            });

        if (error) {
            throw error;
        }

        assignmentMessage.textContent =
            "Teacher assigned successfully.";

        assignmentMessage.style.color = "green";

        assignmentForm.reset();

        await loadAssignments();

    } catch (error) {

        assignmentMessage.textContent = error.message;
        assignmentMessage.style.color = "red";

        console.error("Assignment error:", error);

    } finally {

        button.disabled = false;
        button.textContent = "Assign Teacher";

    }
});

// Load assignment information when Staff Management opens

document.addEventListener("click", function(event) {

    const staffLink = event.target.closest(
        '.nav-link[data-page="staff"]'
    );

    if (!staffLink) return;

    console.log("Staff Management clicked");

    loadAssignmentOptions();
    loadAssignments();

});

// =====================================
// ROLE-BASED NAVIGATION
// =====================================

function applyRolePermissions(role) {
    
    const adminOnlyPages = [
        "students",
        "classes",
        "staff"
    ];
    
    document.querySelectorAll(".nav-link[data-page]").forEach(function(link) {
        
        const page = link.getAttribute("data-page");
        
        if (role === "class_teacher" && adminOnlyPages.includes(page)) {
            link.style.display = "none";
        } else {
            link.style.display = "";
        }
        
    });
    
    // Hide Settings for now until we implement it.
    document.querySelectorAll(".navigation a.nav-link:not([data-page])")
        .forEach(function(link) {
            link.style.display = "none";
        });
    
}
