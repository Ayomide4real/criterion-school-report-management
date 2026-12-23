
(function () {
    const db = window.supabaseClient;

    let teacherId = null;
    let primaryAssignments = [];
    let secondaryAssignments = [];
    let allTerms = [];
    let allClassSubjects = [];
    let subjectNames = {};
    let students = [];
    let currentClassSubject = null;
    let currentResults = {};

    const classSelect = document.getElementById("resultClass");
    const termSelect = document.getElementById("resultTerm");
    const subjectSelect = document.getElementById("resultSubject");

    const selectionForm = document.getElementById("resultSelectionForm");
    const studentsTable = document.getElementById("resultStudentsTable");

    const selectionMessage = document.getElementById("resultSelectionMessage");
    const saveMessage = document.getElementById("resultSaveMessage");
    const information = document.getElementById("resultEntryInformation");

    const saveButton = document.getElementById("saveResultsButton");
    const submitButton = document.getElementById("submitResultsButton");

    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, character => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        })[character]);
    }

    function showMessage(element, message, isError = false) {
        if (!element) return;
        element.textContent = message;
        element.style.color = isError ? "#b42318" : "#067647";
    }

    function getSelectedTerm() {
        return allTerms.find(item => item.id === termSelect.value);
    }

    function getPrimaryAssignment(classId, termId) {
        return primaryAssignments.find(item =>
            item.class_id === classId &&
            item.academic_term_id === termId
        );
    }

    function getAssignedSubjects(classId, termId) {
        const primary = getPrimaryAssignment(classId, termId);

        if (primary) {
            return allClassSubjects.filter(item =>
                item.class_id === classId
            );
        }

        return secondaryAssignments
            .map(item => allClassSubjects.find(subject =>
                subject.id === item.class_subject_id
            ))
            .filter(item => item && item.class_id === classId);
    }

    function isPrimaryTeacher(classId, termId) {
        return Boolean(getPrimaryAssignment(classId, termId));
    }

    function updateSubjects() {
        const classId = classSelect.value;
        const termId = termSelect.value;

        subjectSelect.innerHTML =
            '<option value="">Select subject</option>';

        subjectSelect.disabled = true;

        studentsTable.innerHTML = `
            <tr><td colspan="7">Select your class, term and subject.</td></tr>
        `;

        saveButton.disabled = true;
        submitButton.disabled = true;

        students = [];
        currentResults = {};
        currentClassSubject = null;
        information.textContent = "";

        showMessage(saveMessage, "");

        if (!classId || !termId) return;

        const assignedSubjects = getAssignedSubjects(classId, termId);

        assignedSubjects.forEach(item => {
            const name = subjectNames[item.subject_id];

            subjectSelect.innerHTML += `
                <option value="${item.id}">
                    ${escapeHTML(name || "Unknown Subject")}
                </option>
            `;
        });

        subjectSelect.disabled = assignedSubjects.length === 0;

        showMessage(
            selectionMessage,
            assignedSubjects.length
                ? "Select a subject to continue."
                : "No subjects are assigned to this class and term.",
            assignedSubjects.length === 0
        );
    }

    async function initializeResultEntry() {
        if (!classSelect || !termSelect || !subjectSelect) return;

        saveButton.disabled = true;
        submitButton.disabled = true;

        showMessage(selectionMessage, "Loading your assignments...");

        const {
            data: { user },
            error: userError
        } = await db.auth.getUser();

        if (userError || !user) {
            showMessage(
                selectionMessage,
                "Your session could not be verified. Please sign in again.",
                true
            );
            return;
        }

        teacherId = user.id;

        const [
            primaryResult,
            secondaryResult,
            termsResult,
            classSubjectsResult,
            classesResult,
            subjectsResult
        ] = await Promise.all([
            db.from("primary_class_teacher_assignments")
                .select("*")
                .eq("teacher_id", teacherId),

            db.from("secondary_teacher_assignments")
                .select("*")
                .eq("teacher_id", teacherId),

            db.from("academic_terms")
                .select("id, academic_year, term, status"),

            db.from("class_subjects")
                .select("id, class_id, subject_id"),

            db.from("classes")
                .select("id, class_name"),

            db.from("subjects")
                .select("id, subject_name")
        ]);

        const errors = [
            primaryResult.error,
            secondaryResult.error,
            termsResult.error,
            classSubjectsResult.error,
            classesResult.error,
            subjectsResult.error
        ].filter(Boolean);

        if (errors.length) {
            console.error("Result entry loading error:", errors);
            showMessage(
                selectionMessage,
                "Unable to load your assignments. Refresh and try again.",
                true
            );
            return;
        }

        primaryAssignments = primaryResult.data || [];
        secondaryAssignments = secondaryResult.data || [];
        const terms = termsResult.data || [];
        allClassSubjects = classSubjectsResult.data || [];

        const classes = classesResult.data || [];
        const subjects = subjectsResult.data || [];

        subjectNames = Object.fromEntries(
            subjects.map(item => [item.id, item.subject_name])
        );

        const assignedClassIds = new Set([
            ...primaryAssignments.map(item => item.class_id),
            ...allClassSubjects
                .filter(subject =>
                    secondaryAssignments.some(assignment =>
                        assignment.class_subject_id === subject.id
                    )
                )
                .map(subject => subject.class_id)
        ]);

        const assignedTermIds = new Set(
            primaryAssignments.map(item => item.academic_term_id)
        );

        const activeTerms = terms.filter(item =>
            item.status === "active"
        );

        allTerms = terms.filter(item =>
            assignedTermIds.has(item.id) ||
            (
                secondaryAssignments.length > 0 &&
                activeTerms.some(active => active.id === item.id)
            )
        );

        const assignedClasses = classes.filter(item =>
            assignedClassIds.has(item.id)
        );

        classSelect.innerHTML =
            '<option value="">Select your assigned class</option>';

        assignedClasses.forEach(item => {
            classSelect.innerHTML += `
                <option value="${item.id}">
                    ${escapeHTML(item.class_name)}
                </option>
            `;
        });

        termSelect.innerHTML =
            '<option value="">Select academic term</option>';

        allTerms.forEach(item => {
            termSelect.innerHTML += `
                <option value="${item.id}">
                    ${escapeHTML(item.academic_year)} - ${escapeHTML(item.term)}
                </option>
            `;
        });

        subjectSelect.innerHTML =
            '<option value="">Select subject</option>';

        subjectSelect.disabled = true;

        if (!assignedClasses.length || !allTerms.length) {
            showMessage(
                selectionMessage,
                "No available class or academic term assignment was found.",
                true
            );
            return;
        }

        showMessage(
            selectionMessage,
            "Your assigned classes and academic terms are ready."
        );

        classSelect.onchange = updateSubjects;
        termSelect.onchange = updateSubjects;
        selectionForm.onsubmit = loadStudents;
        saveButton.onclick = saveDraftResults;
        submitButton.onclick = submitResults;

    }

    async function loadStudents(event) {
        event.preventDefault();

        const classId = classSelect.value;
        const termId = termSelect.value;
        const classSubjectId = subjectSelect.value;

        if (!classId || !termId || !classSubjectId) {
            showMessage(
                selectionMessage,
                "Select a class, academic term and subject.",
                true
            );
            return;
        }

        currentClassSubject = classSubjectId;

        saveButton.disabled = true;
        submitButton.disabled = true;

        showMessage(
            selectionMessage,
            "Loading students and saved scores..."
        );

        const {
            data: studentData,
            error: studentError
        } = await db.from("students")
            .select("id, admission_number, full_name")
            .eq("class_id", classId)
            .eq("status", "active")
            .order("full_name");

        if (studentError) {
            console.error(studentError);
            showMessage(
                selectionMessage,
                "Unable to load students. Please try again.",
                true
            );
            return;
        }

        students = studentData || [];

        if (!students.length) {
            studentsTable.innerHTML = `
                <tr><td colspan="7">No active students found in this class.</td></tr>
            `;
            showMessage(selectionMessage, "No active students found.", true);
            return;
        }

        const studentIds = students.map(item => item.id);

        const {
            data: resultData,
            error: resultError
        } = await db.from("student_results")
            .select("*")
            .in("student_id", studentIds)
            .eq("class_subject_id", classSubjectId)
            .eq("academic_term_id", termId);

        if (resultError) {
            console.error(resultError);
            showMessage(
                selectionMessage,
                "Students loaded, but saved scores could not be retrieved.",
                true
            );
            return;
        }

        currentResults = {};

        (resultData || []).forEach(item => {
            currentResults[item.student_id] = item;
        });

        renderStudents();

        const selectedTerm = getSelectedTerm();

        information.textContent =
            `${students.length} students. ${selectedTerm.academic_year} - ${selectedTerm.term}`;

        saveButton.disabled = false;

        showMessage(
            selectionMessage,
            "Students loaded successfully. You can now enter scores."
        );

        await refreshSubmissionButton();
    }

    function renderStudents() {
        studentsTable.innerHTML = students.map(student => {
            const result = currentResults[student.id] || {};

            const locked =
                result.status === "submitted" ||
                result.status === "approved";

            const firstCA = Number(result.first_ca || 0);
            const secondCA = Number(result.second_ca || 0);
            const noteAttendance = Number(result.note_attendance || 0);
            const examination = Number(result.examination || 0);

            const total =
                firstCA + secondCA + noteAttendance + examination;

            return `
                <tr data-student-id="${student.id}">
                    <td>${escapeHTML(student.admission_number)}</td>
                    <td>${escapeHTML(student.full_name)}</td>

                    <td>
                        <input type="number" min="0" max="10" step="0.5"
                            value="${firstCA}" data-score="first_ca"
                            ${locked ? "disabled" : ""}>
                    </td>

                    <td>
                        <input type="number" min="0" max="10" step="0.5"
                            value="${secondCA}" data-score="second_ca"
                            ${locked ? "disabled" : ""}>
                    </td>

                    <td>
                        <input type="number" min="0" max="20" step="0.5"
                            value="${noteAttendance}" data-score="note_attendance"
                            ${locked ? "disabled" : ""}>
                    </td>

                    <td>
                        <input type="number" min="0" max="60" step="0.5"
                            value="${examination}" data-score="examination"
                            ${locked ? "disabled" : ""}>
                    </td>

                    <td class="result-total">${total}</td>
                </tr>
            `;
        }).join("");

        studentsTable.querySelectorAll("input[data-score]")
            .forEach(input => {
                input.addEventListener("input", updateRowTotal);
            });
    }

    function updateRowTotal(event) {
        const row = event.target.closest("tr");

        const fields = [
            "first_ca",
            "second_ca",
            "note_attendance",
            "examination"
        ];

        let total = 0;

        fields.forEach(field => {
            const input = row.querySelector(`[data-score="${field}"]`);
            total += Number(input.value || 0);
        });

        row.querySelector(".result-total").textContent =
            Number(total.toFixed(2));
    }

    function readAndValidateScores(row, studentName) {
        const fields = {
            first_ca: 10,
            second_ca: 10,
            note_attendance: 20,
            examination: 60
        };

        const scores = {};

        for (const [field, maximum] of Object.entries(fields)) {
            const input = row.querySelector(`[data-score="${field}"]`);
            const rawValue = input.value.trim();

            if (rawValue === "") {
                throw new Error(`Enter all scores for ${studentName}.`);
            }

            const value = Number(rawValue);

            if (
                !Number.isFinite(value) ||
                value < 0 ||
                value > maximum
            ) {
                throw new Error(
                    `${studentName}: ${field.replaceAll("_", " ")} must be between 0 and ${maximum}.`
                );
            }

            scores[field] = value;
        }

        return scores;
    }

    async function saveDraftResults() {
        if (!students.length || !currentClassSubject) {
            showMessage(saveMessage, "Load students first.", true);
            return;
        }

        saveButton.disabled = true;
        submitButton.disabled = true;

        showMessage(saveMessage, "Saving draft results...");

        const {
            data: { user },
            error: userError
        } = await db.auth.getUser();

        if (userError || !user) {
            showMessage(saveMessage, "Your session has expired.", true);
            saveButton.disabled = false;
            return;
        }

        const rows = [];

        try {
            for (const student of students) {
                const row = studentsTable.querySelector(
                    `tr[data-student-id="${student.id}"]`
                );

                if (!row) continue;

                const existing = currentResults[student.id];

                if (
                    existing &&
                    ["submitted", "approved"].includes(existing.status)
                ) {
                    continue;
                }

                const scores = readAndValidateScores(row, student.full_name);

                rows.push({
                    student_id: student.id,
                    class_subject_id: currentClassSubject,
                    academic_term_id: termSelect.value,
                    ...scores,
                    status: "draft",
                    submitted_by: user.id
                });
            }
        } catch (error) {
            showMessage(saveMessage, error.message, true);
            saveButton.disabled = false;
            return;
        }

        if (!rows.length) {
            showMessage(
                saveMessage,
                "There are no editable results to save.",
                true
            );
            saveButton.disabled = false;
            return;
        }

        const { data, error } = await db
            .from("student_results")
            .upsert(rows, {
                onConflict: "student_id,class_subject_id,academic_term_id"
            })
            .select();

        if (error) {
            console.error("Save results error:", error);
            showMessage(
                saveMessage,
                "Could not save results. Check your connection and permissions.",
                true
            );
            saveButton.disabled = false;
            return;
        }

        (data || []).forEach(item => {
            currentResults[item.student_id] = item;
        });

        renderStudents();

        showMessage(saveMessage, "Draft results saved successfully.");

        saveButton.disabled = false;

        await refreshSubmissionButton();
    }

    async function checkSubmissionCompleteness() {
        const classId = classSelect.value;
        const termId = termSelect.value;

        if (!classId || !termId || !students.length) {
            return {
                complete: false,
                message: "Load students first."
            };
        }

        const primary = isPrimaryTeacher(classId, termId);

        let requiredClassSubjects;

        if (primary) {
            requiredClassSubjects = allClassSubjects.filter(item =>
                item.class_id === classId
            );
        } else {
            requiredClassSubjects = allClassSubjects.filter(item =>
                item.id === currentClassSubject
            );
        }

        if (!requiredClassSubjects.length) {
            return {
                complete: false,
                message: "No assigned subjects were found."
            };
        }

        const studentIds = students.map(item => item.id);
        const subjectIds = requiredClassSubjects.map(item => item.id);

        const { data, error } = await db.from("student_results")
            .select("student_id, class_subject_id, status")
            .in("student_id", studentIds)
            .in("class_subject_id", subjectIds)
            .eq("academic_term_id", termId);

        if (error) {
            console.error("Completeness check error:", error);
            return {
                complete: false,
                message: "Could not check all saved results."
            };
        }

        const savedResults = data || [];
        const expectedCount = studentIds.length * subjectIds.length;

        if (savedResults.length < expectedCount) {
            return {
                complete: false,
                message: `Saved results: ${savedResults.length} of ${expectedCount}. Complete all subjects and students first.`
            };
        }

        const incomplete = savedResults.filter(item =>
            !["draft", "returned"].includes(item.status)
        );

        if (incomplete.length) {
            return {
                complete: false,
                message: "Some results are already submitted or approved."
            };
        }

        return {
            complete: true,
            message: primary
                ? "All class subjects have saved results. You can submit the class."
                : "All students have saved results. You can submit this subject."
        };
    }

    async function refreshSubmissionButton() {
        submitButton.disabled = true;

        const check = await checkSubmissionCompleteness();

        if (check.complete) {
            submitButton.disabled = false;
        }

        showMessage(
            saveMessage,
            check.message,
            !check.complete
        );
    }

    async function submitResults() {
        const classId = classSelect.value;
        const termId = termSelect.value;

        if (!classId || !termId || !currentClassSubject) {
            showMessage(saveMessage, "Select a class, term and subject first.", true);
            return;
        }

        const check = await checkSubmissionCompleteness();

        if (!check.complete) {
            showMessage(saveMessage, check.message, true);
            submitButton.disabled = true;
            return;
        }

        const primary = isPrimaryTeacher(classId, termId);
        const submissionType = primary
            ? "primary_class"
            : "secondary_subject";

        const subjectIds = primary
            ? allClassSubjects
                .filter(item => item.class_id === classId)
                .map(item => item.id)
            : [currentClassSubject];

        const studentIds = students.map(item => item.id);

        const confirmed = window.confirm(
            primary
                ? "Submit all subjects for this class and term to the administrator? You will not be able to edit the submitted results unless they are returned."
                : "Submit this subject's results to the administrator? You will not be able to edit the submitted results unless they are returned."
        );

        if (!confirmed) return;

        submitButton.disabled = true;
        saveButton.disabled = true;

        showMessage(saveMessage, "Submitting results for approval...");

        const {
            data: { user },
            error: userError
        } = await db.auth.getUser();

        if (userError || !user) {
            showMessage(saveMessage, "Your session has expired.", true);
            saveButton.disabled = false;
            return;
        }

        // First lock the saved result rows.
        const { error: updateError } = await db
            .from("student_results")
            .update({
                status: "submitted",
                submitted_by: user.id,
                submitted_at: new Date().toISOString()
            })
            .in("student_id", studentIds)
            .in("class_subject_id", subjectIds)
            .eq("academic_term_id", termId)
            .in("status", ["draft", "returned"]);

        if (updateError) {
            console.error("Lock results error:", updateError);
            showMessage(
                saveMessage,
                "Could not submit the results. The saved results were not submitted.",
                true
            );
            saveButton.disabled = false;
            await refreshSubmissionButton();
            return;
        }

        // Check whether this teacher already has a submission record.
        let submissionQuery = db.from("result_submissions")
            .select("id, status")
            .eq("teacher_id", user.id)
            .eq("class_id", classId)
            .eq("academic_term_id", termId)
            .eq("submission_type", submissionType);

        if (primary) {
            submissionQuery = submissionQuery.is("class_subject_id", null);
        } else {
            submissionQuery = submissionQuery.eq(
                "class_subject_id",
                currentClassSubject
            );
        }

        const {
            data: existingSubmission,
            error: lookupError
        } = await submissionQuery.maybeSingle();

        if (lookupError) {
            console.error("Submission lookup error:", lookupError);
            showMessage(
                saveMessage,
                "Results were locked, but the submission record could not be checked. Contact the administrator before retrying.",
                true
            );
            saveButton.disabled = false;
            return;
        }

        let submissionError = null;

        if (
            existingSubmission &&
            ["submitted", "approved"].includes(existingSubmission.status)
        ) {
            showMessage(
                saveMessage,
                "This submission has already been sent for approval.",
                true
            );
            saveButton.disabled = false;
            await loadStudents(new Event("submit"));
            return;
        }

        if (existingSubmission) {
            const result = await db.from("result_submissions")
                .update({
                    status: "submitted"
                })
                .eq("id", existingSubmission.id);

            submissionError = result.error;
        } else {
            const result = await db.from("result_submissions")
                .insert({
                    academic_term_id: termId,
                    class_id: classId,
                    submission_type: submissionType,
                    class_subject_id: primary ? null : currentClassSubject,
                    teacher_id: user.id,
                    status: "submitted"
                });

            submissionError = result.error;
        }

        if (submissionError) {
            console.error("Create submission error:", submissionError);
            showMessage(
                saveMessage,
                "The result rows were locked, but the approval request could not be created. Contact the administrator before making changes.",
                true
            );
            saveButton.disabled = false;
            return;
        }

        showMessage(
            saveMessage,
            primary
                ? "Class results submitted successfully for administrator approval."
                : "Subject results submitted successfully for administrator approval."
        );

        await loadStudents(new Event("submit"));
    }

    window.initializeResultEntry = initializeResultEntry;

    initializeResultEntry();

})();
