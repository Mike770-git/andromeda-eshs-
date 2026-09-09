// ==========================================
// ANDROMEDA ESHS ACADEMY
// SUPABASE LOGIN
// ==========================================

console.log("LOGIN JS LOADED");

import { supabase }
from "./supabase/supabase.js";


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

                if (role !== "student") {
                    await supabase.auth.signOut();
                    throw new Error(
                        "This login page is for student accounts only."
                    );
                }

                alert("Login successful. Welcome to your learning portal.");
                window.location.href = window.location.pathname.includes("/portal/")
                    ? "dashboard.html"
                    : "portal/dashboard.html";


            } catch (error) {

                console.error(
                    "Login error:",
                    error
                );


                alert(
                    error.message
                );

            }

        }
    );

}