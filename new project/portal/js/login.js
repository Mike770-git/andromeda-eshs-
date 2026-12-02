// ==========================================
// ANDROMEDA ESHS ACADEMY
// SUPABASE LOGIN
// ==========================================

console.log("LOGIN JS LOADED");

import { supabase }
from "./supabase/supabase.js";



// If the learner is already authenticated, do not allow the login page to become
// a misleading dead-end after Back/Forward navigation.
async function redirectExistingStudentSession() {
    try {
        const { data, error } = await supabase.auth.getSession();
        if (error || !data?.session) return;
        const { data: profile } = await supabase.from("profiles").select("role").eq("id", data.session.user.id).maybeSingle();
        if (["student","super_student"].includes(String(profile?.role || "").toLowerCase().trim())) {
            window.location.replace("dashboard.html");
        }
    } catch (_) {}
}
redirectExistingStudentSession();
window.addEventListener("pageshow", event => { if (event.persisted) redirectExistingStudentSession(); });

// ==========================================
// PASSWORD TOGGLE
// ==========================================

const togglePassword =
    document.getElementById("togglePassword");

const passwordField =
    document.getElementById("password");

if (togglePassword && passwordField) {

    togglePassword.addEventListener(
        "click",
        () => {

            if (
                passwordField.type ===
                "password"
            ) {

                passwordField.type = "text";

                togglePassword.textContent =
                    "🙈";

            } else {

                passwordField.type =
                    "password";

                togglePassword.textContent =
                    "👁";

            }

        }
    );

}


// ==========================================
// LOGIN FORM
// ==========================================

const loginForm =
    document.getElementById("loginForm");


if (loginForm) {

    loginForm.addEventListener(
        "submit",
        async (e) => {

            e.preventDefault();


            const email =
                document
                    .getElementById("email")
                    .value
                    .trim();


            const password =
                document
                    .getElementById("password")
                    .value;


            const loginBtn = document.getElementById("loginBtn");
            const loginMessage = document.getElementById("loginMessage");
            if (loginBtn) { loginBtn.disabled = true; loginBtn.textContent = "Signing in…"; }
            if (loginMessage) loginMessage.textContent = "";

            try {

                // ==================================
                // SUPABASE LOGIN
                // ==================================

                const {
                    data,
                    error
                } =
                    await supabase.auth.signInWithPassword({

                        email: email,

                        password: password

                    });


                if (error) {

                    throw error;

                }


                // ==================================
                // VERIFY SESSION
                // ==================================

                let session = data.session;

                if (!session) {
                    const sessionResult =
                        await supabase.auth.getSession();

                    if (sessionResult.error) {
                        throw sessionResult.error;
                    }

                    session = sessionResult.data?.session || null;
                }

                if (!session) {
                    throw new Error(
                        "Login succeeded but no active session was created. Please try again."
                    );
                }

                console.log(
                    "Supabase login successful:",
                    session.user
                );

                // Make sure the student profile exists before opening the dashboard.
                const profileResult =
                    await supabase
                        .from("profiles")
                        .select("id, full_name, email, role")
                        .eq("id", session.user.id)
                        .maybeSingle();

                if (profileResult.error) {
                    throw profileResult.error;
                }

                if (!profileResult.data) {
                    throw new Error(
                        "Your account was created, but the student profile is not ready yet. Please contact the Academy administrator."
                    );
                }

                const role =
                    String(profileResult.data.role || "student")
                        .toLowerCase()
                        .trim();

                if (!["student", "super_student"].includes(role)) {
                    await supabase.auth.signOut();
                    throw new Error(
                        "This login page is for student accounts only."
                    );
                }

                if (loginMessage) { loginMessage.style.color = "#28764b"; loginMessage.textContent = "Login successful. Opening your dashboard…"; }
                window.location.replace(window.location.pathname.includes("/portal/")
                    ? "dashboard.html"
                    : "portal/dashboard.html");


            } catch (error) {

                console.error(
                    "Login error:",
                    error
                );


                if (loginMessage) { loginMessage.style.color = "#b13f3f"; loginMessage.textContent = error.message || "Unable to sign in."; } else { alert(error.message || "Unable to sign in."); }
                if (loginBtn) { loginBtn.disabled = false; loginBtn.textContent = "Sign In"; }

            }

        }
    );

}