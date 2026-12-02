import { useLayoutEffect } from "react";
import { useNotes } from "./NotesProvider.jsx";

export default function useSocialNotes(enabled = true) {
    const notes = useNotes();
    const { reloadSocial } = notes;

    useLayoutEffect(() => {
        if (!enabled) return;

        // Clear stale previews before the browser paints a reopened social route.
        void reloadSocial();
        window.addEventListener("focus", reloadSocial);
        return () => window.removeEventListener("focus", reloadSocial);
    }, [enabled, reloadSocial]);

    return notes;
}
