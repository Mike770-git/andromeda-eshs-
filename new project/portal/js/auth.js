// =========================================
// ANDROMEDA ESHS ACADEMY
// AUTH.JS
// PART 1
// =========================================

import { supabase }
from "./supabase/supabase.js";
console.log("AUTH JS LOADED SUCCESSFULLY");


async function submitRegistrationEmail(recipient, payload) {
    const email = String(recipient || "").trim();
    if (!email) return false;
    const endpoint = "https://formsubmit.co/ajax/" + encodeURIComponent(email);
    const body = { ...payload, _captcha: false, _template: "table", _replyto: payload.email || email };
    let serviceRejected = false;
    for (let attempt = 0; attempt < 2; attempt++) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 12000);
        try {
            const response = await fetch(endpoint, {
                method: "POST",
                headers: { "Content-Type": "application/json", "Accept": "application/json" },
                body: JSON.stringify(body),
                signal: controller.signal
            });
            clearTimeout(timer);
            if (response.ok) {
                let result=null; try{result=await response.json();}catch(_){}
                if(result?.success===false){serviceRejected=true;continue;}
                return true;
            }
        } catch (_) {
            clearTimeout(timer);
        }
        await new Promise(resolve => setTimeout(resolve, 900));
    }
    if(serviceRejected) return false;
    try {
        const frameName = "andromeda_registration_" + Date.now();
        const iframe = document.createElement("iframe");
        iframe.name = frameName; iframe.style.display = "none"; document.body.appendChild(iframe);
        const form = document.createElement("form");
        form.method = "POST"; form.action = "https://formsubmit.co/" + encodeURIComponent(email); form.target = frameName; form.style.display = "none";
        Object.entries(body).forEach(([key,value]) => { const input=document.createElement("input"); input.type="hidden"; input.name=key; input.value=String(value ?? ""); form.appendChild(input); });
        document.body.appendChild(form); form.submit();
        setTimeout(()=>{form.remove();iframe.remove();},12000);
        return true;
    } catch (_) { return false; }
}

// =========================================
// GET FORM ELEMENTS
// =========================================

const registerForm = document.getElementById("registerForm");

const firstName = document.getElementById("firstName");
const middleName = document.getElementById("middleName");
const lastName = document.getElementById("lastName");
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
// NAME FIELDS
// =========================================

function validateRequiredName(input, errorId, message) {
    if (input.value.trim().length >= 2) {
        setValid(input, errorId);
        return true;
    }
    setInvalid(input, errorId, message);
    return false;
}

firstName.addEventListener("input", () => {
    validateRequiredName(firstName, "firstNameError", "Enter your first name.");
});

lastName.addEventListener("input", () => {
    validateRequiredName(lastName, "lastNameError", "Enter your last name.");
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

            const first = firstName.value.trim();
            const middle = middleName.value.trim();
            const last = lastName.value.trim();
            if (!validateRequiredName(firstName, "firstNameError", "Enter your first name.") ||
                !validateRequiredName(lastName, "lastNameError", "Enter your last name.")) {
                throw new Error("Please enter your first name and last name.");
            }
            const fullName = [first, middle, last].filter(Boolean).join(" ");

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
                            fullName,

                        first_name:
                            first,

                        middle_name:
                            middle || null,

                        last_name:
                            last,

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
            // Supabase Auth sends the official verification email when email confirmation is enabled.
            // This additional FormSubmit message gives the learner a clear registration-success notice.
            const studentRegistrationEmailSent = await submitRegistrationEmail(email.value.trim(), {
                _subject:"ANDROMEDA ESHS ACADEMY — Registration Successful",
                name:fullName,
                email:email.value.trim(),
                message:`Your ANDROMEDA ESHS ACADEMY registration was successful.\n\nIf email verification is enabled for the Academy, please also follow the verification link sent by Supabase before logging in.\n\nStudent name: ${fullName}`
            });
            if(!studentRegistrationEmailSent) console.warn("Student registration email could not be confirmed by FormSubmit.");

            const adminRegistrationEmailSent = await submitRegistrationEmail("androconsult@yahoo.com", {
                _subject:`New Academy Student Registration — ${fullName}`,
                name:fullName,
                email:email.value.trim(),
                message:`A new student has registered for ANDROMEDA ESHS ACADEMY.\n\nName: ${fullName}\nEmail: ${email.value.trim()}\nPhone: ${phone.value.trim()}\nLocation: ${district.value.trim()}\nOccupation: ${occupation.value.trim()}\nOrganisation: ${organisation.value.trim()}`
            });
            if(!adminRegistrationEmailSent) console.warn("Registration notification email could not be confirmed by FormSubmit.");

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