
(function () {
    const db = window.supabaseClient;

    const message = document.getElementById("submissionsMessage");
    const tableBody = document.getElementById("submissionsTableBody");

    function showMessage(text, type = "info") {
        if (!message) return;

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

    async function loadSubmissionsPage() {
        if (!tableBody) return;

        tableBody.innerHTML =
            '<tr><td colspan="7">Loading submissions...</td></tr>';

        showMessage("");

        const { data: submissions, error } = await db
            .from("result_submissions")
            .select("*")
            .order("submitted_at", { ascending: false });

        if (error) {
            console.error(error);
            tableBody.innerHTML =
                '<tr><td colspan="7">Unable to load submissions.</td></tr>';
            showMessage(error.message, "error");
            return;
        }

        if (!submissions || submissions.length === 0) {
            tableBody.innerHTML =
                '<tr><td colspan="7">No report submissions found.</td></tr>';
            showMessage("There are no report submissions yet.");
            return;
        }

        const teacherIds = [...new Set(submissions.map(item => item.teacher_id).filter(Boolean))];
        const classIds = [...new Set(submissions.map(item => item.class_id).filter(Boolean))];
        const termIds = [...new Set(submissions.map(item => item.academic_term_id).filter(Boolean))];

        const [teachersResult, classesResult, termsResult] = await Promise.all([
            teacherIds.length
                ? db.from("profiles").select("id, full_name").in("id", teacherIds)
                : Promise.resolve({ data: [], error: null }),

            classIds.length
                ? db.from("classes").select("id, class_name").in("id", classIds)
                : Promise.resolve({ data: [], error: null }),

            termIds.length
                ? db.from("academic_terms").select("id, academic_year, term_name").in("id", termIds)
                : Promise.resolve({ data: [], error: null })
        ]);

        if (teachersResult.error || classesResult.error || termsResult.error) {
            console.error(
                teachersResult.error,
                classesResult.error,
                termsResult.error
            );
            showMessage("Some submission details could not be loaded.", "error");
        }

        const teachers = Object.fromEntries(
            (teachersResult.data || []).map(item => [item.id, item.full_name])
        );

        const classes = Object.fromEntries(
            (classesResult.data || []).map(item => [item.id, item.class_name])
        );

        const terms = Object.fromEntries(
            (termsResult.data || []).map(item => [
                item.id,
                `${item.academic_year || ""} ${item.term_name || ""}`.trim()
            ])
        );

        tableBody.innerHTML = submissions.map(item => {
            const teacher = teachers[item.teacher_id] || "Unknown teacher";
            const className = classes[item.class_id] || "Unknown class";
            const term = terms[item.academic_term_id] || "Unknown term";

            const type = item.submission_type === "primary_class"
                ? "Primary Class"
                : "Secondary Subject";

            const date = item.submitted_at
                ? new Date(item.submitted_at).toLocaleString()
                : "Not submitted";

            const status = item.status || "Unknown";

            return `
                <tr>
                    <td>${escapeHTML(teacher)}</td>
                    <td>${escapeHTML(className)}</td>
                    <td>${escapeHTML(type)}</td>
                    <td>${escapeHTML(term)}</td>
                    <td>${escapeHTML(status)}</td>
                    <td>${escapeHTML(date)}</td>
                    <td>
                        <button
                            type="button"
                            class="btn btn-primary"
                            data-review-submission="${escapeHTML(item.id)}">
                            Review
                        </button>
                    </td>
                </tr>
            `;
        }).join("");

        showMessage(`${submissions.length} submission(s) found.`);
    }

    window.loadSubmissionsPage = loadSubmissionsPage;

    document.addEventListener("click", function(event) {
  const link = event.target.closest('[data-page-link="submissions"]');
  
  if (link) {
    setTimeout(loadSubmissionsPage, 100);
    return;
  }
  
  const reviewButton = event.target.closest("[data-review-submission]");
  
  if (reviewButton) {
    const submissionId = reviewButton.dataset.reviewSubmission;
    
    window.selectedReportSubmissionId = submissionId;
    
    window.showReportPage("approvals");
    
    setTimeout(function() {
      if (window.loadApprovalPage) {
        window.loadApprovalPage(submissionId);
      }
    }, 150);
  }
});
})();
