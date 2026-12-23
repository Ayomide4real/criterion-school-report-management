
(function () {
    const supabase = window.supabaseClient;

    const message = document.getElementById("auditLogMessage");
    const tableBody = document.getElementById("auditLogTableBody");

    if (!supabase || !message || !tableBody) {
        console.error("Audit Log: Required elements or Supabase client missing.");
        return;
    }

    let loading = false;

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

    function formatDate(value) {
        if (!value) return "Not available";

        return new Date(value).toLocaleString("en-NG", {
            dateStyle: "medium",
            timeStyle: "short"
        });
    }

    function getProfileName(profile) {
        if (Array.isArray(profile)) {
            profile = profile[0];
        }

        return profile?.full_name || "Unavailable";
    }

    function getChangeSummary(details) {
        if (!details || typeof details !== "object") {
            return "No details available";
        }

        const oldData = details.old || {};
        const newData = details.new || {};

        let fields = [];

        if (Object.keys(oldData).length && Object.keys(newData).length) {
            fields = Object.keys(newData).filter(function (key) {
                return JSON.stringify(oldData[key]) !== JSON.stringify(newData[key]);
            });
        } else {
            fields = Object.keys(newData).length
                ? Object.keys(newData)
                : Object.keys(oldData);
        }

        if (!fields.length) {
            return "No field changes detected";
        }

        return "Affected fields: " + fields.join(", ");
    }

    window.loadAuditLogs = async function () {
        if (loading) return;

        loading = true;
        message.textContent = "Loading activity records...";
        tableBody.innerHTML = "";

        try {
            const request = supabase
    .from("report_audit_logs")
    .select(`
    id,
    user_id,
    profiles(full_name),
    action,
    table_name,
    record_id,
    details,
    created_at
`)    .order("created_at", { ascending: false })
    .limit(100);

const timeout = new Promise(function(_, reject) {
    setTimeout(function() {
        reject(new Error("Audit Log request timed out after 15 seconds."));
    }, 15000);
});

const { data, error } = await Promise.race([
    request,
    timeout
]);
            if (error) throw error;

            const actionFilter = document.getElementById("auditLogActionFilter");

const filteredData = !actionFilter || actionFilter.value === "ALL" ?
    data :
    data.filter(function(log) {
        return log.action === actionFilter.value;
    });

if (!filteredData || filteredData.length === 0) {
    message.textContent = "No matching activity records found.";
    tableBody.innerHTML = "";
    return;
}

message.textContent = "Showing " + filteredData.length + " activity records.";

tableBody.innerHTML = filteredData.map(function(log) {
    const action = escapeHTML(log.action || "Unknown");
    const staff = escapeHTML(getProfileName(log.profiles));
    const table = escapeHTML(log.table_name || "Unknown");
    const recordId = escapeHTML(
        log.record_id ? log.record_id.substring(0, 8) + "..." : "N/A"
    );
    const details = escapeHTML(getChangeSummary(log.details));
    
    return `
        <tr>
            <td>${escapeHTML(formatDate(log.created_at))}</td>
            <td>${staff}</td>
            <td>${action}</td>
            <td>${table}</td>
            <td title="${escapeHTML(log.record_id || "")}">${recordId}</td>
            <td>${details}</td>
        </tr>
    `;
}).join("");

        } catch (error) {
            console.error("Audit Log error:", error);
            message.textContent = "Unable to load activity records. Check your admin access and connection.";
            tableBody.innerHTML = `
                <tr>
                    <td colspan="6">Failed to load audit records.</td>
                </tr>
            `;
        } finally {
            loading = false;
        }
    };
const actionFilter = document.getElementById("auditLogActionFilter");

if (actionFilter) {
    actionFilter.addEventListener("change", function() {
        loadAuditLogs();
    });
}
    document.addEventListener("click", function (event) {
        const link = event.target.closest('[data-page-link="audit-logs"]');

        if (link) {
            loadAuditLogs();
        }
    });

    window.addEventListener("hashchange", function () {
        if (window.location.hash === "#audit-logs") {
            loadAuditLogs();
        }
    });

})();
