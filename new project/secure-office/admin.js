// ==========================================
// ANDROMEDA ESHS ACADEMY
// ADMIN DASHBOARD
// SUPABASE COURSE + MODULE MANAGEMENT
// ==========================================

console.log("ADMIN JS LOADED");

import { supabase } from "../portal/js/supabase/supabase.js";

console.log("ADMIN SUPABASE CONNECTED:", supabase);


// ==========================================
// ELEMENTS
// ==========================================

const totalStudents =
    document.getElementById("totalStudents");

const totalCourses =
    document.getElementById("totalCourses");

const pendingPayments =
    document.getElementById("pendingPayments");

const adminCourses =
    document.getElementById("adminCourses");

const addCourseBtn =
    document.getElementById("addCourseBtn");

const courseModal =
    document.getElementById("courseModal");

const closeCourseModal =
    document.getElementById("closeCourseModal");

const cancelCourseBtn =
    document.getElementById("cancelCourseBtn");

const courseForm =
    document.getElementById("courseForm");

const addModuleBtn =
    document.getElementById("addModuleBtn");

const courseModules =
    document.getElementById("courseModules");


// ==========================================
// GLOBAL STATE
// ==========================================

let currentAdmin = null;

let moduleCount = 0;

let editingCourseId = null;

let managementModal = null;


// ==========================================
// LUCIDE
// ==========================================

function refreshIcons() {

    if (
        window.lucide &&
        typeof window.lucide.createIcons === "function"
    ) {

        window.lucide.createIcons();

    }

}


// ==========================================
// ESCAPE HTML
// ==========================================

function escapeHTML(value) {

    return String(value ?? "")

        .replace(/&/g, "&amp;")

        .replace(/</g, "&lt;")

        .replace(/>/g, "&gt;")

        .replace(/"/g, "&quot;")

        .replace(/'/g, "&#039;");

}


// ==========================================
// SHOW MESSAGE
// ==========================================

function showMessage(
    message,
    type = "success"
) {

    alert(message);

}


// ==========================================
// ADMIN AUTHENTICATION
// ==========================================

async function getValidAdminSession() {

    const sessionResult =
        await supabase.auth.getSession();

    if (sessionResult.error) {
        throw sessionResult.error;
    }

    let session =
        sessionResult.data?.session || null;

    if (!session) {
        return null;
    }

    const expiresAt =
        Number(session.expires_at || 0);

    const now =
        Math.floor(Date.now() / 1000);

    // Refresh when the token is already expired or will expire soon.
    if (expiresAt && expiresAt <= now + 60) {

        const refreshResult =
            await supabase.auth.refreshSession();

        if (refreshResult.error) {
            throw refreshResult.error;
        }

        session =
            refreshResult.data?.session || null;
    }

    return session;
}


async function checkSession() {

    console.log("Checking admin session...");

    try {

        const session =
            await getValidAdminSession();

        if (!session) {

            console.warn("No valid admin session.");

            window.location.href = "login.html";

            return false;
        }

        currentAdmin = session.user;

        console.log(
            "Authenticated user:",
            currentAdmin.email
        );

        // Confirm this account is an administrator.
        const profileResult =
            await supabase
                .from("profiles")
                .select("id, full_name, email, role")
                .eq("id", currentAdmin.id)
                .maybeSingle();

        if (profileResult.error) {
            throw profileResult.error;
        }

        const profile = profileResult.data;
        const role = String(profile?.role || "").toLowerCase().trim();

        if (!["admin", "administrator"].includes(role)) {

            console.warn("User is not an administrator:", role);

            await supabase.auth.signOut();
            alert("This account does not have administrator access.");
            window.location.href = "login.html";
            return false;
        }

        if (profile) {
            currentAdmin = {
                ...currentAdmin,
                ...profile
            };
        }

        await loadDashboard();
        return true;

    } catch (error) {

        console.error("Admin authentication error:", error);

        // A stale/expired session must not leave the dashboard unusable.
        try {
            await supabase.auth.signOut();
        } catch (_) {}

        window.location.href = "login.html";
        return false;
    }
}


async function adminLogout() {

    try {

        const result =
            await supabase.auth.signOut();

        if (result.error) {
            throw result.error;
        }

        currentAdmin = null;
        window.location.href = "../index.html";

    } catch (error) {

        console.error("Admin logout error:", error);
        alert("Unable to logout. Please try again.");
    }
}


// Keep the dashboard in sync if Supabase changes the authentication state.
supabase.auth.onAuthStateChange((event, session) => {

    if (event === "SIGNED_OUT") {
        window.location.href = "login.html";
        return;
    }

    if (event === "TOKEN_REFRESHED" && session) {
        currentAdmin = session.user;
    }
});

// ==========================================
// LOAD DASHBOARD
// ==========================================

async function loadDashboard() {

    console.log(
        "Loading admin dashboard..."
    );


    await Promise.all([

        loadStudents(),

        loadPendingPayments(),

        loadCourses()

    ]);

}


// ==========================================
// STUDENTS COUNT
// ==========================================

async function loadStudents() {

    try {

        const result = await supabase
            .from("profiles")
            .select("id,email")
            .eq("role", "student");

        if (result.error) throw result.error;

        // One email represents one student, regardless of how many courses
        // that student has enrolled in. Auth already keeps one account per email;
        // this distinct set also protects the dashboard count from duplicate profile rows.
        const uniqueEmails = new Set((result.data || [])
            .map(row => String(row.email || "").trim().toLowerCase())
            .filter(Boolean));

        if (totalStudents) totalStudents.textContent = uniqueEmails.size;

    }

    catch (error) {

        console.error(
            "Student count error:",
            error
        );

    }

}


// ==========================================
// PENDING PAYMENTS
// ==========================================

async function loadPendingPayments() {
    try {
        const result = await supabase.from("payments").select("id", { count: "exact", head: true }).eq("status", "pending");
        if (result.error) throw result.error;
        if (pendingPayments) pendingPayments.textContent = result.count || 0;
    } catch (error) {
        console.warn("Pending payment count error:", error);
        if (pendingPayments) pendingPayments.textContent = "0";
    }
}

// ==========================================
// LOAD COURSES
// ==========================================

async function loadCourses() {

    if (!adminCourses) {

        return;

    }


    console.log(
        "Loading courses..."
    );


    try {

        const result =
            await supabase

                .from("courses")

                .select("*")

                .order("sort_order", { ascending: true })
                .order("created_at", { ascending: true });


        if (result.error) {

            throw result.error;

        }


        const courses =
            result.data || [];


        if (totalCourses) {

            totalCourses.textContent =
                courses.length;

        }


        adminCourses.innerHTML =
            "";


        if (courses.length === 0) {

            adminCourses.innerHTML = `

                <div class="admin-empty">

                    <div class="admin-empty-icon">
                        📚
                    </div>

                    <div>
                        No courses have been created yet.
                    </div>

                </div>

            `;

            return;

        }


        for (
            const course of courses
        ) {

            await createCourseCard(
                course
            );

        }


        refreshIcons();

    }

    catch (error) {

        console.error(
            "Course loading error:",
            error
        );


        adminCourses.innerHTML = `

            <div class="admin-empty">

                <div class="admin-empty-icon">
                    ⚠️
                </div>

                <div>
                    Unable to load courses.
                </div>

            </div>

        `;

    }

}


// ==========================================
// COURSE CARD
// ==========================================

async function createCourseCard(
    course
) {

    const card =
        document.createElement(
            "div"
        );


    card.className =
        "admin-course";


    const title =
        course.title ||
        "Untitled Course";


    const category =
        course.category ||
        "Professional Development";


    const description =
        course.description ||
        "No description available.";


    const icon =
        course.icon ||
        "📚";


    // --------------------------------------
    // COUNT MODULES
    // --------------------------------------

    let moduleCountValue = 0;


    try {

        const moduleResult =
            await supabase

                .from("course_modules")

                .select(
                    "id",
                    {
                        count: "exact",
                        head: true
                    }
                )

                .eq(
                    "course_id",
                    course.id
                );


        moduleCountValue =
            moduleResult.count || 0;

    }

    catch {

        moduleCountValue =
            0;

    }


    card.innerHTML = `

        <div class="admin-course-category">

            ${escapeHTML(category)}

        </div>


        <div
            style="
                font-size:32px;
                margin-bottom:8px;
            "
        >

            ${escapeHTML(icon)}

        </div>


        <h3>

            ${escapeHTML(title)}

        </h3>


        <p>

            ${escapeHTML(description)}

        </p>


        <div
            style="
                display:flex;
                gap:8px;
                flex-wrap:wrap;
                margin-top:12px;
            "
        >

            <span
                style="
                    font-size:9px;
                    padding:5px 8px;
                    border-radius:6px;
                    background:#eef2f9;
                "
            >

                ${moduleCountValue}
                module${moduleCountValue === 1 ? "" : "s"}

            </span>
            ${course.academy_code ? `<span style="font-size:9px;padding:5px 8px;border-radius:6px;background:#fff8e5;color:#9b7b17">${escapeHTML(course.academy_code)}</span>` : ""}
            ${course.consult_code ? `<span style="font-size:9px;padding:5px 8px;border-radius:6px;background:#eef9f2;color:#28764b">${escapeHTML(course.consult_code)}</span>` : ""}
            ${course.price != null ? `<span style="font-size:9px;padding:5px 8px;border-radius:6px;background:#f4f6fa">MWK ${Number(course.price).toLocaleString()}</span>` : ""}

        </div>


        <div
            style="
                display:flex;
                gap:8px;
                margin-top:15px;
                flex-wrap:wrap;
            "
        >

            <button
                type="button"
                class="course-manage-btn"
                data-course-id="${escapeHTML(course.id)}"
                style="
                    border:0;
                    background:#071D49;
                    color:white;
                    padding:9px 12px;
                    border-radius:8px;
                    cursor:pointer;
                    font-family:inherit;
                    font-size:9px;
                    font-weight:600;
                "
            >

                ⚙ Manage Content

            </button>


            <button type="button" class="course-template-btn" data-course-id="${escapeHTML(course.id)}" style="border:1px solid #d4af37;background:#fffaf0;color:#071D49;padding:9px 12px;border-radius:8px;cursor:pointer;font-family:inherit;font-size:9px;font-weight:600">Certificate Design</button>

            <button
                type="button"
                class="course-delete-btn"
                data-course-id="${escapeHTML(course.id)}"
                style="
                    border:0;
                    background:#f8eaea;
                    color:#b13f3f;
                    padding:9px 12px;
                    border-radius:8px;
                    cursor:pointer;
                    font-family:inherit;
                    font-size:9px;
                    font-weight:600;
                "
            >

                🗑 Delete

            </button>

        </div>


        <div
            style="
                font-size:8px;
                color:#8991a2;
                margin-top:12px;
                word-break:break-all;
            "
        >

            Course ID:
            ${escapeHTML(course.id)}

        </div>

    `;


    adminCourses.appendChild(
        card
    );


    const manageButton =
        card.querySelector(
            ".course-manage-btn"
        );


    if (manageButton) {

        manageButton.addEventListener(

            "click",

            function() {

                openCourseManager(
                    course.id
                );

            }

        );

    }


    const deleteButton =
        card.querySelector(
            ".course-delete-btn"
        );

    if (deleteButton) {
        deleteButton.addEventListener(
            "click",
            function() {
                deleteCourse(
                    course.id,
                    title
                );
            }
        );
    }

    const templateButton =
        card.querySelector(".course-template-btn");

    if (templateButton) {
        templateButton.addEventListener("click", async function() {
            const input = document.createElement("input");
            input.type = "file";
            input.accept = "image/png,image/jpeg";
            input.onchange = async function() {
                const file = input.files?.[0];
                if (!file) return;
                try {
                    const safeName = `${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
                    const upload = await supabase.storage
                        .from("certificate-templates")
                        .upload(`courses/${safeName}`, file, {
                            upsert: true,
                            contentType: file.type
                        });
                    if (upload.error) throw upload.error;
                    const url = supabase.storage
                        .from("certificate-templates")
                        .getPublicUrl(`courses/${safeName}`).data.publicUrl;
                    const result = await supabase
                        .from("courses")
                        .update({ certificate_template_url: url })
                        .eq("id", course.id);
                    if (result.error) throw result.error;
                    alert("Certificate design template attached successfully.");
                    await loadCourses();
                } catch (error) {
                    alert("Certificate template could not be attached.\n\n" + (error.message || error));
                }
            };
            input.click();
        });
    }

}


// ==========================================
// DELETE COURSE
// ==========================================

async function deleteCourse(courseId, courseTitle) {
    if (!courseId) { alert("Course ID is missing."); return; }
    if (!confirm(`Delete "${courseTitle}"?\n\nThis removes the course and all related learning, assessment, payment, enrollment and certificate records. This cannot be undone.`)) return;
    try {
        const {data,error}=await supabase.rpc("admin_delete_course",{p_course_id:courseId});
        if(error) throw error;
        if(data===false) throw new Error("The database did not delete the course.");
        showMessage("Course deleted successfully.");
        await loadCourses();
        await Promise.all([loadStudents(),loadPendingPayments()]);
    } catch(error) {
        console.error("Delete course error:",error);
        alert("The course could not be deleted.\n\n"+(error.message||error));
    }
}

// ==========================================
// ADD COURSE MODAL
// ==========================================

if (addCourseBtn) {

    addCourseBtn.addEventListener(

        "click",

        function() {

            editingCourseId =
                null;


            resetCourseForm();


            if (courseModal) {

                courseModal.classList.add(
                    "show"
                );

            }


            refreshIcons();

        }

    );

}


// ==========================================
// CLOSE COURSE MODAL
// ==========================================

function closeCourseForm() {

    if (!courseModal) {

        return;

    }


    courseModal.classList.remove(
        "show"
    );


    editingCourseId =
        null;

}


if (closeCourseModal) {

    closeCourseModal.addEventListener(
        "click",
        closeCourseForm
    );

}


if (cancelCourseBtn) {

    cancelCourseBtn.addEventListener(
        "click",
        closeCourseForm
    );

}


if (courseModal) {

    courseModal.addEventListener(

        "click",

        function(event) {

            if (
                event.target ===
                courseModal
            ) {

                closeCourseForm();

            }

        }

    );

}


// ==========================================
// RESET COURSE FORM
// ==========================================

function resetCourseForm() {

    if (courseForm) {

        courseForm.reset();

    }


    if (courseModules) {

        courseModules.innerHTML =
            "";

    }


    moduleCount =
        0;

}


// ==========================================
// ADD MODULE
// ==========================================

if (addModuleBtn) {

    addModuleBtn.addEventListener(
        "click",
        addModule
    );

}


function addModule() {

    if (!courseModules) {

        return;

    }


    moduleCount++;


    const moduleBox =
        document.createElement(
            "div"
        );


    moduleBox.className =
        "course-module";


    moduleBox.dataset.module =
        moduleCount;


    moduleBox.innerHTML = `

        <div
            class="course-module-header"
            style="
                display:flex;
                justify-content:space-between;
                align-items:center;
                gap:10px;
                margin-bottom:15px;
            "
        >

            <div>

                <span
                    class="module-number"
                    style="
                        font-size:9px;
                        color:#D4AF37;
                        font-weight:700;
                    "
                >
                    MODULE ${moduleCount}
                </span>

                <h4
                    style="
                        margin:4px 0 0;
                    "
                >
                    Learning Module
                </h4>

            </div>


            <button
                type="button"
                class="remove-module-btn"
                style="
                    border:0;
                    background:#f8eaea;
                    color:#b13f3f;
                    padding:7px 10px;
                    border-radius:7px;
                    cursor:pointer;
                    font-size:9px;
                "
            >
                Remove
            </button>

        </div>


        <div class="course-module-body">

            <div class="course-field">

                <label>
                    Module Title
                </label>

                <input
                    type="text"
                    class="module-title"
                    placeholder="e.g. Introduction to Environmental Safety"
                    required
                >

            </div>


            <div
                class="course-field"
                style="margin-top:14px;"
            >

                <label>
                    Learning Notes
                </label>

                <textarea
                    class="module-content"
                    rows="7"
                    placeholder="Enter the module learning content..."
                ></textarea>

            </div>


            <div
                style="
                    margin-top:20px;
                    padding:15px;
                    border:1px solid #edf0f5;
                    border-radius:12px;
                "
            >

                <strong>
                    🎥 YouTube Videos
                </strong>

                <p
                    style="
                        font-size:9px;
                        color:#8991a2;
                    "
                >
                    Add videos students can watch.
                </p>


                <div class="module-videos">

                    <div class="no-videos">

                        No videos added yet.

                    </div>

                </div>


                <button
                    type="button"
                    class="add-video-btn"
                    style="
                        margin-top:10px;
                        border:1px dashed #cfd5e0;
                        background:#f8f9fc;
                        padding:8px 11px;
                        border-radius:7px;
                        cursor:pointer;
                        font-size:9px;
                    "
                >
                    + Add Video
                </button>

            </div>


            <div
                style="
                    margin-top:20px;
                    padding:15px;
                    border:1px solid #edf0f5;
                    border-radius:12px;
                "
            >

                <strong>
                    📝 Module Quiz
                </strong>

                <p
                    style="
                        font-size:9px;
                        color:#8991a2;
                    "
                >
                    Create the quiz students must pass.
                </p>


                <div
                    class="quiz-settings-grid"
                    style="
                        display:grid;
                        grid-template-columns:1fr 120px;
                        gap:10px;
                        margin-top:12px;
                    "
                >

                    <div class="course-field">

                        <label>
                            Quiz Title
                        </label>

                        <input
                            type="text"
                            class="quiz-title"
                            placeholder="e.g. Module 1 Quiz"
                        >

                    </div>


                    <div class="course-field">

                        <label>
                            Pass Mark %
                        </label>

                        <input
                            type="number"
                            class="quiz-pass-mark"
                            value="60"
                            min="0"
                            max="100"
                        >

                    </div>

                </div>


                <div
                    class="course-field"
                    style="margin-top:10px;"
                >

                    <label>
                        Quiz Description
                    </label>

                    <textarea
                        class="quiz-description"
                        rows="2"
                        placeholder="Describe the quiz..."
                    ></textarea>

                </div>


                <div
                    class="quiz-questions-area"
                    style="margin-top:15px;"
                >

                    <div
                        style="
                            display:flex;
                            justify-content:space-between;
                            align-items:center;
                            gap:10px;
                        "
                    >

                        <strong>
                            Quiz Questions
                        </strong>


                        <button
                            type="button"
                            class="add-question-btn"
                            style="
                                border:0;
                                background:#071D49;
                                color:white;
                                padding:7px 10px;
                                border-radius:7px;
                                cursor:pointer;
                                font-size:9px;
                            "
                        >
                            + Add Question
                        </button>

                    </div>


                    <div class="quiz-questions">

                        <div class="no-questions">

                            No questions added yet.

                        </div>

                    </div>

                </div>

            </div>

        </div>

    `;


    courseModules.appendChild(
        moduleBox
    );


    setupModule(
        moduleBox
    );


    refreshIcons();

}


// ==========================================
// MODULE SETUP
// ==========================================

function setupModule(
    moduleBox
) {

    const removeBtn =
        moduleBox.querySelector(
            ".remove-module-btn"
        );


    if (removeBtn) {

        removeBtn.addEventListener(

            "click",

            function() {

                moduleBox.remove();

                renumberModules();

            }

        );

    }


    const addVideoBtn =
        moduleBox.querySelector(
            ".add-video-btn"
        );


    if (addVideoBtn) {

        addVideoBtn.addEventListener(

            "click",

            function() {

                addVideo(
                    moduleBox
                );

            }

        );

    }


    const addQuestionBtn =
        moduleBox.querySelector(
            ".add-question-btn"
        );


    if (addQuestionBtn) {

        addQuestionBtn.addEventListener(

            "click",

            function() {

                addQuestion(
                    moduleBox
                );

            }

        );

    }

}


// ==========================================
// ADD VIDEO
// ==========================================

function addVideo(
    moduleBox
) {

    const container =
        moduleBox.querySelector(
            ".module-videos"
        );


    if (!container) {

        return;

    }


    const empty =
        container.querySelector(
            ".no-videos"
        );


    if (empty) {

        empty.remove();

    }


    const video =
        document.createElement(
            "div"
        );


    video.className =
        "course-video";


    video.style.cssText =
        `
        display:grid;
        grid-template-columns:1fr 1fr auto;
        gap:8px;
        align-items:end;
        margin-top:10px;
        padding:10px;
        background:#f8f9fc;
        border-radius:9px;
        `;


    video.innerHTML = `

        <div class="course-field">

            <label>
                Video Title
            </label>

            <input
                type="text"
                class="video-title"
                placeholder="Video title"
            >

        </div>


        <div class="course-field">

            <label>
                YouTube URL
            </label>

            <input
                type="url"
                class="video-url"
                placeholder="https://youtube.com/..."
            >

        </div>


        <button
            type="button"
            class="remove-video-btn"
            style="
                border:0;
                background:#f8eaea;
                color:#b13f3f;
                padding:9px;
                border-radius:7px;
                cursor:pointer;
            "
        >
            🗑
        </button>

    `;


    container.appendChild(
        video
    );


    const removeBtn =
        video.querySelector(
            ".remove-video-btn"
        );


    if (removeBtn) {

        removeBtn.addEventListener(

            "click",

            function() {

                video.remove();

            }

        );

    }

}


// ==========================================
// ADD QUESTION
// ==========================================

function addQuestion(
    moduleBox
) {

    const container =
        moduleBox.querySelector(
            ".quiz-questions"
        );


    if (!container) {

        return;

    }


    const empty =
        container.querySelector(
            ".no-questions"
        );


    if (empty) {

        empty.remove();

    }


    const number =
        container.querySelectorAll(
            ".quiz-question"
        ).length + 1;


    const questionBox =
        document.createElement(
            "div"
        );


    questionBox.className =
        "quiz-question";


    questionBox.style.cssText =
        `
        margin-top:12px;
        padding:14px;
        background:#f8f9fc;
        border-radius:10px;
        border:1px solid #edf0f5;
        `;


    questionBox.innerHTML = `

        <div
            style="
                display:flex;
                justify-content:space-between;
                align-items:center;
                margin-bottom:10px;
            "
        >

            <strong class="question-number">

                Question ${number}

            </strong>


            <button
                type="button"
                class="remove-question-btn"
                style="
                    border:0;
                    background:#f8eaea;
                    color:#b13f3f;
                    padding:6px 8px;
                    border-radius:6px;
                    cursor:pointer;
                    font-size:8px;
                "
            >
                Remove
            </button>

        </div>


        <div class="course-field">

            <label>
                Question
            </label>

            <textarea
                class="question-text"
                rows="3"
                placeholder="Enter question..."
            ></textarea>

        </div>


        <div
            style="
                display:grid;
                grid-template-columns:1fr 1fr;
                gap:8px;
                margin-top:10px;
            "
        >

            <div class="course-field">

                <label>
                    Option A
                </label>

                <input
                    type="text"
                    class="option-a"
                >

            </div>


            <div class="course-field">

                <label>
                    Option B
                </label>

                <input
                    type="text"
                    class="option-b"
                >

            </div>


            <div class="course-field">

                <label>
                    Option C
                </label>

                <input
                    type="text"
                    class="option-c"
                >

            </div>


            <div class="course-field">

                <label>
                    Option D
                </label>

                <input
                    type="text"
                    class="option-d"
                >

            </div>

        </div>


        <div
            style="
                display:grid;
                grid-template-columns:1fr 120px;
                gap:8px;
                margin-top:10px;
            "
        >

            <div class="course-field">

                <label>
                    Correct Answer
                </label>

                <select class="correct-answer">

                    <option value="">
                        Select answer
                    </option>

                    <option value="A">
                        Option A
                    </option>

                    <option value="B">
                        Option B
                    </option>

                    <option value="C">
                        Option C
                    </option>

                    <option value="D">
                        Option D
                    </option>

                </select>

            </div>


            <div class="course-field">

                <label>
                    Marks
                </label>

                <input
                    type="number"
                    class="question-marks"
                    value="1"
                    min="1"
                >

            </div>

        </div>

    `;


    container.appendChild(
        questionBox
    );


    const removeBtn =
        questionBox.querySelector(
            ".remove-question-btn"
        );


    if (removeBtn) {

        removeBtn.addEventListener(

            "click",

            function() {

                questionBox.remove();

                renumberQuestions(
                    moduleBox
                );

            }

        );

    }


    renumberQuestions(
        moduleBox
    );

}


// ==========================================
// RENUMBER MODULES
// ==========================================

function renumberModules() {

    const moduleElements =
        document.querySelectorAll(
            ".course-module"
        );


    moduleElements.forEach(

        function(
            module,
            index
        ) {

            module.dataset.module =
                index + 1;


            const label =
                module.querySelector(
                    ".module-number"
                );


            if (label) {

                label.textContent =
                    "MODULE " +
                    (index + 1);

            }

        }

    );


    moduleCount =
        moduleElements.length;

}


// ==========================================
// RENUMBER QUESTIONS
// ==========================================

function renumberQuestions(
    moduleBox
) {

    const questions =
        moduleBox.querySelectorAll(
            ".quiz-question"
        );


    questions.forEach(

        function(
            question,
            index
        ) {

            const label =
                question.querySelector(
                    ".question-number"
                );


            if (label) {

                label.textContent =
                    "Question " +
                    (index + 1);

            }

        }

    );

}


// ==========================================
// SAVE COURSE
// ==========================================

if (courseForm) {

    courseForm.addEventListener(
        "submit",
        saveCourse
    );

}


async function saveCourse(
    event
) {

    event.preventDefault();


    console.log(
        "Saving course..."
    );


    const title =
        document
            .getElementById(
                "courseTitle"
            )
            ?.value
            .trim();


    const category =
        document
            .getElementById(
                "courseCategory"
            )
            ?.value
            .trim();


    const level =
        document
            .getElementById(
                "courseLevel"
            )
            ?.value
            .trim();


    const duration =
        document
            .getElementById(
                "courseDuration"
            )
            ?.value
            .trim();


    const code =
        document
            .getElementById(
                "courseCode"
            )
            ?.value
            .trim();


    const description =
        document
            .getElementById(
                "courseDescription"
            )
            ?.value
            .trim();

    const price = Number(document.getElementById("coursePrice")?.value || 0);


    if (
        !title ||
        !category ||
        !level ||
        !description
    ) {

        alert(
            "Please complete the required course information."
        );

        return;

    }


    const saveButton =
        courseForm.querySelector(
            ".course-save-btn"
        );


    if (saveButton) {

        saveButton.disabled =
            true;

        saveButton.textContent =
            "Saving Course...";

    }


    try {
        let certificateTemplateUrl = null;
        const templateFile = document.getElementById("certificateTemplate")?.files?.[0];
        if (templateFile) {
            const safeName = `${Date.now()}-${templateFile.name.replace(/[^a-zA-Z0-9._-]/g,"_")}`;
            const up = await supabase.storage.from("certificate-templates").upload(`courses/${safeName}`, templateFile, {upsert:true,contentType:templateFile.type});
            if (up.error) throw up.error;
            certificateTemplateUrl = supabase.storage.from("certificate-templates").getPublicUrl(`courses/${safeName}`).data.publicUrl;
        }

        // ==================================
        // CREATE COURSE
        // ==================================

        const courseResult =
            await supabase

                .from("courses")

                .insert({

                    title:
                        title,

                    category:
                        category,

                    description:
                        description,

                    price:
                        price > 0 ? price : null,

                    icon:
                        "📚",

                    level:
                        level,

                    duration:
                        duration || null,

                    course_code:
                        code || null,

                    academy_code: document.getElementById("courseAcademyCode")?.value?.trim() || null,
                    consult_code: document.getElementById("courseConsultCode")?.value?.trim() || null,
                    cover_url: document.getElementById("courseCoverUrl")?.value?.trim() || null,

                    status:
                        "published",

                    certificate_template_url:
                        certificateTemplateUrl

                })

                .select()

                .single();


        if (courseResult.error) {

            throw courseResult.error;

        }


        const createdCourse =
            courseResult.data;


        console.log(
            "COURSE CREATED:",
            createdCourse
        );


        // ==================================
        // SAVE MODULES
        // ==================================

        const moduleElements =
            document.querySelectorAll(
                ".course-module"
            );


        for (
            let index = 0;
            index < moduleElements.length;
            index++
        ) {

            await saveNewModule(

                createdCourse.id,

                moduleElements[index],

                index + 1

            );

        }


        alert(
            "Course created successfully!"
        );


        resetCourseForm();

        closeCourseForm();


        await loadCourses();


    }

    catch (error) {

        console.error(
            "SAVE COURSE ERROR:",
            error
        );


        alert(
            "Course could not be saved.\n\n" +
            error.message
        );

    }

    finally {

        if (saveButton) {

            saveButton.disabled =
                false;

            saveButton.innerHTML =
                `
                <i data-lucide="save"></i>
                Save Course
                `;

            refreshIcons();

        }

    }

}


// ==========================================
// SAVE NEW MODULE
// ==========================================

async function saveNewModule(

    courseId,

    moduleElement,

    moduleNumber

) {

    const title =
        moduleElement
            .querySelector(
                ".module-title"
            )
            ?.value
            .trim();


    const content =
        moduleElement
            .querySelector(
                ".module-content"
            )
            ?.value
            .trim() || "";


    if (!title) {

        throw new Error(
            `Module ${moduleNumber} needs a title.`
        );

    }


    // ======================================
    // MODULE
    // ======================================

    const moduleResult =
        await supabase

            .from("course_modules")

            .insert({

                course_id:
                    courseId,

                module_number:
                    moduleNumber,

                title:
                    title,

                content:
                    content

            })

            .select()

            .single();


    if (moduleResult.error) {

        throw moduleResult.error;

    }


    const module =
        moduleResult.data;


    // ======================================
    // VIDEOS
    // ======================================

    const videoElements =
        moduleElement.querySelectorAll(
            ".course-video"
        );


    for (
        const videoElement
        of videoElements
    ) {

        const videoTitle =
            videoElement
                .querySelector(
                    ".video-title"
                )
                ?.value
                .trim();


        const videoUrl =
            videoElement
                .querySelector(
                    ".video-url"
                )
                ?.value
                .trim();


        if (!videoUrl) {

            continue;

        }


        const videoResult =
            await supabase

                .from("module_videos")

                .insert({

                    module_id:
                        module.id,

                    title:
                        videoTitle ||
                        "Course Video",

                    youtube_url:
                        videoUrl

                });


        if (videoResult.error) {

            throw videoResult.error;

        }

    }


    // ======================================
    // QUIZ
    // ======================================

    const quizTitle =
        moduleElement
            .querySelector(
                ".quiz-title"
            )
            ?.value
            .trim();


    const quizDescription =
        moduleElement
            .querySelector(
                ".quiz-description"
            )
            ?.value
            .trim();


    const passMark =
        Number(
            moduleElement
                .querySelector(
                    ".quiz-pass-mark"
                )
                ?.value || 50
        );


    const questionElements =
        moduleElement.querySelectorAll(
            ".quiz-question"
        );


    if (
        quizTitle ||
        questionElements.length > 0
    ) {

        const assessmentResult =
            await supabase

                .from("assessments")

                .insert({

                    course_id:
                        courseId,

                    module_id:
                        module.id,

                    title:
                        quizTitle ||
                        `Module ${moduleNumber} Quiz`,

                    description:
                        quizDescription ||
                        `Assessment for Module ${moduleNumber}.`,

                    assessment_type:
                        "quiz",

                    total_questions:
                        questionElements.length,

                    pass_mark:
                        passMark

                })

                .select()

                .single();


        if (assessmentResult.error) {

            throw assessmentResult.error;

        }


        for (
            let index = 0;
            index < questionElements.length;
            index++
        ) {

            await saveModuleQuestion(

                module.id,

                questionElements[index],

                index + 1

            );

        }

    }


    console.log(
        "MODULE SAVED:",
        module
    );

}


// ==========================================
// SAVE MODULE QUESTION
// ==========================================

async function saveModuleQuestion(

    moduleId,

    questionElement,

    questionNumber

) {

    const questionText =
        questionElement
            .querySelector(
                ".question-text"
            )
            ?.value
            .trim();


    const optionA =
        questionElement
            .querySelector(
                ".option-a"
            )
            ?.value
            .trim();


    const optionB =
        questionElement
            .querySelector(
                ".option-b"
            )
            ?.value
            .trim();


    const optionC =
        questionElement
            .querySelector(
                ".option-c"
            )
            ?.value
            .trim();


    const optionD =
        questionElement
            .querySelector(
                ".option-d"
            )
            ?.value
            .trim();


    const correctAnswer =
        questionElement
            .querySelector(
                ".correct-answer"
            )
            ?.value;


    if (
        !questionText ||
        !optionA ||
        !optionB ||
        !optionC ||
        !optionD ||
        !correctAnswer
    ) {

        throw new Error(
            `Question ${questionNumber} is incomplete.`
        );

    }


    const result =
        await supabase

            .from("module_questions")

            .insert({

                module_id:
                    moduleId,

                question_number:
                    questionNumber,

                question_text:
                    questionText,

                option_a:
                    optionA,

                option_b:
                    optionB,

                option_c:
                    optionC,

                option_d:
                    optionD,

                correct_answer:
                    correctAnswer

            });


    if (result.error) {

        throw result.error;

    }

}


// ==========================================
// COURSE MANAGEMENT MODAL
// ==========================================

async function openCourseManager(
    courseId
) {

    await ensureManagementModal();


    managementModal.classList.add(
        "show"
    );


    const body =
        managementModal.querySelector(
            ".management-modal-body"
        );


    body.innerHTML = `

        <div
            style="
                padding:35px;
                text-align:center;
                color:#8991a2;
            "
        >

            Loading course content...

        </div>

    `;


    try {

        const courseResult =
            await supabase

                .from("courses")

                .select("*")

                .eq(
                    "id",
                    courseId
                )

                .single();


        if (courseResult.error) {

            throw courseResult.error;

        }


        const modulesResult =
            await supabase

                .from("course_modules")

                .select("*")

                .eq(
                    "course_id",
                    courseId
                )

                .order(
                    "module_number",
                    {
                        ascending:true
                    }
                );


        if (modulesResult.error) {

            throw modulesResult.error;

        }


        renderCourseManager(

            courseResult.data,

            modulesResult.data || []

        );

    }

    catch (error) {

        console.error(
            "Course manager error:",
            error
        );


        body.innerHTML = `

            <div
                style="
                    padding:35px;
                    text-align:center;
                    color:#b13f3f;
                "
            >

                Unable to load course content.

                <br><br>

                ${escapeHTML(
                    error.message
                )}

            </div>

        `;

    }

}


// ==========================================
// CREATE MANAGEMENT MODAL
// ==========================================

async function ensureManagementModal() {

    if (managementModal) {

        return;

    }


    const modal =
        document.createElement(
            "div"
        );


    modal.id =
        "courseManagementModal";


    modal.className =
        "course-modal";


    modal.innerHTML = `

        <div
            class="course-modal-card"
            style="
                width:min(1100px,100%);
            "
        >

            <div
                class="course-modal-header"
            >

                <div>

                    <span
                        class="course-modal-label"
                    >
                        COURSE CONTENT MANAGEMENT
                    </span>

                    <h2>
                        Manage Course
                    </h2>

                    <p>
                        Manage modules, videos and quizzes.
                    </p>

                </div>


                <button
                    type="button"
                    class="course-close-btn management-close"
                >

                    ×

                </button>

            </div>


            <div
                class="management-modal-body"
            >

            </div>

        </div>

    `;


    document.body.appendChild(
        modal
    );


    managementModal =
        modal;


    const closeButton =
        modal.querySelector(
            ".management-close"
        );


    closeButton.addEventListener(

        "click",

        function() {

            modal.classList.remove(
                "show"
            );

        }

    );


    modal.addEventListener(

        "click",

        function(event) {

            if (
                event.target ===
                modal
            ) {

                modal.classList.remove(
                    "show"
                );

            }

        }

    );

}


// ==========================================
// RENDER COURSE MANAGER
// ==========================================

function renderCourseManager(

    course,

    modules

) {

    const body =
        managementModal.querySelector(
            ".management-modal-body"
        );


    body.innerHTML = `

        <div
            style="
                padding:25px;
            "
        >

            <div
                style="
                    display:flex;
                    justify-content:space-between;
                    align-items:center;
                    gap:15px;
                    margin-bottom:25px;
                    flex-wrap:wrap;
                "
            >

                <div>

                    <div
                        style="
                            font-size:9px;
                            color:#D4AF37;
                            font-weight:700;
                            text-transform:uppercase;
                        "
                    >
                        ${escapeHTML(
                            course.category ||
                            "Course"
                        )}
                    </div>


                    <h2
                        style="
                            margin:4px 0;
                            font-size:20px;
                        "
                    >
                        ${escapeHTML(
                            course.title
                        )}
                    </h2>


                    <p
                        style="
                            margin:0;
                            color:#8991a2;
                            font-size:10px;
                        "
                    >
                        ${modules.length}
                        module${modules.length === 1 ? "" : "s"}
                    </p>

                </div>


                <div style="display:flex;gap:7px;flex-wrap:wrap;justify-content:flex-end">
                <button type="button" id="editManagedCourse" style="border:1px solid #d4af37;background:#fffaf0;color:#071D49;padding:10px 14px;border-radius:8px;cursor:pointer;font-size:9px;font-weight:600">Edit Course Details</button>
                <button
                    type="button"
                    id="addManagedModule"
                    style="
                        border:0;
                        background:#071D49;
                        color:white;
                        padding:10px 14px;
                        border-radius:8px;
                        cursor:pointer;
                        font-size:9px;
                        font-weight:600;
                    "
                >

                    + Add Module

                </button>
                </div>

            </div>


            <div
                id="managedModules"
            >

                ${
                    modules.length === 0

                    ? `

                        <div
                            style="
                                padding:35px;
                                text-align:center;
                                background:#f8f9fc;
                                border-radius:12px;
                                color:#8991a2;
                                font-size:10px;
                            "
                        >

                            No modules created yet.

                            <br><br>

                            Click
                            <strong>
                                + Add Module
                            </strong>
                            to create the first module.

                        </div>

                    `

                    :

                    modules
                        .map(
                            module =>
                                renderManagedModule(
                                    module
                                )
                        )
                        .join("")

                }

            </div>

        </div>

    `;


    document.getElementById("editManagedCourse")?.addEventListener("click",()=>showEditManagedCourse(course));

    const addButton =
        document.getElementById(
            "addManagedModule"
        );


    if (addButton) {

        addButton.addEventListener(

            "click",

            function() {

                showAddManagedModule(
                    course.id
                );

            }

        );

    }


    refreshIcons();

}


// ==========================================
// EDIT COURSE DETAILS FROM MANAGE CONTENT
// ==========================================
function showEditManagedCourse(course) {
    const body=managementModal.querySelector(".management-modal-body");
    body.innerHTML=`<div style="padding:25px"><button type="button" id="backToManagedCourse" style="border:0;background:transparent;color:#071D49;cursor:pointer;font-size:10px;margin-bottom:15px">← Back to Course</button><h2 style="margin:0;font-size:18px">Edit Course Details</h2><p style="color:#8991a2;font-size:10px">The same core fields available when creating a course can be updated here.</p><div style="display:grid;grid-template-columns:repeat(2,1fr);gap:12px;margin-top:18px"><div class="course-field"><label>Course Title</label><input id="editCourseTitle" value="${escapeHTML(course.title||"")}"></div><div class="course-field"><label>Category</label><input id="editCourseCategory" value="${escapeHTML(course.category||"")}"></div><div class="course-field"><label>Course Level</label><input id="editCourseLevel" value="${escapeHTML(course.level||"")}"></div><div class="course-field"><label>Duration</label><input id="editCourseDuration" value="${escapeHTML(course.duration||"")}"></div><div class="course-field"><label>Course Code</label><input id="editCourseCode" value="${escapeHTML(course.course_code||"")}"></div><div class="course-field"><label>Academy Certificate Code</label><input id="editAcademyCode" value="${escapeHTML(course.academy_code||"")}"></div><div class="course-field"><label>Consult Code</label><input id="editConsultCode" value="${escapeHTML(course.consult_code||"")}"></div><div class="course-field"><label>Course Price (MWK)</label><input id="editCoursePrice" type="number" min="0" value="${escapeHTML(course.price??"")}"></div><div class="course-field" style="grid-column:1/-1"><label>Course Cover Page / Cover Image URL</label><input id="editCoverUrl" value="${escapeHTML(course.cover_url||"")}" placeholder="https://..."></div><div class="course-field" style="grid-column:1/-1"><label>Certificate Design Template (PNG/JPG)</label><input id="editCertificateTemplate" type="file" accept="image/png,image/jpeg"><small style="font-size:8px;color:#8991a2">Upload a new certificate background only when you want to replace the existing design.</small></div><div class="course-field" style="grid-column:1/-1"><label>Course Description</label><textarea id="editCourseDescription" rows="6">${escapeHTML(course.description||"")}</textarea></div></div><div style="margin-top:16px"><button type="button" id="saveManagedCourse" style="border:0;background:#071D49;color:#fff;padding:11px 15px;border-radius:8px;cursor:pointer;font-size:9px;font-weight:700">Save Course Details</button></div></div>`;
    document.getElementById("backToManagedCourse")?.addEventListener("click",()=>openCourseManager(course.id));
    document.getElementById("saveManagedCourse")?.addEventListener("click",async()=>{try{let certificateTemplateUrl=course.certificate_template_url||null;const file=document.getElementById("editCertificateTemplate")?.files?.[0];if(file){if(file.size>8*1024*1024)throw new Error("Certificate template must be 8 MB or smaller.");const safeName=`${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g,"_")}`;const up=await supabase.storage.from("certificate-templates").upload(`courses/${safeName}`,file,{upsert:true,contentType:file.type});if(up.error)throw up.error;certificateTemplateUrl=supabase.storage.from("certificate-templates").getPublicUrl(`courses/${safeName}`).data.publicUrl;}const r=await supabase.from("courses").update({title:document.getElementById("editCourseTitle").value.trim(),category:document.getElementById("editCourseCategory").value.trim(),level:document.getElementById("editCourseLevel").value.trim(),duration:document.getElementById("editCourseDuration").value.trim()||null,course_code:document.getElementById("editCourseCode").value.trim()||null,academy_code:document.getElementById("editAcademyCode").value.trim()||null,consult_code:document.getElementById("editConsultCode").value.trim()||null,price:Number(document.getElementById("editCoursePrice").value||0)||null,cover_url:document.getElementById("editCoverUrl").value.trim()||null,certificate_template_url:certificateTemplateUrl,description:document.getElementById("editCourseDescription").value.trim()}).eq("id",course.id);if(r.error)throw r.error;alert("Course details updated successfully.");await loadCourses();await openCourseManager(course.id);}catch(e){alert("Course details could not be updated.\n\n"+e.message)}});
}

// ==========================================
// MANAGED MODULE CARD
// ==========================================

function renderManagedModule(
    module
) {

    return `

        <div
            class="managed-module"
            data-module-id="${escapeHTML(module.id)}"
            style="
                border:1px solid #e5e9f0;
                border-radius:14px;
                margin-bottom:15px;
                overflow:hidden;
                background:white;
            "
        >

            <div
                style="
                    padding:16px;
                    background:#f8f9fc;
                    display:flex;
                    justify-content:space-between;
                    align-items:center;
                    gap:15px;
                    flex-wrap:wrap;
                "
            >

                <div>

                    <span
                        style="
                            font-size:8px;
                            color:#D4AF37;
                            font-weight:700;
                        "
                    >

                        MODULE
                        ${escapeHTML(
                            module.module_number
                        )}

                    </span>


                    <h3
                        style="
                            margin:4px 0 0;
                            font-size:14px;
                        "
                    >

                        ${escapeHTML(
                            module.title
                        )}

                    </h3>

                </div>


                <div
                    style="
                        display:flex;
                        gap:7px;
                    "
                >

                    <button
                        type="button"
                        class="edit-module-btn"
                        data-module-id="${escapeHTML(module.id)}"
                        style="
                            border:0;
                            background:#071D49;
                            color:white;
                            padding:7px 10px;
                            border-radius:7px;
                            cursor:pointer;
                            font-size:8px;
                        "
                    >
                        Edit
                    </button>


                    <button
                        type="button"
                        class="delete-module-btn"
                        data-module-id="${escapeHTML(module.id)}"
                        style="
                            border:0;
                            background:#f8eaea;
                            color:#b13f3f;
                            padding:7px 10px;
                            border-radius:7px;
                            cursor:pointer;
                            font-size:8px;
                        "
                    >
                        Delete
                    </button>

                </div>

            </div>


            <div
                style="
                    padding:16px;
                "
            >

                <div
                    style="
                        color:#596273;
                        font-size:10px;
                        line-height:1.7;
                        white-space:pre-wrap;
                    "
                >

                    ${escapeHTML(
                        module.content ||
                        "No learning content added."
                    )}

                </div>


                <div
                    style="
                        margin-top:15px;
                        display:flex;
                        gap:8px;
                        flex-wrap:wrap;
                    "
                >

                    <button
                        type="button"
                        class="module-resources-btn"
                        data-module-id="${escapeHTML(module.id)}"
                        style="
                            border:1px solid #e1e5ed;
                            background:white;
                            padding:7px 10px;
                            border-radius:7px;
                            cursor:pointer;
                            font-size:8px;
                        "
                    >
                        🎥 Videos
                    </button>


                    <button
                        type="button"
                        class="module-quiz-btn"
                        data-module-id="${escapeHTML(module.id)}"
                        style="
                            border:1px solid #e1e5ed;
                            background:white;
                            padding:7px 10px;
                            border-radius:7px;
                            cursor:pointer;
                            font-size:8px;
                        "
                    >
                        📝 Quiz
                    </button>

                </div>

            </div>

        </div>

    `;

}


// ==========================================
// ADD MANAGED MODULE
// ==========================================

function showAddManagedModule(
    courseId
) {

    const body =
        managementModal.querySelector(
            ".management-modal-body"
        );


    body.innerHTML = `

        <div
            style="
                padding:25px;
            "
        >

            <button
                type="button"
                id="backToModules"
                style="
                    border:0;
                    background:transparent;
                    color:#071D49;
                    cursor:pointer;
                    font-size:10px;
                    margin-bottom:15px;
                "
            >
                ← Back to Modules
            </button>


            <h2
                style="
                    margin:0 0 5px;
                    font-size:18px;
                "
            >
                Add New Module
            </h2>


            <p
                style="
                    color:#8991a2;
                    font-size:10px;
                "
            >
                Create the module content first.
                You can add its quiz after saving.
            </p>


            <div
                style="
                    margin-top:20px;
                    display:grid;
                    gap:15px;
                "
            >

                <div class="course-field">

                    <label>
                        Module Number
                    </label>

                    <input
                        id="managedModuleNumber"
                        type="number"
                        min="1"
                        placeholder="e.g. 1"
                    >

                </div>


                <div class="course-field">

                    <label>
                        Module Title
                    </label>

                    <input
                        id="managedModuleTitle"
                        type="text"
                        placeholder="e.g. Introduction to Environmental Safety"
                    >

                </div>


                <div class="course-field">
                    <label>Learning Content</label>
                    <textarea id="managedModuleContent" rows="10" placeholder="Enter the module learning material..."></textarea>
                </div>

                <div style="padding:15px;border:1px solid #edf0f5;border-radius:12px;background:#fbfcfe">
                    <strong style="font-size:10px;color:#071D49">Module Resources</strong>
                    <div class="course-field" style="margin-top:12px"><label>YouTube Video Link</label><input id="managedModuleYoutube" type="url" placeholder="https://youtube.com/watch?v=..."></div>
                    <div class="course-field" style="margin-top:12px"><label>PDF / Word / Document</label><input id="managedModuleDocument" type="file" accept="application/pdf,.doc,.docx,.pdf"></div>
                </div>

                <div style="padding:15px;border:1px solid #edf0f5;border-radius:12px;background:#fbfcfe">
                    <strong style="font-size:10px;color:#071D49">Module Quiz</strong>
                    <div style="display:grid;grid-template-columns:2fr 120px;gap:10px;margin-top:12px"><div class="course-field"><label>Quiz Title</label><input id="managedQuizTitle" placeholder="e.g. Module 1 Quiz"></div><div class="course-field"><label>Pass Mark %</label><input id="managedQuizPass" type="number" min="0" max="100" value="60"></div></div>
                    <div class="course-field" style="margin-top:10px"><label>Quiz Description</label><textarea id="managedQuizDescription" rows="2" placeholder="Describe the quiz..."></textarea></div>
                    <small style="font-size:8px;color:#8991a2">After saving, use the module Quiz button to add and manage its questions.</small>
                </div>

                <button
                    type="button"
                    id="saveManagedModule"
                    style="
                        border:0;
                        background:#071D49;
                        color:white;
                        padding:11px 15px;
                        border-radius:8px;
                        cursor:pointer;
                        font-size:9px;
                        font-weight:600;
                    "
                >
                    Save Module
                </button>

            </div>

        </div>

    `;


    const backButton =
        document.getElementById(
            "backToModules"
        );


    backButton.addEventListener(

        "click",

        function() {

            openCourseManager(
                courseId
            );

        }

    );


    const saveButton =
        document.getElementById(
            "saveManagedModule"
        );


    saveButton.addEventListener(

        "click",

        async function() {

            const number =
                Number(
                    document
                        .getElementById(
                            "managedModuleNumber"
                        )
                        .value
                );


            const title =
                document
                    .getElementById(
                        "managedModuleTitle"
                    )
                    .value
                    .trim();


            const content =
                document
                    .getElementById(
                        "managedModuleContent"
                    )
                    .value
                    .trim();


            if (
                !number ||
                !title
            ) {

                alert(
                    "Please enter the module number and title."
                );

                return;

            }


            saveButton.disabled =
                true;

            saveButton.textContent =
                "Saving...";


            try {

                const result = await supabase.from("course_modules").insert({course_id:courseId,module_number:number,title,content}).select("id").single();
                if (result.error) throw result.error;
                const moduleId=result.data.id;
                const youtube=document.getElementById("managedModuleYoutube")?.value.trim();
                if(youtube){const vr=await supabase.from("module_videos").insert({module_id:moduleId,title:"Module Video",youtube_url:youtube});if(vr.error)throw vr.error;}
                const doc=document.getElementById("managedModuleDocument")?.files?.[0];
                if(doc){if(doc.size>15*1024*1024)throw new Error("Document must be 15 MB or smaller.");const safeName=doc.name.replace(/[^a-zA-Z0-9._-]/g,"_");const path=`${courseId}/${moduleId}/${Date.now()}-${safeName}`;const up=await supabase.storage.from("module-documents").upload(path,doc,{upsert:false,contentType:doc.type||"application/octet-stream"});if(up.error)throw up.error;const url=supabase.storage.from("module-documents").getPublicUrl(path).data.publicUrl;const dr=await supabase.from("module_documents").insert({module_id:moduleId,name:doc.name,file_url:url});if(dr.error)throw dr.error;}
                const quizTitle=document.getElementById("managedQuizTitle")?.value.trim();
                if(quizTitle){const qr=await supabase.from("assessments").insert({course_id:courseId,module_id:moduleId,title:quizTitle,description:document.getElementById("managedQuizDescription")?.value.trim()||null,assessment_type:"quiz",pass_mark:Number(document.getElementById("managedQuizPass")?.value||60),total_questions:0}).select("id").single();if(qr.error)throw qr.error;}


                alert(
                    "Module created successfully!"
                );


                await openCourseManager(
                    courseId
                );

            }

            catch (error) {

                console.error(
                    "Add module error:",
                    error
                );


                alert(
                    "Module could not be created.\n\n" +
                    error.message
                );


                saveButton.disabled =
                    false;

                saveButton.textContent =
                    "Save Module";

            }

        }

    );

}


// ==========================================
// EDIT MODULE
// ==========================================

async function editModule(
    moduleId
) {

    const result =
        await supabase

            .from("course_modules")

            .select("*")

            .eq(
                "id",
                moduleId
            )

            .single();


    if (result.error) {

        alert(
            result.error.message
        );

        return;

    }


    const module =
        result.data;


    const body =
        managementModal.querySelector(
            ".management-modal-body"
        );


    body.innerHTML = `

        <div
            style="
                padding:25px;
            "
        >

            <button
                type="button"
                id="backToModuleManager"
                style="
                    border:0;
                    background:transparent;
                    color:#071D49;
                    cursor:pointer;
                    font-size:10px;
                    margin-bottom:15px;
                "
            >
                ← Back
            </button>


            <h2
                style="
                    margin:0;
                    font-size:18px;
                "
            >
                Edit Module ${escapeHTML(
                    module.module_number
                )}
            </h2>


            <div
                style="
                    display:grid;
                    gap:15px;
                    margin-top:20px;
                "
            >

                <div class="course-field">

                    <label>
                        Module Number
                    </label>

                    <input
                        id="editModuleNumber"
                        type="number"
                        value="${escapeHTML(module.module_number)}"
                    >

                </div>


                <div class="course-field">

                    <label>
                        Module Title
                    </label>

                    <input
                        id="editModuleTitle"
                        type="text"
                        value="${escapeHTML(module.title)}"
                    >

                </div>


                <div class="course-field">

                    <label>
                        Learning Content
                    </label>

                    <textarea
                        id="editModuleContent"
                        rows="14"
                    >${escapeHTML(module.content || "")}</textarea>

                </div>


                <button
                    type="button"
                    id="updateManagedModule"
                    style="
                        border:0;
                        background:#071D49;
                        color:white;
                        padding:11px;
                        border-radius:8px;
                        cursor:pointer;
                        font-size:9px;
                    "
                >
                    Save Changes
                </button>

            </div>

        </div>

    `;


    document
        .getElementById(
            "backToModuleManager"
        )
        .addEventListener(

            "click",

            function() {

                openCourseManager(
                    module.course_id
                );

            }

        );


    document
        .getElementById(
            "updateManagedModule"
        )
        .addEventListener(

            "click",

            async function() {

                const number =
                    Number(
                        document
                            .getElementById(
                                "editModuleNumber"
                            )
                            .value
                    );


                const title =
                    document
                        .getElementById(
                            "editModuleTitle"
                        )
                        .value
                        .trim();


                const content =
                    document
                        .getElementById(
                            "editModuleContent"
                        )
                        .value
                        .trim();


                if (
                    !number ||
                    !title
                ) {

                    alert(
                        "Module number and title are required."
                    );

                    return;

                }


                const updateResult =
                    await supabase

                        .from("course_modules")

                        .update({

                            module_number:
                                number,

                            title:
                                title,

                            content:
                                content

                        })

                        .eq(
                            "id",
                            moduleId
                        );


                if (updateResult.error) {

                    alert(
                        updateResult.error.message
                    );

                    return;

                }


                alert(
                    "Module updated successfully!"
                );


                openCourseManager(
                    module.course_id
                );

            }

        );

}


// ==========================================
// DELETE MODULE
// ==========================================

async function deleteModule(
    moduleId
) {

    const confirmed =
        confirm(
            "Delete this module and its quiz content?"
        );


    if (!confirmed) {

        return;

    }


    try {

        const moduleResult =
            await supabase

                .from("course_modules")

                .select(
                    "course_id"
                )

                .eq(
                    "id",
                    moduleId
                )

                .single();


        if (moduleResult.error) {

            throw moduleResult.error;

        }


        const courseId =
            moduleResult.data.course_id;


        await supabase

            .from("module_questions")

            .delete()

            .eq(
                "module_id",
                moduleId
            );


        await supabase

            .from("module_videos")

            .delete()

            .eq(
                "module_id",
                moduleId
            );


        await supabase

            .from("module_documents")

            .delete()

            .eq(
                "module_id",
                moduleId
            );


        await supabase

            .from("assessments")

            .delete()

            .eq(
                "module_id",
                moduleId
            );


        const deleteResult =
            await supabase

                .from("course_modules")

                .delete()

                .eq(
                    "id",
                    moduleId
                );


        if (deleteResult.error) {

            throw deleteResult.error;

        }


        alert(
            "Module deleted successfully."
        );


        await openCourseManager(
            courseId
        );


        await loadCourses();

    }

    catch (error) {

        console.error(
            "Delete module error:",
            error
        );


        alert(
            "Module could not be deleted.\n\n" +
            error.message
        );

    }

}


// ==========================================
// MODULE QUIZ MANAGER
// ==========================================

async function openModuleQuizManager(
    moduleId
) {

    const moduleResult =
        await supabase

            .from("course_modules")

            .select("*")

            .eq(
                "id",
                moduleId
            )

            .single();


    if (moduleResult.error) {

        alert(
            moduleResult.error.message
        );

        return;

    }


    const module =
        moduleResult.data;


    const assessmentResult =
        await supabase

            .from("assessments")

            .select("*")

            .eq(
                "module_id",
                moduleId
            )

            .eq(
                "assessment_type",
                "quiz"
            )

            .maybeSingle();


    if (assessmentResult.error) {

        console.error(
            assessmentResult.error
        );

    }


    const assessment =
        assessmentResult.data;


    let questions = [];


    if (assessment) {

        const questionsResult =
            await supabase

                .from("module_questions")

                .select("*")

                .eq(
                    "module_id",
                    moduleId
                )

                .order(
                    "question_number",
                    {
                        ascending:true
                    }
                );


        if (questionsResult.error) {

            throw questionsResult.error;

        }


        questions =
            questionsResult.data || [];

    }


    renderModuleQuizManager(

        module,

        assessment,

        questions

    );

}


// ==========================================
// RENDER QUIZ MANAGER
// ==========================================

function renderModuleQuizManager(

    module,

    assessment,

    questions

) {

    const body =
        managementModal.querySelector(
            ".management-modal-body"
        );


    body.innerHTML = `

        <div
            style="
                padding:25px;
            "
        >

            <button
                type="button"
                id="backQuizManager"
                style="
                    border:0;
                    background:transparent;
                    color:#071D49;
                    cursor:pointer;
                    font-size:10px;
                    margin-bottom:15px;
                "
            >
                ← Back to Module
            </button>


            <div>

                <span
                    style="
                        font-size:8px;
                        color:#D4AF37;
                        font-weight:700;
                    "
                >
                    MODULE ${escapeHTML(
                        module.module_number
                    )}
                </span>


                <h2
                    style="
                        margin:4px 0;
                        font-size:18px;
                    "
                >
                    ${escapeHTML(
                        module.title
                    )} — Quiz
                </h2>

            </div>


            <div
                style="
                    margin-top:20px;
                    padding:16px;
                    background:#f8f9fc;
                    border-radius:12px;
                "
            >

                <div
                    style="
                        display:grid;
                        grid-template-columns:1fr 130px;
                        gap:10px;
                    "
                >

                    <div class="course-field">

                        <label>
                            Quiz Title
                        </label>

                        <input
                            id="managedQuizTitle"
                            value="${escapeHTML(
                                assessment?.title ||
                                `Module ${module.module_number} Quiz`
                            )}"
                        >

                    </div>


                    <div class="course-field">

                        <label>
                            Pass Mark %
                        </label>

                        <input
                            id="managedQuizPassMark"
                            type="number"
                            min="0"
                            max="100"
                            value="${escapeHTML(
                                assessment?.pass_mark ??
                                50
                            )}"
                        >

                    </div>

                </div>


                <div
                    class="course-field"
                    style="margin-top:10px;"
                >

                    <label>
                        Description
                    </label>

                    <textarea
                        id="managedQuizDescription"
                        rows="3"
                    >${escapeHTML(
                        assessment?.description || ""
                    )}</textarea>

                </div>

            </div>


            <div
                style="
                    margin-top:20px;
                "
            >

                <div
                    style="
                        display:flex;
                        justify-content:space-between;
                        align-items:center;
                        gap:10px;
                        margin-bottom:10px;
                    "
                >

                    <strong>
                        Questions
                    </strong>


                    <button
                        type="button"
                        id="managedAddQuestion"
                        style="
                            border:0;
                            background:#071D49;
                            color:white;
                            padding:8px 11px;
                            border-radius:7px;
                            cursor:pointer;
                            font-size:8px;
                        "
                    >
                        + Add Question
                    </button>

                </div>


                <div
                    id="managedQuizQuestions"
                >

                    ${
                        questions.length === 0

                        ?

                        `

                            <div
                                style="
                                    padding:25px;
                                    background:#f8f9fc;
                                    text-align:center;
                                    border-radius:10px;
                                    color:#8991a2;
                                    font-size:9px;
                                "
                            >

                                No questions added yet.

                            </div>

                        `

                        :

                        questions
                            .map(
                                (
                                    question,
                                    index
                                ) =>
                                    renderManagedQuestion(
                                        question,
                                        index + 1
                                    )
                            )
                            .join("")

                    }

                </div>

            </div>


            <button
                type="button"
                id="saveManagedQuiz"
                style="
                    width:100%;
                    margin-top:20px;
                    border:0;
                    background:#071D49;
                    color:white;
                    padding:12px;
                    border-radius:8px;
                    cursor:pointer;
                    font-size:9px;
                    font-weight:600;
                "
            >
                Save Quiz
            </button>

        </div>

    `;


    document
        .getElementById(
            "backQuizManager"
        )
        .addEventListener(

            "click",

            function() {

                openCourseManager(
                    module.course_id
                );

            }

        );


    document
        .getElementById(
            "managedAddQuestion"
        )
        .addEventListener(

            "click",

            function() {

                addManagedQuestion();

            }

        );


    document
        .getElementById(
            "saveManagedQuiz"
        )
        .addEventListener(

            "click",

            function() {

                saveManagedQuiz(
                    module,
                    assessment
                );

            }

        );

}


// ==========================================
// MANAGED QUESTION
// ==========================================

function renderManagedQuestion(
    question,
    number
) {

    return `

        <div
            class="managed-question"
            style="
                padding:14px;
                background:#f8f9fc;
                border:1px solid #edf0f5;
                border-radius:10px;
                margin-bottom:10px;
            "
        >

            <div
                style="
                    display:flex;
                    justify-content:space-between;
                    margin-bottom:10px;
                "
            >

                <strong class="managed-question-number">

                    Question ${number}

                </strong>


                <button
                    type="button"
                    class="remove-managed-question"
                    style="
                        border:0;
                        background:#f8eaea;
                        color:#b13f3f;
                        padding:5px 7px;
                        border-radius:5px;
                        cursor:pointer;
                        font-size:8px;
                    "
                >
                    Remove
                </button>

            </div>


            <div class="course-field">

                <label>
                    Question
                </label>

                <textarea
                    class="managed-question-text"
                    rows="3"
                >${escapeHTML(
                    question?.question_text || ""
                )}</textarea>

            </div>


            <div
                style="
                    display:grid;
                    grid-template-columns:1fr 1fr;
                    gap:8px;
                    margin-top:8px;
                "
            >

                <input
                    class="managed-option-a"
                    placeholder="Option A"
                    value="${escapeHTML(
                        question?.option_a || ""
                    )}"
                >

                <input
                    class="managed-option-b"
                    placeholder="Option B"
                    value="${escapeHTML(
                        question?.option_b || ""
                    )}"
                >

                <input
                    class="managed-option-c"
                    placeholder="Option C"
                    value="${escapeHTML(
                        question?.option_c || ""
                    )}"
                >

                <input
                    class="managed-option-d"
                    placeholder="Option D"
                    value="${escapeHTML(
                        question?.option_d || ""
                    )}"
                >

            </div>


            <div
                style="
                    display:grid;
                    grid-template-columns:1fr 100px;
                    gap:8px;
                    margin-top:8px;
                "
            >

                <select class="managed-correct-answer">

                    <option value="">
                        Select correct answer
                    </option>

                    <option
                        value="A"
                        ${
                            question?.correct_answer === "A"
                            ? "selected"
                            : ""
                        }
                    >
                        Option A
                    </option>

                    <option
                        value="B"
                        ${
                            question?.correct_answer === "B"
                            ? "selected"
                            : ""
                        }
                    >
                        Option B
                    </option>

                    <option
                        value="C"
                        ${
                            question?.correct_answer === "C"
                            ? "selected"
                            : ""
                        }
                    >
                        Option C
                    </option>

                    <option
                        value="D"
                        ${
                            question?.correct_answer === "D"
                            ? "selected"
                            : ""
                        }
                    >
                        Option D
                    </option>

                </select>


                <input
                    type="number"
                    class="managed-question-marks"
                    min="1"
                    value="1"
                    placeholder="Marks"
                >

            </div>

        </div>

    `;

}


// ==========================================
// ADD MANAGED QUESTION
// ==========================================

function addManagedQuestion() {

    const container =
        document.getElementById(
            "managedQuizQuestions"
        );


    const empty =
        container.querySelector(
            "div[style*='text-align:center']"
        );


    if (empty) {

        empty.remove();

    }


    const number =
        container.querySelectorAll(
            ".managed-question"
        ).length + 1;


    const wrapper =
        document.createElement(
            "div"
        );


    wrapper.innerHTML =
        renderManagedQuestion(
            null,
            number
        );


    const question =
        wrapper.firstElementChild;


    container.appendChild(
        question
    );


    const removeButton =
        question.querySelector(
            ".remove-managed-question"
        );


    removeButton.addEventListener(

        "click",

        function() {

            question.remove();

            renumberManagedQuestions();

        }

    );

}


// ==========================================
// RENUMBER MANAGED QUESTIONS
// ==========================================

function renumberManagedQuestions() {

    const questions =
        document.querySelectorAll(
            ".managed-question"
        );


    questions.forEach(

        function(
            question,
            index
        ) {

            const label =
                question.querySelector(
                    ".managed-question-number"
                );


            if (label) {

                label.textContent =
                    "Question " +
                    (index + 1);

            }

        }

    );

}


// ==========================================
// SAVE MANAGED QUIZ
// ==========================================

async function saveManagedQuiz(

    module,

    existingAssessment

) {

    const title =
        document
            .getElementById(
                "managedQuizTitle"
            )
            .value
            .trim();


    const description =
        document
            .getElementById(
                "managedQuizDescription"
            )
            .value
            .trim();


    const passMark =
        Number(
            document
                .getElementById(
                    "managedQuizPassMark"
                )
                .value || 50
        );


    const questionElements =
        document.querySelectorAll(
            ".managed-question"
        );


    if (!title) {

        alert(
            "Please enter a quiz title."
        );

        return;

    }


    const saveButton =
        document.getElementById(
            "saveManagedQuiz"
        );


    saveButton.disabled =
        true;

    saveButton.textContent =
        "Saving Quiz...";


    try {

        let assessmentId =
            existingAssessment?.id;


        // ==================================
        // CREATE OR UPDATE ASSESSMENT
        // ==================================

        if (assessmentId) {

            const updateResult =
                await supabase

                    .from("assessments")

                    .update({

                        title:
                            title,

                        description:
                            description,

                        total_questions:
                            questionElements.length,

                        pass_mark:
                            passMark

                    })

                    .eq(
                        "id",
                        assessmentId
                    );


            if (updateResult.error) {

                throw updateResult.error;

            }

        }

        else {

            const insertResult =
                await supabase

                    .from("assessments")

                    .insert({

                        course_id:
                            module.course_id,

                        module_id:
                            module.id,

                        title:
                            title,

                        description:
                            description,

                        assessment_type:
                            "quiz",

                        total_questions:
                            questionElements.length,

                        pass_mark:
                            passMark

                    })

                    .select()

                    .single();


            if (insertResult.error) {

                throw insertResult.error;

            }


            assessmentId =
                insertResult.data.id;

        }


        // ==================================
        // REPLACE QUESTIONS
        // ==================================

        const deleteResult =
            await supabase

                .from("module_questions")

                .delete()

                .eq(
                    "module_id",
                    module.id
                );


        if (deleteResult.error) {

            throw deleteResult.error;

        }


        // ==================================
        // INSERT QUESTIONS
        // ==================================

        for (
            let index = 0;
            index < questionElements.length;
            index++
        ) {

            const element =
                questionElements[index];


            const questionText =
                element
                    .querySelector(
                        ".managed-question-text"
                    )
                    .value
                    .trim();


            const optionA =
                element
                    .querySelector(
                        ".managed-option-a"
                    )
                    .value
                    .trim();


            const optionB =
                element
                    .querySelector(
                        ".managed-option-b"
                    )
                    .value
                    .trim();


            const optionC =
                element
                    .querySelector(
                        ".managed-option-c"
                    )
                    .value
                    .trim();


            const optionD =
                element
                    .querySelector(
                        ".managed-option-d"
                    )
                    .value
                    .trim();


            const correctAnswer =
                element
                    .querySelector(
                        ".managed-correct-answer"
                    )
                    .value;


            if (
                !questionText ||
                !optionA ||
                !optionB ||
                !optionC ||
                !optionD ||
                !correctAnswer
            ) {

                throw new Error(
                    `Question ${index + 1} is incomplete.`
                );

            }


            const insertQuestion =
                await supabase

                    .from("module_questions")

                    .insert({

                        module_id:
                            module.id,

                        question_number:
                            index + 1,

                        question_text:
                            questionText,

                        option_a:
                            optionA,

                        option_b:
                            optionB,

                        option_c:
                            optionC,

                        option_d:
                            optionD,

                        correct_answer:
                            correctAnswer

                    });


            if (
                insertQuestion.error
            ) {

                throw insertQuestion.error;

            }

        }


        alert(
            "Module quiz saved successfully!"
        );


        await openModuleQuizManager(
            module.id
        );

    }

    catch (error) {

        console.error(
            "Save quiz error:",
            error
        );


        alert(
            "Quiz could not be saved.\n\n" +
            error.message
        );

    }

    finally {

        saveButton.disabled =
            false;

        saveButton.textContent =
            "Save Quiz";

    }

}


// ==========================================
// MODULE RESOURCES
// ==========================================

async function openModuleResources(
    moduleId
) {

    const moduleResult =
        await supabase

            .from("course_modules")

            .select("*")

            .eq(
                "id",
                moduleId
            )

            .single();


    if (moduleResult.error) {

        alert(
            moduleResult.error.message
        );

        return;

    }


    const module =
        moduleResult.data;


    const videosResult =
        await supabase

            .from("module_videos")

            .select("*")

            .eq(
                "module_id",
                moduleId
            )

            .order(
                "created_at",
                {
                    ascending:true
                }
            );


    const videos =
        videosResult.data || [];


    const body =
        managementModal.querySelector(
            ".management-modal-body"
        );


    body.innerHTML = `

        <div
            style="
                padding:25px;
            "
        >

            <button
                type="button"
                id="backResources"
                style="
                    border:0;
                    background:transparent;
                    color:#071D49;
                    cursor:pointer;
                    font-size:10px;
                    margin-bottom:15px;
                "
            >
                ← Back
            </button>


            <h2
                style="
                    margin:0;
                    font-size:18px;
                "
            >
                Module Videos
            </h2>


            <div
                id="resourceVideos"
                style="
                    margin-top:20px;
                "
            >

                ${
                    videos.length === 0

                    ?

                    `

                        <div
                            style="
                                padding:20px;
                                background:#f8f9fc;
                                border-radius:10px;
                                text-align:center;
                                color:#8991a2;
                                font-size:9px;
                            "
                        >

                            No videos added.

                        </div>

                    `

                    :

                    videos
                        .map(
                            video =>
                                `
                                <div
                                    class="existing-video"
                                    data-video-id="${escapeHTML(video.id)}"
                                    style="
                                        display:flex;
                                        justify-content:space-between;
                                        gap:10px;
                                        align-items:center;
                                        padding:12px;
                                        background:#f8f9fc;
                                        border-radius:9px;
                                        margin-bottom:8px;
                                    "
                                >

                                    <div>

                                        <strong
                                            style="font-size:10px;"
                                        >
                                            ${escapeHTML(
                                                video.title ||
                                                "Video"
                                            )}
                                        </strong>

                                        <div
                                            style="
                                                font-size:8px;
                                                color:#8991a2;
                                                word-break:break-all;
                                            "
                                        >
                                            ${escapeHTML(
                                                video.youtube_url
                                            )}
                                        </div>

                                    </div>


                                    <button
                                        type="button"
                                        class="delete-video-btn"
                                        data-video-id="${escapeHTML(video.id)}"
                                        style="
                                            border:0;
                                            background:#f8eaea;
                                            color:#b13f3f;
                                            padding:7px;
                                            border-radius:6px;
                                            cursor:pointer;
                                        "
                                    >
                                        🗑
                                    </button>

                                </div>
                                `
                        )
                        .join("")

                }

            </div>


            <div
                style="
                    margin-top:20px;
                    padding:15px;
                    background:#f8f9fc;
                    border-radius:10px;
                "
            >

                <strong>
                    Add Video
                </strong>


                <div
                    class="course-field"
                    style="margin-top:10px;"
                >

                    <label>
                        Video Title
                    </label>

                    <input
                        id="resourceVideoTitle"
                        placeholder="Video title"
                    >

                </div>


                <div
                    class="course-field"
                    style="margin-top:10px;"
                >

                    <label>
                        YouTube URL
                    </label>

                    <input
                        id="resourceVideoURL"
                        placeholder="https://youtube.com/..."
                    >

                </div>


                <button
                    type="button"
                    id="saveResourceVideo"
                    style="
                        margin-top:10px;
                        border:0;
                        background:#071D49;
                        color:white;
                        padding:9px 12px;
                        border-radius:7px;
                        cursor:pointer;
                        font-size:8px;
                    "
                >
                    Add Video
                </button>

            </div>

        </div>

    `;


    document
        .getElementById(
            "backResources"
        )
        .addEventListener(

            "click",

            function() {

                openCourseManager(
                    module.course_id
                );

            }

        );


    document
        .getElementById(
            "saveResourceVideo"
        )
        .addEventListener(

            "click",

            async function() {

                const title =
                    document
                        .getElementById(
                            "resourceVideoTitle"
                        )
                        .value
                        .trim();


                const url =
                    document
                        .getElementById(
                            "resourceVideoURL"
                        )
                        .value
                        .trim();


                if (!url) {

                    alert(
                        "Please enter the YouTube URL."
                    );

                    return;

                }


                const result =
                    await supabase

                        .from("module_videos")

                        .insert({

                            module_id:
                                module.id,

                            title:
                                title ||
                                "Course Video",

                            youtube_url:
                                url

                        });


                if (result.error) {

                    alert(
                        result.error.message
                    );

                    return;

                }


                openModuleResources(
                    module.id
                );

            }

        );


    body
        .querySelectorAll(
            ".delete-video-btn"
        )
        .forEach(

            function(button) {

                button.addEventListener(

                    "click",

                    async function() {

                        const confirmed =
                            confirm(
                                "Delete this video?"
                            );


                        if (!confirmed) {

                            return;

                        }


                        const result =
                            await supabase

                                .from("module_videos")

                                .delete()

                                .eq(
                                    "id",
                                    button.dataset.videoId
                                );


                        if (result.error) {

                            alert(
                                result.error.message
                            );

                            return;

                        }


                        openModuleResources(
                            module.id
                        );

                    }

                );

            }

        );

}


// ==========================================
// MANAGEMENT EVENT DELEGATION
// ==========================================

document.addEventListener(

    "click",

    function(event) {

        const editButton =
            event.target.closest(
                ".edit-module-btn"
            );


        if (editButton) {

            editModule(
                editButton.dataset.moduleId
            );

            return;

        }


        const deleteButton =
            event.target.closest(
                ".delete-module-btn"
            );


        if (deleteButton) {

            deleteModule(
                deleteButton.dataset.moduleId
            );

            return;

        }


        const resourceButton =
            event.target.closest(
                ".module-resources-btn"
            );


        if (resourceButton) {

            openModuleResources(
                resourceButton.dataset.moduleId
            );

            return;

        }


        const quizButton =
            event.target.closest(
                ".module-quiz-btn"
            );


        if (quizButton) {

            openModuleQuizManager(
                quizButton.dataset.moduleId
            );

            return;

        }

    }

);

// ==========================================
// PAYMENTS MANAGEMENT
// ==========================================

async function openPaymentsManager() {

    await ensureManagementModal();

    managementModal.classList.add("show");


    const body =
        managementModal.querySelector(
            ".management-modal-body"
        );


    body.innerHTML = `

        <div style="padding:25px;">

            <div
                style="
                    display:flex;
                    justify-content:space-between;
                    align-items:center;
                    gap:10px;
                    margin-bottom:20px;
                "
            >

                <div>

                    <span
                        style="
                            font-size:8px;
                            color:#D4AF37;
                            font-weight:700;
                            letter-spacing:1px;
                        "
                    >
                        FINANCIAL MANAGEMENT
                    </span>

                    <h2
                        style="
                            margin:4px 0 0;
                            font-size:18px;
                            color:#071D49;
                        "
                    >
                        Payment Management
                    </h2>

                    <p
                        style="
                            margin:5px 0 0;
                            color:#8991a2;
                            font-size:9px;
                        "
                    >
                        Review, verify and approve student course payments.
                    </p>

                </div>


                <button
                    type="button"
                    id="closePaymentsManager"
                    style="
                        width:34px;
                        height:34px;
                        border:0;
                        border-radius:8px;
                        background:#eef2f9;
                        color:#071D49;
                        cursor:pointer;
                    "
                >
                    <i data-lucide="x"></i>
                </button>

            </div>


            <div
                style="
                    display:grid;
                    grid-template-columns:
                        repeat(3, 1fr);
                    gap:10px;
                    margin-bottom:20px;
                "
            >

                <div
                    style="
                        padding:14px;
                        background:#fff8e5;
                        border:1px solid #f2df9e;
                        border-radius:10px;
                    "
                >

                    <div
                        style="
                            font-size:8px;
                            color:#8991a2;
                        "
                    >
                        Pending
                    </div>

                    <strong
                        id="paymentsPendingCount"
                        style="
                            display:block;
                            margin-top:4px;
                            font-size:20px;
                            color:#071D49;
                        "
                    >
                        0
                    </strong>

                </div>


                <div
                    style="
                        padding:14px;
                        background:#eef9f2;
                        border:1px solid #d6eddf;
                        border-radius:10px;
                    "
                >

                    <div
                        style="
                            font-size:8px;
                            color:#8991a2;
                        "
                    >
                        Approved
                    </div>

                    <strong
                        id="paymentsApprovedCount"
                        style="
                            display:block;
                            margin-top:4px;
                            font-size:20px;
                            color:#28764b;
                        "
                    >
                        0
                    </strong>

                </div>


                <div
                    style="
                        padding:14px;
                        background:#f9eeee;
                        border:1px solid #efd8d8;
                        border-radius:10px;
                    "
                >

                    <div
                        style="
                            font-size:8px;
                            color:#8991a2;
                        "
                    >
                        Rejected
                    </div>

                    <strong
                        id="paymentsRejectedCount"
                        style="
                            display:block;
                            margin-top:4px;
                            font-size:20px;
                            color:#b13f3f;
                        "
                    >
                        0
                    </strong>

                </div>

            </div>


            <div
                style="
                    display:flex;
                    justify-content:space-between;
                    align-items:center;
                    margin-bottom:10px;
                "
            >

                <strong
                    style="
                        font-size:11px;
                        color:#071D49;
                    "
                >
                    Payment Records
                </strong>


                <button
                    type="button"
                    id="refreshPaymentsBtn"
                    style="
                        border:0;
                        background:#071D49;
                        color:white;
                        padding:8px 11px;
                        border-radius:7px;
                        cursor:pointer;
                        font-size:8px;
                    "
                >
                    ↻ Refresh
                </button>

            </div>


            <div id="paymentsList">

                <div
                    style="
                        padding:30px;
                        text-align:center;
                        color:#8991a2;
                        font-size:9px;
                    "
                >
                    Loading payments...
                </div>

            </div>

        </div>

    `;


    refreshIcons();


    document
        .getElementById(
            "closePaymentsManager"
        )
        .addEventListener(
            "click",
            function() {

                managementModal.classList.remove(
                    "show"
                );

            }
        );


    document
        .getElementById(
            "refreshPaymentsBtn"
        )
        .addEventListener(
            "click",
            function() {

                loadPaymentsManager();

            }
        );


    await loadPaymentsManager();

}


// ==========================================
// LOAD PAYMENT RECORDS
// ==========================================

async function loadPaymentsManager() {

    const container =
        document.getElementById(
            "paymentsList"
        );


    if (!container) {

        return;

    }


    container.innerHTML = `

        <div
            style="
                padding:30px;
                text-align:center;
                color:#8991a2;
                font-size:9px;
            "
        >
            Loading payments...
        </div>

    `;


    try {

        const result =
            await supabase

                .from("payments")

                .select("*")

                .order(
                    "created_at",
                    {
                        ascending:false
                    }
                );


        if (result.error) {

            throw result.error;

        }


        const payments =
            result.data || [];


        updatePaymentSummary(
            payments
        );


        if (payments.length === 0) {

            container.innerHTML = `

                <div
                    style="
                        padding:35px;
                        text-align:center;
                        background:#f8f9fc;
                        border-radius:10px;
                        color:#8991a2;
                        font-size:9px;
                    "
                >

                    <div
                        style="
                            font-size:30px;
                            margin-bottom:8px;
                        "
                    >
                        💳
                    </div>

                    No payment records found.

                </div>

            `;

            return;

        }


        container.innerHTML =
            payments
                .map(
                    payment =>
                        renderPaymentRecord(
                            payment
                        )
                )
                .join("");


        container
            .querySelectorAll(
                ".approve-payment-btn"
            )
            .forEach(
                button => {

                    button.addEventListener(
                        "click",
                        function() {

                            updatePaymentStatus(
                                button.dataset.paymentId,
                                "approved"
                            );

                        }
                    );

                }
            );


        container
            .querySelectorAll(
                ".reject-payment-btn"
            )
            .forEach(
                button => {

                    button.addEventListener(
                        "click",
                        function() {

                            updatePaymentStatus(
                                button.dataset.paymentId,
                                "rejected"
                            );

                        }
                    );

                }
            );

        container.querySelectorAll(".reset-payment-btn").forEach(button=>button.addEventListener("click",()=>updatePaymentStatus(button.dataset.paymentId,"pending")));


    }

    catch (error) {

        console.error(
            "Load payments error:",
            error
        );


        container.innerHTML = `

            <div
                style="
                    padding:25px;
                    background:#f9eeee;
                    border-radius:10px;
                    color:#b13f3f;
                    font-size:9px;
                "
            >

                Unable to load payment records.

                <br><br>

                ${escapeHTML(
                    error.message
                )}

            </div>

        `;

    }

}


// ==========================================
// PAYMENT SUMMARY
// ==========================================

function updatePaymentSummary(
    payments
) {

    const total = payments.length;
    const pendingCount = payments.filter(p=>String(p.status||"pending")==="pending").length;
    const approvedCount = payments.filter(p=>String(p.status||"")==="approved").length;
    const rejectedCount = payments.filter(p=>String(p.status||"")==="rejected").length;


    const pendingElement =
        document.getElementById(
            "paymentsPendingCount"
        );


    const approvedElement =
        document.getElementById(
            "paymentsApprovedCount"
        );


    const rejectedElement =
        document.getElementById(
            "paymentsRejectedCount"
        );


    /*
     * The current payments table does not
     * contain a status column.
     *
     * Payment verification is handled through
     * the student's enrollment status.
     */


    if (pendingElement) {

        pendingElement.textContent = pendingCount;

    }


    if (approvedElement) {

        approvedElement.textContent = approvedCount;

    }


    if (rejectedElement) {

        rejectedElement.textContent = rejectedCount;

    }

}

// ==========================================
// RENDER PAYMENT
// ==========================================

function renderPaymentRecord(
    payment
) {

    const status =
        payment.status ||
        "pending";


    let statusBackground =
        "#fff8e5";


    let statusColor =
        "#9a7615";


    if (
        status ===
        "approved"
    ) {

        statusBackground =
            "#eef9f2";

        statusColor =
            "#28764b";

    }


    if (
        status ===
        "rejected"
    ) {

        statusBackground =
            "#f9eeee";

        statusColor =
            "#b13f3f";

    }


    const createdDate =
        payment.created_at
            ? new Date(
                payment.created_at
            ).toLocaleString()
            : "—";


    const amount =
        payment.amount !==
        undefined &&
        payment.amount !==
        null

            ? payment.amount

            : "—";


    const method =
        payment.payment_method ||
        payment.method ||
        "Not specified";


    const reference =
        payment.reference ||
        payment.transaction_reference ||
        payment.transaction_id ||
        "Not provided";


    const studentName =
        payment.student_name ||
        payment.full_name ||
        payment.name ||
        "Student";


    const courseName =
        payment.course_name ||
        payment.course_title ||
        "Course";


    return `

        <div
            class="payment-record"
            data-payment-id="${escapeHTML(
                payment.id
            )}"
            style="
                border:1px solid #e5e9f0;
                border-radius:11px;
                padding:15px;
                margin-bottom:10px;
                background:white;
            "
        >

            <div
                style="
                    display:flex;
                    justify-content:space-between;
                    align-items:flex-start;
                    gap:10px;
                "
            >

                <div>

                    <strong
                        style="
                            font-size:11px;
                            color:#071D49;
                        "
                    >
                        ${escapeHTML(
                            studentName
                        )}
                    </strong>


                    <div
                        style="
                            margin-top:3px;
                            font-size:9px;
                            color:#8991a2;
                        "
                    >
                        ${escapeHTML(
                            courseName
                        )}
                    </div>

                </div>


                <span
                    style="
                        padding:5px 8px;
                        border-radius:20px;
                        background:${statusBackground};
                        color:${statusColor};
                        font-size:8px;
                        font-weight:700;
                        text-transform:uppercase;
                    "
                >
                    ${escapeHTML(
                        status
                    )}
                </span>

            </div>


            <div
                style="
                    display:grid;
                    grid-template-columns:
                        repeat(3, 1fr);
                    gap:8px;
                    margin-top:14px;
                "
            >

                <div>

                    <div
                        style="
                            font-size:7px;
                            color:#8991a2;
                            text-transform:uppercase;
                        "
                    >
                        Amount
                    </div>

                    <strong
                        style="
                            display:block;
                            margin-top:3px;
                            font-size:10px;
                            color:#071D49;
                        "
                    >
                        ${escapeHTML(
                            String(
                                amount
                            )
                        )}
                    </strong>

                </div>


                <div>

                    <div
                        style="
                            font-size:7px;
                            color:#8991a2;
                            text-transform:uppercase;
                        "
                    >
                        Method
                    </div>

                    <strong
                        style="
                            display:block;
                            margin-top:3px;
                            font-size:9px;
                            color:#071D49;
                        "
                    >
                        ${escapeHTML(
                            method
                        )}
                    </strong>

                </div>


                <div>

                    <div
                        style="
                            font-size:7px;
                            color:#8991a2;
                            text-transform:uppercase;
                        "
                    >
                        Reference
                    </div>

                    <strong
                        style="
                            display:block;
                            margin-top:3px;
                            font-size:9px;
                            color:#071D49;
                            word-break:break-word;
                        "
                    >
                        ${escapeHTML(
                            reference
                        )}
                    </strong>

                </div>

            </div>


            <div
                style="
                    margin-top:12px;
                    padding-top:10px;
                    border-top:1px solid #edf0f5;
                    display:flex;
                    justify-content:space-between;
                    align-items:center;
                    gap:10px;
                "
            >

                <div style="display:flex;flex-direction:column;gap:5px"><span style="font-size:8px;color:#8991a2">${escapeHTML(createdDate)}</span>${payment.proof_url?`<button type="button" class="view-payment-proof-btn" data-proof-path="${escapeHTML(payment.proof_url)}" style="border:0;background:#eef2f9;color:#071D49;padding:6px 8px;border-radius:6px;font-size:7px;cursor:pointer">View Proof</button>`:""}</div>


                ${
                    status ===
                    "pending"

                    ?

                    `

                        <div
                            style="
                                display:flex;
                                gap:6px;
                            "
                        >

                            <button
                                type="button"
                                class="reject-payment-btn"
                                data-payment-id="${escapeHTML(
                                    payment.id
                                )}"
                                style="
                                    border:0;
                                    background:#f9eeee;
                                    color:#b13f3f;
                                    padding:7px 10px;
                                    border-radius:6px;
                                    cursor:pointer;
                                    font-size:8px;
                                    font-weight:600;
                                "
                            >
                                Reject
                            </button>


                            <button
                                type="button"
                                class="approve-payment-btn"
                                data-payment-id="${escapeHTML(
                                    payment.id
                                )}"
                                style="
                                    border:0;
                                    background:#071D49;
                                    color:white;
                                    padding:7px 10px;
                                    border-radius:6px;
                                    cursor:pointer;
                                    font-size:8px;
                                    font-weight:600;
                                "
                            >
                                Approve Payment
                            </button>

                        </div>

                    `

                    :

                    `
                        <div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end">
                            <button type="button" class="reset-payment-btn" data-payment-id="${escapeHTML(payment.id)}" style="border:1px solid #d4af37;background:#fffaf0;color:#071D49;padding:7px 10px;border-radius:6px;cursor:pointer;font-size:8px;font-weight:600">Reset to Pending</button>
                            <button type="button" class="reject-payment-btn" data-payment-id="${escapeHTML(payment.id)}" style="border:0;background:#f9eeee;color:#b13f3f;padding:7px 10px;border-radius:6px;cursor:pointer;font-size:8px;font-weight:600">Revoke / Reject</button>
                        </div>
                    `

                }

            </div>

        </div>

    `;

}


document.addEventListener("click",async e=>{const btn=e.target.closest(".view-payment-proof-btn");if(!btn)return;try{const r=await supabase.storage.from("payment-proofs").createSignedUrl(btn.dataset.proofPath,600);if(r.error)throw r.error;window.open(r.data.signedUrl,"_blank","noopener,noreferrer");}catch(err){alert("Payment proof could not be opened.\n\n"+(err.message||err));}});

// ==========================================
// UPDATE PAYMENT STATUS
// ==========================================

async function updatePaymentStatus(paymentId, newStatus) {

    if (!paymentId) return;

    const action = newStatus === "approved" ? "approve" : newStatus === "pending" ? "reset" : "reject";
    if (!confirm(`Are you sure you want to ${action} this payment?`)) return;

    try {
        const paymentResult = await supabase
            .from("payments")
            .select("*")
            .eq("id", paymentId)
            .maybeSingle();

        if (paymentResult.error) throw paymentResult.error;
        const payment = paymentResult.data;

        // Try to update a status column when the payments table has one.
        const updateResult = await supabase
            .from("payments")
            .update({ status: newStatus, verified_at: newStatus === "pending" ? null : new Date().toISOString(), verified_by: newStatus === "pending" ? null : (currentAdmin?.id || null), updated_at: new Date().toISOString() })
            .eq("id", paymentId);

        if (updateResult.error) {
            // Some versions of the project use enrollment.status as the authoritative payment state.
            const studentId = payment?.student_id || payment?.user_id;
            const courseId = payment?.course_id;

            if (!studentId || !courseId) {
                throw updateResult.error;
            }

            const approvedCheck = await supabase.from("payments").select("id").eq("student_id", studentId).eq("course_id", courseId).eq("status", "approved").limit(1);
            if (approvedCheck.error) throw approvedCheck.error;
            const enrollmentStatus = (approvedCheck.data?.length || newStatus === "approved") ? "active" : (newStatus === "pending" ? "pending_payment" : "rejected");
            const enrollmentUpdate = await supabase
                .from("enrollments")
                .update({ status: enrollmentStatus })
                .eq("student_id", studentId)
                .eq("course_id", courseId);

            if (enrollmentUpdate.error) throw enrollmentUpdate.error;
        } else {
            // Keep enrollment access in sync when payment contains the necessary identifiers.
            const studentId = payment?.student_id || payment?.user_id;
            const courseId = payment?.course_id;
            if (studentId && courseId) {
                const approvedCheck = await supabase.from("payments").select("id").eq("student_id", studentId).eq("course_id", courseId).eq("status", "approved").limit(1);
                if (approvedCheck.error) throw approvedCheck.error;
                const enrollmentStatus = (approvedCheck.data?.length || newStatus === "approved") ? "active" : (newStatus === "pending" ? "pending_payment" : "rejected");
                const enrollmentUpdate = await supabase.from("enrollments").update({ status: enrollmentStatus }).eq("student_id", studentId).eq("course_id", courseId);
                if (enrollmentUpdate.error) throw enrollmentUpdate.error;
            }
        }

        alert(`Payment ${newStatus === "approved" ? "approved" : newStatus === "pending" ? "reset to pending" : "rejected"} successfully.`);
        await loadPaymentsManager();
        await loadPendingPayments();

    } catch (error) {
        console.error("Update payment status error:", error);
        alert("Payment status could not be updated.\n\n" + (error.message || error));
    }
}

// ==========================================
// PAYMENT NAVIGATION
// ==========================================

const paymentsNavBtn =
    document.getElementById(
        "paymentsNavBtn"
    );


if (paymentsNavBtn) {

    paymentsNavBtn.addEventListener(
        "click",
        function() {

            document
                .querySelectorAll(
                    ".admin-nav button"
                )
                .forEach(
                    button =>
                        button.classList.remove(
                            "active"
                        )
                );


            paymentsNavBtn.classList.add(
                "active"
            );


            openPaymentsManager();

        }
    );

}


// ==========================================
// DASHBOARD NAVIGATION
// ==========================================

const dashboardNavBtn =
    document.getElementById(
        "dashboardNavBtn"
    );


if (dashboardNavBtn) {

    dashboardNavBtn.addEventListener(
        "click",
        function() {

            document
                .querySelectorAll(
                    ".admin-nav button"
                )
                .forEach(
                    button =>
                        button.classList.remove(
                            "active"
                        )
                );


            dashboardNavBtn.classList.add(
                "active"
            );


            if (managementModal) {
                managementModal.classList.remove(
                    "show"
                );
            }

        }
    );

}
// ==========================================
// ADMIN NAVIGATION
// ==========================================

function setActiveAdminNav(activeButton) {

    document
        .querySelectorAll(".admin-nav button")
        .forEach(button => button.classList.remove("active"));

    if (activeButton) {
        activeButton.classList.add("active");
    }
}


const coursesNavBtn =
    document.getElementById("coursesNavBtn");

if (coursesNavBtn) {
    coursesNavBtn.addEventListener("click", async function () {
        setActiveAdminNav(coursesNavBtn);

        if (managementModal) {
            managementModal.classList.remove("show");
        }

        const courseSection =
            document.getElementById("adminCourses");

        if (courseSection) {
            courseSection.scrollIntoView({
                behavior: "smooth",
                block: "start"
            });
        }

        await loadCourses();
    });
}


const studentsNavBtn =
    document.getElementById("studentsNavBtn");

if (studentsNavBtn) {
    studentsNavBtn.addEventListener("click", async function () {
        setActiveAdminNav(studentsNavBtn);
        await openStudentsManager();
    });
}


const settingsNavBtn =
    document.getElementById("settingsNavBtn");

if (settingsNavBtn) {
    settingsNavBtn.addEventListener("click", async function () {
        setActiveAdminNav(settingsNavBtn);
        await openAdminSettings();
    });
}


const adminLogoutBtn =
    document.getElementById("adminLogoutBtn");

if (adminLogoutBtn) {
    adminLogoutBtn.addEventListener("click", async function (event) {
        event.preventDefault();

        if (!confirm("Are you sure you want to logout?")) {
            return;
        }

        await adminLogout();
    });
}


// ==========================================
// ADMIN NOTIFICATIONS
// ==========================================
async function loadAdminNotifications(){const badge=document.getElementById("adminNotificationBadge");if(!badge)return;try{const r=await supabase.from("notifications").select("id,title,message,read_at,created_at").is("read_at",null).order("created_at",{ascending:false}).limit(25);if(r.error)throw r.error;badge.textContent=String(r.data?.length||0);}catch(_){badge.textContent="0";}}
async function openAdminNotifications(){await ensureManagementModal();managementModal.classList.add("show");const body=managementModal.querySelector(".management-modal-body");body.innerHTML='<div style="padding:25px"><span style="font-size:8px;color:#D4AF37;font-weight:800;letter-spacing:1.2px">ADMIN NOTIFICATIONS</span><h2 style="margin:4px 0;font-size:19px;color:#071D49">Recent Activity</h2><div id="adminNotificationsList" style="margin-top:15px">Loading notifications…</div></div>';const r=await supabase.from("notifications").select("id,title,message,event_type,read_at,created_at").order("created_at",{ascending:false}).limit(40);const list=document.getElementById("adminNotificationsList");if(r.error){list.textContent="Notifications are not available until the latest database setup SQL is applied.";return}if(!r.data?.length){list.innerHTML='<div style="padding:25px;background:#f8f9fc;border-radius:10px;color:#8991a2;font-size:9px">No notifications yet.</div>';return}list.innerHTML=r.data.map(n=>`<div style="padding:12px;border:1px solid #e5e9f0;border-radius:10px;margin-bottom:8px;background:${n.read_at?'#fff':'#fffaf0'}"><strong style="font-size:10px;color:#071D49">${escapeHTML(n.title)}</strong><div style="font-size:9px;color:#596273;margin-top:3px">${escapeHTML(n.message)}</div><small style="display:block;margin-top:5px;color:#8991a2;font-size:7px">${new Date(n.created_at).toLocaleString()}</small></div>`).join("");await supabase.from("notifications").update({read_at:new Date().toISOString()}).is("read_at",null);await loadAdminNotifications();}
document.getElementById("adminNotificationBtn")?.addEventListener("click",openAdminNotifications);
loadAdminNotifications();setInterval(loadAdminNotifications,30000);

// ==========================================
// STUDENT MANAGEMENT
// ==========================================

async function openStudentsManager() {
    await ensureManagementModal();
    managementModal.classList.add("show");
    const body = managementModal.querySelector(".management-modal-body");

    body.innerHTML = `
        <div style="padding:25px;">
            <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:15px;margin-bottom:20px;">
                <div>
                    <span style="font-size:8px;color:#D4AF37;font-weight:800;letter-spacing:1.2px;">STUDENT MANAGEMENT</span>
                    <h2 style="margin:4px 0;font-size:19px;color:#071D49;">Students</h2>
                    <p style="margin:5px 0 0;color:#8991a2;font-size:9px;">Review student accounts, course enrolments and activation status from one place.</p>
                </div>
                <button type="button" id="closeStudentsManager" style="width:34px;height:34px;border:0;border-radius:8px;background:#eef2f9;color:#071D49;cursor:pointer;">×</button>
            </div>

            <div style="display:flex;gap:10px;align-items:center;margin-bottom:14px;flex-wrap:wrap;">
                <input id="adminStudentSearch" type="search" placeholder="Search by name or email..." style="flex:1;min-width:220px;border:1px solid #dfe4ec;border-radius:8px;padding:10px 12px;font:inherit;font-size:10px;outline:none;">
                <button type="button" id="refreshAdminStudents" style="border:0;background:#071D49;color:#fff;padding:9px 12px;border-radius:7px;font-size:8px;cursor:pointer;">↻ Refresh</button>
            </div>

            <div id="adminStudentsSummary" style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:15px;"></div>
            <div id="adminStudentsList"><div style="padding:30px;text-align:center;color:#8991a2;font-size:9px;">Loading students...</div></div>
        </div>
    `;

    refreshIcons();
    document.getElementById("closeStudentsManager")?.addEventListener("click", () => managementModal.classList.remove("show"));
    document.getElementById("refreshAdminStudents")?.addEventListener("click", loadAdminStudents);
    document.getElementById("adminStudentSearch")?.addEventListener("input", loadAdminStudents);
    await loadAdminStudents();
}

async function loadAdminStudents() {
    const list = document.getElementById("adminStudentsList");
    if (!list) return;
    list.innerHTML = `<div style="padding:25px;text-align:center;color:#8991a2;font-size:9px;">Loading students...</div>`;
    try {
        const search = (document.getElementById("adminStudentSearch")?.value || "").trim().toLowerCase();
        const result = await supabase.from("profiles").select("id,full_name,email,phone,location,education_level,qualification,occupation,avatar_url,student_number,role,created_at").eq("role","student").order("created_at",{ascending:false});
        if (result.error) throw result.error;
        const allStudents=result.data||[];
        const students=search?allStudents.filter(s=>`${s.full_name||""} ${s.email||""} ${s.phone||""} ${s.student_number||""}`.toLowerCase().includes(search)):allStudents;
        const ids=students.map(s=>s.id);
        let enrollments=[]; let payments=[]; let progressRows=[];
        if(ids.length){
            const er=await supabase.from("enrollments").select("id,student_id,course_id,status,enrolled_at").in("student_id",ids);
            if(er.error) throw er.error; enrollments=er.data||[];
            const pr=await supabase.from("payments").select("id,student_id,course_id,status,amount,payment_method,reference,created_at").in("student_id",ids).order("created_at",{ascending:false});
            if(pr.error) throw pr.error; payments=pr.data||[];
            const lr=await supabase.from("learning_progress").select("student_id,course_id,section_id,completed").in("student_id",ids).eq("completed",true);
            if(lr.error) throw lr.error; progressRows=lr.data||[];
        }
        const courseIds=[...new Set(enrollments.map(e=>e.course_id).filter(Boolean).concat(payments.map(p=>p.course_id).filter(Boolean)))];
        let courses=[]; let moduleCountMap=new Map(); if(courseIds.length){const cr=await supabase.from("courses").select("id,title").in("id",courseIds);if(cr.error)throw cr.error;courses=cr.data||[];const mr=await supabase.from("course_modules").select("id,course_id").in("course_id",courseIds);if(mr.error)throw mr.error;(mr.data||[]).forEach(m=>moduleCountMap.set(m.course_id,(moduleCountMap.get(m.course_id)||0)+1));}
        const courseMap=new Map(courses.map(c=>[c.id,c.title]));
        const enrolMap=new Map(), payMap=new Map(), progMap=new Map();
        enrollments.forEach(e=>{if(!enrolMap.has(e.student_id))enrolMap.set(e.student_id,[]);enrolMap.get(e.student_id).push(e)});
        payments.forEach(x=>{if(!payMap.has(x.student_id))payMap.set(x.student_id,[]);payMap.get(x.student_id).push(x)});
        const pendingStudents=new Set(payments.filter(p=>String(p.status||"pending")==="pending").map(p=>p.student_id));
        const approvedStudents=new Set(payments.filter(p=>String(p.status||"")==="approved").map(p=>p.student_id));
        const unpaidStudents=students.filter(s=>!(payMap.get(s.id)||[]).length).length;
        const summary=document.getElementById("adminStudentsSummary");
        if(summary) summary.innerHTML=[
            ["Registered",allStudents.length,"#071D49"],["Pending Payment",pendingStudents.size,"#9a7615"],["Payment Approved",approvedStudents.size,"#28764b"],["No Payment",unpaidStudents,"#b13f3f"]
        ].map(x=>`<div style="padding:12px;background:#f8f9fc;border:1px solid #e5e9f0;border-radius:9px;"><div style="font-size:7px;color:#8991a2;text-transform:uppercase;">${x[0]}</div><strong style="display:block;margin-top:4px;font-size:17px;color:${x[2]};">${x[1]}</strong></div>`).join("");
        if(!students.length){list.innerHTML=`<div style="padding:30px;background:#f8f9fc;border-radius:10px;text-align:center;color:#8991a2;font-size:9px;">No students match your search.</div>`;return}
        list.innerHTML=students.map(student=>{
            const enrol=enrolMap.get(student.id)||[], pays=payMap.get(student.id)||[];
            const active=enrol.filter(e=>e.status==="active").length, pending=enrol.filter(e=>e.status!=="active").length;
            const paymentStatus=pays[0]?.status||"unpaid";
            const paymentText=pays.length?`${paymentStatus.toUpperCase()}${pays[0].payment_method?` · ${escapeHTML(pays[0].payment_method)}`:""}`:"NO PAYMENT SUBMITTED";
            const avatar=student.avatar_url?`<img src="${escapeHTML(student.avatar_url)}" alt="" style="width:100%;height:100%;object-fit:cover;border-radius:50%;">`:escapeHTML((student.full_name||"S").trim().charAt(0).toUpperCase());
            const coursesText=enrol.length?enrol.map(e=>`${escapeHTML(courseMap.get(e.course_id)||"Course")} (${escapeHTML(e.status||"pending")})`).join("<br>"):"No course enrolments yet";
            const actions=enrol.filter(e=>e.status!=="active").map(e=>`<button type="button" class="activate-enrollment-btn" data-enrollment-id="${escapeHTML(e.id)}" style="border:0;background:#071D49;color:#fff;padding:7px 9px;border-radius:6px;font-size:8px;cursor:pointer;">Activate ${escapeHTML(courseMap.get(e.course_id)||"Course")}</button>`).join("");
            const progressText=enrol.length?enrol.map(e=>{const done=progMap.get(`${student.id}|${e.course_id}`)||0;const total=(moduleCountMap.get(e.course_id)||0)+6;return `${escapeHTML(courseMap.get(e.course_id)||"Course")}: ${total?Math.min(100,Math.round((done/total)*100)):0}%`;}).join("<br>"):"No progress yet";
            return `<div style="border:1px solid #e5e9f0;border-radius:14px;padding:16px;margin-bottom:11px;background:#fff;box-shadow:0 7px 22px rgba(7,29,73,.035);">
                <div style="display:flex;justify-content:space-between;gap:12px;align-items:flex-start;"><div style="display:flex;gap:11px;align-items:center;min-width:0;"><div style="width:52px;height:52px;border-radius:50%;background:#f7efd1;color:#071D49;display:grid;place-items:center;font-weight:900;overflow:hidden;flex:0 0 52px;">${avatar}</div><div><strong style="font-size:12px;color:#071D49;">${escapeHTML(student.full_name||"Student")}</strong><div style="font-size:8px;color:#8991a2;margin-top:2px;">${escapeHTML(student.email||"No email")}</div><div style="font-size:8px;color:#9a7615;margin-top:2px;font-weight:800;">${escapeHTML(student.student_number||"Student ID pending")}</div></div></div><span style="padding:5px 8px;border-radius:20px;background:${paymentStatus==="approved"?"#eef9f2":paymentStatus==="pending"?"#fff8e5":paymentStatus==="rejected"?"#f9eeee":"#eef2f9"};color:${paymentStatus==="approved"?"#28764b":paymentStatus==="pending"?"#9a7615":paymentStatus==="rejected"?"#b13f3f":"#596273"};font-size:7px;font-weight:900;">${escapeHTML(paymentText)}</span></div>
                <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:14px;"><div><div style="font-size:7px;color:#8991a2;text-transform:uppercase;">Phone</div><strong style="display:block;margin-top:3px;font-size:9px;color:#071D49;">${escapeHTML(student.phone||"—")}</strong></div><div><div style="font-size:7px;color:#8991a2;text-transform:uppercase;">Active Courses</div><strong style="display:block;margin-top:3px;font-size:9px;color:#28764b;">${active}</strong></div><div><div style="font-size:7px;color:#8991a2;text-transform:uppercase;">Pending</div><strong style="display:block;margin-top:3px;font-size:9px;color:#9a7615;">${pending}</strong></div></div>
                <div style="margin-top:12px;padding-top:10px;border-top:1px solid #edf0f5;font-size:8px;color:#596273;line-height:1.8;"><strong style="color:#071D49;">Courses:</strong><br>${coursesText}</div>
                <div style="margin-top:8px;font-size:8px;color:#596273;line-height:1.8;"><strong style="color:#071D49;">Learning Progress:</strong><br>${progressText}</div>
                ${pays[0]?`<div style="margin-top:8px;font-size:8px;color:#596273;">Latest payment: ${escapeHTML(String(pays[0].amount??"—"))} · Ref: ${escapeHTML(pays[0].reference||"—")}</div>`:""}
                <div style="margin-top:11px;display:flex;gap:6px;flex-wrap:wrap;align-items:center;">${actions}<button type="button" class="delete-student-btn" data-student-id="${escapeHTML(student.id)}" data-student-name="${escapeHTML(student.full_name||student.email||"Student")}" style="border:0;background:#f9eeee;color:#b13f3f;padding:7px 9px;border-radius:6px;font-size:8px;cursor:pointer;font-weight:700">Delete Student</button></div>
            </div>`;
        }).join("");
        list.querySelectorAll(".activate-enrollment-btn").forEach(btn=>btn.addEventListener("click",async()=>{try{const r=await supabase.from("enrollments").update({status:"active"}).eq("id",btn.dataset.enrollmentId);if(r.error)throw r.error;alert("Student course access activated.");await loadAdminStudents();await loadPendingPayments()}catch(e){alert("The enrolment could not be activated.\n\n"+e.message)}}));
        list.querySelectorAll(".delete-student-btn").forEach(btn=>btn.addEventListener("click",async()=>{if(!confirm(`Delete ${btn.dataset.studentName}?\n\nThis permanently removes the student account and related application records.`))return;try{const r=await supabase.rpc("admin_delete_student",{p_student_id:btn.dataset.studentId});if(r.error)throw r.error;alert("Student deleted successfully.");await loadStudents();await loadAdminStudents();await loadPendingPayments();}catch(e){alert("Student could not be deleted.\n\n"+(e.message||e));}}));
    } catch(error){console.error("Admin students error:",error);list.innerHTML=`<div style="padding:25px;background:#f9eeee;border-radius:10px;color:#b13f3f;font-size:9px;">Unable to load students.<br><br>${escapeHTML(error.message||error)}</div>`;}
}

// ==========================================
// ADMIN SETTINGS
// ==========================================

async function openAdminSettings() {
    await ensureManagementModal();
    managementModal.classList.add("show");
    const body=managementModal.querySelector(".management-modal-body");
    const avatar=currentAdmin?.avatar_url||"";
    const initial=(currentAdmin?.full_name||currentAdmin?.email||"A").trim().charAt(0).toUpperCase();
    body.innerHTML=`<div style="padding:25px;max-width:760px;">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:15px;margin-bottom:20px;"><div><span style="font-size:8px;color:#D4AF37;font-weight:800;letter-spacing:1.2px;">SYSTEM SETTINGS</span><h2 style="margin:4px 0;font-size:19px;color:#071D49;">Administrator Settings</h2><p style="font-size:9px;color:#8991a2;margin:5px 0;">Manage your administrator profile, password, profile picture and dashboard appearance.</p></div><button type="button" id="closeAdminSettings" style="width:34px;height:34px;border:0;border-radius:8px;background:#eef2f9;color:#071D49;cursor:pointer;">×</button></div>
      <div style="display:flex;align-items:center;gap:14px;padding:15px;background:#f8f9fc;border:1px solid #e5e9f0;border-radius:13px;margin-bottom:15px;"><div id="adminSettingsAvatar" style="width:58px;height:58px;border-radius:50%;background:#f7efd1;color:#071D49;display:grid;place-items:center;font-weight:900;font-size:20px;overflow:hidden;">${avatar?`<img src="${escapeHTML(avatar)}" style="width:100%;height:100%;object-fit:cover;">`:initial}</div><div><strong style="font-size:12px;color:#071D49;">${escapeHTML(currentAdmin?.full_name||"Administrator")}</strong><div style="font-size:9px;color:#8991a2;margin-top:2px;">${escapeHTML(currentAdmin?.email||"")}</div><div style="font-size:8px;color:#28764b;font-weight:800;margin-top:5px;">Administrator access enabled</div></div></div>
      <form id="adminProfileForm" style="border:1px solid #e5e9f0;border-radius:12px;padding:15px;background:#fff;margin-bottom:14px;"><strong style="font-size:11px;color:#071D49;">Profile</strong><div style="display:grid;grid-template-columns:1fr 1fr;gap:9px;margin-top:10px;"><input id="adminSettingsName" value="${escapeHTML(currentAdmin?.full_name||"")}" placeholder="Full name" style="padding:10px;border:1px solid #dfe4ec;border-radius:8px;font:inherit;font-size:9px;"><input id="adminSettingsAvatarFile" type="file" accept="image/*" style="padding:8px;border:1px solid #dfe4ec;border-radius:8px;font:inherit;font-size:9px;"></div><button type="submit" style="margin-top:10px;border:0;background:#071D49;color:#fff;padding:9px 12px;border-radius:7px;font-size:8px;cursor:pointer;">Save Profile</button></form>
      <form id="adminPasswordForm" style="border:1px solid #e5e9f0;border-radius:12px;padding:15px;background:#fff;"><strong style="font-size:11px;color:#071D49;">Change Password</strong><div style="display:grid;grid-template-columns:1fr 1fr;gap:9px;margin-top:10px;"><input id="newAdminPassword" type="password" minlength="8" placeholder="New password" required style="padding:10px;border:1px solid #dfe4ec;border-radius:8px;font:inherit;font-size:9px;"><input id="confirmAdminPassword" type="password" minlength="8" placeholder="Confirm password" required style="padding:10px;border:1px solid #dfe4ec;border-radius:8px;font:inherit;font-size:9px;"></div><button type="submit" style="margin-top:10px;border:0;background:#071D49;color:#fff;padding:9px 12px;border-radius:7px;font-size:8px;cursor:pointer;">Update Password</button></form>
      <div style="margin-top:14px;border:1px solid #e5e9f0;border-radius:12px;padding:15px;background:#fff;"><strong style="font-size:11px;color:#071D49;">Dashboard Theme</strong><p style="font-size:8px;color:#8991a2;margin:5px 0 9px;">Switch the administrator dashboard between light and dark appearance on this device.</p><button type="button" id="adminThemeToggle" style="border:1px solid #dfe4ec;background:#f8f9fc;color:#071D49;padding:9px 12px;border-radius:7px;font-size:8px;cursor:pointer;">Switch Theme</button></div>
    </div>`;
    const modalStyle=document.createElement("style"); modalStyle.id="adminSettingsDarkStyle"; modalStyle.textContent='.admin-dark-theme{background:#111827!important;color:#eef3fb!important}.admin-dark-theme .admin-content{background:#111827!important}.admin-dark-theme .admin-topbar{background:#061838!important}.admin-dark-theme .admin-card,.admin-dark-theme .admin-course{background:#172235!important;border-color:#2c3a50!important}.admin-dark-theme .admin-content h1,.admin-dark-theme .admin-content h2,.admin-dark-theme .admin-content h3{color:#fff!important}'; if(!document.getElementById("adminSettingsDarkStyle"))document.head.appendChild(modalStyle);
    document.getElementById("closeAdminSettings")?.addEventListener("click",()=>managementModal.classList.remove("show"));
    document.getElementById("adminThemeToggle")?.addEventListener("click",()=>{document.body.classList.toggle("admin-dark-theme");localStorage.setItem("aec_admin_theme",document.body.classList.contains("admin-dark-theme")?"dark":"light")});
    if(localStorage.getItem("aec_admin_theme")==="dark")document.body.classList.add("admin-dark-theme");
    document.getElementById("adminPasswordForm")?.addEventListener("submit",async e=>{e.preventDefault();const a=document.getElementById("newAdminPassword").value,b=document.getElementById("confirmAdminPassword").value;if(a.length<8)return alert("Password must be at least 8 characters.");if(a!==b)return alert("Passwords do not match.");const {error}=await supabase.auth.updateUser({password:a});if(error)return alert("Password could not be updated.\n\n"+error.message);alert("Administrator password updated successfully.");e.target.reset()});
    document.getElementById("adminProfileForm")?.addEventListener("submit",async e=>{e.preventDefault();try{const name=document.getElementById("adminSettingsName").value.trim();const file=document.getElementById("adminSettingsAvatarFile").files[0];let avatarUrl=currentAdmin?.avatar_url||null;if(file){if(file.size>2*1024*1024)throw new Error("Profile picture must be 2 MB or smaller.");const ext=(file.name.split(".").pop()||"jpg").toLowerCase();const path=`${currentAdmin.id}/${Date.now()}-admin.${ext}`;const up=await supabase.storage.from("avatars").upload(path,file,{upsert:true,contentType:file.type});if(up.error)throw up.error;avatarUrl=supabase.storage.from("avatars").getPublicUrl(path).data.publicUrl}const r=await supabase.from("profiles").update({full_name:name,avatar_url:avatarUrl,updated_at:new Date().toISOString()}).eq("id",currentAdmin.id);if(r.error)throw r.error;currentAdmin={...currentAdmin,full_name:name,avatar_url:avatarUrl};alert("Administrator profile updated successfully.");await openAdminSettings()}catch(err){alert("Profile could not be updated.\n\n"+err.message)}});
}

// ==========================================
// FINAL ASSESSMENT MANAGER
// ==========================================

async function openAssessmentsManager() {

    await ensureManagementModal();

    managementModal.classList.add("show");

    const body =
        managementModal.querySelector(
            ".management-modal-body"
        );

    body.innerHTML = `

        <div style="padding:25px;">

            <div
                style="
                    display:flex;
                    justify-content:space-between;
                    align-items:flex-start;
                    gap:15px;
                    margin-bottom:22px;
                "
            >

                <div>

                    <span
                        style="
                            font-size:8px;
                            color:#D4AF37;
                            font-weight:700;
                            letter-spacing:1px;
                        "
                    >
                        ASSESSMENT MANAGEMENT
                    </span>

                    <h2
                        style="
                            margin:4px 0;
                            font-size:18px;
                            color:#071D49;
                        "
                    >
                        Final Assessments
                    </h2>

                    <p
                        style="
                            margin:5px 0 0;
                            color:#8991a2;
                            font-size:9px;
                        "
                    >
                        Manage final assessments and the 60-question bank for each course.
                    </p>

                </div>


                <button
                    type="button"
                    id="closeAssessmentsManager"
                    style="
                        width:34px;
                        height:34px;
                        border:0;
                        border-radius:8px;
                        background:#eef2f9;
                        color:#071D49;
                        cursor:pointer;
                    "
                >

                    <i data-lucide="x"></i>

                </button>

            </div>


            <div
                id="finalAssessmentCourses"
            >

                <div
                    style="
                        padding:30px;
                        text-align:center;
                        color:#8991a2;
                        font-size:9px;
                    "
                >
                    Loading courses...
                </div>

            </div>

        </div>

    `;


    refreshIcons();


    document
        .getElementById(
            "closeAssessmentsManager"
        )
        .addEventListener(
            "click",
            function() {

                managementModal.classList.remove(
                    "show"
                );

            }
        );


    await loadFinalAssessmentCourses();

}


// ==========================================
// LOAD COURSES FOR ASSESSMENTS
// ==========================================

async function loadFinalAssessmentCourses() {

    const container =
        document.getElementById(
            "finalAssessmentCourses"
        );


    if (!container) {

        return;

    }


    try {

        const result =
            await supabase

                .from("courses")

                .select("*")

                .order(
                    "created_at",
                    {
                        ascending:false
                    }
                );


        if (result.error) {

            throw result.error;

        }


        const courses =
            result.data || [];


        if (
            courses.length === 0
        ) {

            container.innerHTML = `

                <div
                    style="
                        padding:35px;
                        text-align:center;
                        background:#f8f9fc;
                        border-radius:10px;
                        color:#8991a2;
                        font-size:9px;
                    "
                >

                    No courses available.

                </div>

            `;

            return;

        }


        container.innerHTML =
            courses
                .map(
                    course =>
                        renderFinalAssessmentCourse(
                            course
                        )
                )
                .join("");


        container
            .querySelectorAll(
                ".manage-final-assessment-btn"
            )
            .forEach(
                button => {

                    button.addEventListener(
                        "click",
                        function() {

                            openFinalAssessmentEditor(
                                button.dataset.courseId
                            );

                        }
                    );

                }
            );

    }

    catch (error) {

        console.error(
            "Assessment courses error:",
            error
        );


        container.innerHTML = `

            <div
                style="
                    padding:25px;
                    background:#f9eeee;
                    color:#b13f3f;
                    border-radius:10px;
                    font-size:9px;
                "
            >

                Unable to load courses.

                <br><br>

                ${escapeHTML(
                    error.message
                )}

            </div>

        `;

    }

}


// ==========================================
// RENDER ASSESSMENT COURSE
// ==========================================

function renderFinalAssessmentCourse(
    course
) {

    return `

        <div
            style="
                border:1px solid #e5e9f0;
                border-radius:12px;
                padding:16px;
                margin-bottom:10px;
                background:white;
            "
        >

            <div
                style="
                    display:flex;
                    justify-content:space-between;
                    align-items:center;
                    gap:12px;
                "
            >

                <div>

                    <div
                        style="
                            font-size:8px;
                            color:#D4AF37;
                            font-weight:700;
                            text-transform:uppercase;
                        "
                    >
                        ${escapeHTML(
                            course.category ||
                            "Professional Course"
                        )}
                    </div>


                    <strong
                        style="
                            display:block;
                            margin-top:3px;
                            font-size:12px;
                            color:#071D49;
                        "
                    >
                        ${escapeHTML(
                            course.title ||
                            "Untitled Course"
                        )}
                    </strong>


                    <div
                        style="
                            margin-top:4px;
                            font-size:8px;
                            color:#8991a2;
                        "
                    >
                        Final assessment and 60-question bank
                    </div>

                </div>


                <button
                    type="button"
                    class="manage-final-assessment-btn"
                    data-course-id="${escapeHTML(
                        course.id
                    )}"
                    style="
                        border:0;
                        background:#071D49;
                        color:white;
                        padding:9px 12px;
                        border-radius:7px;
                        cursor:pointer;
                        font-size:8px;
                        font-weight:600;
                        white-space:nowrap;
                    "
                >

                    Manage Assessment

                </button>

            </div>

        </div>

    `;

}


// ==========================================
// OPEN FINAL ASSESSMENT EDITOR
// ==========================================

async function openFinalAssessmentEditor(
    courseId
) {

    const courseResult =
        await supabase

            .from("courses")

            .select("*")

            .eq(
                "id",
                courseId
            )

            .single();


    if (courseResult.error) {

        alert(
            courseResult.error.message
        );

        return;

    }


    const course =
        courseResult.data;


    const assessmentResult =
        await supabase

            .from("assessments")

            .select("*")

            .eq(
                "course_id",
                courseId
            )

            .eq(
                "assessment_type",
                "final"
            )

            .maybeSingle();


    if (
        assessmentResult.error
    ) {

        console.error(
            assessmentResult.error
        );

    }


    const assessment =
        assessmentResult.data;


    let questions = [];


    if (assessment) {

        const questionsResult =
            await supabase

                .from("questions")

                .select("*")

                .eq(
                    "assessment_id",
                    assessment.id
                )

                .order(
                    "question_number",
                    {
                        ascending:true
                    }
                );


        if (
            questionsResult.error
        ) {

            throw questionsResult.error;

        }


        questions =
            questionsResult.data ||
            [];

    }


    renderFinalAssessmentEditor(
        course,
        assessment,
        questions
    );

}


// ==========================================
// RENDER FINAL ASSESSMENT EDITOR
// ==========================================

function renderFinalAssessmentEditor(
    course,
    assessment,
    questions
) {

    const body =
        managementModal.querySelector(
            ".management-modal-body"
        );


    body.innerHTML = `

        <div style="padding:25px;">

            <button
                type="button"
                id="backAssessments"
                style="
                    border:0;
                    background:transparent;
                    color:#071D49;
                    cursor:pointer;
                    font-size:10px;
                    margin-bottom:15px;
                "
            >

                ← Back to Assessments

            </button>


            <div>

                <span
                    style="
                        font-size:8px;
                        color:#D4AF37;
                        font-weight:700;
                        letter-spacing:1px;
                    "
                >
                    FINAL ASSESSMENT
                </span>


                <h2
                    style="
                        margin:4px 0;
                        font-size:18px;
                        color:#071D49;
                    "
                >
                    ${escapeHTML(
                        course.title
                    )}
                </h2>


                <p
                    style="
                        margin:5px 0 0;
                        color:#8991a2;
                        font-size:9px;
                    "
                >
                    Build and manage the 60-question final assessment bank.
                </p>

            </div>


            <div
                style="
                    margin-top:20px;
                    padding:16px;
                    background:#f8f9fc;
                    border-radius:12px;
                "
            >

                <div
                    style="
                        display:grid;
                        grid-template-columns:
                            1fr 130px;
                        gap:10px;
                    "
                >

                    <div class="course-field">

                        <label>
                            Assessment Title
                        </label>

                        <input
                            id="finalAssessmentTitle"
                            value="${escapeHTML(
                                assessment?.title ||
                                `${course.title} Final Assessment`
                            )}"
                        >

                    </div>


                    <div class="course-field">

                        <label>
                            Pass Mark %
                        </label>

                        <input
                            id="finalAssessmentPassMark"
                            type="number"
                            min="0"
                            max="100"
                            value="${escapeHTML(
                                assessment?.pass_mark ??
                                50
                            )}"
                        >

                    </div>

                </div>


                <div
                    class="course-field"
                    style="
                        margin-top:10px;
                    "
                >

                    <label>
                        Description
                    </label>


                    <textarea
                        id="finalAssessmentDescription"
                        rows="3"
                    >${escapeHTML(
                        assessment?.description ||
                        "Final assessment for course completion."
                    )}</textarea>

                </div>

            </div>


            <div
                style="
                    margin-top:20px;
                    padding:14px;
                    border-radius:10px;
                    background:#071D49;
                    color:white;
                    display:flex;
                    justify-content:space-between;
                    align-items:center;
                    gap:10px;
                "
            >

                <div>

                    <strong
                        style="
                            display:block;
                            font-size:11px;
                        "
                    >
                        Question Bank
                    </strong>

                    <span
                        style="
                            font-size:8px;
                            color:#cbd3e2;
                        "
                    >
                        Add up to 60 final assessment questions.
                    </span>

                </div>


                <strong
                    id="finalQuestionCounter"
                    style="
                        font-size:20px;
                        color:#D4AF37;
                    "
                >
                    ${questions.length}/60
                </strong>

            </div>


            <div
                style="
                    margin-top:15px;
                    display:flex;
                    justify-content:space-between;
                    align-items:center;
                    gap:10px;
                "
            >

                <strong
                    style="
                        font-size:11px;
                        color:#071D49;
                    "
                >
                    Questions
                </strong>


                <button
                    type="button"
                    id="addFinalQuestion"
                    style="
                        border:0;
                        background:#071D49;
                        color:white;
                        padding:8px 11px;
                        border-radius:7px;
                        cursor:pointer;
                        font-size:8px;
                    "
                >
                    + Add Question
                </button>

            </div>


            <div
                id="finalQuestionsContainer"
                style="
                    margin-top:10px;
                "
            >

                ${
                    questions.length === 0

                    ?

                    `

                        <div
                            style="
                                padding:25px;
                                background:#f8f9fc;
                                text-align:center;
                                border-radius:10px;
                                color:#8991a2;
                                font-size:9px;
                            "
                        >

                            No final assessment questions added yet.

                        </div>

                    `

                    :

                    questions
                        .map(
                            (
                                question,
                                index
                            ) =>
                                renderFinalQuestion(
                                    question,
                                    index + 1
                                )
                        )
                        .join("")

                }

            </div>


            <button
                type="button"
                id="saveFinalAssessment"
                style="
                    width:100%;
                    margin-top:20px;
                    border:0;
                    background:#071D49;
                    color:white;
                    padding:12px;
                    border-radius:8px;
                    cursor:pointer;
                    font-size:9px;
                    font-weight:600;
                "
            >

                Save Final Assessment

            </button>

        </div>

    `;


    refreshIcons();


    document
        .getElementById(
            "backAssessments"
        )
        .addEventListener(
            "click",
            function() {

                openAssessmentsManager();

            }
        );


    document
        .getElementById(
            "addFinalQuestion"
        )
        .addEventListener(
            "click",
            function() {

                addFinalAssessmentQuestion();

            }
        );


    document
        .getElementById(
            "saveFinalAssessment"
        )
        .addEventListener(
            "click",
            function() {

                saveFinalAssessment(
                    course,
                    assessment
                );

            }
        );


    document
        .querySelectorAll(
            ".remove-final-question"
        )
        .forEach(
            button => {

                button.addEventListener(
                    "click",
                    function() {

                        button
                            .closest(
                                ".final-question"
                            )
                            .remove();

                        renumberFinalQuestions();

                    }
                );

            }
        );

}


// ==========================================
// RENDER FINAL QUESTION
// ==========================================

function renderFinalQuestion(
    question,
    number
) {

    return `

        <div
            class="final-question"
            style="
                padding:14px;
                background:#f8f9fc;
                border:1px solid #e5e9f0;
                border-radius:10px;
                margin-bottom:10px;
            "
        >

            <div
                style="
                    display:flex;
                    justify-content:space-between;
                    align-items:center;
                    margin-bottom:10px;
                "
            >

                <strong
                    class="final-question-number"
                    style="
                        font-size:10px;
                        color:#071D49;
                    "
                >
                    Question ${number}
                </strong>


                <button
                    type="button"
                    class="remove-final-question"
                    style="
                        border:0;
                        background:#f9eeee;
                        color:#b13f3f;
                        padding:5px 7px;
                        border-radius:5px;
                        cursor:pointer;
                        font-size:8px;
                    "
                >
                    Remove
                </button>

            </div>


            <div class="course-field">

                <label>
                    Question
                </label>

                <textarea
                    class="final-question-text"
                    rows="3"
                >${escapeHTML(
                    question?.question_text ||
                    ""
                )}</textarea>

            </div>


            <div
                style="
                    display:grid;
                    grid-template-columns:
                        1fr 1fr;
                    gap:8px;
                    margin-top:8px;
                "
            >

                <input
                    class="final-option-a"
                    placeholder="Option A"
                    value="${escapeHTML(
                        question?.option_a ||
                        ""
                    )}"
                >


                <input
                    class="final-option-b"
                    placeholder="Option B"
                    value="${escapeHTML(
                        question?.option_b ||
                        ""
                    )}"
                >


                <input
                    class="final-option-c"
                    placeholder="Option C"
                    value="${escapeHTML(
                        question?.option_c ||
                        ""
                    )}"
                >


                <input
                    class="final-option-d"
                    placeholder="Option D"
                    value="${escapeHTML(
                        question?.option_d ||
                        ""
                    )}"
                >

            </div>


            <div
                style="
                    margin-top:8px;
                "
            >

                <select
                    class="final-correct-answer"
                    style="
                        width:100%;
                        border:1px solid #e1e5ed;
                        border-radius:8px;
                        padding:9px;
                        font-family:inherit;
                        font-size:9px;
                        color:#071D49;
                        background:white;
                    "
                >

                    <option value="">
                        Select correct answer
                    </option>


                    <option
                        value="A"
                        ${
                            question?.correct_answer === "A"
                            ? "selected"
                            : ""
                        }
                    >
                        Option A
                    </option>


                    <option
                        value="B"
                        ${
                            question?.correct_answer === "B"
                            ? "selected"
                            : ""
                        }
                    >
                        Option B
                    </option>


                    <option
                        value="C"
                        ${
                            question?.correct_answer === "C"
                            ? "selected"
                            : ""
                        }
                    >
                        Option C
                    </option>


                    <option
                        value="D"
                        ${
                            question?.correct_answer === "D"
                            ? "selected"
                            : ""
                        }
                    >
                        Option D
                    </option>

                </select>

            </div>

        </div>

    `;

}


// ==========================================
// ADD FINAL QUESTION
// ==========================================

function addFinalAssessmentQuestion() {

    const container =
        document.getElementById(
            "finalQuestionsContainer"
        );


    if (!container) {

        return;

    }


    const currentCount =
        container.querySelectorAll(
            ".final-question"
        ).length;


    if (
        currentCount >= 60
    ) {

        alert(
            "The final assessment question bank cannot contain more than 60 questions."
        );

        return;

    }


    const empty =
        container.querySelector(
            "div[style*='text-align:center']"
        );


    if (empty) {

        empty.remove();

    }


    const wrapper =
        document.createElement(
            "div"
        );


    wrapper.innerHTML =
        renderFinalQuestion(
            null,
            currentCount + 1
        );


    const question =
        wrapper.firstElementChild;


    container.appendChild(
        question
    );


    question
        .querySelector(
            ".remove-final-question"
        )
        .addEventListener(
            "click",
            function() {

                question.remove();

                renumberFinalQuestions();

            }
        );


    updateFinalQuestionCounter();

}


// ==========================================
// RENUMBER FINAL QUESTIONS
// ==========================================

function renumberFinalQuestions() {

    const questions =
        document.querySelectorAll(
            ".final-question"
        );


    questions.forEach(
        function(
            question,
            index
        ) {

            const label =
                question.querySelector(
                    ".final-question-number"
                );


            if (label) {

                label.textContent =
                    "Question " +
                    (index + 1);

            }

        }
    );


    updateFinalQuestionCounter();

}


// ==========================================
// FINAL QUESTION COUNTER
// ==========================================

function updateFinalQuestionCounter() {

    const counter =
        document.getElementById(
            "finalQuestionCounter"
        );


    const questions =
        document.querySelectorAll(
            ".final-question"
        );


    if (counter) {

        counter.textContent =
            questions.length +
            "/60";

    }

}


// ==========================================
// SAVE FINAL ASSESSMENT
// ==========================================

async function saveFinalAssessment(
    course,
    existingAssessment
) {

    const title =
        document
            .getElementById(
                "finalAssessmentTitle"
            )
            .value
            .trim();


    const description =
        document
            .getElementById(
                "finalAssessmentDescription"
            )
            .value
            .trim();


    const passMark =
        Number(
            document
                .getElementById(
                    "finalAssessmentPassMark"
                )
                .value || 50
        );


    const questionElements =
        document.querySelectorAll(
            ".final-question"
        );


    if (!title) {

        alert(
            "Please enter an assessment title."
        );

        return;

    }


    if (
        questionElements.length >
        60
    ) {

        alert(
            "The final assessment cannot contain more than 60 questions."
        );

        return;

    }


    const saveButton =
        document.getElementById(
            "saveFinalAssessment"
        );


    saveButton.disabled =
        true;

    saveButton.textContent =
        "Saving Assessment...";


    try {

        let assessmentId =
            existingAssessment?.id;


        // ==================================
        // CREATE ASSESSMENT
        // ==================================

        if (assessmentId) {

            const updateResult =
                await supabase

                    .from("assessments")

                    .update({

                        title:
                            title,

                        description:
                            description,

                        total_questions:
                            questionElements.length,

                        pass_mark:
                            passMark

                    })

                    .eq(
                        "id",
                        assessmentId
                    );


            if (
                updateResult.error
            ) {

                throw updateResult.error;

            }

        }

        else {

            const insertResult =
                await supabase

                    .from("assessments")

                    .insert({

                        course_id:
                            course.id,

                        title:
                            title,

                        description:
                            description,

                        assessment_type:
                            "final",

                        total_questions:
                            questionElements.length,

                        pass_mark:
                            passMark

                    })

                    .select()

                    .single();


            if (
                insertResult.error
            ) {

                throw insertResult.error;

            }


            assessmentId =
                insertResult.data.id;

        }


        // ==================================
        // DELETE EXISTING QUESTIONS
        // ==================================

        const deleteResult =
            await supabase

                .from("questions")

                .delete()

                .eq(
                    "assessment_id",
                    assessmentId
                );


        if (
            deleteResult.error
        ) {

            throw deleteResult.error;

        }


        // ==================================
        // INSERT QUESTIONS
        // ==================================

        for (
            let index = 0;
            index < questionElements.length;
            index++
        ) {

            const element =
                questionElements[index];


            const questionText =
                element
                    .querySelector(
                        ".final-question-text"
                    )
                    .value
                    .trim();


            const optionA =
                element
                    .querySelector(
                        ".final-option-a"
                    )
                    .value
                    .trim();


            const optionB =
                element
                    .querySelector(
                        ".final-option-b"
                    )
                    .value
                    .trim();


            const optionC =
                element
                    .querySelector(
                        ".final-option-c"
                    )
                    .value
                    .trim();


            const optionD =
                element
                    .querySelector(
                        ".final-option-d"
                    )
                    .value
                    .trim();


            const correctAnswer =
                element
                    .querySelector(
                        ".final-correct-answer"
                    )
                    .value;


            if (
                !questionText ||
                !optionA ||
                !optionB ||
                !optionC ||
                !optionD ||
                !correctAnswer
            ) {

                throw new Error(
                    `Question ${index + 1} is incomplete.`
                );

            }


            const insertResult =
                await supabase

                    .from("questions")

                    .insert({

                        assessment_id:
                            assessmentId,

                        question_number:
                            index + 1,

                        question_text:
                            questionText,

                        option_a:
                            optionA,

                        option_b:
                            optionB,

                        option_c:
                            optionC,

                        option_d:
                            optionD,

                        correct_answer:
                            correctAnswer

                    });


            if (
                insertResult.error
            ) {

                throw insertResult.error;

            }

        }


        alert(
            "Final assessment saved successfully!"
        );


        await openFinalAssessmentEditor(
            course.id
        );

    }

    catch (error) {

        console.error(
            "Save final assessment error:",
            error
        );


        alert(
            "Final assessment could not be saved.\n\n" +
            error.message
        );

    }

    finally {

        saveButton.disabled =
            false;

        saveButton.textContent =
            "Save Final Assessment";

    }

}


// ==========================================
// ASSESSMENTS NAVIGATION
// ==========================================

const assessmentsNavBtn =
    document.getElementById(
        "assessmentsNavBtn"
    );


if (assessmentsNavBtn) {

    assessmentsNavBtn.addEventListener(
        "click",
        function() {

            document
                .querySelectorAll(
                    ".admin-nav button"
                )
                .forEach(
                    button =>
                        button.classList.remove(
                            "active"
                        )
                );


            assessmentsNavBtn.classList.add(
                "active"
            );


            openAssessmentsManager();

        }
    );

}

// ==========================================
// CERTIFICATE MANAGEMENT
// ==========================================

async function openCertificatesManager() {

    await ensureManagementModal();

    managementModal.classList.add("show");

    const body =
        managementModal.querySelector(
            ".management-modal-body"
        );

    body.innerHTML = `

        <div style="padding:25px;">

            <!-- ==================================
                 HEADER
            ================================== -->

            <div
                style="
                    display:flex;
                    justify-content:space-between;
                    align-items:flex-start;
                    gap:15px;
                    margin-bottom:22px;
                "
            >

                <div>

                    <span
                        style="
                            font-size:8px;
                            color:#D4AF37;
                            font-weight:700;
                            letter-spacing:1px;
                        "
                    >
                        CERTIFICATE MANAGEMENT
                    </span>

                    <h2
                        style="
                            margin:4px 0;
                            font-size:18px;
                            color:#071D49;
                        "
                    >
                        Certificates
                    </h2>

                    <p
                        style="
                            margin:5px 0 0;
                            color:#8991a2;
                            font-size:9px;
                        "
                    >
                        Review students who have passed the final assessment,
                        issue certificates, attach certificate files and manage
                        existing certificates.
                    </p>

                </div>


                <button
                    type="button"
                    id="closeCertificatesManager"
                    style="
                        width:34px;
                        height:34px;
                        border:0;
                        border-radius:8px;
                        background:#eef2f9;
                        color:#071D49;
                        cursor:pointer;
                    "
                >

                    <i data-lucide="x"></i>

                </button>

            </div>


            <!-- ==================================
                 SUMMARY
            ================================== -->

            <div
                style="
                    display:grid;
                    grid-template-columns:
                        repeat(3, 1fr);
                    gap:10px;
                    margin-bottom:20px;
                "
            >

                <div
                    style="
                        background:#f8f9fc;
                        border:1px solid #e5e9f0;
                        border-radius:10px;
                        padding:13px;
                    "
                >

                    <div
                        style="
                            font-size:7px;
                            color:#8991a2;
                            text-transform:uppercase;
                        "
                    >
                        Eligible
                    </div>

                    <strong
                        id="certificateEligibleCount"
                        style="
                            display:block;
                            margin-top:4px;
                            font-size:18px;
                            color:#071D49;
                        "
                    >
                        0
                    </strong>

                </div>


                <div
                    style="
                        background:#f8f9fc;
                        border:1px solid #e5e9f0;
                        border-radius:10px;
                        padding:13px;
                    "
                >

                    <div
                        style="
                            font-size:7px;
                            color:#8991a2;
                            text-transform:uppercase;
                        "
                    >
                        Issued
                    </div>

                    <strong
                        id="certificatesIssuedCount"
                        style="
                            display:block;
                            margin-top:4px;
                            font-size:18px;
                            color:#28764b;
                        "
                    >
                        0
                    </strong>

                </div>


                <div
                    style="
                        background:#f8f9fc;
                        border:1px solid #e5e9f0;
                        border-radius:10px;
                        padding:13px;
                    "
                >

                    <div
                        style="
                            font-size:7px;
                            color:#8991a2;
                            text-transform:uppercase;
                        "
                    >
                        Revoked
                    </div>

                    <strong
                        id="certificatesRevokedCount"
                        style="
                            display:block;
                            margin-top:4px;
                            font-size:18px;
                            color:#b13f3f;
                        "
                    >
                        0
                    </strong>

                </div>

            </div>


            <!-- ==================================
                 ELIGIBLE STUDENTS
            ================================== -->

            <div
                style="
                    display:flex;
                    justify-content:space-between;
                    align-items:center;
                    gap:10px;
                    margin-bottom:10px;
                "
            >

                <div>

                    <strong
                        style="
                            font-size:11px;
                            color:#071D49;
                        "
                    >
                        Students Eligible for Certification
                    </strong>

                    <div
                        style="
                            margin-top:3px;
                            font-size:8px;
                            color:#8991a2;
                        "
                    >
                        Students who have successfully passed a final assessment.
                    </div>

                </div>


                <button
                    type="button"
                    id="refreshCertificateCandidatesBtn"
                    style="
                        border:0;
                        background:#071D49;
                        color:white;
                        padding:8px 11px;
                        border-radius:7px;
                        cursor:pointer;
                        font-size:8px;
                    "
                >
                    ↻ Refresh
                </button>

            </div>


            <div
                id="certificateCandidatesList"
                style="
                    margin-bottom:25px;
                "
            >

                <div
                    style="
                        padding:30px;
                        text-align:center;
                        color:#8991a2;
                        font-size:9px;
                    "
                >
                    Loading eligible students...
                </div>

            </div>


            <!-- ==================================
                 ISSUED CERTIFICATES
            ================================== -->

            <div
                style="
                    display:flex;
                    justify-content:space-between;
                    align-items:center;
                    gap:10px;
                    margin-bottom:10px;
                "
            >

                <div>

                    <strong
                        style="
                            font-size:11px;
                            color:#071D49;
                        "
                    >
                        Issued Certificates
                    </strong>

                    <div
                        style="
                            margin-top:3px;
                            font-size:8px;
                            color:#8991a2;
                        "
                    >
                        Previously issued certificates and their verification status.
                    </div>

                </div>

            </div>


            <div
                id="certificatesList"
            >

                <div
                    style="
                        padding:30px;
                        text-align:center;
                        color:#8991a2;
                        font-size:9px;
                    "
                >
                    Loading certificates...
                </div>

            </div>

        </div>

    `;


    refreshIcons();


    const closeButton =
        document.getElementById(
            "closeCertificatesManager"
        );


    if (closeButton) {

        closeButton.addEventListener(
            "click",
            function() {

                managementModal.classList.remove(
                    "show"
                );

            }
        );

    }


    const refreshButton =
        document.getElementById(
            "refreshCertificateCandidatesBtn"
        );


    if (refreshButton) {

        refreshButton.addEventListener(
            "click",
            async function() {

                await loadCertificateCandidates();

                await loadCertificatesManager();

            }
        );

    }


    await loadCertificateCandidates();

    await loadCertificatesManager();

}


// ==========================================
// LOAD CERTIFICATE CANDIDATES
// ==========================================

async function loadCertificateCandidates() {

    const container =
        document.getElementById(
            "certificateCandidatesList"
        );


    if (!container) {

        return;

    }


    container.innerHTML = `

        <div
            style="
                padding:30px;
                text-align:center;
                color:#8991a2;
                font-size:9px;
            "
        >
            Checking completed assessments...
        </div>

    `;


    try {

        // ======================================
        // GET FINAL ASSESSMENTS
        // ======================================

        const assessmentResult =
            await supabase

                .from("assessments")

                .select(`
                    id,
                    course_id,
                    title,
                    assessment_type,
                    module_id,
                    total_questions,
                    pass_mark
                `)

                .eq(
                    "assessment_type",
                    "final"
                )

                .is(
                    "module_id",
                    null
                );


        if (assessmentResult.error) {

            throw assessmentResult.error;

        }


        const assessments =
            assessmentResult.data || [];


        if (assessments.length === 0) {

            updateCertificateEligibleCount(0);


            container.innerHTML = `

                <div
                    style="
                        padding:25px;
                        background:#f8f9fc;
                        border-radius:10px;
                        text-align:center;
                        color:#8991a2;
                        font-size:9px;
                    "
                >

                    <div
                        style="
                            font-size:28px;
                            margin-bottom:8px;
                        "
                    >
                        📝
                    </div>

                    No final assessments have been created yet.

                </div>

            `;

            return;

        }


        const assessmentMap =
            new Map();


        assessments.forEach(
            function(assessment) {

                assessmentMap.set(
                    assessment.id,
                    assessment
                );

            }
        );


        const assessmentIds =
            assessments.map(
                assessment =>
                    assessment.id
            );


        // ======================================
        // GET PASSED ATTEMPTS
        // ======================================

        const attemptsResult =
            await supabase

                .from("assessment_attempts")

                .select(`
                    id,
                    student_id,
                    assessment_id,
                    score,
                    passed,
                    completed_at
                `)

                .eq(
                    "passed",
                    true
                )

                .in(
                    "assessment_id",
                    assessmentIds
                )

                .order(
                    "completed_at",
                    {
                        ascending:false
                    }
                );


        if (attemptsResult.error) {

            throw attemptsResult.error;

        }


        const attempts =
            attemptsResult.data || [];


        if (attempts.length === 0) {

            updateCertificateEligibleCount(0);


            container.innerHTML = `

                <div
                    style="
                        padding:25px;
                        background:#f8f9fc;
                        border-radius:10px;
                        text-align:center;
                        color:#8991a2;
                        font-size:9px;
                    "
                >

                    <div
                        style="
                            font-size:28px;
                            margin-bottom:8px;
                        "
                    >
                        🎓
                    </div>

                    No students are eligible for certification yet.

                    <div
                        style="
                            margin-top:6px;
                            font-size:8px;
                            color:#a2a9b7;
                        "
                    >
                        Eligible students will appear here after
                        successfully passing a final assessment.
                    </div>

                </div>

            `;

            return;

        }


        // ======================================
        // KEEP LATEST PASSED ATTEMPT
        // PER STUDENT / ASSESSMENT
        // ======================================

        const latestAttempts =
            new Map();


        attempts.forEach(
            function(attempt) {

                const key =
                    attempt.student_id +
                    "_" +
                    attempt.assessment_id;


                if (
                    !latestAttempts.has(
                        key
                    )
                ) {

                    latestAttempts.set(
                        key,
                        attempt
                    );

                }

            }
        );


        const selectedAttempts =
            Array.from(
                latestAttempts.values()
            );


        // ======================================
        // GET COURSE IDS
        // ======================================

        const courseIds =
            Array.from(
                new Set(
                    selectedAttempts

                        .map(
                            attempt =>
                                assessmentMap
                                    .get(
                                        attempt.assessment_id
                                    )
                                    ?.course_id
                        )

                        .filter(Boolean)
                )
            );


        // ======================================
        // GET COURSES
        // ======================================

        let courses = [];


        if (courseIds.length > 0) {

            const coursesResult =
                await supabase

                    .from("courses")

                    .select(`
                        id,
                        title,
                        category
                    `)

                    .in(
                        "id",
                        courseIds
                    );


            if (coursesResult.error) {

                throw coursesResult.error;

            }


            courses =
                coursesResult.data || [];

        }


        const courseMap =
            new Map();


        courses.forEach(
            function(course) {

                courseMap.set(
                    course.id,
                    course
                );

            }
        );


        // ======================================
        // GET STUDENT PROFILES
        // ======================================

        const studentIds =
            Array.from(
                new Set(
                    selectedAttempts

                        .map(
                            attempt =>
                                attempt.student_id
                        )

                        .filter(Boolean)
                )
            );


        let profiles = [];


        if (studentIds.length > 0) {

            const profilesResult =
                await supabase

                    .from("profiles")

                    .select(`
                        id,
                        full_name,
                        email
                    `)

                    .in(
                        "id",
                        studentIds
                    );


            if (profilesResult.error) {

                throw profilesResult.error;

            }


            profiles =
                profilesResult.data || [];

        }


        const profileMap =
            new Map();


        profiles.forEach(
            function(profile) {

                profileMap.set(
                    profile.id,
                    profile
                );

            }
        );


        // ======================================
        // GET QUESTIONS / TOTAL MARKS
        // ======================================

        const totalMarksMap =
            new Map();


        const questionsResult =
            await supabase

                .from("questions")

                .select(`
                    assessment_id,
                    marks
                `)

                .in(
                    "assessment_id",
                    assessmentIds
                );


        if (questionsResult.error) {

            throw questionsResult.error;

        }


        const assessmentQuestions =
            questionsResult.data || [];


        assessmentQuestions.forEach(
            function(question) {

                const currentTotal =
                    totalMarksMap.get(
                        question.assessment_id
                    ) || 0;


                totalMarksMap.set(

                    question.assessment_id,

                    currentTotal +
                    Number(
                        question.marks || 1
                    )

                );

            }
        );


        // ======================================
        // GET EXISTING CERTIFICATES
        // ======================================

        const certificatesResult =
            await supabase

                .from("certificates")

                .select(`
                    id,
                    student_id,
                    student_email,
                    course_id,
                    status,
                    certificate_number,
                    certificate_file_url
                `);


        if (certificatesResult.error) {

            throw certificatesResult.error;

        }


        const certificates =
            certificatesResult.data || [];


        const certificateMap =
            new Map();


        certificates.forEach(
            function(certificate) {

                const key =
                    (
                        certificate.student_id ||
                        certificate.student_email ||
                        ""
                    ) +
                    "_" +
                    certificate.course_id;


                certificateMap.set(
                    key,
                    certificate
                );

            }
        );


        // ======================================
        // BUILD CANDIDATES
        // ======================================

        const candidates =
            selectedAttempts

                .map(
                    function(attempt) {

                        const assessment =
                            assessmentMap.get(
                                attempt.assessment_id
                            );


                        if (!assessment) {

                            return null;

                        }


                        const course =
                            courseMap.get(
                                assessment.course_id
                            );


                        const profile =
                            profileMap.get(
                                attempt.student_id
                            );


                        if (!course) {

                            return null;

                        }


                        const totalMarks =
                            totalMarksMap.get(
                                assessment.id
                            ) ||
                            Number(
                                assessment.total_questions ||
                                0
                            );


                        const achievedMarks =
                            Number(
                                attempt.score || 0
                            );


                        const percentage =
                            totalMarks > 0

                                ? Math.round(
                                    (
                                        achievedMarks /
                                        totalMarks
                                    ) * 100
                                )

                                : 0;


                        const studentEmail =
                            profile?.email ||
                            null;


                        const studentKey =
                            attempt.student_id ||
                            studentEmail ||
                            "";


                        const key =
                            studentKey +
                            "_" +
                            course.id;


                        const existingCertificate =
                            certificateMap.get(
                                key
                            );


                        const passMark =
                            Number(
                                assessment.pass_mark ||
                                50
                            );


                        return {

                            attempt,

                            assessment,

                            course,

                            profile,

                            totalMarks,

                            achievedMarks,

                            percentage,

                            passMark,

                            existingCertificate

                        };

                    }
                )

                .filter(Boolean);


        const eligibleCandidates =
            candidates.filter(
                candidate =>
                    !candidate.existingCertificate
            );


        updateCertificateEligibleCount(
            eligibleCandidates.length
        );


        if (candidates.length === 0) {

            container.innerHTML = `

                <div
                    style="
                        padding:25px;
                        background:#f8f9fc;
                        border-radius:10px;
                        text-align:center;
                        color:#8991a2;
                        font-size:9px;
                    "
                >
                    No eligible students found.
                </div>

            `;

            return;

        }


        container.innerHTML =
            candidates

                .map(
                    candidate =>
                        renderCertificateCandidate(
                            candidate
                        )
                )

                .join("");


        // ======================================
        // ISSUE BUTTONS
        // ======================================

        container

            .querySelectorAll(
                ".issue-certificate-btn"
            )

            .forEach(
                function(button) {

                    button.addEventListener(
                        "click",
                        function() {

                            const candidate =
                                candidates.find(
                                    item =>
                                        item.attempt.id ===
                                        button.dataset.attemptId
                                );


                            if (!candidate) {

                                return;

                            }


                            handleIssueCertificate(
                                candidate
                            );

                        }
                    );

                }
            );

    }

    catch (error) {

        console.error(
            "Certificate candidates error:",
            error
        );


        updateCertificateEligibleCount(0);


        container.innerHTML = `

            <div
                style="
                    padding:25px;
                    background:#f9eeee;
                    border-radius:10px;
                    color:#b13f3f;
                    font-size:9px;
                "
            >

                Unable to load certification candidates.

                <br><br>

                ${escapeHTML(
                    error.message ||
                    "Unknown error."
                )}

            </div>

        `;

    }

}


// ==========================================
// UPDATE ELIGIBLE COUNT
// ==========================================

function updateCertificateEligibleCount(
    count
) {

    const element =
        document.getElementById(
            "certificateEligibleCount"
        );


    if (element) {

        element.textContent =
            count;

    }

}


// ==========================================
// RENDER CERTIFICATE CANDIDATE
// ==========================================

function renderCertificateCandidate(
    candidate
) {

    const studentName =
        candidate.profile?.full_name ||
        "Student";


    const studentEmail =
        candidate.profile?.email ||
        "No email";


    const courseName =
        candidate.course?.title ||
        "Course";


    const passMark =
        Number(
            candidate.passMark ||
            candidate.assessment.pass_mark ||
            50
        );


    const score =
        Number(
            candidate.percentage ||
            0
        );


    const completedDate =
        candidate.attempt.completed_at

            ? new Date(
                candidate.attempt.completed_at
            ).toLocaleDateString()

            : "—";


    const existing =
        candidate.existingCertificate;


    return `

        <div
            style="
                border:1px solid #e5e9f0;
                border-radius:11px;
                padding:15px;
                margin-bottom:10px;
                background:white;
            "
        >

            <div
                style="
                    display:flex;
                    justify-content:space-between;
                    align-items:flex-start;
                    gap:10px;
                "
            >

                <div>

                    <strong
                        style="
                            font-size:11px;
                            color:#071D49;
                        "
                    >
                        ${escapeHTML(
                            studentName
                        )}
                    </strong>


                    <div
                        style="
                            margin-top:3px;
                            font-size:8px;
                            color:#8991a2;
                        "
                    >
                        ${escapeHTML(
                            studentEmail
                        )}
                    </div>

                </div>


                <span
                    style="
                        padding:5px 8px;
                        border-radius:20px;
                        background:#eef9f2;
                        color:#28764b;
                        font-size:8px;
                        font-weight:700;
                        text-transform:uppercase;
                    "
                >
                    PASSED
                </span>

            </div>


            <div
                style="
                    display:grid;
                    grid-template-columns:
                        repeat(3, 1fr);
                    gap:8px;
                    margin-top:14px;
                "
            >

                <div>

                    <div
                        style="
                            font-size:7px;
                            color:#8991a2;
                            text-transform:uppercase;
                        "
                    >
                        Course
                    </div>

                    <strong
                        style="
                            display:block;
                            margin-top:3px;
                            font-size:9px;
                            color:#071D49;
                        "
                    >
                        ${escapeHTML(
                            courseName
                        )}
                    </strong>

                </div>


                <div>

                    <div
                        style="
                            font-size:7px;
                            color:#8991a2;
                            text-transform:uppercase;
                        "
                    >
                        Final Score
                    </div>

                    <strong
                        style="
                            display:block;
                            margin-top:3px;
                            font-size:10px;
                            color:#28764b;
                        "
                    >
                        ${escapeHTML(
                            String(score)
                        )}%
                    </strong>

                </div>


                <div>

                    <div
                        style="
                            font-size:7px;
                            color:#8991a2;
                            text-transform:uppercase;
                        "
                    >
                        Pass Mark
                    </div>

                    <strong
                        style="
                            display:block;
                            margin-top:3px;
                            font-size:10px;
                            color:#071D49;
                        "
                    >
                        ${escapeHTML(
                            String(passMark)
                        )}%
                    </strong>

                </div>

            </div>


            <div
                style="
                    margin-top:12px;
                    padding-top:10px;
                    border-top:1px solid #edf0f5;
                    display:flex;
                    justify-content:space-between;
                    align-items:center;
                    gap:10px;
                    flex-wrap:wrap;
                "
            >

                <span
                    style="
                        font-size:8px;
                        color:#8991a2;
                    "
                >
                    Assessment completed:
                    ${escapeHTML(
                        completedDate
                    )}
                </span>


                ${
                    existing

                    ?

                    `

                        <div
                            style="
                                display:flex;
                                align-items:center;
                                gap:7px;
                                flex-wrap:wrap;
                            "
                        >

                            <span
                                style="
                                    padding:7px 10px;
                                    border-radius:6px;
                                    background:${
                                        existing.status ===
                                        "revoked"

                                            ? "#f9eeee"

                                            : "#eef9f2"
                                    };
                                    color:${
                                        existing.status ===
                                        "revoked"

                                            ? "#b13f3f"

                                            : "#28764b"
                                    };
                                    font-size:8px;
                                    font-weight:600;
                                "
                            >
                                ${
                                    existing.status ===
                                    "revoked"

                                        ? "Certificate Revoked"

                                        : "Certificate Already Issued"
                                }
                            </span>

                        </div>

                    `

                    :

                    `

                        <button
                            type="button"
                            class="issue-certificate-btn"
                            data-attempt-id="${escapeHTML(
                                candidate.attempt.id
                            )}"
                            style="
                                border:0;
                                background:#071D49;
                                color:white;
                                padding:8px 11px;
                                border-radius:7px;
                                cursor:pointer;
                                font-size:8px;
                                font-weight:600;
                            "
                        >
                            Issue Certificate
                        </button>

                    `
                }

            </div>

        </div>

    `;

}


// ==========================================
// HANDLE ISSUE CERTIFICATE
// ==========================================

async function handleIssueCertificate(
    candidate
) {

    const studentName =
        candidate.profile?.full_name ||
        "Student";


    const studentEmail =
        candidate.profile?.email ||
        null;


    const courseName =
        candidate.course?.title ||
        "Course";


    const score =
        Number(
            candidate.percentage ||
            0
        );


    const passMark =
        Number(
            candidate.passMark ||
            candidate.assessment.pass_mark ||
            50
        );


    if (score < passMark) {

        alert(
            "This student has not reached the required pass mark."
        );

        return;

    }


    // Certificate issuance is only allowed after the student
    // has completed the mandatory course evaluation.
    const evaluationResult = await supabase
        .from("course_evaluations")
        .select("id,submitted_at")
        .eq("student_id", candidate.attempt.student_id)
        .eq("course_id", candidate.course.id)
        .maybeSingle();

    if (evaluationResult.error) {

        console.error(
            "Evaluation check failed:",
            evaluationResult.error
        );

        alert(
            "The evaluation status could not be checked. Please try again."
        );

        return;

    }

    if (!evaluationResult.data) {

        alert(
            "Certificate cannot be issued yet. The student must complete the Course Evaluation first."
        );

        return;

    }


    const confirmed =
        confirm(
            `Issue a certificate to ${studentName} for ${courseName}?\n\n` +
            `Final Assessment: ${score}%\n` +
            `Required Pass Mark: ${passMark}%\n\n` +
            `The certificate record will be created first.`
        );


    if (!confirmed) {

        return;

    }


    try {

        const certificate =
            await issueCertificate({

                studentId:
                    candidate.attempt.student_id,

                studentName:
                    studentName,

                studentEmail:
                    studentEmail,

                courseId:
                    candidate.course.id,

                courseName:
                    courseName,

                assessmentId:
                    candidate.assessment.id,

                assessmentScore:
                    score,

                passMark:
                    passMark

            });


        alert(
            "Certificate issued successfully.\n\n" +
            "Certificate Number:\n" +
            certificate.certificate_number +
            "\n\n" +
            "You can now attach the generated certificate PDF/file."
        );


        // Send the learner an email containing a direct certificate download/view link.
        try{const publicCertificateUrl=new URL("certificate.html?number="+encodeURIComponent(certificate.certificate_number),window.location.href).href;await fetch("https://formsubmit.co/ajax/"+encodeURIComponent(studentEmail||""),{method:"POST",headers:{"Content-Type":"application/json","Accept":"application/json"},body:JSON.stringify({_subject:`ANDROMEDA ESHS ACADEMY Certificate — ${courseName}`,name:studentName,email:studentEmail,message:`Congratulations ${studentName}. Your certificate for ${courseName} has been issued.\n\nCertificate Number: ${certificate.certificate_number}\n\nDownload / view your certificate here: ${publicCertificateUrl}`,_captcha:"false"})});}catch(err){console.warn("Certificate email could not be sent:",err)}

        // ======================================
        // ASK FOR CERTIFICATE FILE URL
        // ======================================

        const fileUrl =
            prompt(
                "Paste the certificate PDF/file URL.\n\n" +
                "You can leave this blank and add the URL later."
            );


        if (
            fileUrl !== null &&
            fileUrl.trim()
        ) {

            await updateCertificateFileUrl(
                certificate.id,
                fileUrl.trim()
            );

        }


        await loadCertificateCandidates();

        await loadCertificatesManager();

    }

    catch (error) {

        console.error(
            "Issue certificate error:",
            error
        );


        alert(
            "Certificate could not be issued.\n\n" +
            (
                error.message ||
                "Unknown error."
            )
        );

    }

}


// ==========================================
// UPDATE CERTIFICATE FILE URL
// ==========================================

async function updateCertificateFileUrl(
    certificateId,
    fileUrl
) {

    if (!certificateId) {

        throw new Error(
            "Certificate ID is required."
        );

    }


    const result =
        await supabase

            .from("certificates")

            .update({

                certificate_file_url:
                    fileUrl ||
                    null,

                updated_at:
                    new Date().toISOString()

            })

            .eq(
                "id",
                certificateId
            );


    if (result.error) {

        throw result.error;

    }


    return true;

}


// ==========================================
// ATTACH / CHANGE CERTIFICATE FILE
// ==========================================

async function attachCertificateFile(
    certificateId
) {

    if (!certificateId) {

        alert(
            "Certificate ID is missing."
        );

        return;

    }


    try {

        const url =
            prompt(
                "Paste the certificate PDF/file URL:"
            );


        if (url === null) {

            return;

        }


        const cleanUrl =
            url.trim();


        if (!cleanUrl) {

            alert(
                "Certificate file URL cannot be empty."
            );

            return;

        }


        await updateCertificateFileUrl(
            certificateId,
            cleanUrl
        );


        alert(
            "Certificate file URL saved successfully."
        );


        await loadCertificatesManager();

    }

    catch (error) {

        console.error(
            "Attach certificate file error:",
            error
        );


        alert(
            "Certificate file URL could not be saved.\n\n" +
            (
                error.message ||
                "Unknown error."
            )
        );

    }

}


// ==========================================
// REMOVE CERTIFICATE FILE URL
// ==========================================

async function removeCertificateFile(
    certificateId
) {

    const confirmed =
        confirm(
            "Remove the certificate file URL from this certificate record?"
        );


    if (!confirmed) {

        return;

    }


    try {

        const result =
            await supabase

                .from("certificates")

                .update({

                    certificate_file_url:
                        null,

                    updated_at:
                        new Date().toISOString()

                })

                .eq(
                    "id",
                    certificateId
                );


        if (result.error) {

            throw result.error;

        }


        alert(
            "Certificate file URL removed."
        );


        await loadCertificatesManager();

    }

    catch (error) {

        console.error(
            "Remove certificate file error:",
            error
        );


        alert(
            "Certificate file URL could not be removed.\n\n" +
            (
                error.message ||
                "Unknown error."
            )
        );

    }

}


// ==========================================
// OPEN CERTIFICATE FILE
// ==========================================

function openCertificateFile(
    fileUrl
) {

    if (!fileUrl) {

        alert(
            "No certificate file has been attached yet."
        );

        return;

    }


    try {

        window.open(
            fileUrl,
            "_blank",
            "noopener,noreferrer"
        );

    }

    catch (error) {

        console.error(
            "Open certificate file error:",
            error
        );

        alert(
            "The certificate file could not be opened."
        );

    }

}


// ==========================================
// LOAD CERTIFICATES
// ==========================================

async function loadCertificatesManager() {

    const container =
        document.getElementById(
            "certificatesList"
        );


    if (!container) {

        return;

    }


    container.innerHTML = `

        <div
            style="
                padding:30px;
                text-align:center;
                color:#8991a2;
                font-size:9px;
            "
        >
            Loading certificates...
        </div>

    `;


    try {

        const result =
            await supabase

                .from("certificates")

                .select("*")

                .order(
                    "created_at",
                    {
                        ascending:false
                    }
                );


        if (result.error) {

            throw result.error;

        }


        const certificates =
            result.data || [];


        updateCertificateSummary(
            certificates
        );


        if (certificates.length === 0) {

            container.innerHTML = `

                <div
                    style="
                        padding:30px;
                        background:#f8f9fc;
                        border-radius:10px;
                        text-align:center;
                        color:#8991a2;
                        font-size:9px;
                    "
                >

                    <div
                        style="
                            font-size:28px;
                            margin-bottom:8px;
                        "
                    >
                        🎓
                    </div>

                    No certificates have been issued yet.

                </div>

            `;

            return;

        }


        container.innerHTML =
            certificates

                .map(
                    certificate =>
                        renderCertificateRecord(
                            certificate
                        )
                )

                .join("");


        // ======================================
        // REVOKE BUTTONS
        // ======================================

        container

            .querySelectorAll(
                ".revoke-certificate-btn"
            )

            .forEach(
                function(button) {

                    button.addEventListener(
                        "click",
                        function() {

                            revokeCertificate(
                                button.dataset.certificateId
                            );

                        }
                    );

                }
            );


        // ======================================
        // ATTACH FILE BUTTONS
        // ======================================

        container

            .querySelectorAll(
                ".attach-certificate-file-btn"
            )

            .forEach(
                function(button) {

                    button.addEventListener(
                        "click",
                        function() {

                            attachCertificateFile(
                                button.dataset.certificateId
                            );

                        }
                    );

                }
            );


        // ======================================
        // REMOVE FILE BUTTONS
        // ======================================

        container

            .querySelectorAll(
                ".remove-certificate-file-btn"
            )

            .forEach(
                function(button) {

                    button.addEventListener(
                        "click",
                        function() {

                            removeCertificateFile(
                                button.dataset.certificateId
                            );

                        }
                    );

                }
            );


        // ======================================
        // OPEN FILE BUTTONS
        // ======================================

        container

            .querySelectorAll(
                ".open-certificate-file-btn"
            )

            .forEach(
                function(button) {

                    button.addEventListener(
                        "click",
                        function() {

                            openCertificateFile(
                                button.dataset.fileUrl
                            );

                        }
                    );

                }
            );

    }

    catch (error) {

        console.error(
            "Load certificates error:",
            error
        );


        container.innerHTML = `

            <div
                style="
                    padding:25px;
                    background:#f9eeee;
                    border-radius:10px;
                    color:#b13f3f;
                    font-size:9px;
                "
            >

                Unable to load certificates.

                <br><br>

                ${escapeHTML(
                    error.message ||
                    "Unknown error."
                )}

            </div>

        `;

    }

}


// ==========================================
// CERTIFICATE SUMMARY
// ==========================================

function updateCertificateSummary(
    certificates
) {

    const issued =
        certificates.filter(
            certificate =>
                certificate.status ===
                "issued"
        ).length;


    const revoked =
        certificates.filter(
            certificate =>
                certificate.status ===
                "revoked"
        ).length;


    const issuedElement =
        document.getElementById(
            "certificatesIssuedCount"
        );


    const revokedElement =
        document.getElementById(
            "certificatesRevokedCount"
        );


    if (issuedElement) {

        issuedElement.textContent =
            issued;

    }


    if (revokedElement) {

        revokedElement.textContent =
            revoked;

    }

}


// ==========================================
// RENDER CERTIFICATE
// ==========================================

function renderCertificateRecord(
    certificate
) {

    const status =
        certificate.status ||
        "issued";


    const isIssued =
        status === "issued";


    const statusBackground =
        isIssued

            ? "#eef9f2"

            : "#f9eeee";


    const statusColor =
        isIssued

            ? "#28764b"

            : "#b13f3f";


    const issueDate =
        certificate.issue_date

            ? new Date(
                certificate.issue_date
            ).toLocaleDateString()

            : "—";


    const score =
        certificate.assessment_score !==
        null &&
        certificate.assessment_score !==
        undefined

            ? certificate.assessment_score + "%"

            : "—";


    const hasFile =
        Boolean(
            certificate.certificate_file_url
        );


    return `

        <div
            class="certificate-record"
            data-certificate-id="${escapeHTML(
                certificate.id
            )}"
            style="
                border:1px solid #e5e9f0;
                border-radius:11px;
                padding:15px;
                margin-bottom:10px;
                background:white;
            "
        >

            <!-- ==================================
                 CERTIFICATE HEADER
            ================================== -->

            <div
                style="
                    display:flex;
                    justify-content:space-between;
                    align-items:flex-start;
                    gap:10px;
                "
            >

                <div>

                    <strong
                        style="
                            font-size:11px;
                            color:#071D49;
                        "
                    >
                        ${escapeHTML(
                            certificate.student_name ||
                            "Student"
                        )}
                    </strong>


                    <div
                        style="
                            margin-top:3px;
                            font-size:9px;
                            color:#8991a2;
                        "
                    >
                        ${escapeHTML(
                            certificate.course_name ||
                            "Course"
                        )}
                    </div>

                </div>


                <span
                    style="
                        padding:5px 8px;
                        border-radius:20px;
                        background:${statusBackground};
                        color:${statusColor};
                        font-size:8px;
                        font-weight:700;
                        text-transform:uppercase;
                    "
                >
                    ${escapeHTML(
                        status
                    )}
                </span>

            </div>


            <!-- ==================================
                 CERTIFICATE INFORMATION
            ================================== -->

            <div
                style="
                    display:grid;
                    grid-template-columns:
                        repeat(3, 1fr);
                    gap:8px;
                    margin-top:14px;
                "
            >

                <div>

                    <div
                        style="
                            font-size:7px;
                            color:#8991a2;
                            text-transform:uppercase;
                        "
                    >
                        Certificate No.
                    </div>

                    <strong
                        style="
                            display:block;
                            margin-top:3px;
                            font-size:9px;
                            color:#071D49;
                            word-break:break-word;
                        "
                    >
                        ${escapeHTML(
                            certificate.certificate_number ||
                            "—"
                        )}
                    </strong>

                </div>


                <div>

                    <div
                        style="
                            font-size:7px;
                            color:#8991a2;
                            text-transform:uppercase;
                        "
                    >
                        Assessment
                    </div>

                    <strong
                        style="
                            display:block;
                            margin-top:3px;
                            font-size:9px;
                            color:#071D49;
                        "
                    >
                        ${escapeHTML(
                            String(score)
                        )}
                    </strong>

                </div>


                <div>

                    <div
                        style="
                            font-size:7px;
                            color:#8991a2;
                            text-transform:uppercase;
                        "
                    >
                        Issue Date
                    </div>

                    <strong
                        style="
                            display:block;
                            margin-top:3px;
                            font-size:9px;
                            color:#071D49;
                        "
                    >
                        ${escapeHTML(
                            issueDate
                        )}
                    </strong>

                </div>

            </div>


            <!-- ==================================
                 FILE STATUS
            ================================== -->

            <div
                style="
                    margin-top:13px;
                    padding:10px;
                    border-radius:8px;
                    background:${
                        hasFile
                            ? "#f4f8ff"
                            : "#fafafa"
                    };
                    border:1px solid #e9edf4;
                "
            >

                <div
                    style="
                        font-size:7px;
                        color:#8991a2;
                        text-transform:uppercase;
                        margin-bottom:5px;
                    "
                >
                    Certificate File
                </div>


                <div
                    style="
                        font-size:8px;
                        color:${
                            hasFile
                                ? "#28764b"
                                : "#8991a2"
                        };
                        word-break:break-word;
                    "
                >

                    ${
                        hasFile

                            ? "Certificate file attached"

                            : "No certificate file attached yet"
                    }

                </div>


                ${
                    hasFile

                        ?

                        `

                            <div
                                style="
                                    margin-top:8px;
                                    font-size:7px;
                                    color:#8991a2;
                                    word-break:break-all;
                                "
                            >
                                ${escapeHTML(
                                    certificate.certificate_file_url
                                )}
                            </div>

                        `

                        :

                        ""

                }

            </div>


            <!-- ==================================
                 EMAIL
            ================================== -->

            <div
                style="
                    margin-top:12px;
                    font-size:8px;
                    color:#8991a2;
                    word-break:break-word;
                "
            >
                ${escapeHTML(
                    certificate.student_email ||
                    "No email"
                )}
            </div>


            <!-- ==================================
                 REVOKED REASON
            ================================== -->

            ${
                status === "revoked"

                    ?

                    `

                        <div
                            style="
                                margin-top:10px;
                                padding:9px;
                                border-radius:7px;
                                background:#f9eeee;
                                color:#8e3b3b;
                                font-size:8px;
                            "
                        >

                            <strong>
                                Revocation reason:
                            </strong>

                            <div
                                style="
                                    margin-top:3px;
                                "
                            >
                                ${escapeHTML(
                                    certificate.revoked_reason ||
                                    "No reason provided."
                                )}
                            </div>

                        </div>

                    `

                    :

                    ""

            }


            <!-- ==================================
                 ACTIONS
            ================================== -->

            <div
                style="
                    margin-top:12px;
                    padding-top:10px;
                    border-top:1px solid #edf0f5;
                    display:flex;
                    justify-content:flex-end;
                    align-items:center;
                    gap:7px;
                    flex-wrap:wrap;
                "
            >

                ${
                    hasFile

                        ?

                        `

                            <button
                                type="button"
                                class="open-certificate-file-btn"
                                data-file-url="${escapeHTML(
                                    certificate.certificate_file_url
                                )}"
                                style="
                                    border:0;
                                    background:#071D49;
                                    color:white;
                                    padding:7px 10px;
                                    border-radius:6px;
                                    cursor:pointer;
                                    font-size:8px;
                                    font-weight:600;
                                "
                            >
                                View Certificate
                            </button>


                            <button
                                type="button"
                                class="remove-certificate-file-btn"
                                data-certificate-id="${escapeHTML(
                                    certificate.id
                                )}"
                                style="
                                    border:0;
                                    background:#f4f5f7;
                                    color:#071D49;
                                    padding:7px 10px;
                                    border-radius:6px;
                                    cursor:pointer;
                                    font-size:8px;
                                    font-weight:600;
                                "
                            >
                                Remove File
                            </button>

                        `

                        :

                        ""

                }


                <button
                    type="button"
                    class="attach-certificate-file-btn"
                    data-certificate-id="${escapeHTML(
                        certificate.id
                    )}"
                    style="
                        border:0;
                        background:#f3ead0;
                        color:#7d6415;
                        padding:7px 10px;
                        border-radius:6px;
                        cursor:pointer;
                        font-size:8px;
                        font-weight:600;
                    "
                >
                    ${
                        hasFile
                            ? "Change File URL"
                            : "Attach Certificate File"
                    }
                </button>


                ${
                    status === "issued"

                        ?

                        `

                            <button
                                type="button"
                                class="revoke-certificate-btn"
                                data-certificate-id="${escapeHTML(
                                    certificate.id
                                )}"
                                style="
                                    border:0;
                                    background:#f9eeee;
                                    color:#b13f3f;
                                    padding:7px 10px;
                                    border-radius:6px;
                                    cursor:pointer;
                                    font-size:8px;
                                    font-weight:600;
                                "
                            >
                                Revoke Certificate
                            </button>

                        `

                        :

                        `

                            <span
                                style="
                                    font-size:8px;
                                    color:#b13f3f;
                                    font-weight:600;
                                "
                            >
                                Certificate revoked
                            </span>

                        `

                }

            </div>

        </div>

    `;

}


// ==========================================
// REVOKE CERTIFICATE
// ==========================================

async function revokeCertificate(
    certificateId
) {

    if (!certificateId) {

        return;

    }


    const confirmed =
        confirm(
            "Are you sure you want to revoke this certificate?\n\n" +
            "The certificate will remain in the database but its status will become REVOKED."
        );


    if (!confirmed) {

        return;

    }


    const reason =
        prompt(
            "Enter the reason for revoking this certificate:"
        );


    if (reason === null) {

        return;

    }


    const cleanReason =
        reason.trim();


    try {

        const result =
            await supabase

                .from("certificates")

                .update({

                    status:
                        "revoked",

                    revoked_at:
                        new Date().toISOString(),

                    revoked_reason:
                        cleanReason ||
                        "Certificate revoked by administrator.",

                    updated_at:
                        new Date().toISOString()

                })

                .eq(
                    "id",
                    certificateId
                );


        if (result.error) {

            throw result.error;

        }


        alert(
            "Certificate revoked successfully."
        );


        await loadCertificatesManager();

        await loadCertificateCandidates();

    }

    catch (error) {

        console.error(
            "Revoke certificate error:",
            error
        );


        alert(
            "Certificate could not be revoked.\n\n" +
            (
                error.message ||
                "Unknown error."
            )
        );

    }

}


// ==========================================
// GENERATE CERTIFICATE NUMBER
// ==========================================

function generateCertificateNumber() {

    const year =
        new Date()
            .getFullYear();


    const randomPart =
        Math.random()

            .toString(36)

            .substring(
                2,
                8
            )

            .toUpperCase();


    return (
        "AND-ESHS-" +
        year +
        "-" +
        randomPart
    );

}


// ==========================================
// ISSUE CERTIFICATE
// ==========================================

async function issueCertificate({

    studentId = null,

    studentName,

    studentEmail = null,

    courseId,

    courseName,

    assessmentId = null,

    assessmentScore = null,

    passMark = 50

}) {

    // ======================================
    // VALIDATE INPUT
    // ======================================

    if (!studentName) {

        throw new Error(
            "Student name is required."
        );

    }


    if (!courseId) {

        throw new Error(
            "Course ID is required."
        );

    }


    if (!courseName) {

        throw new Error(
            "Course name is required."
        );

    }


    if (
        assessmentScore !== null &&
        Number(assessmentScore) <
        Number(passMark)
    ) {

        throw new Error(
            "The student has not reached the required pass mark."
        );

    }


    // ======================================
    // CHECK EXISTING CERTIFICATE
    // ======================================

    let existingQuery =
        supabase

            .from("certificates")

            .select("*")

            .eq(
                "course_id",
                courseId
            );


    if (studentId) {

        existingQuery =
            existingQuery.eq(
                "student_id",
                studentId
            );

    }

    else if (studentEmail) {

        existingQuery =
            existingQuery.eq(
                "student_email",
                studentEmail
            );

    }


    const existingResult =
        await existingQuery
            .maybeSingle();


    if (existingResult.error) {

        throw existingResult.error;

    }


    if (existingResult.data) {

        throw new Error(
            "A certificate already exists for this student and course. " +
            "If the existing certificate has been revoked, review that record instead of creating a duplicate."
        );

    }


    // ======================================
    // GENERATE UNIQUE CERTIFICATE NUMBER
    // ======================================

    let certificateNumber =
        generateCertificateNumber();


    // ======================================
    // DOUBLE-CHECK CERTIFICATE NUMBER
    // ======================================

    let numberCheck =
        await supabase

            .from("certificates")

            .select("id")

            .eq(
                "certificate_number",
                certificateNumber
            )

            .maybeSingle();


    if (numberCheck.error) {

        throw numberCheck.error;

    }


    while (numberCheck.data) {

        certificateNumber =
            generateCertificateNumber();


        numberCheck =
            await supabase

                .from("certificates")

                .select("id")

                .eq(
                    "certificate_number",
                    certificateNumber
                )

                .maybeSingle();


        if (numberCheck.error) {

            throw numberCheck.error;

        }

    }


    // ======================================
    // COURSE CODE FOR CERTIFICATE
    // ======================================
    const courseCodeResult = await supabase.from("courses").select("academy_code,consult_code,course_code").eq("id",courseId).maybeSingle();
    if (courseCodeResult.error) throw courseCodeResult.error;
    const courseCode = courseCodeResult.data?.academy_code || courseCodeResult.data?.course_code || courseCodeResult.data?.consult_code || null;

    // ======================================
    // INSERT CERTIFICATE
    // ======================================

    const result =
        await supabase

            .from("certificates")

            .insert({

                student_id:
                    studentId,

                student_name:
                    studentName,

                student_email:
                    studentEmail,

                course_id:
                    courseId,

                course_name:
                    courseName,

                assessment_id:
                    assessmentId,

                assessment_score:
                    assessmentScore,

                pass_mark:
                    passMark,

                certificate_number:
                    certificateNumber,

                certificate_code:
                    courseCode,

                // File is attached separately after
                // the certificate record is created.
                certificate_file_url:
                    new URL(
                        "certificate.html?number=" +
                        encodeURIComponent(certificateNumber),
                        window.location.href
                    ).href,

                status:
                    "issued"

            })

            .select()

            .single();


    if (result.error) {

        throw result.error;

    }


    return result.data;

}


// ==========================================
// CERTIFICATES NAVIGATION
// ==========================================

const certificatesNavBtn =
    document.getElementById(
        "certificatesNavBtn"
    );


if (certificatesNavBtn) {

    certificatesNavBtn.addEventListener(
        "click",
        function() {

            document

                .querySelectorAll(
                    ".admin-nav button"
                )

                .forEach(
                    button =>
                        button.classList.remove(
                            "active"
                        )
                );


            certificatesNavBtn.classList.add(
                "active"
            );


            openCertificatesManager();

        }
    );

}

// ==========================================
// START
// ==========================================
checkSession();

// ==========================================
// VACANCY MANAGEMENT
// ==========================================
const vacanciesNavBtn=document.getElementById("vacanciesNavBtn");
if(vacanciesNavBtn){vacanciesNavBtn.addEventListener("click",()=>{setActiveAdminNav(vacanciesNavBtn);openVacanciesManager();});}
async function openVacanciesManager(){if(!managementModal)return;managementModal.classList.add("show");const body=managementModal.querySelector(".management-modal-body");body.innerHTML=`<div style="padding:25px"><div style="display:flex;justify-content:space-between;gap:12px;align-items:center;flex-wrap:wrap"><div><div style="font-size:9px;color:#D4AF37;font-weight:800;letter-spacing:.14em">RECRUITMENT</div><h2 style="margin:4px 0;color:#071D49">Vacancies</h2><p style="font-size:10px;color:#8991a2">Create and publish vacancies and connect each one to a Google Form.</p></div><button id="addVacancyAdmin" style="border:0;background:#071D49;color:#fff;padding:10px 13px;border-radius:8px;font-size:9px;cursor:pointer">+ Add Vacancy</button></div><div id="vacancyAdminList" style="margin-top:18px">Loading vacancies…</div></div>`;document.getElementById("addVacancyAdmin").onclick=()=>showVacancyForm();await loadVacancyAdminList();}
async function loadVacancyAdminList(){const box=document.getElementById("vacancyAdminList");if(!box)return;const {data,error}=await supabase.from("vacancies").select("*").order("created_at",{ascending:false});if(error){box.textContent=error.message;return}box.innerHTML=(data||[]).map(v=>`<div style="padding:14px;border:1px solid #e5e9f0;border-radius:10px;margin-bottom:9px"><strong style="color:#071D49;font-size:11px">${escapeHTML(v.title)}</strong><div style="font-size:8px;color:#8991a2;margin:4px 0">${escapeHTML(v.status||"draft")} · ${escapeHTML(v.deadline||"No deadline")}</div><p style="font-size:9px;color:#596273;line-height:1.6">${escapeHTML(v.description||"")}</p><div style="display:flex;gap:6px"><button class="edit-vac" data-id="${escapeHTML(v.id)}" style="border:0;background:#071D49;color:#fff;padding:6px 9px;border-radius:6px;font-size:8px">Edit</button><button class="del-vac" data-id="${escapeHTML(v.id)}" style="border:0;background:#f8eaea;color:#b13f3f;padding:6px 9px;border-radius:6px;font-size:8px">Delete</button></div></div>`).join("")||'<div style="padding:25px;text-align:center;color:#8991a2;font-size:9px">No vacancies yet.</div>';box.querySelectorAll(".edit-vac").forEach(b=>b.onclick=async()=>{const {data}=await supabase.from("vacancies").select("*").eq("id",b.dataset.id).maybeSingle();if(data)showVacancyForm(data)});box.querySelectorAll(".del-vac").forEach(b=>b.onclick=async()=>{if(!confirm("Delete this vacancy?"))return;const r=await supabase.from("vacancies").delete().eq("id",b.dataset.id);if(r.error)alert(r.error.message);else loadVacancyAdminList()})}
function showVacancyForm(v=null){const body=managementModal.querySelector(".management-modal-body");body.innerHTML=`<div style="padding:25px"><div style="font-size:9px;color:#D4AF37;font-weight:800">VACANCY ${v?"EDIT":"POST"}</div><h2 style="margin:4px 0;color:#071D49">${v?"Edit Vacancy":"Add Vacancy"}</h2><div style="display:grid;gap:10px;margin-top:16px"><input id="vacTitle" placeholder="Vacancy title" value="${escapeHTML(v?.title||"")}" style="padding:10px;border:1px solid #dfe4ec;border-radius:8px"><textarea id="vacDescription" rows="5" placeholder="Vacancy description" style="padding:10px;border:1px solid #dfe4ec;border-radius:8px">${escapeHTML(v?.description||"")}</textarea><input id="vacDeadline" type="date" value="${escapeHTML(v?.deadline||"")}" style="padding:10px;border:1px solid #dfe4ec;border-radius:8px"><input id="vacFormUrl" type="url" placeholder="Google Forms application URL" value="${escapeHTML(v?.google_form_url||"")}" style="padding:10px;border:1px solid #dfe4ec;border-radius:8px"><select id="vacStatus" style="padding:10px;border:1px solid #dfe4ec;border-radius:8px"><option value="draft" ${v?.status==="draft"?"selected":""}>Draft</option><option value="published" ${v?.status==="published"?"selected":""}>Published</option><option value="closed" ${v?.status==="closed"?"selected":""}>Closed</option></select><div style="display:flex;gap:8px"><button id="saveVacancy" style="border:0;background:#071D49;color:#fff;padding:10px 13px;border-radius:8px;font-size:9px">Save Vacancy</button><button id="backVacancies" type="button" style="border:1px solid #dfe4ec;background:#fff;padding:10px 13px;border-radius:8px;font-size:9px">Back</button></div><div id="vacMsg" style="font-size:9px"></div></div></div>`;document.getElementById("backVacancies").onclick=loadVacanciesManager;document.getElementById("saveVacancy").onclick=async()=>{const payload={title:document.getElementById("vacTitle").value.trim(),description:document.getElementById("vacDescription").value.trim(),deadline:document.getElementById("vacDeadline").value||null,google_form_url:document.getElementById("vacFormUrl").value.trim(),status:document.getElementById("vacStatus").value};if(!payload.title||!payload.google_form_url){document.getElementById("vacMsg").textContent="Title and Google Form URL are required.";return}const r=v?await supabase.from("vacancies").update(payload).eq("id",v.id):await supabase.from("vacancies").insert(payload);if(r.error)document.getElementById("vacMsg").textContent=r.error.message;else loadVacanciesManager()};}
async function loadVacanciesManager(){await openVacanciesManager()}
