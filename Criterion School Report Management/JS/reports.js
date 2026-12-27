
(function () {

    const db = window.supabaseClient;

    const classSelect = document.getElementById("reportClass");
    const termSelect = document.getElementById("reportTerm");
    const generateButton = document.getElementById("generateReportsButton");
    const publishButton = document.getElementById("publishClassResultsButton");
    const message = document.getElementById("reportsMessage");
    const tableBody = document.getElementById("reportsTableBody");
    const form = document.getElementById("generateReportsForm");

    function showMessage(text, type = "info") {
        message.textContent = text;
        message.className = "message " + type;
    }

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

    window.loadReportsPage = async function () {

        if (!db) {
            showMessage("Database connection not found.", "error");
            return;
        }

        showMessage("Loading classes and academic terms...");

        const [classesResult, termsResult] = await Promise.all([
            db.from("classes")
                .select("id, class_name")
                .order("class_name"),

            db.from("academic_terms")
                .select("id, academic_year, term")
                .order("created_at", { ascending: false })
        ]);

        if (classesResult.error || termsResult.error) {
            showMessage(
                classesResult.error?.message ||
                termsResult.error?.message,
                "error"
            );
            return;
        }

        classSelect.innerHTML = '<option value="">Select Class</option>';

        classesResult.data.forEach(function (item) {
            classSelect.innerHTML += `
                <option value="${item.id}">
                    ${escapeHTML(item.class_name)}
                </option>
            `;
        });

        termSelect.innerHTML = '<option value="">Select Academic Term</option>';

        termsResult.data.forEach(function (item) {
            termSelect.innerHTML += `
                <option value="${item.id}">
                    ${escapeHTML(item.academic_year)} - ${escapeHTML(item.term)}
                </option>
            `;
        });

        tableBody.innerHTML = "";
        publishButton.disabled = true;
        showMessage("Select a class and academic term.");
    };


    async function generateReports() {

        const classId = classSelect.value;
        const termId = termSelect.value;

        tableBody.innerHTML = "";
        window.currentGeneratedReports = null;
        publishButton.disabled = true;

        if (!classId || !termId) {
            showMessage("Please select a class and academic term.", "error");
            return;
        }

        generateButton.disabled = true;
        showMessage("Calculating student aggregates and positions...");

        try {

            const { data: students, error: studentError } = await db
                .from("students")
                .select("id, admission_number, full_name")
                .eq("class_id", classId)
                .eq("status", "active")
                .order("full_name");

            if (studentError) throw studentError;

            if (!students || students.length === 0) {
                showMessage("No active students found in this class.", "error");
                return;
            }

            const { data: classSubjects, error: subjectError } = await db
                .from("class_subjects")
                .select("id")
                .eq("class_id", classId);

            if (subjectError) throw subjectError;

            if (!classSubjects || classSubjects.length === 0) {
                showMessage("No subjects are assigned to this class.", "error");
                return;
            }

            const subjectIds = classSubjects.map(function (item) {
                return item.id;
            });

            const { data: results, error: resultError } = await db
                .from("student_results")
                .select(`
                    student_id,
                    class_subject_id,
                    total,
                    status
                `)
                .eq("academic_term_id", termId)
                .in("class_subject_id", subjectIds)
                .eq("status", "approved");

            if (resultError) throw resultError;

            const resultMap = new Map();

            (results || []).forEach(function (result) {
                const key = result.student_id + "_" + result.class_subject_id;
                resultMap.set(key, Number(result.total) || 0);
            });

            const missing = [];

            students.forEach(function (student) {
                classSubjects.forEach(function (subject) {
                    const key = student.id + "_" + subject.id;

                    if (!resultMap.has(key)) {
                        missing.push({
                            student: student.full_name,
                            subjectId: subject.id
                        });
                    }
                });
            });

            if (missing.length > 0) {
                showMessage(
                    missing.length +
                    " result(s) are missing or not yet approved. " +
                    "Complete all student results and approvals before generating reports.",
                    "error"
                );
                return;
            }

            const reportData = students.map(function (student) {

                let aggregate = 0;

                classSubjects.forEach(function (subject) {
                    const key = student.id + "_" + subject.id;
                    aggregate += resultMap.get(key);
                });

                const average = aggregate / classSubjects.length;

                return {
                    id: student.id,
                    admissionNumber: student.admission_number,
                    fullName: student.full_name,
                    aggregate: aggregate,
                    average: Number(average.toFixed(2))
                };
            });

            reportData.sort(function (a, b) {
                if (b.aggregate !== a.aggregate) {
                    return b.aggregate - a.aggregate;
                }

                return a.fullName.localeCompare(b.fullName);
            });

            let previousAggregate = null;
            let currentPosition = 0;

            reportData.forEach(function (student, index) {

                if (student.aggregate !== previousAggregate) {
                    currentPosition = index + 1;
                    previousAggregate = student.aggregate;
                }

                student.position = currentPosition;
            });

            window.currentGeneratedReports = reportData;

            tableBody.innerHTML = reportData.map(function (student, index) {
                return `
                    <tr>
                        <td>${index + 1}</td>
                        <td>${escapeHTML(student.admissionNumber)}</td>
                        <td>${escapeHTML(student.fullName)}</td>
                        <td>${student.aggregate}</td>
                        <td>${student.average.toFixed(2)}</td>
                        <td>${student.position}</td>
                        <td>
                            <button
                                type="button"
                                class="view-student-report"
                                data-student-id="${student.id}"
                            >
                                View Report
                            </button>
                        </td>
                    </tr>
                `;
            }).join("");

            publishButton.disabled = false;
            showMessage(
                "Reports generated successfully for " +
                reportData.length + " students. Review the summary, then publish when you are ready.",
                "success"
            );

        } catch (error) {
            console.error("Report generation error:", error);
            showMessage(error.message || "Unable to generate reports.", "error");

        } finally {
            generateButton.disabled = false;
        }
    }

    window.viewStudentReport = async function (studentId) {

        const reportContainer = document.getElementById("studentReportContainer");
        const reportContent = document.getElementById("studentReportContent");

        const classId = classSelect.value;
        const termId = termSelect.value;

        if (!classId || !termId) {
            showMessage("Select a class and academic term first.", "error");
            return;
        }

        reportContent.innerHTML = "Loading student report...";
        reportContainer.hidden = false;

        try {

            const { data: student, error: studentError } = await db
                .from("students")
                .select("id, admission_number, full_name, gender, class_id")
                .eq("id", studentId)
                .single();

            if (studentError) throw studentError;

            const { data: classInfo, error: classError } = await db
                .from("classes")
                .select("class_name")
                .eq("id", classId)
                .single();

            if (classError) throw classError;

            const { data: termInfo, error: termError } = await db
                .from("academic_terms")
                .select("academic_year, term")
                .eq("id", termId)
                .single();

            if (termError) throw termError;

            const { data: classSubjects, error: subjectsError } = await db
                .from("class_subjects")
                .select("id, subject_id")
                .eq("class_id", classId);

            if (subjectsError) throw subjectsError;

            const subjectIds = classSubjects.map(item => item.subject_id);

            const { data: subjects, error: subjectNamesError } = await db
                .from("subjects")
                .select("id, subject_name")
                .in("id", subjectIds);

            if (subjectNamesError) throw subjectNamesError;

            const subjectMap = new Map(
                subjects.map(item => [item.id, item.subject_name])
            );

            const classSubjectIds = classSubjects.map(item => item.id);

            const { data: results, error: resultsError } = await db
                .from("student_results")
                .select(`
                    class_subject_id,
                    first_ca,
                    second_ca,
                    note_attendance,
                    examination,
                    total,
                    subject_teacher_comment
                `)
                .eq("student_id", studentId)
                .eq("academic_term_id", termId)
                .eq("status", "approved")
                .in("class_subject_id", classSubjectIds);

            if (resultsError) throw resultsError;

            const resultMap = new Map(
                results.map(item => [item.class_subject_id, item])
            );

            const { data: comments, error: commentsError } = await db
                .from("report_comments")
                .select("class_teacher_comment, principal_comment")
                .eq("student_id", studentId)
                .eq("academic_term_id", termId)
                .maybeSingle();

            if (commentsError) throw commentsError;

            let aggregate = 0;

            const subjectRows = classSubjects.map(function (item, index) {

                const result = resultMap.get(item.id);

                const total = result ? Number(result.total) : 0;
                aggregate += total;

                return `
                    <tr>
                        <td>${index + 1}</td>
                        <td>${escapeHTML(subjectMap.get(item.subject_id) || "Unknown subject")}</td>
                        <td>${result ? result.first_ca : "-"}</td>
                        <td>${result ? result.second_ca : "-"}</td>
                        <td>${result ? result.note_attendance : "-"}</td>
                        <td>${result ? result.examination : "-"}</td>
                        <td>${result ? total : "-"}</td>
                        <td>${escapeHTML(result?.subject_teacher_comment || "")}</td>
                    </tr>
                `;
            }).join("");

            const average = classSubjects.length
                ? (aggregate / classSubjects.length).toFixed(2)
                : "0.00";

            const studentRanking = (window.currentGeneratedReports || [])
                .find(item => item.id === studentId);

            const position = studentRanking
                ? studentRanking.position
                : "Not available";

            reportContent.innerHTML = `
                <div class="student-report-sheet">

                    <div class="report-header">
                        <img
                            src="assets/school-logo.png"
                            alt="Criterion Amazing College Logo"
                            style="width: 85px; height: 85px; object-fit: contain; display: block; margin: 0 auto 10px;"
                        >
                        <h2>CRITERION AMAZING COLLEGE</h2>
                        <h3>STUDENT ACADEMIC REPORT</h3>
                    </div>

                    <hr>

                    <p><strong>Student Name:</strong> ${escapeHTML(student.full_name)}</p>
                    <p><strong>Admission Number:</strong> ${escapeHTML(student.admission_number)}</p>
                    <p><strong>Gender:</strong> ${escapeHTML(student.gender || "-")}</p>
                    <p><strong>Class:</strong> ${escapeHTML(classInfo.class_name)}</p>
                    <p><strong>Academic Year:</strong> ${escapeHTML(termInfo.academic_year)}</p>
                    <p><strong>Term:</strong> ${escapeHTML(termInfo.term)}</p>

                    <h3>ACADEMIC PERFORMANCE</h3>

                    <div class="table-container">
                        <table>
                            <thead>
                                <tr>
                                    <th>S/N</th>
                                    <th>Subject</th>
                                    <th>CA 1</th>
                                    <th>CA 2</th>
                                    <th>Note & Attendance</th>
                                    <th>Exam</th>
                                    <th>Total</th>
                                    <th>Teacher's Comment</th>
                                </tr>
                            </thead>
                            <tbody>${subjectRows}</tbody>
                        </table>
                    </div>

                    <h3>PERFORMANCE SUMMARY</h3>
                    <p><strong>Total Aggregate:</strong> ${aggregate}</p>
                    <p><strong>Average:</strong> ${average}</p>
                    <p><strong>Class Position:</strong> ${position}</p>

                    <h3>COMMENTS</h3>
                    <p><strong>Class Teacher:</strong> ${escapeHTML(comments?.class_teacher_comment || "Not provided")}</p>
                    <p><strong>Principal:</strong> ${escapeHTML(comments?.principal_comment || "Not provided")}</p>

                    <div class="report-signatures">
                        <div class="signature-box">
                            <div class="signature-line"></div>
                            <strong>Class Teacher's Signature</strong>
                            <p>Date: __________________</p>
                        </div>

                        <div class="signature-box">
                            <div class="signature-line"></div>
                            <strong>Principal's Signature</strong>
                            <p>Date: __________________</p>
                        </div>
                    </div>

                    <button type="button" onclick="window.print()">Print Report</button>

                </div>
            `;

            reportContainer.scrollIntoView({ behavior: "smooth" });

            showMessage("Student report loaded successfully.", "success");

        } catch (error) {
            console.error("Individual report error:", error);
            reportContent.innerHTML = "";
            showMessage(error.message || "Unable to load student report.", "error");
        }
    };

    classSelect.addEventListener("change", function () {
        publishButton.disabled = true;
        tableBody.innerHTML = "";
        showMessage("Generate reports for the selected class and term before publishing.");
    });

    termSelect.addEventListener("change", function () {
        publishButton.disabled = true;
        tableBody.innerHTML = "";
        showMessage("Generate reports for the selected class and term before publishing.");
    });

    if (publishButton) {
        publishButton.addEventListener("click", async function () {
            const classId = classSelect.value;
            const termId = termSelect.value;
            const classLabel = classSelect.options[classSelect.selectedIndex]?.text || "selected class";
            const termLabel = termSelect.options[termSelect.selectedIndex]?.text || "selected term";

            if (!classId || !termId || !window.currentGeneratedReports?.length) {
                showMessage("Generate complete reports before publishing.", "error");
                publishButton.disabled = true;
                return;
            }

            const confirmed = window.confirm(
                "Publish approved reports for " + classLabel + " (" + termLabel + ")?\n\n" +
                "Parents with valid email addresses will receive an email containing their child's access code. This action makes the reports visible in the Parent Portal."
            );
            if (!confirmed) return;

            publishButton.disabled = true;
            publishButton.textContent = "Publishing and sending emails...";
            showMessage("Publishing class results and processing parent notifications...");

            try {
                const { data, error } = await db.functions.invoke("publish-class-results", {
                    body: { class_id: classId, academic_term_id: termId }
                });

                if (error) {
                    const detail = data?.error || error.message || "Publication failed.";
                    throw new Error(detail);
                }
                if (!data?.success || !data?.published) {
                    throw new Error(data?.error || "Publication could not be completed.");
                }

                const summary = "Published " + data.class_name + " for " + data.term + " (" + data.academic_year + "). " +
                    data.emails_sent + " parent email(s) sent, " + data.emails_failed + " notification(s) not sent. " +
                    data.missing_parent_email + " student(s) have no valid parent email.";
                showMessage(summary, data.emails_failed ? "info" : "success");
            } catch (error) {
                console.error("Class publication error:", error);
                showMessage(error.message || "Unable to publish class results.", "error");
                publishButton.disabled = false;
            } finally {
                publishButton.textContent = "Publish Results & Notify Parents";
            }
        });
    }

    if (form) {
        form.addEventListener("submit", function (event) {
            event.preventDefault();
            generateReports();
        });
    }

})();

document.addEventListener("click", function (event) {
    const button = event.target.closest(".view-student-report");

    if (!button) return;

    const studentId = button.dataset.studentId;

    if (!studentId) return;

    window.viewStudentReport(studentId);
});
