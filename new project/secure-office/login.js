import { supabase } from "../portal/js/supabase/supabase.js";

const form = document.getElementById("adminLoginForm");
const emailInput = document.getElementById("adminEmail");
const passwordInput = document.getElementById("adminPassword");
const button = document.getElementById("adminLoginBtn");
const message = document.getElementById("adminLoginMessage");

function setMessage(text, success=false) {
    message.textContent = text;
    message.style.color = success ? "#28764b" : "#b13f3f";
}

async function existingAdminSession() {
    const { data, error } = await supabase.auth.getSession();
    if (error) throw error;
    let session = data.session;
    if (!session) return;
    const expiresAt = Number(session.expires_at || 0);
    if (expiresAt && expiresAt <= Math.floor(Date.now()/1000) + 60) {
        const refreshed = await supabase.auth.refreshSession();
        if (refreshed.error) return;
        session = refreshed.data?.session || null;
        if (!session) return;
    }

    const { data: profile, error: profileError } =
        await supabase
            .from("profiles")
            .select("id, role")
            .eq("id", session.user.id)
            .maybeSingle();

    if (profileError) throw profileError;

    const role = String(profile?.role || "").toLowerCase().trim();
    if (["admin", "administrator"].includes(role)) {
        window.location.href = "admin.html";
    }
}

existingAdminSession().catch(error => console.warn("Existing admin session check:", error));

form.addEventListener("submit", async event => {
    event.preventDefault();
    button.disabled = true;
    button.textContent = "Signing in...";
    setMessage("");

    try {
        const { data, error } = await supabase.auth.signInWithPassword({
            email: emailInput.value.trim(),
            password: passwordInput.value
        });

        if (error) throw error;
        if (!data.session || !data.user) throw new Error("No active administrator session was created.");

        const { data: profile, error: profileError } =
            await supabase
                .from("profiles")
                .select("id, full_name, email, role")
                .eq("id", data.user.id)
                .maybeSingle();

        if (profileError) throw profileError;

        const role = String(profile?.role || "").toLowerCase().trim();

        if (!["admin", "administrator"].includes(role)) {
            await supabase.auth.signOut();
            throw new Error("This account is not authorized to access the administrator dashboard.");
        }

        setMessage("Login successful. Opening dashboard...", true);
        window.location.href = "admin.html";

    } catch (error) {
        console.error("Admin login error:", error);
        setMessage(error.message || "Unable to login.");
        button.disabled = false;
        button.textContent = "Sign In";
    }
});
