(function () {

    const db = window.supabaseClient;

    let currentRole = null;
    let currentTeacherId = null;
    let teacherAssignments = [];
    let currentComments = {};

    async function initializeReportComments(role) {

        currentRole = role;

        const classSelect = document.getElementById("commentClass");
        const termSelect = document.getElementById("commentTerm");
        const message = document.getElementById("reportCommentsMessage");
        const tableBody = document.getElementById("reportCommentsTableBody");
        const loadButton = document.getElementById("loadCommentStudents");

        if (!classSelect || !termSelect || !message || !tableBody) return;

        classSelect.innerHTML = '<option value="">Loading classes...</option>';
        termSelect.innerHTML = '<option value="">Loading terms...</option>';

        if (currentRole === "class_teacher") {

            const { data: { user }, error } = await db.auth.getUser();

            if (error || !user) {
                message.textContent = "Unable to identify your account.";
                return;
            }

            currentTeacherId = user.id;

            const { data, error: assignmentError } = await db
                .from("primary_class_teacher_assignments")
                .select("class_id, academic_term_id")
                .eq("teacher_id", currentTeacherId);

            if (assignmentError) {
                message.textContent = "Unable to load your class assignments.";
                console.error(assignmentError);
                return;
            }

            teacherAssignments = data || [];

        }

        const [classesResult, termsResult] = await Promise.all([

            db.from("classes")
                .select("id, class_name")
                .order("class_name"),

            db.from("academic_terms")
                .select("id, academic_year, term")
                .order("created_at", { ascending: false })

        ]);

        if (classesResult.error || termsResult.error) {
            message.textContent = "Unable to load classes or academic terms.";
            return;
        }

        let availableClasses = classesResult.data || [];

        if (currentRole === "class_teacher") {

            const assignedIds = [
                ...new Set(teacherAssignments.map(item => item.class_id))
            ];

            availableClasses = availableClasses.filter(item =>
                assignedIds.includes(item.id)
            );

        }

        classSelect.innerHTML =
            '<option value="">Select Class</option>' +
            availableClasses.map(item => `
                <option value="${item.id}">
                    ${escapeHTML(item.class_name)}
                </option>
            `).join("");

        termSelect.innerHTML =
            '<option value="">Select Academic Term</option>' +
            (termsResult.data || []).map(item => `
                <option value="${item.id}">
                    ${escapeHTML(item.academic_year + " - " + item.term)}
                </option>
            `).join("");

        tableBody.innerHTML =
            '<tr><td colspan="6">Select a class and term to load students.</td></tr>';

        message.textContent = "Select a class and academic term.";

        loadButton.onclick = loadCommentStudents;

    }

    async function loadCommentStudents() {

        const classId = document.getElementById("commentClass").value;
        const termId = document.getElementById("commentTerm").value;

        const message = document.getElementById("reportCommentsMessage");
        const tableBody = document.getElementById("reportCommentsTableBody");

        if (!classId || !termId) {
            message.textContent = "Please select a class and academic term.";
            return;
        }

        if (currentRole === "class_teacher") {

            const authorized = teacherAssignments.some(item =>
                item.class_id === classId &&
                item.academic_term_id === termId
            );

            if (!authorized) {
                message.textContent = "You are not assigned to this class for the selected term.";
                return;
            }

        }

        message.textContent = "Loading students...";
        tableBody.innerHTML =
            '<tr><td colspan="6">Loading students...</td></tr>';

        const { data: students, error } = await db
            .from("students")
            .select("id, admission_number, full_name")
            .eq("class_id", classId)
            .order("full_name");

        if (error) {
            console.error(error);
            message.textContent = "Unable to load students.";
            return;
        }

        if (!students || students.length === 0) {
            tableBody.innerHTML =
                '<tr><td colspan="6">No students found in this class.</td></tr>';

            message.textContent = "No students found.";
            return;
        }

        const studentIds = students.map(item => item.id);

        const { data: comments, error: commentsError } = await db
            .from("report_comments")
            .select("student_id, class_teacher_comment, principal_comment")
            .eq("academic_term_id", termId)
            .in("student_id", studentIds);

        if (commentsError) {
            console.error(commentsError);
            message.textContent = "Unable to load existing comments.";
            return;
        }

        currentComments = {};

        (comments || []).forEach(item => {
            currentComments[item.student_id] = item;
        });

        tableBody.innerHTML = students.map((student, index) => {

            const existing = currentComments[student.id] || {};

            const principalField = currentRole === "admin"
                ? `<textarea class="principal-comment"
                    placeholder="Enter principal's comment">${escapeHTML(existing.principal_comment || "")}</textarea>`
                : `<textarea disabled
                    placeholder="Only the administrator can enter this comment">${escapeHTML(existing.principal_comment || "")}</textarea>`;

            return `
                <tr>
                    <td>${index + 1}</td>

                    <td>${escapeHTML(student.admission_number)}</td>

                    <td>${escapeHTML(student.full_name)}</td>

                    <td>
                        <textarea class="class-teacher-comment"
                            placeholder="Enter class teacher's comment">${escapeHTML(existing.class_teacher_comment || "")}</textarea>
                    </td>

                    <td>
                        ${principalField}
                    </td>

                    <td>
                        <button type="button"
                            class="save-student-comments"
                            data-student-id="${student.id}">
                            Save
                        </button>
                    </td>
                </tr>
            `;

        }).join("");

        message.textContent = students.length + " students loaded successfully.";

    }

    async function saveStudentComments(button) {

        const studentId = button.dataset.studentId;
        const row = button.closest("tr");

        const message = document.getElementById("reportCommentsMessage");

        const classTeacherComment =
            row.querySelector(".class-teacher-comment").value.trim();

        const existing = currentComments[studentId] || {};

        let principalComment = existing.principal_comment || null;

        if (currentRole === "admin") {
            principalComment =
                row.querySelector(".principal-comment").value.trim() || null;
        }

        const payload = {
            student_id: studentId,
            academic_term_id: document.getElementById("commentTerm").value,
            class_teacher_comment: classTeacherComment || null,
            principal_comment: principalComment
        };

        button.disabled = true;
        button.textContent = "Saving...";

        const { data, error } = await db
            .from("report_comments")
            .upsert(payload, {
                onConflict: "student_id,academic_term_id"
            })
            .select()
            .single();

        button.disabled = false;
        button.textContent = "Save";

        if (error) {
            console.error("Comment save error:", error);
            message.textContent = "Unable to save comments. Please check database permissions.";
            return;
        }

        currentComments[studentId] = data;

        message.textContent = "Comments saved successfully.";

    }

    function escapeHTML(value) {

        return String(value ?? "").replace(/[&<>"']/g, character => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        })[character]);

    }

    document.addEventListener("click", function (event) {

        const button = event.target.closest(".save-student-comments");

        if (!button) return;

        saveStudentComments(button);

    });

    window.initializeReportComments = initializeReportComments;
    window.loadReportCommentsPage = initializeReportComments;

})();