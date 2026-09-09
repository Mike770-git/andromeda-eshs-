// ==========================================
// ANDROMEDA ESHS ACADEMY
// SUPABASE CONNECTION
// ==========================================

import { createClient } from
"https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";


// ==========================================
// SUPABASE PROJECT URL
// ==========================================

const SUPABASE_URL =
    "https://tmrrtzgaxdfrbmrmzfqi.supabase.co";


// ==========================================
// SUPABASE PUBLISHABLE KEY
// ==========================================

const SUPABASE_KEY =
    "sb_publishable_3M0LlBh9xK_ZGiodYLpNYw_fzUOeKq6";


// ==========================================
// CREATE SUPABASE CLIENT
// ==========================================

export const supabase =
    createClient(
        SUPABASE_URL,
        SUPABASE_KEY,
        {
            auth: {
                persistSession: true,
                autoRefreshToken: true,
                detectSessionInUrl: true,
                flowType: "pkce"
            }
        }
    );


// ==========================================
// CONNECTION TEST
// ==========================================

console.log("SUPABASE CONNECTED");
console.log("Supabase client:", supabase);