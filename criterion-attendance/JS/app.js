 
/* =====================================
   CRITERION AMAZING COLLEGE
   ATTENDANCE MANAGEMENT SYSTEM
===================================== */

const STORAGE_KEY = "criterion_students";
 let classesCache = [];

// Get page elements
const dashboardPage = document.getElementById("dashboard-page");
const studentsPage = document.getElementById("students-page");

const navigationLinks = document.querySelectorAll(".nav-link");

const studentForm = document.getElementById("studentForm");
const studentFormPanel = document.getElementById("studentFormPanel");
const studentFormTitle = document.getElementById("studentFormTitle");

const studentIdInput = document.getElementById("studentId");
const admissionInput = document.getElementById("admissionNumber");
const nameInput = document.getElementById("studentName");
const genderInput = document.getElementById("studentGender");
const classInput = document.getElementById("studentClass");

const studentTableBody = document.getElementById("studentTableBody");
const studentSearch = document.getElementById("studentSearch");
const classFilter = document.getElementById("classFilter");
const studentCount = document.getElementById("studentCount");

const showStudentFormButton =
    document.getElementById("showStudentForm");

const cancelStudentFormButton =
    document.getElementById("cancelStudentForm");

const menuToggle = document.getElementById("menuToggle");
const sidebar = document.getElementById("sidebar");


// =====================================
// DATE
// =====================================

const dateElement = document.getElementById("currentDate");

if (dateElement) {
    dateElement.textContent = new Date().toLocaleDateString(
        "en-NG",
        {
            weekday: "short",
            day: "numeric",
            month: "short",
            year: "numeric"
        }
    );
}


// =====================================
// MOBILE SIDEBAR
// =====================================

/* MOBILE SIDEBAR */



console.log("Menu button:", menuToggle);
console.log("Sidebar:", sidebar);

if (menuToggle && sidebar) {
    menuToggle.onclick = function () {
        sidebar.classList.toggle("open");

        console.log("Sidebar clicked");
    };
}


// =====================================
// PAGE NAVIGATION
// =====================================

function showPage(pageName) {

    const dashboardPage = document.getElementById("dashboard-page");
    const studentsPage = document.getElementById("students-page");
    const classesPage = document.getElementById("classes-page");
    const attendancePage = document.getElementById("attendance-page");
    const reportsPage = document.getElementById("reports-page");
    const teachingPage = document.getElementById("teaching-page");
    const teachingReportsPage =
    document.getElementById("teaching-reports-page");
    if (dashboardPage) {
        dashboardPage.hidden = pageName !== "dashboard";
    }

    if (studentsPage) {
        studentsPage.hidden = pageName !== "students";
    }

    if (classesPage) {
        classesPage.hidden = pageName !== "classes";
    }
if (attendancePage) {
    attendancePage.hidden = pageName !== "attendance";
}

 if (reportsPage) {
    reportsPage.hidden = pageName !== "reports";
}

if (teachingPage) {
    teachingPage.hidden = pageName !== "teaching";
}
if (teachingReportsPage) {
    teachingReportsPage.hidden =
        pageName !== "teaching-reports";
}
    const staffPage = document.getElementById("staff-page");

if (staffPage) {
    staffPage.hidden = pageName !== "staff";
}
    navigationLinks.forEach(function(link) {
        link.classList.toggle(
            "active",
            link.dataset.page === pageName
        );
    });

    if (sidebar) {
        sidebar.classList.remove("open");
    }

    console.log("Page opened:", pageName);
}

/* NAVIGATION CLICK EVENTS */

navigationLinks.forEach(function(link) {
    
    link.addEventListener("click", async function(event) {
        
        const pageName = link.dataset.page;
        
        if (!pageName) {
            return;
        }
        
        event.preventDefault();
        
        showPage(pageName);
        
        if (pageName === "students") {
            await loadStudentsFromSupabase();
        }
        
        if (pageName === "dashboard") {
            await loadDashboardData();
        }
        
    });
    
});


// =====================================
// STUDENT DATA
// =====================================

function getStudents() {
    try {
        const savedStudents = localStorage.getItem(STORAGE_KEY);

        return savedStudents
            ? JSON.parse(savedStudents)
            : [];
    } catch (error) {
        console.error("Unable to load students:", error);
        return [];
    }
}

function saveStudents(students) {
    try {
        localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify(students)
        );

        return true;
    } catch (error) {
        alert("Unable to save student records.");
        console.error(error);
        return false;
    }
}


// =====================================
// SAFE TEXT DISPLAY
// =====================================

function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, function (character) {
        const characters = {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        };

        return characters[character];
    });
}


// =====================================
// OPEN AND CLOSE FORM
// =====================================

function openStudentForm() {
    studentForm.reset();

    studentIdInput.value = "";
    studentFormTitle.textContent = "Register New Student";

    studentFormPanel.hidden = false;

    studentFormPanel.scrollIntoView({
        behavior: "smooth",
        block: "start"
    });
}

function closeStudentForm() {
    studentFormPanel.hidden = true;
    studentForm.reset();
    studentIdInput.value = "";
}

showStudentFormButton.addEventListener(
    "click",
    openStudentForm
);

cancelStudentFormButton.addEventListener(
    "click",
    closeStudentForm
);


// =====================================
// REGISTER OR UPDATE STUDENT WITH SUPABASE
// =====================================

studentForm.addEventListener("submit", async function(event) {
    
    event.preventDefault();
    
    const admissionNumber = admissionInput.value.trim().toUpperCase();
    const fullName = nameInput.value.trim();
    const gender = genderInput.value;
    const studentClass = classInput.value;
    const editingId = studentIdInput.value;
    
    if (!admissionNumber || !fullName || !gender || !studentClass) {
        alert("Please complete all student information.");
        return;
    }
    
    const selectedClass = classesCache.find(
        item => item.name === studentClass
    );
    
    if (!selectedClass) {
        alert("Please select a valid registered class.");
        return;
    }
    
    const submitButton = studentForm.querySelector(
        'button[type="submit"]'
    );
    
    submitButton.disabled = true;
    submitButton.textContent = "Saving...";
    
    try {
        
        // CHECK DUPLICATE ADMISSION NUMBER
        
        let duplicateQuery = db
            .from("students")
            .select("id")
            .eq("admission_number", admissionNumber);
        
        if (editingId) {
            duplicateQuery = duplicateQuery.neq("id", editingId);
        }
        
        const { data: duplicate, error: duplicateError } =
        await duplicateQuery.maybeSingle();
        
        if (duplicateError) throw duplicateError;
        
        if (duplicate) {
            throw new Error("This admission number already exists.");
        }
        
        if (editingId) {
            
            // UPDATE STUDENT
            
            const { error } = await db
                .from("students")
                .update({
                    admission_number: admissionNumber,
                    full_name: fullName,
                    gender: gender,
                    class_id: selectedClass.id
                })
                .eq("id", editingId);
            
            if (error) throw error;
            
        } else {
            
            // REGISTER NEW STUDENT
            
            const { error } = await db
                .from("students")
                .insert({
                    admission_number: admissionNumber,
                    full_name: fullName,
                    gender: gender,
                    class_id: selectedClass.id
                });
            
            if (error) throw error;
            
        }
        
        await loadStudentsFromSupabase();
        
        closeStudentForm();
        
        renderStudents();
        
        alert(
            editingId ?
            "Student record updated successfully." :
            "Student registered successfully."
        );
        
    } catch (error) {
        
        console.error("Student saving error:", error);
        
        alert("Unable to save student: " + error.message);
        
    } finally {
        
        submitButton.disabled = false;
        submitButton.textContent = "Save Student";
        
    }
    
});

// =====================================
// DISPLAY STUDENTS
// =====================================

function renderStudents() {
    const students = getStudents();

    const searchTerm = studentSearch.value
        .trim()
        .toLowerCase();

    const selectedClass = classFilter.value;

    const filteredStudents = students.filter(function (student) {
        const matchesSearch =
            student.fullName.toLowerCase().includes(searchTerm) ||
            student.admissionNumber.toLowerCase().includes(searchTerm);

        const matchesClass =
            !selectedClass ||
            student.studentClass === selectedClass;

        return matchesSearch && matchesClass;
    });

    studentCount.textContent =
        "Total students: " + students.length;

    if (filteredStudents.length === 0) {
        studentTableBody.innerHTML = `
            <tr>
                <td colspan="5">
                    No matching students found.
                </td>
            </tr>
        `;
    } else {
        studentTableBody.innerHTML = filteredStudents
            .map(function (student) {
                return `
                    <tr>
                        <td>
                            ${escapeHTML(student.admissionNumber)}
                        </td>

                        <td>
                            ${escapeHTML(student.fullName)}
                        </td>

                        <td>
                            ${escapeHTML(student.gender)}
                        </td>

                        <td>
                            ${escapeHTML(student.studentClass)}
                        </td>

                        <td>
                            <button
                                class="student-action edit-student"
                                data-action="edit"
                                data-id="${escapeHTML(student.id)}"
                            >
                                Edit
                            </button>

                            <button
                                class="student-action delete-student"
                                data-action="delete"
                                data-id="${escapeHTML(student.id)}"
                            >
                                Delete
                            </button>
                        </td>
                    </tr>
                `;
            })
            .join("");
    }

    updateStudentDashboardCount(students.length);
}


// =====================================
// UPDATE DASHBOARD TOTAL
// =====================================

function updateStudentDashboardCount(total) {
    const totalStudentCard = document.querySelector(
        ".students-icon"
    );

    if (totalStudentCard) {
        const card = totalStudentCard.closest(".stat-card");

        if (card) {
            const number = card.querySelector("h3");

            if (number) {
                number.textContent = total;
            }
        }
    }
}


// =====================================
// SEARCH AND CLASS FILTER
// =====================================

studentSearch.addEventListener("input", renderStudents);

classFilter.addEventListener("change", renderStudents);


studentTableBody.addEventListener("click", async function (event) {
    const button = event.target.closest("button[data-action]");

    if (!button) {
        return;
    }

    const studentId = button.dataset.id;
    const action = button.dataset.action;

    const students = getStudents();

    const student = students.find(function (item) {
        return item.id === studentId;
    });

    if (!student) {
        alert("Student record not found.");
        return;
    }

    // EDIT STUDENT
    if (action === "edit") {
        studentIdInput.value = student.id;

        admissionInput.value = student.admissionNumber;
        nameInput.value = student.fullName;
        genderInput.value = student.gender;
        classInput.value = student.studentClass;

        studentFormTitle.textContent = "Edit Student";

        studentFormPanel.hidden = false;

        studentFormPanel.scrollIntoView({
            behavior: "smooth",
            block: "start"
        });

        return;
    }

    // DELETE STUDENT
    if (action === "delete") {
        const confirmed = confirm(
            "Are you sure you want to delete " +
            student.fullName + "?"
        );

        if (!confirmed) {
            return;
        }

        const { error } = await db
            .from("students")
            .delete()
            .eq("id", studentId);

        if (error) {
            alert(
                "Could not delete student: " +
                error.message
            );

            return;
        }

        alert("Student deleted successfully.");

        await loadStudentsFromSupabase();
    }
});


// =====================================
// INITIALIZE
// =====================================

renderStudents();

showPage("dashboard");

console.log("Criterion Attendance System ready");
    
/* =====================================
   CLASS MANAGEMENT WITH SUPABASE
===================================== */

let classTeacherNames = {};
let editingClassId = null;

const classForm = document.getElementById("classForm");
const classFormPanel = document.getElementById("classFormPanel");
const showClassForm = document.getElementById("showClassForm");
const cancelClassForm = document.getElementById("cancelClassForm");
const classNameInput = document.getElementById("className");
const classTableBody = document.getElementById("classTableBody");
const classCount = document.getElementById("classCount");


/* GET CLASSES FROM CACHE */

function getClasses() {
    return classesCache;
}


/* SAVE OLD LOCAL CLASSES TO SUPABASE */

async function migrateLocalClasses() {

    const localClasses = JSON.parse(
        localStorage.getItem("criterion_classes") || "[]"
    );

    if (!Array.isArray(localClasses) || localClasses.length === 0) {
        return;
    }

    for (const localClass of localClasses) {

        const className = String(localClass.name || "").trim();

        if (!className) continue;

        const alreadyExists = classesCache.some(function(item) {
            return item.name.toLowerCase() === className.toLowerCase();
        });

        if (alreadyExists) continue;

        const { data, error } = await db
            .from("classes")
            .insert({ name: className })
            .select("id, name")
            .single();

        if (error) {
            console.error("Class migration error:", error);
            continue;
        }

        classesCache.push(data);
    }
}


/* LOAD CLASSES FROM SUPABASE */

window.loadClasses = async function loadClasses() {
    const { data, error } = await window.db
    .from("classes")  .select("id, name")
        .order("name");

    if (error) {
        console.error("Unable to load classes:", error);
        alert("Unable to load classes from Supabase.");
        return;
    }

    classesCache = data || [];


    
    // LOAD TEACHER-CLASS ASSIGNMENTS

classTeacherNames = {};

const { data: assignments, error: assignmentError } = await db
    .from("teacher_class_assignments")
    .select("teacher_id, class_id");

if (assignmentError) {
    console.error("Unable to load teacher assignments:", assignmentError);
} else if (assignments && assignments.length > 0) {

    const teacherIds = [
        ...new Set(assignments.map(item => item.teacher_id))
    ];

    const { data: teachers, error: teachersError } = await db
        .from("profiles")
        .select("id, full_name")
        .in("id", teacherIds);

    if (teachersError) {
        console.error("Unable to load teacher names:", teachersError);
    } else {

        assignments.forEach(function(assignment) {

            const teacher = teachers.find(
                item => item.id === assignment.teacher_id
            );

            if (teacher) {

                if (!classTeacherNames[assignment.class_id]) {
                    classTeacherNames[assignment.class_id] = [];
                }

                classTeacherNames[assignment.class_id].push(
                    teacher.full_name
                );

            }

        });

    }
}

    classesCache.sort(function(a, b) {
        return a.name.localeCompare(b.name);
    });

    renderClasses();

   await window.populateAttendanceClassOptions();
    populateReportClassOptions();
    populateTeachingClassOptions();
    populateTeachingReportClassOptions();
    if (typeof resetReport === "function") {
        resetReport();
    }
};



/* LOAD CLASSES INTO STUDENT DROPDOWNS */

function renderStudentClassOptions(classes) {

    const currentStudentClass = classInput.value;
    const currentFilterClass = classFilter.value;

    classInput.innerHTML = '<option value="">Select class</option>';

    classFilter.innerHTML = '<option value="">All Classes</option>';

    classes.forEach(function(classItem) {

        const studentOption = document.createElement("option");
        studentOption.value = classItem.name;
        studentOption.textContent = classItem.name;
        classInput.appendChild(studentOption);

        const filterOption = document.createElement("option");
        filterOption.value = classItem.name;
        filterOption.textContent = classItem.name;
        classFilter.appendChild(filterOption);

    });

    if (classes.some(item => item.name === currentStudentClass)) {
        classInput.value = currentStudentClass;
    }

    if (classes.some(item => item.name === currentFilterClass)) {
        classFilter.value = currentFilterClass;
    }
}


/* COUNT STUDENTS IN A CLASS */

function getClassStudentCount(className) {

    const students = getStudents();

    return students.filter(function(student) {

        const studentClass =
            student.studentClass ||
            student.className ||
            student.class ||
            "";

        return studentClass.toLowerCase() ===
            className.toLowerCase();

    }).length;
}


/* DISPLAY CLASSES */

function renderClasses() {

    if (!classTableBody || !classCount) return;

    const classes = getClasses();

    renderStudentClassOptions(classes);

    classTableBody.innerHTML = "";

    if (classes.length === 0) {

        classTableBody.innerHTML = `
            <tr>
                <td colspan="4">No classes registered yet.</td>
            </tr>
        `;

    }

    classes.forEach(function(classItem) {

        const row = document.createElement("tr");

        const nameCell = document.createElement("td");
        nameCell.textContent = classItem.name;

        const teacherCell = document.createElement("td");

const assignedTeachers = classTeacherNames[classItem.id] || [];

teacherCell.textContent = assignedTeachers.length > 0 ?
    assignedTeachers.join(", ") :
    "Not assigned";

        const countCell = document.createElement("td");
        countCell.textContent = getClassStudentCount(classItem.name);

        const actionsCell = document.createElement("td");

        // EDIT BUTTON

        const editButton = document.createElement("button");

        editButton.type = "button";
        editButton.textContent = "Edit";
        editButton.className = "edit-btn";

        editButton.addEventListener("click", function() {

            editingClassId = classItem.id;

            classNameInput.value = classItem.name;

            classFormPanel.hidden = false;

            classForm.querySelector(
                'button[type="submit"]'
            ).textContent = "Update Class";

        });

        // DELETE BUTTON

        const deleteButton = document.createElement("button");

        deleteButton.type = "button";
        deleteButton.textContent = "Delete";
        deleteButton.className = "delete-btn";

        deleteButton.addEventListener("click", async function() {

            if (getClassStudentCount(classItem.name) > 0) {

                alert(
                    "This class has registered students. " +
                    "Move the students to another class before deleting it."
                );

                return;
            }

            const confirmed = confirm(
                "Are you sure you want to delete " +
                classItem.name + "?"
            );

            if (!confirmed) return;

            const { error } = await db
                .from("classes")
                .delete()
                .eq("id", classItem.id);

            if (error) {

                console.error("Class deletion error:", error);

                alert("Unable to delete class: " + error.message);

                return;
            }

            classesCache = classesCache.filter(
                item => item.id !== classItem.id
            );

            renderClasses();
            populateAttendanceClassOptions();
            populateReportClassOptions();

            alert("Class deleted successfully.");

        });

        actionsCell.appendChild(editButton);
        actionsCell.appendChild(deleteButton);

        row.appendChild(nameCell);
        row.appendChild(teacherCell);
        row.appendChild(countCell);
        row.appendChild(actionsCell);

        classTableBody.appendChild(row);

    });

    classCount.textContent = "Total classes: " + classes.length;
}


/* OPEN CLASS FORM */

if (showClassForm && classFormPanel && classForm) {

    showClassForm.addEventListener("click", function() {

        classForm.reset();

        editingClassId = null;

        classForm.querySelector(
            'button[type="submit"]'
        ).textContent = "Save Class";

        classFormPanel.hidden = false;

    });

}


/* CLOSE CLASS FORM */

if (cancelClassForm && classFormPanel && classForm) {

    cancelClassForm.addEventListener("click", function() {

        classForm.reset();

        editingClassId = null;

        classForm.querySelector(
            'button[type="submit"]'
        ).textContent = "Save Class";

        classFormPanel.hidden = true;

    });

}


/* REGISTER OR UPDATE CLASS */

if (classForm) {

    classForm.addEventListener("submit", async function(event) {

        event.preventDefault();

        const name = classNameInput.value.trim();

        if (!name) {
            alert("Please enter a class name.");
            return;
        }

        const duplicate = classesCache.some(function(item) {

            return item.name.toLowerCase() === name.toLowerCase()
                && String(item.id) !== String(editingClassId);

        });

        if (duplicate) {
            alert("This class has already been registered.");
            return;
        }

        const submitButton = classForm.querySelector(
            'button[type="submit"]'
        );

        submitButton.disabled = true;
        submitButton.textContent = "Saving...";

        try {

            if (editingClassId !== null) {

                // UPDATE EXISTING CLASS

                const oldClass = classesCache.find(
                    item => String(item.id) === String(editingClassId)
                );

                if (!oldClass) {
                    throw new Error("Class not found.");
                }

                const { data, error } = await db
                    .from("classes")
                    .update({ name: name })
                    .eq("id", editingClassId)
                    .select("id, name")
                    .single();

                if (error) throw error;

                // Update existing students' class names in local storage.

                if (oldClass.name !== name) {

                    const students = getStudents();

                    students.forEach(function(student) {

                        if (student.studentClass === oldClass.name) {
                            student.studentClass = name;
                        }

                    });

                    saveStudents(students);
                }

                classesCache = classesCache.map(function(item) {
                    return item.id === data.id ? data : item;
                });

            } else {

                // ADD NEW CLASS

                const { data, error } = await db
                    .from("classes")
                    .insert({ name: name })
                    .select("id, name")
                    .single();

                if (error) throw error;

                classesCache.push(data);

            }

            classesCache.sort((a, b) =>
                a.name.localeCompare(b.name)
            );

            renderClasses();

            populateAttendanceClassOptions();
            populateReportClassOptions();

            if (typeof resetReport === "function") {
                resetReport();
            }

            editingClassId = null;

            classForm.reset();
            classFormPanel.hidden = true;

            submitButton.textContent = "Save Class";

            alert("Class saved successfully!");

        } catch (error) {

            console.error("Class saving error:", error);

            alert("Unable to save class: " + error.message);

        } finally {

            submitButton.disabled = false;

            if (editingClassId === null) {
                submitButton.textContent = "Save Class";
            }

        }

    });

}




/* =====================================
   ATTENDANCE MANAGEMENT
===================================== */

const ATTENDANCE_STORAGE_KEY = "criterion_attendance";

const attendanceClass = document.getElementById("attendanceClass");
const attendanceDate = document.getElementById("attendanceDate");
const loadAttendanceButton = document.getElementById("loadAttendance");
const attendanceTableBody = document.getElementById("attendanceTableBody");
const saveAttendanceButton = document.getElementById("saveAttendance");
/* LOAD CLASSES INTO ATTENDANCE DROPDOWN */

window.populateAttendanceClassOptions = async function() {

    const select = document.getElementById("attendanceClass");

    if (!select) return;

    select.innerHTML =
        '<option value="">Select class</option>';

    const profile = window.currentUserProfile;

    if (!profile) {
        select.innerHTML =
            '<option value="">Please log in first</option>';
        return;
    }

    let availableClasses = classesCache;

    if (profile.role === "class_teacher") {

        const { data: assignments, error } = await window.db
            .from("teacher_class_assignments")
            .select("class_id")
            .eq("teacher_id", profile.id);

        if (error) {
            console.error(
                "Attendance class loading error:",
                error
            );

            select.innerHTML =
                '<option value="">Unable to load classes</option>';

            return;
        }

        const assignedClassIds = (assignments || []).map(
            item => String(item.class_id)
        );

        availableClasses = classesCache.filter(
            item => assignedClassIds.includes(String(item.id))
        );
    }

    availableClasses.forEach(function(classItem) {

        const option = document.createElement("option");

        option.value = classItem.id;
        option.textContent = classItem.name;

        select.appendChild(option);
    });

    if (
        profile.role === "class_teacher" &&
        availableClasses.length === 0
    ) {
        select.innerHTML =
            '<option value="">No classes assigned to you</option>';
    }
};

/* GET LOCAL DATE */

function getTodayLocalDate() {

    const today = new Date();

    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, "0");
    const day = String(today.getDate()).padStart(2, "0");

    return year + "-" + month + "-" + day;
}


/* GET SAVED ATTENDANCE */

function getAttendanceRecords() {

    try {

        return JSON.parse(
            localStorage.getItem(ATTENDANCE_STORAGE_KEY) || "[]"
        );

    } catch (error) {

        console.error("Unable to load attendance:", error);
        return [];

    }

}


/* SAVE ATTENDANCE RECORDS */

function saveAttendanceRecords(records) {

    try {

        localStorage.setItem(
            ATTENDANCE_STORAGE_KEY,
            JSON.stringify(records)
        );

        return true;

    } catch (error) {

        alert("Unable to save attendance.");
        console.error(error);

        return false;

    }

}



async function populateTeachingClassOptions() {

    const teachingClass = document.getElementById("teachingClass");

    if (!teachingClass) return;

    const profile = window.currentUserProfile;

    teachingClass.innerHTML =
        '<option value="">Loading classes...</option>';

    if (!profile) {
        teachingClass.innerHTML =
            '<option value="">Please log in first</option>';
        return;
    }

    let availableClasses = classesCache;

    // Teachers only receive their assigned classes.
    if (profile.role === "class_teacher") {

        const { data: assignments, error } = await db
            .from("teacher_class_assignments")
            .select("class_id")
            .eq("teacher_id", profile.id);

        if (error) {
            console.error("Teaching class loading error:", error);

            teachingClass.innerHTML =
                '<option value="">Unable to load assigned classes</option>';
            return;
        }

        const assignedClassIds = assignments.map(
            item => item.class_id
        );

        availableClasses = classesCache.filter(
            item => assignedClassIds.includes(item.id)
        );
    }

    teachingClass.innerHTML =
        '<option value="">Select class</option>';

    availableClasses.forEach(function(classItem) {

        const option = document.createElement("option");

        option.value = classItem.id;
        option.textContent = classItem.name;

        teachingClass.appendChild(option);
    });

    if (
        profile.role === "class_teacher" &&
        availableClasses.length === 0
    ) {
        teachingClass.innerHTML =
            '<option value="">No classes assigned to you</option>';
    }
}


/* LOAD STUDENTS FOR ATTENDANCE */


async function loadAttendanceStudents() {

    const selectedClass = attendanceClass.value;
    const selectedDate = attendanceDate.value;

    if (!selectedClass || !selectedDate) {
        alert("Please select a class and attendance date.");
        return;
    }

    attendanceTableBody.innerHTML = `
        <tr>
            <td colspan="3">Loading students...</td>
        </tr>
    `;

    try {

        // 1. Load students from Supabase
        const { data: students, error: studentError } = await db
            .from("students")
            .select("id, admission_number, full_name")
            .eq("class_id", selectedClass)
            .order("full_name");

        if (studentError) {
            throw new Error("Student loading error: " + studentError.message);
        }

        // 2. Load previously saved attendance
        const { data: savedRecords, error: attendanceError } = await db
            .from("attendance_records")
            .select("student_id, status")
            .eq("class_id", selectedClass)
            .eq("attendance_date", selectedDate);

        if (attendanceError) {
            throw new Error("Attendance loading error: " + attendanceError.message);
        }

        attendanceTableBody.innerHTML = "";

        if (!students || students.length === 0) {

            attendanceTableBody.innerHTML = `
                <tr>
                    <td colspan="3">
                        No students are registered in this class.
                    </td>
                </tr>
            `;

            return;
        }

        // 3. Display students and their attendance status
        students.forEach(function(student) {

            const row = document.createElement("tr");

            const admissionCell = document.createElement("td");
            admissionCell.textContent = student.admission_number;

            const nameCell = document.createElement("td");
            nameCell.textContent = student.full_name;

            const statusCell = document.createElement("td");

            const statusSelect = document.createElement("select");

            statusSelect.className = "attendance-status";
            statusSelect.dataset.studentId = student.id;

            const options = [
                { value: "", text: "Select status" },
                { value: "Present", text: "Present" },
                { value: "Absent", text: "Absent" }
            ];

            options.forEach(function(optionData) {

                const option = document.createElement("option");
                option.value = optionData.value;
                option.textContent = optionData.text;

                statusSelect.appendChild(option);

            });

            // Restore previously saved attendance
            const previousRecord = savedRecords.find(function(record) {
                return record.student_id === student.id;
            });

            if (previousRecord) {
                statusSelect.value = previousRecord.status;
            }

            statusCell.appendChild(statusSelect);

            row.appendChild(admissionCell);
            row.appendChild(nameCell);
            row.appendChild(statusCell);

            attendanceTableBody.appendChild(row);

        });

    } catch (error) {

        console.error("Attendance loading error:", error);

        attendanceTableBody.innerHTML = `
            <tr>
                <td colspan="3">
                    ${error.message}
                </td>
            </tr>
        `;

        alert(error.message);

    }

}


/* SAVE DAILY ATTENDANCE */


async function saveDailyAttendance() {

    const selectedClass = attendanceClass.value;
    const selectedDate = attendanceDate.value;

    if (!selectedClass || !selectedDate) {
        alert("Please select a class and attendance date.");
        return;
    }

    const statusSelects = attendanceTableBody.querySelectorAll(
        ".attendance-status"
    );

    if (statusSelects.length === 0) {
        alert("Load the students before saving attendance.");
        return;
    }

    const attendanceEntries = [];

    for (const select of statusSelects) {

        if (!select.value) {
            alert("Please mark every student Present or Absent.");
            return;
        }

        attendanceEntries.push({
            student_id: select.dataset.studentId,
            status: select.value
        });

    }

    const saveButton = saveAttendanceButton;

    saveButton.disabled = true;
    saveButton.textContent = "Saving...";

    try {

        const currentUser = window.currentUserProfile;

        if (!currentUser) {
            throw new Error("Please log in again.");
        }

        for (const entry of attendanceEntries) {

            // Check whether this student's attendance already exists
            const { data: existingRecord, error: checkError } = await db
                .from("attendance_records")
                .select("id")
                .eq("student_id", entry.student_id)
                .eq("class_id", selectedClass)
                .eq("attendance_date", selectedDate)
                .maybeSingle();

            if (checkError) throw checkError;

            if (existingRecord) {

                // Update existing attendance
                const { error: updateError } = await db
                    .from("attendance_records")
                    .update({
                        status: entry.status,
                        marked_by: currentUser.id
                    })
                    .eq("id", existingRecord.id);

                if (updateError) throw updateError;

            } else {

                // Insert new attendance
                const { error: insertError } = await db
                    .from("attendance_records")
                    .insert({
                        student_id: entry.student_id,
                        class_id: selectedClass,
                        attendance_date: selectedDate,
                        status: entry.status,
                        marked_by: currentUser.id
                    });

                if (insertError) throw insertError;

            }

        }

        alert("Attendance saved successfully.");

    } catch (error) {

        console.error("Attendance saving error:", error);

        alert("Unable to save attendance: " + error.message);

    } finally {

        saveButton.disabled = false;
        saveButton.textContent = "Save Attendance";

    }

}


/* BUTTON EVENTS */

if (loadAttendanceButton) {
    loadAttendanceButton.addEventListener("click", loadAttendanceStudents);
}
if (saveAttendanceButton) {

    saveAttendanceButton.addEventListener(
        "click",
        saveDailyAttendance
    );

}

/* INITIALIZE ATTENDANCE */

if (attendanceDate) {
    attendanceDate.value = getTodayLocalDate();
}

/* =====================================
   
/* =====================================
   ATTENDANCE REPORTS
===================================== */

const reportClass = document.getElementById("reportClass");
const reportDate = document.getElementById("reportDate");
const generateReportButton = document.getElementById("generateReport");

const reportTotal = document.getElementById("reportTotal");
const reportPresent = document.getElementById("reportPresent");
const reportAbsent = document.getElementById("reportAbsent");
const reportPercentage = document.getElementById("reportPercentage");

const reportTableBody = document.getElementById("reportTableBody");
const reportHeading = document.getElementById("reportHeading");


/* LOAD CLASS OPTIONS */

async function populateReportClassOptions() {

    if (!reportClass) return;

    const profile = window.currentUserProfile;

    reportClass.innerHTML =
        '<option value="">Loading classes...</option>';

    if (!profile) {
        reportClass.innerHTML =
            '<option value="">Please log in first</option>';
        return;
    }

    let availableClasses = classesCache;

    // Restrict teachers to their assigned classes
    if (profile.role === "class_teacher") {

        const { data: assignments, error } = await db
            .from("teacher_class_assignments")
            .select("class_id")
            .eq("teacher_id", profile.id);

        if (error) {
            console.error("Report assignment error:", error);
            reportClass.innerHTML =
                '<option value="">Unable to load classes</option>';
            return;
        }

        const assignedIds = assignments.map(item => item.class_id);

        availableClasses = classesCache.filter(item =>
            assignedIds.includes(item.id)
        );
    }

    const previousClass = reportClass.value;

    reportClass.innerHTML =
        '<option value="">Select class</option>';

    availableClasses.forEach(function(classItem) {

        const option = document.createElement("option");

        option.value = classItem.id;
        option.textContent = classItem.name;

        reportClass.appendChild(option);

    });

    if (availableClasses.some(item => item.id === previousClass)) {
        reportClass.value = previousClass;
    }

    if (availableClasses.length === 0) {
        reportClass.innerHTML =
            '<option value="">No classes available</option>';
    }
}


/* RESET REPORT */

function resetReport() {

    reportTotal.textContent = "0";
    reportPresent.textContent = "0";
    reportAbsent.textContent = "0";
    reportPercentage.textContent = "0%";

    reportTableBody.innerHTML = `
        <tr>
            <td colspan="3">
                Select a class and date to generate a report.
            </td>
        </tr>
    `;
}


/* GENERATE DAILY REPORT */

async function generateDailyReport() {

    const selectedClass = reportClass.value;
    const selectedDate = reportDate.value;

    if (!selectedClass || !selectedDate) {
        alert("Please select a class and date.");
        return false;
    }

    const selectedClassInfo = classesCache.find(
        item => item.id === selectedClass
    );

    const className = selectedClassInfo
        ? selectedClassInfo.name
        : "Selected Class";

    reportHeading.textContent =
        className + " Attendance, " + selectedDate;

    reportTableBody.innerHTML = `
        <tr>
            <td colspan="3">Loading report...</td>
        </tr>
    `;

    try {

        // 1. Retrieve attendance from Supabase
        const { data: records, error: attendanceError } = await db
            .from("attendance_records")
            .select("student_id, status")
            .eq("class_id", selectedClass)
            .eq("attendance_date", selectedDate);

        if (attendanceError) throw attendanceError;

        if (!records || records.length === 0) {

            resetReport();

            reportHeading.textContent =
                className + " Attendance, " + selectedDate;

            reportTableBody.innerHTML = `
                <tr>
                    <td colspan="3">
                        No attendance record found for this class and date.
                    </td>
                </tr>
            `;

            return true;
        }

        // 2. Retrieve the corresponding student details
        const studentIds = records.map(item => item.student_id);

        const { data: students, error: studentError } = await db
            .from("students")
            .select("id, admission_number, full_name")
            .in("id", studentIds);

        if (studentError) throw studentError;

        const entries = records.map(function(record) {

            const student = students.find(
                item => item.id === record.student_id
            );

            return {
                admissionNumber: student
                    ? student.admission_number
                    : "Unknown",
                fullName: student
                    ? student.full_name
                    : "Student not found",
                status: record.status
            };

        });

        // 3. Calculate attendance totals
        const total = entries.length;

        const present = entries.filter(
            item => item.status === "Present"
        ).length;

        const absent = entries.filter(
            item => item.status === "Absent"
        ).length;

        const percentage = total > 0
            ? Math.round((present / total) * 100)
            : 0;

        reportTotal.textContent = total;
        reportPresent.textContent = present;
        reportAbsent.textContent = absent;
        reportPercentage.textContent = percentage + "%";

        reportHeading.textContent =
            className + " Attendance, " + selectedDate;

        // 4. Display report
        reportTableBody.innerHTML = "";

        entries.forEach(function(student) {

            const row = document.createElement("tr");

            const admissionCell = document.createElement("td");
            admissionCell.textContent = student.admissionNumber;

            const nameCell = document.createElement("td");
            nameCell.textContent = student.fullName;

            const statusCell = document.createElement("td");
            statusCell.textContent = student.status;

            row.appendChild(admissionCell);
            row.appendChild(nameCell);
            row.appendChild(statusCell);

            reportTableBody.appendChild(row);

        });

        return true;

    } catch (error) {

        console.error("Report generation error:", error);

        resetReport();

        reportTableBody.innerHTML = `
            <tr>
                <td colspan="3">
                    Unable to generate report: ${error.message}
                </td>
            </tr>
        `;

        alert("Report error: " + error.message);

        return false;
    }
}


/* GENERATE REPORT BUTTON */

if (generateReportButton) {

    generateReportButton.addEventListener("click", function() {
        generateDailyReport();
    });

}


/* INITIALIZE REPORTS */

if (reportDate) {
    reportDate.value = getTodayLocalDate();
}

resetReport();


/* =====================================
   PRINT ATTENDANCE REPORT
===================================== */

const printReportButton = document.getElementById("printReport");

if (printReportButton) {

    printReportButton.addEventListener("click", async function() {

        if (!reportClass.value || !reportDate.value) {
            alert("Please select a class and date first.");
            return;
        }

        const success = await generateDailyReport();

        if (success) {
            window.print();
        }

    });

}

/* INITIALIZE CLASS MANAGEMENT */

renderClasses();

// =====================================
// LOAD STUDENTS FROM SUPABASE
// =====================================

async function loadStudentsFromSupabase() {
    
    const profile = window.currentUserProfile;
    
    if (!profile) {
        alert("User profile not found. Please log in again.");
        return;
    }
    
    let studentQuery = db
        .from("students")
        .select(`
            id,
            admission_number,
            full_name,
            gender,
            class_id,
            classes (
                name
            )
        `)
        .order("full_name");
    
    // Restrict class teachers to assigned classes
    if (profile.role === "class_teacher") {
        
        const { data: assignments, error } = await db
            .from("teacher_class_assignments")
            .select("class_id")
            .eq("teacher_id", profile.id);
        
        if (error) {
            console.error("Assignment loading error:", error);
            
            alert(
                "Unable to load your assigned classes: " +
                error.message
            );
            
            return;
        }
        
        const assignedClassIds = (assignments || []).map(
            item => item.class_id
        );
        
        if (assignedClassIds.length === 0) {
            
            saveStudents([]);
            renderStudents();
            
            return;
        }
        
        studentQuery = studentQuery.in(
            "class_id",
            assignedClassIds
        );
    }
    
    const { data, error } = await studentQuery;
    
    if (error) {
        
        console.error("Student loading error:", error);
        
        alert(
            "Unable to load students from Supabase: " +
            error.message
        );
        
        return;
    }
    
    const students = (data || []).map(function(student) {
        
        return {
            id: student.id,
            admissionNumber: student.admission_number || "",
            fullName: student.full_name || "",
            gender: student.gender || "",
            studentClass: student.classes ?
                student.classes.name :
                ""
        };
        
    });
    
    saveStudents(students);
    
    renderStudents();
    
    console.log(
        "Students loaded successfully:",
        students.length
    );
}


populateAttendanceClassOptions();
/* ===================
==================
   DASHBOARD DATA FROM SUPABASE
===================================== */

async function loadDashboardData() {

    const totalElement = document.getElementById(
        "dashboardTotalStudents"
    );

    const presentElement = document.getElementById(
        "dashboardPresent"
    );

    const absentElement = document.getElementById(
        "dashboardAbsent"
    );

    const lateElement = document.getElementById(
        "dashboardLate"
    );

    const classTable = document.getElementById(
        "dashboardClassAttendance"
    );

    const profile = window.currentUserProfile;

    if (!profile) return;

    try {

        const today = getTodayLocalDate();

        // 1. Load registered classes
        const { data: allClasses, error: classError } = await db
            .from("classes")
            .select("id, name")
            .order("name");

        if (classError) throw classError;

        let availableClasses = allClasses || [];

        // 2. Restrict teachers to assigned classes
        if (profile.role === "class_teacher") {

            const { data: assignments, error: assignmentError } =
                await db
                    .from("teacher_class_assignments")
                    .select("class_id")
                    .eq("teacher_id", profile.id);

            if (assignmentError) throw assignmentError;

            const assignedIds = assignments.map(
                item => item.class_id
            );

            availableClasses = availableClasses.filter(
                item => assignedIds.includes(item.id)
            );
        }

        const classIds = availableClasses.map(
            item => item.id
        );

        // 3. Load students in available classes
        let students = [];

        if (classIds.length > 0) {

            const { data, error } = await db
                .from("students")
                .select("id, class_id")
                .in("class_id", classIds);

            if (error) throw error;

            students = data || [];
        }

        // 4. Load today's attendance
        let attendance = [];

        if (classIds.length > 0) {

            const { data, error } = await db
                .from("attendance_records")
                .select("student_id, class_id, status")
                .in("class_id", classIds)
                .eq("attendance_date", today);

            if (error) throw error;

            attendance = data || [];
        }

        // 5. Calculate dashboard totals
        const present = attendance.filter(
            item => item.status === "Present"
        ).length;

        const absent = attendance.filter(
            item => item.status === "Absent"
        ).length;

        totalElement.textContent = students.length;
        presentElement.textContent = present;
        absentElement.textContent = absent;
        lateElement.textContent = "0";

        // 6. Display attendance by class
        classTable.innerHTML = "";

        if (availableClasses.length === 0) {

            classTable.innerHTML = `
                <tr>
                    <td colspan="5">
                        No classes assigned or registered.
                    </td>
                </tr>
            `;

            return;
        }

        availableClasses.forEach(function(classItem) {

            const classStudents = students.filter(
                student => student.class_id === classItem.id
            );

            const classAttendance = attendance.filter(
                record => record.class_id === classItem.id
            );

            const classPresent = classAttendance.filter(
                record => record.status === "Present"
            ).length;

            const classAbsent = classAttendance.filter(
                record => record.status === "Absent"
            ).length;

            let status = "Pending";

            if (classAttendance.length > 0) {

                status = classAttendance.length >= classStudents.length
                    ? "Completed"
                    : "In Progress";

            }

            const row = document.createElement("tr");

            const values = [
                classItem.name,
                classStudents.length,
                classPresent,
                classAbsent,
                status
            ];

            values.forEach(function(value, index) {

                const cell = document.createElement("td");
                cell.textContent = value;

                if (index === 4) {

                    const statusSpan = document.createElement("span");
                    statusSpan.className =
                        status === "Completed"
                            ? "status completed"
                            : status === "In Progress"
                                ? "status pending"
                                : "status pending";

                    statusSpan.textContent = status;

                    cell.textContent = "";
                    cell.appendChild(statusSpan);
                }

                row.appendChild(cell);

            });

            classTable.appendChild(row);

        });
        await loadRecentAttendanceActivity();
        console.log("Dashboard data loaded successfully.");

    } catch (error) {

        console.error("Dashboard loading error:", error);

        classTable.innerHTML = `
            <tr>
                <td colspan="5">
                    Unable to load dashboard data: ${error.message}
                </td>
            </tr>
        `;

    }
}


/* =====================================
   DASHBOARD QUICK ACTIONS
===================================== */

const dashboardTakeAttendance =
    document.getElementById("dashboardTakeAttendance");

const dashboardRegisterStudent =
    document.getElementById("dashboardRegisterStudent");

const dashboardGenerateReport =
    document.getElementById("dashboardGenerateReport");

if (dashboardTakeAttendance) {

    dashboardTakeAttendance.addEventListener("click", function() {
        showPage("attendance");
    });

}

if (dashboardRegisterStudent) {
    
    dashboardRegisterStudent.addEventListener("click", async function() {
        
        await loadStudentsFromSupabase();
        
        showPage("students");
        
    });
    
}
if (dashboardGenerateReport) {

    dashboardGenerateReport.addEventListener("click", function() {
        showPage("reports");
    });

}


/* =====================================
   STAFF MANAGEMENT
===================================== */

const staffTableBody = document.getElementById("staffTableBody");
const staffSearch = document.getElementById("staffSearch");

let staffCache = [];

/* LOAD STAFF FROM SUPABASE */

async function loadStaff() {

    if (!staffTableBody) return;

    staffTableBody.innerHTML = `
        <tr>
            <td colspan="4">Loading staff...</td>
        </tr>
    `;

    const { data, error } = await db
        .from("profiles")
        .select("id, full_name, email, role")
        .order("full_name");

    if (error) {
        console.error("Staff loading error:", error);

        staffTableBody.innerHTML = `
            <tr>
                <td colspan="4">Unable to load staff.</td>
            </tr>
        `;

        return;
    }

    staffCache = data || [];

    renderStaff();
}

/* DISPLAY STAFF */

function renderStaff() {

    const searchTerm = staffSearch
        ? staffSearch.value.trim().toLowerCase()
        : "";

    const filteredStaff = staffCache.filter(function(staff) {

        return (
            (staff.full_name || "").toLowerCase().includes(searchTerm) ||
            (staff.email || "").toLowerCase().includes(searchTerm)
        );

    });

    staffTableBody.innerHTML = "";

    if (filteredStaff.length === 0) {

        staffTableBody.innerHTML = `
            <tr>
                <td colspan="4">No staff members found.</td>
            </tr>
        `;

        return;
    }

    filteredStaff.forEach(function(staff) {

        const row = document.createElement("tr");

        row.innerHTML = `
            <td>${escapeHTML(staff.full_name || "")}</td>
            <td>${escapeHTML(staff.email || "")}</td>
            <td>${staff.role === "admin" ? "Administrator" : "Teacher"}</td>
            <td>
                <button
                    type="button"
                    class="staff-edit-btn"
                    data-action="edit"
                    data-id="${escapeHTML(staff.id)}">
                    Edit
                </button>

                <button
                    type="button"
                    class="staff-delete-btn"
                    data-action="delete"
                    data-id="${escapeHTML(staff.id)}">
                    Delete
                </button>
            </td>
        `;

        staffTableBody.appendChild(row);

    });
}


staffTableBody.addEventListener("click", async function(event) {

    const button = event.target.closest("button[data-action]");

    if (!button) return;

    const staffId = button.dataset.id;
    const action = button.dataset.action;

    const staff = staffCache.find(function(item) {
        return item.id === staffId;
    });

    if (!staff) {
        alert("Staff member not found.");
        return;
    }

    if (action === "edit") {

        const newName = prompt("Enter staff name:", staff.full_name);

        if (newName === null) return;

        const newEmail = prompt("Enter staff email:", staff.email);

        if (newEmail === null) return;

        const newRole = prompt(
            "Enter role: admin or class_teacher",
            staff.role
        );

        if (newRole === null) return;

        const role = newRole.trim().toLowerCase();

        if (!newName.trim() || !newEmail.trim()) {
            alert("Name and email are required.");
            return;
        }

        if (!["admin", "class_teacher"].includes(role)) {
            alert("Invalid role. Enter admin or class_teacher.");
            return;
        }

        if (!confirm("Save these staff changes?")) return;

        button.disabled = true;

        const { data, error } = await db.functions.invoke(
            "quick-worker",
            {
                body: {
                    action: "update_staff",
                    staff_id: staffId,
                    full_name: newName.trim(),
                    email: newEmail.trim(),
                    role: role
                }
            }
        );

        button.disabled = false;

        if (error || data?.error) {
            alert("Update failed: " + (data?.error || error.message));
            return;
        }

        alert(data.message);
        await loadStaff();
    }

    if (action === "delete") {

        if (!confirm(
            "Are you sure you want to delete " +
            staff.full_name + "?"
        )) return;

        button.disabled = true;

        const { data, error } = await db.functions.invoke(
            "quick-worker",
            {
                body: {
                    action: "delete_staff",
                    staff_id: staffId
                }
            }
        );

        button.disabled = false;

        if (error || data?.error) {
            alert("Delete failed: " + (data?.error || error.message));
            return;
        }

        alert(data.message);
        await loadStaff();
    }

});


/* STAFF SEARCH */

if (staffSearch) {
    staffSearch.addEventListener("input", renderStaff);
}

/* LOAD STAFF WHEN STAFF PAGE OPENS */

const staffNavigationLink = document.querySelector(
    '[data-page="staff"]'
);

if (staffNavigationLink) {
    staffNavigationLink.addEventListener("click", function() {
        loadStaff();
    });
}

console.log("Staff management JavaScript loaded.");
console.log("Staff table:", staffTableBody);

async function loadRecentAttendanceActivity() {

    const activityContainer = document.getElementById(
        "dashboardRecentActivity"
    );

    if (!activityContainer) return;

    activityContainer.innerHTML =
        "<p>Loading recent attendance activity...</p>";

    const { data: records, error } = await db
        .from("attendance_records")
        .select("class_id, attendance_date, marked_by, status, created_at")
        .order("created_at", { ascending: false })
        .limit(100);

    if (error) {
        console.error("Recent activity loading error:", error);

        activityContainer.innerHTML =
            "<p>Unable to load recent attendance activity.</p>";

        return;
    }

    if (!records || records.length === 0) {
        activityContainer.innerHTML =
            "<p>No attendance activity recorded yet.</p>";

        return;
    }

    const classIds = [...new Set(
        records.map(record => record.class_id)
    )];

    const staffIds = [...new Set(
        records.map(record => record.marked_by).filter(Boolean)
    )];

    const { data: classes } = await db
        .from("classes")
        .select("id, name")
        .in("id", classIds);

    const { data: staff } = await db
        .from("profiles")
        .select("id, full_name")
        .in("id", staffIds);

    const classMap = {};
    const staffMap = {};

    (classes || []).forEach(function(item) {
        classMap[item.id] = item.name;
    });

    (staff || []).forEach(function(item) {
        staffMap[item.id] = item.full_name;
    });

    const activityGroups = {};

    records.forEach(function(record) {

        const key =
            record.class_id + "_" +
            record.attendance_date + "_" +
            record.marked_by;

        if (!activityGroups[key]) {
            activityGroups[key] = {
                class_id: record.class_id,
                attendance_date: record.attendance_date,
                marked_by: record.marked_by,
                present: 0,
                absent: 0,
                late: 0
            };
        }

        const status = (record.status || "").toLowerCase();

        if (status === "present") {
            activityGroups[key].present++;
        } else if (status === "absent") {
            activityGroups[key].absent++;
        } else if (status === "late") {
            activityGroups[key].late++;
        }

    });

    const activities = Object.values(activityGroups).slice(0, 5);

    activityContainer.innerHTML = "";

    activities.forEach(function(activity) {

        const className =
            classMap[activity.class_id] || "Unknown class";

        const staffName =
            staffMap[activity.marked_by] || "Staff member";

        const row = document.createElement("div");

        row.className = "activity-item";

        row.innerHTML = `
            <strong>${escapeHTML(className)}</strong>
            <p>Date: ${escapeHTML(activity.attendance_date)}</p>
            <p>
                Present: ${activity.present} |
                Absent: ${activity.absent} |
                Late: ${activity.late}
            </p>
            <p>Submitted by: ${escapeHTML(staffName)}</p>
        `;

        activityContainer.appendChild(row);

    });

}

const teachingDateInput = document.getElementById("teachingDate");

if (teachingDateInput) {
    teachingDateInput.value =
        new Date().toISOString().split("T")[0];
}

 // CREATE DAILY TEACHING SUBJECT FIELDS

const createTeachingSubjectsButton =
    document.getElementById("createTeachingSubjects");

if (createTeachingSubjectsButton) {

    createTeachingSubjectsButton.addEventListener("click", function() {

        const subjectCount = parseInt(
            document.getElementById("teachingSubjectCount").value
        );

        const container =
            document.getElementById("teachingSubjectsContainer");

        if (!subjectCount || subjectCount < 1 || subjectCount > 20) {
            alert("Enter a number between 1 and 20.");
            return;
        }

        container.innerHTML = "";

        for (let i = 1; i <= subjectCount; i++) {

            const subjectBox = document.createElement("div");

            subjectBox.className = "student-form-panel";

            subjectBox.innerHTML = `
                <h3>Subject ${i}</h3>

                <div class="form-group">
                    <label>Subject Name</label>
                    <input
                        type="text"
                        class="teaching-subject-name"
                        placeholder="Enter subject name"
                        required
                    >
                </div>

                <div class="form-group">
                    <label>Topic Taught</label>
                    <textarea
                        class="teaching-topic"
                        placeholder="Enter topic taught"
                        required
                    ></textarea>
                </div>
            `;

            container.appendChild(subjectBox);
        }

    });

}

 // SAVE DAILY TEACHING RECORD

const saveTeachingRecordButton =
    document.getElementById("saveTeachingRecord");

if (saveTeachingRecordButton) {

    saveTeachingRecordButton.addEventListener("click", async function() {

        const profile = window.currentUserProfile;

        const classId =
            document.getElementById("teachingClass").value;

        const teachingDate =
            document.getElementById("teachingDate").value;

        const subjectCount = parseInt(
            document.getElementById("teachingSubjectCount").value
        );

        const message =
            document.getElementById("teachingMessage");

        if (!profile) {
            alert("Please log in again.");
            return;
        }

        if (!classId || !teachingDate) {
            alert("Please select a class and teaching date.");
            return;
        }

        if (!subjectCount || subjectCount < 1) {
            alert("Please enter the number of subjects taught.");
            return;
        }

        const subjectNames = Array.from(
            document.querySelectorAll(".teaching-subject-name")
        );

        const topics = Array.from(
            document.querySelectorAll(".teaching-topic")
        );

        if (
            subjectNames.length !== subjectCount ||
            topics.length !== subjectCount
        ) {
            alert("Please tap Add Subject Fields first.");
            return;
        }

        const subjects = [];

        for (let i = 0; i < subjectCount; i++) {

            const subjectName = subjectNames[i].value.trim();
            const topic = topics[i].value.trim();

            if (!subjectName || !topic) {
                alert("Please complete every subject and topic.");
                return;
            }

            subjects.push({
                subject_name: subjectName,
                topic_taught: topic
            });
        }

        saveTeachingRecordButton.disabled = true;
        saveTeachingRecordButton.textContent = "Saving...";

        try {

            const { data: record, error: recordError } = await db
            // Check whether this class is assigned to the teacher
if (profile.role === "class_teacher") {

    const { data: assignment, error: assignmentError } = await db
        .from("teacher_class_assignments")
        .select("class_id")
        .eq("teacher_id", profile.id)
        .eq("class_id", classId)
        .maybeSingle();

    if (assignmentError) {
        throw assignmentError;
    }

    if (!assignment) {
        alert("Please select a class assigned to your account.");

        message.textContent =
            "Please select your assigned class.";

        message.style.color = "red";

        return;
    }
}
                from("daily_teaching_records")
                upsert({
                    teacher_id: profile.id,
                    class_id: classId,
                    teaching_date: teachingDate,
                    subjects_count: subjectCount
                }, {
                    onConflict: "teacher_id,class_id,teaching_date"
                })
                .select("id")
                .single();

            if (recordError) {
                throw recordError;
            }

            const { error: deleteError } = await db
                .from("daily_teaching_subjects")
                .delete()
                .eq("teaching_record_id", record.id);

            if (deleteError) {
                throw deleteError;
            }

            const subjectsToSave = subjects.map(function(subject) {
                return {
                    teaching_record_id: record.id,
                    subject_name: subject.subject_name,
                    topic_taught: subject.topic_taught
                };
            });

            const { error: subjectsError } = await db
                .from("daily_teaching_subjects")
                .insert(subjectsToSave);

            if (subjectsError) {
                throw subjectsError;
            }

            message.textContent =
                "Daily teaching record submitted successfully.";

            message.style.color = "green";

        } catch (error) {

            console.error("Teaching record save error:", error);

            message.textContent =
                "Unable to save: " + error.message;

            message.style.color = "red";

        } finally {

            saveTeachingRecordButton.disabled = false;
            saveTeachingRecordButton.textContent =
                "Submit Daily Teaching Record";
        }

    });

}

 // LOAD TEACHING REPORTS
async function populateTeachingReportTeacherOptions() {

    const teacherSelect = document.getElementById(
        "teachingReportTeacher"
    );

    if (!teacherSelect) return;

    const { data, error } = await db
        .from("daily_teaching_records")
        .select(`
            teacher_id,
            profiles(full_name)
        `);

    if (error) {
        console.log("Teacher filter error:", error);
        return;
    }

    teacherSelect.innerHTML = `
        <option value="">All Teachers</option>
    `;

    const teachers = {};

    data.forEach(function(record) {

        const teacherId = record.teacher_id;
        const teacherName =
            record.profiles?.full_name || "Unknown";

        if (!teachers[teacherId]) {
            teachers[teacherId] = teacherName;
        }
    });

    Object.keys(teachers).forEach(function(teacherId) {

        const option = document.createElement("option");

        option.value = teacherId;
        option.textContent = teachers[teacherId];

        teacherSelect.appendChild(option);
    });
}
async function loadTeachingReports(filterDate = "") {

    const tableBody = document.getElementById(
        "teachingReportsTableBody"
    );

    if (!tableBody) return;

    tableBody.innerHTML = `
        <tr>
            <td colspan="5">Loading teaching reports...</td>
        </tr>
    `;

    let query = db
    .from("daily_teaching_records")
    .select(`
        id,
        teaching_date,
        subjects_count,
        profiles(full_name),
        classes(name),
        daily_teaching_subjects(subject_name, topic_taught)
    `)
    .order("teaching_date", { ascending: false });
    const profile = window.currentUserProfile;

if (profile && profile.role === "class_teacher") {
    query = query.eq("teacher_id", profile.id);
}

if (filterDate) {
    query = query.eq("teaching_date", filterDate);
}

const selectedClass =
    document.getElementById("teachingReportClass").value;

if (selectedClass) {
    query = query.eq("class_id", selectedClass);
}
 const selectedTeacher =
    document.getElementById("teachingReportTeacher").value;

if (selectedTeacher) {
    query = query.eq("teacher_id", selectedTeacher);
}
const { data, error } = await query;
            
    if (error) {
        console.error("Teaching reports loading error:", error);

        tableBody.innerHTML = `
            <tr>
                <td colspan="5">Unable to load teaching reports.</td>
            </tr>
        `;

        return;
    }

    if (!data || data.length === 0) {
        tableBody.innerHTML = `
            <tr>
                <td colspan="5">No teaching records found.</td>
            </tr>
        `;
        return;
    }

    tableBody.innerHTML = "";

    data.forEach(function(record) {

        const subjects = record.daily_teaching_subjects || [];

        const subjectNames = subjects.map(function(subject) {
            return subject.subject_name;
        }).join(", ");

        const topics = subjects.map(function(subject) {
            return subject.topic_taught;
        }).join(", ");

        const row = document.createElement("tr");

        row.innerHTML = `
            <td>${record.teaching_date}</td>
            <td>${record.profiles?.full_name || "Unknown"}</td>
            <td>${record.classes?.name || "Unknown"}</td>
            <td>${subjectNames || "None"}</td>
            <td>${topics || "None"}</td>
        `;

        tableBody.appendChild(row);
    });
}

// LOAD REPORTS WHEN TEACHING REPORTS PAGE OPENS

document.addEventListener("click", function(event) {

    const reportsLink = event.target.closest(
        '[data-page="teaching-reports"]'
    );

    if (!reportsLink) return;
    const profile = window.currentUserProfile;

const teacherFilterBox = document.getElementById(
    "teachingReportTeacherFilter"
);

if (teacherFilterBox) {
    if (profile && profile.role === "class_teacher") {
        teacherFilterBox.style.display = "none";
    } else {
        teacherFilterBox.style.display = "";
    }
}
if (profile && profile.role !== "class_teacher") {
    populateTeachingReportTeacherOptions();
}

loadTeachingReports();

});

 // FILTER TEACHING REPORTS BY DATE

const filterTeachingReportsButton =
    document.getElementById("filterTeachingReports");

if (filterTeachingReportsButton) {

    filterTeachingReportsButton.addEventListener("click", function() {
    
    const selectedDate =
        document.getElementById("teachingReportDate").value;
    
    loadTeachingReports(selectedDate);
    
});

}


// CLEAR TEACHING REPORT DATE FILTER

const clearTeachingReportDateButton =
    document.getElementById("clearTeachingReportDate");

if (clearTeachingReportDateButton) {

    clearTeachingReportDateButton.addEventListener("click", function() {

        document.getElementById("teachingReportDate").value = "";

        loadTeachingReports();

    });

}

 // POPULATE TEACHING REPORT CLASS FILTER

function populateTeachingReportClassOptions() {

    const classFilter = document.getElementById(
        "teachingReportClass"
    );

    if (!classFilter) return;

    classFilter.innerHTML =
        '<option value="">All Classes</option>';

    classesCache.forEach(function(classItem) {

        const option = document.createElement("option");

        option.value = classItem.id;
        option.textContent = classItem.name;

        classFilter.appendChild(option);
    });
}
 
const downloadTeachingReportPDFButton =
    document.getElementById("downloadTeachingReportPDF");

if (downloadTeachingReportPDFButton) {
    downloadTeachingReportPDFButton.addEventListener("click", function() {

        const tableBody = document.getElementById(
            "teachingReportsTableBody"
        );

        if (!tableBody || tableBody.rows.length === 0) {
            alert("There are no teaching records to export.");
            return;
        }

        const table = tableBody.closest("table");

        if (!table) {
            alert("Teaching report table was not found.");
            return;
        }

        const printWindow = window.open("", "_blank");

        if (!printWindow) {
            alert("Allow pop-ups to export the PDF.");
            return;
        }

        printWindow.document.write(`
            <!DOCTYPE html>
            <html>
            <head>
                <title>Teaching Reports</title>

                <style>
                    body {
                        font-family: Arial, sans-serif;
                        padding: 20px;
                    }

                    h2 {
                        text-align: center;
                    }

                    table {
                        width: 100%;
                        border-collapse: collapse;
                        font-size: 12px;
                    }

                    th, td {
                        border: 1px solid #000;
                        padding: 8px;
                        text-align: left;
                    }

                    th {
                        background: #eee;
                    }

                    @media print {
                        body {
                            padding: 0;
                        }
                    }
                </style>
            </head>

            <body>
                <h2>Criterion Amazing College</h2>
                <h3 style="text-align:center;">
                    Teaching Reports
                </h3>

                ${table.outerHTML}

            </body>
            </html>
        `);

        printWindow.document.close();

        printWindow.onload = function() {
            printWindow.focus();
            printWindow.print();
        };

    });
}


 
/* =====================================
   TEACHER-CLASS ASSIGNMENTS
===================================== */

 

async function loadTeacherClassAssignments() {

    if (!assignmentTableBody) return;

    assignmentTableBody.innerHTML = `
        <tr>
            <td colspan="4">Loading assignments...</td>
        </tr>
    `;

    // Load assignments
    let { data: assignments, error } = await db
        .from("teacher_class_assignments")
        .select("teacher_id, class_id, created_at");

    // If created_at does not exist, try assigned_at
    let dateColumn = "created_at";

    if (error) {

        const result = await db
            .from("teacher_class_assignments")
            .select("teacher_id, class_id, assigned_at");

        assignments = result.data;
        error = result.error;
        dateColumn = "assigned_at";
    }

    // If neither date column exists, load assignments without dates
    if (error) {

        const result = await db
            .from("teacher_class_assignments")
            .select("teacher_id, class_id");

        assignments = result.data;
        error = result.error;
        dateColumn = "";
    }

    if (error) {

        console.error("Assignment loading error:", error);

        assignmentTableBody.innerHTML = `
            <tr>
                <td colspan="4">
                    Unable to load assignments.
                </td>
            </tr>
        `;

        return;
    }

    if (!assignments || assignments.length === 0) {

        assignmentTableBody.innerHTML = `
            <tr>
                <td colspan="4">No teacher-class assignments found.</td>
            </tr>
        `;

        return;
    }

    // Load teacher names
    const teacherIds = [
        ...new Set(assignments.map(item => item.teacher_id))
    ];

    const { data: teachers, error: teacherError } = await db
        .from("profiles")
        .select("id, full_name")
        .in("id", teacherIds);

    if (teacherError) {
        console.error("Teacher names loading error:", teacherError);
    }

    // Load class names
    const classIds = [
        ...new Set(assignments.map(item => item.class_id))
    ];

    const { data: classes, error: classError } = await db
        .from("classes")
        .select("id, name")
        .in("id", classIds);

    if (classError) {
        console.error("Class names loading error:", classError);
    }

    const teacherMap = {};
    const classMap = {};

    (teachers || []).forEach(function(teacher) {
        teacherMap[teacher.id] = teacher.full_name;
    });

    (classes || []).forEach(function(classItem) {
        classMap[classItem.id] = classItem.name;
    });

    assignmentTableBody.innerHTML = "";

    assignments.forEach(function(assignment) {

        const row = document.createElement("tr");

        const teacherCell = document.createElement("td");
        teacherCell.textContent =
            teacherMap[assignment.teacher_id] || "Unknown teacher";

        const classCell = document.createElement("td");
        classCell.textContent =
            classMap[assignment.class_id] || "Unknown class";

        const dateCell = document.createElement("td");

        const assignedDate = dateColumn
            ? assignment[dateColumn]
            : null;

        dateCell.textContent = assignedDate
            ? new Date(assignedDate).toLocaleDateString("en-NG")
            : "—";

        const actionCell = document.createElement("td");

        const unassignButton = document.createElement("button");

        unassignButton.type = "button";
        unassignButton.textContent = "Unassign";
        unassignButton.className = "staff-delete-btn";

        unassignButton.dataset.action = "unassign";
        unassignButton.dataset.teacherId = assignment.teacher_id;
        unassignButton.dataset.classId = assignment.class_id;

        actionCell.appendChild(unassignButton);

        row.appendChild(teacherCell);
        row.appendChild(classCell);
        row.appendChild(dateCell);
        row.appendChild(actionCell);

        assignmentTableBody.appendChild(row);
    });
}


// UNASSIGN TEACHER FROM CLASS

if (assignmentTableBody) {

    assignmentTableBody.addEventListener(
        "click",
        async function(event) {

            const button = event.target.closest(
                'button[data-action="unassign"]'
            );

            if (!button) return;

            const teacherId = button.dataset.teacherId;
            const classId = button.dataset.classId;

            const teacherName =
                button.closest("tr").cells[0].textContent;

            const className =
                button.closest("tr").cells[1].textContent;

            const confirmed = confirm(
                "Unassign " + teacherName +
                " from " + className + "?"
            );

            if (!confirmed) return;

            button.disabled = true;
            button.textContent = "Removing...";

            const { error } = await db
                .from("teacher_class_assignments")
                .delete()
                .eq("teacher_id", teacherId)
                .eq("class_id", classId);

            if (error) {

                console.error("Unassignment error:", error);

                alert(
                    "Unable to unassign teacher: " +
                    error.message
                );

                button.disabled = false;
                button.textContent = "Unassign";

                return;
            }

            alert(
                teacherName + " has been unassigned from " +
                className + "."
            );

            await loadTeacherClassAssignments();

            // Refresh class teacher names and class options
            await loadClasses();
        }
    );
}


// LOAD ASSIGNMENTS WHEN STAFF PAGE OPENS

if (staffNavigationLink) {

    staffNavigationLink.addEventListener(
        "click",
        function() {
            loadTeacherClassAssignments();
        }
    );
}


 /* INITIALIZE APP */

// Classes will load after login, once Supabase is initialized.


/* =====================================
   LOADING SCREEN CONTROL
===================================== */

function hideAppLoader() {
    const loader = document.getElementById("app-loader");

    if (loader) {
        loader.classList.add("hidden");
    }
}
 function showAppLoader(message) {
    const loader = document.getElementById("app-loader");
    const loaderMessage = document.getElementById("loader-message");

    if (loaderMessage) {
        loaderMessage.textContent = message || "Loading your dashboard...";
    }

    if (loader) {
        loader.classList.remove("hidden");
    }
}

// Hide loader after the page has loaded
window.addEventListener("load", function () {
    setTimeout(hideAppLoader, 800);
});
