import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL?.trim();
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();

function configureClient() {
    if (!url || !key) return null;
    try {
        return createClient(url, key, { auth: { detectSessionInUrl: false } });
    } catch {
        return null;
    }
}

export const supabase = configureClient();
export const configurationError = supabase ? null :
    "Configure VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY to connect to Supabase.";
