# ANDROMEDA ESHS CONSULT / ACADEMY — CLIENT RELEASE

This release preserves the approved premium design and adds the requested client revisions.

## Important first-time setup

1. Run `supabase_final_setup.sql` once in the Supabase SQL Editor. This adds the official course catalogue, course/certificate codes, vacancy management, certificate-template storage and the administrator course-delete function.
2. The public website is branded **ANDROMEDA ESHS CONSULT**. The learning environment remains **ANDROMEDA ESHS ACADEMY**.
3. The administrator area is intentionally discreet. Public pages do not show an “Admin Login” label. The tiny footer mark opens `secure-office/login.html`. Supabase authentication and the admin role remain the real security controls.
4. The public contact form uses FormSubmit for direct email delivery to `androconsult@yahoo.com`. On the first live submission, FormSubmit may require the recipient to confirm/activate the destination email. After activation, website enquiries are delivered to the client email.
5. Payment numbers were not supplied in the project materials. To configure them, edit the `PAYMENT_CONFIG` object near the bottom of `portal/js/payments.js`:
   - `mpambaNumber`
   - `airtelNumber`
   - `bankDetails`
   The payment page already has working copy controls and payment-reference submission.
6. When the graphic designer supplies a certificate design, an administrator can upload a PNG/JPG/WEBP certificate background. The system analyses the artwork with QR detection + OCR, keeps the artwork as the fixed background, adds only the live student name/course/code/number/date and generates a fresh verification QR, then creates the finished PDF automatically.
7. Vacancies are managed from the administrator **Vacancies** tab. Each vacancy can be published with a Google Forms application URL. Published vacancies appear on `vacancies.html`.

## Course catalogue

The public catalogue contains the 17 courses, prices, contact hours and codes supplied for this release, in the supplied order.

## Learning completion order
The Academy learning flow is: course modules and module quizzes -> Final Assessment -> Course Evaluation -> Certificate Package. The 17 mandatory rating statements and 3 optional free-response questions in the client course evaluation document are implemented. Certificate issuance is blocked in the admin panel until the student's evaluation is submitted.

Run the latest `supabase_final_setup.sql` after deployment so the `course_evaluations`, `learning_progress`, `notifications` and certificate-storage structures are created.

## Final deployment corrections
- Partners & Collaborators section now has a premium card treatment matching the homepage.
- Contact page "Send by Email" opens the visitor's mail app with the completed enquiry; "Send on WhatsApp" opens WhatsApp with the completed enquiry.
- Contact-side WhatsApp/Email links use the same muted white-grey treatment as the phone/contact details.
- Vacancies now shows a friendly "Vacancies Currently Not Available" message when no published vacancies exist or when the vacancies table has not yet been created, instead of exposing a database/schema error.
- Student and admin logout now return to the public website. Student and admin login screens also have a styled back-to-website arrow.
- Student Payments lists the full Academy course catalogue and lets the learner select the course they paid for. Payment proof upload supports image/PDF proof, while the admin can open a secure signed proof link and approve/reject the payment. Approval activates the course enrolment.
- Student theme preference is shared across the student portal pages, not just the dashboard/profile screen.
- Learning progress is synced to Supabase in `learning_progress` and is visible on the student dashboard and in the admin Students manager.
- Admin activity notifications are stored in `notifications` for registration, payment, enrolment-status changes, quiz attempts, learning progress, evaluations and certificates. The admin dashboard polls for new notifications.
- Registration also sends an administrator email notification through FormSubmit. Supabase Auth confirmation emails remain controlled by the project's Auth email-confirmation setting.
- Certificate issuance sends the student an email containing a direct certificate view/download link through FormSubmit. The certificate remains available inside the student portal as well.

### One-time Supabase step before deployment
Run the complete `supabase_final_setup.sql` in the Supabase SQL Editor. This creates the `vacancies`, `course_evaluations`, `learning_progress`, `notifications` and `payment-proofs` structures/policies and applies the approved course order. The website has a friendly fallback if vacancies have not yet been created, but the SQL should still be run for the full system to work.

### Email notification activation
The registration-success message and certificate message are sent through FormSubmit to the relevant email address. The first destination may require FormSubmit's one-time activation/confirmation. Supabase Auth is also used for the official email-verification flow; enable email confirmation in the Supabase Authentication settings if students must verify before login. Certificate emails contain the direct finished PDF download link.

## Free Course Feature
- Admin can mark any course as a Free Course when creating or editing it.
- Published free courses require only a registered Academy learner account; no payment or administrator approval is required.
- The public website includes an Explore Free Courses call-to-action and a dedicated free-course catalogue.
- Registered learners are automatically enrolled in a free course when they first open it.
- Free courses can contain normal learning modules and module quizzes.
- Free courses end with a completion message that encourages learners to explore assessed professional programmes.
- Free courses skip payment/approval but use the same final assessment, evaluation and certificate stages as professional courses.
- Paid-course payment selection excludes free courses.
- Run the updated `supabase_final_setup.sql` after deploying this version to add the `is_free` field, public free-course discovery policy, and certificate protection trigger.

## V14 final certificate changes
- Each course has separate Academy (AEA) and Consult (AEC) certificate template slots.
- Certificate number format is code-based, e.g. `AEA-OSH-2026-001` or `AEC-OSH-2026-001`; the separate CODE line is no longer printed.
- Student names use Pinyon Script; date and certificate number retain the existing professional detail font.
- Free courses use the same assessment/evaluation/certificate journey and do not require payment.
- The admin mobile drawer is layered above management overlays so its buttons remain visible and clickable.
- Existing V13 single certificate templates are migrated into the Academy slot automatically.
- For the already-deployed V14/V14.1 database, run `V14.2-CERTIFICATE-INTELLIGENCE-FINAL.sql` once. Do not rerun V13, V14, or the older V14.1 migrations.
