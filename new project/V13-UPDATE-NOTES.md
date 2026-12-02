# ANDROMEDA ESHS ACADEMY — V13 Update Notes

## Certificate artwork preservation
- Removed the renderer behaviour that masked and redrew the course-title/description region.
- The entire uploaded course-specific artwork below the student-name line remains intact.
- Only the student name, selected code, certificate number, date and fresh QR are dynamically added.
- Certificate renderer now refuses to use a synthetic fallback when no template exists.

## Certificate template isolation
- Certificate issuance now requires a valid PNG/JPG/JPEG template on the selected course.
- The administrator UI accepts only PNG/JPG/JPEG template files.
- Both the browser and Supabase database enforce the template requirement.
- A course cannot issue a certificate simply because another course has a template.

## Student portal certificates
- Certificates can be found by the signed-in student's Auth ID or authenticated email.
- Administrator override issuance automatically links to an existing registered student when the supplied email matches a student profile.
- Student certificate list supports View Certificate and Download PDF.
- Dashboard certificate count uses the same secure ID/email matching logic.

## Revocation and numbering
- Revoked certificates keep their certificate_number to remain compatible with databases where that column is NOT NULL.
- An issued-only unique index allows the released number to be reused for a later certificate for the same course.
- Released numbers are recorded in certificate_released_numbers and survive permanent deletion of the revoked record.
- Verification prefers an active issued certificate if the same number also exists on a revoked record.

## Email
- Existing V12 FormSubmit email behaviour is left intact for this stage.
- The next production email stage will replace FormSubmit with a secure Supabase Edge Function + Resend setup so API credentials are never exposed in frontend JavaScript.
