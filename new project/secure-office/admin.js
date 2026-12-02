// ==========================================
// ANDROMEDA ESHS ACADEMY
// ADMIN DASHBOARD
// SUPABASE COURSE + MODULE MANAGEMENT
// ==========================================

console.log("ADMIN JS LOADED");

import { supabase } from "../portal/js/supabase/supabase.js";
let certificateRenderer = null;
async function getCertificateRenderer() {
    if (!certificateRenderer) {
        certificateRenderer = await import("../portal/js/certificate-renderer.js?v=15.9");
    }
    return certificateRenderer;
}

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
// MOBILE ADMIN SIDEBAR (initialized early)
// ==========================================
// Keep this initialization near the top of the module so a later, unrelated
// dashboard error can never leave the hamburger button showing only the backdrop.
const adminMobileMenu = document.getElementById("adminMobileMenu");
const adminSidebar = document.querySelector(".admin-sidebar");
const adminSidebarBackdrop = document.getElementById("adminSidebarBackdrop");
function closeAdminMobileMenu(){
    adminSidebar?.classList.remove("open");
    adminSidebarBackdrop?.classList.remove("show");
    adminSidebarBackdrop?.setAttribute("aria-hidden", "true");
    document.body.classList.remove("admin-menu-open");
}
function toggleAdminMobileMenu(){
    if(!adminSidebar) return;
    const open = !adminSidebar.classList.contains("open");
    adminSidebar.classList.toggle("open", open);
    adminSidebarBackdrop?.classList.toggle("show", open);
    adminSidebarBackdrop?.setAttribute("aria-hidden", open ? "false" : "true");
    document.body.classList.toggle("admin-menu-open", open);
}
// One delegated close handler covers every administrator navigation button.
// This is intentionally independent of the individual managers so selecting
// Certificates, Students, Courses, Payments, etc. always closes the drawer on phones.
adminSidebar?.addEventListener("click", (event)=>{
    const navButton = event.target.closest?.(".admin-nav button");
    if(navButton) closeAdminMobileMenu();
});
adminMobileMenu?.addEventListener("click", toggleAdminMobileMenu);
adminSidebarBackdrop?.addEventListener("click", closeAdminMobileMenu);
// Close controls inside dynamically generated admin managers remain reliable on touch.
document.addEventListener("click", (event)=>{
    const close = event.target.closest?.("#closeStudentsManager,#closeAdminSettings,.management-close,.course-close-btn");
    if(close){ event.preventDefault(); }
}, true);


// ==========================================
// GLOBAL STATE
// ==========================================

let currentAdmin = null;

let moduleCount = 0;

let editingCourseId = null;

let managementModal = null;

// V16.2: persistent close control for every admin popup state.
function ensureUniversalManagementClose(modal) {
    if (!modal) return;
    let close = modal.querySelector("#universalManagementClose");
    if (!close) {
        close = document.createElement("button");
        close.type = "button";
        close.id = "universalManagementClose";
        close.setAttribute("aria-label", "Close window");
        close.title = "Close";
        close.textContent = "×";
        close.addEventListener("click", () => {
            modal.classList.remove("show", "preview-mode");
            document.body.classList.remove("admin-modal-open");
        });
        modal.appendChild(close);
    }
}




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



function sanitizeAdminRichHTML(value) {
    let raw=String(value||"");
    if(!raw) return "";
    // Older saves could contain escaped HTML such as &lt;div...&gt;. Decode it once
    // before rendering so administrators never see implementation markup.
    if(/&lt;\/?(?:div|p|ul|ol|li|table|tbody|tr|td|h[1-6])(?:[ >]|&gt;)/i.test(raw)){
        const decoder=document.createElement("textarea"); decoder.innerHTML=raw; raw=decoder.value;
    }
    const doc=new DOMParser().parseFromString(raw,"text/html");
    doc.querySelectorAll("script,iframe,object,embed,form,input,textarea,button,style").forEach(el=>el.remove());
    doc.querySelectorAll("*").forEach(el=>{
        [...el.attributes].forEach(attr=>{
            if(/^on/i.test(attr.name)) el.removeAttribute(attr.name);
            if(["href","src","xlink:href"].includes(attr.name.toLowerCase()) && /^\s*javascript:/i.test(attr.value)) el.removeAttribute(attr.name);
        });
    });
    return doc.body.innerHTML;
}

// ==========================================
// RICH LEARNING CONTENT EDITOR
// ==========================================
function normalizeYouTubeUrl(url) {
    const raw = String(url || '').trim();
    if (!raw) return '';
    try {
        const u = new URL(raw);
        let id = '';
        if (u.hostname.includes('youtu.be')) id = u.pathname.slice(1).split('/')[0];
        else if (u.hostname.includes('youtube.com')) id = u.searchParams.get('v') || (u.pathname.startsWith('/shorts/') ? u.pathname.split('/')[2] : u.pathname.split('/embed/')[2]);
        return id ? `https://www.youtube.com/watch?v=${id}` : raw;
    } catch (_) { return raw; }
}

function createRichContentEditor({ id, initialHTML = '', courseId, theme = 'classic' }) {
    const wrap = document.createElement('div');
    wrap.className = 'andromeda-rich-editor';
    wrap.dataset.editorId = id;
    wrap.style.cssText = 'border:1px solid #dfe4ec;border-radius:12px;background:#fff;overflow:hidden;';
    wrap.innerHTML = `
      <div class="rich-toolbar" style="display:flex;flex-wrap:wrap;gap:5px;padding:8px;background:#f7f9fc;border-bottom:1px solid #e7ebf2;align-items:center">
        <button type="button" data-cmd="bold" title="Bold"><b>B</b></button>
        <button type="button" data-cmd="italic" title="Italic"><i>I</i></button>
        <button type="button" data-cmd="underline" title="Underline"><u>U</u></button>
        <button type="button" data-cmd="strikeThrough" title="Strikethrough">S̶</button>
        <button type="button" data-cmd="justifyLeft" title="Align left">←</button>
        <button type="button" data-cmd="justifyCenter" title="Center">↔</button>
        <button type="button" data-cmd="justifyRight" title="Align right">→</button>
        <button type="button" data-cmd="justifyFull" title="Justify (both paragraph edges)">☰</button>
        <select class="rich-font" title="Font family"><option value="Arial">Arial</option><option value="Georgia">Georgia</option><option value="Times New Roman">Times New Roman</option><option value="Verdana">Verdana</option><option value="Trebuchet MS">Trebuchet MS</option><option value="Courier New">Courier New</option><option value="Poppins">Poppins</option><option value="DM Sans">DM Sans</option><option value="Baskerville">Baskerville</option></select>
        <select class="rich-size" title="Font size"><option value="1">10</option><option value="2">12</option><option value="3" selected>14</option><option value="4">16</option><option value="5">18</option><option value="6">22</option><option value="7">28</option></select>
        <label class="rich-color-label" title="Text color">A <input class="rich-color" type="color" value="#071D49" aria-label="Text color"></label>
        <label class="rich-highlight-label" title="Highlight color">▉ <input class="rich-highlight" type="color" value="#fff2b8" aria-label="Highlight color"></label>
        <button type="button" data-cmd="insertUnorderedList" title="Bullets">• List</button><button type="button" data-action="bulletStyle" data-style="disc" title="Disc bullets">●</button><button type="button" data-action="bulletStyle" data-style="circle" title="Circle bullets">○</button><button type="button" data-action="bulletStyle" data-style="square" title="Square bullets">■</button>
        <button type="button" data-cmd="insertOrderedList" title="Numbered list">1. List</button><button type="button" data-action="numberStyle" data-style="decimal" title="1, 2, 3">1,2,3</button><button type="button" data-action="numberStyle" data-style="upper-roman" title="Roman numerals">I,II,III</button><button type="button" data-action="numberStyle" data-style="lower-roman" title="Lower Roman numerals">i,ii,iii</button>
        <select class="rich-heading" title="Text style"><option value="p">Paragraph</option><option value="h2">Heading</option><option value="h3">Subheading</option><option value="h4">Small heading</option><option value="blockquote">Quote</option></select>
        <select class="rich-spacing" title="Line spacing"><option value="1.2">1.2</option><option value="1.4">1.4</option><option value="1.6" selected>1.6</option><option value="1.9">1.9</option><option value="2.2">2.2</option></select>
        <select class="rich-margin" title="Paragraph margin"><option value="0">Margin 0</option><option value="8">Margin 8px</option><option value="16" selected>Margin 16px</option><option value="24">Margin 24px</option><option value="32">Margin 32px</option></select>
        <button type="button" data-action="case" data-case="upper" title="UPPERCASE">ABC</button><button type="button" data-action="case" data-case="lower" title="lowercase">abc</button><button type="button" data-action="case" data-case="title" title="Title Case">Abc</button>
        <button type="button" data-action="link" title="Insert link">🔗</button><button type="button" data-action="image" title="Upload image" aria-label="Upload image"><svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="8" cy="9" r="1.6" fill="currentColor"/><path d="M4.5 17l4.4-4.5 3.2 3 2.4-2.5 4.9 4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg><span>Image</span></button><button type="button" data-action="imageUrl" title="Insert image URL">🌐 URL</button><button type="button" data-action="editImage" title="Edit selected image">Edit image</button><button type="button" data-action="imageLeft" title="Align image left">Image ←</button><button type="button" data-action="imageCenter" title="Center image">Image ↔</button><button type="button" data-action="imageRight" title="Align image right">Image →</button><select class="rich-image-width" title="Selected image width"><option value="25%">Image 25%</option><option value="50%">Image 50%</option><option value="75%">Image 75%</option><option value="100%" selected>Image 100%</option></select><select class="rich-border-style" title="Selected image border"><option value="0">No border</option><option value="1px solid #dfe4ec">Thin border</option><option value="2px solid #071D49">Navy border</option><option value="2px solid #D4AF37">Gold border</option></select><button type="button" data-action="table" title="Insert table">▦</button><button type="button" data-action="deleteTable" title="Delete selected table">⌫ Table</button>
        <select class="rich-theme" title="Content theme"><option value="classic">Classic</option><option value="modern">Modern</option><option value="soft">Soft</option><option value="focus">Focus</option><option value="academic">Academic</option><option value="minimal">Minimal</option></select>
        <button type="button" class="rich-theme-apply" title="Apply the selected learning-content theme">Apply theme</button>
        <input class="rich-image-file" type="file" accept="image/*" hidden><input class="rich-image-replace-file" type="file" accept="image/*" hidden>
      </div>
      <div class="rich-theme-preview" style="padding:8px 12px;background:#fff;border-bottom:1px solid #eef1f5;font-size:12px;color:#596273"></div>
      <div class="rich-canvas" contenteditable="true" spellcheck="true" style="min-height:240px;padding:16px;line-height:1.6;outline:none;overflow:auto"></div>
      <div style="padding:7px 10px;background:#fbfcfe;border-top:1px solid #eef1f5;color:#8991a2;font-size:12px">Mini Word-style editor: formatting, colors, fonts, sizes, alignment, lists, Roman numbering, tables, images, themes and rich paste are supported.</div>`;
    const canvas = wrap.querySelector('.rich-canvas');
    canvas.innerHTML = initialHTML || '<p><br></p>';
    const themeSelect = wrap.querySelector('.rich-theme'); themeSelect.value = theme || 'classic';
    const styleButton = b => { b.style.cssText='border:1px solid #dfe4ec;background:#fff;color:#071D49;padding:5px 7px;border-radius:6px;cursor:pointer;font-size:12px;min-height:29px'; };
    wrap.querySelectorAll('.rich-toolbar button').forEach(styleButton);
    const focus = () => canvas.focus();
    const selectionElement = () => { const sel=window.getSelection(); let el=sel?.anchorNode; if(el?.nodeType===3) el=el.parentElement; return el?.closest?.('p,h1,h2,h3,h4,h5,h6,li,blockquote,div,td,th')||canvas; };
    let selectedRichImage=null;
    canvas.addEventListener('click',e=>{if(e.target?.tagName==='IMG'){selectedRichImage=e.target;canvas.querySelectorAll('img').forEach(im=>im.style.outline='');selectedRichImage.style.outline='2px solid #D4AF37';}});
    const editSelectedImage=()=>{if(!selectedRichImage){alert('Click an image in the learning content first, then choose Edit image.');return;}const current=selectedRichImage.getAttribute('src')||'';const next=prompt('Update image URL (leave blank to remove this image):',current);if(next===null)return;if(!next.trim()){selectedRichImage.remove();selectedRichImage=null;return;}try{const u=new URL(next.trim(),location.href);if(!['http:','https:'].includes(u.protocol))throw new Error();selectedRichImage.src=u.href;selectedRichImage.style.outline='';}catch(_){alert('Please enter a valid http or https image URL.');}};
    const alignSelectedImage=align=>{if(!selectedRichImage){alert('Click an image in the learning content first.');return;}selectedRichImage.style.display='block';selectedRichImage.style.margin=align==='left'?'12px auto 12px 0':align==='right'?'12px 0 12px auto':'12px auto';};
    const closestList = () => { const sel=window.getSelection(); let el=sel?.anchorNode; if(el?.nodeType===3) el=el.parentElement; return el?.closest?.('ul,ol')||null; };
    const updateThemePreview = () => { const t=themeSelect.value||'classic'; const names={classic:'Classic — clean academic layout',modern:'Modern — structured cards and navy accents',soft:'Soft — warm, calm learning notes',focus:'Focus — highlighted reading area',academic:'Academic — formal serif presentation',minimal:'Minimal — simple professional spacing'}; const p=wrap.querySelector('.rich-theme-preview'); p.innerHTML=`<strong>${names[t]||names.classic}</strong><div class="rich-theme-sample"><b>Sample heading</b><span>Learning content preview with readable spacing, emphasis and structure.</span><i>Key idea: the selected theme changes the presentation, not your saved content.</i></div>`; p.className=`rich-theme-preview theme-${t}`; canvas.className=`rich-canvas rich-live-theme theme-${t}`; };
    wrap.querySelectorAll('[data-cmd]').forEach(btn=>btn.addEventListener('mousedown',e=>e.preventDefault()));
    wrap.querySelectorAll('[data-cmd]').forEach(btn=>btn.addEventListener('click',()=>{focus();document.execCommand(btn.dataset.cmd,false,null);}));
    wrap.querySelector('.rich-heading').addEventListener('change',e=>{focus();document.execCommand('formatBlock',false,e.target.value);});
    wrap.querySelector('.rich-font').addEventListener('change',e=>{focus();document.execCommand('fontName',false,e.target.value);});
    wrap.querySelector('.rich-size').addEventListener('change',e=>{focus();document.execCommand('fontSize',false,e.target.value);});
    wrap.querySelector('.rich-color').addEventListener('input',e=>{focus();document.execCommand('foreColor',false,e.target.value);});
    wrap.querySelector('.rich-highlight').addEventListener('input',e=>{focus();document.execCommand('hiliteColor',false,e.target.value);});
    wrap.querySelector('.rich-spacing').addEventListener('change',e=>{const el=selectionElement();el.style.lineHeight=e.target.value;focus();});
    wrap.querySelector('.rich-margin').addEventListener('change',e=>{const el=selectionElement();el.style.marginTop=`${e.target.value}px`;el.style.marginBottom=`${e.target.value}px`;focus();});
    wrap.querySelectorAll('[data-action="bulletStyle"]').forEach(btn=>btn.addEventListener('click',()=>{focus();let list=closestList();if(!list){document.execCommand('insertUnorderedList',false,null);list=closestList();}if(list)list.style.listStyleType=btn.dataset.style;}));
    wrap.querySelectorAll('[data-action="numberStyle"]').forEach(btn=>btn.addEventListener('click',()=>{focus();let list=closestList();if(!list){document.execCommand('insertOrderedList',false,null);list=closestList();}if(list)list.style.listStyleType=btn.dataset.style;}));
    const transformSelectionCase=mode=>{const sel=window.getSelection();if(!sel||sel.rangeCount===0||sel.isCollapsed)return;const s=sel.toString();let out=s;if(mode==='upper')out=s.toUpperCase();else if(mode==='lower')out=s.toLowerCase();else out=s.toLowerCase().replace(/\b\w/g,c=>c.toUpperCase());document.execCommand('insertText',false,out);};
    wrap.querySelectorAll('[data-action="case"]').forEach(btn=>btn.addEventListener('click',()=>{focus();transformSelectionCase(btn.dataset.case);}));
    wrap.querySelector('[data-action="link"]').addEventListener('click',()=>{focus();const url=prompt('Enter the link URL:');if(url)document.execCommand('createLink',false,url.trim());});
    wrap.querySelector('[data-action="table"]').addEventListener('click',()=>{const rowsRaw=prompt('Number of rows:','3');if(rowsRaw===null)return;const colsRaw=prompt('Number of columns:','3');if(colsRaw===null)return;const rows=Math.max(1,Math.min(20,Number(rowsRaw)||3));const cols=Math.max(1,Math.min(10,Number(colsRaw)||3));focus();let html='<table style="width:100%;border-collapse:collapse;margin:12px 0"><tbody>';for(let r=0;r<rows;r++){html+='<tr>';for(let c=0;c<cols;c++){html+=`<td style="border:1px solid #cfd6e2;padding:8px;min-width:50px">${r===0?'Header':'Cell'}</td>`;}html+='</tr>';}html+='</tbody></table><p><br></p>';document.execCommand('insertHTML',false,html);});
    wrap.querySelector('[data-action="deleteTable"]').addEventListener('click',()=>{const sel=window.getSelection();let el=sel?.anchorNode;if(el?.nodeType===3)el=el.parentElement;const table=el?.closest?.('table');if(table){table.remove();return;}alert('Place the cursor inside the table you want to delete, then press “Delete Table”.');});
    const uploadImage=async file=>{if(!file)return;if(file.size>5*1024*1024){alert('Images must be 5 MB or smaller.');return;}if(!file.type.startsWith('image/')){alert('Please choose an image file.');return;}try{const safe=file.name.replace(/[^a-zA-Z0-9._-]/g,'_');const path=`${courseId}/content-images/${Date.now()}-${safe}`;const up=await supabase.storage.from('module-documents').upload(path,file,{upsert:false,contentType:file.type});if(up.error)throw up.error;const url=supabase.storage.from('module-documents').getPublicUrl(path).data.publicUrl;focus();document.execCommand('insertHTML',false,`<img src="${escapeHTML(url)}" alt="Learning image" style="max-width:100%;height:auto;display:block;margin:12px auto;border-radius:8px"><p><br></p>`);}catch(e){alert('Image could not be uploaded.\n\n'+(e.message||e));}};
    wrap.querySelector('[data-action="image"]').addEventListener('click',()=>wrap.querySelector('.rich-image-file').click());
    wrap.querySelector('.rich-image-file').addEventListener('change',e=>{uploadImage(e.target.files?.[0]);e.target.value='';});
    wrap.querySelector('[data-action="imageUrl"]').addEventListener('click',()=>{const url=prompt('Paste an image URL:');if(url){focus();document.execCommand('insertHTML',false,`<img src="${escapeHTML(url.trim())}" alt="Learning image" style="max-width:100%;height:auto;display:block;margin:12px auto;border-radius:8px"><p><br></p>`);}});
    wrap.querySelector('[data-action="editImage"]').addEventListener('click',()=>{if(!selectedRichImage){alert('Click an image in the learning content first.');return;}wrap.querySelector('.rich-image-replace-file').click();});
    wrap.querySelector('.rich-image-replace-file').addEventListener('change',async e=>{const file=e.target.files?.[0];e.target.value='';if(!file||!selectedRichImage)return;if(file.size>5*1024*1024){alert('Images must be 5 MB or smaller.');return;}if(!file.type.startsWith('image/')){alert('Please choose an image file.');return;}try{const safe=file.name.replace(/[^a-zA-Z0-9._-]/g,'_');const path=`${courseId}/content-images/${Date.now()}-${safe}`;const up=await supabase.storage.from('module-documents').upload(path,file,{upsert:false,contentType:file.type});if(up.error)throw up.error;const url=supabase.storage.from('module-documents').getPublicUrl(path).data.publicUrl;selectedRichImage.src=url;selectedRichImage.style.outline='';}catch(err){alert('Image replacement failed. '+(err.message||err));}});
    wrap.querySelector('[data-action="imageLeft"]').addEventListener('click',()=>alignSelectedImage('left'));
    wrap.querySelector('[data-action="imageCenter"]').addEventListener('click',()=>alignSelectedImage('center'));
    wrap.querySelector('[data-action="imageRight"]').addEventListener('click',()=>alignSelectedImage('right'));
    wrap.querySelector('.rich-image-width').addEventListener('change',e=>{if(!selectedRichImage){alert('Select an image first.');return;}selectedRichImage.style.width=e.target.value;selectedRichImage.style.maxWidth='100%';selectedRichImage.style.height='auto';});
    wrap.querySelector('.rich-border-style').addEventListener('change',e=>{if(!selectedRichImage){alert('Select an image first.');return;}selectedRichImage.style.border=e.target.value;});
    canvas.addEventListener('paste',async e=>{const items=[...(e.clipboardData?.items||[])];const imageItem=items.find(i=>i.type.startsWith('image/'));if(imageItem){e.preventDefault();await uploadImage(imageItem.getAsFile());return;}const html=e.clipboardData?.getData('text/html');if(html){e.preventDefault();document.execCommand('insertHTML',false,html);}});
    const applyThemeButton = wrap.querySelector('.rich-theme-apply');
    if (applyThemeButton) {
        applyThemeButton.style.cssText = 'border:1px solid #d4af37;background:#fffaf0;color:#071D49;padding:5px 9px;border-radius:6px;cursor:pointer;font-size:12px;font-weight:700';
        applyThemeButton.addEventListener('click', () => {
            updateThemePreview();
            applyThemeButton.textContent = 'Theme applied';
            canvas.focus();
            window.setTimeout(() => { if (applyThemeButton.isConnected) applyThemeButton.textContent = 'Apply theme'; }, 1200);
        });
    }
    themeSelect.addEventListener('change',updateThemePreview); updateThemePreview(); return wrap;
}
function getRichEditorValue(wrap) {
    const canvas=wrap?.querySelector('.rich-canvas');
    if(!canvas) return {html:'',theme:'classic'};
    const clone=canvas.cloneNode(true);
    clone.querySelectorAll('script,style,iframe,object,embed,form,input,textarea,button').forEach(el=>el.remove());
    clone.querySelectorAll('*').forEach(el=>[...el.attributes].forEach(a=>{ if(/^on/i.test(a.name)) el.removeAttribute(a.name); }));
    return { html: clone.innerHTML.trim(), theme: wrap.querySelector('.rich-theme')?.value || 'classic' };
}

function contentWithTheme(html, theme) {
    const cleanTheme=['classic','modern','soft','focus','academic','minimal'].includes(theme)?theme:'classic';
    return `<div class="andromeda-content-theme theme-${cleanTheme}">${html || '<p>Course content will be added soon.</p>'}</div>`;
}

function renderThemePreviewForSelect(select){
    if(!select) return;
    let box=select.parentElement?.querySelector('.quiz-theme-preview');
    if(!box){box=document.createElement('div');box.className='quiz-theme-preview';box.style.cssText='margin-top:7px;padding:9px 11px;border-radius:8px;border:1px solid #e5e9f0;font-size:12px;color:#596273';select.parentElement?.appendChild(box);}
    const t=select.value||'classic';
    const copy={classic:'Classic: clean academic layout',modern:'Modern: structured navy-accent layout',soft:'Soft: warm and gentle presentation',focus:'Focus: highlighted study area',academic:'Academic: formal serif presentation',minimal:'Minimal: simple professional presentation'};
    box.textContent=copy[t]||copy.classic;
    box.className=`quiz-theme-preview theme-${t}`;
}
document.addEventListener('change',event=>{
    const el=event.target.closest?.('#managedQuizTheme,#finalAssessmentTheme');
    if(el) renderThemePreviewForSelect(el);
});
document.addEventListener('DOMContentLoaded',()=>document.querySelectorAll('#managedQuizTheme,#finalAssessmentTheme').forEach(renderThemePreviewForSelect));

function quizThemeValue(description){ const m=String(description||"").match(/\[\[ANDROMEDA_QUIZ_THEME:(classic|modern|soft|focus|academic|minimal)\]\]/i); return m?m[1].toLowerCase():"classic"; }
function quizLayoutValue(description){ return 'vertical'; }
function quizMarkerValue(description){ return 'circle'; }
function quizDescriptionValue(description){ return String(description||"").replace(/\[\[ANDROMEDA_QUIZ_THEME:(?:classic|modern|soft|focus|academic|minimal)\]\]\s*/ig,"").replace(/\[\[ANDROMEDA_OPTION_LAYOUT:(?:vertical|horizontal)\]\]\s*/ig,"").replace(/\[\[ANDROMEDA_OPTION_MARKER:(?:circle|letters)\]\]\s*/ig,"").trim(); }
function packQuizDescription(description,theme,layout="vertical",marker="circle"){ const t=["classic","modern","soft","focus","academic","minimal"].includes(theme)?theme:"classic"; return `[[ANDROMEDA_QUIZ_THEME:${t}]] [[ANDROMEDA_OPTION_LAYOUT:vertical]] [[ANDROMEDA_OPTION_MARKER:circle]] ${String(description||"").replace(/\[\[ANDROMEDA_OPTION_LAYOUT:(?:vertical|horizontal)\]\]\s*/ig,"").replace(/\[\[ANDROMEDA_OPTION_MARKER:(?:circle|letters)\]\]\s*/ig,"").trim()}`.trim(); }
function quizOptionControlsHTML(description, final=false){return `<div class="course-field" style="margin-top:10px"><p style="font-size:12px;color:#475569;margin:5px 0">Student answer layout is fixed to a clear vertical list. Each answer has a clickable A/B/C/D circle that highlights blue when selected.</p></div>`;}


function extractAdminContentSegments(content) {
    const doc = new DOMParser().parseFromString(String(content || ''), 'text/html');
    const segments = [];
    doc.querySelectorAll('[data-andromeda-content-segment="true"]').forEach(node => {
        const title = node.getAttribute('data-segment-title') || node.querySelector('h2,h3,h4')?.textContent || 'Content page';
        const body = node.querySelector('[data-segment-body]')?.innerHTML || node.innerHTML;
        segments.push({ title: title.trim(), body: body.trim() });
        node.remove();
    });
    return { baseHTML: doc.body.innerHTML, segments };
}

function mountContentSegmentManager(container, initialSegments = []) {
    if (!container) return;
    container.innerHTML = `<div style="padding:14px;border:1px solid #e4e9f1;border-radius:12px;background:#fbfcfe">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
        <div><strong style="color:#071D49;font-size:14px">Module Content Pages / Segments</strong>
        <p style="margin:4px 0 0;color:#8991a2;font-size:12px">Create extra pages, edit their text, reorder them, or remove them. Existing learning content above is preserved.</p></div>
        <button type="button" class="add-content-segment" style="border:1px dashed #bfc8d8;background:#fff;padding:8px 11px;border-radius:7px;cursor:pointer;color:#071D49">+ Add page / segment</button>
      </div><div class="content-segment-list" style="display:grid;gap:10px;margin-top:12px"></div>
    </div>`;
    const list = container.querySelector('.content-segment-list');
    const renumber = () => [...list.querySelectorAll('.content-segment-row')].forEach((row, i) => {
        row.querySelector('.content-segment-number').textContent = `Content page ${i + 1}`;
        row.querySelector('[data-move="-1"]').disabled = i === 0;
        row.querySelector('[data-move="1"]').disabled = i === list.children.length - 1;
    });
    const addRow = (segment = {}) => {
        const row = document.createElement('div');
        row.className = 'content-segment-row';
        row.style.cssText = 'border:1px solid #e2e8f0;border-radius:10px;background:#fff;padding:12px;display:grid;gap:8px';
        row.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap"><strong class="content-segment-number" style="font-size:12px;color:#9b7b17">Content page</strong><div style="display:flex;gap:5px"><button type="button" data-move="-1" title="Move up" style="border:1px solid #dfe4ec;background:#fff;border-radius:6px;padding:5px 8px;cursor:pointer">↑</button><button type="button" data-move="1" title="Move down" style="border:1px solid #dfe4ec;background:#fff;border-radius:6px;padding:5px 8px;cursor:pointer">↓</button><button type="button" class="remove-content-segment" style="border:0;background:#f8eaea;color:#b13f3f;border-radius:6px;padding:5px 8px;cursor:pointer">Remove</button></div></div><label style="font-size:12px;font-weight:700;color:#334155">Page / segment title</label><input class="content-segment-title" value="${escapeHTML(segment.title || '')}" placeholder="e.g. Key Safety Principles" style="width:100%;padding:10px;border:1px solid #d9e2f1;border-radius:8px;box-sizing:border-box"><label style="font-size:12px;font-weight:700;color:#334155">Content</label><textarea class="content-segment-body" rows="4" placeholder="Write the learning content for this page..." style="width:100%;padding:10px;border:1px solid #d9e2f1;border-radius:8px;box-sizing:border-box">${escapeHTML(String(segment.body || '').replace(/<br\s*\/?>/gi,'\n').replace(/<\/p>\s*<p[^>]*>/gi,'\n').replace(/<[^>]+>/g,''))}</textarea>`;
        row.querySelectorAll('[data-move]').forEach(btn => btn.addEventListener('click', () => {
            const direction = Number(btn.dataset.move);
            const sibling = direction < 0 ? row.previousElementSibling : row.nextElementSibling;
            if (!sibling) return;
            if (direction < 0) list.insertBefore(row, sibling); else list.insertBefore(sibling, row);
            renumber();
        }));
        row.querySelector('.remove-content-segment').addEventListener('click', () => { row.remove(); renumber(); });
        list.appendChild(row); renumber();
    };
    container.querySelector('.add-content-segment').addEventListener('click', () => addRow());
    initialSegments.forEach(addRow);
    container.getSegmentsHTML = () => [...list.querySelectorAll('.content-segment-row')].map(row => {
        const title = row.querySelector('.content-segment-title').value.trim();
        const body = row.querySelector('.content-segment-body').value.trim();
        if (!title && !body) return '';
        const safeTitle = escapeHTML(title || 'Learning page');
        const safeBody = escapeHTML(body).replace(/\r?\n/g, '<br>');
        return `<section data-andromeda-content-segment="true" data-segment-title="${safeTitle}" style="margin:18px 0;padding:16px;border:1px solid #e5eaf2;border-radius:12px;background:#fff"><h3>${safeTitle}</h3><div data-segment-body>${safeBody}</div></section>`;
    }).filter(Boolean).join('');
}

function parseContentForEditor(content) {
    let raw=String(content||'');
    if(/&lt;\/?(?:div|p|ul|ol|li|table|tbody|tr|td|h[1-6])(?:[ >]|&gt;)/i.test(raw)){ const decoder=document.createElement('textarea'); decoder.innerHTML=raw; raw=decoder.value; }
    const m=raw.match(/^\s*<div[^>]*class=["']andromeda-content-theme\s+theme-([a-z]+)["'][^>]*>([\s\S]*)<\/div>\s*$/i);
    if(m) return {html:m[2],theme:['classic','modern','soft','focus','academic','minimal'].includes(m[1].toLowerCase())?m[1].toLowerCase():'classic'};
    return {html:raw?raw.replace(/^(\s*<p>)/i,'').replace(/(<\/p>)\s*$/i,''):'',theme:'classic'};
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


async function checkSession({ loadData = false } = {}) {

    console.log("Checking admin security session...");

    if (sessionStorage.getItem("andromeda_admin_login_verified") !== "1") {
        window.location.replace("login.html");
        return false;
    }

    try {
        const session = await getValidAdminSession();

        if (!session) {
            console.warn("No valid admin session.");
            window.location.replace("login.html");
            return false;
        }

        currentAdmin = session.user;

        const profileResult = await supabase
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
            sessionStorage.removeItem("andromeda_admin_login_verified");
            alert("This account does not have administrator access.");
            window.location.replace("login.html");
            return false;
        }

        if (profile) {
            currentAdmin = { ...currentAdmin, ...profile };
        }

        // Load dashboard data only during the initial page startup.
        // Browser Back/Forward and tab restoration only revalidate access.
        if (loadData) {
            await loadDashboard();
        }

        document.documentElement.classList.remove("admin-auth-pending");
        return true;

    } catch (error) {
        console.error("Admin session validation failed:", error);

        // A temporary network or Supabase error is not proof of logout.
        // Keep the administrator session marker and do not force a login redirect.
        if (loadData) {
            alert("The admin dashboard could not finish loading. Please check your connection and refresh the page.");
        }

        return false;
    }
}

async function adminLogout() {

    try {

        // Prevent the SIGNED_OUT listener from racing this deliberate logout
        // and sending the administrator back to the admin login screen.
        window.__andromedaAdminLoggingOut = true;
        sessionStorage.removeItem("andromeda_admin_login_verified");
        const result =
            await supabase.auth.signOut();

        if (result.error) {
            throw result.error;
        }

        currentAdmin = null;
        sessionStorage.removeItem("andromeda_admin_login_verified");
        window.location.href = "../index.html";

    } catch (error) {

        window.__andromedaAdminLoggingOut = false;
        console.error("Admin logout error:", error);
        alert("Unable to logout. Please try again.");
    }
}


// Keep the dashboard in sync if Supabase changes the authentication state.
supabase.auth.onAuthStateChange((event, session) => {

    if (event === "SIGNED_OUT") {
        if (window.__andromedaAdminLoggingOut) return;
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
        ${course.is_free ? `<span class="course-free-badge" style="display:inline-flex;align-items:center;margin:4px 0 8px;padding:5px 9px;border-radius:999px;background:#eef9f2;color:#28764b;font-size:13px;font-weight:800;letter-spacing:.04em">FREE COURSE</span>` : ""}
            <span style="display:inline-flex;align-items:center;margin:4px 0 8px;padding:5px 9px;border-radius:999px;background:${course.is_active===false?'#f9eeee':'#eef9f2'};color:${course.is_active===false?'#b13f3f':'#28764b'};font-size:13px;font-weight:800;letter-spacing:.04em">${course.is_active===false?'INACTIVE':'ACTIVE'}</span>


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
                    font-size:13px;
                    padding:5px 8px;
                    border-radius:6px;
                    background:#eef2f9;
                "
            >

                ${moduleCountValue}
                module${moduleCountValue === 1 ? "" : "s"}

            </span>
            ${course.course_code ? `<span style="font-size:13px;padding:5px 8px;border-radius:6px;background:#eef2f9;color:#071D49">${escapeHTML(course.course_code)}</span>` : ""}
            ${!course.is_free && course.price != null ? `<span style="font-size:13px;padding:5px 8px;border-radius:6px;background:#f4f6fa">MWK ${Number(course.price).toLocaleString()}</span>` : ""}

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
                    font-size:13px;
                    font-weight:600;
                "
            >

                ⚙ Manage Content

            </button>

            <button
                type="button"
                class="course-preview-btn"
                data-course-id="${escapeHTML(course.id)}"
                style="border:1px solid #d4af37;background:#fffaf0;color:#7d6415;padding:9px 12px;border-radius:8px;cursor:pointer;font-family:inherit;font-size:13px;font-weight:600;"
            >👁 Student Preview</button>

            <button
                type="button"
                class="course-toggle-btn"
                data-course-id="${escapeHTML(course.id)}"
                data-active="${course.is_active===false?'false':'true'}"
                style="border:1px solid ${course.is_active===false?'#b13f3f':'#2E8B57'};background:#fff;color:${course.is_active===false?'#b13f3f':'#28764b'};padding:9px 12px;border-radius:8px;cursor:pointer;font-family:inherit;font-size:13px;font-weight:600;"
            >${course.is_active===false?'▶ Activate Course':'⏸ Deactivate Course'}</button>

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
                    font-size:13px;
                    font-weight:600;
                "
            >

                🗑 Delete

            </button>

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

    card.querySelector(".course-preview-btn")?.addEventListener("click",()=>previewCourseForAdmin(course.id));


    const toggleButton = card.querySelector(".course-toggle-btn");
    if (toggleButton) {
        toggleButton.addEventListener("click", async function() {
            const currentlyActive = this.dataset.active !== "false";
            const nextActive = !currentlyActive;
            this.disabled = true;
            this.textContent = nextActive ? "Activating…" : "Deactivating…";
            try {
                let result = await supabase.from("courses").update({is_active: nextActive}).eq("id", course.id);
                if (result.error && /is_active|schema cache|column .*courses/i.test(String(result.error.message||''))) {
                    throw new Error("The course status field is not installed in Supabase yet. Run V15.9-FINAL-MIGRATION.sql once in Supabase SQL Editor, then reload the Admin dashboard.");
                }
                if (result.error) throw result.error;
                alert(nextActive ? "Course activated. Students can now access it." : "Course deactivated. It remains available in Admin but students cannot access it.");
                await loadCourses();
            } catch (error) {
                alert("Course availability could not be changed.\n\n" + (error.message || error));
                this.disabled = false;
                this.textContent = currentlyActive ? "⏸ Deactivate Course" : "▶ Activate Course";
            }
        });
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
}



// ==========================================
// STUDENT-FACING ADMIN PREVIEWS — FULL COURSE JOURNEY
// ==========================================
const ADMIN_PREVIEW_THEMES = ['classic','modern','soft','focus','academic','minimal'];

function getAdminContentTheme(raw) {
    const m = String(raw || '').match(/andromeda-content-theme[^>]*theme-([a-z]+)/i);
    return ADMIN_PREVIEW_THEMES.includes((m?.[1] || '').toLowerCase()) ? m[1].toLowerCase() : 'classic';
}

function cleanAdminContentForPreview(raw) {
    const value = String(raw || '');
    const theme = getAdminContentTheme(value);
    let inner = value.replace(/^\s*<div[^>]*class=["'][^"']*andromeda-content-theme[^"']*["'][^>]*>/i, '').replace(/<\/div>\s*$/i, '');
    if (!inner) inner = '<p>Course content will be added soon.</p>';
    return { theme, html: sanitizeAdminRichHTML(inner) };
}

function adminPreviewYouTubeId(url) {
    try {
        const u = new URL(String(url || ''));
        if (u.hostname.includes('youtu.be')) return u.pathname.slice(1).split('/')[0];
        if (u.hostname.includes('youtube.com')) return u.searchParams.get('v') || (u.pathname.startsWith('/shorts/') ? u.pathname.split('/')[2] : u.pathname.split('/embed/')[2]);
    } catch (_) {}
    return '';
}

function adminPreviewVideoHTML(video) {
    const id = adminPreviewYouTubeId(video.youtube_url);
    const title = escapeHTML(video.title || 'Video Lesson');
    if (!id) return `<a class="resource-card" href="${escapeHTML(video.youtube_url || '#')}" target="_blank" rel="noopener noreferrer"><div class="resource-icon">▶️</div><div class="resource-info"><div class="resource-title">${title}</div><div class="resource-type">Watch video</div></div></a>`;
    return `<div class="learning-video-card" style="background:#fff;border:1px solid #e5e9f0;border-radius:14px;padding:10px;margin-top:10px"><div style="font-weight:800;color:#071D49;font-size:13px;margin:0 0 8px">${title}</div><div style="position:relative;width:100%;padding-top:56.25%;overflow:hidden;border-radius:10px;background:#000"><iframe src="https://www.youtube.com/embed/${encodeURIComponent(id)}?rel=0" title="${title}" loading="lazy" allow="accelerometer;autoplay;clipboard-write;encrypted-media;gyroscope;picture-in-picture;web-share" allowfullscreen style="position:absolute;inset:0;width:100%;height:100%;border:0"></iframe></div><a href="https://www.youtube.com/watch?v=${encodeURIComponent(id)}" target="_blank" rel="noopener noreferrer" style="display:inline-block;margin-top:8px;font-size:12px;color:#071D49;font-weight:700">Open on YouTube ↗</a></div>`;
}

function adminPreviewQuizHTML(quiz, questions, finalAssessment = false) {
    if (!quiz) return `<div class="quiz-empty"><h4>📝 ${finalAssessment ? 'Final Assessment' : 'Module Quiz'}</h4><p>No ${finalAssessment ? 'final assessment' : 'quiz'} has been created yet.</p></div>`;
    const themeMatch = String(quiz.description || '').match(/^\[\[ANDROMEDA_QUIZ_THEME:(classic|modern|soft|focus|academic|minimal)\]\]/i);
    const theme = themeMatch ? themeMatch[1].toLowerCase() : 'classic';
    const description = quizDescriptionValue(quiz.description || '');
    // Match the student renderer: vertical rows, visible radio circles, letter badges, and answer text.
    const optionClasses = 'quiz-layout-vertical';
    const list = questions || [];
    const questionHTML = list.length ? list.map((q, i) => `<div class="quiz-question"><div class="quiz-question-number">Question ${i + 1}</div><h4>${escapeHTML(q.question_text || 'Question')}</h4><div class="quiz-options" style="display:flex!important;flex-direction:column!important;flex-wrap:nowrap!important;align-items:stretch!important;width:100%!important;gap:10px!important">${['A','B','C','D'].map(letter => { const value=q[`option_${letter.toLowerCase()}`]; return value ? `<label class="quiz-option" style="display:flex!important;flex:0 0 100%!important;flex-direction:row!important;align-items:flex-start!important;gap:12px!important;width:100%!important;max-width:100%!important;min-width:0!important;box-sizing:border-box!important;float:none!important;white-space:normal!important;overflow-wrap:anywhere!important;cursor:default"><input type="radio" disabled aria-hidden="true" style="display:inline-block!important;position:static!important;opacity:1!important;width:13px!important;height:13px!important;flex:0 0 13px!important;margin:11px 0 0!important;pointer-events:none!important"><span class="quiz-option-letter" style="display:inline-flex!important;flex:0 0 36px!important;width:36px!important;height:36px!important;min-width:36px!important;align-items:center!important;justify-content:center!important;margin:0!important;box-sizing:border-box!important">${letter}</span><span class="quiz-option-text" style="display:block!important;min-width:0!important;flex:1 1 auto!important;white-space:normal!important;overflow-wrap:anywhere!important">${escapeHTML(value)}</span></label>` : ''; }).join('')}</div></div>`).join('') : `<div class="quiz-empty"><h4>No questions added yet</h4><p>The assessment exists, but students will not have questions until the administrator adds them.</p></div>`;
    return `<div class="quiz-wrapper quiz-theme-${theme} ${optionClasses} andromeda-admin-quiz-preview"><style>.andromeda-admin-quiz-preview .quiz-options{display:flex!important;flex-direction:column!important;flex-wrap:nowrap!important;gap:10px!important;width:100%!important}.andromeda-admin-quiz-preview .quiz-option{display:flex!important;align-items:flex-start!important;gap:12px!important;width:100%!important;max-width:100%!important;box-sizing:border-box!important}.andromeda-admin-quiz-preview .quiz-option input[type=radio]{display:inline-block!important;position:static!important;opacity:1!important;width:13px!important;height:13px!important;flex:0 0 13px!important;margin:11px 0 0!important;pointer-events:none!important}.andromeda-admin-quiz-preview .quiz-option-letter{display:inline-flex!important;flex:0 0 36px!important;width:36px!important;height:36px!important;min-width:36px!important;align-items:center!important;justify-content:center!important;margin:0!important}.andromeda-admin-quiz-preview .quiz-option-text{display:block!important;flex:1 1 auto!important;min-width:0!important;white-space:normal!important;overflow-wrap:anywhere!important}</style><div class="quiz-header"><h3>📝 ${escapeHTML(quiz.title || (finalAssessment ? 'Final Assessment' : 'Module Quiz'))}</h3>${description ? `<p>${escapeHTML(description)}</p>` : ''}<div class="quiz-info"><span>${list.length} Question${list.length === 1 ? '' : 's'}</span><span>Pass mark: ${Number(quiz.pass_mark || 60)}%</span></div></div><div class="quiz-form">${questionHTML}<div style="margin-top:16px;padding:12px 14px;border:1px dashed #d7dee8;border-radius:10px;background:#fbfcfe;color:#8991a2;font-size:12px">Preview mode — answers and submission are disabled for administrators.</div></div></div>`;
}

function adminPreviewEvaluationHTML() {
    const questions = [
        'The course objectives were clear and well explained.', 'The learning materials were relevant to the course objectives.', 'The module content was easy to understand.', 'The examples and practical information were useful.', 'The videos and supporting resources were helpful.', 'The course structure made learning easy to follow.', 'The module quizzes supported my understanding.', 'The final assessment reflected the course content.', 'The pace of the course was appropriate.', 'The course platform was easy to use.', 'The learning experience was engaging.', 'The course improved my knowledge of the subject.', 'The course improved my practical confidence.', 'I would recommend this course to others.', 'The course met my expectations.', 'The Academy provided a professional learning experience.', 'Overall, I am satisfied with this course.' ];
    const rows = questions.map((q,i)=>`<div style="padding:16px 0;border-bottom:1px solid #edf0f5"><div style="font-size:13px;font-weight:600;color:#1b2940;margin-bottom:10px">${i+1}. ${escapeHTML(q)}</div><div style="display:flex;gap:18px;flex-wrap:wrap">${['1 Very Poor','2 Poor','3 Fair','4 Good','5 Excellent'].map(v=>`<label style="font-size:12px;color:#596273"><input type="radio" disabled> ${v}</label>`).join('')}</div></div>`).join('');
    return `<div class="lesson-content"><div class="lesson-number">COURSE EVALUATION</div><h2>Course Evaluation</h2><p style="font-size:13px;color:#68758a;line-height:1.7">Your feedback is important to us. This evaluation helps Andromeda ESHS Academy assess the effectiveness of the training and continuously improve the learning experience. Please answer honestly based on your experience.</p><div style="margin:18px 0;padding:14px;border-radius:12px;background:#f8fafc;font-size:13px;color:#68758a">Rating scale: 1 Very Poor · 2 Poor · 3 Fair · 4 Good · 5 Excellent</div>${rows}<div style="margin-top:18px;padding-top:10px;border-top:1px solid #edf0f5"><h3 style="color:#071d49">Learning and Application</h3><p style="font-size:13px;color:#8991a2">Rate each statement from 1–5 using the scale above.</p><label style="display:block;font-size:13px;font-weight:600;margin:14px 0 6px">18. What was the most valuable thing you learned from this course?</label><textarea disabled rows="3" style="width:100%;padding:11px;border:1px solid #dfe4ec;border-radius:9px;font:inherit;font-size:13px"></textarea><label style="display:block;font-size:13px;font-weight:600;margin:14px 0 6px">19. What aspect of the course could be improved?</label><textarea disabled rows="3" style="width:100%;padding:11px;border:1px solid #dfe4ec;border-radius:9px;font:inherit;font-size:13px"></textarea><label style="display:block;font-size:13px;font-weight:600;margin:14px 0 6px">20. What additional topics would you like Andromeda ESHS Academy to offer?</label><textarea disabled rows="3" style="width:100%;padding:11px;border:1px solid #dfe4ec;border-radius:9px;font:inherit;font-size:13px"></textarea></div><div style="margin-top:20px"><button type="button" class="course-button" disabled>Submit Course Evaluation</button></div></div>`;
}

function adminPreviewCertificateHTML() {
    return `<div class="lesson-content"><div class="lesson-number">CERTIFICATE PACKAGE</div><h2>Certificate Package</h2><div class="lesson-placeholder"><div style="font-size:52px;margin-bottom:15px">🏆</div><h3>Certificate Not Yet Available</h3><p>Please complete and pass the Final Assessment first.</p><p>After the final assessment and course evaluation are completed, the Academy administrator can issue the official certificate.</p><div style="margin-top:20px;padding:15px;border-radius:10px;background:#f8f9fa"><strong>Certificate status:</strong> Pending administrator issuance</div></div></div>`;
}

async function loadAdminPreviewLearningStyles() {
    if (document.getElementById('andromedaAdminLearningPreviewStyles')) return;
    try {
        const response = await fetch('../portal/learning.html', { cache: 'no-store' });
        if (!response.ok) throw new Error('Learning preview stylesheet could not be loaded.');
        const html = await response.text();
        const match = html.match(/<style>([\s\S]*?)<\/style>/i);
        if (!match) throw new Error('Learning preview stylesheet is missing.');
        const style = document.createElement('style');
        style.id = 'andromedaAdminLearningPreviewStyles';
        style.textContent = match[1];
        document.head.appendChild(style);
    } catch (e) {
        console.warn('Admin learning preview style load warning:', e);
    }
}

function previewShell(title, bodyHTML){
    return `<div style="background:#f5f7fb;min-height:100%;padding:18px"><div style="max-width:1320px;margin:0 auto"><div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:12px"><button type="button" id="previewBackBtn" class="admin-preview-back">← Back to Course Manager</button><div class="admin-preview-chip">STUDENT PORTAL PREVIEW</div></div><div style="background:#fff;border:1px solid #e3e8ef;border-radius:18px;overflow:hidden;box-shadow:0 18px 50px rgba(7,29,73,.08)">${bodyHTML}</div></div></div>`;
}

function showPreviewHTML(title, bodyHTML, backFn){
    if(!managementModal) return;
    managementModal.classList.add('preview-mode');
    const body=managementModal.querySelector('.management-modal-body');
    body.innerHTML=previewShell(title,bodyHTML);
    document.getElementById('previewBackBtn')?.addEventListener('click',()=>{managementModal.classList.remove('preview-mode');backFn?.();});
}

async function previewCourseForAdmin(courseId){
    await ensureManagementModal();
    await loadAdminPreviewLearningStyles();
    managementModal.classList.add('show','preview-mode');
    const body=managementModal.querySelector('.management-modal-body');
    body.innerHTML='<div style="padding:45px;text-align:center;color:#8991a2"><div class="loading-spinner" style="margin:0 auto 12px"></div>Preparing the complete student journey preview…</div>';
    try {
        const courseResult = await supabase.from('courses').select('*').eq('id',courseId).single();
        if(courseResult.error) throw courseResult.error;
        const course = courseResult.data;
        const modulesResult = await supabase.from('course_modules').select('*').eq('course_id',courseId).order('module_number',{ascending:true});
        if(modulesResult.error) throw modulesResult.error;
        const modules = modulesResult.data || [];
        const moduleIds = modules.map(m=>m.id).filter(Boolean);
        const [videosResult, docsResult, assessmentsResult, finalResult] = await Promise.all([
            moduleIds.length ? supabase.from('module_videos').select('id,module_id,title,youtube_url,created_at').in('module_id',moduleIds).order('created_at',{ascending:true}) : Promise.resolve({data:[],error:null}),
            moduleIds.length ? supabase.from('module_documents').select('id,module_id,name,file_url,created_at').in('module_id',moduleIds).order('created_at',{ascending:true}) : Promise.resolve({data:[],error:null}),
            moduleIds.length ? supabase.from('assessments').select('id,course_id,module_id,title,description,assessment_type,total_questions,pass_mark').eq('course_id',courseId).order('created_at',{ascending:true}) : Promise.resolve({data:[],error:null}),
            supabase.from('assessments').select('id,course_id,module_id,title,description,assessment_type,total_questions,pass_mark').eq('course_id',courseId).eq('assessment_type','final').is('module_id',null).order('created_at',{ascending:false}).limit(1).maybeSingle()
        ]);
        if(videosResult.error) throw videosResult.error;
        if(docsResult.error) throw docsResult.error;
        if(assessmentsResult.error) throw assessmentsResult.error;
        if(finalResult.error) throw finalResult.error;
        const videos = videosResult.data || [], docs = docsResult.data || [], assessments = assessmentsResult.data || [];
        const finalAssessment = finalResult.data || assessments.find(a=>a.assessment_type==='final' && !a.module_id) || null;
        const quizAssessments = assessments.filter(a=>a.assessment_type==='quiz' && a.module_id);
        const moduleQuestions = {};
        for (const module of modules) {
            const quiz = quizAssessments.find(a=>a.module_id===module.id);
            if (quiz) {
                const qr=await supabase.from('module_questions').select('id,module_id,question_number,question_text,option_a,option_b,option_c,option_d,correct_answer').eq('module_id',module.id).order('question_number',{ascending:true});
                if(qr.error) throw qr.error;
                moduleQuestions[module.id]=qr.data||[];
            } else moduleQuestions[module.id]=[];
        }
        let finalQuestions=[];
        if(finalAssessment){
            const qr=await supabase.from('questions').select('id,assessment_id,question_text,option_a,option_b,option_c,option_d,correct_answer,marks,question_order').eq('assessment_id',finalAssessment.id).order('question_order',{ascending:true});
            if(qr.error) throw qr.error;
            finalQuestions=qr.data||[];
        }
        const videosByModule=new Map(), docsByModule=new Map();
        videos.forEach(v=>{if(!videosByModule.has(v.module_id))videosByModule.set(v.module_id,[]);videosByModule.get(v.module_id).push(v);});
        docs.forEach(d=>{if(!docsByModule.has(d.module_id))docsByModule.set(d.module_id,[]);docsByModule.get(d.module_id).push(d);});

        const navItems = [
            {id:'introduction',label:'Course Introduction'},
            {id:'how-to-use',label:'How to Use This Course'},
            ...modules.map(m=>({id:`module-${m.id}`,label:`Module ${m.module_number || ''}${m.title ? ' — '+m.title : ''}`})),
            {id:'final-assessment',label:'Final Assessment'},
            {id:'evaluation',label:'Course Evaluation'},
            {id:'certificate',label:'Certificate Package'}
        ];
        const navHTML=navItems.map((n,i)=>`<button class="learning-nav-item ${i===0?'active':''}" type="button" data-preview-section="${escapeHTML(n.id)}">${escapeHTML(n.label)}</button>`).join('');
        const overview = `<section class="admin-course-overview-preview"><div class="course-top"><div><div style="font-size:13px;letter-spacing:.18em;color:#9b7b17;font-weight:900">LEARNING PROGRAMME</div><div style="font:700 23px 'Playfair Display',serif;color:var(--navy);margin-top:3px">Course Overview</div></div><button type="button" class="course-back" id="previewOverviewBack">← Back to Dashboard</button></div><div class="course-hero"><div class="course-cover-wrap">${course.cover_url?`<img src="${escapeHTML(course.cover_url)}" alt="${escapeHTML(course.title||'Course cover')}">`:`<div class="course-cover-fallback"><div style="font-size:64px">📚</div></div>`}</div><div class="course-hero-content"><div class="course-category">${escapeHTML(course.category||'Professional Development')}</div><h1>${escapeHTML(course.title||'Untitled Course')}</h1><p>${escapeHTML(course.description||'Continue your professional learning journey with this course.')}</p><div class="course-status">${course.is_free?'FREE ACCESS':'APPROVED ACCESS'}</div><div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:14px;font-size:12px;color:#68758a">${course.level?`<span style="padding:5px 8px;background:#f6f8fb;border-radius:999px">Level: ${escapeHTML(course.level)}</span>`:''}${course.duration?`<span style="padding:5px 8px;background:#f6f8fb;border-radius:999px">Duration: ${escapeHTML(course.duration)}</span>`:''}</div></div></div><div class="course-navigation"><span style="font-size:13px;color:var(--muted)">${course.is_free?'This free programme is open to registered Academy learners.':'Your access has been verified for this programme.'}</span></div><section class="course-introduction"><h2>Course Introduction</h2><p>Welcome to your professional learning programme. Your modules, learning materials, videos, quizzes and assessments are delivered through the Academy learning environment.</p><button type="button" class="course-button" id="enterLearningPreview">Enter Learning Programme →</button></section></section>`;
        const learning = `<section id="adminLearningPreview" style="display:none"><header class="learning-header"><div class="learning-header-inner"><div class="learning-brand"><div class="learning-logo"><img alt="ANDROMEDA ESHS Academy" src="../logos/academy-logo.png" onerror="this.style.display='none';this.parentElement.textContent='📚';"></div><div><h1>${escapeHTML(course.title||'Course')}</h1><div class="learning-category">${escapeHTML(course.category||'Professional Development')}</div></div></div><button class="header-button" id="previewBackToOverview" type="button">← Dashboard</button></div><div class="learning-progress-container"><div class="learning-progress-top"><span>Course Preview</span><span>0%</span></div><div class="learning-progress"><div style="width:0%"></div></div></div></header><div class="learning-layout"><aside class="learning-sidebar"><div class="sidebar-heading"><div class="sidebar-heading-icon">📖</div><div><h3>Course Contents</h3><span>Explore the full learning path</span></div></div><div class="learning-nav">${navHTML}</div></aside><main class="lesson-area" id="adminPreviewLessonArea"></main></div></section>`;
        body.innerHTML=previewShell(course.title,overview+learning);
        body.querySelector('#previewBackBtn')?.addEventListener('click',()=>{managementModal.classList.remove('preview-mode');openCourseManager(courseId);});
        const overviewBack=body.querySelector('#previewOverviewBack');
        const enter=body.querySelector('#enterLearningPreview');
        const learningWrap=body.querySelector('#adminLearningPreview');
        const overviewWrap=body.querySelector('.admin-course-overview-preview');
        const lessonArea=body.querySelector('#adminPreviewLessonArea');
        const sectionMap=new Map();
        sectionMap.set('introduction',()=>`<div class="lesson-content"><div class="lesson-number">COURSE INTRODUCTION</div><h2>Welcome to ${escapeHTML(course.title||'This Course')}</h2><p>${escapeHTML(course.description||'Welcome to the ANDROMEDA ESHS Academy learning platform.')}</p><div class="lesson-placeholder"><h3>📚 About This Course</h3><p>Welcome to your learning journey with ANDROMEDA ESHS Academy. This course is designed to provide structured learning, practical knowledge and assessment activities.</p></div><div class="lesson-placeholder"><h3>🎯 Your Learning Journey</h3><p>Complete each section in order. Study the learning materials, use the available resources, complete module quizzes and proceed to the final assessment.</p></div></div>`);
        sectionMap.set('how-to-use',()=>`<div class="lesson-content"><div class="lesson-number">COURSE GUIDE</div><h2>How to Use This Course</h2><p>Follow the learning path below to get the most from your course.</p><div class="lesson-placeholder"><h3>1. Follow the Course Order</h3><p>Begin with the course introduction and continue through each module in the order provided.</p></div><div class="lesson-placeholder"><h3>2. Study Each Module</h3><p>Read the module content carefully. Use available videos and documents to improve your understanding.</p></div><div class="lesson-placeholder"><h3>3. Complete Module Quizzes</h3><p>Complete the quiz attached to each module. You must achieve the required pass mark before the module quiz is considered passed.</p></div><div class="lesson-placeholder"><h3>4. Complete the Final Assessment</h3><p>After studying the course and completing the required activities, proceed to the final assessment.</p></div></div>`);
        modules.forEach(module=>{
            sectionMap.set(`module-${module.id}`,()=>{
                const resourcesV=videosByModule.get(module.id)||[], resourcesD=docsByModule.get(module.id)||[];
                const resourceVideos=resourcesV.length?`<div class="lesson-placeholder"><h3>🎥 Video Lessons</h3><div>${resourcesV.map(adminPreviewVideoHTML).join('')}</div></div>`:'';
                const resourceDocs=resourcesD.length?`<div class="lesson-placeholder"><h3>📄 Learning Documents</h3><div class="resource-grid">${resourcesD.map(d=>`<a class="resource-card" href="${escapeHTML(d.file_url||'#')}" target="_blank" rel="noopener noreferrer"><div class="resource-icon">📄</div><div class="resource-info"><div class="resource-title">${escapeHTML(d.name||'Learning Document')}</div><div class="resource-type">Open document</div></div></a>`).join('')}</div></div>`:'';
                const resourcesFallback=(!resourcesV.length&&!resourcesD.length)?`<div class="lesson-placeholder"><h3>📌 Additional Resources</h3><p>Videos and supporting documents for this module can be added from the Academy administration system.</p></div>`:'';
                const quiz=quizAssessments.find(a=>a.module_id===module.id);
                return `<div class="lesson-content"><div class="lesson-number">MODULE ${escapeHTML(module.module_number||'')}</div><h2>${escapeHTML(module.title||`Module ${module.module_number||''}`)}</h2><div class="lesson-placeholder"><h3>📖 Module Content</h3>${(()=>{const x=cleanAdminContentForPreview(module.content);return `<div class="andromeda-content-theme theme-${x.theme}">${x.html||'<p>Course content will be added soon.</p>'}</div>`})()}</div>${resourceVideos}${resourceDocs}${resourcesFallback}<div class="lesson-placeholder">${adminPreviewQuizHTML(quiz,moduleQuestions[module.id]||[],false)}</div><div class="lesson-placeholder"><h3>📌 Module Completion</h3><p>Complete the module content and pass the module quiz to complete this module.</p></div></div>`;
            });
        });
        sectionMap.set('final-assessment',()=>`<div class="lesson-content"><div class="lesson-number">FINAL ASSESSMENT</div><h2>${escapeHTML(finalAssessment?.title||'Final Assessment')}</h2>${finalAssessment?`<div class="lesson-placeholder quiz-wrapper quiz-theme-${(String(finalAssessment.description||'').match(/^\[\[ANDROMEDA_QUIZ_THEME:(classic|modern|soft|focus|academic|minimal)\]\]/i)?.[1]||'classic').toLowerCase()}">${String(finalAssessment.description||'').replace(/^\[\[ANDROMEDA_QUIZ_THEME:(?:classic|modern|soft|focus|academic|minimal)\]\]\s*/i,'').trim()?`<p>${escapeHTML(String(finalAssessment.description||'').replace(/^\[\[ANDROMEDA_QUIZ_THEME:(?:classic|modern|soft|focus|academic|minimal)\]\]\s*/i,'').trim())}</p>`:''}<p>Assessment questions: <strong>${finalQuestions.length}</strong></p><p>Pass mark: <strong>${Number(finalAssessment.pass_mark||60)}%</strong></p></div><div>${adminPreviewQuizHTML(finalAssessment,finalQuestions,true)}</div>`:`<div class="lesson-placeholder"><h3>🎯 Assessment Coming Soon</h3><p>The final assessment has not yet been made available by the academy administrator.</p></div>`}</div>`);
        sectionMap.set('evaluation',()=>adminPreviewEvaluationHTML());
        sectionMap.set('certificate',()=>adminPreviewCertificateHTML());
        function initializeAdminPreviewContentPager(){
            const root=lessonArea.querySelector('.andromeda-content-theme');
            if(!root || root.dataset.adminPagerReady==='1') return;
            const nodes=[...root.childNodes].filter(n=>!(n.nodeType===Node.TEXT_NODE&&!n.textContent.trim()));
            if(nodes.length<5) return;
            const targetSize=Math.max(3,Math.ceil(nodes.length/3));
            const groups=[]; let current=[];
            nodes.forEach(node=>{current.push(node.cloneNode(true));if(current.length>=targetSize&&groups.length<2){groups.push(current);current=[];}});
            if(current.length) groups.push(current);
            if(groups.length<2) return;
            root.innerHTML=''; root.dataset.adminPagerReady='1'; root.classList.add('learning-content-prose');
            const pages=document.createElement('div'); pages.className='learning-content-pages';
            groups.forEach((group,index)=>{const page=document.createElement('section');page.className='learning-content-page';page.hidden=index!==0;group.forEach(node=>page.appendChild(node));pages.appendChild(page);});
            const controls=document.createElement('div'); controls.className='learning-page-controls';
            controls.innerHTML='<button type="button" class="learning-page-prev" disabled>← Previous</button><span class="learning-page-count">Page 1 of '+groups.length+'</span><button type="button" class="learning-page-next">Next page →</button>';
            root.append(pages,controls); let active=0;
            const show=next=>{active=Math.max(0,Math.min(groups.length-1,next));pages.querySelectorAll('.learning-content-page').forEach((page,index)=>page.hidden=index!==active);controls.querySelector('.learning-page-prev').disabled=active===0;controls.querySelector('.learning-page-next').disabled=active===groups.length-1;controls.querySelector('.learning-page-count').textContent=`Page ${active+1} of ${groups.length}`;};
            controls.querySelector('.learning-page-prev').addEventListener('click',()=>show(active-1));
            controls.querySelector('.learning-page-next').addEventListener('click',()=>show(active+1));
        }
        function showPreviewSection(id){
            const renderer=sectionMap.get(id)||sectionMap.get('introduction');
            lessonArea.innerHTML=renderer();
            if(String(id).startsWith('module-')) initializeAdminPreviewContentPager();
            body.querySelectorAll('.learning-nav-item').forEach(b=>b.classList.toggle('active',b.dataset.previewSection===id));
            lessonArea.scrollIntoView({behavior:'smooth',block:'start'});
        }
        body.querySelectorAll('.learning-nav-item').forEach(btn=>btn.addEventListener('click',()=>showPreviewSection(btn.dataset.previewSection)));
        overviewBack?.addEventListener('click',()=>{managementModal.classList.remove('preview-mode');openCourseManager(courseId);});
        enter?.addEventListener('click',()=>{overviewWrap.style.display='none';learningWrap.style.display='block';showPreviewSection('introduction');});
        body.querySelector('#previewBackToOverview')?.addEventListener('click',()=>{learningWrap.style.display='none';overviewWrap.style.display='block';body.querySelector('#previewBackBtn')?.scrollIntoView({behavior:'smooth',block:'start'});});
        showPreviewSection('introduction');
    } catch(e) {
        body.innerHTML=`<div style="padding:35px;color:#b13f3f"><button type="button" class="admin-preview-back" id="previewBackBtn">← Back to Course Manager</button><h2 style="color:#071D49;margin-top:18px">Unable to prepare complete course preview</h2><p style="margin-top:8px">${escapeHTML(e.message||e)}</p></div>`;
        body.querySelector('#previewBackBtn')?.addEventListener('click',()=>{managementModal.classList.remove('preview-mode');openCourseManager(courseId);});
    }
}

async function previewModuleForAdmin(moduleId){
    await ensureManagementModal(); managementModal.classList.add('show');
    try{
        const mr=await supabase.from('course_modules').select('id,title,module_number,content,course_id').eq('id',moduleId).single(); if(mr.error) throw mr.error;
        const module=mr.data;
        await previewCourseForAdmin(module.course_id);
        const button=managementModal.querySelector(`[data-preview-section="module-${CSS.escape(moduleId)}"]`);
        if(button){button.click();}
    }catch(e){showPreviewHTML('Preview Error',`<div style="color:#b13f3f">${escapeHTML(e.message||e)}</div>`,async()=>{const mr=await supabase.from('course_modules').select('course_id').eq('id',moduleId).maybeSingle();if(mr.data?.course_id) await openCourseManager(mr.data.course_id);else managementModal.classList.remove('preview-mode');});}
}

async function previewQuizForAdmin(moduleId){
    await ensureManagementModal();
    await loadAdminPreviewLearningStyles();
    managementModal.classList.add('show','preview-mode');
    try {
        const mr=await supabase.from('course_modules').select('id,title,module_number,course_id').eq('id',moduleId).single();
        if(mr.error) throw mr.error;
        const module=mr.data;
        const ar=await supabase.from('assessments').select('id,course_id,module_id,title,description,assessment_type,total_questions,pass_mark,created_at').eq('module_id',moduleId).eq('assessment_type','quiz').order('created_at',{ascending:false}).limit(1).maybeSingle();
        if(ar.error) throw ar.error;
        const quiz=ar.data;
        let questions=[];
        if(quiz){const qr=await supabase.from('module_questions').select('id,module_id,question_number,question_text,option_a,option_b,option_c,option_d,correct_answer').eq('module_id',moduleId).order('question_number',{ascending:true});if(qr.error) throw qr.error;questions=qr.data||[];}
        const html=`<section style="padding:clamp(18px,4vw,36px);max-width:980px;margin:auto"><div style="font-size:12px;letter-spacing:.14em;font-weight:800;color:#9b7b17">MODULE ${escapeHTML(module.module_number||'')}</div><h2 style="margin:8px 0 18px;color:#071D49">${escapeHTML(module.title||'Module Quiz')} — Quiz Preview</h2>${adminPreviewQuizHTML(quiz,questions,false)}</section>`;
        showPreviewHTML('Quiz Preview',html,()=>openCourseManager(module.course_id));
        await loadAdminPreviewLearningStyles();
    } catch(e){showPreviewHTML('Quiz Preview',`<div style="padding:24px;color:#b13f3f">${escapeHTML(e.message||e)}</div>`,()=>openCourseManager(module?.course_id));}
}

async function previewFinalAssessmentForAdmin(courseId){
    await ensureManagementModal();
    await loadAdminPreviewLearningStyles();
    managementModal.classList.add('show','preview-mode');
    try {
        const ar=await supabase.from('assessments').select('id,course_id,module_id,title,description,assessment_type,total_questions,pass_mark,created_at').eq('course_id',courseId).eq('assessment_type','final').is('module_id',null).order('created_at',{ascending:false}).limit(1).maybeSingle();
        if(ar.error) throw ar.error;
        const assessment=ar.data;
        let questions=[];
        if(assessment){const qr=await supabase.from('questions').select('id,assessment_id,question_text,option_a,option_b,option_c,option_d,correct_answer,marks,question_order').eq('assessment_id',assessment.id).order('question_order',{ascending:true});if(qr.error) throw qr.error;questions=qr.data||[];}
        const html=`<section style="padding:clamp(18px,4vw,36px);max-width:980px;margin:auto"><div style="font-size:12px;letter-spacing:.14em;font-weight:800;color:#9b7b17">FINAL ASSESSMENT</div><h2 style="margin:8px 0 18px;color:#071D49">Assessment Preview</h2>${adminPreviewQuizHTML(assessment,questions,true)}</section>`;
        showPreviewHTML('Final Assessment Preview',html,()=>openCourseManager(courseId));
    } catch(e){showPreviewHTML('Final Assessment Preview',`<div style="padding:24px;color:#b13f3f">${escapeHTML(e.message||e)}</div>`,()=>openCourseManager(courseId));}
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
                        font-size:13px;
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
                    font-size:13px;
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
                        font-size:13px;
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
                        font-size:13px;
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
                        font-size:13px;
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
                                font-size:13px;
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

    // Replace the legacy plain textarea with the same rich editor used by
    // the managed-course module editor, so newly-created modules get identical
    // formatting, tables, images, themes and rich-paste support.
    const legacyContentField = moduleBox.querySelector(".module-content");
    const richHost = legacyContentField?.parentElement;
    if (legacyContentField && richHost) {
        legacyContentField.style.display = "none";
        const editor = createRichContentEditor({ id:`newModuleContent-${moduleCount}`, courseId:editingCourseId || "new-course", theme:"classic" });
        editor.classList.add("module-rich-editor");
        richHost.appendChild(editor);
        moduleBox._andromedaRichEditor = editor;
    }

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
                    font-size:13px;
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
                grid-template-columns:minmax(0,1fr);
                gap:10px;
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

// Free/Paid course intelligence: payment and certificate fields are only
// relevant to paid courses. The administrator can switch the course type
// before saving, and the stored is_free flag controls the student flow.
function syncCourseTypeFields() {
    const freeToggle = document.getElementById("courseIsFree");
    if (!freeToggle) return;
    const isFree = !!freeToggle.checked;
    ["coursePrice","courseAcademyCode","courseConsultCode","certificateAcademyTemplate","certificateConsultTemplate"].forEach(id => {
        const el = document.getElementById(id);
        if (!el) return;
        if (id === "coursePrice") {
            el.disabled = isFree;
            if (isFree) el.value = "";
        }
    });
}

document.getElementById("courseIsFree")?.addEventListener("change", syncCourseTypeFields);
syncCourseTypeFields();


async function validateCertificateTemplateFile(file) {
    if (!file) return;
    const type = String(file.type || '').toLowerCase();
    const name = String(file.name || '').toLowerCase();
    const valid = type === 'image/png' || type === 'image/jpeg' || /\.(png|jpe?g)$/.test(name);
    if (!valid) {
        throw new Error('Certificate templates must be PNG, JPG, or JPEG image files. Please export the course template as an image before uploading.');
    }
}

async function analyzeCertificateTemplate(file){
    try {
        const { analyzeCertificateTemplate: analyzeTemplateIntelligence } = await getCertificateRenderer();
        const result = await analyzeTemplateIntelligence(file, {
            useOcr: true,
            onProgress: m => {
                if (m?.status === "recognizing text") console.log("Certificate template OCR:", Math.round((m.progress || 0) * 100) + "%");
            }
        });
        if (!result) return null;
        return {
            x: result.qr?.x, y: result.qr?.y, size: result.qr?.size,
            nameX: result.name?.x, nameY: result.name?.y, nameWidth: result.name?.width, nameFont: result.name?.font,
            courseX: result.course?.x, courseY: result.course?.y, courseWidth: result.course?.width, courseHeight: result.course?.height, courseMask: result.course?.mask,
            codeX: result.code?.x, codeY: result.code?.y,
            numberValueX: result.number?.x, numberY: result.number?.y,
            dateValueX: result.date?.x, dateY: result.date?.y,
            source: result.analysis_source
        };
    } catch(e) {
        console.warn("Certificate template analysis skipped:", e);
        return null;
    }
}

async function uploadAndAnalyzeCertificateTemplate(file, slotLabel) {
    if (!file) return null;
    await validateCertificateTemplateFile(file);
    if (file.size > 20 * 1024 * 1024) throw new Error(`${slotLabel} certificate template must be 20 MB or smaller.`);
    const safeName = `${Date.now()}-${slotLabel.toLowerCase()}-${file.name.replace(/[^a-zA-Z0-9._-]/g,"_")}`;
    const up = await supabase.storage.from("certificate-templates").upload(`courses/${safeName}`, file, { upsert: true, contentType: file.type });
    if (up.error) throw up.error;
    const url = supabase.storage.from("certificate-templates").getPublicUrl(`courses/${safeName}`).data.publicUrl;
    const analysis = await analyzeCertificateTemplate(file);
    return {
        url,
        type: file.type || null,
        qrX: analysis?.qr?.x ?? 15.3,
        qrY: analysis?.qr?.y ?? 70.4,
        qrSize: analysis?.qr?.size ?? 9.79,
        nameX: analysis?.name?.x ?? 50,
        nameY: analysis?.name?.y ?? 53,
        nameWidth: analysis?.name?.width ?? 48,
        nameFont: analysis?.name?.font ?? 44,
        numberValueX: analysis?.number?.x ?? 81,
        numberY: analysis?.number?.y ?? 80.4,
        numberMaxWidth: analysis?.number?.maxWidth ?? null,
        dateValueX: analysis?.date?.x ?? 80,
        dateY: analysis?.date?.y ?? 83.7,
        dateMaxWidth: analysis?.date?.maxWidth ?? null,
        layoutVersion: 2
    };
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
    const isFree = !!document.getElementById("courseIsFree")?.checked;
    const isActive = document.getElementById("courseIsActive")?.checked !== false;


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
        const academyTemplateFile = document.getElementById("certificateAcademyTemplate")?.files?.[0];
        const consultTemplateFile = document.getElementById("certificateConsultTemplate")?.files?.[0];
        const academyTemplate = await uploadAndAnalyzeCertificateTemplate(academyTemplateFile, "academy");
        const consultTemplate = await uploadAndAnalyzeCertificateTemplate(consultTemplateFile, "consult");
        const certificateTemplates = { academy: academyTemplate, consult: consultTemplate };
        const certificateQr = academyTemplate || null;
        let courseCoverUrl = document.getElementById("courseCoverUrl")?.value?.trim() || null;
        const courseCoverFile = document.getElementById("courseCoverFile")?.files?.[0];
        if(courseCoverFile){
            if(courseCoverFile.size>5*1024*1024) throw new Error("Course cover image must be 5 MB or smaller.");
            if(!courseCoverFile.type.startsWith("image/")) throw new Error("Course cover must be an image file.");
            const safe=courseCoverFile.name.replace(/[^a-zA-Z0-9._-]/g,"_");
            const path=`new-course/cover/${Date.now()}-${safe}`;
            const up=await supabase.storage.from("module-documents").upload(path,courseCoverFile,{upsert:false,contentType:courseCoverFile.type});
            if(up.error) throw up.error;
            courseCoverUrl=supabase.storage.from("module-documents").getPublicUrl(path).data.publicUrl;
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
                        isFree ? null : (price > 0 ? price : null),

                    is_free:
                        isFree,

                    is_active:
                        isActive,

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
                    cover_url: courseCoverUrl,

                    status:
                        "published",

                    certificate_template_url: academyTemplate?.url || null,
                    certificate_template_type: academyTemplate?.type || null,
                    certificate_templates: certificateTemplates,
                    certificate_qr_x: certificateQr?.qrX ?? 15.3,
                    certificate_qr_y: certificateQr?.qrY ?? 70.4,
                    certificate_qr_size: certificateQr?.qrSize ?? 9.79,
                    certificate_name_x: certificateQr?.nameX ?? 50,
                    certificate_name_y: certificateQr?.nameY ?? 53.0,
                    certificate_name_font_size: certificateQr?.nameFont ?? 44,
                    certificate_number_x: certificateQr?.numberX ?? 70,
                    certificate_number_y: certificateQr?.numberY ?? 80.4,
                    certificate_date_x: certificateQr?.dateX ?? 70,
                    certificate_date_y: certificateQr?.dateY ?? 83.7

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


    const richEditor = moduleElement._andromedaRichEditor;
    const richValue = richEditor ? getRichEditorValue(richEditor) : null;
    const content = richValue
        ? contentWithTheme(richValue.html, richValue.theme)
        : (moduleElement.querySelector(".module-content")?.value.trim() || "");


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
    managementModal.classList.remove("preview-mode");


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

// Re-add the persistent X if any later code removes/replaces modal children.
const adminModalObserver = new MutationObserver(() => {
    const modal = document.getElementById("courseManagementModal");
    if (modal) ensureUniversalManagementClose(modal);
});
adminModalObserver.observe(document.body, {childList:true, subtree:true});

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
    ensureUniversalManagementClose(modal);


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

    const templates = course.certificate_templates || {};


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
                            font-size:13px;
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
                            font-size:13px;
                        "
                    >
                        ${modules.length}
                        module${modules.length === 1 ? "" : "s"}
                    </p>

                </div>


                <div style="display:flex;gap:7px;flex-wrap:wrap;justify-content:flex-end">
                <button type="button" id="editManagedCourse" style="border:1px solid #d4af37;background:#fffaf0;color:#071D49;padding:10px 14px;border-radius:8px;cursor:pointer;font-size:13px;font-weight:600">Edit Course Details</button>
                <button type="button" id="editFinalAssessment" style="border:1px solid #dfe4ec;background:#fff;color:#071D49;padding:10px 14px;border-radius:8px;cursor:pointer;font-size:13px;font-weight:700">✎ Edit Final Assessment</button>
                <button type="button" id="previewFinalAssessment" style="border:1px solid #d4af37;background:#fffaf0;color:#7d6415;padding:10px 14px;border-radius:8px;cursor:pointer;font-size:13px;font-weight:700">👁 Final Assessment Preview</button>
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
                        font-size:13px;
                        font-weight:600;
                    "
                >

                    + Add Module

                </button>
                </div>

            </div>


            <div style="margin:0 0 22px;padding:15px;border:1px solid #e7ebf2;border-radius:12px;background:#fbfcfe">
                <div style="font-size:12px;font-weight:800;letter-spacing:.08em;color:#D4AF37;text-transform:uppercase;margin-bottom:10px">Certificate Templates</div>
                <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px">
                    <div id="managedAcademyTemplateCard" style="padding:11px;border:1px solid #e5e9f0;border-radius:9px;background:#fff">
                        <strong style="font-size:13px;color:#071D49">Academy (AEA)</strong>
                        <div style="font-size:12px;color:#8991a2;margin-top:5px">${templates?.academy?.url || course.certificate_template_url ? `<a href="${escapeHTML(templates?.academy?.url || course.certificate_template_url)}" target="_blank" rel="noopener">View uploaded template</a>` : "No template uploaded"}</div>
                        ${(templates?.academy?.url || course.certificate_template_url) ? `<button type="button" id="managedDeleteAcademyTemplate" style="margin-top:8px;border:0;background:#f8eaea;color:#b13f3f;padding:7px 10px;border-radius:7px;font-size:12px;font-weight:700;cursor:pointer">🗑 Delete Template</button>` : ""}
                    </div>
                    <div id="managedConsultTemplateCard" style="padding:11px;border:1px solid #e5e9f0;border-radius:9px;background:#fff">
                        <strong style="font-size:13px;color:#071D49">Consult (AEC)</strong>
                        <div style="font-size:12px;color:#8991a2;margin-top:5px">${templates?.consult?.url ? `<a href="${escapeHTML(templates.consult.url)}" target="_blank" rel="noopener">View uploaded template</a>` : "No template uploaded"}</div>
                        ${templates?.consult?.url ? `<button type="button" id="managedDeleteConsultTemplate" style="margin-top:8px;border:0;background:#f8eaea;color:#b13f3f;padding:7px 10px;border-radius:7px;font-size:12px;font-weight:700;cursor:pointer">🗑 Delete Template</button>` : ""}
                    </div>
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
                                font-size:13px;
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
    document.getElementById("editFinalAssessment")?.addEventListener("click",()=>openFinalAssessmentEditor(course.id));
    document.getElementById("previewFinalAssessment")?.addEventListener("click",()=>previewFinalAssessmentForAdmin(course.id));
    document.getElementById("managedDeleteAcademyTemplate")?.addEventListener("click",async()=>{
        const btn=document.getElementById("managedDeleteAcademyTemplate");
        try { btn.disabled=true; btn.textContent="Deleting…"; if(await deleteCourseCertificateTemplate(course,"academy")){ await openCourseManager(course.id); } }
        catch(e){ alert("Academy template could not be deleted.\n\n"+(e.message||e)); btn.disabled=false; btn.textContent="🗑 Delete Template"; }
    });
    document.getElementById("managedDeleteConsultTemplate")?.addEventListener("click",async()=>{
        const btn=document.getElementById("managedDeleteConsultTemplate");
        try { btn.disabled=true; btn.textContent="Deleting…"; if(await deleteCourseCertificateTemplate(course,"consult")){ await openCourseManager(course.id); } }
        catch(e){ alert("Consult template could not be deleted.\n\n"+(e.message||e)); btn.disabled=false; btn.textContent="🗑 Delete Template"; }
    });
    document.getElementById("openManagedAssessment")?.addEventListener("click",()=>openFinalAssessmentEditor(course.id));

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

function certificateTemplateStoragePath(url) {
    if (!url) return null;
    const marker = "/storage/v1/object/public/certificate-templates/";
    const idx = String(url).indexOf(marker);
    if (idx < 0) return null;
    return decodeURIComponent(String(url).slice(idx + marker.length));
}

async function deleteCourseCertificateTemplate(course, type) {
    const slot = type === "consult" ? "consult" : "academy";
    const templates = course.certificate_templates || {};
    const current = templates[slot] || (slot === "academy" && course.certificate_template_url ? { url: course.certificate_template_url } : null);
    if (!current?.url) throw new Error(`No ${slot === "consult" ? "Consult" : "Academy"} certificate template is currently uploaded.`);
    if (!confirm(`Delete the ${slot === "consult" ? "Consult" : "Academy"} certificate template from this course?\n\nCertificates cannot be issued for this type until a new template is uploaded.`)) return false;
    const path = certificateTemplateStoragePath(current.url);
    if (path) {
        const removed = await supabase.storage.from("certificate-templates").remove([path]);
        if (removed.error) throw removed.error;
    }
    const nextTemplates = { ...(course.certificate_templates || {}) };
    delete nextTemplates[slot];
    delete templates[slot];
    const payload = { certificate_templates: nextTemplates };
    if (slot === "academy") {
        payload.certificate_template_url = null;
        payload.certificate_template_type = null;
        payload.certificate_qr_x = null;
        payload.certificate_qr_y = null;
        payload.certificate_qr_size = null;
        payload.certificate_name_x = null;
        payload.certificate_name_y = null;
        payload.certificate_name_font_size = null;
        payload.certificate_number_x = null;
        payload.certificate_number_y = null;
        payload.certificate_date_x = null;
        payload.certificate_date_y = null;
    }
    const updated = await supabase.from("courses").update(payload).eq("id", course.id);
    if (updated.error) throw updated.error;
    course.certificate_templates = nextTemplates;
    if (slot === "academy") course.certificate_template_url = null;
    return true;
}

function showEditManagedCourse(course) {
    const body=managementModal.querySelector(".management-modal-body");
    const templates=course.certificate_templates||{};
    const academyCurrent=templates.academy?.url || course.certificate_template_url || null;
    const consultCurrent=templates.consult?.url || null;
    body.innerHTML=`<div style="padding:25px"><button type="button" id="backToManagedCourse" style="border:0;background:transparent;color:#071D49;cursor:pointer;font-size:13px;margin-bottom:15px">← Back to Course</button><h2 style="margin:0;font-size:18px">Edit Course Details</h2><p style="color:#8991a2;font-size:13px">Update the course details and maintain separate Academy and Consult certificate templates.</p><div style="display:grid;grid-template-columns:repeat(2,1fr);gap:12px;margin-top:18px"><div class="course-field"><label>Course Title</label><input id="editCourseTitle" value="${escapeHTML(course.title||"")}"></div><div class="course-field"><label>Category</label><input id="editCourseCategory" value="${escapeHTML(course.category||"")}"></div><div class="course-field"><label>Course Level</label><input id="editCourseLevel" value="${escapeHTML(course.level||"")}"></div><div class="course-field"><label>Duration</label><input id="editCourseDuration" value="${escapeHTML(course.duration||"")}"></div><div class="course-field"><label>Course Code</label><input id="editCourseCode" value="${escapeHTML(course.course_code||"")}"></div><div class="course-field"><label>Academy Certificate Code</label><input id="editAcademyCode" value="${escapeHTML(course.academy_code||"")}"></div><div class="course-field"><label>Consult Code</label><input id="editConsultCode" value="${escapeHTML(course.consult_code||"")}"></div><div class="course-field"><label>Course Price (MWK)</label><input id="editCoursePrice" type="number" min="0" value="${escapeHTML(course.price??"")}"></div><div class="course-field full"><label style="display:flex;align-items:center;gap:10px;cursor:pointer"><input id="editCourseIsActive" type="checkbox" ${course.is_active !== false ? "checked" : ""} style="width:18px;height:18px;accent-color:#2E8B57"><span>Course is Active / Available to Students</span></label><small style="font-size:13px;color:#8991a2">Turn this off while the course is still being prepared. Inactive courses remain in Admin but are hidden and inaccessible to students.</small></div><div class="course-field full"><label style="display:flex;align-items:center;gap:10px;cursor:pointer"><input id="editCourseIsFree" type="checkbox" ${course.is_free ? "checked" : ""} style="width:18px;height:18px;accent-color:#2E8B57"><span>Make this a Free Course</span></label><small style="font-size:13px;color:#8991a2">Free courses require no payment or approval and can still issue certificates after successful completion.</small></div><div class="course-field" style="grid-column:1/-1"><label>Academy Certificate Template (PNG, JPG, JPEG)</label><input id="editAcademyTemplate" type="file" accept=".png,.jpg,.jpeg,image/png,image/jpeg"><div id="academyTemplateCurrent" style="margin-top:7px;display:flex;align-items:center;gap:8px;flex-wrap:wrap"><small style="font-size:13px;color:#8991a2">Current: ${academyCurrent?`<a href="${escapeHTML(academyCurrent)}" target="_blank" rel="noopener">View Academy template</a>`:"Not uploaded"}</small>${academyCurrent?`<button type="button" id="deleteAcademyTemplate" style="border:0;background:#f8eaea;color:#b13f3f;padding:6px 10px;border-radius:7px;font-size:12px;font-weight:700;cursor:pointer">Delete Template</button>`:""}</div></div><div class="course-field" style="grid-column:1/-1"><label>Consult Certificate Template (PNG, JPG, JPEG)</label><input id="editConsultTemplate" type="file" accept=".png,.jpg,.jpeg,image/png,image/jpeg"><div id="consultTemplateCurrent" style="margin-top:7px;display:flex;align-items:center;gap:8px;flex-wrap:wrap"><small style="font-size:13px;color:#8991a2">Current: ${consultCurrent?`<a href="${escapeHTML(consultCurrent)}" target="_blank" rel="noopener">View Consult template</a>`:"Not uploaded"}</small>${consultCurrent?`<button type="button" id="deleteConsultTemplate" style="border:0;background:#f8eaea;color:#b13f3f;padding:6px 10px;border-radius:7px;font-size:12px;font-weight:700;cursor:pointer">Delete Template</button>`:""}</div></div><div class="course-field full"><label>Course Cover Page / Cover Image</label><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><input id="editCoverUrl" value="${escapeHTML(course.cover_url||"")}" placeholder="https://..." style="flex:1;min-width:220px"><button type="button" id="clearCourseCover" style="border:0;background:#f8eaea;color:#b13f3f;padding:9px 12px;border-radius:7px;font-size:12px;font-weight:700;cursor:pointer">Remove cover image</button></div><div style="margin-top:8px"><input id="editCoverFile" type="file" accept="image/*"><small style="display:block;font-size:12px;color:#8991a2;margin-top:5px">Optional. Upload a course cover image (maximum 5 MB). Use Remove cover image to clear it without editing the URL manually.</small></div></div><div class="course-field" style="grid-column:1/-1"><label>Course Description</label><textarea id="editCourseDescription" rows="6">${escapeHTML(course.description||"")}</textarea></div></div><div style="margin-top:16px"><button type="button" id="saveManagedCourse" style="border:0;background:#071D49;color:#fff;padding:11px 15px;border-radius:8px;cursor:pointer;font-size:13px;font-weight:700">Save Course Details</button></div></div>`;
    document.getElementById("deleteAcademyTemplate")?.addEventListener("click",async()=>{
        const btn=document.getElementById("deleteAcademyTemplate");
        try{btn.disabled=true;btn.textContent="Deleting…";if(await deleteCourseCertificateTemplate(course,"academy")){document.getElementById("academyTemplateCurrent").innerHTML='<small style="font-size:13px;color:#8991a2">Current: Not uploaded</small>';}}catch(e){alert("Academy template could not be deleted.\n\n"+(e.message||e));btn.disabled=false;btn.textContent="Delete Template";}
    });
    document.getElementById("deleteConsultTemplate")?.addEventListener("click",async()=>{
        const btn=document.getElementById("deleteConsultTemplate");
        try{btn.disabled=true;btn.textContent="Deleting…";if(await deleteCourseCertificateTemplate(course,"consult")){document.getElementById("consultTemplateCurrent").innerHTML='<small style="font-size:13px;color:#8991a2">Current: Not uploaded</small>';}}catch(e){alert("Consult template could not be deleted.\n\n"+(e.message||e));btn.disabled=false;btn.textContent="Delete Template";}
    });
    document.getElementById("backToManagedCourse")?.addEventListener("click",()=>openCourseManager(course.id));
    document.getElementById("clearCourseCover")?.addEventListener("click",()=>{
        const input=document.getElementById("editCoverUrl");
        if(input) input.value="";
        const button=document.getElementById("clearCourseCover");
        if(button){button.textContent="Cover will be removed on save";button.disabled=true;button.style.opacity=".7";}
    });
    document.getElementById("saveManagedCourse")?.addEventListener("click",async()=>{
        const btn=document.getElementById("saveManagedCourse");btn.disabled=true;btn.textContent="Saving…";
        try{
            const current={
                academy: templates.academy || (course.certificate_template_url?{url:course.certificate_template_url,type:course.certificate_template_type,qrX:course.certificate_qr_x,qrY:course.certificate_qr_y,qrSize:course.certificate_qr_size,nameX:course.certificate_name_x,nameY:course.certificate_name_y,nameWidth:48,nameFont:course.certificate_name_font_size,numberValueX:81,numberY:course.certificate_number_y,dateValueX:80,dateY:course.certificate_date_y,layoutVersion:2}:null),
                consult: templates.consult || null
            };
            const academyFile=document.getElementById("editAcademyTemplate")?.files?.[0];
            const consultFile=document.getElementById("editConsultTemplate")?.files?.[0];
            if(academyFile) current.academy=await uploadAndAnalyzeCertificateTemplate(academyFile,"academy");
            if(consultFile) current.consult=await uploadAndAnalyzeCertificateTemplate(consultFile,"consult");
            const academy=current.academy||null;
            const originalCoverUrl=course.cover_url||null;
            let coverUrl=document.getElementById("editCoverUrl").value.trim()||null;
            const coverFile=document.getElementById("editCoverFile")?.files?.[0];
            if(coverFile){
                if(coverFile.size>5*1024*1024) throw new Error("Course cover image must be 5 MB or smaller.");
                if(!coverFile.type.startsWith("image/")) throw new Error("Course cover must be an image file.");
                const safe=coverFile.name.replace(/[^a-zA-Z0-9._-]/g,"_");
                const path=`${course.id}/cover/${Date.now()}-${safe}`;
                const up=await supabase.storage.from("module-documents").upload(path,coverFile,{upsert:false,contentType:coverFile.type});
                if(up.error) throw up.error;
                coverUrl=supabase.storage.from("module-documents").getPublicUrl(path).data.publicUrl;
            }
            const isFree=!!document.getElementById("editCourseIsFree")?.checked;
            const r=await supabase.from("courses").update({
                title:document.getElementById("editCourseTitle").value.trim(),
                category:document.getElementById("editCourseCategory").value.trim(),
                level:document.getElementById("editCourseLevel").value.trim(),
                duration:document.getElementById("editCourseDuration").value.trim()||null,
                course_code:document.getElementById("editCourseCode").value.trim()||null,
                academy_code:document.getElementById("editAcademyCode").value.trim()||null,
                consult_code:document.getElementById("editConsultCode").value.trim()||null,
                price:isFree?null:(Number(document.getElementById("editCoursePrice").value||0)||null),
                is_free:isFree,
                is_active:document.getElementById("editCourseIsActive")?.checked !== false,
                cover_url:coverUrl,
                certificate_template_url:academy?.url||null,
                certificate_template_type:academy?.type||null,
                certificate_templates:current,
                certificate_qr_x:academy?.qrX??15.3, certificate_qr_y:academy?.qrY??70.4, certificate_qr_size:academy?.qrSize??9.79,
                certificate_name_x:academy?.nameX??50, certificate_name_y:academy?.nameY??53, certificate_name_font_size:academy?.nameFont??44,
                certificate_number_x:academy?.numberValueX??81, certificate_number_y:academy?.numberY??80.4,
                certificate_date_x:academy?.dateValueX??80, certificate_date_y:academy?.dateY??83.7,
                description:document.getElementById("editCourseDescription").value.trim()
            }).eq("id",course.id);
            if(r.error) throw r.error;
            // Remove the previous uploaded cover from storage only after the database update succeeds.
            if(originalCoverUrl && originalCoverUrl !== coverUrl){
                const marker="/storage/v1/object/public/module-documents/";
                const markerIndex=originalCoverUrl.indexOf(marker);
                if(markerIndex>=0){
                    const oldPath=decodeURIComponent(originalCoverUrl.slice(markerIndex+marker.length).split(/[?#]/)[0]);
                    if(oldPath && oldPath.includes("/cover/")){
                        const removed=await supabase.storage.from("module-documents").remove([oldPath]);
                        if(removed.error) console.warn("Cover URL cleared, but the old storage object could not be removed:",removed.error);
                    }
                }
            }
            btn.textContent="Saved ✓";
            btn.disabled=true;
            alert("Course details updated successfully.");
            await loadCourses();
            await openCourseManager(course.id);
        }catch(e){alert("Course details could not be updated.\n\n"+(e.message||e));btn.disabled=false;btn.textContent="Save Course Details";}
    });
}

// ==========================================
// MANAGED MODULE CARD
// ==========================================

function renderManagedModule(module) {
    const id = escapeHTML(module.id);
    const number = escapeHTML(module.module_number ?? "");
    const title = escapeHTML(module.title || `Module ${module.module_number || ""}`);
    return `
      <article class="managed-module" data-module-id="${id}" style="border:1px solid #e5e9f0;border-radius:14px;margin-bottom:12px;overflow:hidden;background:#fff">
        <div style="padding:16px;display:flex;justify-content:space-between;align-items:center;gap:14px;flex-wrap:wrap">
          <div style="min-width:0;flex:1 1 220px">
            <span style="font-size:12px;color:#9b7b17;font-weight:800;letter-spacing:.06em">MODULE ${number}</span>
            <h3 style="margin:5px 0 0;font-size:15px;color:#071D49;overflow-wrap:anywhere">${title}</h3>
            <p style="margin:5px 0 0;font-size:12px;color:#8991a2">Learning content and uploaded materials are hidden here. Open Edit to view or change them.</p>
          </div>
          <div style="display:flex;gap:7px;flex-wrap:wrap;align-items:center">
            <button type="button" class="edit-module-btn" data-module-id="${id}" style="border:0;background:#071D49;color:#fff;padding:9px 13px;border-radius:7px;cursor:pointer;font-size:13px;font-weight:700">✎ Edit Module</button>
            <button type="button" class="preview-module-btn" data-module-id="${id}" style="border:1px solid #d4af37;background:#fffaf0;color:#7d6415;padding:9px 11px;border-radius:7px;cursor:pointer;font-size:13px">👁 Student Preview</button>
            <button type="button" class="module-resources-btn" data-module-id="${id}" style="border:1px solid #e1e5ed;background:#fff;color:#071D49;padding:9px 11px;border-radius:7px;cursor:pointer;font-size:13px">🎥 Resources</button>
            <button type="button" class="module-quiz-btn" data-module-id="${id}" style="border:1px solid #e1e5ed;background:#fff;color:#071D49;padding:9px 11px;border-radius:7px;cursor:pointer;font-size:13px">📝 Edit Quiz</button>
            <button type="button" class="module-quiz-preview-btn" data-module-id="${id}" style="border:1px solid #e1e5ed;background:#fff;color:#071D49;padding:9px 11px;border-radius:7px;cursor:pointer;font-size:13px">Quiz Preview</button>
            <button type="button" class="delete-module-btn" data-module-id="${id}" style="border:0;background:#f8eaea;color:#b13f3f;padding:9px 11px;border-radius:7px;cursor:pointer;font-size:13px">Delete</button>
          </div>
        </div>
      </article>`;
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
                    font-size:13px;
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
                    font-size:13px;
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
                    <div id="managedModuleContentEditor"></div>
                </div>
                <div id="managedContentSegments"></div>

                <div style="padding:15px;border:1px solid #edf0f5;border-radius:12px;background:#fbfcfe">
                    <strong style="font-size:13px;color:#071D49">Module Resources</strong>
                    <div class="course-field" style="margin-top:12px"><label>YouTube Video Link</label><input id="managedModuleYoutube" type="url" placeholder="https://youtube.com/watch?v=..."></div>
                    <div class="course-field" style="margin-top:12px"><label>PDF / Word / Document</label><input id="managedModuleDocument" type="file" accept="application/pdf,.doc,.docx,.pdf"></div>
                </div>

                <div style="padding:15px;border:1px solid #edf0f5;border-radius:12px;background:#fbfcfe">
                    <strong style="font-size:13px;color:#071D49">Module Quiz</strong>
                    <div style="display:grid;grid-template-columns:2fr 120px;gap:10px;margin-top:12px"><div class="course-field"><label>Quiz Title</label><input id="managedQuizTitle" placeholder="e.g. Module 1 Quiz"></div><div class="course-field"><label>Pass Mark %</label><input id="managedQuizPass" type="number" min="0" max="100" value="60"></div></div>
                    <div class="course-field" style="margin-top:10px"><label>Quiz Description</label><textarea id="managedQuizDescription" rows="2" placeholder="Describe the quiz..."></textarea></div><div class="course-field" style="margin-top:10px"><label>Quiz Style / Theme</label><select id="managedQuizTheme"><option value="classic">Classic</option><option value="modern">Modern</option><option value="soft">Soft</option><option value="focus">Focus</option><option value="academic">Academic</option><option value="minimal">Minimal</option></select><div id="managedQuizThemePreview" class="quiz-theme-preview theme-classic" style="margin-top:10px;padding:13px;border:1px solid #e2e8f0;border-radius:10px;background:#fff"><strong>Theme preview</strong><div style="margin-top:8px;padding:12px;border:1px solid #dce4ef;border-radius:8px;background:#fff"><b>Sample question</b><div style="margin-top:8px;display:grid;gap:7px"><span style="display:block;padding:8px;border:1px solid #dce4ef;border-radius:7px">Ⓐ First answer option</span><span style="display:block;padding:8px;border:1px solid #dce4ef;border-radius:7px">Ⓑ Second answer option</span></div></div><button type="button" id="applyManagedQuizTheme" style="margin-top:9px;border:1px solid #d4af37;background:#fffaf0;color:#071D49;padding:7px 10px;border-radius:7px;cursor:pointer;font-size:12px;font-weight:700">Apply theme to preview</button></div></div>
                    <div id="managedQuizQuestions" style="margin-top:14px;display:grid;gap:10px"></div><button type="button" id="addManagedQuizQuestion" style="border:1px dashed #bfc8d8;background:#fff;padding:8px 11px;border-radius:7px;cursor:pointer;font-size:13px;color:#071D49">+ Add Quiz Question</button><small style="font-size:13px;color:#8991a2">You can add as many module quiz questions as needed.</small>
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
                        font-size:13px;
                        font-weight:600;
                    "
                >
                    Save Module
                </button>

            </div>

        </div>

    `;


    const managedEditor = createRichContentEditor({ id:"managedModuleContent", courseId, theme:"classic" });
    document.getElementById("managedModuleContentEditor")?.appendChild(managedEditor);
    const managedSegmentsUI = document.getElementById("managedContentSegments");
    mountContentSegmentManager(managedSegmentsUI, []);
    const newModuleThemeSelect = document.getElementById("managedQuizTheme");
    const newModuleThemePreview = document.getElementById("managedQuizThemePreview");
    const applyNewModuleTheme = document.getElementById("applyManagedQuizTheme");
    const refreshNewModuleThemePreview = () => {
        if (!newModuleThemeSelect || !newModuleThemePreview) return;
        newModuleThemePreview.className = `quiz-theme-preview theme-${newModuleThemeSelect.value || 'classic'}`;
    };
    newModuleThemeSelect?.addEventListener("change", refreshNewModuleThemePreview);
    applyNewModuleTheme?.addEventListener("click", () => {
        refreshNewModuleThemePreview();
        applyNewModuleTheme.textContent = "Theme applied to preview";
    });

    const managedQuestionBox=document.getElementById("managedQuizQuestions");
    function addManagedQuizQuestion(){const n=managedQuestionBox.children.length+1;const row=document.createElement("div");row.className="managed-q-row";row.style.cssText="border:1px solid #e5e9f0;border-radius:9px;padding:10px;background:#fff";row.innerHTML=`<div style="display:flex;justify-content:space-between;gap:8px"><strong style="font-size:13px;color:#071D49">Question ${n}</strong><button type="button" class="remove-mq" style="border:0;background:#f8eaea;color:#b13f3f;border-radius:6px;font-size:13px;padding:4px 7px">Remove</button></div><textarea class="mq-text" rows="2" placeholder="Question text" style="width:100%;margin-top:7px"></textarea><div style="display:grid;grid-template-columns:minmax(0,1fr);gap:10px;margin-top:7px"><input class="mq-a" placeholder="Option A"><input class="mq-b" placeholder="Option B"><input class="mq-c" placeholder="Option C"><input class="mq-d" placeholder="Option D"><select class="mq-correct"><option value="A">Correct: A</option><option value="B">Correct: B</option><option value="C">Correct: C</option><option value="D">Correct: D</option></select><input class="mq-marks" type="number" min="1" value="1" placeholder="Marks"></div>`;row.querySelector(".remove-mq").onclick=()=>row.remove();managedQuestionBox.appendChild(row);}
    document.getElementById("addManagedQuizQuestion")?.addEventListener("click",addManagedQuizQuestion);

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


            const richContent = getRichEditorValue(managedEditor);
            const segmentHTML = managedSegmentsUI?.getSegmentsHTML?.() || "";
            const content = contentWithTheme(richContent.html + segmentHTML, richContent.theme);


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
                const youtube=normalizeYouTubeUrl(document.getElementById("managedModuleYoutube")?.value.trim());
                if(youtube){const vr=await supabase.from("module_videos").insert({module_id:moduleId,title:"Module Video",youtube_url:youtube});if(vr.error)throw vr.error;}
                const doc=document.getElementById("managedModuleDocument")?.files?.[0];
                if(doc){if(doc.size>20*1024*1024)throw new Error("Document must be 20 MB or smaller.");const safeName=doc.name.replace(/[^a-zA-Z0-9._-]/g,"_");const path=`${courseId}/${moduleId}/${Date.now()}-${safeName}`;const up=await supabase.storage.from("module-documents").upload(path,doc,{upsert:false,contentType:doc.type||"application/octet-stream"});if(up.error)throw up.error;const url=supabase.storage.from("module-documents").getPublicUrl(path).data.publicUrl;const dr=await supabase.from("module_documents").insert({module_id:moduleId,name:doc.name,file_url:url});if(dr.error)throw dr.error;}
                const quizTitle=document.getElementById("managedQuizTitle")?.value.trim();
                if(quizTitle){const qr=await supabase.from("assessments").insert({course_id:courseId,module_id:moduleId,title:quizTitle,description:packQuizDescription(document.getElementById("managedQuizDescription")?.value.trim()||"", document.getElementById("managedQuizTheme")?.value||"classic"),assessment_type:"quiz",pass_mark:Number(document.getElementById("managedQuizPass")?.value||60),total_questions:0}).select("id").single();if(qr.error)throw qr.error;}
                const createdQuiz=quizTitle?await supabase.from("assessments").select("id").eq("course_id",courseId).eq("module_id",moduleId).eq("title",quizTitle).order("created_at",{ascending:false}).limit(1).maybeSingle():{data:null}; if(createdQuiz.error)throw createdQuiz.error; if(createdQuiz.data){const qRows=[...document.querySelectorAll(".managed-q-row")].map((r,i)=>({assessment_id:createdQuiz.data.id,question_order:i+1,question_text:r.querySelector(".mq-text")?.value.trim(),option_a:r.querySelector(".mq-a")?.value.trim(),option_b:r.querySelector(".mq-b")?.value.trim(),option_c:r.querySelector(".mq-c")?.value.trim(),option_d:r.querySelector(".mq-d")?.value.trim(),correct_answer:r.querySelector(".mq-correct")?.value,marks:Number(r.querySelector(".mq-marks")?.value||1)})).filter(q=>q.question_text); if(qRows.length){const insQ=await supabase.from("questions").insert(qRows);if(insQ.error)throw insQ.error;await supabase.from("assessments").update({total_questions:qRows.length}).eq("id",createdQuiz.data.id);}}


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


function moduleStoragePathFromUrl(url) {
    const marker="/storage/v1/object/public/module-documents/"; const i=String(url||"").indexOf(marker); return i>=0?decodeURIComponent(String(url).slice(i+marker.length)):null;
}
async function addModuleDocument(module,file) {
    if(file.size>20*1024*1024) throw new Error("Documents must be 20 MB or smaller.");
    const safe=file.name.replace(/[^a-zA-Z0-9._-]/g,"_"); const path=`${module.course_id}/${module.id}/${Date.now()}-${safe}`;
    const up=await supabase.storage.from("module-documents").upload(path,file,{upsert:false,contentType:file.type||"application/octet-stream"}); if(up.error)throw up.error;
    const url=supabase.storage.from("module-documents").getPublicUrl(path).data.publicUrl;
    const dr=await supabase.from("module_documents").insert({module_id:module.id,name:file.name,file_url:url}); if(dr.error)throw dr.error;
}
async function replaceModuleDocument(docId,module,file) {
    if(file.size>20*1024*1024) throw new Error("Documents must be 20 MB or smaller.");
    const old=await supabase.from("module_documents").select("file_url").eq("id",docId).single(); if(old.error)throw old.error;
    const safe=file.name.replace(/[^a-zA-Z0-9._-]/g,"_"); const path=`${module.course_id}/${module.id}/${Date.now()}-${safe}`;
    const up=await supabase.storage.from("module-documents").upload(path,file,{upsert:false,contentType:file.type||"application/octet-stream"}); if(up.error)throw up.error;
    const url=supabase.storage.from("module-documents").getPublicUrl(path).data.publicUrl;
    const upd=await supabase.from("module_documents").update({name:file.name,file_url:url}).eq("id",docId); if(upd.error)throw upd.error;
    const oldPath=moduleStoragePathFromUrl(old.data.file_url); if(oldPath) await supabase.storage.from("module-documents").remove([oldPath]).catch(()=>null);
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

    const [docsResult, videosResult] = await Promise.all([
        supabase.from("module_documents").select("*").eq("module_id", moduleId).order("created_at", {ascending:true}),
        supabase.from("module_videos").select("*").eq("module_id", moduleId).order("created_at", {ascending:true})
    ]);
    const moduleDocs = docsResult.data || [];
    const moduleVideos = videosResult.data || [];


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
                    font-size:13px;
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
                    <label>Learning Content</label>
                    <div id="editModuleContentEditor"></div>
                </div>
                <div id="editManagedContentSegments"></div>


                <div style="padding:15px;border:1px solid #edf0f5;border-radius:12px;background:#fbfcfe">
                    <strong style="font-size:13px;color:#071D49">Learning Materials</strong>
                    <p style="font-size:12px;color:#8991a2;margin:5px 0 12px">Open, replace or delete uploaded documents. A new file can replace the current one without recreating the module.</p>
                    <div id="editModuleDocuments" style="display:grid;gap:8px">${moduleDocs.length ? moduleDocs.map(d=>`<div class="edit-doc-row" data-doc-id="${escapeHTML(d.id)}" data-file-url="${escapeHTML(d.file_url||"")}" style="display:flex;gap:8px;align-items:center;justify-content:space-between;padding:9px;background:#fff;border:1px solid #e5e9f0;border-radius:8px"><a href="${escapeHTML(d.file_url||"#")}" target="_blank" rel="noopener" style="font-size:13px;color:#071D49;word-break:break-all">📄 ${escapeHTML(d.name||"Learning document")}</a><div style="display:flex;gap:6px"><button type="button" class="replace-doc-btn" data-doc-id="${escapeHTML(d.id)}" style="border:1px solid #dfe4ec;background:#fff;padding:6px 8px;border-radius:6px;font-size:12px">Replace</button><button type="button" class="delete-doc-btn" data-doc-id="${escapeHTML(d.id)}" data-file-url="${escapeHTML(d.file_url||"")}" style="border:0;background:#f8eaea;color:#b13f3f;padding:6px 8px;border-radius:6px;font-size:12px">Delete</button></div></div>`).join("") : '<div style="font-size:12px;color:#8991a2">No document uploaded.</div>'}</div>
                    <div class="course-field" style="margin-top:12px"><label>Upload New Learning Material</label><input id="editModuleDocument" type="file" accept="application/pdf,.pdf,.doc,.docx,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"></div>
                    <button type="button" id="addModuleDocument" style="margin-top:8px;border:1px dashed #bfc8d8;background:#fff;padding:8px 11px;border-radius:7px;cursor:pointer;font-size:13px;color:#071D49">+ Add Document</button>
                </div>

                <div style="padding:15px;border:1px solid #edf0f5;border-radius:12px;background:#fbfcfe">
                    <strong style="font-size:13px;color:#071D49">YouTube Videos</strong>
                    <div id="editModuleVideos" style="display:grid;gap:8px;margin-top:10px">${moduleVideos.length ? moduleVideos.map(v=>`<div class="edit-video-row" data-video-id="${escapeHTML(v.id)}" style="display:flex;gap:8px;align-items:center;justify-content:space-between;padding:9px;background:#fff;border:1px solid #e5e9f0;border-radius:8px"><a href="${escapeHTML(normalizeYouTubeUrl(v.youtube_url)||v.youtube_url||"#")}" target="_blank" rel="noopener" style="font-size:13px;color:#071D49;word-break:break-all">▶️ ${escapeHTML(v.title||"Course Video")}</a><div style="display:flex;gap:6px"><button type="button" class="edit-edit-video-btn" data-video-id="${escapeHTML(v.id)}" data-video-title="${escapeHTML(v.title||'Course Video')}" data-video-url="${escapeHTML(v.youtube_url||'')}" style="border:1px solid #dfe4ec;background:#fff;color:#071D49;padding:6px 8px;border-radius:6px;font-size:12px">Edit</button><button type="button" class="delete-edit-video-btn" data-video-id="${escapeHTML(v.id)}" style="border:0;background:#f8eaea;color:#b13f3f;padding:6px 8px;border-radius:6px;font-size:12px">Delete</button></div></div>`).join("") : '<div style="font-size:12px;color:#8991a2">No video uploaded.</div>'}</div>
                    <div class="course-field" style="margin-top:12px"><label>YouTube URL</label><input id="editModuleYoutube" type="url" placeholder="https://youtube.com/watch?v=..."></div>
                    <button type="button" id="addModuleYoutube" style="margin-top:8px;border:1px dashed #bfc8d8;background:#fff;padding:8px 11px;border-radius:7px;cursor:pointer;font-size:13px;color:#071D49">+ Add Video</button>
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
                        font-size:13px;
                    "
                >
                    Save Changes
                </button>

            </div>

        </div>

    `;


    const extractedContent = extractAdminContentSegments(module.content || "");
    const parsedEditor = parseContentForEditor(extractedContent.baseHTML || "");
    const editEditor = createRichContentEditor({ id:"editModuleContent", courseId:module.course_id, initialHTML:parsedEditor.html, theme:parsedEditor.theme });
    document.getElementById("editModuleContentEditor")?.appendChild(editEditor);
    const editSegmentsUI = document.getElementById("editManagedContentSegments");
    mountContentSegmentManager(editSegmentsUI, extractedContent.segments);

    document.querySelectorAll(".delete-doc-btn").forEach(btn=>btn.addEventListener("click",async()=>{
        if(!confirm("Delete this learning material?")) return;
        try {
            const path = moduleStoragePathFromUrl(btn.dataset.fileUrl);
            if(path){ await supabase.storage.from("module-documents").remove([path]).catch(()=>null); }
            const rr=await supabase.from("module_documents").delete().eq("id",btn.dataset.docId);
            if(rr.error) throw rr.error;
            await editModule(moduleId);
        } catch(e){ alert("Learning material could not be deleted.\n\n"+(e.message||e)); }
    }));
    document.querySelectorAll(".replace-doc-btn").forEach(btn=>btn.addEventListener("click",()=>{
        const input=document.createElement("input"); input.type="file"; input.accept="application/pdf,.pdf,.doc,.docx,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document";
        input.onchange=async()=>{ const file=input.files?.[0]; if(!file)return; try{ await replaceModuleDocument(btn.dataset.docId, module, file); await editModule(moduleId); }catch(e){alert("Document could not be replaced.\n\n"+(e.message||e));} }; input.click();
    }));
    document.querySelectorAll(".edit-edit-video-btn").forEach(btn=>btn.addEventListener("click",async()=>{const title=prompt("Video title:",btn.dataset.videoTitle||"Course Video");if(title===null)return;const raw=prompt("YouTube URL:",btn.dataset.videoUrl||"");if(raw===null)return;const url=normalizeYouTubeUrl(raw);if(!url){alert("Enter a valid YouTube URL.");return;}const rr=await supabase.from("module_videos").update({title:title.trim()||"Course Video",youtube_url:url}).eq("id",btn.dataset.videoId);if(rr.error)alert("Video could not be updated: "+rr.error.message);else await editModule(moduleId);}));
    document.querySelectorAll(".delete-edit-video-btn").forEach(btn=>btn.addEventListener("click",async()=>{ if(!confirm("Delete this video?"))return; const rr=await supabase.from("module_videos").delete().eq("id",btn.dataset.videoId); if(rr.error)alert(rr.error.message); else await editModule(moduleId); }));
    document.getElementById("addModuleDocument")?.addEventListener("click",async()=>{const file=document.getElementById("editModuleDocument")?.files?.[0];if(!file){alert("Choose a document first.");return;}try{await addModuleDocument(module,file);await editModule(moduleId);}catch(e){alert("Document could not be uploaded.\n\n"+(e.message||e));}});
    document.getElementById("addModuleYoutube")?.addEventListener("click",async()=>{const input=document.getElementById("editModuleYoutube");const url=normalizeYouTubeUrl(input?.value);if(!url){alert("Paste a valid YouTube URL.");return;}const rr=await supabase.from("module_videos").insert({module_id:module.id,title:"Course Video",youtube_url:url});if(rr.error)alert(rr.error.message);else await editModule(moduleId);});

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


                const richContent = getRichEditorValue(editEditor);
                const segmentHTML = editSegmentsUI?.getSegmentsHTML?.() || "";
                const content = contentWithTheme(richContent.html + segmentHTML, richContent.theme);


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
                    font-size:13px;
                    margin-bottom:15px;
                "
            >
                ← Back to Module
            </button>


            <div>

                <span
                    style="
                        font-size:13px;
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
                    >${escapeHTML(quizDescriptionValue(assessment?.description || ""))}</textarea>

                </div>

                <div class="course-field" style="margin-top:10px"><label>Quiz Style / Theme</label><select id="managedQuizTheme"><option value="classic" ${quizThemeValue(assessment?.description)==="classic"?"selected":""}>Classic</option><option value="modern" ${quizThemeValue(assessment?.description)==="modern"?"selected":""}>Modern</option><option value="soft" ${quizThemeValue(assessment?.description)==="soft"?"selected":""}>Soft</option><option value="focus" ${quizThemeValue(assessment?.description)==="focus"?"selected":""}>Focus</option><option value="academic" ${quizThemeValue(assessment?.description)==="academic"?"selected":""}>Academic</option><option value="minimal" ${quizThemeValue(assessment?.description)==="minimal"?"selected":""}>Minimal</option></select><div id="managedQuizThemePreview" class="quiz-theme-preview theme-${quizThemeValue(assessment?.description)}" style="margin-top:10px;padding:13px;border:1px solid #e2e8f0;border-radius:10px;background:#fff"><strong>Theme preview</strong><div style="margin-top:8px;padding:12px;border:1px solid #dce4ef;border-radius:8px;background:#fff"><b>Sample question</b><div style="margin-top:8px;display:grid;gap:7px"><span style="display:block;padding:8px;border:1px solid #dce4ef;border-radius:7px">Ⓐ First answer option</span><span style="display:block;padding:8px;border:1px solid #dce4ef;border-radius:7px">Ⓑ Second answer option</span></div></div><button type="button" id="applyManagedQuizTheme" style="margin-top:9px;border:1px solid #d4af37;background:#fffaf0;color:#071D49;padding:7px 10px;border-radius:7px;cursor:pointer;font-size:12px;font-weight:700">Apply theme to preview</button></div>${quizOptionControlsHTML(assessment?.description || '', false)}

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
                            font-size:13px;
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
                                    font-size:13px;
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
                    font-size:13px;
                    font-weight:600;
                "
            >
                Save Quiz
            </button>

        </div>

    `;


    const managedQuizThemeSelect = document.getElementById("managedQuizTheme");
    const managedQuizThemePreview = document.getElementById("managedQuizThemePreview");
    const applyManagedQuizTheme = document.getElementById("applyManagedQuizTheme");
    const refreshManagedQuizThemePreview = () => {
        if (!managedQuizThemeSelect || !managedQuizThemePreview) return;
        managedQuizThemePreview.className = `quiz-theme-preview theme-${managedQuizThemeSelect.value || 'classic'}`;
        managedQuizThemePreview.style.cssText += ';margin-top:10px;padding:13px;border:1px solid #e2e8f0;border-radius:10px';
    };
    managedQuizThemeSelect?.addEventListener("change", refreshManagedQuizThemePreview);
    applyManagedQuizTheme?.addEventListener("click", () => {
        refreshManagedQuizThemePreview();
        applyManagedQuizTheme.textContent = "Theme applied to preview";
    });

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
                        font-size:13px;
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
                    grid-template-columns:minmax(0,1fr);
                    gap:10px;
                    margin-top:10px;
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
                            packQuizDescription(description, document.getElementById("managedQuizTheme")?.value || "classic", document.getElementById("managedQuizOptionLayout")?.value || "vertical", document.getElementById("managedQuizOptionMarker")?.value || "letters"),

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
                            packQuizDescription(description, document.getElementById("managedQuizTheme")?.value || "classic", document.getElementById("managedQuizOptionLayout")?.value || "vertical", document.getElementById("managedQuizOptionMarker")?.value || "letters"),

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
                    font-size:13px;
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
                                font-size:13px;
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
                                            style="font-size:13px;"
                                        >
                                            ${escapeHTML(
                                                video.title ||
                                                "Video"
                                            )}
                                        </strong>

                                        <div
                                            style="
                                                font-size:13px;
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
                        font-size:13px;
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


        const previewButton = event.target.closest(".preview-module-btn");
        if (previewButton) { previewModuleForAdmin(previewButton.dataset.moduleId); return; }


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


        const quizPreviewButton = event.target.closest(".module-quiz-preview-btn");
        if (quizPreviewButton) { previewQuizForAdmin(quizPreviewButton.dataset.moduleId); return; }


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
                            font-size:13px;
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
                            font-size:13px;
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
                            font-size:13px;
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
                            font-size:13px;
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
                            font-size:13px;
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
                        font-size:13px;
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
                        font-size:13px;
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
                        font-size:13px;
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
                font-size:13px;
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
                        font-size:13px;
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
                    font-size:13px;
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
                            font-size:13px;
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
                            font-size:13px;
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
                        font-size:13px;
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
                            font-size:13px;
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
                            font-size:13px;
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
                            font-size:13px;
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
                            font-size:13px;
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
                            font-size:13px;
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
                            font-size:13px;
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

                <div style="display:flex;flex-direction:column;gap:5px"><span style="font-size:13px;color:#8991a2">${escapeHTML(createdDate)}</span>${payment.proof_url?`<button type="button" class="view-payment-proof-btn" data-proof-path="${escapeHTML(payment.proof_url)}" style="border:0;background:#eef2f9;color:#071D49;padding:6px 8px;border-radius:6px;font-size:13px;cursor:pointer">View Proof</button>`:""}</div>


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
                                    font-size:13px;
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
                                    font-size:13px;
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
                            <button type="button" class="reset-payment-btn" data-payment-id="${escapeHTML(payment.id)}" style="border:1px solid #d4af37;background:#fffaf0;color:#071D49;padding:7px 10px;border-radius:6px;cursor:pointer;font-size:13px;font-weight:600">Reset to Pending</button>
                            <button type="button" class="reject-payment-btn" data-payment-id="${escapeHTML(payment.id)}" style="border:0;background:#f9eeee;color:#b13f3f;padding:7px 10px;border-radius:6px;cursor:pointer;font-size:13px;font-weight:600">Revoke / Reject</button>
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
            closeAdminMobileMenu();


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
            closeAdminMobileMenu();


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
    closeAdminMobileMenu();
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
async function openAdminNotifications(){await ensureManagementModal();managementModal.classList.add("show");const body=managementModal.querySelector(".management-modal-body");body.innerHTML='<div style="padding:25px"><span style="font-size:13px;color:#D4AF37;font-weight:800;letter-spacing:1.2px">ADMIN NOTIFICATIONS</span><h2 style="margin:4px 0;font-size:19px;color:#071D49">Recent Activity</h2><div id="adminNotificationsList" style="margin-top:15px">Loading notifications…</div></div>';const r=await supabase.from("notifications").select("id,title,message,event_type,read_at,created_at").order("created_at",{ascending:false}).limit(40);const list=document.getElementById("adminNotificationsList");if(r.error){list.textContent="Notifications are not available until the latest database setup SQL is applied.";return}if(!r.data?.length){list.innerHTML='<div style="padding:25px;background:#f8f9fc;border-radius:10px;color:#8991a2;font-size:13px">No notifications yet.</div>';return}list.innerHTML=r.data.map(n=>`<button type="button" class="admin-notification-row" data-event="${escapeHTML(n.event_type||"")}" style="display:block;width:100%;text-align:left;padding:12px;border:1px solid #e5e9f0;border-radius:10px;margin-bottom:8px;background:${n.read_at?'#fff':'#fffaf0'};cursor:pointer"><strong style="font-size:13px;color:#071D49">${escapeHTML(n.title)}</strong><div style="font-size:13px;color:#596273;margin-top:3px">${escapeHTML(n.message)}</div><small style="display:block;margin-top:5px;color:#8991a2;font-size:13px">${new Date(n.created_at).toLocaleString()} · Tap to open related area</small></button>`).join("");list.querySelectorAll(".admin-notification-row").forEach(row=>row.addEventListener("click",()=>{managementModal.classList.remove("show");const ev=row.dataset.event;if(ev==="payment"){setActiveAdminNav(paymentsNavBtn);openPaymentsManager();}else if(ev==="certificate"){setActiveAdminNav(certificatesNavBtn);openCertificatesManager();}else if(ev==="registration"||ev==="enrollment"||ev==="quiz"||ev==="evaluation"||ev==="progress"){setActiveAdminNav(studentsNavBtn);openStudentsManager();}}));await supabase.from("notifications").update({read_at:new Date().toISOString()}).is("read_at",null);await loadAdminNotifications();}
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
                    <span style="font-size:13px;color:#D4AF37;font-weight:800;letter-spacing:1.2px;">STUDENT MANAGEMENT</span>
                    <h2 style="margin:4px 0;font-size:19px;color:#071D49;">Students</h2>
                    <p style="margin:5px 0 0;color:#8991a2;font-size:13px;">Review student accounts, course enrolments and activation status from one place.</p>
                </div>
                <button type="button" id="closeStudentsManager" style="width:34px;height:34px;border:0;border-radius:8px;background:#eef2f9;color:#071D49;cursor:pointer;">×</button>
            </div>

            <div style="display:flex;gap:10px;align-items:center;margin-bottom:14px;flex-wrap:wrap;">
                <input id="adminStudentSearch" type="search" placeholder="Search by name or email..." style="flex:1;min-width:220px;border:1px solid #dfe4ec;border-radius:8px;padding:10px 12px;font:inherit;font-size:13px;outline:none;">
                <button type="button" id="refreshAdminStudents" style="border:0;background:#071D49;color:#fff;padding:9px 12px;border-radius:7px;font-size:13px;cursor:pointer;">↻ Refresh</button>
            </div>

            <div id="adminStudentsSummary" style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:15px;"></div>
            <div id="adminStudentsList"><div style="padding:30px;text-align:center;color:#8991a2;font-size:13px;">Loading students...</div></div>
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
    list.innerHTML = `<div style="padding:25px;text-align:center;color:#8991a2;font-size:13px;">Loading students...</div>`;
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
        ].map(x=>`<div style="padding:12px;background:#f8f9fc;border:1px solid #e5e9f0;border-radius:9px;"><div style="font-size:13px;color:#8991a2;text-transform:uppercase;">${x[0]}</div><strong style="display:block;margin-top:4px;font-size:17px;color:${x[2]};">${x[1]}</strong></div>`).join("");
        if(!students.length){list.innerHTML=`<div style="padding:30px;background:#f8f9fc;border-radius:10px;text-align:center;color:#8991a2;font-size:13px;">No students match your search.</div>`;return}
        list.innerHTML=students.map(student=>{
            const enrol=enrolMap.get(student.id)||[], pays=payMap.get(student.id)||[];
            const active=enrol.filter(e=>e.status==="active").length, pending=enrol.filter(e=>e.status!=="active").length;
            const paymentStatus=pays[0]?.status||"unpaid";
            const paymentText=pays.length?`${paymentStatus.toUpperCase()}${pays[0].payment_method?` · ${escapeHTML(pays[0].payment_method)}`:""}`:"NO PAYMENT SUBMITTED";
            const avatar=student.avatar_url?`<img src="${escapeHTML(student.avatar_url)}" alt="" style="width:100%;height:100%;object-fit:cover;border-radius:50%;">`:escapeHTML((student.full_name||"S").trim().charAt(0).toUpperCase());
            const coursesText=enrol.length?enrol.map(e=>`${escapeHTML(courseMap.get(e.course_id)||"Course")} (${escapeHTML(e.status||"pending")})`).join("<br>"):"No course enrolments yet";
            const actions=enrol.filter(e=>e.status!=="active").map(e=>`<button type="button" class="activate-enrollment-btn" data-enrollment-id="${escapeHTML(e.id)}" style="border:0;background:#071D49;color:#fff;padding:7px 9px;border-radius:6px;font-size:13px;cursor:pointer;">Activate ${escapeHTML(courseMap.get(e.course_id)||"Course")}</button>`).join("");
            const progressText=enrol.length?enrol.map(e=>{const done=progMap.get(`${student.id}|${e.course_id}`)||0;const total=(moduleCountMap.get(e.course_id)||0)+6;return `${escapeHTML(courseMap.get(e.course_id)||"Course")}: ${total?Math.min(100,Math.round((done/total)*100)):0}%`;}).join("<br>"):"No progress yet";
            return `<div style="border:1px solid #e5e9f0;border-radius:14px;padding:16px;margin-bottom:11px;background:#fff;box-shadow:0 7px 22px rgba(7,29,73,.035);">
                <div style="display:flex;justify-content:space-between;gap:12px;align-items:flex-start;"><div style="display:flex;gap:11px;align-items:center;min-width:0;"><div style="width:52px;height:52px;border-radius:50%;background:#f7efd1;color:#071D49;display:grid;place-items:center;font-weight:900;overflow:hidden;flex:0 0 52px;">${avatar}</div><div><strong style="font-size:13px;color:#071D49;">${escapeHTML(student.full_name||"Student")}</strong><div style="font-size:13px;color:#8991a2;margin-top:2px;">${escapeHTML(student.email||"No email")}</div><div style="font-size:13px;color:#9a7615;margin-top:2px;font-weight:800;">${escapeHTML(student.student_number||"Student ID pending")}</div></div></div><span style="padding:5px 8px;border-radius:20px;background:${paymentStatus==="approved"?"#eef9f2":paymentStatus==="pending"?"#fff8e5":paymentStatus==="rejected"?"#f9eeee":"#eef2f9"};color:${paymentStatus==="approved"?"#28764b":paymentStatus==="pending"?"#9a7615":paymentStatus==="rejected"?"#b13f3f":"#596273"};font-size:13px;font-weight:900;">${escapeHTML(paymentText)}</span></div>
                <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:14px;"><div><div style="font-size:13px;color:#8991a2;text-transform:uppercase;">Phone</div><strong style="display:block;margin-top:3px;font-size:13px;color:#071D49;">${escapeHTML(student.phone||"—")}</strong></div><div><div style="font-size:13px;color:#8991a2;text-transform:uppercase;">Active Courses</div><strong style="display:block;margin-top:3px;font-size:13px;color:#28764b;">${active}</strong></div><div><div style="font-size:13px;color:#8991a2;text-transform:uppercase;">Pending</div><strong style="display:block;margin-top:3px;font-size:13px;color:#9a7615;">${pending}</strong></div></div>
                <div style="margin-top:12px;padding-top:10px;border-top:1px solid #edf0f5;font-size:13px;color:#596273;line-height:1.8;"><strong style="color:#071D49;">Courses:</strong><br>${coursesText}</div>
                <div style="margin-top:8px;font-size:13px;color:#596273;line-height:1.8;"><strong style="color:#071D49;">Learning Progress:</strong><br>${progressText}</div>
                ${pays[0]?`<div style="margin-top:8px;font-size:13px;color:#596273;">Latest payment: ${escapeHTML(String(pays[0].amount??"—"))} · Ref: ${escapeHTML(pays[0].reference||"—")}</div>`:""}
                <div style="margin-top:11px;display:flex;gap:6px;flex-wrap:wrap;align-items:center;">${actions}<button type="button" class="delete-student-btn" data-student-id="${escapeHTML(student.id)}" data-student-name="${escapeHTML(student.full_name||student.email||"Student")}" style="border:0;background:#f9eeee;color:#b13f3f;padding:7px 9px;border-radius:6px;font-size:13px;cursor:pointer;font-weight:700">Delete Student</button></div>
            </div>`;
        }).join("");
        list.querySelectorAll(".activate-enrollment-btn").forEach(btn=>btn.addEventListener("click",async()=>{try{const r=await supabase.from("enrollments").update({status:"active"}).eq("id",btn.dataset.enrollmentId);if(r.error)throw r.error;alert("Student course access activated.");await loadAdminStudents();await loadPendingPayments()}catch(e){alert("The enrolment could not be activated.\n\n"+e.message)}}));
        list.querySelectorAll(".delete-student-btn").forEach(btn=>btn.addEventListener("click",async()=>{if(!confirm(`Delete ${btn.dataset.studentName}?\n\nThis permanently removes the student account and related application records.`))return;try{const r=await supabase.rpc("admin_delete_student",{p_student_id:btn.dataset.studentId});if(r.error)throw r.error;alert("Student deleted successfully.");await loadStudents();await loadAdminStudents();await loadPendingPayments();}catch(e){alert("Student could not be deleted.\n\n"+(e.message||e));}}));
    } catch(error){console.error("Admin students error:",error);list.innerHTML=`<div style="padding:25px;background:#f9eeee;border-radius:10px;color:#b13f3f;font-size:13px;">Unable to load students.<br><br>${escapeHTML(error.message||error)}</div>`;}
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
      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:15px;margin-bottom:20px;"><div><span style="font-size:13px;color:#D4AF37;font-weight:800;letter-spacing:1.2px;">SYSTEM SETTINGS</span><h2 style="margin:4px 0;font-size:19px;color:#071D49;">Administrator Settings</h2><p style="font-size:13px;color:#8991a2;margin:5px 0;">Manage your administrator profile, password, profile picture and dashboard appearance.</p></div><button type="button" id="closeAdminSettings" style="width:34px;height:34px;border:0;border-radius:8px;background:#eef2f9;color:#071D49;cursor:pointer;">×</button></div>
      <div style="display:flex;align-items:center;gap:14px;padding:15px;background:#f8f9fc;border:1px solid #e5e9f0;border-radius:13px;margin-bottom:15px;"><div id="adminSettingsAvatar" style="width:58px;height:58px;border-radius:50%;background:#f7efd1;color:#071D49;display:grid;place-items:center;font-weight:900;font-size:20px;overflow:hidden;">${avatar?`<img src="${escapeHTML(avatar)}" style="width:100%;height:100%;object-fit:cover;">`:initial}</div><div><strong style="font-size:13px;color:#071D49;">${escapeHTML(currentAdmin?.full_name||"Administrator")}</strong><div style="font-size:13px;color:#8991a2;margin-top:2px;">${escapeHTML(currentAdmin?.email||"")}</div><div style="font-size:13px;color:#28764b;font-weight:800;margin-top:5px;">Administrator access enabled</div></div></div>
      <form id="adminProfileForm" style="border:1px solid #e5e9f0;border-radius:12px;padding:15px;background:#fff;margin-bottom:14px;"><strong style="font-size:13px;color:#071D49;">Profile</strong><div style="display:grid;grid-template-columns:1fr 1fr;gap:9px;margin-top:10px;"><input id="adminSettingsName" value="${escapeHTML(currentAdmin?.full_name||"")}" placeholder="Full name" style="padding:10px;border:1px solid #dfe4ec;border-radius:8px;font:inherit;font-size:13px;"><input id="adminSettingsAvatarFile" type="file" accept="image/*" style="padding:8px;border:1px solid #dfe4ec;border-radius:8px;font:inherit;font-size:13px;"></div><button type="submit" style="margin-top:10px;border:0;background:#071D49;color:#fff;padding:9px 12px;border-radius:7px;font-size:13px;cursor:pointer;">Save Profile</button></form>
      <form id="adminPasswordForm" style="border:1px solid #e5e9f0;border-radius:12px;padding:15px;background:#fff;"><strong style="font-size:13px;color:#071D49;">Change Password</strong><div style="display:grid;grid-template-columns:1fr 1fr;gap:9px;margin-top:10px;"><input id="newAdminPassword" type="password" minlength="8" placeholder="New password" required style="padding:10px;border:1px solid #dfe4ec;border-radius:8px;font:inherit;font-size:13px;"><input id="confirmAdminPassword" type="password" minlength="8" placeholder="Confirm password" required style="padding:10px;border:1px solid #dfe4ec;border-radius:8px;font:inherit;font-size:13px;"></div><button type="submit" style="margin-top:10px;border:0;background:#071D49;color:#fff;padding:9px 12px;border-radius:7px;font-size:13px;cursor:pointer;">Update Password</button></form>
      <div style="margin-top:14px;border:1px solid #e5e9f0;border-radius:12px;padding:15px;background:#fff;"><strong style="font-size:13px;color:#071D49;">Dashboard Theme</strong><p style="font-size:13px;color:#8991a2;margin:5px 0 9px;">Switch the administrator dashboard between light and dark appearance on this device.</p><button type="button" id="adminThemeToggle" style="border:1px solid #dfe4ec;background:#f8f9fc;color:#071D49;padding:9px 12px;border-radius:7px;font-size:13px;cursor:pointer;">Switch Theme</button></div>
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
                            font-size:13px;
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
                            font-size:13px;
                        "
                    >
                        Manage final assessments and the 100-question bank for each course.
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
                        font-size:13px;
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
                        font-size:13px;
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
                    font-size:13px;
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
                            font-size:13px;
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
                            font-size:13px;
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
                            font-size:13px;
                            color:#8991a2;
                        "
                    >
                        Final assessment and 100-question bank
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
                        font-size:13px;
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

            .is("module_id", null)
            .order("created_at", { ascending: false })
            .limit(1)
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
                    "question_order",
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
                    font-size:13px;
                    margin-bottom:15px;
                "
            >

                ← Back to Assessments

            </button>


            <div>

                <span
                    style="
                        font-size:13px;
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
                        font-size:13px;
                    "
                >
                    Build and manage the 100-question final assessment bank.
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
                        quizDescriptionValue(assessment?.description ||
                        "Final assessment for course completion.")
                    )}</textarea>

                    <div class="course-field" style="margin-top:10px"><label>Assessment Style</label><select id="finalAssessmentTheme"><option value="classic" ${quizThemeValue(assessment?.description)==="classic"?"selected":""}>Classic</option><option value="modern" ${quizThemeValue(assessment?.description)==="modern"?"selected":""}>Modern</option><option value="soft" ${quizThemeValue(assessment?.description)==="soft"?"selected":""}>Soft</option><option value="focus" ${quizThemeValue(assessment?.description)==="focus"?"selected":""}>Focus</option><option value="academic" ${quizThemeValue(assessment?.description)==="academic"?"selected":""}>Academic</option><option value="minimal" ${quizThemeValue(assessment?.description)==="minimal"?"selected":""}>Minimal</option></select>${quizOptionControlsHTML(assessment?.description || '', true)}</div>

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
                            font-size:13px;
                        "
                    >
                        Question Bank
                    </strong>

                    <span
                        style="
                            font-size:13px;
                            color:#cbd3e2;
                        "
                    >
                        Add up to 100 final assessment questions.
                    </span>

                </div>


                <strong
                    id="finalQuestionCounter"
                    style="
                        font-size:20px;
                        color:#D4AF37;
                    "
                >
                    ${questions.length}/100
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
                        font-size:13px;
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
                        font-size:13px;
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
                                font-size:13px;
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
                    font-size:13px;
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
                        font-size:13px;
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
                        font-size:13px;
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
                        font-size:13px;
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
        currentCount >= 100
    ) {

        alert(
            "The final assessment question bank cannot contain more than 100 questions."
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
            "/100";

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
        100
    ) {

        alert(
            "The final assessment cannot contain more than 100 questions."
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
                            packQuizDescription(description, document.getElementById("finalAssessmentTheme")?.value || "classic", document.getElementById("finalAssessmentOptionLayout")?.value || "vertical", document.getElementById("finalAssessmentOptionMarker")?.value || "letters"),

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
                            packQuizDescription(description, document.getElementById("finalAssessmentTheme")?.value || "classic", document.getElementById("finalAssessmentOptionLayout")?.value || "vertical", document.getElementById("finalAssessmentOptionMarker")?.value || "letters"),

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

                        question_order:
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
            closeAdminMobileMenu();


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
                            font-size:13px;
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
                            font-size:13px;
                        "
                    >
                        Review students who have passed the final assessment,
                        issue certificates, generate finished PDF certificates and manage
                        existing and revoked certificates.
                    </p>

                </div>


                <button type="button" id="bypassCertificateBtn" style="border:1px solid #d4af37;background:#fffaf0;color:#071D49;padding:9px 12px;border-radius:8px;cursor:pointer;font-size:13px;font-weight:800;margin-left:auto;margin-right:8px">+ Bypass Certificate</button>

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
                            font-size:13px;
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
                            font-size:13px;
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
                            font-size:13px;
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
                            font-size:13px;
                            color:#071D49;
                        "
                    >
                        Students Eligible for Certification
                    </strong>

                    <div
                        style="
                            margin-top:3px;
                            font-size:13px;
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
                        font-size:13px;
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
                        font-size:13px;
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
                            font-size:13px;
                            color:#071D49;
                        "
                    >
                        Issued Certificates
                    </strong>

                    <div
                        style="
                            margin-top:3px;
                            font-size:13px;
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
                        font-size:13px;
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


    const bypassButton = document.getElementById("bypassCertificateBtn");
    if (bypassButton) {
        bypassButton.addEventListener("click", function(){ showBypassCertificateForm(); });
    }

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
                font-size:13px;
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
                        font-size:13px;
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
                        font-size:13px;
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
                            font-size:13px;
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
                        category,
                        academy_code,
                        consult_code,
                        course_code,
                        is_free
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
                        font-size:13px;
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
                    font-size:13px;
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
                            font-size:13px;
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
                            font-size:13px;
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
                        font-size:13px;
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
                            font-size:13px;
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
                            font-size:13px;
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
                            font-size:13px;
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
                            font-size:13px;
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
                            font-size:13px;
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
                            font-size:13px;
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
                        font-size:13px;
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
                                    font-size:13px;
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
                                font-size:13px;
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


    const codeChoice = window.prompt("Choose the certificate type for this certificate:\n\nA = Academy (AEA)\nC = Consult (AEC)", "A");
    if(codeChoice===null) return;
    const normalizedCodeChoice=String(codeChoice).trim().toUpperCase();
    if(!["A","C"].includes(normalizedCodeChoice)){alert("Please enter A for Academy or C for Consult.");return;}
    const selectedCertificateCode=normalizedCodeChoice==="C"?candidate.course.consult_code:candidate.course.academy_code;
    if(!selectedCertificateCode){alert(normalizedCodeChoice==="C"?"This course does not have a Consult Code configured.":"This course does not have an Academy Certificate Code configured.");return;}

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
                    passMark,

                certificateCodeOverride:
                    selectedCertificateCode,

                certificateType:
                    normalizedCodeChoice === "C" ? "consult" : "academy",

                portalDeliveryEnabled: true

            });


        alert(
            "Certificate issued successfully.\n\n" +
            "Certificate Number:\n" +
            certificate.certificate_number +
            "\n\n" +
            (certificate.certificate_file_url
                ? "The finished PDF has been generated and stored automatically."
                : "The certificate record was created, but PDF generation needs a retry from the Certificates manager.")
        );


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
// OPEN CERTIFICATE FILE
// ==========================================

function openCertificateFile(fileUrl, certificateNumber = "") {
    if (certificateNumber) {
        const url = new URL("certificate.html?number=" + encodeURIComponent(certificateNumber) + "&from=admin", window.location.href).href;
        window.open(url, "_blank", "noopener,noreferrer");
        return;
    }
    if (!fileUrl) { alert("No certificate file has been attached yet."); return; }
    window.open(fileUrl, "_blank", "noopener,noreferrer");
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
                font-size:13px;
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
                        font-size:13px;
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


        container.querySelectorAll(".delete-revoked-certificate-btn").forEach(button=>button.addEventListener("click",()=>deleteRevokedCertificate(button.dataset.certificateId)));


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
        // GENERATE / REGENERATE PDF BUTTONS
        // ======================================
        container.querySelectorAll(".generate-certificate-pdf-btn").forEach(button=>{
            button.addEventListener("click", async ()=>{
                const id=button.dataset.certificateId;
                button.disabled=true; button.textContent="Generating…";
                try{
                    const cr=await supabase.from("certificates").select("*").eq("id",id).maybeSingle();
                    if(cr.error) throw cr.error;
                    if(!cr.data) throw new Error("Certificate record not found.");
                    const course=await supabase.from("courses").select("*").eq("id",cr.data.course_id).maybeSingle();
                    if(course.error) throw course.error;
                    if(!course.data) throw new Error("Course record not found.");
                    const finalCert=await generateAndStoreCertificatePdf(cr.data,course.data);
                    await sendCertificateEmail(finalCert);
                    alert("Certificate PDF generated successfully.");
                    await loadCertificatesManager();
                }catch(e){alert("Certificate PDF could not be generated.\n\n"+(e.message||e));button.disabled=false;button.textContent="Generate PDF";}
            });
        });


        container.querySelectorAll(".email-certificate-btn").forEach(button=>button.addEventListener("click",async()=>{
            const id=button.dataset.certificateId; const old=button.textContent; button.disabled=true; button.textContent="Sending…";
            try{
                const cr=await supabase.from("certificates").select("*").eq("id",id).maybeSingle(); if(cr.error)throw cr.error; if(!cr.data)throw new Error("Certificate record not found.");
                const course=await supabase.from("courses").select("*").eq("id",cr.data.course_id).maybeSingle(); if(course.error)throw course.error; if(!course.data)throw new Error("Course record not found.");
                let cert=cr.data; if(!cert.certificate_file_url) cert=await generateAndStoreCertificatePdf(cert,course.data);
                const sent=await sendCertificateEmail(cert);
                if(!sent) throw new Error("The email service did not confirm acceptance. If this is the first time this destination email is used, check FormSubmit's activation email for that address.");
                alert("Certificate email accepted for delivery to " + cert.student_email + ".");
            }catch(e){alert("Certificate email could not be confirmed.\n\n"+(e.message||e));}
            finally{button.disabled=false;button.textContent=old;}
        }));

        container.querySelectorAll(".download-certificate-file-btn").forEach(button=>{
            button.addEventListener("click", async ()=>{
                const id=button.closest(".certificate-record")?.dataset.certificateId;
                const oldText=button.textContent;
                button.disabled=true;button.textContent="Preparing…";
                try{
                    const cr=await supabase.from("certificates").select("*").eq("id",id).maybeSingle();
                    if(cr.error) throw cr.error;
                    if(!cr.data) throw new Error("Certificate record not found.");
                    const course=await supabase.from("courses").select("*").eq("id",cr.data.course_id).maybeSingle();
                    if(course.error) throw course.error;
                    if(!course.data) throw new Error("Course record not found.");
                    const fresh=await generateAndStoreCertificatePdf(cr.data,course.data);
                    const response=await fetch(fresh.certificate_file_url);
                    if(!response.ok) throw new Error("The certificate PDF could not be downloaded.");
                    const blob=await response.blob();
                    const url=URL.createObjectURL(blob);
                    const a=document.createElement("a");
                    a.href=url;
                    a.download=(fresh.certificate_number||"certificate")+".pdf";
                    a.rel="noopener";
                    document.body.appendChild(a);
                    a.click();
                    a.remove();
                    setTimeout(()=>URL.revokeObjectURL(url),1500);
                }catch(e){
                    // Mobile browsers may block programmatic Blob downloads. Open the
                    // already-generated public PDF as a reliable browser-level fallback.
                    const fallbackId=button.closest(".certificate-record")?.dataset.certificateId;
                    const fallback=await supabase.from("certificates").select("certificate_file_url").eq("id",fallbackId).maybeSingle();
                    if(fallback.data?.certificate_file_url){ window.open(fallback.data.certificate_file_url,"_blank","noopener,noreferrer"); }
                    else alert("The certificate PDF could not be downloaded.\n\n"+(e.message||e));
                }
                finally{button.disabled=false;button.textContent=oldText;}
            });
        });


        // ======================================
        // OPEN FILE BUTTONS
        // ======================================

        container.querySelectorAll(".open-certificate-file-btn").forEach(button=>{
            button.addEventListener("click", async ()=>{
                const number=button.dataset.certificateNumber || "";
                const fileUrl=button.dataset.fileUrl || "";
                if (number) {
                    openCertificateFile(fileUrl, number);
                    return;
                }
                if (fileUrl) {
                    openCertificateFile(fileUrl, "");
                    return;
                }
                alert("This certificate has no certificate number or file available.");
            });
        });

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
                    font-size:13px;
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
                            font-size:13px;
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
                            font-size:13px;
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
                        font-size:13px;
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
                            font-size:13px;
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
                            font-size:13px;
                            color:#071D49;
                            word-break:break-word;
                        "
                    >
                        ${escapeHTML(
                            certificate.certificate_number || certificate.revoked_certificate_number ||
                            "—"
                        )}
                    </strong>

                </div>


                <div>

                    <div
                        style="
                            font-size:13px;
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
                            font-size:13px;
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
                            font-size:13px;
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
                            font-size:13px;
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
                        font-size:13px;
                        color:#8991a2;
                        text-transform:uppercase;
                        margin-bottom:5px;
                    "
                >
                    Certificate File
                </div>


                <div
                    style="
                        font-size:13px;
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
                                    font-size:13px;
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

            <div style="margin-top:12px;display:flex;align-items:center;gap:8px;flex-wrap:wrap">
                <span style="font-size:13px;color:#8991a2;word-break:break-word">${escapeHTML(certificate.student_email || "No email")}</span>
                ${certificate.student_email && status === "issued" ? `<button type="button" class="email-certificate-btn" data-certificate-id="${escapeHTML(certificate.id)}" style="border:1px solid #cfe3d6;background:#eef9f2;color:#28764b;padding:6px 9px;border-radius:7px;cursor:pointer;font-size:12px;font-weight:700">✉ Send / Retry Email</button>` : ""}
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
                                font-size:13px;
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

                <button
                    type="button"
                    class="open-certificate-file-btn"
                    data-certificate-number="${escapeHTML(certificate.certificate_number || certificate.revoked_certificate_number || "")}"
                    data-file-url="${escapeHTML(certificate.certificate_file_url || "")}"
                    style="border:0;background:#071D49;color:white;padding:7px 10px;border-radius:6px;cursor:pointer;font-size:13px;font-weight:600;"
                >
                    View Certificate
                </button>

                <button
                    type="button"
                    class="download-certificate-file-btn"
                    data-certificate-id="${escapeHTML(certificate.id)}"
                    data-file-url="${escapeHTML(certificate.certificate_file_url || "")}"
                    data-file-name="${escapeHTML((certificate.certificate_number || "certificate") + ".pdf")}"
                    style="border:0;background:#f3ead0;color:#7d6415;padding:7px 10px;border-radius:6px;cursor:pointer;font-size:13px;font-weight:700;"
                >
                    Download PDF
                </button>

                <button
                    type="button"
                    class="generate-certificate-pdf-btn"
                    data-certificate-id="${escapeHTML(certificate.id)}"
                    style="border:0;background:#eef2f9;color:#071D49;padding:7px 10px;border-radius:6px;cursor:pointer;font-size:13px;font-weight:600;"
                >
                    Regenerate PDF
                </button>

                ${status === "revoked" ? `<button type="button" class="delete-revoked-certificate-btn" data-certificate-id="${escapeHTML(certificate.id)}" style="border:0;background:#f9eeee;color:#b13f3f;padding:7px 10px;border-radius:6px;cursor:pointer;font-size:13px;font-weight:700">Remove Revoked Record</button>` : ""}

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
                                    font-size:13px;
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
                                    font-size:13px;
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
// BYPASS CERTIFICATE ISSUANCE
// ==========================================
async function showBypassCertificateForm(){
    await ensureManagementModal();
    managementModal.classList.add("show");
    const body=managementModal.querySelector(".management-modal-body");
    const {data:courses,error}=await supabase.from("courses").select("id,title,course_code,academy_code,consult_code,certificate_templates,certificate_template_url,certificate_template_type,is_free,is_active").order("sort_order",{ascending:true}).order("created_at",{ascending:true});
    if(error){body.innerHTML=`<div style="padding:25px;color:#b13f3f">Unable to load courses.<br><br>${escapeHTML(error.message)}</div>`;return;}
    body.innerHTML=`<div style="padding:28px;max-width:820px"><button type="button" id="backFromBypass" style="border:0;background:transparent;color:#071D49;font-size:13px;cursor:pointer;margin-bottom:15px">← Back to Certificates</button><span style="font-size:13px;color:#D4AF37;font-weight:800;letter-spacing:.14em">ADMINISTRATOR OVERRIDE</span><h2 style="margin:5px 0;color:#071D49;font-size:22px">Issue Certificate Without Portal Completion</h2><p style="font-size:13px;color:#68758a;line-height:1.7">Select Academy (AEA) or Consult (AEC). The system will automatically use that course's matching certificate template and certificate-code prefix.</p><div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:20px"><div class="course-field"><label>First Name</label><input id="bypassFirstName" required placeholder="First name"></div><div class="course-field"><label>Middle Name (Optional)</label><input id="bypassMiddleName" placeholder="Middle name"></div><div class="course-field"><label>Last Name</label><input id="bypassLastName" required placeholder="Last name"></div><div class="course-field"><label>Student Email (Optional)</label><input id="bypassStudentEmail" type="email" placeholder="Leave blank if no email is available"><small style="display:block;margin-top:6px;color:#7b8495;font-size:12px;line-height:1.5">Optional. Used for certificate email delivery when provided.</small></div><div class="course-field"><label style="display:flex;align-items:center;gap:9px;cursor:pointer"><input id="bypassPortalDelivery" type="checkbox" style="width:18px;height:18px;accent-color:#2E8B57"><span>Also deliver to Student Portal</span></label><input id="bypassPortalContact" placeholder="Student email or phone number" style="margin-top:8px"><small style="display:block;margin-top:6px;color:#7b8495;font-size:12px;line-height:1.5">Optional. If selected, the system links the certificate to the matching student account and it appears under My Certificates with a notification.</small></div><div class="course-field" style="grid-column:1/-1"><label>Course</label><select id="bypassCourse">${(courses||[]).map(c=>`<option value="${escapeHTML(c.id)}" ${c.is_active===false?'disabled':''}>${escapeHTML(c.title)}${c.course_code?` — ${escapeHTML(c.course_code)}`:""}${c.is_active===false?' — INACTIVE':''}</option>`).join("")}</select></div><div class="course-field"><label>Certificate Type</label><select id="bypassCodeType"><option value="academy">Academy (AEA)</option><option value="consult">Consult (AEC)</option></select></div><div class="course-field"><label>Assessment Score (Optional)</label><input id="bypassScore" type="number" min="0" max="100" placeholder="e.g. 85"></div></div><div id="bypassTemplateStatus" style="margin-top:15px;padding:12px;border:1px solid #e5e9f0;background:#f8f9fc;border-radius:9px;font-size:13px;color:#596273"></div><div style="margin-top:18px;padding:14px;border:1px solid #eadb9e;background:#fffaf0;border-radius:10px;font-size:13px;color:#6c5a25;line-height:1.7">The selected certificate type determines both the certificate template and the certificate-number prefix. The separate CODE line is not printed on the certificate.</div><div style="display:flex;gap:10px;margin-top:18px"><button id="issueBypassBtn" type="button" style="border:0;background:#071D49;color:#fff;padding:11px 15px;border-radius:8px;cursor:pointer;font-size:13px;font-weight:800">Issue Certificate</button></div></div>`;
    const updateBypassStatus=()=>{
        const course=(courses||[]).find(c=>c.id===document.getElementById("bypassCourse")?.value);
        const type=document.getElementById("bypassCodeType")?.value||"academy";
        const t=course?.certificate_templates?.[type] || (type==="academy" && course?.certificate_template_url ? {url:course.certificate_template_url}:null);
        const code=type==="consult"?course?.consult_code:course?.academy_code;
        const box=document.getElementById("bypassTemplateStatus");
        if(!box)return;
        box.innerHTML=`<strong>${type==="consult"?"Consult (AEC)":"Academy (AEA)"}</strong> · ${course?.is_active===false?'<span style="color:#b13f3f;font-weight:800">INACTIVE — issuance disabled</span>':'<span style="color:#28764b;font-weight:800">ACTIVE</span>'} · Code: ${escapeHTML(code||"Not configured")} · Template: ${t?.url?"Ready":"Not uploaded"}`;
    };
    document.getElementById("backFromBypass")?.addEventListener("click",openCertificatesManager);
    document.getElementById("bypassCourse")?.addEventListener("change",updateBypassStatus);
    document.getElementById("bypassCodeType")?.addEventListener("change",updateBypassStatus);
    updateBypassStatus();
    document.getElementById("issueBypassBtn")?.addEventListener("click",async()=>{
        try{
            const firstName=document.getElementById("bypassFirstName")?.value.trim() || "";
            const middleName=document.getElementById("bypassMiddleName")?.value.trim() || "";
            const lastName=document.getElementById("bypassLastName")?.value.trim() || "";
            const studentName=[firstName,middleName,lastName].filter(Boolean).join(" ").replace(/\s+/g," ").trim();
            const studentEmail=document.getElementById("bypassStudentEmail").value.trim()||null;
            const portalDeliveryEnabled=!!document.getElementById("bypassPortalDelivery")?.checked;
            const portalContact=document.getElementById("bypassPortalContact")?.value.trim()||studentEmail;
            const courseId=document.getElementById("bypassCourse").value;
            const codeType=document.getElementById("bypassCodeType").value;
            const scoreRaw=document.getElementById("bypassScore").value.trim();
            if(!studentName||!courseId)throw new Error("Student name and course are required.");
            const course=(courses||[]).find(c=>c.id===courseId);
            if(!course)throw new Error("Selected course could not be found.");
            if(course.is_active === false) throw new Error("This course is inactive. Activate the course before issuing certificates.");
            const certificateType=codeType==="consult"?"consult":"academy";
            const code=certificateType==="consult"?course.consult_code:course.academy_code;
            const template=course.certificate_templates?.[certificateType] || (certificateType==="academy" && course.certificate_template_url ? {url:course.certificate_template_url,type:course.certificate_template_type}:null);
            if(!code)throw new Error(certificateType==="consult"?"This course has no Consult Code configured yet.":"This course has no Academy Certificate Code configured yet.");
            if(!template?.url)throw new Error(`This course does not have a ${certificateType==="consult"?"Consult":"Academy"} certificate template uploaded yet.`);
            const score=scoreRaw===""?null:Number(scoreRaw);
            if(score!==null&&(score<0||score>100))throw new Error("Assessment score must be between 0 and 100.");
            let registeredStudentId = null;
            if (portalDeliveryEnabled) {
                if (!portalContact) throw new Error("Enter the student's email or phone number to deliver the certificate to the Student Portal.");
                let pr = await supabase.from("profiles").select("id,email,phone,full_name").ilike("email", portalContact).limit(1).maybeSingle();
                if (pr.error) throw pr.error;
                if (!pr.data) pr = await supabase.from("profiles").select("id,email,phone,full_name").eq("phone", portalContact).limit(1).maybeSingle();
                if (pr.error) throw pr.error;
                registeredStudentId = pr.data?.id || null;
                if (!registeredStudentId) throw new Error("No registered student account matches that email or phone number. The certificate was not issued.");
            }
            const btn=document.getElementById("issueBypassBtn");btn.disabled=true;btn.textContent="Issuing…";
            const cert=await issueCertificate({studentId:registeredStudentId,studentName,studentEmail,courseId,courseName:course.title,assessmentId:null,assessmentScore:score,passMark:0,bypass:true,certificateCodeOverride:code,certificateType,portalDeliveryEnabled});
            const emailNote = studentEmail ? (cert._emailSent ? "\n\nEmail: sent successfully." : "\n\nEmail: the certificate was issued, but the email service did not confirm delivery. The PDF is available in the Certificates section for download.") : "\n\nEmail: not sent (no email was provided)."; const portalNote = portalDeliveryEnabled ? "\nStudent Portal: linked successfully." : "\nStudent Portal: not linked (optional delivery was not selected).";
            alert(`Certificate issued successfully.\n\nCertificate Number: ${cert.certificate_number}${emailNote}${portalNote}`);
            await openCertificatesManager();
        }catch(e){alert("Certificate could not be issued.\n\n"+(e.message||e));const btn=document.getElementById("issueBypassBtn");if(btn){btn.disabled=false;btn.textContent="Issue Certificate"}}
    });
}

// ==========================================
// DELETE REVOKED CERTIFICATE RECORD
// ==========================================
async function deleteRevokedCertificate(certificateId){
    if(!certificateId) return;
    if(!confirm("Permanently remove this revoked certificate record from the database?\n\nThis cannot be undone.")) return;
    try{
        const r=await supabase.from("certificates").select("status,certificate_file_url").eq("id",certificateId).maybeSingle();
        if(r.error) throw r.error;
        if(String(r.data?.status||"").toLowerCase()!=="revoked") throw new Error("Only revoked certificates can be removed.");
        if(r.data?.certificate_file_url){
            const marker="/storage/v1/object/public/certificate-files/";
            const idx=r.data.certificate_file_url.indexOf(marker);
            if(idx>=0){const path=decodeURIComponent(r.data.certificate_file_url.slice(idx+marker.length));await supabase.storage.from("certificate-files").remove([path]);}
        }
        const d=await supabase.from("certificates").delete().eq("id",certificateId);
        if(d.error) throw d.error;
        alert("Revoked certificate record removed successfully.");
        await loadCertificatesManager();
        await loadCertificateCandidates();
    }catch(e){alert("The revoked certificate could not be removed.\n\n"+(e.message||e));}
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
            "The certificate will remain in the database as REVOKED. Its certificate number will be released for reuse by the next certificate issued for the same course."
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

        const existing = await supabase.from("certificates").select("certificate_number,revoked_certificate_number,status").eq("id", certificateId).maybeSingle();
        if (existing.error) throw existing.error;
        const releasedNumber = existing.data?.certificate_number || existing.data?.revoked_certificate_number || null;
        if (!releasedNumber) throw new Error("This certificate has no certificate number and cannot be revoked safely.");

        const result =
            await supabase

                .from("certificates")

                .update({

                    status:
                        "revoked",

                    revoked_certificate_number: releasedNumber,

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

async function generateCertificateNumber(courseId = null, certificateType = "academy") {
    const { data, error } = await supabase.rpc("next_certificate_number", { p_course_id: courseId, p_certificate_type: certificateType });
    if (error || !data) {
        throw error || new Error("The certificate numbering service is unavailable.");
    }
    return String(data);
}


// ==========================================
// GENERATE + STORE FINISHED CERTIFICATE PDF
// ==========================================
async function generateAndStoreCertificatePdf(certificate, course) {
    if (!certificate || !course) throw new Error("Certificate and course data are required for PDF generation.");
    const verificationNumber = certificate.certificate_number || certificate.revoked_certificate_number || certificate.id;
    const verificationUrl = new URL("../portal/verify.html?number=" + encodeURIComponent(verificationNumber), window.location.href).href;
    const { buildCertificatePdfBlob } = await getCertificateRenderer();
    const blob = await buildCertificatePdfBlob({ certificate, course, verificationUrl });
    const safeNumber = String(certificate.certificate_number || certificate.id).replace(/[^a-zA-Z0-9_-]/g, "_");
    const path = `issued/${safeNumber}-${crypto.randomUUID ? crypto.randomUUID() : Date.now()}.pdf`;
    const upload = await supabase.storage.from("certificate-files").upload(path, blob, {
        contentType: "application/pdf",
        upsert: false
    });
    if (upload.error) throw upload.error;
    const publicUrl = supabase.storage.from("certificate-files").getPublicUrl(path).data.publicUrl;
    const update = await supabase.from("certificates").update({
        certificate_file_url: publicUrl,
        updated_at: new Date().toISOString()
    }).eq("id", certificate.id).select().single();
    if (update.error) throw update.error;
    return update.data;
}

async function submitFormSubmitEmail(recipient, payload) {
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
                let result = null;
                try { result = await response.json(); } catch (_) {}
                if (result && result.success === false) {
                    console.warn("FormSubmit rejected the message:", result.message || "unknown reason");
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

    // Mobile/network/browser fallback: submit through a hidden iframe using the
    // normal FormSubmit endpoint. This does not navigate the Academy page and works
    // when fetch/CORS is the part that failed.
    try {
        const frameName = "andromeda_formsubmit_" + Date.now();
        const iframe = document.createElement("iframe");
        iframe.name = frameName;
        iframe.style.display = "none";
        document.body.appendChild(iframe);
        const form = document.createElement("form");
        form.method = "POST";
        form.action = "https://formsubmit.co/" + encodeURIComponent(email);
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
        setTimeout(() => { form.remove(); iframe.remove(); }, 12000);
        return true;
    } catch (fallbackError) {
        console.warn("FormSubmit fallback failed:", fallbackError);
        return false;
    }
}

async function sendCertificateEmail(certificate) {
    const email = String(certificate?.student_email || "").trim();
    if (!email || !certificate?.certificate_file_url) return false;
    const sent = await submitFormSubmitEmail(email, {
        _subject: `ANDROMEDA ESHS Certificate — ${certificate.course_name || "Course"}`,
        name: certificate.student_name || "Student",
        email,
        message: `Congratulations ${certificate.student_name || "Student"}. Your certificate for ${certificate.course_name || "the course"} has been issued.\n\nIssue Date: ${certificate.issue_date ? new Date(certificate.issue_date).toLocaleDateString() : new Date().toLocaleDateString()}\n\nDownload your official certificate PDF: ${certificate.certificate_file_url}`
    });
    if (!sent) console.warn("Certificate email could not be sent through FormSubmit.");
    return sent;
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

    passMark = 50,

    bypass = false,

    certificateCodeOverride = null,

    certificateType = "academy",

    portalDeliveryEnabled = null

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

    if (studentId && !studentEmail) {
        const profileEmail = await supabase.from("profiles").select("email").eq("id", studentId).maybeSingle();
        if (!profileEmail.error) studentEmail = profileEmail.data?.email || null;
    }

    // Normal portal issuance is automatically linked. Bypass issuance links only when
    // the administrator explicitly selected Student Portal delivery.
    if (portalDeliveryEnabled === null) portalDeliveryEnabled = !!studentId;
    if (!studentId && portalDeliveryEnabled && studentEmail) {
        const registered = await supabase.from("profiles").select("id,email,full_name").ilike("email", String(studentEmail).trim()).limit(1).maybeSingle();
        if (registered.error) throw registered.error;
        if (registered.data?.id) studentId = registered.data.id;
    }


    if (
        !bypass &&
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
    const normalizedCertificateType = String(certificateType || "academy").toLowerCase() === "consult" ? "consult" : "academy";

    let existingQuery = supabase
        .from("certificates")
        .select("id,certificate_number,status")
        .eq("course_id", courseId)
        .eq("certificate_type", normalizedCertificateType)
        .eq("status", "issued");

    if (studentId) {
        existingQuery = existingQuery.eq("student_id", studentId);
    } else if (studentEmail) {
        existingQuery = existingQuery.eq("student_email", studentEmail);
    } else if (!bypass) {
        existingQuery = existingQuery.eq("student_name", studentName);
    } else {
        // A bypass learner may not have an email or portal account. Do not
        // block the administrator simply because the course has other certificates.
        existingQuery = existingQuery.eq("student_name", studentName);
    }

    const existingResult = await existingQuery.limit(1);
    if (existingResult.error) throw existingResult.error;
    if ((existingResult.data || []).length) {
        throw new Error("A certificate already exists for this student and course. Review the existing certificate instead of creating a duplicate.");
    }


    // ======================================
    // COURSE + TEMPLATE VALIDATION
    // ======================================
    const courseCodeResult = await supabase.from("courses").select("*").eq("id",courseId).maybeSingle();
    if (courseCodeResult.error) throw courseCodeResult.error;
    if (!courseCodeResult.data) throw new Error("The selected course could not be found.");
    if (courseCodeResult.data.is_active === false) throw new Error("Certificate issuance is blocked because this course is inactive.");
    const templateProfile = courseCodeResult.data?.certificate_templates?.[normalizedCertificateType] || (normalizedCertificateType === "academy" && courseCodeResult.data?.certificate_template_url ? {url:courseCodeResult.data.certificate_template_url,type:courseCodeResult.data.certificate_template_type}:null);
    if (!templateProfile?.url || !String(templateProfile?.type || "image/png").toLowerCase().startsWith("image/")) {
        throw new Error(`Certificate issuance is blocked because ${courseCodeResult.data.title || courseName} does not have a valid ${normalizedCertificateType === "consult" ? "Consult" : "Academy"} PNG/JPG/JPEG certificate template.`);
    }

    const courseCode = certificateCodeOverride || (normalizedCertificateType === "consult" ? courseCodeResult.data?.consult_code : courseCodeResult.data?.academy_code) || null;
    if (!courseCode) throw new Error(`No ${normalizedCertificateType === "consult" ? "Consult" : "Academy"} certificate code is configured for this course.`);

    // ======================================
    // GENERATE SEQUENTIAL CERTIFICATE NUMBER
    // ======================================
    const certificateNumber = await generateCertificateNumber(courseId, normalizedCertificateType);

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

                portal_delivery_enabled:
                    !!portalDeliveryEnabled,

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

                certificate_type:
                    normalizedCertificateType,

                certificate_code:
                    courseCode,

                // The finished PDF is generated immediately after this record is created.
                certificate_file_url: null,

                status:
                    "issued"

            })

            .select()

            .single();


    if (result.error) {

        throw result.error;

    }


    let finalCertificate = result.data;
    finalCertificate._emailSent = false;
    try {
        finalCertificate = await generateAndStoreCertificatePdf(finalCertificate, courseCodeResult.data);
        finalCertificate._emailSent = studentEmail ? await sendCertificateEmail(finalCertificate) : false;
    } catch (pdfError) {
        console.error("Certificate PDF generation failed:", pdfError);
        console.warn("Certificate was recorded but the PDF could not be generated yet. Use Generate PDF in the Certificates manager to retry.");
    }

    return finalCertificate;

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
            closeAdminMobileMenu();


            openCertificatesManager();

        }
    );

}

// Revalidate the administrator session when the browser restores this page.
// Do not reload dashboard data during normal Back/Forward navigation.
window.addEventListener("pageshow", event => {
    if (event.persisted) {
        checkSession();
    }
});

window.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") {
        checkSession();
    }
});

window.addEventListener("popstate", () => {
    if (location.pathname.endsWith("/admin.html") || location.pathname.endsWith("admin.html")) {
        checkSession();
    }
});
// ==========================================
// START
// ==========================================
checkSession({ loadData: true }).then(()=>{
    const returnTarget=new URLSearchParams(window.location.search).get("return");
    if(returnTarget==="certificates" && certificatesNavBtn){
        setActiveAdminNav(certificatesNavBtn);
        openCertificatesManager();
        // Clean the routing hint so a normal refresh does not reopen the modal.
        window.history.replaceState({},document.title,"admin.html");
    }
});

// ==========================================
// VACANCY MANAGEMENT
// ==========================================
const vacanciesNavBtn=document.getElementById("vacanciesNavBtn");
if(vacanciesNavBtn){vacanciesNavBtn.addEventListener("click",()=>{setActiveAdminNav(vacanciesNavBtn);openVacanciesManager();});}
async function openVacanciesManager(){if(!managementModal)return;managementModal.classList.add("show");const body=managementModal.querySelector(".management-modal-body");body.innerHTML=`<div style="padding:25px"><div style="display:flex;justify-content:space-between;gap:12px;align-items:center;flex-wrap:wrap"><div><div style="font-size:13px;color:#D4AF37;font-weight:800;letter-spacing:.14em">RECRUITMENT</div><h2 style="margin:4px 0;color:#071D49">Vacancies</h2><p style="font-size:13px;color:#8991a2">Create and publish vacancies and connect each one to a Google Form.</p></div><button id="addVacancyAdmin" style="border:0;background:#071D49;color:#fff;padding:10px 13px;border-radius:8px;font-size:13px;cursor:pointer">+ Add Vacancy</button></div><div id="vacancyAdminList" style="margin-top:18px">Loading vacancies…</div></div>`;document.getElementById("addVacancyAdmin").onclick=()=>showVacancyForm();await loadVacancyAdminList();}
async function loadVacancyAdminList(){const box=document.getElementById("vacancyAdminList");if(!box)return;const {data,error}=await supabase.from("vacancies").select("*").order("created_at",{ascending:false});if(error){box.textContent=error.message;return}box.innerHTML=(data||[]).map(v=>`<div style="padding:14px;border:1px solid #e5e9f0;border-radius:10px;margin-bottom:9px"><strong style="color:#071D49;font-size:13px">${escapeHTML(v.title)}</strong><div style="font-size:13px;color:#8991a2;margin:4px 0">${escapeHTML(v.status||"draft")} · ${escapeHTML(v.deadline||"No deadline")}</div><p style="font-size:13px;color:#596273;line-height:1.6">${escapeHTML(v.description||"")}</p><div style="display:flex;gap:6px"><button class="edit-vac" data-id="${escapeHTML(v.id)}" style="border:0;background:#071D49;color:#fff;padding:6px 9px;border-radius:6px;font-size:13px">Edit</button><button class="del-vac" data-id="${escapeHTML(v.id)}" style="border:0;background:#f8eaea;color:#b13f3f;padding:6px 9px;border-radius:6px;font-size:13px">Delete</button></div></div>`).join("")||'<div style="padding:25px;text-align:center;color:#8991a2;font-size:13px">No vacancies yet.</div>';box.querySelectorAll(".edit-vac").forEach(b=>b.onclick=async()=>{const {data}=await supabase.from("vacancies").select("*").eq("id",b.dataset.id).maybeSingle();if(data)showVacancyForm(data)});box.querySelectorAll(".del-vac").forEach(b=>b.onclick=async()=>{if(!confirm("Delete this vacancy?"))return;const r=await supabase.from("vacancies").delete().eq("id",b.dataset.id);if(r.error)alert(r.error.message);else loadVacancyAdminList()})}
function showVacancyForm(v=null){const body=managementModal.querySelector(".management-modal-body");body.innerHTML=`<div style="padding:25px"><div style="font-size:13px;color:#D4AF37;font-weight:800">VACANCY ${v?"EDIT":"POST"}</div><h2 style="margin:4px 0;color:#071D49">${v?"Edit Vacancy":"Add Vacancy"}</h2><div style="display:grid;gap:10px;margin-top:16px"><input id="vacTitle" placeholder="Vacancy title" value="${escapeHTML(v?.title||"")}" style="padding:10px;border:1px solid #dfe4ec;border-radius:8px"><textarea id="vacDescription" rows="5" placeholder="Vacancy description" style="padding:10px;border:1px solid #dfe4ec;border-radius:8px">${escapeHTML(v?.description||"")}</textarea><input id="vacDeadline" type="date" value="${escapeHTML(v?.deadline||"")}" style="padding:10px;border:1px solid #dfe4ec;border-radius:8px"><input id="vacFormUrl" type="url" placeholder="Google Forms application URL" value="${escapeHTML(v?.google_form_url||"")}" style="padding:10px;border:1px solid #dfe4ec;border-radius:8px"><select id="vacStatus" style="padding:10px;border:1px solid #dfe4ec;border-radius:8px"><option value="draft" ${v?.status==="draft"?"selected":""}>Draft</option><option value="published" ${v?.status==="published"?"selected":""}>Published</option><option value="closed" ${v?.status==="closed"?"selected":""}>Closed</option></select><div style="display:flex;gap:8px"><button id="saveVacancy" style="border:0;background:#071D49;color:#fff;padding:10px 13px;border-radius:8px;font-size:13px">Save Vacancy</button><button id="backVacancies" type="button" style="border:1px solid #dfe4ec;background:#fff;padding:10px 13px;border-radius:8px;font-size:13px">Back</button></div><div id="vacMsg" style="font-size:13px"></div></div></div>`;document.getElementById("backVacancies").onclick=loadVacanciesManager;document.getElementById("saveVacancy").onclick=async()=>{const payload={title:document.getElementById("vacTitle").value.trim(),description:document.getElementById("vacDescription").value.trim(),deadline:document.getElementById("vacDeadline").value||null,google_form_url:document.getElementById("vacFormUrl").value.trim(),status:document.getElementById("vacStatus").value};if(!payload.title||!payload.google_form_url){document.getElementById("vacMsg").textContent="Title and Google Form URL are required.";return}const r=v?await supabase.from("vacancies").update(payload).eq("id",v.id):await supabase.from("vacancies").insert(payload);if(r.error)document.getElementById("vacMsg").textContent=r.error.message;else loadVacanciesManager()};}
async function loadVacanciesManager(){await openVacanciesManager()}
