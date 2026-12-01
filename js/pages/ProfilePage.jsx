import { useLocation } from "react-router";
import { useAuth } from "../hooks/AuthProvider.jsx";
import useNoteSubmission from "../hooks/useNoteSubmission.js";

export default function ProfilePage() {
    const { user, signOut } = useAuth();
    const { key } = useLocation();
    const { pending, error, submit } = useNoteSubmission();

    function handleSignOut() {
        void submit(() => signOut(key), "Could not sign out. Try again.");
    }

    return (
        <section className="account-page">
            <h1>Profile</h1>
            <p>{user.email}</p>
            {error && <p role="alert">{error}</p>}
            {pending && <p role="status">Signing out…</p>}
            <button className="editor-action-button" type="button" disabled={pending} onClick={handleSignOut}>Sign out</button>
        </section>
    );
}
