// ==========================================
// ANDROMEDA ESHS ACADEMY
// STUDENT DASHBOARD
// SUPABASE VERSION
// ==========================================

console.log("DASHBOARD JS LOADED");
if(localStorage.getItem("aec_theme")==="dark"){document.body.classList.add("dark-dashboard","aec-dark");}

// ==========================================
// SUPABASE
// ==========================================

import { supabase } from "./supabase/supabase.js";

// ==========================================
// PAGE ELEMENTS
// ==========================================

const topbarName = document.getElementById("topbarName");
const profileAvatar = document.getElementById("profileAvatar");
const welcomeTitle = document.getElementById("welcomeTitle");
const welcomeMessage = document.getElementById("welcomeMessage");
const welcomeLabel = document.getElementById("welcomeLabel");
const logoutBtn = document.getElementById("logoutBtn");
const mobileMenu = document.getElementById("mobileMenu");
const sidebar = document.getElementById("sidebar");

// ==========================================
// MOBILE SIDEBAR
// ==========================================

if (mobileMenu && sidebar) {
    mobileMenu.addEventListener("click", function () {
        sidebar.classList.toggle("open");
    });
}

// ==========================================
// GREETING
// ==========================================

function getGreeting() {

    const hour = new Date().getHours();

    if (hour < 12) {
        return "Good Morning";
    }

    if (hour < 17) {
        return "Good Afternoon";
    }

    return "Good Evening";
}

// ==========================================
// FIRST NAME
// ==========================================

function getFirstName(fullName) {

    if (!fullName) {
        return "Student";
    }

    return fullName.trim().split(" ")[0];
}

// ==========================================
// DISPLAY STUDENT INFORMATION
// ==========================================

function displayStudent(studentData) {

    const fullName =
        studentData.full_name ||
        studentData.fullName ||
        "Student";

    const firstName =
        getFirstName(fullName);

    // --------------------------------------
    // TOPBAR
    // --------------------------------------

    if (topbarName) {
        topbarName.textContent = firstName;
    }

    // --------------------------------------
    // WELCOME
    // --------------------------------------

    if (welcomeTitle) {
        welcomeTitle.textContent =
            getGreeting() +
            ", " +
            firstName +
            "! 👋";
    }

    if (welcomeMessage) {
        welcomeMessage.textContent =
            "Welcome to the ANDROMEDA ESHS Academy Learning Platform. Explore your courses, track your progress and continue developing your professional skills.";
    }

    if (welcomeLabel) {
        welcomeLabel.textContent =
            "YOUR LEARNING JOURNEY STARTS HERE";
    }

    // --------------------------------------
    // AVATAR
    // --------------------------------------

    if (profileAvatar) {
        const avatarUrl = studentData.avatar_url || "";
        profileAvatar.textContent = firstName.charAt(0).toUpperCase();
        if (avatarUrl) {
            profileAvatar.style.backgroundImage = `url("${String(avatarUrl).replace(/"/g, '%22')}")`;
            profileAvatar.style.backgroundSize = "cover";
            profileAvatar.style.backgroundPosition = "center";
            profileAvatar.style.color = "transparent";
        } else {
            profileAvatar.style.backgroundImage = "";
            profileAvatar.style.color = "var(--navy)";
        }
    }

    // --------------------------------------
    // INITIAL DASHBOARD VALUES
    // --------------------------------------

    const courseCount =
        document.getElementById("courseCount");

    if (courseCount) {
        courseCount.textContent = "0";
    }

    const certificateCount =
        document.getElementById("certificateCount");

    if (certificateCount) {
        certificateCount.textContent = "0";
    }

    const progressValue =
        document.getElementById("progressValue");

    if (progressValue) {
        progressValue.textContent = "0%";
    }

    const assessmentCount =
        document.getElementById("assessmentCount");

    if (assessmentCount) {
        assessmentCount.textContent = "0";
    }
}

// ==========================================
// CREATE COURSE CARD
// ==========================================

function createCourseCard(course) {

    if (!course) {
        return null;
    }

    const courseId =
        course.id;

    const title =
        course.title ||
        "Untitled Course";

    const category =
        course.category ||
        "Professional Development";

    const description =
        course.description ||
        "Continue your professional learning journey with this course.";

    const icon =
        course.icon ||
        "▦";

    const coverUrl =
        course.cover_url ||
        "";

    const price =
        course.price ||
        0;

    // ======================================
    // CARD
    // ======================================

    const card =
        document.createElement("div");

    card.className =
        "course-card";

    // ======================================
    // COVER
    // ======================================

    const cover =
        document.createElement("div");

    cover.className =
        "course-cover";

    if (coverUrl) {

        const image =
            document.createElement("img");

        image.src =
            coverUrl;

        image.alt =
            title;

        image.style.width =
            "100%";

        image.style.height =
            "100%";

        image.style.objectFit =
            "cover";

        image.onerror = function () {

            image.style.display =
                "none";

            const fallback =
                document.createElement("div");

            fallback.className =
                "course-cover-icon";

            fallback.textContent =
                icon;

            cover.appendChild(fallback);
        };

        cover.appendChild(image);

    } else {

        const iconElement =
            document.createElement("div");

        iconElement.className =
            "course-cover-icon";

        iconElement.textContent =
            icon;

        cover.appendChild(
            iconElement
        );
    }

    // ======================================
    // STATUS
    // ======================================

    const status =
        document.createElement("div");

    status.className =
        "course-status";

    status.textContent =
        "ENROLLED";

    cover.appendChild(status);

    // ======================================
    // BODY
    // ======================================

    const body =
        document.createElement("div");

    body.className =
        "course-body";

    // ======================================
    // CATEGORY
    // ======================================

    const categoryElement =
        document.createElement("div");

    categoryElement.className =
        "course-category";

    categoryElement.textContent =
        category;

    body.appendChild(
        categoryElement
    );

    // ======================================
    // TITLE
    // ======================================

    const titleElement =
        document.createElement("div");

    titleElement.className =
        "course-title";

    titleElement.textContent =
        title;

    body.appendChild(
        titleElement
    );

    // ======================================
    // DESCRIPTION
    // ======================================

    const descriptionElement =
        document.createElement("div");

    descriptionElement.className =
        "course-description";

    descriptionElement.textContent =
        description;

    body.appendChild(
        descriptionElement
    );

    // ======================================
    // PROGRESS
    // ======================================

    const progressContainer =
        document.createElement("div");

    progressContainer.className =
        "course-progress";

    const progressHeader =
        document.createElement("div");

    progressHeader.className =
        "progress-header";

    const progressLabel =
        document.createElement("span");

    progressLabel.textContent =
        "Progress";

    const progressPercent =
        document.createElement("span");

    progressPercent.textContent =
        "0%";

    progressHeader.appendChild(
        progressLabel
    );

    progressHeader.appendChild(
        progressPercent
    );

    progressContainer.appendChild(
        progressHeader
    );

    // ======================================
    // PROGRESS BAR
    // ======================================

    const progressBar =
        document.createElement("div");

    progressBar.className =
        "progress-bar";

    const progressFill =
        document.createElement("div");

    progressFill.className =
        "progress-fill";

    progressFill.style.width =
        "0%";

    progressBar.appendChild(
        progressFill
    );

    progressContainer.appendChild(
        progressBar
    );

    body.appendChild(
        progressContainer
    );

    // ======================================
// CONTINUE BUTTON
// ======================================

const courseButton =
    document.createElement("a");

courseButton.className =
    "course-button";

courseButton.textContent =
    "Continue Course →";

courseButton.dataset.course =
    courseId;


// ======================================
// COURSE LINK
// ======================================

courseButton.href =
    "./course.html?id=" +
    encodeURIComponent(courseId);


// ======================================
// CLICK
// ======================================

courseButton.addEventListener(
    "click",
    function () {

        console.log(
            "Opening course:",
            courseId
        );

    }
);

    body.appendChild(
        courseButton
    );

    // ======================================
    // COMPLETE CARD
    // ======================================

    card.appendChild(
        cover
    );

    card.appendChild(
        body
    );

    return card;
}


async function getCourseProgress(userId, courseId){try{const {data,error}=await supabase.from("learning_progress").select("section_id,completed").eq("student_id",userId).eq("course_id",courseId).eq("completed",true);if(error)throw error;const {data:mods,error:me}=await supabase.from("course_modules").select("id").eq("course_id",courseId);if(me)throw me;const total=(mods||[]).length+6;return total?Math.min(100,Math.round(((data||[]).length/total)*100)):0}catch(_){try{const key=`andromeda_learning_progress_${userId}_${courseId}`;const arr=JSON.parse(localStorage.getItem(key)||"[]");return Math.min(100,Math.round((arr.length/Math.max(arr.length,1))*100))}catch(__){return 0}}}

// ==========================================
// LOAD ENROLLED COURSES
// ==========================================

async function loadCourses(userId) {

    const coursesContainer =
        document.getElementById(
            "coursesContainer"
        );

    if (!coursesContainer) {

        console.error(
            "coursesContainer not found."
        );

        return;
    }

    console.log(
        "Loading enrolled courses..."
    );

    try {

        // ==================================
        // STEP 1
        // GET ACTIVE ENROLLMENTS
        // ==================================

        const enrollmentResult =
            await supabase
                .from("enrollments")
                .select(
                    "id, student_id, course_id, status, enrolled_at"
                )
                .eq(
                    "student_id",
                    userId
                )
                .eq(
                    "status",
                    "active"
                );

        if (enrollmentResult.error) {

            throw enrollmentResult.error;
        }

        const enrollments =
            enrollmentResult.data || [];

        console.log(
            "Student enrollments:",
            enrollments
        );

        // ==================================
        // UPDATE COURSE COUNT
        // ==================================

        const courseCount =
            document.getElementById(
                "courseCount"
            );

        if (courseCount) {

            courseCount.textContent =
                enrollments.length;
        }

        // ==================================
        // NO COURSES
        // ==================================

        if (enrollments.length === 0) {

            coursesContainer.innerHTML = "";

            const empty =
                document.createElement(
                    "div"
                );

            empty.className =
                "course-loading";

            empty.innerHTML = `
                <div style="font-size:35px;">
                    ▦
                </div>

                <p style="margin-top:10px;">
                    You are not enrolled in any courses yet.
                </p>
            `;

            coursesContainer.appendChild(
                empty
            );

            return;
        }

        // ==================================
        // CLEAR OLD CONTENT
        // ==================================

        coursesContainer.innerHTML = "";

        // ==================================
        // STEP 2
        // GET ALL ENROLLED COURSES
        // ==================================

        const courseIds = enrollments.map(e => e.course_id).filter(Boolean);
        const courseResult = courseIds.length
            ? await supabase.from("courses").select("id,title,category,description,icon,cover_url,price").in("id", courseIds)
            : {data:[], error:null};
        if (courseResult.error) throw courseResult.error;
        const courseMap = new Map((courseResult.data || []).map(c => [c.id,c]));

        for (const enrollment of enrollments) {

            const courseId = enrollment.course_id;
            const course = courseMap.get(courseId);

            console.log(
                "Course information:",
                course
            );

            // ==================================
            // COURSE NOT FOUND
            // ==================================

            if (!course) {

                console.error(
                    "Course not found for ID:",
                    courseId
                );

                continue;
            }

            // ==================================
            // CREATE CARD
            // ==================================

            const card =
                createCourseCard(
                    course
                );

            if (card) {
                coursesContainer.appendChild(card);
                const progress=await getCourseProgress(userId,courseId);
                const pct=card.querySelector(".progress-header span:last-child");
                const fill=card.querySelector(".progress-fill");
                if(pct)pct.textContent=progress+"%";
                if(fill)fill.style.width=progress+"%";
            }
        }

        const progressRows=await supabase.from("learning_progress").select("section_id,course_id,completed").eq("student_id",userId).eq("completed",true);
        if(!progressRows.error){const allMods=await supabase.from("course_modules").select("id,course_id").in("course_id",courseIds);const totalSections=(allMods.data||[]).length+(enrollments.length*6);const overall=totalSections?Math.min(100,Math.round(((progressRows.data||[]).length/totalSections)*100)):0;const pv=document.getElementById("progressValue");if(pv)pv.textContent=overall+"%";}

        // Issued certificates belong to the logged-in student.
        const certResult = await supabase.from("certificates").select("id").eq("student_id", userId).eq("status","issued");
        const certificateCount = document.getElementById("certificateCount");
        if (certificateCount) certificateCount.textContent = certResult.error ? "0" : String((certResult.data || []).length);

        console.log("Enrolled courses displayed successfully.");

    }

    catch (error) {

        console.error(
            "Error loading enrolled courses:",
            error
        );

        coursesContainer.innerHTML = "";

        const errorBox =
            document.createElement(
                "div"
            );

        errorBox.className =
            "course-loading";

        errorBox.innerHTML = `
            <div style="font-size:35px;">
                !
            </div>

            <p style="margin-top:10px;">
                Unable to load your courses.
            </p>
        `;

        coursesContainer.appendChild(
            errorBox
        );
    }
}

// ==========================================
// LOAD DASHBOARD
// ==========================================

async function getValidStudentSession() {

    const sessionResult =
        await supabase.auth.getSession();

    if (sessionResult.error) {
        throw sessionResult.error;
    }

    let session = sessionResult.data?.session || null;

    if (!session) {
        return null;
    }

    const expiresAt = Number(session.expires_at || 0);
    const now = Math.floor(Date.now() / 1000);

    if (expiresAt && expiresAt <= now + 60) {

        const refreshResult =
            await supabase.auth.refreshSession();

        if (refreshResult.error) {
            throw refreshResult.error;
        }

        session = refreshResult.data?.session || null;
    }

    return session;
}


async function loadDashboard() {

    console.log("Checking Supabase session...");

    try {

        const session =
            await getValidStudentSession();

        if (!session) {

            console.log("No valid Supabase session. Redirecting...");
            window.location.href = "login.html";
            return;
        }

        const user = session.user;

        console.log("Supabase logged-in user:", user.email);

        const profileResult =
            await supabase
                .from("profiles")
                .select("*")
                .eq("id", user.id)
                .maybeSingle();

        if (profileResult.error) {
            throw profileResult.error;
        }

        const profile = profileResult.data;

        if (!profile) {
            throw new Error("Your student profile could not be found.");
        }

        console.log("Student profile:", profile);

        displayStudent(profile);
        await loadCourses(user.id);

    } catch (error) {

        console.error("Error loading dashboard:", error);

        const coursesContainer =
            document.getElementById("coursesContainer");

        if (coursesContainer) {
            coursesContainer.innerHTML = `
                <div class="course-loading">
                    <div style="font-size:35px;">!</div>
                    <p style="margin-top:10px;">
                        Unable to load your dashboard.
                    </p>
                    <small style="color:#8991a2;">
                        Please log in again if your session has expired.
                    </small>
                </div>
            `;
        }
    }
}


// React to authentication changes.
supabase.auth.onAuthStateChange((event) => {
    if (event === "SIGNED_OUT") {
        window.location.href = "../index.html";
    }
});

// ==========================================
// LOGOUT
// ==========================================

if (logoutBtn) {

    logoutBtn.addEventListener(
        "click",
        async function (event) {

            event.preventDefault();

            const confirmLogout =
                confirm(
                    "Are you sure you want to logout?"
                );

            if (!confirmLogout) {
                return;
            }

            try {
                const result = await supabase.auth.signOut();
                if (result.error) console.warn("Logout session cleanup warning:", result.error);
            } catch (error) {
                console.warn("Logout request failed; leaving dashboard anyway:", error);
            } finally {
                window.location.replace("../index.html");
            }
        }
    );
}

// ==========================================
// DASHBOARD UI INTERACTIONS
// ==========================================
const dashboardToast = document.getElementById("dashboardToast");
const notificationBtn = document.getElementById("notificationBtn");
const notificationBadge = document.getElementById("notificationBadge");

function showDashboardToast(message) {
    if (!dashboardToast) return;
    dashboardToast.textContent = message;
    dashboardToast.classList.add("show");
    clearTimeout(window.__dashboardToastTimer);
    window.__dashboardToastTimer = setTimeout(() => dashboardToast.classList.remove("show"), 2800);
}

async function loadStudentNotifications(userId) {
    if (!userId) return;
    try {
        const { data, error } = await supabase.from("payments").select("id,status").eq("student_id", userId).in("status", ["pending","approved"]).order("created_at", {ascending:false}).limit(20);
        if (error) return;
        const pending = (data || []).filter(p => p.status === "pending").length;
        if (notificationBadge) notificationBadge.textContent = String(pending);
    } catch (_) {}
}

notificationBtn?.addEventListener("click", () => {
    const count = Number(notificationBadge?.textContent || 0);
    showDashboardToast(count ? `You have ${count} payment update${count === 1 ? "" : "s"} waiting for review.` : "You have no new notifications.");
});

// Sidebar actions. Profile and Settings intentionally point to the same complete
// account centre instead of a page that only displays a loading message.
document.querySelectorAll(".nav-link[data-nav]").forEach(link => {
    link.addEventListener("click", async event => {
        const destination = link.dataset.nav;
        document.querySelectorAll(".nav-link[data-nav]").forEach(item => item.classList.remove("active"));
        link.classList.add("active");
        if (window.innerWidth <= 800) sidebar?.classList.remove("open");

        if (destination === "profile" || destination === "settings") {
            event.preventDefault();
            window.location.href = destination === "settings" ? "profile.html#settings" : "profile.html";
            return;
        }

        if (destination === "payments") {
            event.preventDefault();
            window.location.href = "payments.html";
            return;
        }

        if (destination === "courses" || destination === "assessments") {
            event.preventDefault();
            try {
                const session = await getValidStudentSession();
                const userId = session?.user?.id;
                if (!userId) { window.location.href = "login.html"; return; }
                const { data, error } = await supabase.from("enrollments").select("course_id").eq("student_id", userId).eq("status", "active").limit(1);
                if (error) throw error;
                const courseId = data?.[0]?.course_id;
                if (!courseId) { showDashboardToast("You are not enrolled in an active course yet. Open Payments to submit your payment."); return; }
                window.location.href = `course.html?id=${encodeURIComponent(courseId)}`;
            } catch (error) {
                console.error("Navigation error:", error);
                showDashboardToast("We could not open your course. Please try again.");
            }
        }
    });
});

// ==========================================
// START DASHBOARD
// ==========================================

loadDashboard().then(async () => {
    try {
        const session = await getValidStudentSession();
        if (session?.user?.id) await loadStudentNotifications(session.user.id);
    } catch (_) {}
});