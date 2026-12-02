// ==========================================
// ANDROMEDA ESHS ACADEMY
// COURSE PAGE
// SUPABASE VERSION
// ==========================================

console.log("COURSE JS LOADED");


// ==========================================
// SUPABASE
// ==========================================

import { supabase } from "./supabase/supabase.js";


// ==========================================
// PAGE ELEMENTS
// ==========================================

const courseLoading =
    document.getElementById("courseLoading");

const courseContent =
    document.getElementById("courseContent");

const courseError =
    document.getElementById("courseError");

const courseErrorMessage =
    document.getElementById("courseErrorMessage");

const courseCover =
    document.getElementById("courseCover");

const courseCategory =
    document.getElementById("courseCategory");

const courseTitle =
    document.getElementById("courseTitle");

const courseDescription =
    document.getElementById("courseDescription");

const backToDashboard =
    document.getElementById("backToDashboard");

const errorBackButton =
    document.getElementById("errorBackButton");

const startCourseBtn =
    document.getElementById("startCourseBtn");
const courseAccessStatus = document.getElementById("courseAccessStatus");
const courseAccessMessage = document.getElementById("courseAccessMessage");
const courseCoverFallback = document.getElementById("courseCoverFallback");


// ==========================================
// GET COURSE ID FROM URL
// ==========================================

const urlParams =
    new URLSearchParams(
        window.location.search
    );

const courseId =
    urlParams.get("id");


console.log(
    "Course ID from URL:",
    courseId
);


// ==========================================
// BACK TO DASHBOARD
// ==========================================

function goToDashboard() {

    window.location.href =
        "dashboard.html";

}


if (backToDashboard) {

    backToDashboard.addEventListener(
        "click",
        goToDashboard
    );

}


if (errorBackButton) {

    errorBackButton.addEventListener(
        "click",
        goToDashboard
    );

}


// ==========================================
// SHOW ERROR
// ==========================================

function showError(message) {

    if (courseLoading) {

        courseLoading.style.display =
            "none";

    }

    if (courseContent) {

        courseContent.style.display =
            "none";

    }

    if (courseError) {

        courseError.style.display =
            "block";

    }

    if (courseErrorMessage) {

        courseErrorMessage.textContent =
            message;

    }

}


// ==========================================
// LOAD COURSE
// ==========================================

async function loadCourse() {

    console.log(
        "Loading course..."
    );


    // ======================================
    // CHECK COURSE ID
    // ======================================

    if (!courseId) {

        console.error(
            "No course ID provided."
        );

        showError(
            "No course was selected."
        );

        return;

    }


    try {

        // ==================================
        // CHECK SESSION
        // ==================================

        const sessionResult =
            await supabase.auth.getSession();


        if (sessionResult.error) {

            throw sessionResult.error;

        }


        const session =
            sessionResult.data.session;


        if (!session) {

            window.location.href =
                "login.html";

            return;

        }


        const user =
            session.user;


        console.log(
            "Logged-in user:",
            user.email
        );


        // ==================================
        // GET COURSE
        // ==================================

        const courseResult =
            await supabase
                .from("courses")
                .select(`
                    id,
                    title,
                    category,
                    description,
                    icon,
                    cover_url,
                    price,
                    status,
                    is_free,
                    is_active,
                    duration,
                    level
                `)
                .eq(
                    "id",
                    courseId
                )
                .maybeSingle();


        if (courseResult.error) {

            throw courseResult.error;

        }


        const course =
            courseResult.data;


        console.log(
            "Course:",
            course
        );


        // ==================================
        // COURSE NOT FOUND
        // ==================================

        if (!course) {

            showError(
                "The course could not be found or is currently unavailable."
            );

            return;

        }
        if (course.is_active === false) {
            showError("This course is currently inactive while the Academy prepares its learning content. Please check back later.");
            return;
        }

        // Free courses are automatically enrolled for authenticated learners.
        let enrollmentResult = await supabase.from("enrollments").select("id, course_id, status").eq("student_id", user.id).eq("course_id", courseId).eq("status", "active").maybeSingle();
        if (enrollmentResult.error) throw enrollmentResult.error;
        if (!enrollmentResult.data && course.is_free) {
            const freeEnrollment = await supabase.from("enrollments").insert({student_id:user.id, course_id:courseId, status:"active"}).select("id,course_id,status").single();
            if (freeEnrollment.error) throw freeEnrollment.error;
            enrollmentResult = freeEnrollment;
        }
        if (!enrollmentResult.data) {
            showError("You are not currently enrolled in this course.");
            return;
        }

        // ==================================
        // DISPLAY COURSE
        // ==================================

        if (courseTitle) {

            courseTitle.textContent =
                course.title ||
                "Untitled Course";

        }


        if (courseCategory) {

            courseCategory.textContent =
                course.category ||
                "Professional Development";

        }


        if (courseDescription) {

            courseDescription.textContent =
                course.description ||
                "Continue your professional learning journey with this course.";

        }

        if (courseAccessStatus) {
            courseAccessStatus.textContent = course.is_free ? "FREE ACCESS" : "APPROVED ACCESS";
            courseAccessStatus.style.background = course.is_free ? "#eef9f2" : "#eef9f2";
            courseAccessStatus.style.color = "#28764b";
        }
        if (courseAccessMessage) {
            courseAccessMessage.textContent = course.is_free
                ? "This free programme is open to registered Academy learners. No payment or administrator approval is required."
                : "Your access has been verified for this programme.";
        }


        // ==================================
        // COURSE COVER
        // ==================================

        if (courseCover) {

            if (course.cover_url) {
                courseCover.src = course.cover_url;
                courseCover.alt = course.title || "Course Cover";
                courseCover.style.display = "block";
                courseCover.onerror = () => {
                    courseCover.style.display = "none";
                    if (courseCoverFallback) courseCoverFallback.style.display = "grid";
                };
            } else {
                courseCover.style.display = "none";
                if (courseCoverFallback) courseCoverFallback.style.display = "grid";
            }

        }


        // ==================================
        // SHOW PAGE
        // ==================================

        if (courseLoading) {

            courseLoading.style.display =
                "none";

        }


        if (courseContent) {

            courseContent.style.display =
                "block";

        }


        console.log(
            "Course loaded successfully."
        );

    }

    catch (error) {

        console.error(
            "Error loading course:",
            error
        );

        showError(
            "Unable to load this course. Please try again."
        );

    }

}


// ==========================================
// START COURSE BUTTON
// ==========================================

if (startCourseBtn) {

    startCourseBtn.addEventListener(
        "click",
        function () {

            console.log(
                "Starting course:",
                courseId
            );

            window.location.href =
                "learning.html?id=" +
                encodeURIComponent(courseId);

        }
    );

}


// ==========================================
// START
// ==========================================

loadCourse();