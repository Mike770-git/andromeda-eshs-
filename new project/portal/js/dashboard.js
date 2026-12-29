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
const sidebarBackdrop = document.getElementById("sidebarBackdrop");

// Keep the dashboard from ever getting trapped on an endless loading state.
function withDashboardTimeout(promise, ms=12000, label="Request") {
    return Promise.race([
        promise,
        new Promise((_, reject) => setTimeout(() => reject(new Error(`${label} timed out. Please check your connection and try again.`)), ms))
    ]);
}

// The dashboard script is a module, so bind after the elements exist and also
// expose a tiny global fallback for mobile browsers that retain a stale page.
if (mobileMenu) mobileMenu.type = 'button';

// Native fallback keeps the hamburger tappable even if another dashboard
// listener/module is delayed on a mobile browser.
window.__andromedaToggleStudentMenu = function(event){
    event?.preventDefault?.();
    event?.stopPropagation?.();
    const side = document.getElementById("sidebar");
    const back = document.getElementById("sidebarBackdrop");
    const btn = document.getElementById("mobileMenu");
    if(!side) return false;
    const open = !side.classList.contains("open");
    side.classList.toggle("open",open);
    back?.classList.toggle("show",open);
    btn?.setAttribute("aria-expanded",open?"true":"false");
    document.body.classList.toggle("student-menu-open",open);
    return false;
};

// ==========================================
// MOBILE SIDEBAR — FINAL HARDENED HANDLER
// ==========================================
function setStudentMenu(open) {
    if (!sidebar) return;
    const next = !!open;
    sidebar.classList.toggle("open", next);
    sidebarBackdrop?.classList.toggle("show", next);
    sidebarBackdrop?.setAttribute("aria-hidden", next ? "false" : "true");
    mobileMenu?.setAttribute("aria-expanded", next ? "true" : "false");
    mobileMenu?.setAttribute("aria-label", next ? "Close menu" : "Open menu");
    document.body.classList.toggle("student-menu-open", next);
}
function toggleStudentMenu(event) {
    event?.preventDefault?.();
    event?.stopPropagation?.();
    setStudentMenu(!sidebar?.classList.contains("open"));
}
if (!window.__andromedaInlineMenuBound) mobileMenu?.addEventListener("click", toggleStudentMenu, {passive:false});
sidebarBackdrop?.addEventListener("click", () => setStudentMenu(false));
document.addEventListener("keydown", e => { if(e.key === "Escape") setStudentMenu(false); });
window.addEventListener("resize", () => { if(window.innerWidth > 800) setStudentMenu(false); });

function showDashboardToast(message) {
    const toast=document.getElementById('dashboardToast');
    if(!toast){alert(message);return;}
    toast.textContent=message; toast.classList.add('show');
    clearTimeout(window.__andromedaToastTimer);
    window.__andromedaToastTimer=setTimeout(()=>toast.classList.remove('show'),3200);
}
async function openStudentArea(area) {
    const userResult=await supabase.auth.getUser();
    const user=userResult.data?.user;
    if(!user){window.location.href='login.html';return;}
    const {data,error}=await withDashboardTimeout(supabase.from('enrollments').select('course_id,status,enrolled_at').eq('student_id',user.id).eq('status','active').order('enrolled_at',{ascending:false}).limit(10), 12000, 'Course navigation');
    if(error){showDashboardToast('Your course area is temporarily unavailable. Please try again.');return;}
    const ids=(data||[]).map(x=>x.course_id).filter(Boolean);
    let enrollment=null;
    if(ids.length){
        let cr=await withDashboardTimeout(supabase.from('courses').select('id,is_active').in('id',ids), 12000, 'Course navigation');
        // Gracefully support a deployment whose new course-status migration has not
        // reached the schema cache yet: existing enrolled students must never get stuck
        // on a permanent loading/error state just because is_active is unavailable.
        if(cr.error && /is_active|schema cache|column .*courses/i.test(String(cr.error.message||''))){
            cr=await withDashboardTimeout(supabase.from('courses').select('id').in('id',ids), 12000, 'Course navigation');
        }
        if(cr.error){showDashboardToast('Your course area is temporarily unavailable. Please try again.');return;}
        const active=new Set((cr.data||[]).filter(c=>c.is_active!==false).map(c=>c.id));
        enrollment=(data||[]).find(x=>active.has(x.course_id))||null;
    }
    if(!enrollment){
        showDashboardToast(area==='assessments' ? 'You have no active course or assessment yet. Your assessment will appear after you are enrolled in a course.' : 'You do not have an active course yet. Your course will appear here after enrollment and approval.');
        return;
    }
    const hash=area==='assessments'?'#assessments':'';
    window.location.href=`learning.html?id=${encodeURIComponent(enrollment.course_id)}${hash}`;
}

// ==========================================
// GREETING
// ==========================================

function getMalawiHoliday(date=new Date()) {
    const y=date.getFullYear(), m=date.getMonth()+1, d=date.getDate();
    const fixed={
        '1-1':'New Year’s Day','1-15':'John Chilembwe Day','3-3':'Martyrs’ Day',
        '5-1':'Labour Day','5-14':'Kamuzu Day','7-6':'Independence Day','10-15':'Mother’s Day','12-25':'Christmas Day'
    };
    const key=`${m}-${d}`;
    if(fixed[key]) return fixed[key];
    // Easter Monday / Good Friday are calculated for the current year.
    const a=y%19,b=Math.floor(y/100),c=y%100,dd=Math.floor(b/4),e=b%4,f=Math.floor((b+8)/25),g=Math.floor((b-f+1)/3),h=(19*a+b-dd-g+15)%30,i=Math.floor(c/4),k=c%4,l=(32+2*e+2*i-h-k)%7,mm=Math.floor((a+11*h+22*l)/451),month=Math.floor((h+l-7*mm+114)/31),day=((h+l-7*mm+114)%31)+1;
    const easter=new Date(y,month-1,day);
    const goodFriday=new Date(easter); goodFriday.setDate(easter.getDate()-2);
    const easterMonday=new Date(easter); easterMonday.setDate(easter.getDate()+1);
    if(date.toDateString()===goodFriday.toDateString()) return 'Good Friday';
    if(date.toDateString()===easterMonday.toDateString()) return 'Easter Monday';
    return '';
}
function getGreeting() {
    const holiday=getMalawiHoliday();
    if(holiday) return `Happy ${holiday}`;
    const hour=new Date().getHours();
    if(hour<12) return 'Good Morning';
    if(hour<17) return 'Good Afternoon';
    return 'Good Evening';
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

    const academyCode = course.academy_code || course.course_code || "";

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

    if (academyCode) {
        const codeElement = document.createElement("div");
        codeElement.className = "course-academy-code";
        codeElement.textContent = academyCode;
        body.appendChild(codeElement);
    }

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

        // Read the student's enrolments first. Some older approved records can
        // still be left as pending/pending_payment even though the administrator
        // has approved the corresponding payment. Reconcile those records from
        // an approved payment before deciding that the student has no courses.
        const enrollmentResult =
            await withDashboardTimeout(supabase
                .from("enrollments")
                .select("id, student_id, course_id, status, enrolled_at")
                .eq("student_id", userId), 12000, "Course enrolments");

        if (enrollmentResult.error) throw enrollmentResult.error;

        let enrollments = enrollmentResult.data || [];

        let approvedPayments = [];
        try {
            let currentEmail = "";
            try { currentEmail = String((await supabase.auth.getUser()).data?.user?.email || "").trim().toLowerCase(); } catch (_) {}
            const byStudent = await withDashboardTimeout(
                supabase.from("payments")
                    .select("id,course_id,status,created_at,student_id,student_email")
                    .eq("student_id", userId)
                    .order("created_at", {ascending:false}),
                12000, "Approved course access"
            );
            if (!byStudent.error) approvedPayments = byStudent.data || [];
            /* Older payment records sometimes have the student's email but no student_id. */
            if (currentEmail) {
                const byEmail = await withDashboardTimeout(
                    supabase.from("payments")
                        .select("id,course_id,status,created_at,student_id,student_email")
                        .ilike("student_email", currentEmail)
                        .order("created_at", {ascending:false}),
                    12000, "Approved course access"
                );
                if (!byEmail.error) {
                    const seen = new Set(approvedPayments.map(p=>p.id));
                    for (const row of (byEmail.data || [])) if (!seen.has(row.id)) approvedPayments.push(row);
                }
            }
            approvedPayments = approvedPayments.filter(p => String(p.status || "").trim().toLowerCase() === "approved");
        } catch (paymentError) {
            console.warn("Approved-payment reconciliation skipped:", paymentError);
        }

        const activeCourseIds = new Set(enrollments.filter(e => e.status === "active").map(e => e.course_id).filter(Boolean));
        const approvedCourseIds = [...new Set(approvedPayments.map(p => p.course_id).filter(Boolean))];

        // Repair only the access record for a course that has an approved payment.
        // This is deliberately limited to the logged-in student's own rows.
        for (const courseId of approvedCourseIds) {
            if (activeCourseIds.has(courseId)) continue;
            const existing = enrollments.find(e => e.course_id === courseId);
            try {
                let repaired;
                if (existing?.id) {
                    repaired = await supabase.from("enrollments")
                        .update({status:"active"})
                        .eq("id", existing.id)
                        .eq("student_id", userId)
                        .select("id,student_id,course_id,status,enrolled_at")
                        .maybeSingle();
                } else {
                    repaired = await supabase.from("enrollments")
                        .insert({student_id:userId,course_id:courseId,status:"active"})
                        .select("id,student_id,course_id,status,enrolled_at")
                        .single();
                }
                if (repaired.error) {
                    console.warn("Could not repair approved course access:", courseId, repaired.error);
                } else if (repaired.data) {
                    enrollments = enrollments.filter(e => e.id !== repaired.data.id);
                    enrollments.push(repaired.data);
                    activeCourseIds.add(courseId);
                }
            } catch (repairError) {
                console.warn("Approved course access repair failed:", courseId, repairError);
            }
        }

        // Only active enrolments are displayed/used by the learning area.
        enrollments = enrollments.filter(e => e.status === "active");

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
        let courseResult = courseIds.length
            ? await withDashboardTimeout(supabase.from("courses").select("id,title,category,description,icon,cover_url,price,is_active").in("id", courseIds), 12000, "Course details")
            : {data:[], error:null};
        if (courseResult.error && /is_active|schema cache|column .*courses/i.test(String(courseResult.error.message||''))) {
            courseResult = courseIds.length
                ? await withDashboardTimeout(supabase.from("courses").select("id,title,category,description,icon,cover_url,price").in("id", courseIds), 12000, "Course details")
                : {data:[], error:null};
        }
        if (courseResult.error) throw courseResult.error;
        const courseMap = new Map((courseResult.data || []).map(c => [c.id,c]));
        const activeEnrollments = enrollments.filter(e => courseMap.get(e.course_id)?.is_active !== false);
        if (courseCount) courseCount.textContent = String(activeEnrollments.length);
        if (!activeEnrollments.length) {
            coursesContainer.innerHTML = `<div class="course-loading"><div style="font-size:35px;">▦</div><p style="margin-top:10px;">Your enrolled course is currently being prepared by the Academy.</p><small style="color:#8991a2;">Your access will appear here automatically when the course is activated.</small></div>`;
            return;
        }

        for (const enrollment of activeEnrollments) {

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

        // Issued certificates belong to the logged-in student. The email fallback
        // also supports certificates created by an administrator override before the
        // learner account was linked, while the SQL RLS policy restricts it to the
        // authenticated user's own email.
        const sessionForCerts = await supabase.auth.getSession();
        const certEmail = String(sessionForCerts.data?.session?.user?.email || "").trim();
        const [certById, certByEmail] = await Promise.all([
            supabase.from("certificates").select("id").eq("student_id", userId).eq("status","issued"),
            certEmail ? supabase.from("certificates").select("id").ilike("student_email", certEmail).eq("status","issued") : Promise.resolve({data:[],error:null})
        ]);
        const certificateCount = document.getElementById("certificateCount");
        const certIds = new Set([...(certById.data||[]).map(x=>x.id), ...(certByEmail.data||[]).map(x=>x.id)]);
        if (certificateCount) certificateCount.textContent = (certById.error || certByEmail.error) ? "0" : String(certIds.size);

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
// LOAD FREE COURSES
// ==========================================
async function loadFreeCourses() {
    const container = document.getElementById("freeCoursesContainer");
    if (!container) return;
    try {
        const result = await supabase.from("courses")
            .select("id,title,category,description,icon,cover_url,price,is_free,is_active")
            .eq("is_free", true)
            .eq("status", "published")
            .eq("is_active", true)
            .order("sort_order", { ascending: true })
            .order("created_at", { ascending: true });
        if (result.error) throw result.error;
        const courses = result.data || [];
        if (!courses.length) {
            container.innerHTML = `<div class="free-course-empty"><strong>Free courses are not available yet.</strong><span>Check back soon for open learning programmes.</span></div>`;
            return;
        }
        container.innerHTML = courses.map(course => `<a class="free-course-mini" href="../free-courses.html?from=dashboard"><span>${escapeHTML(course.title || "Free Course")}</span><small>FREE ACCESS</small></a>`).join("");
    } catch (error) {
        console.warn("Free course loading error:", error);
        container.innerHTML = `<div class="free-course-empty"><strong>Free courses are not available yet.</strong><span>Please check again later.</span></div>`;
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
            await withDashboardTimeout(getValidStudentSession(), 12000, "Student session");

        if (!session) {

            console.log("No valid Supabase session. Redirecting...");
            window.location.href = "login.html";
            return;
        }

        const user = session.user;

        console.log("Supabase logged-in user:", user.email);

        const profileResult =
            await withDashboardTimeout(supabase
                .from("profiles")
                .select("*")
                .eq("id", user.id)
                .maybeSingle(), 12000, "Student profile");

        if (profileResult.error) {
            throw profileResult.error;
        }

        const profile = profileResult.data;

        if (!profile) {
            throw new Error("Your student profile could not be found.");
        }
        const role = String(profile.role || "").toLowerCase().trim();
        if (!["student", "super_student"].includes(role)) {
            await supabase.auth.signOut();
            window.location.replace("login.html");
            return;
        }

        console.log("Student profile:", profile);

// Authentication and student role have been validated.
document.documentElement.classList.remove("dashboard-auth-pending");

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
                        Please try again. If the problem continues, refresh the page or sign in again.
                    </small>
                    <button type="button" id="retryDashboardCourses" class="course-button" style="margin-top:14px">Retry Loading Courses</button>
                </div>
            `;
        }
        document.getElementById("retryDashboardCourses")?.addEventListener("click",()=>loadDashboard());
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
                const result = await Promise.race([
                    supabase.auth.signOut(),
                    new Promise(resolve => setTimeout(() => resolve({ timedOut:true }), 1500))
                ]);
                if (result?.error) console.warn("Logout session cleanup warning:", result.error);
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

async function loadStudentNotifications(userId) {
    if (!userId) return;
    try {
        const { data, error } = await supabase.from("notifications").select("id,title,message,event_type,read_at,created_at").eq("recipient_id", userId).order("created_at", { ascending:false }).limit(30);
        if (error) return;
        const unread=(data||[]).filter(n=>!n.read_at).length;
        if (notificationBadge) notificationBadge.textContent=String(unread);
        window.__studentNotifications=data||[];
    } catch (_) {}
}

function openStudentNotifications(){
    const items=window.__studentNotifications||[];
    const modal=document.createElement("div");
    modal.id="studentNotificationModal";
    modal.style.cssText="position:fixed;inset:0;z-index:5000;background:rgba(4,19,47,.48);display:grid;place-items:center;padding:18px";
    modal.innerHTML=`<div style="width:min(560px,100%);max-height:82vh;overflow:auto;background:#fff;border-radius:18px;box-shadow:0 25px 70px rgba(7,29,73,.22);padding:22px"><div style="display:flex;justify-content:space-between;align-items:center;gap:10px"><div><div style="font-size:13px;letter-spacing:.15em;color:#9b7b17;font-weight:900">NOTIFICATIONS</div><h2 style="margin:5px 0;color:#071d49;font:700 25px 'Playfair Display',serif">Your Activity</h2></div><button id="closeStudentNotifications" style="border:1px solid #e1e6ed;background:#f6f8fa;color:#071d49;border-radius:8px;padding:8px 10px;cursor:pointer">✕</button></div><div id="studentNotificationList" style="margin-top:15px">${items.length?items.map(n=>`<div style="padding:13px;border:1px solid #e4e9f0;border-radius:11px;margin-bottom:8px;background:${n.read_at?'#fff':'#fffaf0'}"><strong style="font-size:13px;color:#071d49">${escapeNotification(n.title)}</strong><div style="font-size:13px;color:#596273;margin-top:4px;line-height:1.6">${escapeNotification(n.message)}</div><small style="display:block;margin-top:6px;color:#8991a2;font-size:13px">${new Date(n.created_at).toLocaleString()}</small></div>`).join(""):"<div style='padding:25px;background:#f8fafc;border-radius:10px;color:#8991a2;font-size:13px'>No notifications yet.</div>"}</div></div>`;
    document.body.appendChild(modal);
    document.getElementById("closeStudentNotifications")?.addEventListener("click",()=>modal.remove());
    modal.addEventListener("click",e=>{if(e.target===modal)modal.remove()});
    const unread=items.filter(n=>!n.read_at).map(n=>n.id);
    if(unread.length) supabase.from("notifications").update({read_at:new Date().toISOString()}).in("id",unread).then(()=>{if(notificationBadge)notificationBadge.textContent="0";});
}
function escapeNotification(v){return String(v??"").replace(/[&<>"']/g,m=>({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#039;"}[m]));}

notificationBtn?.addEventListener("click", openStudentNotifications);

// Sidebar actions. Profile and Settings intentionally point to the same complete
// account centre instead of a page that only displays a loading message.
document.querySelectorAll(".nav-link[data-nav]").forEach(link => {
    link.addEventListener("click", async event => {
        const destination = link.dataset.nav;
        document.querySelectorAll(".nav-link[data-nav]").forEach(item => item.classList.remove("active"));
        link.classList.add("active");
        if (window.innerWidth <= 800) setStudentMenu(false);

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
                let { data, error } = await supabase.from("enrollments").select("course_id").eq("student_id", userId).eq("status", "active").order("enrolled_at", {ascending:false}).limit(1);
                if (error) throw error;
                let courseId = data?.[0]?.course_id;
                if (!courseId) {
                    const approved = await supabase.from("payments").select("course_id,created_at").eq("student_id", userId).eq("status", "approved").order("created_at", {ascending:false}).limit(1);
                    if (!approved.error && approved.data?.[0]?.course_id) {
                        courseId = approved.data[0].course_id;
                        const existing = await supabase.from("enrollments").select("id").eq("student_id",userId).eq("course_id",courseId).maybeSingle();
                        if (existing.data?.id) await supabase.from("enrollments").update({status:"active"}).eq("id",existing.data.id);
                        else await supabase.from("enrollments").insert({student_id:userId,course_id:courseId,status:"active"});
                    }
                }
                if (!courseId) { showDashboardToast("You are not enrolled in an active course yet. Open Payments to submit your payment."); return; }
                window.location.href = `course.html?id=${encodeURIComponent(courseId)}`;
            } catch (error) {
                console.error("Navigation error:", error);
                showDashboardToast("We could not open your course. Please try again.");
            }
        }
    });
});

// Revalidate the student session when the browser restores this page.
window.addEventListener("pageshow", async event => {
    if (!event.persisted) return;

    try {
        const session = await getValidStudentSession();
        if (!session) {
            window.location.replace("login.html");
        }
    } catch (error) {
        // A temporary connection error should not force the student to log in.
        console.warn("Could not revalidate student session after page restore:", error);
    }
});

window.addEventListener("visibilitychange", async () => {
    if (document.visibilityState !== "visible") return;

    try {
        const session = await getValidStudentSession();
        if (!session) {
            window.location.replace("login.html");
        }
    } catch (error) {
        // Keep the current page during temporary session-check failures.
        console.warn("Could not revalidate student session:", error);
    }
});
// ==========================================
// START DASHBOARD
// ==========================================

loadDashboard().then(async () => {
    try {
        const session = await getValidStudentSession();
        if (session?.user?.id) {
            await loadStudentNotifications(session.user.id);
            window.setInterval(() => loadStudentNotifications(session.user.id), 30000);
        }
    } catch (_) {}
});