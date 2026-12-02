# ANDROMEDA ESHS V14 — FINAL CHANGES

This version is based on the V13 FINAL CAKE STABLE build and keeps the existing working portal, admin, certificate, notification and email workflows.

## Changes in this final version
1. Certificate number now carries the selected certificate-code prefix.
   - Academy example: `AEA-OSH-2026-001`
   - Consult example: `AEC-OSH-2026-001`
   - The separate `CODE:` line is removed from the certificate artwork.
   - The year and sequential serial remain dynamic.
2. Every course now has two certificate template slots:
   - Academy (AEA)
   - Consult (AEC)
   The selected type controls both the template and the certificate-number prefix.
3. Student names on generated certificates use Pinyon Script.
   Date and certificate-number details keep the existing detail font.
4. The uploaded certificate artwork remains the background. The course-specific wording/design is not rebuilt or erased.
5. Admin course cards show only the normal Course Code, not the AEA/AEC certificate codes.
6. Admin mobile hamburger drawer is placed above management overlays so its buttons remain visible and clickable.
7. Free courses now use the assessed learning journey and can receive certificates without payment/approval.
8. Certificate downloads are rebuilt from the current template so older V13 stored PDFs do not reintroduce the old CODE line/number format.

## Database step for the existing V13 deployment
Run this file ONCE in the existing Supabase project:

`V14-CERTIFICATE-TWO-TEMPLATE-MIGRATION.sql`

Do NOT rerun the V13 migration.

The V14 migration:
- creates the two-template course storage field;
- records Academy/Consult certificate type;
- converts existing certificate numbers to the new code-based format;
- keeps revoked-number reuse working per course/type;
- allows certificates for free courses;
- updates certificate verification to the new certificate numbers.

For a fresh database setup, the V14 SQL is also appended to `supabase_final_setup.sql`.
