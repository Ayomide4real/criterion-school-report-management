(function () {

    const pageNames = [
    "dashboard",
    "terms",
    "classes",
    "subjects",
    "class-subjects",
    "students",
    "teachers",
    "teacher-assignments",
    "teacher-dashboard",
    "result-entry",
    "submissions",
    "approvals",
    "reports",
    "report-comments",
    "parent-access", 
    "audit-logs"
];
    let modulesLoaded = false;
    let teacherModuleLoaded = false;
    let currentRole = null;

  
window.showReportPage = async function (name) {

    if (!pageNames.includes(name)) return;

    // Restrict teachers to their permitted pages.
    if (
    currentRole === "class_teacher" &&
    !["teacher-dashboard", "result-entry", "report-comments"].includes(name)
) {
    name = "teacher-dashboard";
}
    // Prevent administrators from opening the teacher dashboard.
    if (currentRole === "admin" && name === "teacher-dashboard") {
        name = "dashboard";
    }

    // Load teacher modules when opening a teacher page.
  if (
    currentRole === "class_teacher" &&
    ["teacher-dashboard", "result-entry", "report-comments"].includes(name)
) {
    await loadTeacherModule();
}
    // Display the selected page.
    document.querySelectorAll(".spa-page").forEach(function (page) {
        page.hidden = page.dataset.page !== name;
    });

  // Update active sidebar link.
document.querySelectorAll("[data-page-link]").forEach(function(link) {
    link.classList.toggle(
        "active",
        link.dataset.pageLink === name
    );
});

// Automatically open the group containing the active page.
document.querySelectorAll(".nav-group").forEach(function(group) {
    group.open = !!group.querySelector(
        '[data-page-link].active'
    );
});
// Load page data when an administrator opens these pages.
if (currentRole === "admin" && name === "submissions") {
    if (window.loadSubmissionsPage) {
        await window.loadSubmissionsPage();
    }
}

if (currentRole === "admin" && name === "approvals") {
    if (
        window.selectedReportSubmissionId &&
        window.loadApprovalPage
    ) {
        await window.loadApprovalPage(
            window.selectedReportSubmissionId
        );
    }
}

if (currentRole === "admin" && name === "reports") {
    if (window.loadReportsPage) {
        await window.loadReportsPage();
    }
}
if (currentRole === "admin" && name === "audit-logs") {
    if (window.loadAuditLogs) {
        await window.loadAuditLogs();
    }
}

if (name === "report-comments") {
    console.log("Report Comments page opened.");
    
    if (window.loadReportCommentsPage) {
        await window.loadReportCommentsPage(currentRole);
    } else {
        console.error("Report Comments module is not loaded.");
    }
}

if (name === "parent-access") {
    
    console.log("Parent Access Codes page opened.");
    
    if (!window.loadParentAccessPage) {
        
        console.log("Loading Parent Access module...");
        
        await new Promise(function(resolve, reject) {
            
            const script = document.createElement("script");
            
            script.src = "JS/parent-access.js";
            
            script.onload = resolve;
            
            script.onerror = function() {
                reject(new Error("Could not load JS/parent-access.js"));
            };
            
            document.body.appendChild(script);
            
        });
        
    }
    
    if (window.loadParentAccessPage) {
        
        await window.loadParentAccessPage(currentRole);
        
    } else {
        
        console.error("Parent Access module failed to initialize.");
        
    }
    
}
};

    async function loadAdminModules() {
        if (modulesLoaded) return;

        const moduleFiles = [
    "dashboard.js",
    "terms.js",
    "classes.js",
    "subjects.js",
    "class-subjects.js",
    "students.js",
    "teachers.js",
    "teacher-assignments.js",
    "submissions.js",
    "approvals.js",
    "reports.js",
    "report-comments.js",
    "parent-access.js"
];

        for (const file of moduleFiles) {
            await new Promise(function (resolve, reject) {
                const script = document.createElement("script");
                script.src = "JS/" + file;
                script.onload = resolve;
                script.onerror = function () {
                    reject(new Error("Could not load " + file));
                };
                document.body.appendChild(script);
            });
        }

        modulesLoaded = true;
    }
 async function loadTeacherModule() {
    
    // Load teacher dashboard
    if (!teacherModuleLoaded) {
        
        await new Promise(function(resolve, reject) {
            
            const script = document.createElement("script");
            
            script.src = "JS/teacher-dashboard.js";
            
            script.onload = resolve;
            
            script.onerror = function() {
                reject(new Error("Could not load teacher-dashboard.js"));
            };
            
            document.body.appendChild(script);
            
        });
        
        teacherModuleLoaded = true;
        
    } else if (window.initializeTeacherDashboard) {
        
        await window.initializeTeacherDashboard();
        
    }
    
    
    // Load result entry module
    if (!window.resultEntryModuleLoaded) {
        
        await new Promise(function(resolve, reject) {
            
            const script = document.createElement("script");
            
            script.src = "JS/result-entry.js";
            
            script.onload = resolve;
            
            script.onerror = function() {
                reject(new Error("Could not load result-entry.js"));
            };
            
            document.body.appendChild(script);
            
        });
        
        window.resultEntryModuleLoaded = true;
        
    } else if (window.initializeResultEntry) {
        
        await window.initializeResultEntry();
        
    }
        // Load report comments module
    if (!window.reportCommentsModuleLoaded) {

        await new Promise(function(resolve, reject) {

            const script = document.createElement("script");

            script.src = "JS/report-comments.js";

            script.onload = resolve;

            script.onerror = function() {
                reject(new Error("Could not load report-comments.js"));
            };

            document.body.appendChild(script);

        });

        window.reportCommentsModuleLoaded = true;

    } else if (window.initializeReportComments) {

        await window.initializeReportComments();

    }
} window.enterReportApp = async function (profile) {
        if (!profile || !["admin", "class_teacher"].includes(profile.role)) {
            throw new Error("This account does not have an approved staff role.");
        }

        currentRole = profile.role;
        document.querySelector(".login-container").style.display = "none";
        document.getElementById("appShell").style.display = "block";

        document.getElementById("adminName").textContent = profile.full_name;
        document.getElementById("welcomeName").textContent = profile.full_name;
        document.getElementById("teacherDisplayName").textContent = profile.full_name;
        document.getElementById("teacherWelcomeName").textContent = profile.full_name;
        document.getElementById("teacherRoleLabel").textContent = "Class / Subject Teacher";

        document.querySelectorAll("[data-role]").forEach(function (item) {
            const allowed = item.dataset.role === currentRole;
            item.hidden = !allowed;
        });

        if (currentRole === "admin") {
            window.showReportPage("dashboard");
            await loadAdminModules();
      } else {
    window.showReportPage("teacher-dashboard");
    await loadTeacherModule();
}    };

    document.querySelectorAll("[data-page-link]").forEach(function (link) {
        link.addEventListener("click", function (event) {
            event.preventDefault();
            const requiredRole = link.dataset.role;
            if (requiredRole && requiredRole !== currentRole) return;
            window.showReportPage(link.dataset.pageLink);
        });
    });

    document.getElementById("logoutButton").addEventListener("click", async function () {
        await window.supabaseClient.auth.signOut();
        currentRole = null;
        document.getElementById("appShell").style.display = "none";
        document.querySelector(".login-container").style.display = "flex";
        document.getElementById("loginForm").reset();
        document.getElementById("loginMessage").textContent = "You have signed out.";
        document.querySelectorAll("[data-role]").forEach(function (item) {
            item.hidden = item.dataset.role === "class_teacher";
        });
    });

    async function checkExistingSession() {
        const { data: { session }, error } = await window.supabaseClient.auth.getSession();
        if (error || !session) return;

        const { data: profile, error: profileError } = await window.supabaseClient
            .from("profiles")
            .select("full_name, role")
            .eq("id", session.user.id)
            .single();

        if (profileError || !profile) return;
        await window.enterReportApp(profile);
    }

    checkExistingSession().catch(function (error) {
        console.error("Session check failed:", error);
    });

})();
// =========================================
// RESPONSIVE SIDEBAR TOGGLE
// =========================================

(function () {
    const shell = document.querySelector(".spa-shell");
    const sidebar = document.getElementById("appSidebar");
    const toggleButtons = document.querySelectorAll(".sidebar-toggle");

    if (!shell || !sidebar || !toggleButtons.length) return;

    // Create mobile overlay.
    const overlay = document.createElement("div");
    overlay.className = "sidebar-overlay";
    overlay.setAttribute("aria-hidden", "true");
    shell.appendChild(overlay);

    function isMobile() {
        return window.innerWidth <= 768;
    }

    function closeSidebar() {
        shell.classList.remove("sidebar-open");

        toggleButtons.forEach(function(button) {
            button.setAttribute("aria-expanded", "false");
        });
    }

    function openSidebar() {
        shell.classList.add("sidebar-open");

        toggleButtons.forEach(function(button) {
            button.setAttribute("aria-expanded", "true");
        });
    }

    toggleButtons.forEach(function(button) {
        button.addEventListener("click", function() {

            if (isMobile()) {
                shell.classList.toggle("sidebar-open");
            } else {
                shell.classList.toggle("sidebar-collapsed");
            }

            const expanded = isMobile()
                ? shell.classList.contains("sidebar-open")
                : !shell.classList.contains("sidebar-collapsed");

            toggleButtons.forEach(function(item) {
                item.setAttribute("aria-expanded", String(expanded));
            });
        });
    });

    // Close mobile drawer when overlay is clicked.
    overlay.addEventListener("click", closeSidebar);

    // Close mobile drawer after selecting a page.
    document.querySelectorAll("[data-page-link]").forEach(function(link) {
        link.addEventListener("click", function() {
            if (isMobile()) {
                closeSidebar();
            }
        });
    });

    // Close mobile drawer with Escape.
    document.addEventListener("keydown", function(event) {
        if (event.key === "Escape" && isMobile()) {
            closeSidebar();
        }
    });

})();