
(function () {
    const db = window.supabaseClient;

    const message = document.getElementById("approvalMessage");
    const details = document.getElementById("approvalDetails");
    const resultsTable = document.getElementById("approvalResultsTable");
    const actions = document.getElementById("approvalActions");
    const commentInput = document.getElementById("adminReviewComment");
    const approveButton = document.getElementById("approveResultsButton");
    const returnButton = document.getElementById("returnResultsButton");

    let currentSubmission = null;
    let currentResults = [];
    let completenessIssues = [];

    const SCORE_LIMITS = {
        first_ca: 10,
        second_ca: 10,
        note_attendance: 20,
        examination: 60
    };

    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, function (char) {
            return {
                "&": "&amp;",
                "<": "&lt;",
                ">": "&gt;",
                '"': "&quot;",
                "'": "&#039;"
            }[char];
        });
    }

    function showMessage(text, type = "info") {
        message.textContent = text;
        message.className = type;
    }

    function setButtonsDisabled(disabled) {
        approveButton.disabled = disabled;
        returnButton.disabled = disabled;
    }

    function getScoreProblems(result, studentName, subjectName) {
        const problems = [];

        let calculatedTotal = 0;

        for (const [field, maximum] of Object.entries(SCORE_LIMITS)) {
            const rawValue = result[field];

            if (
                rawValue === null ||
                rawValue === undefined ||
                rawValue === ""
            ) {
                problems.push(
                    studentName + " (" + subjectName + "): " +
                    field.replaceAll("_", " ") + " is missing."
                );
                continue;
            }

            const value = Number(rawValue);

            if (
                !Number.isFinite(value) ||
                value < 0 ||
                value > maximum
            ) {
                problems.push(
                    studentName + " (" + subjectName + "): " +
                    field.replaceAll("_", " ") +
                    " must be between 0 and " + maximum + "."
                );
                continue;
            }

            calculatedTotal += value;
        }

        const storedTotal = Number(result.total);

        if (
            result.total === null ||
            result.total === undefined ||
            result.total === "" ||
            !Number.isFinite(storedTotal)
        ) {
            problems.push(
                studentName + " (" + subjectName + "): Total score is missing or invalid."
            );
        } else if (
            Math.abs(storedTotal - calculatedTotal) > 0.01
        ) {
            problems.push(
                studentName + " (" + subjectName + "): Total score does not match the four score components."
            );
        }

        return problems;
    }

    async function checkCompleteness(
        submission,
        classSubjectIds,
        subjectNames,
        studentMap
    ) {
        const issues = [];
        const expectedKeys = new Set();
        const resultMap = new Map();

        const { data: students, error } = await db
            .from("students")
            .select("id, admission_number, full_name")
            .eq("class_id", submission.class_id)
            .eq("status", "active");

        if (error) throw error;

        if (!students || !students.length) {
            issues.push("No active students were found in this class.");
            return issues;
        }

        students.forEach(function (student) {
            studentMap[student.id] = student;

            classSubjectIds.forEach(function (subjectId) {
                const key = student.id + "_" + subjectId;
                expectedKeys.add(key);
            });
        });

        currentResults.forEach(function (result) {
            const key = result.student_id + "_" + result.class_subject_id;

            if (resultMap.has(key)) {
                issues.push(
                    "Duplicate result found for " +
                    (studentMap[result.student_id]?.full_name || "Unknown student") +
                    " (" + (subjectNames[result.class_subject_id] || "Unknown subject") + ")."
                );
            } else {
                resultMap.set(key, result);
            }
        });

        expectedKeys.forEach(function (key) {
            if (!resultMap.has(key)) {
                const parts = key.split("_");
                const studentId = parts[0];
                const subjectId = parts.slice(1).join("_");

                const student = studentMap[studentId];
                const studentName = student?.full_name || "Unknown student";
                const subjectName = subjectNames[subjectId] || "Unknown subject";

                issues.push(
                    studentName + " (" + subjectName + "): Result is missing."
                );
            }
        });

        currentResults.forEach(function (result) {
            const student = studentMap[result.student_id];

            const studentName = student?.full_name || "Unknown student";
            const subjectName =
                subjectNames[result.class_subject_id] || "Unknown subject";

            const key = result.student_id + "_" + result.class_subject_id;

            if (!expectedKeys.has(key)) {
                issues.push(
                    studentName + " (" + subjectName +
                    "): Result does not belong to the expected class subjects."
                );
            }

            issues.push(
                ...getScoreProblems(result, studentName, subjectName)
            );
        });

        return issues;
    }

    function renderCompletenessReport() {
        const issueCount = completenessIssues.length;

        if (issueCount === 0) {
            return `
                <div class="message success" style="margin-top:15px; padding:12px;">
                    <strong>Result Completeness Check Passed</strong>
                    <p>All expected student results are present.</p>
                    <p>All four score components are valid and all totals are correct.</p>
                </div>
            `;
        }

        return `
            <div class="message error" style="margin-top:15px; padding:12px;">
                <strong>Result Completeness Check Failed</strong>
                <p>${issueCount} issue(s) were found. Approval is blocked until the issues are corrected.</p>

                <details>
                    <summary>View all identified issues</summary>
                    <ul>
                        ${completenessIssues.map(function (issue) {
                            return `<li>${escapeHTML(issue)}</li>`;
                        }).join("")}
                    </ul>
                </details>
            </div>
        `;
    }

    async function loadApprovalPage(submissionId) {
        if (!submissionId) {
            showMessage("Select a submission from Report Submissions.");
            return;
        }

        currentSubmission = null;
        currentResults = [];
        completenessIssues = [];

        actions.hidden = true;
        details.innerHTML = "";
        resultsTable.innerHTML =
            '<tr><td colspan="8">Loading results...</td></tr>';

        showMessage("Loading submission details...");

        try {
            const { data: submission, error: submissionError } = await db
                .from("result_submissions")
                .select("*")
                .eq("id", submissionId)
                .single();

            if (submissionError || !submission) {
                throw submissionError || new Error("Submission not found.");
            }

            currentSubmission = submission;

            const [classResult, termResult, teacherResult] = await Promise.all([
                db.from("classes")
                    .select("class_name, section")
                    .eq("id", submission.class_id)
                    .single(),

                db.from("academic_terms")
                    .select("academic_year, term")
                    .eq("id", submission.academic_term_id)
                    .single(),

                db.from("profiles")
                    .select("full_name")
                    .eq("id", submission.teacher_id)
                    .single()
            ]);

            if (classResult.error) throw classResult.error;
            if (termResult.error) throw termResult.error;
            if (teacherResult.error) throw teacherResult.error;

            let classSubjectIds = [];
            let subjectNames = {};

            if (submission.submission_type === "primary_class") {
                const { data: classSubjects, error } = await db
                    .from("class_subjects")
                    .select("id, subject_id")
                    .eq("class_id", submission.class_id);

                if (error) throw error;

                classSubjectIds = (classSubjects || []).map(item => item.id);

                const subjectIds = [
                    ...new Set((classSubjects || []).map(item => item.subject_id))
                ];

                if (subjectIds.length) {
                    const { data: subjects, error: subjectError } = await db
                        .from("subjects")
                        .select("id, subject_name")
                        .in("id", subjectIds);

                    if (subjectError) throw subjectError;

                    const subjectMap = {};

                    (subjects || []).forEach(function (item) {
                        subjectMap[item.id] = item.subject_name;
                    });

                    (classSubjects || []).forEach(function (item) {
                        subjectNames[item.id] =
                            subjectMap[item.subject_id] || "Unknown subject";
                    });
                }
            } else {
                classSubjectIds = submission.class_subject_id
                    ? [submission.class_subject_id]
                    : [];

                if (classSubjectIds.length) {
                    const { data: classSubject, error } = await db
                        .from("class_subjects")
                        .select("subject_id")
                        .eq("id", classSubjectIds[0])
                        .single();

                    if (error) throw error;

                    const { data: subject, error: subjectError } = await db
                        .from("subjects")
                        .select("subject_name")
                        .eq("id", classSubject.subject_id)
                        .single();

                    if (subjectError) throw subjectError;

                    subjectNames[classSubjectIds[0]] = subject.subject_name;
                }
            }

            if (!classSubjectIds.length) {
                showMessage("No subjects are assigned to this class.", "error");
                resultsTable.innerHTML =
                    '<tr><td colspan="8">No results found.</td></tr>';
                return;
            }

            const { data: results, error: resultsError } = await db
                .from("student_results")
                .select(`
                    id,
                    student_id,
                    class_subject_id,
                    first_ca,
                    second_ca,
                    note_attendance,
                    examination,
                    total,
                    status
                `)
                .eq("academic_term_id", submission.academic_term_id)
                .in("class_subject_id", classSubjectIds)
                .in("status", ["submitted", "approved"])
                .order("student_id");

            if (resultsError) throw resultsError;

            currentResults = results || [];

            const studentMap = {};

            completenessIssues = await checkCompleteness(
                submission,
                classSubjectIds,
                subjectNames,
                studentMap
            );

            currentResults.sort(function (a, b) {
                const nameA = studentMap[a.student_id]?.full_name || "";
                const nameB = studentMap[b.student_id]?.full_name || "";
                return nameA.localeCompare(nameB);
            });

            if (!currentResults.length) {
                resultsTable.innerHTML =
                    '<tr><td colspan="8">No submitted results found.</td></tr>';
            } else {
                resultsTable.innerHTML = currentResults.map(function (item) {
                    const student = studentMap[item.student_id] || {};
                    const subjectName =
                        subjectNames[item.class_subject_id] || "Unknown subject";

                    const scoreProblems = getScoreProblems(
                        item,
                        student.full_name || "Unknown student",
                        subjectName
                    );

                    const rowStatus = scoreProblems.length
                        ? "Check required"
                        : "Valid";

                    return `
                        <tr>
                            <td>${escapeHTML(student.admission_number || "")}</td>
                            <td>${escapeHTML(student.full_name || "Unknown student")}</td>
                            <td>${escapeHTML(subjectName)}</td>
                            <td>${item.first_ca ?? "Missing"}</td>
                            <td>${item.second_ca ?? "Missing"}</td>
                            <td>${item.note_attendance ?? "Missing"}</td>
                            <td>${item.examination ?? "Missing"}</td>
                            <td>${item.total ?? "Missing"}</td>
                        </tr>
                    `;
                }).join("");
            }

            details.innerHTML = `
                <p><strong>Teacher:</strong> ${escapeHTML(teacherResult.data.full_name)}</p>
                <p><strong>Class:</strong> ${escapeHTML(classResult.data.class_name)}</p>
                <p><strong>Section:</strong> ${escapeHTML(classResult.data.section)}</p>
                <p><strong>Academic Term:</strong>
                    ${escapeHTML(termResult.data.academic_year)}
                    ${escapeHTML(termResult.data.term)}
                </p>
                <p><strong>Submission Type:</strong>
                    ${submission.submission_type === "primary_class"
                        ? "Primary Class"
                        : "Secondary Subject"}
                </p>
                <p><strong>Status:</strong> ${escapeHTML(submission.status)}</p>
                <p><strong>Results Found:</strong> ${currentResults.length}</p>
                ${renderCompletenessReport()}
            `;

            commentInput.value = submission.admin_comment || "";

            if (submission.status === "submitted") {
                actions.hidden = false;
                returnButton.disabled = false;

                if (completenessIssues.length > 0) {
                    approveButton.disabled = true;

                    showMessage(
                        "Approval blocked. Correct the identified result issues or return the submission to the teacher.",
                        "error"
                    );
                } else {
                    approveButton.disabled = false;

                    showMessage(
                        "Completeness check passed. Review the results before approval.",
                        "success"
                    );
                }
            } else {
                actions.hidden = true;

                showMessage(
                    "This submission is not awaiting approval.",
                    "info"
                );
            }

        } catch (error) {
            console.error("Approval page error:", error);

            showMessage(
                error.message || "Unable to load submission details.",
                "error"
            );

            actions.hidden = true;
            resultsTable.innerHTML =
                '<tr><td colspan="8">Unable to complete the approval check.</td></tr>';
        }
    }

    async function reviewSubmission(newStatus) {
        if (!currentSubmission) {
            showMessage("No submission is ready for review.", "error");
            return;
        }

        if (currentSubmission.status !== "submitted") {
            showMessage("This submission has already been reviewed.", "error");
            return;
        }

        if (newStatus === "approved" && completenessIssues.length > 0) {
            showMessage(
                "Approval is blocked because result errors still exist.",
                "error"
            );
            approveButton.disabled = true;
            return;
        }

        const comment = commentInput.value.trim();

        if (newStatus === "returned" && !comment) {
            showMessage(
                "Enter a comment explaining why you are returning these results.",
                "error"
            );
            commentInput.focus();
            return;
        }

        const { data: { user }, error: userError } = await db.auth.getUser();

        if (userError || !user) {
            showMessage("Unable to identify the administrator.", "error");
            return;
        }

        setButtonsDisabled(true);
        showMessage("Processing administrator's decision...");

        const resultIds = currentResults.map(item => item.id);
        const now = new Date().toISOString();

        const resultUpdate = newStatus === "approved"
            ? {
                status: "approved",
                approved_by: user.id,
                approved_at: now
            }
            : {
                status: "returned",
                approved_by: null,
                approved_at: null
            };

        if (resultIds.length > 0) {
            const { error: resultError } = await db
                .from("student_results")
                .update(resultUpdate)
                .in("id", resultIds)
                .eq("status", "submitted");

            if (resultError) {
                console.error(resultError);
                showMessage(resultError.message, "error");
                setButtonsDisabled(false);
                return;
            }
        }

        const { error: submissionError } = await db
            .from("result_submissions")
            .update({
                status: newStatus,
                admin_comment: comment || null,
                reviewed_by: user.id,
                reviewed_at: now
            })
            .eq("id", currentSubmission.id)
            .eq("status", "submitted");

        if (submissionError) {
            console.error(submissionError);

            if (resultIds.length > 0) {
                await db
                    .from("student_results")
                    .update({
                        status: "submitted",
                        approved_by: null,
                        approved_at: null
                    })
                    .in("id", resultIds)
                    .eq("status", newStatus);
            }

            showMessage(submissionError.message, "error");
            setButtonsDisabled(false);
            return;
        }

        showMessage(
            newStatus === "approved"
                ? "Results approved successfully."
                : "Results returned to the teacher successfully.",
            "success"
        );

        actions.hidden = true;

        await loadApprovalPage(currentSubmission.id);

        if (window.loadSubmissionsPage) {
            await window.loadSubmissionsPage();
        }
    }

    approveButton.addEventListener("click", function () {
        if (confirm("Are you sure you want to approve these results?")) {
            reviewSubmission("approved");
        }
    });

    returnButton.addEventListener("click", function () {
        if (confirm("Are you sure you want to return these results to the teacher?")) {
            reviewSubmission("returned");
        }
    });

    window.loadApprovalPage = loadApprovalPage;

})();
