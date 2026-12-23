
(function () {
    const db = window.supabaseClient;

    const SECTION_ORDER = ["Nursery", "Primary", "Secondary"];
    const SUBMISSION_STATUSES = [
        "pending",
        "submitted",
        "approved",
        "returned"
    ];

    function getElement(id) {
        return document.getElementById(id);
    }

    function addDashboardStyles() {
        if (getElement("dashboardAnalyticsStyles")) return;

        const style = document.createElement("style");
        style.id = "dashboardAnalyticsStyles";

        style.textContent = `
            .dashboard-analytics {
                display: grid;
                grid-template-columns: repeat(2, minmax(0, 1fr));
                gap: 20px;
                margin: 25px 0;
            }

            .analytics-panel {
                background: #fff;
                border-radius: 12px;
                padding: 20px;
                box-shadow: 0 3px 12px rgba(0,0,0,.05);
                min-width: 0;
            }

            .analytics-panel h2 {
                font-size: 17px;
                color: #06451f;
                margin: 0 0 18px;
            }

            .analytics-grid {
                display: grid;
                grid-template-columns: repeat(2, minmax(0, 1fr));
                gap: 12px;
            }

            .analytics-stat {
                background: #f3f8f4;
                border-radius: 9px;
                padding: 15px;
            }

            .analytics-stat span {
                display: block;
                color: #647067;
                font-size: 12px;
                margin-bottom: 7px;
            }

            .analytics-stat strong {
                display: block;
                color: #06451f;
                font-size: 25px;
            }

            .analytics-list {
                display: flex;
                flex-direction: column;
                gap: 13px;
            }

            .analytics-list-item {
                display: flex;
                justify-content: space-between;
                align-items: center;
                gap: 12px;
                border-bottom: 1px solid #edf0ed;
                padding-bottom: 10px;
                font-size: 13px;
            }

            .analytics-list-item:last-child {
                border-bottom: none;
                padding-bottom: 0;
            }

            .analytics-list-item strong {
                color: #06451f;
                font-size: 15px;
            }

            .analytics-notice {
                background: #fff6df;
                color: #805b00;
                border-radius: 8px;
                padding: 12px;
                font-size: 12px;
                line-height: 1.6;
                margin-top: 15px;
            }

            .analytics-term {
                background: #f3f8f4;
                padding: 12px;
                border-radius: 8px;
                margin-bottom: 10px;
                font-size: 13px;
            }

            .analytics-term strong {
                display: block;
                color: #06451f;
                margin-bottom: 5px;
            }

            .analytics-error {
                color: #a33;
                font-size: 12px;
            }

            .completion-monitor {
                display: flex;
                flex-direction: column;
                gap: 12px;
            }

            .completion-class {
                border: 1px solid #e7eee8;
                border-radius: 9px;
                padding: 13px;
                display: flex;
                flex-direction: column;
                gap: 9px;
            }

            .completion-class-heading {
                display: flex;
                justify-content: space-between;
                align-items: center;
                gap: 10px;
                flex-wrap: wrap;
            }

            .completion-class-heading strong {
                color: #06451f;
                font-size: 14px;
            }

            .completion-section {
                color: #647067;
                font-size: 11px;
                margin-left: 5px;
            }

            .completion-status {
                border-radius: 20px;
                padding: 5px 9px;
                font-size: 11px;
                font-weight: 600;
                background: #fff3d6;
                color: #805b00;
            }

            .completion-status.ready {
                background: #e4f4e8;
                color: #176331;
            }

            .completion-status.na {
                background: #edf0ed;
                color: #5f6861;
            }

            .completion-details {
                display: flex;
                flex-wrap: wrap;
                gap: 8px 18px;
                color: #647067;
                font-size: 12px;
            }

            .completion-progress {
                height: 7px;
                background: #edf1ed;
                border-radius: 10px;
                overflow: hidden;
            }

            .completion-progress-fill {
                height: 100%;
                width: 0;
                background: #168044;
                border-radius: 10px;
            }

            .completion-empty, .completion-error {
                color: #647067;
                font-size: 13px;
                line-height: 1.6;
            }

            .completion-error {
                color: #a33;
            }

            @media (max-width: 768px) {
                .dashboard-analytics {
                    grid-template-columns: 1fr;
                }
            }
        `;

        document.head.appendChild(style);
    }

    function createAnalyticsLayout() {
        let container = getElement("dashboardAnalytics");

        if (container) return container;

        const cards = document.querySelector(".dashboard-cards");

        if (!cards) return null;

        container = document.createElement("section");
        container.id = "dashboardAnalytics";
        container.className = "dashboard-analytics";

        container.innerHTML = `
            <div class="analytics-panel">
                <h2>Staff Overview</h2>
                <div class="analytics-grid">
                    <div class="analytics-stat">
                        <span>Teachers</span>
                        <strong id="analyticsTeachers">—</strong>
                    </div>
                    <div class="analytics-stat">
                        <span>Administrators</span>
                        <strong id="analyticsAdmins">—</strong>
                    </div>
                </div>
            </div>

            <div class="analytics-panel">
                <h2>Result Submission Overview</h2>
                <div class="analytics-grid">
                    <div class="analytics-stat">
                        <span>Pending</span>
                        <strong id="analyticsPending">—</strong>
                    </div>
                    <div class="analytics-stat">
                        <span>Submitted</span>
                        <strong id="analyticsSubmitted">—</strong>
                    </div>
                    <div class="analytics-stat">
                        <span>Approved</span>
                        <strong id="analyticsApproved">—</strong>
                    </div>
                    <div class="analytics-stat">
                        <span>Returned</span>
                        <strong id="analyticsReturned">—</strong>
                    </div>
                </div>
            </div>

            <div class="analytics-panel">
                <h2>Student Distribution</h2>
                <div id="analyticsStudentSections" class="analytics-list">
                    Loading student statistics...
                </div>
            </div>

            <div class="analytics-panel">
                <h2>Class Distribution</h2>
                <div id="analyticsClassSections" class="analytics-list">
                    Loading class statistics...
                </div>
            </div>

            <div class="analytics-panel">
                <h2>Active Academic Terms</h2>
                <div id="analyticsActiveTerms">
                    Loading academic terms...
                </div>
            </div>

            <div class="analytics-panel" style="grid-column: 1 / -1;">
                <h2>Result Completion Monitor</h2>
                <p style="font-size:12px;color:#647067;margin:-8px 0 16px;line-height:1.6;">
                    A subject is complete only when every active student in the class has an approved result.
                </p>
                <div id="analyticsCompletionMonitor" class="completion-monitor">
                    Loading class result progress...
                </div>
            </div>
        `;

        const bottom = document.querySelector(".admin-dashboard-bottom");

        if (bottom) {
            bottom.parentNode.insertBefore(container, bottom);
        } else {
            cards.parentNode.insertBefore(container, cards.nextSibling);
        }

        return container;
    }

    function setText(id, value) {
        const element = getElement(id);
        if (element) element.textContent = value;
    }

    function showList(containerId, items, emptyMessage) {
        const container = getElement(containerId);
        if (!container) return;

        container.replaceChildren();

        if (!items.length) {
            container.textContent = emptyMessage;
            return;
        }

        items.forEach(function (item) {
            const row = document.createElement("div");
            row.className = "analytics-list-item";

            const label = document.createElement("span");
            label.textContent = item.label;

            const value = document.createElement("strong");
            value.textContent = item.value;

            row.appendChild(label);
            row.appendChild(value);
            container.appendChild(row);
        });
    }

    async function loadBasicCounts() {
        const pairs = [
            ["academic_terms", "termsCount"],
            ["students", "studentsCount"],
            ["classes", "classesCount"],
            ["subjects", "subjectsCount"]
        ];

        for (const [table, elementId] of pairs) {
            const { count, error } = await db
                .from(table)
                .select("*", { count: "exact", head: true });

            if (error) {
                console.error("Dashboard count error:", table, error);
                continue;
            }

            setText(elementId, count ?? 0);
        }
    }

    async function loadStaffStatistics() {
        const { data, error } = await db
            .from("profiles")
            .select("role");

        if (error) {
            console.error("Staff statistics error:", error);
            return;
        }

        const teachers = data.filter(
            item => item.role === "class_teacher"
        ).length;

        const admins = data.filter(
            item => item.role === "admin"
        ).length;

        setText("analyticsTeachers", teachers);
        setText("analyticsAdmins", admins);
    }

    async function loadSubmissionStatistics() {
        const { data, error } = await db
            .from("result_submissions")
            .select("status");

        if (error) {
            console.error("Submission statistics error:", error);
            return;
        }

        const counts = {};

        SUBMISSION_STATUSES.forEach(function (status) {
            counts[status] = 0;
        });

        data.forEach(function (item) {
            const status = (item.status || "").toLowerCase();

            if (Object.prototype.hasOwnProperty.call(counts, status)) {
                counts[status]++;
            }
        });

        setText("analyticsPending", counts.pending);
        setText("analyticsSubmitted", counts.submitted);
        setText("analyticsApproved", counts.approved);
        setText("analyticsReturned", counts.returned);
    }

    async function loadSectionStatistics() {
        const [studentResponse, classResponse] = await Promise.all([
            db.from("students").select("id, class_id, status"),
            db.from("classes").select("id, section")
        ]);

        if (studentResponse.error) {
            console.error("Student section error:", studentResponse.error);
            getElement("analyticsStudentSections").textContent =
                "Unable to load student statistics.";
            return;
        }

        if (classResponse.error) {
            console.error("Class section error:", classResponse.error);
            getElement("analyticsClassSections").textContent =
                "Unable to load class statistics.";
            return;
        }

        const classSections = {};

        classResponse.data.forEach(function (item) {
            classSections[item.id] = item.section;
        });

        const studentCounts = {
            Nursery: 0,
            Primary: 0,
            Secondary: 0
        };

        const classCounts = {
            Nursery: 0,
            Primary: 0,
            Secondary: 0
        };

        classResponse.data.forEach(function (item) {
            if (classCounts[item.section] !== undefined) {
                classCounts[item.section]++;
            }
        });

        studentResponse.data.forEach(function (student) {
            if (student.status !== "active") return;

            const section = classSections[student.class_id];

            if (studentCounts[section] !== undefined) {
                studentCounts[section]++;
            }
        });

        showList(
            "analyticsStudentSections",
            SECTION_ORDER.map(section => ({
                label: section,
                value: studentCounts[section]
            })),
            "No student records found."
        );

        showList(
            "analyticsClassSections",
            SECTION_ORDER.map(section => ({
                label: section,
                value: classCounts[section]
            })),
            "No classes found."
        );
    }

    async function loadActiveTerms() {
        const container = getElement("analyticsActiveTerms");

        const { data, error } = await db
            .from("academic_terms")
            .select("academic_year, term, start_date, end_date")
            .eq("status", "active")
            .order("start_date", { ascending: false });

        if (error) {
            console.error("Active terms error:", error);
            container.textContent = "Unable to load academic terms.";
            return;
        }

        container.replaceChildren();

        if (!data || data.length === 0) {
            container.textContent = "There is no active academic term.";
            return;
        }

        data.forEach(function (term) {
            const item = document.createElement("div");
            item.className = "analytics-term";

            const name = document.createElement("strong");
            name.textContent = term.academic_year + " · " + term.term;

            const dates = document.createElement("span");
            dates.textContent =
                (term.start_date || "Start date not set") +
                " to " +
                (term.end_date || "End date not set");

            item.appendChild(name);
            item.appendChild(dates);
            container.appendChild(item);
        });

        if (data.length > 1) {
            const notice = document.createElement("div");
            notice.className = "analytics-notice";
            notice.textContent =
                data.length +
                " academic terms are marked active. Review Academic Terms and confirm which term should remain active.";

            container.appendChild(notice);
        }
    }

    async function loadResultCompletionMonitor() {
        const container = getElement("analyticsCompletionMonitor");
        if (!container) return;

        container.textContent = "Loading class result progress...";

        try {
            const [
                termResponse,
                classResponse,
                subjectResponse,
                studentResponse
            ] = await Promise.all([
                db.from("academic_terms")
                    .select("id, academic_year, term")
                    .eq("status", "active"),

                db.from("classes")
                    .select("id, class_name, section")
                    .order("section", { ascending: true })
                    .order("class_name", { ascending: true }),

                db.from("class_subjects")
                    .select("id, class_id, subject_id"),

                db.from("students")
                    .select("id, class_id")
                    .eq("status", "active")
            ]);

            if (termResponse.error) throw termResponse.error;
            if (classResponse.error) throw classResponse.error;
            if (subjectResponse.error) throw subjectResponse.error;
            if (studentResponse.error) throw studentResponse.error;

            if (!termResponse.data || termResponse.data.length === 0) {
                container.textContent =
                    "No active academic term. Open an academic term to view result progress.";
                return;
            }

            if (termResponse.data.length > 1) {
                container.textContent =
                    "More than one academic term is active. Close the extra term before checking report readiness.";
                return;
            }

            const activeTerm = termResponse.data[0];

            const approvedResultRows = [];
            const pageSize = 1000;
            let resultOffset = 0;

            while (true) {
                const resultResponse = await db
                    .from("student_results")
                    .select("student_id, class_subject_id")
                    .eq("academic_term_id", activeTerm.id)
                    .eq("status", "approved")
                    .range(resultOffset, resultOffset + pageSize - 1);

                if (resultResponse.error) throw resultResponse.error;

                approvedResultRows.push(...(resultResponse.data || []));

                if (!resultResponse.data || resultResponse.data.length < pageSize) {
                    break;
                }

                resultOffset += pageSize;
            }

            const subjectsByClass = new Map();

            subjectResponse.data.forEach(function (item) {
                if (!subjectsByClass.has(item.class_id)) {
                    subjectsByClass.set(item.class_id, []);
                }

                subjectsByClass.get(item.class_id).push(item);
            });

            const studentsByClass = new Map();

            studentResponse.data.forEach(function (item) {
                if (!studentsByClass.has(item.class_id)) {
                    studentsByClass.set(item.class_id, []);
                }

                studentsByClass.get(item.class_id).push(item);
            });

            const approvedPairs = new Set(
                approvedResultRows.map(function (item) {
                    return item.student_id + "|" + item.class_subject_id;
                })
            );

            const subjectIds = [...new Set(
                subjectResponse.data
                    .map(item => item.subject_id)
                    .filter(Boolean)
            )];

            let subjectNames = new Map();

            if (subjectIds.length) {
                const namesResponse = await db
                    .from("subjects")
                    .select("id, subject_name")
                    .in("id", subjectIds);

                if (namesResponse.error) throw namesResponse.error;

                subjectNames = new Map(
                    (namesResponse.data || []).map(
                        item => [item.id, item.subject_name]
                    )
                );
            }

            container.replaceChildren();

            const termLabel = document.createElement("p");
            termLabel.className = "completion-empty";
            termLabel.textContent =
                "Academic term: " +
                activeTerm.academic_year +
                " " +
                activeTerm.term;

            container.appendChild(termLabel);

            if (!classResponse.data || classResponse.data.length === 0) {
                const empty = document.createElement("p");
                empty.className = "completion-empty";
                empty.textContent = "No classes have been created.";
                container.appendChild(empty);
                return;
            }

            classResponse.data.forEach(function (schoolClass) {
                const classSubjects =
                    subjectsByClass.get(schoolClass.id) || [];

                const classStudents =
                    studentsByClass.get(schoolClass.id) || [];

                const activeStudentCount = classStudents.length;
                const requiredSubjectCount = classSubjects.length;

                let completedSubjects = 0;

                classSubjects.forEach(function (classSubject) {
                    const subjectComplete =
                        activeStudentCount > 0 &&
                        classStudents.every(function (student) {
                            return approvedPairs.has(
                                student.id + "|" + classSubject.id
                            );
                        });

                    if (subjectComplete) completedSubjects++;
                });

                const hasRequirements =
                    activeStudentCount > 0 &&
                    requiredSubjectCount > 0;

                const isReady =
                    hasRequirements &&
                    completedSubjects === requiredSubjectCount;

                const percentage = requiredSubjectCount > 0
                    ? Math.round(
                        (completedSubjects / requiredSubjectCount) * 100
                    )
                    : 0;

                const card = document.createElement("div");
                card.className = "completion-class";

                const heading = document.createElement("div");
                heading.className = "completion-class-heading";

                const name = document.createElement("div");

                const nameStrong = document.createElement("strong");
                nameStrong.textContent = schoolClass.class_name;

                const section = document.createElement("span");
                section.className = "completion-section";
                section.textContent = schoolClass.section;

                name.appendChild(nameStrong);
                name.appendChild(section);

                const status = document.createElement("span");
                status.className =
                    "completion-status" +
                    (isReady ? " ready" : (!hasRequirements ? " na" : ""));

                status.textContent = isReady
                    ? "Ready for reports"
                    : (!hasRequirements ? "Not assessable" : "In progress");

                heading.appendChild(name);
                heading.appendChild(status);

                const details = document.createElement("div");
                details.className = "completion-details";

                const studentsText = document.createElement("span");
                studentsText.textContent =
                    "Active students: " + activeStudentCount;

                const subjectsText = document.createElement("span");
                subjectsText.textContent =
                    "Subjects fully approved: " +
                    completedSubjects +
                    " / " +
                    requiredSubjectCount;

                details.appendChild(studentsText);
                details.appendChild(subjectsText);

                if (requiredSubjectCount > 0 && activeStudentCount > 0) {
                    const progress = document.createElement("div");
                    progress.className = "completion-progress";

                    const fill = document.createElement("div");
                    fill.className = "completion-progress-fill";
                    fill.style.width = percentage + "%";

                    progress.appendChild(fill);

                    card.appendChild(heading);
                    card.appendChild(details);
                    card.appendChild(progress);
                } else {
                    card.appendChild(heading);
                    card.appendChild(details);
                }

                if (
                    requiredSubjectCount > 0 &&
                    activeStudentCount > 0 &&
                    !isReady
                ) {
                    const missing = document.createElement("div");
                    missing.className = "completion-empty";

                    const incompleteNames = classSubjects
                        .filter(function (classSubject) {
                            return !classStudents.every(function (student) {
                                return approvedPairs.has(
                                    student.id + "|" + classSubject.id
                                );
                            });
                        })
                        .map(function (classSubject) {
                            return subjectNames.get(classSubject.subject_id) ||
                                "Unnamed subject";
                        });

                    missing.textContent =
                        "Incomplete subjects: " + incompleteNames.join(", ");

                    card.appendChild(missing);
                }

                container.appendChild(card);
            });

        } catch (error) {
            console.error("Result completion monitor error:", error);

            container.textContent =
                "Unable to load result completion. Check the browser console for details.";

            container.className =
                "completion-monitor completion-error";
        }
    }

    async function loadRecentActivities() {
        const container = getElement("recentActivitiesList");

        if (!container) return;

        const { data: submissions, error } = await db
            .from("result_submissions")
            .select(
                "id, class_id, teacher_id, status, created_at, submitted_at"
            )
            .order("created_at", { ascending: false })
            .limit(5);

        container.replaceChildren();

        if (error) {
            container.textContent = "Unable to load recent activities.";
            console.error("Activity loading error:", error);
            return;
        }

        if (!submissions || submissions.length === 0) {
            container.textContent =
                "No recent activities yet. Activities will appear here as results are processed.";
            return;
        }

        const classIds = [...new Set(
            submissions.map(item => item.class_id).filter(Boolean)
        )];

        const teacherIds = [...new Set(
            submissions.map(item => item.teacher_id).filter(Boolean)
        )];

        const [classResponse, teacherResponse] = await Promise.all([
            classIds.length
                ? db.from("classes")
                    .select("id, class_name")
                    .in("id", classIds)
                : Promise.resolve({ data: [] }),

            teacherIds.length
                ? db.from("profiles")
                    .select("id, full_name")
                    .in("id", teacherIds)
                : Promise.resolve({ data: [] })
        ]);

        const classMap = new Map(
            (classResponse.data || []).map(
                item => [item.id, item.class_name]
            )
        );

        const teacherMap = new Map(
            (teacherResponse.data || []).map(
                item => [item.id, item.full_name]
            )
        );

        submissions.forEach(function (item) {
            const row = document.createElement("div");
            row.className = "activity-item";

            const icon = document.createElement("span");
            icon.className = "activity-icon";

            const body = document.createElement("div");
            body.className = "activity-body";

            const heading = document.createElement("strong");
            const detail = document.createElement("small");

            const className =
                classMap.get(item.class_id) || "School class";

            const teacherName =
                teacherMap.get(item.teacher_id) || "A teacher";

            const status = (item.status || "").toLowerCase();

            const messages = {
                submitted: "Result submitted",
                approved: "Results approved",
                returned: "Results returned",
                pending: "Submission pending"
            };

            heading.textContent =
                messages[status] || "Submission updated";

            icon.textContent =
                status === "approved" ? "✓" :
                status === "returned" ? "↩" :
                "▣";

            detail.textContent = teacherName + " · " + className;

            const date = document.createElement("time");
            date.textContent = new Date(
                item.submitted_at || item.created_at
            ).toLocaleDateString();

            body.appendChild(heading);
            body.appendChild(detail);

            row.appendChild(icon);
            row.appendChild(body);
            row.appendChild(date);

            container.appendChild(row);
        });
    }

    async function loadDashboard() {
        try {
            const {
                data: sessionData,
                error: sessionError
            } = await db.auth.getSession();

            if (sessionError) throw sessionError;
            if (!sessionData.session) return;

            const {
                data: profile,
                error: profileError
            } = await db
                .from("profiles")
                .select("full_name, role")
                .eq("id", sessionData.session.user.id)
                .single();

            if (profileError) throw profileError;

            if (profile) {
                setText("adminName", profile.full_name);
                setText("welcomeName", profile.full_name);
            }

            addDashboardStyles();
            createAnalyticsLayout();

            await Promise.all([
                loadBasicCounts(),
                loadStaffStatistics(),
                loadSubmissionStatistics(),
                loadSectionStatistics(),
                loadActiveTerms(),
                loadRecentActivities(),
                loadResultCompletionMonitor()
            ]);

        } catch (error) {
            console.error("Dashboard loading error:", error);
        }
    }

    loadDashboard();
})();
