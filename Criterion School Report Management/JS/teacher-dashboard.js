
(function () {

    const db = window.supabaseClient;

    const message = document.getElementById("teacherDashboardMessage");
    const assignmentsBody = document.getElementById("teacherAssignmentsBody");

    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, character => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        })[character]);
    }

    function updateStat(id, value) {
        const element = document.getElementById(id);
        if (element) element.textContent = value;
    }

    async function initializeTeacherDashboard() {

        message.textContent = "Loading your teaching assignments...";

        assignmentsBody.innerHTML =
            '<tr><td colspan="4">Loading...</td></tr>';

        const { data: { user }, error: userError } =
            await db.auth.getUser();

        if (userError || !user) {
            message.textContent =
                "Unable to identify your account. Please sign in again.";
            return;
        }

        const teacherId = user.id;

        const [
            primaryResult,
            secondaryResult,
            classesResult,
            termsResult,
            classSubjectsResult,
            subjectsResult
        ] = await Promise.all([

            db.from("primary_class_teacher_assignments")
                .select("*")
                .eq("teacher_id", teacherId),

            db.from("secondary_teacher_assignments")
                .select("*")
                .eq("teacher_id", teacherId),

            db.from("classes")
                .select("id, class_name"),

            db.from("academic_terms")
                .select("id, academic_year, term, status, created_at")
                .order("created_at", { ascending: false }),

            db.from("class_subjects")
                .select("id, class_id, subject_id"),

            db.from("subjects")
                .select("id, subject_name")

        ]);

        const errors = [
            primaryResult.error,
            secondaryResult.error,
            classesResult.error,
            termsResult.error,
            classSubjectsResult.error,
            subjectsResult.error
        ].filter(Boolean);

        if (errors.length) {
            console.error("Teacher assignments error:", errors);

            message.textContent =
                "Unable to load assignments. Please refresh the page.";

            assignmentsBody.innerHTML =
                '<tr><td colspan="4">Could not load assignments.</td></tr>';

            return;
        }

        const primaryAssignments = primaryResult.data || [];
        const secondaryAssignments = secondaryResult.data || [];

        const classes = classesResult.data || [];
        const terms = termsResult.data || [];
        const classSubjects = classSubjectsResult.data || [];
        const subjects = subjectsResult.data || [];

        const classMap = Object.fromEntries(
            classes.map(item => [item.id, item.class_name])
        );

        const termMap = Object.fromEntries(
            terms.map(item => [
                item.id,
                item.academic_year + " - " + item.term
            ])
        );

        const classSubjectMap = Object.fromEntries(
            classSubjects.map(item => [item.id, item])
        );

        const subjectMap = Object.fromEntries(
            subjects.map(item => [item.id, item.subject_name])
        );

        // Build teacher assignment table

        const rows = [];

        primaryAssignments.forEach(item => {

            rows.push(`
                <tr>
                    <td>Primary Class Teacher</td>
                    <td>${escapeHTML(classMap[item.class_id] || "Unknown Class")}</td>
                    <td>All Assigned Subjects</td>
                    <td>${escapeHTML(termMap[item.academic_term_id] || "Unknown Term")}</td>
                </tr>
            `);

        });

        secondaryAssignments.forEach(item => {

            const classSubject =
                classSubjectMap[item.class_subject_id];

            const className = classSubject
                ? classMap[classSubject.class_id]
                : "Unknown Class";

            const subjectName = classSubject
                ? subjectMap[classSubject.subject_id]
                : "Unknown Subject";

            rows.push(`
                <tr>
                    <td>Secondary Subject Teacher</td>
                    <td>${escapeHTML(className || "Unknown Class")}</td>
                    <td>${escapeHTML(subjectName || "Unknown Subject")}</td>
                    <td>Current Academic Term</td>
                </tr>
            `);

        });

        if (rows.length === 0) {

            message.textContent =
                "You do not have any teaching assignments yet. Please contact the administrator.";

            assignmentsBody.innerHTML =
                '<tr><td colspan="4">No assignments found.</td></tr>';

        } else {

            assignmentsBody.innerHTML = rows.join("");

            message.textContent =
                "Your teaching assignments have loaded successfully.";

        }

        // Calculate distinct assigned classes

        const assignedClassIds = new Set();

        primaryAssignments.forEach(item => {
            if (item.class_id) assignedClassIds.add(item.class_id);
        });

        secondaryAssignments.forEach(item => {
            const classSubject =
                classSubjectMap[item.class_subject_id];

            if (classSubject?.class_id) {
                assignedClassIds.add(classSubject.class_id);
            }
        });

        updateStat("teacherClassesCount", assignedClassIds.size);

        // Identify current academic term

        const currentTerm =
            terms.find(item =>
                String(item.status || "").toLowerCase() === "active"
            ) || terms[0];

        if (!currentTerm) {
            updateStat("teacherPendingCount", 0);
            updateStat("teacherSubmittedCount", 0);
            updateStat("teacherCompletionCount", "0%");
            return;
        }

        // Expected submissions for this term

        const currentPrimaryAssignments =
            primaryAssignments.filter(
                item => item.academic_term_id === currentTerm.id
            );

        const expectedSubmissions =
            currentPrimaryAssignments.length +
            secondaryAssignments.length;

        // Load this teacher's submissions for the current term

        const { data: submissions, error: submissionError } = await db
            .from("result_submissions")
            .select("id, status")
            .eq("teacher_id", teacherId)
            .eq("academic_term_id", currentTerm.id);

        if (submissionError) {
            console.error("Teacher statistics error:", submissionError);

            updateStat("teacherPendingCount", "—");
            updateStat("teacherSubmittedCount", "—");
            updateStat("teacherCompletionCount", "—");

            return;
        }

        const submissionList = submissions || [];

        const pendingCount = submissionList.filter(
            item => String(item.status).toLowerCase() === "submitted"
        ).length;

        const completedCount = submissionList.filter(
            item => ["submitted", "approved", "returned"].includes(
                String(item.status).toLowerCase()
            )
        ).length;

        const completion = expectedSubmissions > 0
            ? Math.min(
                100,
                Math.round(
                    completedCount / expectedSubmissions * 100
                )
            )
            : 0;

        updateStat("teacherPendingCount", pendingCount);
        updateStat("teacherSubmittedCount", completedCount);
        updateStat("teacherCompletionCount", completion + "%");

    }

    window.initializeTeacherDashboard = initializeTeacherDashboard;

    initializeTeacherDashboard();

})();
