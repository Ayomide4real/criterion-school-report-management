
(function () {

    const db = window.supabaseClient;

    async function loadParentAccessPage(role) {

        if (role !== "admin") {
            console.error("Administrator access required.");
            return;
        }

        const studentSelect = document.getElementById("accessStudent");
        const generateButton = document.getElementById("generateAccessCode");
        const message = document.getElementById("accessCodeMessage");
        const codeContainer = document.getElementById("generatedCodeContainer");

        if (!studentSelect || !generateButton || !message || !codeContainer) {
            console.error("Parent Access page elements are missing.");
            return;
        }

        codeContainer.hidden = true;
        message.textContent = "Loading students...";

        const { data: students, error } = await db
            .from("students")
            .select("id, admission_number, full_name")
            .order("full_name");

        if (error) {
            console.error("Student loading error:", error);
            message.textContent = "Unable to load students.";
            return;
        }

        studentSelect.innerHTML =
            '<option value="">Select Student</option>' +
            (students || []).map(student => `
                <option value="${student.id}">
                    ${escapeHTML(student.admission_number)} - ${escapeHTML(student.full_name)}
                </option>
            `).join("");

        message.textContent = (students || []).length + " students loaded.";

        generateButton.onclick = generateStudentCode;

    }

    async function generateStudentCode() {

        const studentSelect = document.getElementById("accessStudent");
        const generateButton = document.getElementById("generateAccessCode");
        const message = document.getElementById("accessCodeMessage");
        const codeContainer = document.getElementById("generatedCodeContainer");

        const studentId = studentSelect.value;

        if (!studentId) {
            message.textContent = "Please select a student.";
            return;
        }

        const selectedStudent =
            studentSelect.options[studentSelect.selectedIndex].text;

        generateButton.disabled = true;
        generateButton.textContent = "Generating...";
        message.textContent = "Generating access code...";
        codeContainer.hidden = true;

        try {

            const { data: sessionData, error: sessionError } =
                await db.auth.getSession();

            if (sessionError || !sessionData.session) {
                throw new Error("Your admin session has expired. Please sign in again.");
            }

            const { data, error } = await db.functions.invoke("parent-report", {
                body: {
                    action: "generate",
                    student_id: studentId
                }
            });

            if (error) {
                console.error("Edge Function error:", error);
                throw new Error("Unable to generate access code. Check your connection and try again.");
            }

            if (!data || !data.success || !data.code) {
                throw new Error(data?.error || "Access code generation failed.");
            }

            document.getElementById("generatedStudentName").textContent =
                data.student.full_name + " (" + data.student.admission_number + ")";

            document.getElementById("generatedAccessCode").value = data.code;

            codeContainer.hidden = false;
            message.textContent = "Access code generated successfully.";

        } catch (error) {

            console.error("Access code error:", error);
            message.textContent = error.message || "Something went wrong.";

        } finally {

            generateButton.disabled = false;
            generateButton.textContent = "Generate Access Code";

        }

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

    document.addEventListener("click", async function (event) {

        if (event.target.id !== "copyAccessCode") return;

        const codeInput = document.getElementById("generatedAccessCode");
        const message = document.getElementById("accessCodeMessage");

        try {
            await navigator.clipboard.writeText(codeInput.value);
            message.textContent = "Access code copied successfully.";
        } catch (error) {
            codeInput.select();
            message.textContent = "Select and copy the access code manually.";
        }

    });

    window.loadParentAccessPage = loadParentAccessPage;

})();
