
// =========================================
// ANDROMEDA ESHS ACADEMY
// STUDENT REGISTRATION AND AUTHENTICATION
// =========================================

import { supabase } from "./supabase/supabase.js";

console.log("AUTH JS LOADED SUCCESSFULLY");


// =========================================
// ADMIN REGISTRATION NOTIFICATION
// =========================================

async function submitRegistrationEmail(recipient, payload) {
    const recipientEmail = String(recipient || "").trim();

    if (!recipientEmail) return false;

    const endpoint =
        "https://formsubmit.co/ajax/" +
        encodeURIComponent(recipientEmail);

    const body = {
        ...payload,
        _captcha: false,
        _template: "table",
        _replyto: payload.email || recipientEmail
    };

    let serviceRejected = false;

    for (let attempt = 0; attempt < 2; attempt++) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 12000);

        try {
            const response = await fetch(endpoint, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "Accept": "application/json"
                },
                body: JSON.stringify(body),
                signal: controller.signal
            });

            clearTimeout(timer);

            if (response.ok) {
                let result = null;

                try {
                    result = await response.json();
                } catch (_) {}

                if (result?.success === false) {
                    serviceRejected = true;
                    continue;
                }

                return true;
            }

        } catch (_) {
            clearTimeout(timer);
        }

        await new Promise(resolve => setTimeout(resolve, 900));
    }

    if (serviceRejected) return false;

    try {
        const frameName =
            "andromeda_registration_" + Date.now();

        const iframe = document.createElement("iframe");
        iframe.name = frameName;
        iframe.style.display = "none";

        document.body.appendChild(iframe);

        const form = document.createElement("form");

        form.method = "POST";
        form.action =
            "https://formsubmit.co/" +
            encodeURIComponent(recipientEmail);

        form.target = frameName;
        form.style.display = "none";

        Object.entries(body).forEach(([key, value]) => {
            const input = document.createElement("input");

            input.type = "hidden";
            input.name = key;
            input.value = String(value ?? "");

            form.appendChild(input);
        });

        document.body.appendChild(form);
        form.submit();

        setTimeout(() => {
            form.remove();
            iframe.remove();
        }, 12000);

        return true;

    } catch (_) {
        return false;
    }
}


// =========================================
// GET FORM ELEMENTS
// =========================================

const registerForm =
    document.getElementById("registerForm");

const firstName =
    document.getElementById("firstName");

const middleName =
    document.getElementById("middleName");

const lastName =
    document.getElementById("lastName");

const email =
    document.getElementById("email");

const phone =
    document.getElementById("phone");

const gender =
    document.getElementById("gender");

const dob =
    document.getElementById("dob");

const occupation =
    document.getElementById("occupation");

const organisation =
    document.getElementById("organisation");

const country =
    document.getElementById("country");

const district =
    document.getElementById("district");

const education =
    document.getElementById("education");

const password =
    document.getElementById("password");

const confirmPassword =
    document.getElementById("confirmPassword");

const registerBtn =
    document.getElementById("registerBtn");


// =========================================
// VERIFY PAGE REDIRECTION
// =========================================

function redirectToEmailVerification(emailAddress) {
    const verificationURL =
        new URL("verify-email.html", window.location.href);

    verificationURL.searchParams.set(
        "email",
        emailAddress
    );

    window.location.replace(verificationURL.toString());
}


// =========================================
// SHOW / HIDE PASSWORD
// =========================================

window.togglePassword = function (id, icon) {

    const input = document.getElementById(id);

    if (!input) return;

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
        const errorElement =
            document.getElementById(errorId);

        if (errorElement) {
            errorElement.textContent = "";
        }
    }

}


function setInvalid(input, errorId, message) {

    input.classList.remove("valid");
    input.classList.add("invalid");

    if (errorId) {
        const errorElement =
            document.getElementById(errorId);

        if (errorElement) {
            errorElement.textContent = message;
        }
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

    validateRequiredName(
        firstName,
        "firstNameError",
        "Enter your first name."
    );

});


lastName.addEventListener("input", () => {

    validateRequiredName(
        lastName,
        "lastNameError",
        "Enter your last name."
    );

});


// =========================================
// EMAIL VALIDATION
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
// PHONE VALIDATION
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
// PASSWORD VALIDATION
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
// CONFIRM PASSWORD VALIDATION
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

if (!registerForm) {

    console.error("Registration form was not found.");

} else {

    registerForm.addEventListener(
        "submit",
        async (e) => {

            e.preventDefault();

            if (registerBtn) {
                registerBtn.disabled = true;
                registerBtn.textContent = "Creating Account...";
            }

            try {

                // VALIDATE STUDENT INFORMATION

                const first = firstName.value.trim();
                const middle = middleName.value.trim();
                const last = lastName.value.trim();

                const registeredEmail =
                    email.value.trim();

                if (
                    !validateRequiredName(
                        firstName,
                        "firstNameError",
                        "Enter your first name."
                    ) ||
                    !validateRequiredName(
                        lastName,
                        "lastNameError",
                        "Enter your last name."
                    )
                ) {
                    throw new Error(
                        "Please enter your first name and last name."
                    );
                }

                if (password.value.length < 8) {
                    throw new Error(
                        "Password must contain at least 8 characters."
                    );
                }

                if (password.value !== confirmPassword.value) {
                    throw new Error(
                        "Your passwords do not match."
                    );
                }

                const fullName = [
                    first,
                    middle,
                    last
                ].filter(Boolean).join(" ");


                // CREATE SUPABASE AUTH ACCOUNT

                const { data, error } =
                    await supabase.auth.signUp({

                        email: registeredEmail,

                        password: password.value,

                        options: {

                            data: {

                                full_name: fullName,

                                first_name: first,

                                middle_name: middle || null,

                                last_name: last,

                                phone: phone.value.trim(),

                                location: district.value,

                                education_level: education.value,

                                occupation: occupation.value,

                                qualification: education.value,

                                gender: gender.value || null,

                                dob: dob.value || null,

                                country: country.value.trim(),

                                organisation: organisation.value.trim()

                            }

                        }

                    });


                if (error) {
                    throw error;
                }


                if (!data?.user) {

                    throw new Error(
                        "The account could not be created. Please try again."
                    );

                }


                console.log(
                    "Student account creation response:",
                    data
                );


                // CHECK FOR EXISTING ACCOUNT RESPONSE

                if (
                    !data.session &&
                    Array.isArray(data.user.identities) &&
                    data.user.identities.length === 0
                ) {

                    throw new Error(
                        "If this email already has an account, please sign in or use Forgot Password. Otherwise, try again later."
                    );

                }


                // ADMINISTRATOR REGISTRATION NOTIFICATION
                // RECIPIENT: admin@andromedamw.com

                const adminRegistrationEmailSent =
                    await submitRegistrationEmail(
                        "admin@andromedamw.com",
                        {

                            _subject:
                                `New Academy Student Registration — ${fullName}`,

                            name: fullName,

                            email: registeredEmail,

                            message:
                                `A new student has registered for ANDROMEDA ESHS ACADEMY.

Name: ${fullName}
Email: ${registeredEmail}
Phone: ${phone.value.trim()}
Location: ${district.value.trim()}
Occupation: ${occupation.value.trim()}
Organisation: ${organisation.value.trim()}

Email verification status: ${
    data.session
        ? "Email confirmation is currently disabled."
        : "Awaiting student email OTP verification."
}`

                        }
                    );


                if (!adminRegistrationEmailSent) {

                    console.warn(
                        "Administrator registration notification could not be confirmed."
                    );

                }


                // EMAIL VERIFICATION REQUIRED

                if (!data.session) {

                    alert(
                        "Your account has been created successfully.\n\n" +
                        "A verification code has been sent to your email address.\n\n" +
                        "Please enter the code on the next page to activate your student account."
                    );

                    redirectToEmailVerification(
                        registeredEmail
                    );

                    return;

                }


                // TEMPORARY BEHAVIOUR WHILE EMAIL CONFIRMATION IS DISABLED

                alert(
                    "Your account has been created successfully.\n\n" +
                    "Email verification is currently disabled. You can now log in."
                );


                // RESET FORM

                registerForm.reset();

                document
                    .querySelectorAll("input, select")
                    .forEach(field => {

                        field.classList.remove(
                            "valid",
                            "invalid"
                        );

                    });


                // REDIRECT TO LOGIN

                setTimeout(() => {

                    window.location.replace(
                        "login.html"
                    );

                }, 1500);


            }

            catch (error) {

                console.error(
                    "Student registration error:",
                    error
                );

                alert(
                    error.message ||
                    "Student registration failed. Please try again."
                );

            }

            finally {

                if (registerBtn) {

                    registerBtn.disabled = false;

                    registerBtn.textContent =
                        "Create Account";

                }

            }

        }
    );

}
