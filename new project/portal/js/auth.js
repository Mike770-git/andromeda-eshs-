// =========================================
// ANDROMEDA ESHS ACADEMY
// AUTH.JS
// PART 1
// =========================================

import { supabase }
from "./supabase/supabase.js";
console.log("AUTH JS LOADED SUCCESSFULLY");

// =========================================
// GET FORM ELEMENTS
// =========================================

const registerForm = document.getElementById("registerForm");

const fullname = document.getElementById("fullname");
const email = document.getElementById("email");
const phone = document.getElementById("phone");
const gender = document.getElementById("gender");
const dob = document.getElementById("dob");

const occupation = document.getElementById("occupation");
const organisation = document.getElementById("organisation");
const country = document.getElementById("country");
const district = document.getElementById("district");
const education = document.getElementById("education");

const password = document.getElementById("password");
const confirmPassword = document.getElementById("confirmPassword");

const registerBtn = document.getElementById("registerBtn");

// =========================================
// SHOW / HIDE PASSWORD
// =========================================

window.togglePassword = function (id, icon) {

    const input = document.getElementById(id);

    if (input.type === "password") {

        input.type = "text";

        icon.innerHTML = "🙈";

    } else {

        input.type = "password";

        icon.innerHTML = "👁️";

    }

};
// =========================================
// VALIDATION FUNCTIONS
// =========================================

function setValid(input, errorId) {

    input.classList.remove("invalid");
    input.classList.add("valid");

    if (errorId) {
        document.getElementById(errorId).textContent = "";
    }

}

function setInvalid(input, errorId, message) {

    input.classList.remove("valid");
    input.classList.add("invalid");

    if (errorId) {
        document.getElementById(errorId).textContent = message;
    }

}

// =========================================
// FULL NAME
// =========================================

fullname.addEventListener("input", () => {

    if (fullname.value.trim().length >= 3) {

        setValid(fullname, "fullnameError");

    } else {

        setInvalid(
            fullname,
            "fullnameError",
            "Enter your full name."
        );

    }

});

// =========================================
// EMAIL
// =========================================

email.addEventListener("input", () => {

    const pattern =
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (pattern.test(email.value.trim())) {

        setValid(email, "emailError");

    } else {

        setInvalid(
            email,
            "emailError",
            "Enter a valid email address."
        );

    }

});

// =========================================
// PHONE
// =========================================

phone.addEventListener("input", () => {

    if (phone.value.trim().length >= 10) {

        setValid(phone, "phoneError");

    } else {

        setInvalid(
            phone,
            "phoneError",
            "Enter a valid phone number."
        );

    }

});

// =========================================
// PASSWORD
// =========================================

password.addEventListener("input", () => {

    if (password.value.length >= 8) {

        setValid(password, "passwordError");

    } else {

        setInvalid(
            password,
            "passwordError",
            "Password must be at least 8 characters."
        );

    }

});

// =========================================
// CONFIRM PASSWORD
// =========================================

confirmPassword.addEventListener("input", () => {

    if (
        confirmPassword.value === password.value &&
        confirmPassword.value !== ""
    ) {

        setValid(
            confirmPassword,
            "confirmPasswordError"
        );

    } else {

        setInvalid(
            confirmPassword,
            "confirmPasswordError",
            "Passwords do not match."
        );

    }

});
// =========================================
// REGISTER STUDENT - SUPABASE
// =========================================

registerForm.addEventListener(
    "submit",
    async (e) => {

        e.preventDefault();

        registerBtn.disabled = true;

        registerBtn.textContent =
            "Creating Account...";

        try {

            // =====================================
            // CREATE AUTH ACCOUNT
            // =====================================

            const {
                data,
                error
            } = await supabase.auth.signUp({

                email:
                    email.value.trim(),

                password:
                    password.value,

                options: {

                    data: {

                        full_name:
                            fullname.value.trim(),

                        phone:
                            phone.value.trim(),

                        location:
                            district.value,

                        education_level:
                            education.value,

                        occupation:
                            occupation.value,

                        qualification:
                            education.value,

                        gender:
                            gender.value || null,

                        dob:
                            dob.value || null,

                        country:
                            country.value.trim(),

                        organisation:
                            organisation.value.trim()

                    }

                }

            });


            if (error) {

                throw error;

            }


            console.log("User created:",data);
            try{await fetch("https://formsubmit.co/ajax/androconsult@yahoo.com",{method:"POST",headers:{"Content-Type":"application/json","Accept":"application/json"},body:JSON.stringify({_subject:`New Academy Student Registration — ${fullname.value.trim()}`,name:fullname.value.trim(),email:email.value.trim(),message:`A new student has registered for ANDROMEDA ESHS ACADEMY.\n\nName: ${fullname.value.trim()}\nEmail: ${email.value.trim()}\nPhone: ${phone.value.trim()}\nLocation: ${district.value.trim()}\nOccupation: ${occupation.value.trim()}\nOrganisation: ${organisation.value.trim()}`,_captcha:"false"})});}catch(err){console.warn("Registration notification email failed:",err)}

            if (!data.user) {
                throw new Error("The account could not be created. Please try again.");
            }

            // If email confirmation is enabled, Supabase returns no active session.
            // The student must confirm the email before logging in.
            if (!data.session) {
                alert(
                    "Account created successfully.\n\n" +
                    "If email confirmation is enabled, please confirm your email first, then log in."
                );
            } else {
                alert("Account created successfully. You can now log in.");
            }


            // ==========================
            // RESET FORM
            // ==========================

            registerForm.reset();


            document
                .querySelectorAll(
                    "input, select"
                )
                .forEach(field => {

                    field.classList.remove(
                        "valid"
                    );

                    field.classList.remove(
                        "invalid"
                    );

                });


            // ==========================
            // GO TO LOGIN
            // ==========================

            setTimeout(() => {

                window.location.href =
                    "login.html";

            }, 1500);

        }

        catch (error) {

            console.error(error);

            alert(
                error.message
            );

        }

        finally {

            registerBtn.disabled = false;

            registerBtn.textContent =
                "Create Account";

        }

    }
);