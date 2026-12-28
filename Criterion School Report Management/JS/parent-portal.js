
(function () {

    const db = window.supabaseClient;

    let verifiedStudent = null;
    let availableTerms = [];

    const form = document.getElementById("parentAccessForm");
    const codeInput = document.getElementById("parentAccessCode");
    const verifyButton = document.getElementById("verifyParentCode");
    const message = document.getElementById("parentMessage");
    const reportSection = document.getElementById("studentReport");
    const termSelect = document.getElementById("parentTermSelect");
    const reportContent = document.getElementById("parentReportContent");

    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, character => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        })[character]);
    }

    function formatPosition(position) {
        if (position === null || position === undefined || position === "") {
            return "Not available yet";
        }

        const number = Number(position);

        if (!Number.isFinite(number) || number < 1) {
            return "Not available yet";
        }

        const lastTwoDigits = number % 100;

        if (lastTwoDigits >= 11 && lastTwoDigits <= 13) {
            return number + "th";
        }

        switch (number % 10) {
            case 1:
                return number + "st";
            case 2:
                return number + "nd";
            case 3:
                return number + "rd";
            default:
                return number + "th";
        }
    }

    form.addEventListener("submit", async function (event) {

        event.preventDefault();

        const code = codeInput.value.trim().toUpperCase();

        if (!code) {
            message.textContent = "Please enter your access code.";
            return;
        }

        verifyButton.disabled = true;
        verifyButton.textContent = "Verifying...";
        message.textContent = "Checking access code...";

        reportSection.style.display = "none";

        try {

            const { data, error } = await db.functions.invoke("parent-report", {
                body: {
                    action: "verify",
                    code: code
                }
            });

            if (error) {
                console.error("Parent verification error:", error);
                throw new Error("Unable to verify access code. Please try again.");
            }

            if (!data || !data.success) {
                throw new Error(data?.error || "Invalid access code.");
            }

            verifiedStudent = data.student;
            availableTerms = data.terms || [];

            document.getElementById("parentStudentName").textContent =
                verifiedStudent.full_name || "-";

            document.getElementById("parentAdmissionNumber").textContent =
                verifiedStudent.admission_number || "-";

            const classInfo = verifiedStudent.classes;
            const isSecondary = String(classInfo?.section || "").toLowerCase() === "secondary";
            const reportLogo = document.getElementById("parentReportLogo");
            if (reportLogo) {
                reportLogo.src = isSecondary
                    ? "assets/secondary-school-logo.webp"
                    : "assets/school-logo.png";
                reportLogo.alt = isSecondary
                    ? "Criterion Amazing College Secondary Section Logo"
                    : "Criterion Amazing College Primary Section Logo";
            }

            document.getElementById("parentStudentClass").textContent =
                classInfo?.class_name || "-";

            document.getElementById("parentStudentGender").textContent =
                verifiedStudent.gender || "-";

            termSelect.innerHTML =
                '<option value="">Select Academic Term</option>' +
                availableTerms.map(term => `
                    <option value="${escapeHTML(term.id)}">
                        ${escapeHTML(term.academic_year)} - ${escapeHTML(term.term)}
                    </option>
                `).join("");

            document.getElementById("accessSection").style.display = "none";
            reportSection.style.display = "block";

            if (availableTerms.length > 0) {
                termSelect.value = availableTerms[0].id;
                displaySelectedTerm();
            } else {
                reportContent.innerHTML =
                    "<p>No approved reports are available for this student yet.</p>";
            }

        } catch (error) {

            console.error(error);
            message.textContent = error.message || "Something went wrong.";

        } finally {

            verifyButton.disabled = false;
            verifyButton.textContent = "View Student Report";

        }

    });

    function displaySelectedTerm() {

        const termId = termSelect.value;

        const selectedTerm = availableTerms.find(term =>
            term.id === termId
        );

        if (!selectedTerm) {
            reportContent.innerHTML =
                "<p>Please select an academic term.</p>";
            return;
        }

        const results = selectedTerm.results || [];

        let aggregate = 0;

        const rows = results.map((result, index) => {

            const subjectName =
                result.class_subjects?.subjects?.subject_name || "Unknown subject";

            const total = Number(result.total) || 0;

            aggregate += total;

            return `
                <tr>
                    <td>${index + 1}</td>
                    <td>${escapeHTML(subjectName)}</td>
                    <td>${result.first_ca ?? "-"}</td>
                    <td>${result.second_ca ?? "-"}</td>
                    <td>${result.note_attendance ?? "-"}</td>
                    <td>${result.examination ?? "-"}</td>
                    <td>${total}</td>
                    <td>${escapeHTML(result.subject_teacher_comment || "")}</td>
                </tr>
            `;

        }).join("");

        const average = results.length
            ? (aggregate / results.length).toFixed(2)
            : "0.00";

        const position = formatPosition(selectedTerm.position);

        const comments = selectedTerm.comments || {};

        reportContent.innerHTML = `

            <div class="report-heading">
                <p><strong>Academic Year:</strong>
                    ${escapeHTML(selectedTerm.academic_year)}</p>

                <p><strong>Term:</strong>
                    ${escapeHTML(selectedTerm.term)}</p>
            </div>

            <h3>ACADEMIC PERFORMANCE</h3>

            <div class="report-table-wrapper">
                <table class="report-table">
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

                    <tbody>
                        ${rows || '<tr><td colspan="8">No approved results available.</td></tr>'}
                    </tbody>
                </table>
            </div>

            <h3>PERFORMANCE SUMMARY</h3>

            <p><strong>Total Aggregate:</strong> ${aggregate}</p>
            <p><strong>Average:</strong> ${average}</p>
            <p><strong>Class Position:</strong> ${position}</p>

            <div class="report-comments">

                <h3>REPORT COMMENTS</h3>

                <p>
                    <strong>Class Teacher:</strong>
                    ${escapeHTML(comments.class_teacher_comment || "Not provided")}
                </p>

                <p>
                    <strong>Principal:</strong>
                    ${escapeHTML(comments.principal_comment || "Not provided")}
                </p>

            </div>

        `;

    }

    termSelect.addEventListener("change", displaySelectedTerm);

    document.getElementById("printParentReport").addEventListener("click", function () {
        window.print();
    });

    document.getElementById("parentLogout").addEventListener("click", function () {

        verifiedStudent = null;
        availableTerms = [];

        codeInput.value = "";
        termSelect.innerHTML =
            '<option value="">Select Academic Term</option>';

        reportContent.innerHTML = "";
        reportSection.style.display = "none";

        document.getElementById("accessSection").style.display = "block";

        message.textContent = "You have exited the report.";

    });

})();
