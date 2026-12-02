# ANDROMEDA ESHS V12 UPDATE NOTES

This release implements only the requested V11 changes.

## Certificate system — important
1. Admin uploads the final PNG/JPG/JPEG/WEBP certificate artwork on the course.
2. The browser analyses the image with QR detection (jsQR) and OCR (Tesseract.js).
3. The uploaded image remains the fixed background. The system does not rebuild the certificate in HTML.
4. The student name, dynamic course title, selected Academy/Consult code, certificate number and date are drawn onto the image.
5. The existing QR area is detected and covered; a new verification QR is generated and placed at that same location.
6. The finished canvas is converted to an A4 landscape PDF using jsPDF with PNG image data. This avoids JPEG recompression of the certificate artwork.
7. The PDF is stored in Supabase Storage (`certificate-files`) and its URL is saved to `certificates.certificate_file_url`.
8. Student and admin certificate pages use the same generated certificate and provide View + Download PDF + Back to Dashboard controls.
9. A certificate email is sent to the student's registered email with the finished PDF download link.

### Why this preserves the design
The certificate artwork is loaded as an image and drawn as the first layer of a canvas. No HTML certificate layout is used to replace it. Only the explicitly detected dynamic regions are edited. The final PDF uses PNG data, so the background is not JPEG-compressed.

### Course-specific certificate information
Every course stores its own certificate-template coordinates. When a new template is uploaded, OCR learns the name/course regions and the existing QR location. The renderer then uses that course's stored coordinates. This means one course can use the supplied Andromeda certificate design while another course can use its own PNG/JPG design.

## Revoked certificate numbers
When a certificate is revoked, its number is released and stored in `certificate_released_numbers`. The visible certificate record keeps the original number in `revoked_certificate_number`, while `certificate_number` becomes NULL. The next certificate issued for the same course reuses the released number. If the revoked record is permanently deleted, the released-number record remains so the number can still be reused.

## Email
- Supabase Auth handles official verification emails when Email Confirmation is enabled.
- A registration-success message is also sent through FormSubmit.
- Certificate emails use FormSubmit and contain a direct link to the finished PDF.
- FormSubmit can require one-time destination activation/confirmation for a new destination email. This is an external mail-service requirement, not an application error.

## Required database step
Run the complete `supabase_final_setup.sql` in the Supabase SQL Editor after deploying this release. It creates the certificate PDF bucket, certificate-template intelligence fields, notification improvements and released-number tracking.

## No manual certificate URL step
The administrator is no longer asked to paste a certificate file URL after issuing a certificate. The system generates the PDF automatically. A **Generate PDF / Regenerate PDF** button remains in the Certificates manager as a recovery option if an external CDN/storage service temporarily fails.
