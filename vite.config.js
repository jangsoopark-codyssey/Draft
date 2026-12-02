import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";

function isSupabasePublicKey(key) {
    if (key.startsWith("sb_publishable_")) return true;
    try {
        const payload = key.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
        return JSON.parse(atob(payload)).role === "anon";
    } catch {
        return false;
    }
}

export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, process.cwd(), "VITE_SUPABASE_");
    const key = env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();
    if (key && !isSupabasePublicKey(key)) {
        throw new Error("VITE_SUPABASE_PUBLISHABLE_KEY must be a publishable key or a legacy anon key.");
    }

    return {
        base: "./",
        plugins: [react()],
    };
});
