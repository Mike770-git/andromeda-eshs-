// ==========================================
// ANDROMEDA ESHS ACADEMY
// LEARNING PORTAL
// SUPABASE VERSION
// ==========================================

console.log("LEARNING JS LOADED");

// Allow a learner to deselect a selected multiple-choice answer by tapping it again.
(function enableRadioDeselect(){
    let wasChecked = false;
    document.addEventListener("pointerdown", function(event){
        const option = event.target && event.target.closest ? event.target.closest('.quiz-option') : null;
        const input = option ? option.querySelector('input[type="radio"]') : (event.target && event.target.matches && event.target.matches('input[type="radio"]') ? event.target : null);
        wasChecked = !!(input && input.checked);
    }, true);
    document.addEventListener("click", function(event){
        const input = event.target && event.target.matches && event.target.matches('input[type="radio"]') ? event.target : null;
        if (!input || !wasChecked) { wasChecked = false; return; }
        event.preventDefault();
        input.checked = false;
        input.dispatchEvent(new Event("change", { bubbles: true }));
        wasChecked = false;
    }, true);
})();



// ==========================================
// SUPABASE
// ==========================================

import { supabase } from "./supabase/supabase.js";

console.log("SUPABASE CONNECTED");


// ==========================================
// PAGE ELEMENTS
// ==========================================

const learningLoading =
    document.getElementById("learningLoading");

const learningError =
    document.getElementById("learningError");

const learningErrorMessage =
    document.getElementById("learningErrorMessage");

const learningContent =
    document.getElementById("learningContent");

const learningTitle =
    document.getElementById("learningTitle");

const learningCategory =
    document.getElementById("learningCategory");

const lessonArea =
    document.getElementById("lessonArea");

const learningProgressBar =
    document.getElementById("learningProgressBar");

const learningProgressText =
    document.getElementById("learningProgressText");

const backToDashboard =
    document.getElementById("backToDashboard");

const headerBackToDashboard =
    document.getElementById("headerBackToDashboard");


// ==========================================
// URL
// ==========================================

const urlParams =
    new URLSearchParams(
        window.location.search
    );

const courseId =
    urlParams.get("id");

console.log(
    "Learning Course ID:",
    courseId
);


// ==========================================
// GLOBAL VARIABLES
// ==========================================

let currentUser = null;

let course = null;

let modules = [];

let sections = [];

let currentSection = 0;

let completedSections = [];


// ==========================================
// QUIZ STATE
// ==========================================

let currentQuiz = null;

let currentQuizQuestions = [];

let quizSubmitting = false;


// ==========================================
// CERTIFICATE STATE
// ==========================================

let currentCertificate = null;


// ==========================================
// STORAGE KEY
// ==========================================

function getProgressKey() {

    if (!currentUser || !courseId) {

        return null;

    }

    return (
        "andromeda_learning_progress_" +
        currentUser.id +
        "_" +
        courseId
    );

}


// ==========================================
// LOAD SAVED PROGRESS
// ==========================================

function loadSavedProgress() {

    try {

        const key =
            getProgressKey();

        if (!key) {

            completedSections = [];

            return;

        }

        const saved =
            localStorage.getItem(key);

        if (!saved) {

            completedSections = [];

            return;

        }

        const parsed =
            JSON.parse(saved);

        if (Array.isArray(parsed)) {

            completedSections =
                parsed;

        } else {

            completedSections = [];

        }

    }

    catch (error) {

        console.error(
            "Progress loading error:",
            error
        );

        completedSections = [];

    }

}


// ==========================================
// SAVE PROGRESS
// ==========================================

function saveProgress() {

    try {

        const key =
            getProgressKey();

        if (!key) {

            return;

        }

        localStorage.setItem(key,JSON.stringify(completedSections));
        if(currentUser?.id && courseId){
            const rows=completedSections.map(sectionId=>({student_id:currentUser.id,course_id:courseId,section_id:String(sectionId),completed:true,completed_at:new Date().toISOString()}));
            if(rows.length) supabase.from("learning_progress").upsert(rows,{onConflict:"student_id,course_id,section_id"}).then(()=>{}).catch(()=>{});
        }

    }

    catch (error) {

        console.error(
            "Progress saving error:",
            error
        );

    }

}


// ==========================================
// MARK SECTION COMPLETE
// ==========================================

function markSectionComplete(sectionId) {

    if (!sectionId) {

        return;

    }

    if (
        !completedSections.includes(
            sectionId
        )
    ) {

        completedSections.push(
            sectionId
        );

    }

    saveProgress();

    updateProgress();

}


// ==========================================
// CHECK SECTION COMPLETION
// ==========================================

function isSectionCompleted(sectionId) {

    return completedSections.includes(
        sectionId
    );

}


// ==========================================
// UPDATE PROGRESS
// ==========================================

function updateProgress() {

    if (
        !sections ||
        sections.length === 0
    ) {

        if (learningProgressBar) {

            learningProgressBar.style.width =
                "0%";

        }

        if (learningProgressText) {

            learningProgressText.textContent =
                "0%";

        }

        return;

    }

    const completedCount =
        sections.filter(

            function(section) {

                return isSectionCompleted(
                    section.id
                );

            }

        ).length;

    const percentage =
        Math.round(

            (
                completedCount /
                sections.length
            ) * 100

        );

    if (learningProgressBar) {

        learningProgressBar.style.width =
            percentage + "%";

    }

    if (learningProgressText) {

        learningProgressText.textContent =
            percentage + "%";

    }

}


// ==========================================
// SHOW ERROR
// ==========================================

function showError(message) {

    if (learningLoading) {

        learningLoading.style.display =
            "none";

    }

    if (learningContent) {

        learningContent.style.display =
            "none";

    }

    if (learningError) {

        learningError.style.display =
            "flex";

    }

    if (learningErrorMessage) {

        learningErrorMessage.textContent =
            message;

    }

}


// ==========================================
// ESCAPE HTML
// ==========================================

function escapeHTML(value) {

    return String(value ?? "")

        .replace(
            /&/g,
            "&amp;"
        )

        .replace(
            /</g,
            "&lt;"
        )

        .replace(
            />/g,
            "&gt;"
        )

        .replace(
            /"/g,
            "&quot;"
        )

        .replace(
            /'/g,
            "&#039;"
        );

}


// ==========================================
// FORMAT CONTENT
// ==========================================

function sanitizeLearningHTML(html) {
    const parser=new DOMParser(); const doc=parser.parseFromString(String(html||""),"text/html");
    doc.querySelectorAll("script,style,iframe,object,embed,form,input,textarea,button,link,meta").forEach(el=>el.remove());
    doc.querySelectorAll("*").forEach(el=>[...el.attributes].forEach(attr=>{const n=attr.name.toLowerCase();if(n.startsWith("on")||n==="srcdoc")el.removeAttribute(attr.name);if((n==="href"||n==="src")&&/^javascript:/i.test(attr.value))el.removeAttribute(attr.name);}));
    return doc.body.innerHTML;
}
function formatContent(content) {
    if(!content)return "<p>Course content for this module will be added soon.</p>";
    let raw=String(content);
    if(/&lt;\/?(?:div|p|ul|ol|li|table|tbody|tr|td|h[1-6])(?:[ >]|&gt;)/i.test(raw)){ const decoder=document.createElement('textarea'); decoder.innerHTML=raw; raw=decoder.value; }
    if(/<[a-z][\s\S]*>/i.test(raw)){
        const themeMatch=raw.match(/class=[\"'][^\"']*andromeda-content-theme[^\"']*theme-([a-z]+)[^\"']*[\"']/i);
        const theme=["classic","modern","soft","focus","academic","minimal"].includes((themeMatch?.[1]||"classic").toLowerCase())?(themeMatch?.[1]||"classic").toLowerCase():"classic";
        let inner=raw.replace(/^\s*<div[^>]*class=[\"'][^\"']*andromeda-content-theme[^\"']*[\"'][^>]*>/i,"").replace(/<\/div>\s*$/i,"");
        inner=sanitizeLearningHTML(inner); return `<div class="andromeda-content-theme theme-${theme}">${inner}</div>`;
    }
    return `<div class="andromeda-content-theme theme-classic"><p>${escapeHTML(raw).replace(/\r?\n\r?\n/g,"</p><p>").replace(/\r?\n/g,"<br>")}</p></div>`;
}


// ==========================================
// BUILD COURSE SECTIONS
// ==========================================

function buildSections() {

    sections = [];


    // ======================================
    // COURSE INTRODUCTION
    // ======================================

    sections.push({

        id:
            "introduction",

        type:
            "introduction",

        title:
            "Course Introduction"

    });


    // ======================================
    // HOW TO USE
    // ======================================

    sections.push({

        id:
            "how-to-use",

        type:
            "how-to-use",

        title:
            "How to Use This Course"

    });


    // ======================================
    // MODULES
    // ======================================

    modules.forEach(

        function(module) {

            sections.push({

                id:
                    "module-" +
                    module.module_number,

                type:
                    "module",

                title:
                    module.title ||
                    "Module " +
                    module.module_number,

                module:
                    module

            });

        }

    );


    // Every course follows the same assessed journey. Free courses simply skip payment;
    // they still provide Final Assessment, Course Evaluation and the certificate stage.
    sections.push({ id: "final-assessment", type: "final-assessment", title: "Final Assessment" });
    sections.push({ id: "evaluation", type: "evaluation", title: "Course Evaluation" });
    sections.push({ id: "certificate", type: "certificate", title: "Certificate Package" });

    console.log(
        "Sections built:",
        sections
    );

}


// ==========================================
// COURSE INTRODUCTION
// ==========================================

function renderIntroduction() {

    const title =
        course?.title ||
        "This Course";

    const description =
        course?.description ||
        "Welcome to the ANDROMEDA ESHS Academy learning platform.";

    const completed =
        isSectionCompleted(
            "introduction"
        );

    return `

        <div class="lesson-content">

            <div class="lesson-number">
                COURSE INTRODUCTION
            </div>

            <h2>
                Welcome to ${escapeHTML(title)}
            </h2>

            <p>
                ${escapeHTML(description)}
            </p>

            <div class="lesson-placeholder">

                <h3>
                    📚 About This Course
                </h3>

                <p>
                    Welcome to your learning journey
                    with ANDROMEDA ESHS Academy.
                    This course is designed to provide
                    structured learning, practical
                    knowledge and assessment activities.
                </p>

            </div>

            <div class="lesson-placeholder">

                <h3>
                    🎯 Your Learning Journey
                </h3>

                <p>
                    Complete each section in order.
                    Study the learning materials,
                    use the available resources,
                    complete module quizzes and
                    proceed to the final assessment.
                </p>

            </div>

            ${renderFooter(
                "introduction",
                completed
            )}

        </div>

    `;

}


// ==========================================
// HOW TO USE
// ==========================================

function renderHowToUse() {

    const completed =
        isSectionCompleted(
            "how-to-use"
        );

    return `

        <div class="lesson-content">

            <div class="lesson-number">
                COURSE GUIDE
            </div>

            <h2>
                How to Use This Course
            </h2>

            <p>
                Follow the learning path below
                to get the most from your course.
            </p>

            <div class="lesson-placeholder">

                <h3>
                    1. Follow the Course Order
                </h3>

                <p>
                    Begin with the course introduction
                    and continue through each module
                    in the order provided.
                </p>

            </div>

            <div class="lesson-placeholder">

                <h3>
                    2. Study Each Module
                </h3>

                <p>
                    Read the module content carefully.
                    Use available videos and documents
                    to improve your understanding.
                </p>

            </div>

            <div class="lesson-placeholder">

                <h3>
                    3. Complete Module Quizzes
                </h3>

                <p>
                    Complete the quiz attached to each
                    module. You must achieve the required
                    pass mark before the module quiz is
                    considered passed.
                </p>

            </div>

            <div class="lesson-placeholder">

                <h3>
                    4. Complete the Final Assessment
                </h3>

                <p>
                    After studying the course and
                    completing the required activities,
                    proceed to the final assessment.
                </p>

            </div>

            ${renderFooter(
                "how-to-use",
                completed
            )}

        </div>

    `;

}


// ==========================================
// LOAD MODULE QUIZ
// ==========================================

async function loadModuleQuiz(moduleId) {

    console.log(
        "Loading quiz for module:",
        moduleId
    );

    if (!moduleId) {

        return null;

    }

    try {

        const assessmentResult =
            await supabase

                .from("assessments")

                .select(`
                    id,
                    course_id,
                    module_id,
                    title,
                    description,
                    assessment_type,
                    total_questions,
                    pass_mark
                `)

                .eq(
                    "course_id",
                    courseId
                )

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
                "Assessment loading error:",
                assessmentResult.error
            );

            return null;

        }


        const assessment =
            assessmentResult.data;


        if (!assessment) {

            console.log(
                "No assessment found for module:",
                moduleId
            );

            return null;

        }


        const questionsResult =
            await supabase

                .from("module_questions")

                .select(`
                    id,
                    module_id,
                    question_number,
                    question_text,
                    option_a,
                    option_b,
                    option_c,
                    option_d,
                    correct_answer
                `)

                .eq(
                    "module_id",
                    moduleId
                )

                .order(
                    "question_number",
                    {
                        ascending: true
                    }
                );


        if (questionsResult.error) {

            console.error(
                "Module quiz questions error:",
                questionsResult.error
            );

            return null;

        }


        const questions =
            questionsResult.data || [];


        return {

            assessment:
                assessment,

            questions:
                questions

        };

    }

    catch (error) {

        console.error(
            "LOAD MODULE QUIZ ERROR:",
            error
        );

        return null;

    }

}


// ==========================================
// VIDEO PLAYER
// ==========================================
function youtubeVideoId(url){try{const u=new URL(String(url||""));if(u.hostname.includes("youtu.be"))return u.pathname.slice(1).split("/")[0];if(u.hostname.includes("youtube.com"))return u.searchParams.get("v")||(u.pathname.startsWith("/shorts/")?u.pathname.split("/")[2]:u.pathname.split("/embed/")[2]);}catch(_){}return "";}
function renderLearningVideo(video){const id=youtubeVideoId(video.youtube_url);const safeTitle=escapeHTML(video.title||"Video Lesson");if(!id)return `<a class="resource-card" href="${escapeHTML(video.youtube_url||"#")}" target="_blank" rel="noopener noreferrer"><div class="resource-icon">▶️</div><div class="resource-info"><div class="resource-title">${safeTitle}</div><div class="resource-type">Watch video</div></div></a>`;return `<div class="learning-video-card" style="background:#fff;border:1px solid #e5e9f0;border-radius:14px;padding:10px;margin-top:10px"><div style="font-weight:800;color:#071D49;font-size:13px;margin:0 0 8px">${safeTitle}</div><div style="position:relative;width:100%;padding-top:56.25%;overflow:hidden;border-radius:10px;background:#000"><iframe src="https://www.youtube.com/embed/${encodeURIComponent(id)}?rel=0" title="${safeTitle}" loading="lazy" allow="accelerometer;autoplay;clipboard-write;encrypted-media;gyroscope;picture-in-picture;web-share" allowfullscreen style="position:absolute;inset:0;width:100%;height:100%;border:0"></iframe></div><a href="https://www.youtube.com/watch?v=${encodeURIComponent(id)}" target="_blank" rel="noopener noreferrer" style="display:inline-block;margin-top:8px;font-size:12px;color:#071D49;font-weight:700">Open on YouTube ↗</a></div>`;}

// Turn long rich-text module content into accessible reading pages without changing saved HTML.
function initializeModuleContentPager(){
    const root=document.querySelector('#moduleContentReader .andromeda-content-theme');
    if(!root || root.dataset.pagerReady==='1') return;
    const nodes=[...root.childNodes].filter(n=>!(n.nodeType===Node.TEXT_NODE&&!n.textContent.trim()));
    if(nodes.length<5) { root.classList.add('learning-content-prose'); return; }
    const original=document.createDocumentFragment(); nodes.forEach(n=>original.appendChild(n.cloneNode(true)));
    const groups=[]; let current=[];
    const targetSize=Math.max(3,Math.ceil(nodes.length/3));
    nodes.forEach((node,index)=>{current.push(node.cloneNode(true));if(current.length>=targetSize && groups.length<2){groups.push(current);current=[];}});
    if(current.length) groups.push(current);
    if(groups.length<2){root.classList.add('learning-content-prose');return;}
    root.innerHTML=''; root.classList.add('learning-content-prose'); root.dataset.pagerReady='1';
    const pages=document.createElement('div'); pages.className='learning-content-pages';
    groups.forEach((group,index)=>{const page=document.createElement('section');page.className='learning-content-page';page.dataset.page=String(index);group.forEach(n=>page.appendChild(n));page.hidden=index!==0;pages.appendChild(page);});
    const controls=document.createElement('div');controls.className='learning-page-controls';
    controls.innerHTML='<button type="button" class="learning-page-prev" disabled>← Previous</button><span class="learning-page-count">Page 1 of '+groups.length+'</span><button type="button" class="learning-page-next">Next page →</button>';
    root.append(pages,controls);
    let active=0;
    const show=(next)=>{active=Math.max(0,Math.min(groups.length-1,next));pages.querySelectorAll('.learning-content-page').forEach((el,i)=>el.hidden=i!==active);controls.querySelector('.learning-page-prev').disabled=active===0;controls.querySelector('.learning-page-next').disabled=active===groups.length-1;controls.querySelector('.learning-page-count').textContent=`Page ${active+1} of ${groups.length}`;pages.scrollIntoView?.({behavior:'smooth',block:'nearest'});};
    controls.querySelector('.learning-page-prev').addEventListener('click',()=>show(active-1));controls.querySelector('.learning-page-next').addEventListener('click',()=>show(active+1));
    let touchX=0;pages.addEventListener('touchstart',e=>{touchX=e.changedTouches[0]?.clientX||0;},{passive:true});pages.addEventListener('touchend',e=>{const dx=(e.changedTouches[0]?.clientX||touchX)-touchX;if(Math.abs(dx)>70)show(active+(dx<0?1:-1));},{passive:true});
}

// ==========================================
// RENDER MODULE
// ==========================================

function renderModule(module) {

    const sectionId =
        "module-" +
        module.module_number;

    const completed =
        isSectionCompleted(
            sectionId
        );

    const videos =
        module.videos || [];

    const documents =
        module.documents || [];


    // ======================================
    // VIDEOS
    // ======================================

    let videosHTML =
        "";

    if (videos.length > 0) {

        videosHTML = `

            <div class="lesson-placeholder">

                <h3>
                    🎥 Module Videos
                </h3>

                <div class="resource-grid">

                    ${videos.map(

                        function(video) {

                            return `
                                ${renderLearningVideo(video)}
                            `;

                        }

                    ).join("")}

                </div>

            </div>

        `;

    }


    // ======================================
    // DOCUMENTS
    // ======================================

    let documentsHTML =
        "";

    if (documents.length > 0) {

        documentsHTML = `

            <div class="lesson-placeholder">

                <h3>
                    📄 Learning Documents
                </h3>

                <div class="resource-grid">

                    ${documents.map(

                        function(document) {

                            return `

                                <a
                                    class="resource-card"
                                    href="${escapeHTML(
                                        document.file_url
                                    )}"
                                    target="_blank"
                                    rel="noopener noreferrer"
                                >

                                    <div class="resource-icon">
                                        📄
                                    </div>

                                    <div class="resource-info">

                                        <div class="resource-title">
                                            ${escapeHTML(
                                                document.name ||
                                                "Learning Document"
                                            )}
                                        </div>

                                        <div class="resource-type">
                                            Open document
                                        </div>

                                    </div>

                                </a>

                            `;

                        }

                    ).join("")}

                </div>

            </div>

        `;

    }


    // ======================================
    // FALLBACK
    // ======================================

    // Extra-resource guidance is for administrators only; students see no placeholder.
    const resourcesFallback = "";

    // ======================================
    // MODULE
    // ======================================

    return `

        <div class="lesson-content">

            <div class="lesson-number">

                MODULE ${escapeHTML(
                    module.module_number
                )}

            </div>

            <h2>

                ${escapeHTML(
                    module.title ||
                    "Module " +
                    module.module_number
                )}

            </h2>

            <div class="lesson-placeholder">

                <h3>
                    📖 Module Content
                </h3>

                <div id="moduleContentReader" class="module-content-reader">

                    ${formatContent(
                        module.content
                    )}

                </div>

            </div>

            ${videosHTML}

            ${documentsHTML}

            ${resourcesFallback}

            <div
                id="moduleQuizContainer"
                class="lesson-placeholder"
            >

                <h3>
                    📝 Module Quiz
                </h3>

                <p>
                    Loading module quiz...
                </p>

            </div>

            <div class="lesson-placeholder">

                <h3>
                    📌 Module Completion
                </h3>

                <p>
                    Complete the module content and
                    pass the module quiz to complete
                    this module.
                </p>

            </div>

            ${renderFooter(
                sectionId,
                completed
            )}

        </div>

    `;

}


// ==========================================
// RENDER QUIZ
// ==========================================

function quizThemeFromDescription(description){const m=String(description||"").match(/\[\[ANDROMEDA_QUIZ_THEME:(classic|modern|soft|focus|academic|minimal)\]\]/i);return m?m[1].toLowerCase():"classic";}
function quizLayoutFromDescription(description){return "vertical";}
function quizMarkerFromDescription(description){return "circle";}
function quizOptionClasses(description){return "quiz-layout-vertical";}
function quizDescriptionClean(description){return String(description||"").replace(/\[\[ANDROMEDA_QUIZ_THEME:(?:classic|modern|soft|focus|academic|minimal)\]\]\s*/ig,"").replace(/\[\[ANDROMEDA_OPTION_LAYOUT:(?:vertical|horizontal)\]\]\s*/ig,"").replace(/\[\[ANDROMEDA_OPTION_MARKER:(?:circle|letters)\]\]\s*/ig,"").trim();}

function renderQuiz(quizData) {

    if (!quizData) {

        return `

            <div class="quiz-empty">

                <h4>
                    📝 Module Quiz
                </h4>

                <p>
                    No quiz has been created for
                    this module yet.
                </p>

            </div>

        `;

    }


    const assessment =
        quizData.assessment;

    const questions =
        quizData.questions || [];
    const quizTheme = quizThemeFromDescription(assessment.description);
    const quizDescription = quizDescriptionClean(assessment.description);


    if (questions.length === 0) {

        return `

            <div class="quiz-empty">

                <h4>
                    📝 ${escapeHTML(
                        assessment.title ||
                        "Module Quiz"
                    )}
                </h4>

                <p>
                    This quiz is not available yet. Please continue with the learning materials currently available in this course.
                </p>

            </div>

        `;

    }


    currentQuiz =
        assessment;

    currentQuizQuestions =
        questions;


    const passMark =
        Number(
            assessment.pass_mark || 60
        );


    return `

        <div class="quiz-wrapper quiz-theme-${quizTheme} ${quizOptionClasses(assessment.description)}">

            <div class="quiz-header">

                <h3>
                    📝 ${escapeHTML(
                        assessment.title ||
                        "Module Quiz"
                    )}
                </h3>

                ${
                    quizDescription

                    ? `

                        <p>
                            ${escapeHTML(
                                quizDescription
                            )}
                        </p>

                    `

                    : ""
                }

                <div class="quiz-info">

                    <span>
                        ${questions.length}
                        Question${questions.length === 1 ? "" : "s"}
                    </span>

                    <span>
                        Pass mark:
                        ${passMark}%
                    </span>

                </div>

            </div>


            <form
                id="moduleQuizForm"
                class="quiz-form"
            >

                ${questions.map(

                    function(question, index) {

                        return `

                            <div
                                class="quiz-question"
                                data-question-id="${escapeHTML(
                                    question.id
                                )}"
                            >

                                <div class="quiz-question-number">

                                    Question ${index + 1}

                                </div>

                                <h4>

                                    ${escapeHTML(
                                        question.question_text
                                    )}

                                </h4>

                                <div class="quiz-options" style="display:flex!important;flex-direction:column!important;flex-wrap:nowrap!important;align-items:stretch!important;width:100%!important;gap:10px!important;">

                                    ${renderQuizOption(
                                        question,
                                        "A",
                                        question.option_a
                                    )}

                                    ${renderQuizOption(
                                        question,
                                        "B",
                                        question.option_b
                                    )}

                                    ${renderQuizOption(
                                        question,
                                        "C",
                                        question.option_c
                                    )}

                                    ${renderQuizOption(
                                        question,
                                        "D",
                                        question.option_d
                                    )}

                                </div>

                            </div>

                        `;

                    }

                ).join("")}


                <button
                    type="submit"
                    class="course-button quiz-submit-button"
                    id="submitModuleQuiz"
                >
                    Submit Quiz
                </button>


                <div
                    id="quizResult"
                    class="quiz-result"
                ></div>

            </form>

        </div>

    `;

}


// Allow a learner to clear a selected multiple-choice answer by tapping it again.
// This is delegated so it applies to both module quizzes and the final assessment.
if (!window.__andromedaRadioDeselectBound) {
    window.__andromedaRadioDeselectBound = true;
    const previouslyCheckedRadio = new WeakMap();
    document.addEventListener("pointerdown", event => {
        const option = event.target.closest?.('.quiz-option');
        const radio = option?.querySelector('input[type="radio"]');
        if (radio) previouslyCheckedRadio.set(radio, radio.checked);
    }, true);
    document.addEventListener("click", event => {
        const option = event.target.closest?.('.quiz-option');
        const radio = option?.querySelector('input[type="radio"]');
        if (!radio) return;
        const wasChecked = previouslyCheckedRadio.get(radio) === true;
        previouslyCheckedRadio.delete(radio);
        if (wasChecked) {
            event.preventDefault();
            radio.checked = false;
            radio.dispatchEvent(new Event("change", { bubbles: true }));
        }
    }, true);
}

// ==========================================
// QUIZ OPTION
// ==========================================

function renderQuizOption(
    question,
    letter,
    text
) {

    if (!text) {

        return "";

    }

    return `

        <label
            class="quiz-option"
            style="display:flex!important;flex:0 0 100%!important;flex-direction:row!important;align-items:flex-start!important;gap:12px!important;width:100%!important;max-width:100%!important;min-width:0!important;box-sizing:border-box!important;float:none!important;white-space:normal!important;overflow-wrap:anywhere!important;"
        >

            <input
                type="radio"
                name="quiz-question-${escapeHTML(
                    question.id
                )}"
                value="${letter}"
            >

            <span class="quiz-option-letter" style="display:inline-flex;flex:0 0 36px;align-items:center;justify-content:center;margin-right:0;min-width:36px;width:36px;height:36px;box-sizing:border-box;">
                ${letter}
            </span>

            <span class="quiz-option-text" style="display:inline-block;min-width:0;flex:1;">
                ${escapeHTML(text)}
            </span>

        </label>

    `;

}


// ==========================================
// ATTACH MODULE QUIZ
// ==========================================

async function attachModuleQuiz(moduleId) {

    const container =
        document.getElementById(
            "moduleQuizContainer"
        );


    if (!container) {

        return;

    }


    const quizData =
        await loadModuleQuiz(
            moduleId
        );


    if (!quizData) {

        container.innerHTML = `

            <h3>
                📝 Module Quiz
            </h3>

            <p>
                No quiz has been created for
                this module yet.
            </p>

        `;

        return;

    }


    container.innerHTML =
        renderQuiz(
            quizData
        );


    const form =
        document.getElementById(
            "moduleQuizForm"
        );


    if (form) {

        form.addEventListener(

            "submit",

            async function(event) {

                event.preventDefault();

                await submitModuleQuiz(
                    moduleId,
                    quizData
                );

            }

        );

    }

}


// ==========================================
// SHOW MODULE QUIZ RESULT
// ==========================================

function showModuleQuizResult(
    score,
    totalQuestions,
    percentage,
    passMark,
    passed
) {

    const resultBox =
        document.getElementById(
            "quizResult"
        );

    const submitButton =
        document.getElementById(
            "submitModuleQuiz"
        );


    if (submitButton) {

        submitButton.disabled =
            passed;

        submitButton.textContent =
            passed
                ? "✓ Quiz Passed"
                : "Submit Quiz";

    }


    if (!resultBox) {

        return;

    }


    if (passed) {

        resultBox.innerHTML = `

            <div class="quiz-success">

                <div class="quiz-result-icon">
                    🎉
                </div>

                <h3>
                    Module Quiz Passed!
                </h3>

                <p>
                    Your score:
                    <strong>
                        ${score}/${totalQuestions}
                    </strong>
                </p>

                <p>
                    You achieved
                    <strong>
                        ${percentage}%
                    </strong>.
                </p>

                <p>
                    Required:
                    <strong>
                        ${passMark}%
                    </strong>
                </p>

                <p>
                    ✓ This module has been completed.
                </p>

            </div>

        `;

    }

    else {

        resultBox.innerHTML = `

            <div class="quiz-failed">

                <div class="quiz-result-icon">
                    📚
                </div>

                <h3>
                    Module Quiz Not Passed
                </h3>

                <p>
                    Your score:
                    <strong>
                        ${score}/${totalQuestions}
                    </strong>
                </p>

                <p>
                    Percentage:
                    <strong>
                        ${percentage}%
                    </strong>
                </p>

                <p>
                    Required:
                    <strong>
                        ${passMark}%
                    </strong>
                </p>

                <p>
                    Please review the module material
                    and try the quiz again.
                </p>

            </div>

        `;

    }


    updateProgress();

}


// ==========================================
// SUBMIT MODULE QUIZ
// ==========================================

async function submitModuleQuiz(
    moduleId,
    quizData
) {

    console.log(
        "Submitting module quiz..."
    );


    if (quizSubmitting) {

        return;

    }


    if (!currentUser) {

        alert(
            "Your session has expired. Please log in again."
        );

        return;

    }


    if (
        !quizData ||
        !quizData.assessment
    ) {

        console.error(
            "No quiz data found."
        );

        return;

    }


    const assessment =
        quizData.assessment;

    const questions =
        quizData.questions || [];


    if (questions.length === 0) {

        alert(
            "This quiz does not contain any questions."
        );

        return;

    }


    const answers = {};

    let unanswered =
        0;


    questions.forEach(

        function(question) {

            const selected =
                document.querySelector(
                    `input[name="quiz-question-${question.id}"]:checked`
                );


            if (selected) {

                answers[question.id] =
                    selected.value;

            }

            else {

                answers[question.id] =
                    null;

                unanswered++;

            }

        }

    );


    if (unanswered > 0) {

        alert(
            `Please answer all questions before submitting. ${unanswered} question(s) are unanswered.`
        );

        return;

    }


    let score =
        0;


    questions.forEach(

        function(question) {

            const selectedAnswer =
                answers[question.id];

            const correctAnswer =
                String(
                    question.correct_answer || ""
                )
                .trim()
                .toUpperCase();


            if (
                selectedAnswer &&
                correctAnswer &&
                selectedAnswer
                    .trim()
                    .toUpperCase() ===
                correctAnswer
            ) {

                score++;

            }

        }

    );


    const totalQuestions =
        questions.length;


    const percentage =
        totalQuestions > 0

            ? Math.round(
                (
                    score /
                    totalQuestions
                ) * 100
            )

            : 0;


    const passMark =
        Number(
            assessment.pass_mark ?? 60
        );


    const passed =
        percentage >= passMark;


    quizSubmitting =
        true;


    const submitButton =
        document.getElementById(
            "submitModuleQuiz"
        );


    if (submitButton) {

        submitButton.disabled =
            true;

        submitButton.textContent =
            "Saving Result...";

    }


    try {

        const {
            data,
            error
        } = await supabase

            .from(
                "module_quiz_attempts"
            )

            .insert({

                student_id:
                    currentUser.id,

                module_id:
                    moduleId,

                score:
                    score,

                total_questions:
                    totalQuestions,

                passed:
                    passed,

                completed_at:
                    new Date().toISOString()

            })

            .select()

            .single();


        if (error) {

            console.error(
                "Quiz attempt could not be saved:",
                error
            );


            quizSubmitting =
                false;


            if (submitButton) {

                submitButton.disabled =
                    false;

                submitButton.textContent =
                    "Submit Quiz";

            }


            alert(
                "Your quiz result could not be saved. Please try again."
            );

            return;

        }


        console.log(
            "Quiz attempt saved:",
            data
        );


        if (passed) {

            const module =
                modules.find(

                    function(item) {

                        return (
                            item.id ===
                            moduleId
                        );

                    }

                );


            if (module) {

                markSectionComplete(
                    "module-" +
                    module.module_number
                );

            }

        }


        showModuleQuizResult(

            score,

            totalQuestions,

            percentage,

            passMark,

            passed

        );


        quizSubmitting =
            false;

    }

    catch (error) {

        console.error(
            "Unexpected quiz submission error:",
            error
        );


        quizSubmitting =
            false;


        if (submitButton) {

            submitButton.disabled =
                false;

            submitButton.textContent =
                "Submit Quiz";

        }


        alert(
            "Something went wrong while submitting your quiz."
        );

    }

}


function shuffleArray(items){const arr=[...(items||[])];for(let i=arr.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[arr[i],arr[j]]=[arr[j],arr[i]];}return arr;}

// ==========================================
// LOAD FINAL ASSESSMENT
// ==========================================

async function loadFinalAssessment() {

    console.log(
        "Loading final assessment..."
    );


    try {

        const assessmentResult =
            await supabase

                .from("assessments")

                .select(`
                    id,
                    course_id,
                    module_id,
                    title,
                    description,
                    assessment_type,
                    total_questions,
                    pass_mark
                `)

                .eq(
                    "course_id",
                    courseId
                )

                .eq(
                    "assessment_type",
                    "final"
                )

                .is(
                    "module_id",
                    null
                )

                .order("created_at", { ascending: false }).limit(1).maybeSingle();


        if (assessmentResult.error) {

            console.error(
                "Final assessment loading error:",
                assessmentResult.error
            );

            return null;

        }


        const assessment =
            assessmentResult.data;


        if (!assessment) {

            return null;

        }


        const questionsResult =
            await supabase

                .from("questions")

                .select(`
                    id,
                    assessment_id,
                    question_text,
                    option_a,
                    option_b,
                    option_c,
                    option_d,
                    correct_answer,
                    marks,
                    question_order
                `)

                .eq(
                    "assessment_id",
                    assessment.id
                )

                .order(
                    "question_order",
                    {
                        ascending: true
                    }
                );


        if (questionsResult.error) {

            console.error(
                "Final assessment questions error:",
                questionsResult.error
            );

            return null;

        }


        return {

            assessment:
                assessment,

            questions:
                shuffleArray(questionsResult.data || []).slice(0, 50)

        };

    }

    catch (error) {

        console.error(
            "FINAL ASSESSMENT ERROR:",
            error
        );

        return null;

    }

}


// ==========================================
// RENDER FINAL ASSESSMENT
// ==========================================

async function renderFinalAssessment() {

    const data =
        await loadFinalAssessment();

    window.__finalAssessmentData = data;


    if (!data) {

        return `

            <div class="lesson-content">

                <div class="lesson-number">
                    FINAL ASSESSMENT
                </div>

                <h2>
                    Final Assessment
                </h2>

                <div class="lesson-placeholder">

                    <h3>
                        🎯 Final Assessment
                    </h3>

                    <p>
                        The final assessment is not available yet. Please continue with the learning materials currently available in this course.
                    </p>

                </div>

                ${renderFooter(
                    "final-assessment",
                    isSectionCompleted(
                        "final-assessment"
                    )
                )}

            </div>

        `;

    }


    const assessment =
        data.assessment;

    const questions =
        data.questions;


    if (questions.length === 0) {

        return `

            <div class="lesson-content">

                <div class="lesson-number">
                    FINAL ASSESSMENT
                </div>

                <h2>
                    Final Assessment
                </h2>

                <div class="lesson-placeholder">

                    <h3>
                        🎯 Assessment Coming Soon
                    </h3>

                    <p>
                        The assessment is available,
                        but questions have not yet
                        been added.
                    </p>

                </div>

            </div>

        `;

    }


    return `

        <div class="lesson-content">

            <div class="lesson-number">
                FINAL ASSESSMENT
            </div>

            <h2>
                ${escapeHTML(
                    assessment.title ||
                    "Final Assessment"
                )}
            </h2>

            <div class="lesson-placeholder quiz-wrapper quiz-theme-${quizThemeFromDescription(assessment.description)} ${quizOptionClasses(assessment.description)}">

                ${
                    quizDescriptionClean(assessment.description)

                    ? `

                        <p>
                            ${escapeHTML(
                                quizDescriptionClean(assessment.description)
                            )}
                        </p>

                    `

                    : ""
                }

                <p>
                    Assessment questions:
                    <strong>
                        ${questions.length}
                    </strong>
                </p>

                <p>
                    Pass mark:
                    <strong>
                        ${Number(
                            assessment.pass_mark || 60
                        )}%
                    </strong>
                </p>

            </div>


            <div class="quiz-wrapper ${quizOptionClasses(assessment.description)}">

                <form
                    id="finalAssessmentForm"
                    class="quiz-form"
                >

                    ${questions.map(

                        function(question, index) {

                            return `

                                <div
                                    class="quiz-question"
                                >

                                    <div
                                        class="quiz-question-number"
                                    >
                                        Question ${index + 1}
                                    </div>

                                    <h4>
                                        ${escapeHTML(
                                            question.question_text
                                        )}
                                    </h4>

                                    <div
                                        class="quiz-options"
                                    >

                                        ${renderFinalOption(
                                            question,
                                            "A",
                                            question.option_a
                                        )}

                                        ${renderFinalOption(
                                            question,
                                            "B",
                                            question.option_b
                                        )}

                                        ${renderFinalOption(
                                            question,
                                            "C",
                                            question.option_c
                                        )}

                                        ${renderFinalOption(
                                            question,
                                            "D",
                                            question.option_d
                                        )}

                                    </div>

                                </div>

                            `;

                        }

                    ).join("")}


                    <button
                        type="submit"
                        class="course-button"
                        id="submitFinalAssessment"
                    >
                        Submit Final Assessment
                    </button>


                    <div
                        id="finalAssessmentResult"
                        class="quiz-result"
                    ></div>

                </form>

            </div>

        </div>

    `;

}


// ==========================================
// FINAL OPTION
// ==========================================

function renderFinalOption(
    question,
    letter,
    text
) {

    if (!text) {

        return "";

    }


    return `

        <label class="quiz-option">

            <input
                type="radio"
                name="final-${escapeHTML(
                    question.id
                )}"
                value="${letter}"
            >

            <span class="quiz-option-letter" style="display:inline-flex;flex:0 0 36px;align-items:center;justify-content:center;margin-right:0;min-width:36px;width:36px;height:36px;box-sizing:border-box;">
                ${letter}
            </span>

            <span class="quiz-option-text" style="display:inline-block;min-width:0;flex:1;">
                ${escapeHTML(text)}
            </span>

        </label>

    `;

}


// ==========================================
// SETUP FINAL ASSESSMENT
// ==========================================

async function setupFinalAssessment() {

    const html =
        await renderFinalAssessment();


    lessonArea.innerHTML =
        html;


    const form =
        document.getElementById(
            "finalAssessmentForm"
        );


    if (!form) {

        return;

    }


    form.addEventListener(

        "submit",

        async function(event) {

            event.preventDefault();

            await submitFinalAssessment(
                form
            );

        }

    );

}


// ==========================================
// SUBMIT FINAL ASSESSMENT
// ==========================================

async function submitFinalAssessment(form) {

    console.log(
        "Submitting final assessment..."
    );


    const resultBox =
        document.getElementById(
            "finalAssessmentResult"
        );


    const submitButton =
        document.getElementById(
            "submitFinalAssessment"
        );


    if (!currentUser) {

        alert(
            "Your session has expired. Please log in again."
        );

        return;

    }


    const assessmentData =
        window.__finalAssessmentData || await loadFinalAssessment();


    if (
        !assessmentData ||
        !resultBox
    ) {

        return;

    }


    const questions =
        assessmentData.questions;

    const assessment =
        assessmentData.assessment;


    let answered =
        0;


    questions.forEach(

        function(question) {

            const selected =
                form.querySelector(
                    `input[name="final-${question.id}"]:checked`
                );


            if (selected) {

                answered++;

            }

        }

    );


    if (
        answered <
        questions.length
    ) {

        resultBox.innerHTML = `

            <div class="quiz-warning">

                Please answer all questions
                before submitting.

                <br><br>

                Answered:
                <strong>
                    ${answered}/${questions.length}
                </strong>

            </div>

        `;

        return;

    }


    let score =
        0;

    let totalMarks =
        0;

    let achievedMarks =
        0;


    questions.forEach(

        function(question) {

            const selected =
                form.querySelector(
                    `input[name="final-${question.id}"]:checked`
                );


            const marks =
                Number(
                    question.marks || 1
                );


            totalMarks +=
                marks;


            if (
                selected &&
                selected.value
                    .trim()
                    .toUpperCase() ===
                String(
                    question.correct_answer || ""
                )
                .trim()
                .toUpperCase()
            ) {

                score++;

                achievedMarks +=
                    marks;

            }

        }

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


    const passMark =
        Number(
            assessment.pass_mark || 60
        );


    const passed =
        percentage >= passMark;


    console.log(
        "Final assessment result:",
        {
            score,
            totalQuestions:
                questions.length,
            totalMarks,
            achievedMarks,
            percentage,
            passMark,
            passed
        }
    );


    if (submitButton) {

        submitButton.disabled =
            true;

        submitButton.textContent =
            "Saving Result...";

    }


    try {

        const attemptResult =
            await supabase

                .from(
                    "assessment_attempts"
                )

                .insert({

                    student_id:
                        currentUser.id,

                    assessment_id:
                        assessment.id,

                    score:
                        achievedMarks,

                    passed:
                        passed,

                    completed_at:
                        new Date().toISOString()

                })

                .select()
                .single();


        if (attemptResult.error) {

            console.warn(
                "Final assessment attempt could not be saved:",
                attemptResult.error
            );


            if (submitButton) {

                submitButton.disabled =
                    false;

                submitButton.textContent =
                    "Submit Final Assessment";

            }


            resultBox.innerHTML = `

                <div class="quiz-warning">

                    Your assessment was marked,
                    but the result could not be
                    saved to your student record.

                    <br><br>

                    Please try again.

                </div>

            `;

            return;

        }


        console.log(
            "Final assessment attempt saved:",
            attemptResult.data
        );


    }

    catch (error) {

        console.error(
            "Final assessment save error:",
            error
        );


        if (submitButton) {

            submitButton.disabled =
                false;

            submitButton.textContent =
                "Submit Final Assessment";

        }


        resultBox.innerHTML = `

            <div class="quiz-warning">

                Something went wrong while
                saving your assessment result.

            </div>

        `;

        return;

    }


    if (passed) {

        markSectionComplete(
            "final-assessment"
        );


        resultBox.innerHTML = `

            <div class="quiz-success">

                <div class="quiz-result-icon">
                    🎉
                </div>

                <h3>
                    Final Assessment Passed!
                </h3>

                <p>
                    Your score:
                    <strong>
                        ${achievedMarks}/${totalMarks}
                    </strong>
                </p>

                <p>
                    You achieved
                    <strong>
                        ${percentage}%
                    </strong>.
                </p>

                <p>
                    Required:
                    ${passMark}%
                </p>

                <p>
                    Congratulations!
                    You have successfully completed
                    the final assessment.
                </p>

                <p>
                    Your certificate will appear here once it is ready.
                </p>

            </div>

        `;

    }

    else {

        resultBox.innerHTML = `

            <div class="quiz-failed">

                <div class="quiz-result-icon">
                    📚
                </div>

                <h3>
                    Final Assessment Not Passed
                </h3>

                <p>
                    Your score:
                    <strong>
                        ${achievedMarks}/${totalMarks}
                    </strong>
                </p>

                <p>
                    Percentage:
                    <strong>
                        ${percentage}%
                    </strong>
                </p>

                <p>
                    Required:
                    ${passMark}%
                </p>

                <p>
                    Please review the course material
                    and try again.
                </p>

            </div>

        `;


        if (submitButton) {

            submitButton.disabled =
                false;

            submitButton.textContent =
                "Try Again";

        }

    }


    updateProgress();

}


// ==========================================
// CERTIFICATE
// ==========================================
//
// IMPORTANT:
//
// The student does NOT generate the certificate.
//
// The administrator creates/issues a record
// inside public.certificates.
//
// This section only retrieves and displays
// the certificate belonging to the logged-in
// student and current course.
//
// ==========================================


// ==========================================
// LOAD STUDENT CERTIFICATE
// ==========================================

async function loadStudentCertificate() {

    console.log(
        "Checking student certificate..."
    );


    if (
        !currentUser ||
        !courseId
    ) {

        return null;

    }


    try {

        const certFields=`id,student_id,student_name,student_email,course_id,course_name,assessment_id,assessment_score,pass_mark,certificate_number,certificate_code,certificate_file_url,issue_date,status,revoked_certificate_number,revoked_at,revoked_reason,created_at,updated_at`;
        const email=String(currentUser.email||"").trim();
        const [byId,byEmail]=await Promise.all([
            supabase.from("certificates").select(certFields).eq("student_id",currentUser.id).eq("course_id",courseId).order("created_at",{ascending:false}).limit(1),
            email ? supabase.from("certificates").select(certFields).ilike("student_email",email).eq("portal_delivery_enabled",true).eq("course_id",courseId).order("created_at",{ascending:false}).limit(1) : Promise.resolve({data:[],error:null})
        ]);
        if(byId.error){ console.error("Certificate loading error:",byId.error); return null; }
        if(byEmail.error){ console.error("Certificate email fallback error:",byEmail.error); return null; }
        const certificates=Array.from(new Map([...(byId.data||[]),...(byEmail.data||[])].map(c=>[c.id,c])).values()).sort((a,b)=>new Date(b.created_at||0)-new Date(a.created_at||0));


        if (
            certificates.length === 0
        ) {

            console.log(
                "No certificate has been issued for this student and course."
            );

            currentCertificate =
                null;

            return null;

        }


        currentCertificate =
            certificates[0];


        console.log(
            "Certificate found:",
            currentCertificate
        );


        return currentCertificate;

    }

    catch (error) {

        console.error(
            "LOAD STUDENT CERTIFICATE ERROR:",
            error
        );

        return null;

    }

}


// ==========================================
// FORMAT CERTIFICATE DATE
// ==========================================

function formatCertificateDate(dateValue) {

    if (!dateValue) {

        return "Not available";

    }


    try {

        const date =
            new Date(
                dateValue
            );


        if (
            Number.isNaN(
                date.getTime()
            )
        ) {

            return "Not available";

        }


        return date.toLocaleDateString(
            "en-GB",
            {
                day: "2-digit",
                month: "long",
                year: "numeric"
            }
        );

    }

    catch (error) {

        console.error(
            "Certificate date formatting error:",
            error
        );

        return "Not available";

    }

}


// ==========================================
// RENDER CERTIFICATE PACKAGE
// ==========================================

async function renderCertificatePackage() {

    // Certificate is intentionally locked until the learner
    // has passed the final assessment and submitted the evaluation.
    const finalPassed = await hasPassedFinalAssessment();
    const evaluation = await loadEvaluation();

    if (!finalPassed) {
        return `
            <div class="lesson-content">
                <div class="lesson-number">CERTIFICATE PACKAGE</div>
                <h2>Certificate Package</h2>
                <div class="lesson-placeholder">
                    <h3>Certificate Not Yet Available</h3>
                    <p>Please complete and pass the Final Assessment first.</p>
                </div>
            </div>`;
    }

    if (!evaluation) {
        return `
            <div class="lesson-content">
                <div class="lesson-number">CERTIFICATE PACKAGE</div>
                <h2>Certificate Package</h2>
                <div class="lesson-placeholder">
                    <h3>Complete Your Course Evaluation First</h3>
                    <p>Your final assessment has been passed. Please complete the Course Evaluation before your certificate can be issued.</p>
                </div>
            </div>`;
    }

    const certificate =
        await loadStudentCertificate();


    // ======================================
    // NO CERTIFICATE YET
    // ======================================

    if (!certificate) {

        return `

            <div class="lesson-content">

                <div class="lesson-number">
                    CERTIFICATE PACKAGE
                </div>

                <h2>
                    Certificate Package
                </h2>

                <div class="lesson-placeholder">

                    <div
                        style="
                            font-size:52px;
                            margin-bottom:15px;
                        "
                    >
                        🏆
                    </div>

                    <h3>
                        Certificate Not Yet Issued
                    </h3>

                    <p>
                        You have reached the certificate
                        section, but an official certificate
                        has not yet been issued to your
                        student record.
                    </p>

                    <p>
                        Your certificate will appear here when it is ready.
                    </p>

                    <div
                        style="
                            margin-top:20px;
                            padding:15px;
                            border-radius:10px;
                            background:#f8f9fa;
                        "
                    >

                        <strong>
                            Certificate status:
                        </strong>

                        Pending issuance

                    </div>

                </div>

            </div>

        `;

    }


    // ======================================
    // CERTIFICATE DATA
    // ======================================

    const studentName =
        certificate.student_name ||
        currentUser.email ||
        "Student";


    const studentEmail =
        certificate.student_email ||
        currentUser.email ||
        "Not available";


    const courseName =
        certificate.course_name ||
        course?.title ||
        "Course";


    const certificateNumber =
        certificate.certificate_number ||
        "Not available";


    const issueDate =
        formatCertificateDate(
            certificate.issue_date
        );


    const score =
        certificate.assessment_score !== null &&
        certificate.assessment_score !== undefined

        ? Number(
            certificate.assessment_score
        )

        : null;


    const passMark =
        certificate.pass_mark !== null &&
        certificate.pass_mark !== undefined

        ? Number(
            certificate.pass_mark
        )

        : 50;


    const status =
        String(
            certificate.status ||
            "issued"
        )
        .trim()
        .toLowerCase();


    // ======================================
    // REVOKED CERTIFICATE
    // ======================================

    if (
        status ===
        "revoked"
    ) {

        return `

            <div class="lesson-content">

                <div class="lesson-number">
                    CERTIFICATE PACKAGE
                </div>

                <h2>
                    Certificate Package
                </h2>

                <div class="lesson-placeholder">

                    <div
                        style="
                            font-size:52px;
                            margin-bottom:15px;
                        "
                    >
                        ⚠️
                    </div>

                    <h3>
                        Certificate Revoked
                    </h3>

                    <p>
                        This certificate was previously
                        issued but has been revoked by
                        the academy administrator.
                    </p>

                    <div
                        style="
                            margin-top:20px;
                            padding:20px;
                            border-radius:10px;
                            background:#fff3f3;
                        "
                    >

                        <p>
                            <strong>
                                Certificate Number:
                            </strong>

                            ${escapeHTML(
                                certificateNumber
                            )}
                        </p>

                        <p>
                            <strong>
                                Course:
                            </strong>

                            ${escapeHTML(
                                courseName
                            )}
                        </p>

                        <p>
                            <strong>
                                Revoked Date:
                            </strong>

                            ${escapeHTML(
                                formatCertificateDate(
                                    certificate.revoked_at
                                )
                            )}
                        </p>

                        ${
                            certificate.revoked_reason

                            ? `

                                <p>
                                    <strong>
                                        Reason:
                                    </strong>

                                    ${escapeHTML(
                                        certificate.revoked_reason
                                    )}
                                </p>

                            `

                            : ""
                        }

                    </div>

                </div>

            </div>

        `;

    }


    // ======================================
    // ISSUED CERTIFICATE
    // ======================================

    return `

        <div class="lesson-content">

            <div class="lesson-number">
                CERTIFICATE PACKAGE
            </div>

            <h2>
                Certificate Package
            </h2>

            <div class="lesson-placeholder">

                <div
                    style="
                        text-align:center;
                        margin-bottom:25px;
                    "
                >

                    <div
                        style="
                            font-size:58px;
                            margin-bottom:10px;
                        "
                    >
                        🏆
                    </div>

                    <h3>
                        Certificate Issued
                    </h3>

                    <p>
                        Congratulations!
                        Your official certificate has
                        been issued by ANDROMEDA ESHS
                        Academy.
                    </p>

                </div>


                <!-- ================================= -->
                <!-- CERTIFICATE INFORMATION -->
                <!-- ================================= -->

                <div
                    style="
                        border:1px solid #e5e7eb;
                        border-radius:14px;
                        padding:25px;
                        background:#ffffff;
                    "
                >

                    <div
                        style="
                            text-align:center;
                            margin-bottom:25px;
                        "
                    >

                        <h3>
                            ANDROMEDA ESHS ACADEMY
                        </h3>

                        <p>
                            Certificate of Completion
                        </p>

                    </div>


                    <div
                        style="
                            display:grid;
                            gap:16px;
                        "
                    >

                        <div>

                            <strong>
                                Student Name
                            </strong>

                            <div>
                                ${escapeHTML(
                                    studentName
                                )}
                            </div>

                        </div>


                        <div>

                            <strong>
                                Student Email
                            </strong>

                            <div>
                                ${escapeHTML(
                                    studentEmail
                                )}
                            </div>

                        </div>


                        <div>

                            <strong>
                                Course
                            </strong>

                            <div>
                                ${escapeHTML(
                                    courseName
                                )}
                            </div>

                        </div>


                        <div>

                            <strong>
                                Certificate Number
                            </strong>

                            <div>
                                ${escapeHTML(
                                    certificateNumber
                                )}
                            </div>

                        </div>


                        <div>

                            <strong>
                                Issue Date
                            </strong>

                            <div>
                                ${escapeHTML(
                                    issueDate
                                )}
                            </div>

                        </div>


                        ${
                            score !== null

                            ? `

                                <div>

                                    <strong>
                                        Final Assessment Score
                                    </strong>

                                    <div>
                                        ${escapeHTML(
                                            score
                                        )}%
                                    </div>

                                </div>

                            `

                            : ""
                        }


                        <div>

                            <strong>
                                Required Pass Mark
                            </strong>

                            <div>
                                ${escapeHTML(
                                    passMark
                                )}%
                            </div>

                        </div>


                        <div>

                            <strong>
                                Certificate Status
                            </strong>

                            <div>
                                <span
                                    style="
                                        display:inline-block;
                                        padding:6px 12px;
                                        border-radius:20px;
                                        background:#e8f7ee;
                                        font-weight:600;
                                    "
                                >
                                    ${escapeHTML(
                                        certificate.status ||
                                        "Issued"
                                    )}
                                </span>
                            </div>

                        </div>

                    </div>

                </div>


                <!-- ================================= -->
                <!-- OFFICIAL RECORD NOTICE -->
                <!-- ================================= -->

                <div
                    style="
                        margin-top:20px;
                        padding:18px;
                        border-radius:10px;
                        background:#f8f9fa;
                    "
                >

                    <h4>
                        Official Certificate Record
                    </h4>

                    <p>
                        This certificate information is
                        linked to your official academy
                        certificate record.
                    </p>

                    <p>
                        Certificate Number:
                        <strong>
                            ${escapeHTML(
                                certificateNumber
                            )}
                        </strong>
                    </p>

                </div>


                <div style="margin-top:20px;padding:18px;border-radius:12px;border:1px solid #e5e9f0;background:#fbfcfe">
                    <h4 style="margin:0;color:#071D49">📄 Certificate Document</h4>
                    <p style="font-size:13px;color:#68758a;line-height:1.7">Your finished certificate is available as a PDF. You can view it in its original template design or download the PDF.</p>
                    <div style="display:flex;gap:9px;flex-wrap:wrap;margin-top:12px">
                        <a href="../secure-office/certificate.html?number=${encodeURIComponent(certificateNumber)}&from=student" target="_blank" rel="noopener" class="course-button" style="text-decoration:none">View Certificate</a>
                        ${certificate.certificate_file_url && String(certificate.status||"").toLowerCase()!=="revoked" ? `<a href="${escapeHTML(certificate.certificate_file_url)}" download class="course-button" style="text-decoration:none;background:#f3ead0;color:#7d6415!important">Download PDF</a>` : `<a href="../secure-office/certificate.html?number=${encodeURIComponent(certificateNumber)}&from=student" class="course-button" style="text-decoration:none;background:#f3ead0;color:#7d6415!important">Download PDF</a>`}
                        <button type="button" class="course-button" onclick="window.location.href='dashboard.html'">Back to Dashboard</button>
                    </div>
                </div>

            </div>

        </div>

    `;

}


// ==========================================
// COURSE EVALUATION
// ==========================================

const evaluationQuestions = [
    "The course objectives were clearly communicated.",
    "The course content was relevant to my learning needs.",
    "The course content was well organised and easy to follow.",
    "The training materials were useful and appropriate.",
    "The level of the course was appropriate for me.",
    "The practical examples enhanced my understanding.",
    "The learning activities supported my understanding of the subject.",
    "The learning materials demonstrated good subject knowledge.",
    "The training was engaging and interesting.",
    "The time allocated to the course was appropriate.",
    "The course met my expectations.",
    "I would recommend this course to others.",
    "I have gained new knowledge from this course.",
    "I feel more confident applying what I have learned.",
    "The course has improved my ability to recognise and address relevant workplace issues.",
    "The knowledge gained can be applied in my workplace or professional activities.",
    "The course has increased my awareness of good professional practice."
];

async function hasPassedFinalAssessment() {
    if (!currentUser || !courseId) return false;
    const { data: assessments, error } = await supabase
        .from("assessments")
        .select("id,pass_mark")
        .eq("course_id", courseId)
        .eq("assessment_type", "final")
        .limit(1);
    if (error || !assessments?.length) return false;
    const assessment = assessments[0];
    const { data: attempts, error: attemptError } = await supabase
        .from("assessment_attempts")
        .select("score,passed,completed_at")
        .eq("assessment_id", assessment.id)
        .eq("student_id", currentUser.id)
        .order("completed_at", { ascending: false })
        .limit(1);
    if (attemptError || !attempts?.length) return false;
    const attempt = attempts[0];
    return attempt.passed === true || Number(attempt.score || 0) >= Number(assessment.pass_mark || 60);
}

async function loadEvaluation() {
    if (!currentUser || !courseId) return null;
    const { data, error } = await supabase
        .from("course_evaluations")
        .select("*")
        .eq("student_id", currentUser.id)
        .eq("course_id", courseId)
        .maybeSingle();
    if (error) {
        console.error("Evaluation load error:", error);
        return null;
    }
    return data || null;
}

function evaluationOptions(name, selected) {
    return [1,2,3,4,5].map(v => `<label style="display:flex;align-items:center;gap:7px;font-size:13px;color:#435066;cursor:pointer"><input type="radio" name="${name}" value="${v}" ${Number(selected)===v?"checked":""} required> ${v}</label>`).join("");
}

async function renderEvaluation() {
    const passed = await hasPassedFinalAssessment();
    const existing = await loadEvaluation();

    if (!passed) {
        return `
        <div class="lesson-content">
          <div class="lesson-number">COURSE EVALUATION</div>
          <h2>Course Evaluation</h2>
          <div class="lesson-placeholder">
            <h3>Evaluation Available After the Final Assessment</h3>
            <p>Please complete and pass the Final Assessment before submitting your course evaluation.</p>
          </div>
        </div>`;
    }

    if (existing) {
        return `
        <div class="lesson-content">
          <div class="lesson-number">COURSE EVALUATION</div>
          <h2>Course Evaluation</h2>
          <div class="lesson-placeholder" style="background:#eef9f2">
            <h3>Evaluation Submitted</h3>
            <p>Thank you. Your feedback has been recorded and the course evaluation is complete.</p>
            <p style="font-size:13px;color:#68758a">Your certificate can now be reviewed and issued by the Academy administrator.</p>
          </div>
        </div>`;
    }

    const ratings = existing?.ratings || {};
    const rows = evaluationQuestions.map((q,i) => `
      <div style="padding:16px 0;border-bottom:1px solid #edf0f5">
        <div style="font-size:13px;font-weight:600;color:#1b2940;margin-bottom:10px">${i+1}. ${escapeHTML(q)}</div>
        <div style="display:flex;gap:18px;flex-wrap:wrap">${evaluationOptions(`q${i+1}`, ratings[`q${i+1}`])}</div>
      </div>`).join("");

    return `
      <div class="lesson-content">
        <div class="lesson-number">COURSE EVALUATION</div>
        <h2>Course Evaluation</h2>
        <p style="font-size:13px;color:#68758a;line-height:1.7">Your feedback is important to us. This evaluation helps Andromeda ESHS Academy assess the effectiveness of the training and continuously improve the learning experience. Please answer honestly based on your experience.</p>
        <div style="margin:18px 0;padding:14px;border-radius:12px;background:#f8fafc;font-size:13px;color:#68758a">Rating scale: 1 Very Poor · 2 Poor · 3 Fair · 4 Good · 5 Excellent</div>
        <form id="courseEvaluationForm">
          ${rows}
          <div style="padding-top:20px">
            <h3 style="color:#071d49">Learning and Application</h3>
            <p style="font-size:13px;color:#8991a2">Rate each statement from 1–5 using the scale above.</p>
          </div>
          <div style="margin-top:18px;padding-top:10px;border-top:1px solid #edf0f5">
            <label style="display:block;font-size:13px;font-weight:600;margin:14px 0 6px">18. What was the most valuable thing you learned from this course?</label>
            <textarea name="q18" rows="3" style="width:100%;padding:11px;border:1px solid #dfe4ec;border-radius:9px;font:inherit;font-size:13px"></textarea>
            <label style="display:block;font-size:13px;font-weight:600;margin:14px 0 6px">19. What aspect of the course could be improved?</label>
            <textarea name="q19" rows="3" style="width:100%;padding:11px;border:1px solid #dfe4ec;border-radius:9px;font:inherit;font-size:13px"></textarea>
            <label style="display:block;font-size:13px;font-weight:600;margin:14px 0 6px">20. What additional topics would you like Andromeda ESHS Academy to offer?</label>
            <textarea name="q20" rows="3" style="width:100%;padding:11px;border:1px solid #dfe4ec;border-radius:9px;font:inherit;font-size:13px"></textarea>
          </div>
          <div style="margin-top:20px"><button type="submit" class="course-button">Submit Course Evaluation</button></div>
          <div id="evaluationMessage" style="margin-top:12px;font-size:13px"></div>
        </form>
      </div>`;
}

async function setupEvaluation() {
    lessonArea.innerHTML = await renderEvaluation();
    const form = document.getElementById("courseEvaluationForm");
    if (!form) return;
    form.addEventListener("submit", async (event) => {
        event.preventDefault();
        const message = document.getElementById("evaluationMessage");
        const passed = await hasPassedFinalAssessment();
        if (!passed) { message.textContent = "Please pass the Final Assessment first."; return; }
        const ratings = {};
        for (let i=1;i<=17;i++) {
            const selected = form.querySelector(`input[name="q${i}"]:checked`);
            if (!selected) { message.textContent = "Please rate all 17 required statements before submitting."; return; }
            ratings[`q${i}`] = Number(selected.value);
        }
        message.textContent = "Submitting evaluation…";
        const { error } = await supabase.from("course_evaluations").upsert({
            student_id: currentUser.id, course_id: courseId, ratings,
            q18: form.elements.q18.value.trim() || null,
            q19: form.elements.q19.value.trim() || null,
            q20: form.elements.q20.value.trim() || null,
            submitted_at: new Date().toISOString()
        }, { onConflict: "student_id,course_id" });
        if (error) { console.error(error); message.textContent = "Unable to save the evaluation. Please try again."; return; }
        markSectionComplete("evaluation");
        lessonArea.innerHTML = await renderEvaluation();
        updateNavigation();
        updateProgress();
    });
}

// ==========================================
// OTHER SECTIONS
// ==========================================

function renderOtherSection(section) {

    const completed =
        isSectionCompleted(
            section.id
        );


    let icon =
        "📘";


    let message =
        "This course section is ready for development.";


    if (
        section.type ===
        "certificate"
    ) {

        return null;

    }




    return `

        <div class="lesson-content">

            <div class="lesson-number">
                COURSE SECTION
            </div>

            <h2>
                ${escapeHTML(
                    section.title
                )}
            </h2>

            <div class="lesson-placeholder">

                <div
                    style="
                        font-size:38px;
                        margin-bottom:15px;
                    "
                >
                    ${icon}
                </div>

                <h3>
                    ${escapeHTML(
                        section.title
                    )}
                </h3>

                <p>
                    ${escapeHTML(
                        message
                    )}
                </p>

            </div>

            ${renderFooter(
                section.id,
                completed
            )}

        </div>

    `;

}


// ==========================================
// FOOTER
// ==========================================

function renderFooter(
    sectionId,
    completed
) {

    return `

        <div class="lesson-footer">

            <span class="lesson-footer-note">

                ${
                    completed

                    ? "✓ Section completed"

                    : "Section ready for study."

                }

            </span>


            <button
                id="sectionComplete"
                class="course-button"
                type="button"
                ${
                    completed
                    ? "disabled"
                    : ""
                }
            >

                ${
                    completed

                    ? "✓ Completed"

                    : "Mark as Complete"

                }

            </button>

        </div>

    `;

}


// ==========================================
// UPDATE NAVIGATION
// ==========================================

function updateNavigation() {

    const navigationButtons =
        document.querySelectorAll(
            ".learning-nav-item"
        );


    navigationButtons.forEach(

        function(button) {

            button.classList.remove(
                "active"
            );


            const sectionId =
                button.dataset.section;


            if (
                sections[currentSection] &&
                sections[currentSection].id ===
                sectionId
            ) {

                button.classList.add(
                    "active"
                );

            }

        }

    );

}


// ==========================================
// SETUP NAVIGATION
// ==========================================

function setupNavigation() {

    const navigation =
        document.querySelector(
            ".learning-nav"
        );


    if (!navigation) {

        return;

    }


    navigation.innerHTML =
        "";


    sections.forEach(

        function(section) {

            const button =
                document.createElement(
                    "button"
                );


            button.type =
                "button";


            button.className =
                "learning-nav-item";


            button.dataset.section =
                section.id;


            button.textContent =
                section.title;


            button.addEventListener(

                "click",

                function(event) {

                    event.preventDefault();


                    const index =
                        sections.findIndex(

                            function(item) {

                                return (
                                    item.id ===
                                    section.id
                                );

                            }

                        );


                    if (
                        index !== -1
                    ) {

                        showSection(
                            index
                        );

                    }

                }

            );


            navigation.appendChild(
                button
            );

        }

    );


    updateNavigation();

}


// ==========================================
// SHOW SECTION
// ==========================================

async function showSection(index) {

    if (
        index < 0 ||
        index >= sections.length
    ) {

        return;

    }


    currentSection =
        index;


    const section =
        sections[
            currentSection
        ];

    // Required progression: complete all learning modules and their required quizzes ->
    // Final Assessment (50 random questions from the administrator's bank) ->
    // Course Evaluation -> Certificate Package. Navigation cannot bypass stages.
    if (section.type === "module") {
        const moduleSections = sections.filter(item => item.type === "module");
        const targetModulePosition = moduleSections.findIndex(item => item.id === section.id);
        if (targetModulePosition > 0) {
            const previousIncomplete = moduleSections.slice(0, targetModulePosition).find(item => !isSectionCompleted(item.id));
            if (previousIncomplete) {
                alert("Please complete the previous module and pass its quiz before opening this module.");
                const previousIndex = sections.findIndex(item => item.id === previousIncomplete.id);
                if (previousIndex >= 0) return showSection(previousIndex);
                return;
            }
        }
    }

    if (section.type === "final-assessment") {
        const moduleSections = sections.filter(item => item.type === "module");
        const allModulesComplete = moduleSections.length > 0 && moduleSections.every(item => isSectionCompleted(item.id));
        if (!allModulesComplete) {
            alert("Please complete all learning modules and their required quizzes before taking the Final Assessment.");
            const firstIncomplete = moduleSections.find(item => !isSectionCompleted(item.id));
            if (firstIncomplete) return showSection(sections.findIndex(item => item.id === firstIncomplete.id));
            return;
        }
    }

    if (section.type === "evaluation" && !isSectionCompleted("final-assessment")) {
        alert("Please pass the Final Assessment before completing the Course Evaluation.");
        const finalIndex = sections.findIndex(item => item.id === "final-assessment");
        if (finalIndex >= 0) return showSection(finalIndex);
        return;
    }

    if (section.type === "certificate" && !isSectionCompleted("evaluation")) {
        alert("Please complete the Course Evaluation before accessing the Certificate Package.");
        const evaluationIndex = sections.findIndex(item => item.id === "evaluation");
        if (evaluationIndex >= 0) return showSection(evaluationIndex);
        return;
    }

    console.log(
        "Opening section:",
        section.title
    );


    updateNavigation();


    // ======================================
    // INTRODUCTION
    // ======================================

    if (
        section.type ===
        "introduction"
    ) {

        lessonArea.innerHTML =
            renderIntroduction();

    }


    // ======================================
    // HOW TO USE
    // ======================================

    else if (
        section.type ===
        "how-to-use"
    ) {

        lessonArea.innerHTML =
            renderHowToUse();

    }


    // ======================================
    // MODULE
    // ======================================

    else if (
        section.type ===
        "module"
    ) {

        lessonArea.innerHTML =
            renderModule(
                section.module
            );

        initializeModuleContentPager();

        await attachModuleQuiz(
            section.module.id
        );

    }


    // ======================================
    // FINAL ASSESSMENT
    // ======================================

    else if (
        section.type ===
        "final-assessment"
    ) {

        await setupFinalAssessment();

    }


    // ======================================
    // EVALUATION
    // ======================================

    else if (
        section.type ===
        "evaluation"
    ) {

        await setupEvaluation();

    }


    // ======================================
    // CERTIFICATE
    // ======================================

    else if (
        section.type ===
        "certificate"
    ) {

        lessonArea.innerHTML =
            await renderCertificatePackage();

    }


    // ======================================
    // OTHER
    // ======================================

    else {

        const otherHTML =
            renderOtherSection(
                section
            );


        if (otherHTML) {

            lessonArea.innerHTML =
                otherHTML;

        }

    }


    // ======================================
    // COMPLETE BUTTON
    // ======================================

    const completeButton =
        document.getElementById(
            "sectionComplete"
        );


    if (
        completeButton &&
        !completeButton.disabled
    ) {

        completeButton.addEventListener(

            "click",

            function() {

                markSectionComplete(
                    section.id
                );


                showSection(
                    currentSection
                );

            }

        );

    }


    // ======================================
    // LESSON NAVIGATION
    // ======================================

    setupLessonNavigation();


    // ======================================
    // PROGRESS
    // ======================================

    updateProgress();


    // ======================================
    // SCROLL
    // ======================================

    window.scrollTo({

        top: 0,

        behavior: "smooth"

    });

}


// ==========================================
// LESSON NAVIGATION
// ==========================================

function setupLessonNavigation() {

    const existingFooter =
        document.querySelector(
            ".lesson-navigation"
        );


    if (existingFooter) {

        existingFooter.remove();

    }


    if (!lessonArea) {

        return;

    }


    const navigation =
        document.createElement(
            "div"
        );


    navigation.className =
        "lesson-navigation";


    // ======================================
    // PREVIOUS
    // ======================================

    const previousButton =
        document.createElement(
            "button"
        );


    previousButton.type =
        "button";


    previousButton.className =
        "course-button secondary-button";


    previousButton.textContent =
        "← Previous";


    previousButton.disabled =
        currentSection === 0;


    previousButton.addEventListener(

        "click",

        function() {

            if (
                currentSection > 0
            ) {

                showSection(
                    currentSection - 1
                );

            }

        }

    );


    // ======================================
    // NEXT
    // ======================================

    const nextButton =
        document.createElement(
            "button"
        );


    nextButton.type =
        "button";


    nextButton.className =
        "course-button";


    nextButton.textContent =
        "Next →";


    nextButton.disabled =
        currentSection >=
        sections.length - 1;


    nextButton.addEventListener(

        "click",

        function() {

            if (
                currentSection <
                sections.length - 1
            ) {

                showSection(
                    currentSection + 1
                );

            }

        }

    );


    navigation.appendChild(
        previousButton
    );


    navigation.appendChild(
        nextButton
    );


    lessonArea.appendChild(
        navigation
    );

}


// ==========================================
// LOAD MODULES
// ==========================================

async function loadModules() {

    console.log(
        "Loading course modules..."
    );


    const result =
        await supabase

            .from("course_modules")

            .select(`
                id,
                course_id,
                module_number,
                title,
                content,
                created_at
            `)

            .eq(
                "course_id",
                courseId
            )

            .order(
                "module_number",
                {
                    ascending: true
                }
            );


    if (result.error) {

        throw result.error;

    }


    modules =
        result.data || [];


    console.log(
        "Modules loaded:",
        modules.length
    );


    // ======================================
    // LOAD MODULE RESOURCES
    // ======================================

    for (
        const module of modules
    ) {

        module.videos =
            [];

        module.documents =
            [];


        // ==================================
        // VIDEOS
        // ==================================

        const videosResult =
            await supabase

                .from("module_videos")

                .select(`
                    id,
                    module_id,
                    title,
                    youtube_url,
                    created_at
                `)

                .eq(
                    "module_id",
                    module.id
                )

                .order(
                    "created_at",
                    {
                        ascending: true
                    }
                );


        if (
            videosResult.error
        ) {

            console.warn(
                "Video loading error:",
                videosResult.error
            );

        }

        else {

            module.videos =
                videosResult.data || [];

        }


        // ==================================
        // DOCUMENTS
        // ==================================

        const documentsResult =
            await supabase

                .from("module_documents")

                .select(`
                    id,
                    module_id,
                    name,
                    file_url,
                    created_at
                `)

                .eq(
                    "module_id",
                    module.id
                )

                .order(
                    "created_at",
                    {
                        ascending: true
                    }
                );


        if (
            documentsResult.error
        ) {

            console.warn(
                "Document loading error:",
                documentsResult.error
            );

        }

        else {

            module.documents =
                documentsResult.data || [];

        }

    }


    if (
        modules.length === 0
    ) {

        console.warn(
            "No modules found for this course."
        );

    }

}


// ==========================================
// LOAD COURSE
// ==========================================

async function loadCourse() {

    console.log(
        "Loading learning course..."
    );


    if (!courseId) {

        showError(
            "No course was selected."
        );

        return;

    }


    try {

        // ======================================
        // SESSION
        // ======================================

        const sessionResult =
            await supabase.auth.getSession();


        if (
            sessionResult.error
        ) {

            throw sessionResult.error;

        }


        const session =
            sessionResult.data.session;


        if (!session) {

            window.location.href =
                "login.html";

            return;

        }


        currentUser =
            session.user;


        console.log(
            "Logged-in user:",
            currentUser.email
        );


        // ======================================
        // ENROLLMENT
        // ======================================

        const enrollmentResult =
            await supabase

                .from("enrollments")

                .select(`
                    id,
                    course_id,
                    status
                `)

                .eq(
                    "student_id",
                    currentUser.id
                )

                .eq(
                    "course_id",
                    courseId
                )

                .eq(
                    "status",
                    "active"
                )

                .maybeSingle();


        if (
            enrollmentResult.error
        ) {

            throw enrollmentResult.error;

        }


        if (!enrollmentResult.data) {
            const accessCourse = await supabase.from("courses").select("id,is_free,status,is_active").eq("id", courseId).maybeSingle();
            if (accessCourse.error) throw accessCourse.error;
            if (accessCourse.data?.is_free && String(accessCourse.data?.status || "").toLowerCase() === "published") {
                const freeEnrollment = await supabase.from("enrollments").insert({student_id: currentUser.id, course_id: courseId, status: "active"}).select("id,course_id,status").single();
                if (freeEnrollment.error) throw freeEnrollment.error;
                enrollmentResult = freeEnrollment;
            } else {
                showError("You are not currently enrolled in this course.");
                return;
            }
        }


        console.log(
            "Enrollment verified."
        );


        // ======================================
        // COURSE
        // ======================================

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
                    free_completion_message
                `)

                .eq(
                    "id",
                    courseId
                )

                .maybeSingle();


        if (
            courseResult.error
        ) {

            throw courseResult.error;

        }


        course =
            courseResult.data;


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


        console.log(
            "Course loaded:",
            course
        );


        // ======================================
        // PROGRESS
        // ======================================

        loadSavedProgress();


        // ======================================
        // MODULES
        // ======================================

        await loadModules();


        // ======================================
        // BUILD SECTIONS
        // ======================================

        buildSections();


        // ======================================
        // HEADER
        // ======================================

        if (learningTitle) {

            learningTitle.textContent =
                course.title ||
                "Course";

        }


        if (learningCategory) {

            learningCategory.textContent =
                course.category ||
                "Professional Development";

        }


        // ======================================
        // SHOW CONTENT
        // ======================================

        if (learningLoading) {

            learningLoading.style.display =
                "none";

        }


        if (learningContent) {

            learningContent.style.display =
                "block";

        }


        // ======================================
        // NAVIGATION
        // ======================================

        setupNavigation();


        updateProgress();


        // ======================================
        // FIRST SECTION
        // ======================================

        await showSection(0);
        const requestedHash = String(window.location.hash || "").replace(/^#/, "").toLowerCase();
        if (requestedHash === "assessments" || requestedHash === "final-assessment") {
            const assessmentIndex = sections.findIndex(item => item.type === "final-assessment");
            if (assessmentIndex >= 0) {
                await showSection(assessmentIndex);
                setTimeout(() => lessonArea?.scrollIntoView({behavior:"smooth", block:"start"}), 80);
            }
        }


        console.log(
            "Learning portal ready."
        );

    }

    catch (error) {

        console.error(
            "LEARNING PORTAL ERROR:",
            error
        );


        showError(
            "Unable to open this course. Please try again."
        );

    }

}


// ==========================================
// BACK TO DASHBOARD
// ==========================================

if (backToDashboard) {

    backToDashboard.addEventListener(

        "click",

        function() {

            window.location.href =
                "dashboard.html";

        }

    );

}


if (headerBackToDashboard) {

    headerBackToDashboard.addEventListener(

        "click",

        function() {

            window.location.href =
                "dashboard.html";

        }

    );

}


// ==========================================
// START
// ==========================================

loadCourse();