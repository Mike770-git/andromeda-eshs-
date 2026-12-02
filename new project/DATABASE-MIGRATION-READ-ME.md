# Database migration for the FINAL build

### If your existing Andromeda database already has V14 installed
Run **only**:

`V14.2-CERTIFICATE-INTELLIGENCE-FINAL.sql`

Run it once.

Do **not** rerun V13, V14, or any of the older V14.1 migration files.

### If you are setting up a brand-new database
Use `supabase_final_setup.sql` from this project. It already contains the final V14.2 numbering override.
