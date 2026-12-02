import { useId } from "react";
import { useLocation, useSearchParams } from "react-router";
import NoteList from "../components/NoteList.jsx";
import { NotesStatus } from "../components/NoteStates.jsx";
import { useAuth } from "../hooks/AuthProvider.jsx";
import useNoteSubmission from "../hooks/useNoteSubmission.js";
import useSocialNotes from "../hooks/useSocialNotes.js";
import { noteText } from "../lib/notePresentation.js";

const tabs = [
    { id: "liked", label: "Liked", kind: "like", emptyMessage: "You haven’t liked any notes yet." },
    { id: "saved", label: "Saved", kind: "save", emptyMessage: "You haven’t saved any notes yet." },
    { id: "authored", label: "Authored", emptyMessage: "You haven’t authored any notes yet." },
];

function ProfileNotes() {
    const groupId = useId();
    const [searchParams, setSearchParams] = useSearchParams();
    const selected = tabs.find((tab) => tab.id === searchParams.get("tab")) ?? tabs[0];
    const data = useSocialNotes();
    const authored = selected.id === "authored";
    const loading = authored ? data.loading : data.socialLoading;
    const error = authored ? data.error : data.socialError;
    const reload = authored ? data.reload : data.reloadSocial;

    function select(tab) {
        setSearchParams({ tab: tab.id });
    }

    function handleTabKey(event) {
        const index = tabs.indexOf(selected);
        const nextByKey = {
            ArrowLeft: (index + tabs.length - 1) % tabs.length,
            ArrowRight: (index + 1) % tabs.length,
            Home: 0,
            End: tabs.length - 1,
        };
        if (!Object.hasOwn(nextByKey, event.key)) return;
        event.preventDefault();
        const next = nextByKey[event.key];
        event.currentTarget.parentElement.querySelectorAll('[role="tab"]')[next].focus();
        select(tabs[next]);
    }

    function getEntries() {
        const ids = new Set(data.reactions
            .filter((reaction) => reaction.kind === selected.kind)
            .map((reaction) => reaction.noteId));
        const notes = authored
            ? data.notes.filter((note) => !note.deleted)
            : data.publicNotes.filter((note) => note.visibility === "public" && !note.deleted && ids.has(note.id));

        return notes
            .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
            .map((note) => ({ note, text: noteText(note) }));
    }

    return (
        <>
            <div className="profile-tabs" role="tablist" aria-label="Profile notes">
                {tabs.map((tab) => (
                    <button
                        key={tab.id}
                        id={`${groupId}-${tab.id}`}
                        className="editor-action-button"
                        type="button"
                        role="tab"
                        aria-selected={tab === selected}
                        aria-controls={`${groupId}-panel`}
                        tabIndex={tab === selected ? 0 : -1}
                        onClick={() => select(tab)}
                        onKeyDown={handleTabKey}
                    >
                        {tab.label}
                    </button>
                ))}
            </div>
            <div
                className="profile-notes"
                id={`${groupId}-panel`}
                role="tabpanel"
                aria-labelledby={`${groupId}-${selected.id}`}
                tabIndex={0}
            >
                <NotesStatus loading={loading} error={error} reload={reload} />
                {!loading && !error && (
                    <NoteList
                        entries={getEntries()}
                        section={authored ? "notes" : "explore"}
                        emptyMessage={selected.emptyMessage}
                        showPins={authored}
                    />
                )}
            </div>
        </>
    );
}

export default function ProfilePage() {
    const { user, signOut } = useAuth();
    const { key } = useLocation();
    const { pending, error, submit } = useNoteSubmission();

    function handleSignOut() {
        void submit(() => signOut(key), "Could not sign out. Try again.");
    }

    return (
        <section className="account-page profile-page">
            <h1>Profile</h1>
            <p>{user.email}</p>
            {error && <p role="alert">{error}</p>}
            {pending && <p role="status">Signing out…</p>}
            <button className="editor-action-button" type="button" disabled={pending} onClick={handleSignOut}>Sign out</button>
            <ProfileNotes />
        </section>
    );
}
