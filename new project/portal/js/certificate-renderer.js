/*
 * ANDROMEDA ESHS CERTIFICATE RENDERER
 *
 * The uploaded certificate artwork is treated as a PIXEL-PRESERVED background.
 * We never rebuild the design with HTML. We only draw the administrator-approved
 * dynamic fields on a canvas and export that canvas as an A4 landscape PDF.
 * Name-line precision patch V15.1: preserves the designer's actual rule when
 * it sits immediately above the next printed sentence.
 */

const SCRIPT_CACHE = new Map();

function loadScript(src, globalName) {
    if (globalName && window[globalName]) return Promise.resolve(window[globalName]);
    if (SCRIPT_CACHE.has(src)) return SCRIPT_CACHE.get(src);

    const promise = new Promise((resolve, reject) => {
        const existing = document.querySelector(`script[data-andromeda-lib="${src}"]`);
        if (existing) {
            existing.addEventListener("load", () => resolve(globalName ? window[globalName] : true), { once: true });
            existing.addEventListener("error", reject, { once: true });
            return;
        }
        const script = document.createElement("script");
        script.src = src;
        script.async = true;
        script.dataset.andromedaLib = src;
        script.onload = () => {
            if (globalName && !window[globalName]) reject(new Error(`${globalName} did not load.`));
            else resolve(globalName ? window[globalName] : true);
        };
        script.onerror = () => reject(new Error(`Unable to load certificate library: ${src}`));
        document.head.appendChild(script);
    });

    SCRIPT_CACHE.set(src, promise);
    return promise;
}

export async function loadJsPdf() {
    await loadScript("https://cdn.jsdelivr.net/npm/jspdf@2.5.2/dist/jspdf.umd.min.js", "jspdf");
    return window.jspdf?.jsPDF || window.jsPDF;
}

export async function loadQrCode() {
    return loadScript("https://cdn.jsdelivr.net/npm/qrcodejs@1.0.0/qrcode.min.js", "QRCode");
}

// Generate a QR image as a data URL. This helper is intentionally exported so
// every certificate-generation path uses the same QR implementation.
export async function createQrDataUrl(text, size = 360) {
    const QRCodeCtor = await loadQrCode();
    const QR = QRCodeCtor || window.QRCode;
    if (typeof QR !== "function") {
        throw new Error("QR code generator could not be loaded.");
    }

    const holder = document.createElement("div");
    holder.style.position = "fixed";
    holder.style.left = "-10000px";
    holder.style.top = "-10000px";
    holder.style.width = `${size}px`;
    holder.style.height = `${size}px`;
    holder.style.opacity = "0";
    holder.setAttribute("aria-hidden", "true");
    document.body.appendChild(holder);

    try {
        new QR(holder, {
            text: String(text || ""),
            width: size,
            height: size,
            colorDark: "#000000",
            colorLight: "#ffffff",
            correctLevel: QR.CorrectLevel?.H ?? 2
        });

        // qrcodejs creates its canvas/image asynchronously in some browsers.
        await new Promise(resolve => setTimeout(resolve, 40));

        const canvas = holder.querySelector("canvas");
        if (canvas) return canvas.toDataURL("image/png");

        const image = holder.querySelector("img");
        if (image?.src) {
            if (!image.complete) {
                await new Promise((resolve, reject) => {
                    image.onload = resolve;
                    image.onerror = reject;
                });
            }
            return image.src;
        }

        throw new Error("QR code image could not be generated.");
    } finally {
        holder.remove();
    }
}

export async function loadTesseract() {
    await loadScript("https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js", "Tesseract");
    return window.Tesseract;
}

export function isImageTemplate(course) {
    const type = String(course?.certificate_template_type || "").toLowerCase();
    const url = String(course?.certificate_template_url || "");
    return type.startsWith("image/") || /\.(png|jpe?g|webp|gif|bmp|avif)(\?|$)/i.test(url);
}

function imageFromUrl(url) {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = "anonymous";
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error("The certificate template image could not be loaded. Check that the Supabase certificate-templates bucket is public."));
        img.src = url;
    });
}

function imageFromFile(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => imageFromUrl(reader.result).then(resolve).catch(reject);
        reader.onerror = () => reject(new Error("The certificate template file could not be read."));
        reader.readAsDataURL(file);
    });
}

function clamp(v, min, max) {
    return Math.max(min, Math.min(max, Number(v)));
}

function pct(v, total) {
    return Number(v || 0) * total / 100;
}

function formatDate(value) {
    if (!value) return new Date().toLocaleDateString(undefined, { day: "2-digit", month: "long", year: "numeric" });
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return String(value);
    return d.toLocaleDateString(undefined, { day: "2-digit", month: "long", year: "numeric" });
}

async function ensureCertificateNameFont() {
    const id = "andromeda-baskerville-name";
    let link = document.getElementById(id);
    if (!link) {
        link = document.createElement("link");
        link.id = id;
        link.rel = "stylesheet";
        link.href = "https://fonts.googleapis.com/css2?family=Baskervville:ital,wght@1,400&display=swap";
        document.head.appendChild(link);
    }
    try {
        if (link.sheet === null) {
            await new Promise(resolve => {
                let done=false;
                const finish=()=>{if(!done){done=true;resolve();}};
                link.addEventListener("load",finish,{once:true});
                link.addEventListener("error",finish,{once:true});
                setTimeout(finish,5000);
            });
        }
    } catch (_) {}
    try {
        await document.fonts.ready;
        await document.fonts.load('italic 56px "Baskervville"');
        for(let i=0;i<8 && !document.fonts.check('italic 56px "Baskervville"');i++){
            await new Promise(r=>setTimeout(r,100));
            await document.fonts.ready;
        }
    } catch (_) {}
}

function getTemplateProfile(course, certificateType = "academy") {
    const type = String(certificateType || "academy").toLowerCase() === "consult" ? "consult" : "academy";
    const saved = course?.certificate_templates?.[type] || null;
    if (saved?.url) return saved;

    // Backward compatibility: the V13 single-template field becomes the Academy slot.
    if (type === "academy" && course?.certificate_template_url) {
        return {
            url: course.certificate_template_url,
            type: course.certificate_template_type,
            qrX: course.certificate_qr_x, qrY: course.certificate_qr_y, qrSize: course.certificate_qr_size,
            nameX: course.certificate_name_x, nameY: course.certificate_name_y, nameFont: course.certificate_name_font_size,
            numberX: course.certificate_number_x, numberY: course.certificate_number_y,
            dateX: course.certificate_date_x, dateY: course.certificate_date_y
        };
    }
    return null;
}

function getCourseLayout(course, width, height, certificateType = "academy") {
    const sx = width / 1536;
    const t = getTemplateProfile(course, certificateType) || {};
    return {
        name: { x: clamp(t.nameX ?? 50, 5, 95), y: clamp(t.nameY ?? 53.0, 5, 95), width: clamp(t.nameWidth ?? 48, 20, 75), font: Number(t.nameFont || Math.round(44 * sx)) },
        qr: { x: clamp(t.qrX ?? 15.3, 2, 98), y: clamp(t.qrY ?? 70.4, 2, 98), size: clamp(t.qrSize ?? 9.79, 4, 20) },
        number: { x: clamp(t.numberValueX ?? ((t.numberX != null) ? Number(t.numberX) + 1.5 : 81), 5, 95), y: clamp(t.numberY ?? 80.4, 5, 95), maxWidth: Number(t.numberMaxWidth || 0) || null },
        date: { x: clamp(t.dateValueX ?? ((t.dateX != null) ? Number(t.dateX) + 1.5 : 80), 5, 95), y: clamp(t.dateY ?? 83.7, 5, 95), maxWidth: Number(t.dateMaxWidth || 0) || null }
    };
}

function fitText(ctx, text, maxWidth, initialSize, family = "Arial", weight = "700", minSize = 10, style = "normal") {
    let size = Math.max(minSize, Number(initialSize) || 10);
    while (size > minSize) {
        ctx.font = `${style} ${weight} ${size}px ${family}`;
        if (ctx.measureText(text).width <= maxWidth) return size;
        size -= 1;
    }
    return size;
}

function normalizeOcrText(value) {
    return String(value || "").toLowerCase().replace(/[^a-z0-9]/g, "");
}

function looksLikeCertificateLabel(value) {
    const t = normalizeOcrText(value);
    if (!t) return false;
    if (t === "certificate" || t === "certificat" || t === "certificateno" || t === "certificatenumber") return true;
    // OCR often mangles the small printed label (for example CERTIFICATE NO: can
    // become CERTIFIGAEENO). Treat a strong certificate-like token as the label,
    // but never treat an AEA/AEC certificate value as a label.
    if (/^(?:cert|certif|certific)[a-z]{2,}(?:no|num|number|eno)$/.test(t)) return true;
    return t.startsWith("certif") && (t.includes("no") || t.includes("num"));
}

function wordCenterY(word, height) {
    return ((word.bbox.y0 + word.bbox.y1) / 2) / height * 100;
}

function sameLine(a, b, height, tolerancePct = 2.2) {
    return Math.abs(wordCenterY(a, height) - wordCenterY(b, height)) <= tolerancePct;
}

function collectLabelAndValue(words, labelMatcher, width, height, minY = 68, maxY = 94) {
    const candidates = words.filter(w => {
        const y = wordCenterY(w, height);
        return y >= minY && y <= maxY && labelMatcher(normalizeOcrText(w.text));
    });
    if (!candidates.length) return null;

    // Pick the label nearest the lower information block, then work strictly from
    // that label to the next field label. This is important when CERTIFICATE NO:
    // and DATE: share the same horizontal row: neither field is allowed to consume
    // the other's value.
    candidates.sort((a, b) => Math.abs(wordCenterY(a, height) - 82) - Math.abs(wordCenterY(b, height)) || a.bbox.x0 - b.bbox.x0);
    const anchor = candidates[0];
    const anchorY = wordCenterY(anchor, height);

    let labelWords = [anchor];
    const anchorToken = normalizeOcrText(anchor.text);
    if (anchorToken === "certificate" || anchorToken === "certificat") {
        const extras = words
            .filter(w => w !== anchor && sameLine(w, anchor, height, 1.35) && /^(no|number|num)$/.test(normalizeOcrText(w.text)) && w.bbox.x0 >= anchor.bbox.x1)
            .sort((a,b) => a.bbox.x0 - b.bbox.x0);
        if (extras.length && extras[0].bbox.x0 - anchor.bbox.x1 <= width * 0.045) labelWords.push(extras[0]);
    }

    const labelLeft = Math.min(...labelWords.map(w => w.bbox.x0));
    const labelRight = Math.max(...labelWords.map(w => w.bbox.x1));
    const y0 = Math.min(...labelWords.map(w => w.bbox.y0));
    const y1 = Math.max(...labelWords.map(w => w.bbox.y1));

    // Find the nearest competing field label to the right on the same line.
    // DATE and CERTIFICATE NO therefore form two independent rectangles.
    const nextLabels = words.filter(w => {
        if (labelWords.includes(w)) return false;
        if (!sameLine(w, anchor, height, 1.35)) return false;
        if (w.bbox.x0 <= labelRight) return false;
        const t = normalizeOcrText(w.text);
        return t === "date" || t === "certificate" || t === "certificat";
    }).sort((a,b) => a.bbox.x0 - b.bbox.x0);
    const nextLabelLeft = nextLabels.length ? nextLabels[0].bbox.x0 : width * 0.985;

    const valueWords = words
        .filter(w => {
            if (labelWords.includes(w)) return false;
            if (!sameLine(w, anchor, height, 1.35)) return false;
            if (w.bbox.x0 <= labelRight + width * 0.004) return false;
            if (w.bbox.x0 >= nextLabelLeft - width * 0.004) return false;
            if (w.bbox.x0 >= width * 0.985) return false;
            // Never treat another dynamic field's existing value as this field's value.
            const raw = String(w.text || '').trim();
            if (/^(?:AEA|AEC)-[A-Z0-9]+-\d{4}-\d{3}$/i.test(raw)) return false;
            return true;
        })
        .sort((a,b) => a.bbox.x0 - b.bbox.x0);

    // Keep only a tight contiguous value run.
    let contiguous = [];
    let previousRight = labelRight;
    for (const w of valueWords) {
        const gap = w.bbox.x0 - previousRight;
        if (contiguous.length && gap > width * 0.022) break;
        contiguous.push(w);
        previousRight = w.bbox.x1;
    }

    const fieldRight = nextLabels.length
        ? Math.max(labelRight + width * 0.01, nextLabelLeft - width * 0.008)
        : width * 0.985;
    const valueLeft = Math.min(fieldRight - width * 0.03, labelRight + Math.max(8, width * 0.012));
    const valueRight = contiguous.length
        ? Math.min(fieldRight, Math.max(...contiguous.map(w => w.bbox.x1)))
        : fieldRight;
    const valueTop = contiguous.length ? Math.min(...contiguous.map(w => w.bbox.y0)) : y0;
    const valueBottom = contiguous.length ? Math.max(...contiguous.map(w => w.bbox.y1)) : y1;

    const lineWords = words.filter(w => sameLine(w, anchor, height, 1.35)).sort((a,b)=>a.bbox.x0-b.bbox.x0);

    return {
        labelLeft,
        labelRight,
        y: (y0 + y1) / 2,
        valueLeft,
        valueRight,
        valueTop,
        valueBottom,
        hasExistingValue: contiguous.length > 0,
        labelY: (y0 + y1) / 2,
        lineWords,
        nextLabelLeft,
        fieldRight
    };
}

function findCertificateNumberWord(words, height) {
    const pattern = /^(?:AEA|AEC)-[A-Z0-9]+-\d{4}-\d{3}$/i;
    return words
        .filter(w => {
            const y = wordCenterY(w, height);
            return y >= 68 && y <= 92 && pattern.test(String(w.text || '').trim());
        })
        .sort((a, b) => a.bbox.y0 - b.bbox.y0 || b.bbox.x0 - a.bbox.x0)[0] || null;
}

function findDateWordGroup(words, height) {
    const months = /^(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)$/i;
    const numeric = /^(?:\d{1,2}[\/-]\d{1,2}[\/-]\d{2,4}|\d{4}[\/-]\d{1,2}[\/-]\d{1,2})$/;
    const candidates = words.filter(w => {
        const y = wordCenterY(w, height);
        return y >= 68 && y <= 92 && (months.test(String(w.text || '').trim()) || numeric.test(String(w.text || '').trim()) || /^\d{4}$/.test(String(w.text || '').trim()));
    });
    return candidates.sort((a, b) => a.bbox.y0 - b.bbox.y0 || a.bbox.x0 - b.bbox.x0);
}

function drawFittedCentered(ctx, text, x, y, maxWidth, initialSize, options = {}) {
    const family = options.family || "Arial";
    const weight = options.weight || "700";
    const style = options.style || "normal";
    const color = options.color || "#071d49";
    const minSize = options.minSize || 10;
    const size = fitText(ctx, text, maxWidth, initialSize, family, `${style} ${weight}`.trim(), minSize);
    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = options.baseline || "middle";
    ctx.fillStyle = color;
    ctx.font = `${style} ${weight} ${size}px ${family}`;
    // Deliberately do not pass maxWidth to fillText. The font itself has already
    // been reduced until the measured glyphs fit inside the detected field.
    ctx.fillText(text, x, y);
    ctx.restore();
    return size;
}


function fieldLabelWords(words, type, height) {
    const norm = w => normalizeOcrText(w.text);
    if (type === "date") {
        return words.filter(w => {
            const y = wordCenterY(w, height);
            return y >= 65 && y <= 95 && norm(w) === "date";
        });
    }
    return words.filter(w => {
        const y = wordCenterY(w, height);
        return y >= 65 && y <= 95 && looksLikeCertificateLabel(w.text);
    });
}

function fuzzyDateLabel(token) {
    const t = normalizeOcrText(token);
    return t === "date" || t === "dat" || t === "datee" || t === "dute" || t === "dafe";
}

function fuzzyCertificateLabel(token) {
    const t = normalizeOcrText(token);
    if (!t) return false;
    if (looksLikeCertificateLabel(t)) return true;
    return ["certificate", "certificat", "certificateno", "certificatenumber", "certificatee", "certificaten0"].includes(t);
}

function fieldValueRegionFromLabel(words, labelWords, type, width, height) {
    if (!labelWords?.length) return null;
    const labelRight = Math.max(...labelWords.map(w => w.bbox.x1));
    const labelTop = Math.min(...labelWords.map(w => w.bbox.y0));
    const labelBottom = Math.max(...labelWords.map(w => w.bbox.y1));
    const centerY = (labelTop + labelBottom) / 2;
    const rowTol = Math.max(height * 0.010, 8);
    const labelLeft = Math.min(...labelWords.map(w => w.bbox.x0));

    const numberRe = /^(?:AEA|AEC)-[A-Z0-9]+-[0-9]{4}-[0-9]{3}$/i;
    const monthRe = /^(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)$/i;
    const datePartRe = /^(?:\d{1,2}|\d{4}|\d{1,2}[\/-]\d{1,2}[\/-]\d{2,4}|\d{4}[\/-]\d{1,2}[\/-]\d{1,2})$/;

    const rowWords = words
        .filter(w => !labelWords.includes(w) && Math.abs(((w.bbox.y0 + w.bbox.y1) / 2) - centerY) <= rowTol)
        .sort((a,b) => a.bbox.x0 - b.bbox.x0);

    const candidates = rowWords.filter(w => w.bbox.x0 > labelRight + Math.max(5, width * 0.003));
    let existing = [];
    let previousRight = labelRight;
    for (const w of candidates) {
        const raw = String(w.text || '').trim();
        const isCorrectKind = type === 'date'
            ? (monthRe.test(raw) || datePartRe.test(raw)) && !numberRe.test(raw)
            : numberRe.test(raw);
        if (!isCorrectKind) {
            if (existing.length) break;
            continue;
        }
        if (existing.length && w.bbox.x0 - previousRight > width * 0.025) break;
        existing.push(w);
        previousRight = w.bbox.x1;
        if (type === 'number') break;
        if (existing.length >= 5) break;
    }

    const valueStart = labelRight + Math.max(8, width * 0.009);
    const hardRight = width * 0.985;
    const existingRight = existing.length ? Math.max(...existing.map(w => w.bbox.x1)) : null;
    const valueRight = existingRight ? Math.min(hardRight, existingRight + width * 0.012) : hardRight;
    const result = {
        // For DATE fields, anchor the value to the designer's printed label rather
        // than to an OCR-estimated row center. This keeps the value on the same
        // visual baseline across templates whose labels use different vertical boxes.
        x: valueStart / width * 100,
        y: centerY / height * 100,
        baselineY: type === "date" ? (labelBottom - Math.max(1, height * 0.0025)) : null,
        maxWidth: Math.max(width * 0.12, valueRight - valueStart),
        hasStaticLabel: true,
        addLabel: false,
        labelLeft,
        labelRight,
        valueLeft: valueStart,
        valueRight,
        hasExistingValue: existing.length > 0,
        existingWords: existing,
        labelBox: { x: labelLeft, y: labelTop, w: Math.max(1, labelRight - labelLeft), h: Math.max(1, labelBottom - labelTop) }
    };

    if (existing.length) {
        const exLeft = Math.min(...existing.map(w => w.bbox.x0));
        const exTop = Math.min(...existing.map(w => w.bbox.y0));
        const exRight = Math.max(...existing.map(w => w.bbox.x1));
        const exBottom = Math.max(...existing.map(w => w.bbox.y1));
        result.erase = {
            x: Math.max(0, exLeft - width * 0.008),
            y: Math.max(0, exTop - height * 0.010),
            w: Math.min(width - Math.max(0, exLeft - width * 0.008), exRight - exLeft + width * 0.016),
            h: Math.max(height * 0.032, exBottom - exTop + height * 0.020)
        };
    }
    return result;
}

function findFieldLabelGroup(words, type, width, height) {
    const matcher = type === 'date' ? fuzzyDateLabel : fuzzyCertificateLabel;
    const pool = words.filter(w => {
        const y = wordCenterY(w, height);
        return y >= 62 && y <= 96 && matcher(w.text);
    });
    if (!pool.length) return null;

    // When multiple labels exist on the same lower information row, choose the
    // leftmost certificate label for the number and the rightmost DATE label for
    // the date. This keeps the two fields independent even when a designer placed
    // them on one horizontal row.
    const rowMedian = pool.slice().sort((a,b)=>wordCenterY(a,height)-wordCenterY(b,height))[Math.floor(pool.length/2)];
    const targetY = wordCenterY(rowMedian,height);
    const sameRow = pool.filter(w => Math.abs(wordCenterY(w,height)-targetY) <= Math.max(height*0.012, 8));
    let anchor;
    if (sameRow.length > 1) {
        anchor = type === 'date'
            ? sameRow.slice().sort((a,b)=>b.bbox.x0-a.bbox.x0)[0]
            : sameRow.slice().sort((a,b)=>a.bbox.x0-b.bbox.x0)[0];
    } else {
        anchor = pool.slice().sort((a,b)=>Math.abs(wordCenterY(b,height)-82)-Math.abs(wordCenterY(a,height)-82))[0];
    }
    const cy = (anchor.bbox.y0 + anchor.bbox.y1) / 2;
    const tol = Math.max(height * 0.010, 8);
    const group = [anchor];
    if (type === 'number' && normalizeOcrText(anchor.text) === 'certificate') {
        const noWord = words.filter(w => w !== anchor && Math.abs(((w.bbox.y0+w.bbox.y1)/2)-cy) <= tol && w.bbox.x0 > anchor.bbox.x1 && /^(no|number|num)$/i.test(normalizeOcrText(w.text)))
            .sort((a,b)=>a.bbox.x0-b.bbox.x0)[0];
        if (noWord && noWord.bbox.x0 - anchor.bbox.x1 < width * 0.08) group.push(noWord);
    }
    return group;
}

function buildPreciseField(words, type, width, height) {
    const group = findFieldLabelGroup(words, type, width, height);
    return group ? fieldValueRegionFromLabel(words, group, type, width, height) : null;
}

function reconcileFieldRegions(layout, width) {
    if (!layout?.number || !layout?.date) return layout;
    const nLeft = pct(layout.number.x,width);
    const nRight = nLeft + Number(layout.number.maxWidth||width*.22);
    const dLeft = pct(layout.date.x,width);
    const dRight = dLeft + Number(layout.date.maxWidth||width*.22);
    const yDistance = Math.abs(Number(layout.number.y||0)-Number(layout.date.y||0));
    const overlap = Math.min(nRight,dRight)-Math.max(nLeft,dLeft);

    // DATE and CERTIFICATE NO are separate printed rows on the supplied template.
    // If their rectangles collide horizontally but their Y positions are distinct,
    // never move DATE horizontally into the number row. Preserve the label-derived
    // Y position and only reduce the field width.
    if (overlap > width*0.01 && yDistance > 1.0) {
        if (dLeft < nLeft) layout.date.maxWidth = Math.max(width*.10, Math.min(dRight, nLeft-width*.012)-dLeft);
        else layout.number.maxWidth = Math.max(width*.10, Math.min(nRight, dLeft-width*.012)-nLeft);
        return layout;
    }

    // If both fields truly occupy the same row, split the value areas at a safe
    // boundary between their printed labels. This is only a last-resort safeguard.
    if (overlap > width*0.01 && yDistance <= 1.0) {
        if (nLeft < dLeft) {
            const split = (nLeft+dLeft)/2;
            layout.number.maxWidth = Math.max(width*.08, split-nLeft-width*.006);
            layout.date.x = Math.max(layout.date.x, split/width*100);
            layout.date.maxWidth = Math.max(width*.08, width*.985-split);
        } else {
            const split = (dLeft+nLeft)/2;
            layout.date.maxWidth = Math.max(width*.08, split-dLeft-width*.006);
            layout.number.x = Math.max(layout.number.x, split/width*100);
            layout.number.maxWidth = Math.max(width*.08, width*.985-split);
        }
    }
    return layout;
}

function drawNameFittedAboveLine(ctx, text, centerX, lineY, maxWidth, initialSize, topLimitY = null, bottomLimitY = null) {
    // Baskerville Italic is intentionally allowed to use the full visual space above the
    // designer's rule.  The rule is the baseline/anchor, not a tiny bounding box.
    // V15.1 became too aggressive here: the OCR corridor around the word "For" could
    // be only a few pixels high, causing perfectly valid names to collapse to a
    // microscopic font.  We now use width as the primary fitting constraint and use
    // vertical metrics only as a gentle safety adjustment.
    const canvasW = ctx.canvas.width;
    const canvasH = ctx.canvas.height;
    const minSize = Math.max(22, Math.round(canvasW * 0.014));
    let size = fitText(ctx, text, maxWidth, initialSize, '"Baskervville", "Baskerville", "Libre Baskerville", serif', "400", minSize, "italic");

    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = "#071d49";

    const baseline = lineY + Math.min(canvasH * 0.0015, 1.5);
    const topLimit = Number.isFinite(topLimitY) ? topLimitY : Math.max(0, lineY - canvasH * 0.045);

    // Only shrink if the upper part of the actual glyph would enter the
    // "Presented to" area. Do NOT use the tiny gap below the line as a hard
    // bounding box; Baskerville Italic needs natural descender space for J/g/y/p/q.
    for (let guard = 0; guard < 40; guard++) {
        ctx.font = `italic 400 ${size}px "Baskervville", "Baskerville", "Libre Baskerville", serif`;
        const m = ctx.measureText(text);
        const ascent = Number(m.actualBoundingBoxAscent || size * 0.78);
        const widthOk = m.width <= maxWidth;
        const topOk = (baseline - ascent) >= topLimit;
        if (widthOk && topOk) break;
        if (!widthOk || size > minSize) size -= 1;
        if (size <= minSize) break;
    }

    // Give the descender a natural, modest allowance below the designer's rule.
    // If OCR supplied a very restrictive bottom limit, it is deliberately ignored
    // here; the next printed line is artwork and the name should not be forced into
    // a microscopic font merely because OCR measured that gap too tightly.
    ctx.font = `italic 400 ${size}px "Baskervville", "Baskerville", "Libre Baskerville", serif`;
    ctx.fillText(text, centerX, baseline);
    ctx.restore();
    return size;
}
async function smartRefineLayout(canvas, baseLayout, options = {}) {
    try {
        const Tesseract = await loadTesseract();
        const width = canvas.width, height = canvas.height;
        // OCR the artwork at 2x resolution. Small printed labels such as DATE: and
        // CERTIFICATE NO: are often only a few pixels high on mobile-uploaded
        // templates; full-size OCR was the source of several false field readings.
        const ocrCanvas = document.createElement('canvas');
        ocrCanvas.width = width * 2;
        ocrCanvas.height = height * 2;
        const ocrCtx = ocrCanvas.getContext('2d');
        ocrCtx.imageSmoothingEnabled = true;
        ocrCtx.drawImage(canvas, 0, 0, ocrCanvas.width, ocrCanvas.height);
        const ocr = await Tesseract.recognize(ocrCanvas, "eng", {
            logger: m => options.onProgress?.(m),
            tessedit_pageseg_mode: 6
        });
        const words = (ocr?.data?.words || [])
            .filter(w => Number(w.confidence) >= 45 && String(w.text || '').trim())
            .map(w => ({
                ...w,
                bbox: { x0:w.bbox.x0/2, y0:w.bbox.y0/2, x1:w.bbox.x1/2, y1:w.bbox.y1/2 },
                _height: height
            }));
        if (!words.length) return baseLayout;

        // Small DATE labels are sometimes read perfectly on desktop but missed by
        // the first full-page OCR pass on a phone-sized/rendered template. Run one
        // focused sparse-text pass over the lower information block and merge only
        // the field labels/values we actually care about. This is deliberately
        // conservative: it cannot create a DATE label; it only recovers a printed
        // one that is genuinely present in the artwork.
        try {
            const lowerCanvas = document.createElement('canvas');
            lowerCanvas.width = width * 3;
            lowerCanvas.height = Math.round(height * 0.38 * 3);
            const lowerCtx = lowerCanvas.getContext('2d');
            lowerCtx.imageSmoothingEnabled = true;
            const sourceY = Math.round(height * 0.62);
            lowerCtx.drawImage(canvas, 0, sourceY, width, height - sourceY, 0, 0, lowerCanvas.width, lowerCanvas.height);
            const lowerOcr = await Tesseract.recognize(lowerCanvas, 'eng', {
                tessedit_pageseg_mode: 11
            });
            const lowerWords = (lowerOcr?.data?.words || [])
                .filter(w => Number(w.confidence) >= 20 && String(w.text || '').trim())
                .map(w => ({
                    ...w,
                    bbox: {
                        x0:w.bbox.x0/3, y0:w.bbox.y0/3 + sourceY,
                        x1:w.bbox.x1/3, y1:w.bbox.y1/3 + sourceY
                    },
                    _height: height
                }))
                .filter(w => {
                    const y = wordCenterY(w, height);
                    const t = normalizeOcrText(w.text);
                    return y >= 68 && y <= 94 && (fuzzyDateLabel(t) || fuzzyCertificateLabel(t) || /^(?:AEA|AEC)-[A-Z0-9]+-[0-9]{4}-[0-9]{3}$/i.test(String(w.text).trim()));
                });
            for (const w of lowerWords) {
                const t = normalizeOcrText(w.text);
                const duplicate = words.some(existing => Math.abs(wordCenterY(existing,height)-wordCenterY(w,height)) < 1.2 && Math.abs(existing.bbox.x0-w.bbox.x0) < width*0.02 && normalizeOcrText(existing.text) === t);
                if (!duplicate) words.push(w);
            }
        } catch (_) {}

        const refined = JSON.parse(JSON.stringify(baseLayout));

        const presented = words.find(w => /^presented$/i.test(String(w.text || '').trim()));
        if (presented) {
            const below = words
                .filter(w => w.bbox.y0 > presented.bbox.y1 + height * 0.01)
                .filter(w => /^(for|successful|completing|training|programme|program)$/i.test(String(w.text || '').trim()))
                .sort((a,b)=>a.bbox.y0-b.bbox.y0)[0];
            // The designer's name rule is normally immediately ABOVE the next
            // sentence (often only a few pixels before the word "For"). The old
            // 1.2% exclusion margin could accidentally exclude the real rule and
            // force the renderer back to a generic name coordinate. Keep only a
            // tiny safety gap so the actual rule remains inside the search corridor.
            const corridorBottom = below ? below.bbox.y0 - height * 0.002 : presented.bbox.y1 + height * 0.16;
            const line = detectNameLineBetween(canvas.getContext('2d', {willReadFrequently:true}), width, height, presented.bbox.y1 + height * 0.018, corridorBottom);
            if (line) {
                refined.name.x = line.x;
                refined.name.width = Math.max(18, Math.min(80, line.width * 0.68));
                refined.name.lineDetected = true;
                refined.name.lineY = line.y;
                // Preserve the real vertical corridor: Presented-to is the top
                // boundary and the next printed sentence is the bottom boundary.
                // The line itself is the name's baseline/anchor.
                refined.name.topLimitY = presented.bbox.y1 + height * 0.004;
                refined.name.bottomLimitY = below
                    ? below.bbox.y0 - height * 0.004
                    : line.y + height * 0.012;
                refined.name.y = Math.max(5, line.y - 2.8);
            }
        }

        const preciseDate = buildPreciseField(words, 'date', width, height);
        if (preciseDate) {
            refined.date = {...refined.date, ...preciseDate, addLabel:false};
            // The printed DATE label is the source of truth for both X and Y.
            // Never inherit a generic date coordinate when a real label was found.
            if (preciseDate.labelRight != null) {
                refined.date.x = (Number(preciseDate.labelRight) + Math.max(8, width * 0.009)) / width * 100;
            }
            if (preciseDate.baselineY != null) refined.date.baselineY = preciseDate.baselineY;
            // Replace OCR-box-bottom positioning with a true visual baseline read
            // from the designer's printed Date: glyphs. This removes the small
            // template-to-template vertical drift seen on certificates such as
            // Environmental and Social Safeguards.
            const measuredDateBaseline = estimateStaticLabelBaseline(
                canvas.getContext('2d', {willReadFrequently:true}),
                preciseDate.labelBox
            );
            if (measuredDateBaseline != null) refined.date.baselineY = measuredDateBaseline;
        } else {
            const dateCandidates = words
                .filter(w => fuzzyDateLabel(w.text) && wordCenterY(w,height) >= 68 && wordCenterY(w,height) <= 94)
                .sort((a,b) => Math.abs(wordCenterY(a,height)-82) - Math.abs(wordCenterY(b,height)-82));
            const dateWord = dateCandidates[0];
            if (dateWord) {
                const recoveredDate = fieldValueRegionFromLabel(words, [dateWord], 'date', width, height);
                refined.date = {...refined.date, ...recoveredDate, addLabel:false};
                if (recoveredDate?.labelRight != null) {
                    refined.date.x = (Number(recoveredDate.labelRight) + Math.max(8, width * 0.009)) / width * 100;
                }
                if (recoveredDate?.baselineY != null) refined.date.baselineY = recoveredDate.baselineY;
                const measuredDateBaseline = estimateStaticLabelBaseline(
                    canvas.getContext('2d', {willReadFrequently:true}),
                    recoveredDate?.labelBox
                );
                if (measuredDateBaseline != null) refined.date.baselineY = measuredDateBaseline;
            } else {
                refined.date = {...refined.date, x: 70, y: 83.5, maxWidth: width * 0.20, addLabel:true, valueGap: width * 0.008, erase:null};
            }
        }

        const preciseNumber = buildPreciseField(words, 'number', width, height);
        if (preciseNumber) {
            refined.number = {...refined.number, ...preciseNumber, addLabel:false};
        } else {
            const existingNumber = words.find(w => /^(?:AEA|AEC)-[A-Z0-9]+-[0-9]{4}-[0-9]{3}$/i.test(String(w.text || '').trim()));
            if (existingNumber) {
                refined.number = {...refined.number,
                    x: existingNumber.bbox.x0 / width * 100,
                    y: wordCenterY(existingNumber,height),
                    maxWidth: Math.max(width * 0.16, existingNumber.bbox.width + width * 0.03),
                    erase:{x:existingNumber.bbox.x0-width*.008,y:existingNumber.bbox.y0-height*.01,w:existingNumber.bbox.width+width*.016,h:Math.max(height*.032,existingNumber.bbox.height+height*.02)},
                    addLabel:false
                };
            } else {
                // No certificate-number label on this artwork: reserve a dedicated
                // line ABOVE the DATE line. Never share the DATE field.
                const dateY = Number(refined.date?.y || 83.5);
                const fallbackY = Math.max(68, dateY - 5.2);
                refined.number = {...refined.number, x: refined.date?.x || 70, y: fallbackY, maxWidth: width * 0.30, addLabel:true, valueGap: width * 0.008, erase:null};
            }
        }

        // Align the printed CERTIFICATE NO label to the DATE label's left margin,
        // while preserving each field's own Y row. This is a visual normalization
        // requested for templates where the designer placed the two labels at
        // different horizontal margins. We erase/repaint only the certificate label;
        // the underlying artwork remains otherwise untouched.
        if (refined.number?.hasStaticLabel && refined.date?.hasStaticLabel && refined.date?.labelLeft != null && refined.number?.labelLeft != null) {
            const dateLabelX = Number(refined.date.labelLeft);
            const oldNumberBox = refined.number.labelBox;
            const oldNumberRight = Number(refined.number.labelRight || (refined.number.labelLeft + (oldNumberBox?.w || width * .10)));
            const labelText = 'CERTIFICATE NO:';
            const labelColor = sampleLabelColor(canvas.getContext('2d', {willReadFrequently:true}), refined.date.labelBox);
            refined.number.relabel = {
                from: expandRegion(oldNumberBox || {x:refined.number.labelLeft,y:pct(refined.number.y,height)-height*.006,w:Math.max(width*.06,oldNumberRight-refined.number.labelLeft),h:height*.02}, width, height, width*.006, height*.006),
                x: dateLabelX,
                y: Number(refined.number.y),
                color: `rgb(${labelColor.r},${labelColor.g},${labelColor.b})`,
                text: labelText
            };
            // The value begins immediately after the newly aligned label.
            const temp = document.createElement('canvas');
            const tctx = temp.getContext('2d');
            const refSize = Math.max(13, Math.round(width * 0.0105));
            tctx.font = `700 ${refSize}px Arial`;
            const labelWidth = tctx.measureText(labelText).width;
            refined.number.x = (dateLabelX + labelWidth + width * 0.008) / width * 100;
            refined.number.valueGap = width * 0.008;
            refined.number.maxWidth = Math.max(width * 0.14, width * 0.985 - (dateLabelX + labelWidth + width * 0.008));
        }

        // Use the same left margin for both labels even when OCR has slightly
        // different confidence/boxes. Their values remain on their own rows.
        if (refined.number?.relabel && refined.date?.labelLeft != null) {
            refined.number.labelAlignedLeft = Number(refined.date.labelLeft);
        }

        // Same-row labels are split by their real X positions; different rows are
        // left completely independent.
        if (refined.number && refined.date && Math.abs(Number(refined.number.y)-Number(refined.date.y)) < 1.0) {
            const nLeft = pct(refined.number.x,width), dLeft = pct(refined.date.x,width);
            if (nLeft < dLeft) refined.number.maxWidth = Math.max(width*.10, dLeft-nLeft-width*.015);
            else refined.date.maxWidth = Math.max(width*.10, nLeft-dLeft-width*.015);
        }
        return refined;
    } catch (e) {
        console.warn('Smart certificate layout analysis unavailable; using saved template layout.', e);
        return baseLayout;
    }
}

function detectNameLineBetween(ctx, width, height, topY, bottomY) {
    const start = Math.max(0, Math.floor(topY));
    const end = Math.min(height - 1, Math.ceil(bottomY));
    let best = null;
    const xMin = Math.round(width * 0.05);
    const xMax = Math.round(width * 0.95);

    // The designer's name rule may be navy, red, gold, or another saturated colour.
    // The old detector only accepted dark pixels, which missed red/gold rules and
    // caused the name to fall back into the course-title area. Here we look for a
    // long, nearly-continuous horizontal run of line-like pixels.
    for (let y = start; y <= end; y++) {
        const row = ctx.getImageData(0, y, width, 1).data;
        let runStart = -1;
        let longest = null;
        for (let x = xMin; x < xMax; x++) {
            const i = x * 4;
            const r = row[i], g = row[i + 1], b = row[i + 2];
            const max = Math.max(r,g,b), min = Math.min(r,g,b);
            const dark = max < 155 && min < 145;
            const redLine = r > 105 && r > g * 1.22 && r > b * 1.12 && (r-g) > 25;
            const blueLine = b > 95 && b > r * 1.10 && b > g * 1.04 && (b-r) > 18;
            const goldLine = r > 125 && g > 90 && r > b * 1.28 && g > b * 1.12 && (max-min) > 25;
            const lineLike = dark || redLine || blueLine || goldLine;
            if (lineLike && runStart < 0) runStart = x;
            if ((!lineLike || x === xMax - 1) && runStart >= 0) {
                const endX = lineLike ? x : x - 1;
                const len = endX - runStart + 1;
                if (!longest || len > longest.length) longest = { start: runStart, end: endX, length: len };
                runStart = -1;
            }
        }
        if (longest && longest.length > (best?.length || 0)) best = { ...longest, y };
    }

    if (!best || best.length < width * 0.28) return null;
    return {
        x: ((best.start + best.end) / 2) / width * 100,
        width: (best.length / width) * 100,
        y: (best.y / height) * 100
    };
}

function detectNameLine(ctx, width, height, centerY) {
    const yCenter = Math.round(centerY);
    const yStart = Math.max(0, Math.round(yCenter + height * 0.010));
    const yEnd = Math.min(height - 1, Math.round(yCenter + height * 0.12));
    let best = null;
    for (let y = yStart; y <= yEnd; y++) {
        const row = ctx.getImageData(0, y, width, 1).data;
        let runStart = -1;
        for (let x = Math.round(width * 0.06); x < Math.round(width * 0.94); x++) {
            const i = x * 4;
            const r = row[i], g = row[i + 1], b = row[i + 2];
            const dark = r < 165 && g < 165 && b < 185;
            if (dark && runStart < 0) runStart = x;
            if ((!dark || x === Math.round(width * 0.94) - 1) && runStart >= 0) {
                const end = dark ? x : x - 1;
                const len = end - runStart + 1;
                if (len > (best?.length || 0)) best = { start: runStart, end, length: len, y };
                runStart = -1;
            }
        }
    }
    if (!best || best.length < width * 0.20) return null;
    return {
        x: ((best.start + best.end) / 2) / width * 100,
        width: (best.length / width) * 100,
        y: (best.y / height) * 100
    };
}

function sampleLabelColor(ctx, box) {
    if (!box) return { r: 7, g: 29, b: 73 };
    const left = Math.max(0, Math.floor(box.x));
    const top = Math.max(0, Math.floor(box.y));
    const right = Math.min(ctx.canvas.width, Math.ceil(box.x + box.w));
    const bottom = Math.min(ctx.canvas.height, Math.ceil(box.y + box.h));
    if (right <= left || bottom <= top) return { r: 7, g: 29, b: 73 };
    const data = ctx.getImageData(left, top, right-left, bottom-top).data;
    const samples = [];
    for (let i=0; i<data.length; i+=4) {
        const r=data[i], g=data[i+1], b=data[i+2];
        const max=Math.max(r,g,b), min=Math.min(r,g,b);
        // Text is generally darker and/or more saturated than the cream paper.
        if (max < 190 && (max-min > 18 || max < 125)) samples.push([r,g,b]);
    }
    if (!samples.length) return { r: 7, g: 29, b: 73 };
    samples.sort((a,b)=>(a[0]+a[1]+a[2])-(b[0]+b[1]+b[2]));
    const m=samples[Math.floor(samples.length/2)];
    return {r:m[0],g:m[1],b:m[2]};
}

function estimateStaticLabelBaseline(ctx, box) {
    // OCR bounding boxes are not typographic baselines. Different certificate
    // designs can give the same printed "Date:" word a noticeably different box
    // height, which makes a simple `labelBottom` baseline drift the generated date
    // up/down. Read the actual ink inside the designer's label box instead.
    if (!box) return null;
    const left = Math.max(0, Math.floor(box.x));
    const top = Math.max(0, Math.floor(box.y));
    const right = Math.min(ctx.canvas.width, Math.ceil(box.x + box.w));
    const bottom = Math.min(ctx.canvas.height, Math.ceil(box.y + box.h));
    if (right <= left || bottom <= top) return null;

    const labelColor = sampleLabelColor(ctx, box);
    const w = right - left, h = bottom - top;
    const data = ctx.getImageData(left, top, w, h).data;
    const rowCounts = new Array(h).fill(0);

    // Count pixels that belong to the printed label rather than the light paper.
    // A colour-distance test is more reliable than a fixed luminance threshold
    // because templates use navy, green, burgundy and other label colours.
    for (let y = 0; y < h; y++) {
        let count = 0;
        for (let x = 0; x < w; x++) {
            const i = (y * w + x) * 4;
            const r = data[i], g = data[i + 1], b = data[i + 2];
            const dist = Math.hypot(r - labelColor.r, g - labelColor.g, b - labelColor.b);
            const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
            if (dist < 105 && luminance < 225) count++;
        }
        rowCounts[y] = count;
    }

    // Ignore isolated antialiasing noise. The final occupied row of the actual
    // word is the most useful baseline anchor for "Date:" because it has no
    // descender. Use a small tolerance so a single anti-aliased pixel cannot move
    // the date by a pixel on one template.
    const minInk = Math.max(2, Math.round(w * 0.006));
    let last = -1;
    for (let y = h - 1; y >= 0; y--) {
        if (rowCounts[y] >= minInk) {
            last = y;
            break;
        }
    }
    if (last < 0) return null;

    return top + last + 0.5;
}

function expandRegion(region, width, height, padX, padY) {
    if (!region) return null;
    const x=Math.max(0, region.x-padX), y=Math.max(0, region.y-padY);
    const right=Math.min(width, region.x+region.w+padX), bottom=Math.min(height, region.y+region.h+padY);
    return {x,y,w:Math.max(1,right-x),h:Math.max(1,bottom-y)};
}

function fillEraseRegion(ctx, region) {
    if (!region) return;
    const { x, y, w, h } = region;
    const left = Math.max(0, Math.floor(x));
    const top = Math.max(0, Math.floor(y));
    const right = Math.min(ctx.canvas.width, Math.ceil(x + w));
    const bottom = Math.min(ctx.canvas.height, Math.ceil(y + h));
    if (right <= left || bottom <= top) return;

    // Replace only the detected old dynamic value. The fill colour is sampled from
    // the immediate upper/lower neighbourhood, preserving the template's paper tone
    // far better than painting a hard-coded white rectangle.
    const sampleH = Math.max(2, Math.round(h * 0.35));
    const topSampleY = Math.max(0, top - sampleH);
    const bottomSampleY = Math.min(ctx.canvas.height - sampleH, bottom);
    const topData = ctx.getImageData(left, topSampleY, right-left, sampleH).data;
    const bottomData = ctx.getImageData(left, bottomSampleY, right-left, sampleH).data;
    const pixels = [];
    for (let i=0;i<topData.length;i+=4) {
        const r=topData[i],g=topData[i+1],b=topData[i+2];
        if (r>150 && g>150 && b>150) pixels.push([r,g,b]);
    }
    for (let i=0;i<bottomData.length;i+=4) {
        const r=bottomData[i],g=bottomData[i+1],b=bottomData[i+2];
        if (r>150 && g>150 && b>150) pixels.push([r,g,b]);
    }
    let r=247,g=245,b=239;
    if (pixels.length) {
        pixels.sort((a,b)=>a[0]+a[1]+a[2]-b[0]-b[1]-b[2]);
        const mid=pixels[Math.floor(pixels.length/2)];
        [r,g,b]=mid;
    }
    ctx.save();
    ctx.fillStyle=`rgb(${r},${g},${b})`;
    ctx.fillRect(left,top,right-left,bottom-top);
    ctx.restore();
}

export async function analyzeCertificateTemplate(file, options = {}) {
    if (!file) return null;
    const result = {
        qr: { x: 15.3, y: 70.4, size: 9.79 },
        name: { x: 50, y: 52.5, width: 48, font: 44 },
        course: { x: 50, y: 60.8, width: 58, height: 5.5, mask: "#f7f5ef" },
        code: { x: 70, y: 76.8 },
        number: { x: 70, y: 80.4 },
        date: { x: 70, y: 83.7 },
        analysis_source: "sample-safe-defaults", layout_version: 2
    };

    const img = await imageFromFile(file);
    const width = img.naturalWidth || img.width;
    const height = img.naturalHeight || img.height;
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, width, height);

    // Existing QR detection. The old QR is never trusted as the verification data;
    // its rectangle is simply learned so the new QR can cover it exactly.
    try {
        await loadScript("https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.js", "jsQR");
        const image = ctx.getImageData(0, 0, width, height);
        const code = window.jsQR(image.data, image.width, image.height, { inversionAttempts: "attemptBoth" });
        if (code?.location) {
            const xs = [code.location.topLeftCorner.x, code.location.topRightCorner.x, code.location.bottomLeftCorner.x, code.location.bottomRightCorner.x];
            const ys = [code.location.topLeftCorner.y, code.location.topRightCorner.y, code.location.bottomLeftCorner.y, code.location.bottomRightCorner.y];
            const left = Math.min(...xs), top = Math.min(...ys), right = Math.max(...xs), bottom = Math.max(...ys);
            result.qr = {
                x: ((left + right) / 2) / width * 100,
                y: ((top + bottom) / 2) / height * 100,
                size: Math.max(right - left, bottom - top) / width * 100
            };
            result.analysis_source = "qr+ocr";
        }
    } catch (e) {
        console.warn("QR analysis unavailable; using safe defaults.", e);
    }

    // OCR is used only to learn where the human-editable regions are. The artwork
    // itself is never reconstructed or replaced.
    if (options.useOcr !== false) {
        try {
            const Tesseract = await loadTesseract();
            const ocr = await Tesseract.recognize(canvas, "eng", {
                logger: m => options.onProgress?.(m),
                tessedit_pageseg_mode: "6"
            });
            const words = (ocr?.data?.words || []).filter(w => Number(w.confidence) >= 45 && String(w.text || "").trim());
            const lower = words.map(w => ({ ...w, t: String(w.text).toLowerCase().replace(/[^a-z0-9&]/g, ""), _height: height }));
            const presented = lower.find(w => w.t === "presented") || lower.find(w => w.t === "to") || lower.find(w => w.t === "proudly");
            if (presented) {
                result.name.x = 50;
                result.name.y = ((presented.bbox.y1 + height * 0.045) / height) * 100;
                const line = detectNameLine(ctx, width, height, ((presented.bbox.y1 + height * 0.045)));
                if (line) {
                    result.name.x = line.x;
                    result.name.y = clamp(line.y - 2.2, 5, 95);
                    result.name.width = clamp(line.width * 0.82, 22, 70);
                }
                result.analysis_source = "ocr";
            }

            // Detect static CERTIFICATE NO / DATE labels. These labels belong to the
            // artwork and must never be duplicated. The value area is learned from
            // the actual label line; a blank field is left ready for the issued value.
            const certLabel = lower.filter(w => {
                const y = ((w.bbox.y0 + w.bbox.y1) / 2) / height * 100;
                return y >= 68 && y <= 92 && /^(certificate|certificateno|certificatenumber|certificat)$/.test(w.t);
            });
            const dateLabel = lower.filter(w => {
                const y = ((w.bbox.y0 + w.bbox.y1) / 2) / height * 100;
                return y >= 68 && y <= 92 && /^date$/.test(w.t);
            });
            const numberPattern = /^(?:AEA|AEC)-[A-Z0-9]+-\d{4}-\d{3}$/i;
            const existingNumber = lower.find(w => numberPattern.test(String(w.text || '').trim()));

            if (certLabel.length) {
                const anchor = certLabel.sort((a,b) => Math.abs(((a.bbox.y0+a.bbox.y1)/2)/height*100-82) - Math.abs(((b.bbox.y0+b.bbox.y1)/2)/height*100-82))[0];
                const lineWords = lower.filter(w => Math.abs(((w.bbox.y0+w.bbox.y1)/2) - ((anchor.bbox.y0+anchor.bbox.y1)/2)) <= height * 0.0135).sort((a,b)=>a.bbox.x0-b.bbox.x0);
                const labelRight = Math.max(...certLabel.filter(w => Math.abs(((w.bbox.y0+w.bbox.y1)/2)-((anchor.bbox.y0+anchor.bbox.y1)/2))<=height*0.0135).map(w=>w.bbox.x1));
                const valueWords = lineWords.filter(w => w.bbox.x0 > labelRight + width*0.004);
                const first = valueWords[0] || existingNumber;
                result.number.x = first ? first.bbox.x0 / width * 100 : Math.min(94, (labelRight + width*0.012)/width*100);
                result.number.y = first ? ((first.bbox.y0+first.bbox.y1)/2)/height*100 : ((anchor.bbox.y0+anchor.bbox.y1)/2)/height*100;
                result.number.maxWidth = first ? Math.max(width*0.14, width - first.bbox.x0 - width*0.03) : width*0.25;
                result.number.hasStaticLabel = true;
            } else if (existingNumber) {
                result.number.x = existingNumber.bbox.x0 / width * 100;
                result.number.y = ((existingNumber.bbox.y0+existingNumber.bbox.y1)/2)/height*100;
                result.number.maxWidth = Math.max(width*0.14, existingNumber.bbox.width + width*0.03);
                result.number.hasStaticLabel = false;
            }

            if (dateLabel.length) {
                const anchor = dateLabel.sort((a,b) => Math.abs(((a.bbox.y0+a.bbox.y1)/2)/height*100-82) - Math.abs(((b.bbox.y0+b.bbox.y1)/2)/height*100-82))[0];
                const sameLine = lower.filter(w => Math.abs(((w.bbox.y0+w.bbox.y1)/2) - ((anchor.bbox.y0+anchor.bbox.y1)/2)) <= height * 0.0135).sort((a,b)=>a.bbox.x0-b.bbox.x0);
                const labelRight = Math.max(...dateLabel.filter(w => Math.abs(((w.bbox.y0+w.bbox.y1)/2)-((anchor.bbox.y0+anchor.bbox.y1)/2))<=height*0.0135).map(w=>w.bbox.x1));
                const valueWords = sameLine.filter(w => w.bbox.x0 > labelRight + width*0.004);
                const first = valueWords[0] || null;
                result.date.x = first ? first.bbox.x0 / width * 100 : Math.min(94, (labelRight + width*0.012)/width*100);
                result.date.y = ((anchor.bbox.y0+anchor.bbox.y1)/2)/height*100;
                result.date.maxWidth = first ? Math.max(width*0.14, width - first.bbox.x0 - width*0.03) : width*0.28;
                result.date.hasStaticLabel = true;
                result.date.addLabel = false;
            } else {
                result.date.addLabel = true;
                result.date.labelX = result.date.x;
                result.date.maxWidth = width*0.28;
            }

            const courseCandidates = words.filter(w => {
                const y = ((w.bbox.y0 + w.bbox.y1) / 2) / height * 100;
                const t = String(w.text || "").trim();
                return y >= 55 && y <= 70 && t.length >= 3 && !/^(and|the|for|successful|completing|training|programme|program|in|knowledge|skills|required|to|promote|a|safe|healthy|workplace)$/i.test(t);
            });
            if (courseCandidates.length >= 2) {
                const left = Math.min(...courseCandidates.map(w => w.bbox.x0));
                const right = Math.max(...courseCandidates.map(w => w.bbox.x1));
                const top = Math.min(...courseCandidates.map(w => w.bbox.y0));
                const bottom = Math.max(...courseCandidates.map(w => w.bbox.y1));
                result.course.x = ((left + right) / 2) / width * 100;
                result.course.y = ((top + bottom) / 2) / height * 100;
                result.course.width = clamp(((right - left) / width) * 100 + 8, 25, 78);
                result.course.height = clamp(((bottom - top) / height) * 100 + 2.5, 4, 10);
                // Sample the background just outside the detected text box.
                const sx = Math.max(0, Math.floor(left - 12)), sy = Math.max(0, Math.floor(top - 10));
                const sw = Math.min(width - sx, Math.max(10, Math.floor((right - left) + 24)));
                const sh = Math.min(height - sy, Math.max(10, Math.floor((bottom - top) + 20)));
                const pixels = ctx.getImageData(sx, sy, sw, sh).data;
                let r = 0, g = 0, b = 0, count = 0;
                for (let py = 0; py < sh; py++) {
                    for (let px = 0; px < sw; px++) {
                        // Only use the outer band of the region so the original course text
                        // does not darken the learned paper/background colour.
                        if (py > 7 && py < sh - 8 && px > 7 && px < sw - 8) continue;
                        const i = (py * sw + px) * 4;
                        r += pixels[i]; g += pixels[i + 1]; b += pixels[i + 2]; count++;
                    }
                }
                if (count) result.course.mask = `rgb(${Math.round(r / count)},${Math.round(g / count)},${Math.round(b / count)})`;
                result.analysis_source = "ocr";
            }
        } catch (e) {
            console.warn("Certificate OCR analysis unavailable; using sample-safe positions.", e);
        }
    }

    // One final render-time-style refinement is also stored with newly uploaded
    // templates. This makes the saved layout agree with the same field reader used
    // when an older certificate is regenerated later.
    if (options.useOcr !== false) {
        try {
            const refined = await smartRefineLayout(canvas, result, { onProgress: options.onProgress });
            if (refined) Object.assign(result, refined);
        } catch (e) {
            console.warn("Final certificate layout refinement unavailable; keeping the first OCR pass.", e);
        }
    }

    return result;
}

export async function buildCertificateCanvas({ certificate, course, templateUrl = null, templateFile = null, verificationUrl, onProgress }) {
    if (!certificate) throw new Error("Certificate data is required.");
    const certificateType = String(certificate.certificate_type || "academy").toLowerCase() === "consult" ? "consult" : "academy";
    const templateProfile = getTemplateProfile(course, certificateType);
    const url = templateUrl || templateProfile?.url || null;
    const img = templateFile ? await imageFromFile(templateFile) : (url ? await imageFromUrl(url) : null);

    if (!img) {
        throw new Error("This course does not have a certificate template assigned. Certificate generation is blocked until its PNG/JPG/JPEG template is uploaded.");
    }

    const width = img.naturalWidth || img.width;
    const height = img.naturalHeight || img.height;
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(img, 0, 0, width, height);

    let layout = getCourseLayout(course, width, height, certificateType);
    const savedTemplateProfile = getTemplateProfile(course, certificateType) || {};
    // Uploaded V15+ templates already carry the OCR/analyser coordinates. Re-running
    // Tesseract for every certificate was the main mobile performance bottleneck.
    // Re-analyse only legacy templates or profiles without a saved layout version.
    if (Number(savedTemplateProfile.layoutVersion || 0) < 2) {
        layout = await smartRefineLayout(canvas, layout, { onProgress });
    }
    const name = String(certificate.student_name || "Student").trim();
    const number = String(certificate.certificate_number || certificate.revoked_certificate_number || "").trim();
    const date = formatDate(certificate.issue_date);

    await ensureCertificateNameFont();
    const nameMax = width * (clamp(layout.name.width ?? 48, 12, 82) / 100) * 0.82;
    const nameFont = Math.min(Number(layout.name.font || Math.round(width * 0.035)), Math.round(width * 0.052));
    if (layout.name?.lineDetected) {
        drawNameFittedAboveLine(
            ctx,
            name,
            pct(layout.name.x, width),
            pct(layout.name.lineY ?? layout.name.y, height),
            nameMax,
            nameFont,
            layout.name.topLimitY != null ? Number(layout.name.topLimitY) : null,
            layout.name.bottomLimitY != null ? Number(layout.name.bottomLimitY) : null
        );
    } else {
        drawFittedCentered(ctx, name, pct(layout.name.x, width), pct(layout.name.y, height), nameMax, nameFont, {
            family: '"Baskervville", "Baskerville", "Libre Baskerville", serif',
            weight: "400",
            style: "italic",
            color: "#071d49",
            minSize: Math.max(12, Math.round(width * 0.009))
        });
    }

    // If the artwork already contains CERTIFICATE NO: or DATE: plus placeholder
    // values, erase only the old value and fill the field. Never print a second label.
    if (layout.number?.erase) fillEraseRegion(ctx, layout.number.erase);
    if (layout.date?.erase) fillEraseRegion(ctx, layout.date.erase);

    const infoMaxNumber = Math.max(width * 0.12, Number(layout.number?.maxWidth || width * 0.22));
    const infoMaxDate = Math.max(width * 0.12, Number(layout.date?.maxWidth || width * 0.22));
    ctx.save();
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#071d49";
    const detailFont = Math.max(13, Math.round(width * 0.0105));

    // Repaint the certificate-number label at the DATE label's left margin and
    // with the DATE label's sampled colour. This is only done when both labels
    // already exist on the uploaded artwork.
    if (layout.number?.relabel) {
        fillEraseRegion(ctx, layout.number.relabel.from);
        ctx.save();
        ctx.fillStyle = layout.number.relabel.color || "#071d49";
        ctx.font = `700 ${detailFont}px Arial`;
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillText(layout.number.relabel.text || "CERTIFICATE NO:", pct(layout.number.relabel.x, width), pct(layout.number.relabel.y, height));
        ctx.restore();
    }

    if (number) {
        const numberX = pct(layout.number.x, width);
        const numberY = pct(layout.number.y, height);
        if (layout.number?.addLabel) {
            const label = "CERTIFICATE NO:";
            const labelSize = fitText(ctx, label, Math.max(width*0.12, width*0.20), detailFont, "Arial", "700", Math.max(9, Math.round(width * 0.007)));
            ctx.font = `700 ${labelSize}px Arial`;
            ctx.fillText(label, numberX, numberY);
            const gap = Number(layout.number.valueGap || width*0.008);
            const labelWidth = ctx.measureText(label).width;
            const valueMax = Math.max(width*0.12, infoMaxNumber - labelWidth - gap);
            const nSize = fitText(ctx, number, valueMax, detailFont, "Arial", "700", Math.max(9, Math.round(width * 0.007)));
            ctx.font = `700 ${nSize}px Arial`;
            ctx.fillText(number, numberX + labelWidth + gap, numberY);
        } else {
            const nSize = fitText(ctx, number, infoMaxNumber, detailFont, "Arial", "700", Math.max(9, Math.round(width * 0.007)));
            ctx.font = `700 ${nSize}px Arial`;
            ctx.fillText(number, numberX, numberY);
        }
    }
    if (date) {
        const dateX = pct(layout.date.x, width);
        const hasStaticDateLabel = layout.date?.hasStaticLabel && layout.date?.baselineY != null;
        const dateY = hasStaticDateLabel ? Number(layout.date.baselineY) : pct(layout.date.y, height);
        const dSize = fitText(ctx, date, infoMaxDate, detailFont, "Arial", "700", Math.max(9, Math.round(width * 0.007)));
        ctx.font = `700 ${dSize}px Arial`;
        if (layout.date?.addLabel) {
            const label = "DATE:";
            const labelSize = fitText(ctx, label, Math.max(width*0.055, width*0.08), Math.max(13, Math.round(width*0.0102)), "Arial", "700", Math.max(9, Math.round(width*0.007)));
            ctx.font = `700 ${labelSize}px Arial`;
            const labelWidth = ctx.measureText(label).width;
            ctx.fillText(label, dateX, dateY);
            ctx.font = `700 ${dSize}px Arial`;
            ctx.fillText(date, dateX + labelWidth + (layout.date.valueGap || width*0.008), dateY);
        } else {
            // Existing DATE: artwork: use an alphabetic baseline derived from the
            // printed label, so the generated month/day/year sits on the same plane.
            ctx.textBaseline = hasStaticDateLabel ? "alphabetic" : "middle";
            ctx.fillText(date, dateX, dateY);
            ctx.textBaseline = "middle";
        }
    }
    ctx.restore();

    // Always cover the designer's old/static QR and place a fresh verification QR on top.
    if (verificationUrl) {
        const qrData = await createQrDataUrl(verificationUrl, 360);
        const qrImg = await imageFromUrl(qrData);
        const qx = pct(layout.qr.x, width);
        const qy = pct(layout.qr.y, height);
        const qs = pct(layout.qr.size, width);
        ctx.save();
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(qx - qs / 2 - 6, qy - qs / 2 - 6, qs + 12, qs + 12);
        ctx.drawImage(qrImg, qx - qs / 2, qy - qs / 2, qs, qs);
        ctx.restore();
    }

    if (String(certificate.status).toLowerCase() === "revoked") {
        ctx.save();
        ctx.fillStyle = "rgba(180,40,40,.92)";
        ctx.fillRect(0, height * 0.46, width, height * 0.10);
        ctx.fillStyle = "#ffffff";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.font = `800 ${Math.max(24, Math.round(width * 0.026))}px Arial`;
        ctx.fillText("THIS CERTIFICATE HAS BEEN REVOKED", width / 2, height * 0.51);
        ctx.restore();
    }

    onProgress?.({ status: "rendered", progress: 1 });
    return canvas;
}

export async function buildCertificatePdfBlob(args) {
    const canvas = await buildCertificateCanvas(args);
    const jsPDF = await loadJsPdf();
    if (!jsPDF) throw new Error("PDF generator could not be loaded.");
    const pdf = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4", compress: true });
    // PNG is intentional: the uploaded artwork must not be JPEG-recompressed.
    // The PDF contains the original pixels plus the newly drawn dynamic fields.
    const imageData = canvas.toDataURL("image/png");
    pdf.addImage(imageData, "PNG", 0, 0, 297, 210, undefined, "FAST");
    return pdf.output("blob");
}

export async function renderCertificatePreview(container, args) {
    const canvas = await buildCertificateCanvas(args);
    container.innerHTML = "";
    canvas.style.width = "100%";
    canvas.style.height = "auto";
    canvas.style.display = "block";
    canvas.style.borderRadius = "10px";
    canvas.style.boxShadow = "0 18px 50px rgba(7,29,73,.14)";
    container.appendChild(canvas);
    return canvas;
}
