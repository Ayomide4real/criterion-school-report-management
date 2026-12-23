
(function () {

    const loginForm = document.getElementById("loginForm");

    if (!loginForm) {
        return;
    }

    const loginMessage = document.getElementById("loginMessage");
    const loginButton = document.getElementById("loginButton");
    // Password visibility toggle
const togglePassword = document.getElementById("togglePassword");
const passwordInput = document.getElementById("password");
const passwordToggleIcon = document.getElementById("passwordToggleIcon");

togglePassword.addEventListener("click", function () {
    const isHidden = passwordInput.type === "password";

    passwordInput.type = isHidden ? "text" : "password";

    passwordToggleIcon.textContent = isHidden ? "🙈" : "👁";

    togglePassword.setAttribute(
        "aria-label",
        isHidden ? "Hide password" : "Show password"
    );
});
    const loginProgress = document.getElementById("loginProgress");
    const loginProgressText = document.getElementById("loginProgressText");

    loginForm.addEventListener("submit", async function (event) {
        event.preventDefault();

        const email = document.getElementById("email").value.trim();
        const password = document.getElementById("password").value;

        loginMessage.textContent = "";
        loginProgress.hidden = false;
        loginProgressText.textContent = "Authenticating your account...";
        loginButton.disabled = true;
        loginButton.textContent = "Signing In...";

        try {
            const { data, error } = await window.supabaseClient.auth.signInWithPassword({
                email: email,
                password: password
            });

            if (error) {
                throw error;
            }

            loginProgressText.textContent = "Loading your staff profile...";

            const { data: profile, error: profileError } = await window.supabaseClient
                .from("profiles")
                .select("full_name, role")
                .eq("id", data.user.id)
                .single();

            if (profileError || !profile) {
                await window.supabaseClient.auth.signOut();
                throw new Error("Your account has no staff profile. Contact the administrator.");
            }

            if (!["admin", "class_teacher"].includes(profile.role)) {
                await window.supabaseClient.auth.signOut();
                throw new Error("Your account does not have permission to access this system.");
            }

            loginProgressText.textContent = "Preparing your dashboard...";

            loginMessage.textContent = "Welcome, " + profile.full_name + ".";

            await window.enterReportApp(profile);

        } catch (error) {
            loginMessage.textContent =
                error.message || "Unable to sign in. Please try again.";

        } finally {
            loginProgress.hidden = true;
            loginButton.disabled = false;
            loginButton.textContent = "Sign In";
        }
    });

})();
