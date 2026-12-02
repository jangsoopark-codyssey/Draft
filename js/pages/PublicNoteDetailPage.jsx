import { useEffect, useState } from "react";
import { useParams } from "react-router";
import { EmptyMessage, NotesStatus, SectionBackLink } from "../components/NoteStates.jsx";
import { useNotes } from "../hooks/NotesProvider.jsx";
import useNoteSubmission from "../hooks/useNoteSubmission.js";
import { noteHtml, noteTitle } from "../lib/notePresentation.js";
import { exploreSection } from "../sections.js";

const reactionOptions = [
    { kind: "like", label: "Like" },
    { kind: "save", label: "Save" },
];

function PublicNoteActions({ noteId, pending, onReaction }) {
    const { reactions, socialLoading, socialError, reloadSocial } = useNotes();

    return (
        <>
            {socialError && <NotesStatus error={socialError} reload={reloadSocial} />}
            <div className="editor-actions">
                {reactionOptions.map(({ kind, label }) => {
                    const enabled = reactions.some((reaction) => reaction.noteId === noteId && reaction.kind === kind);
                    return (
                        <button
                            key={kind}
                            className="editor-action-button"
                            type="button"
                            aria-pressed={enabled}
                            disabled={pending || socialLoading || Boolean(socialError)}
                            onClick={() => onReaction(kind, !enabled)}
                        >
                            {label}
                        </button>
                    );
                })}
            </div>
        </>
    );
}

function PublicNoteDetail({ id }) {
    const { getPublicNote, reloadSocial, setReaction } = useNotes();
    const { pending, error, submit } = useNoteSubmission();
    const [result, setResult] = useState(null);
    const [attempt, setAttempt] = useState(0);

    function reload() {
        setAttempt((current) => current + 1);
    }

    function handleReaction(kind, enabled) {
        void submit(async () => {
            try {
                await setReaction(id, kind, enabled);
            } catch (cause) {
                reload();
                void reloadSocial();
                throw cause;
            }
        }, `Could not update ${kind}. Try again.`);
    }

    useEffect(() => {
        let active = true;
        async function load() {
            try {
                const note = await getPublicNote(id);
                if (active) setResult({ attempt, note });
            } catch (error) {
                if (active) setResult({ attempt, error });
            }
        }
        void load();
        return () => { active = false; };
    }, [id, attempt, getPublicNote]);

    useEffect(() => {
        window.addEventListener("focus", reload);
        return () => window.removeEventListener("focus", reload);
    }, []);

    const current = result?.attempt === attempt ? result : null;
    const note = current?.note;
    return (
        <article className="public-note">
            <SectionBackLink section={exploreSection} />
            <NotesStatus loading={!current} error={current?.error} reload={reload} />
            {pending && <p role="status">Updating reaction…</p>}
            {error && <p role="alert">{error}</p>}
            {current && !current.error && (!note || note.deleted || note.visibility !== "public") && (
                <EmptyMessage>Note not found.</EmptyMessage>
            )}
            {note && !note.deleted && note.visibility === "public" && (
                <>
                    <h2>{noteTitle(note)}</h2>
                    <PublicNoteActions noteId={note.id} pending={pending} onReaction={handleReaction} />
                    <div className="public-note__body" dangerouslySetInnerHTML={{ __html: noteHtml(note) }} />
                </>
            )}
        </article>
    );
}

export default function PublicNoteDetailPage() {
    const { id } = useParams();
    return <PublicNoteDetail key={id} id={id} />;
}
