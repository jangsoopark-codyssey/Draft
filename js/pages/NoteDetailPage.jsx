import { useLayoutEffect, useRef, useState } from "react";
import { Navigate, useNavigate, useParams } from "react-router";
import NoteActions from "../components/NoteActions.jsx";
import NoteForm from "../components/NoteForm.jsx";
import { EmptyMessage, NotesStatus, SectionBackLink } from "../components/NoteStates.jsx";
import { useNotes } from "../hooks/NotesProvider.jsx";
import useNoteSubmission from "../hooks/useNoteSubmission.js";
import { noteHtml, noteUrl } from "../lib/notePresentation.js";
import { richTextToPlainText } from "../lib/richText.js";

function NoteEditor({ note, section, explicitEdit, setExitNote }) {
    const { updateNote, moveNoteToTrash, restoreNote, deleteNotePermanently } = useNotes();
    const { pending, error, submit } = useNoteSubmission();
    const navigate = useNavigate();
    const [title, setTitle] = useState(note.title);
    const [content, setContent] = useState(() => noteHtml(note));
    const [visibility, setVisibility] = useState(note.visibility ?? "private");
    const unsaved = useRef({});
    const scheduled = useRef({});
    const emptyTitleDraft = useRef(false);
    const [titleTouched, setTitleTouched] = useState(false);
    const [saveState, setSaveState] = useState("");
    const autosaveAttempt = useRef(0);
    const { id } = note;
    const detailUrl = noteUrl(section.path, id);
    const sectionUrl = "/" + section.path;
    const storedTitle = note.title;
    const storedContent = note.content;
    const storedMode = note.mode;
    const storedVisibility = note.visibility ?? "private";

    useLayoutEffect(() => {
        if (!Object.hasOwn(unsaved.current, "title") && !emptyTitleDraft.current) {
            setTitle(storedTitle);
        }
    }, [storedTitle]);

    useLayoutEffect(() => {
        if (!Object.hasOwn(unsaved.current, "content")) {
            setContent(noteHtml({ content: storedContent, mode: storedMode }));
        }
    }, [storedContent, storedMode]);

    useLayoutEffect(() => {
        if (!Object.hasOwn(unsaved.current, "visibility")) {
            setVisibility(storedVisibility);
        }
    }, [storedVisibility]);

    async function persistChanges(edits) {
        const fields = Object.keys(edits);
        if (fields.length === 0) return;

        const changes = Object.fromEntries(fields.map((field) => [field, edits[field].value]));
        if (Object.hasOwn(changes, "content")) changes.mode = undefined;
        Object.assign(scheduled.current, edits);
        try {
            await updateNote(id, changes);
            for (const field of fields) {
                if (unsaved.current[field] === edits[field]) delete unsaved.current[field];
            }
        } finally {
            for (const field of fields) {
                if (scheduled.current[field] === edits[field]) delete scheduled.current[field];
            }
        }
    }

    async function autosave() {
        const edits = Object.fromEntries(Object.entries(unsaved.current)
            .filter(([field, edit]) => scheduled.current[field] !== edit));
        const attempt = ++autosaveAttempt.current;
        setSaveState("saving");
        try {
            await persistChanges(edits);
            if (attempt === autosaveAttempt.current) {
                setSaveState(Object.keys(unsaved.current).length ? "failed" : "saved");
            }
        } catch {
            if (attempt === autosaveAttempt.current) setSaveState("failed");
        }
    }

    function handleTitle(nextTitle) {
        setTitle(nextTitle);
        emptyTitleDraft.current = !nextTitle.trim();
        if (emptyTitleDraft.current) {
            delete unsaved.current.title;
            return;
        }
        unsaved.current.title = { value: nextTitle };
        if (!explicitEdit) void autosave();
    }

    function handleContent(nextContent) {
        setContent(nextContent);
        unsaved.current.content = { value: nextContent };
        if (!explicitEdit) void autosave();
    }

    function handleVisibility(nextVisibility) {
        setVisibility(nextVisibility);
        unsaved.current.visibility = { value: nextVisibility };
    }

    function handleSubmit(event) {
        event.preventDefault();
        if (note.deleted || Object.keys(scheduled.current).length) return;
        setTitleTouched(true);
        if (!title.trim()) return;

        ++autosaveAttempt.current;
        setSaveState("");
        void submit(
            () => persistChanges({ ...unsaved.current }),
            "Could not save the note. Try again.",
            () => {
                if (explicitEdit) navigate(detailUrl, { replace: true });
                else setSaveState("saved");
            },
        );
    }

    function submitAndExit(operation, errorMessage) {
        void submit(async () => {
            // Keep this editor mounted until navigation follows the successful mutation.
            setExitNote(note);
            try {
                return await operation();
            } catch (cause) {
                setExitNote(null);
                throw cause;
            }
        }, errorMessage, () => navigate(sectionUrl));
    }

    function handlePin() {
        const togglePin = () => updateNote(id, { pinned: !note.pinned });
        const errorMessage = "Could not change pin status. Try again.";
        if (section.path === "pinned" && note.pinned) {
            submitAndExit(togglePin, errorMessage);
        } else {
            void submit(togglePin, errorMessage);
        }
    }

    function handleTrash() {
        submitAndExit(() => moveNoteToTrash(id), "Could not move the note to Trash. Try again.");
    }

    function handleRestore() {
        submitAndExit(() => restoreNote(id), "Could not restore the note. Try again.");
    }

    function handleDelete() {
        if (window.confirm("Delete this note permanently? This action cannot be undone.")) {
            submitAndExit(() => deleteNotePermanently(id), "Could not delete the note. Try again.");
        }
    }

    function getCopyText() {
        return note.mode === "plain" && !Object.hasOwn(unsaved.current, "content")
            ? note.content
            : richTextToPlainText(content);
    }

    const status = pending || saveState === "saving" ? "Saving…" : saveState === "saved" ? "Saved" : null;
    const saveError = saveState === "failed" ? "Could not autosave the note. Use Save Changes to retry." : null;

    return (
        <NoteForm
            section={section}
            title={title}
            content={content}
            visibility={visibility}
            onTitle={handleTitle}
            onContent={handleContent}
            onVisibility={explicitEdit && !note.deleted ? handleVisibility : undefined}
            onSubmit={handleSubmit}
            onBlur={() => setTitleTouched(true)}
            readOnly={note.deleted}
            titleError={!note.deleted && titleTouched && !title.trim()}
            pending={pending}
            savePending={saveState === "saving"}
            error={error || saveError}
            status={status}
            submitLabel={note.deleted ? undefined : "Save Changes"}
            actions={!explicitEdit && (
                <NoteActions
                    note={note}
                    getText={getCopyText}
                    pending={pending}
                    editUrl={!note.deleted ? detailUrl + "/edit" : undefined}
                    onPin={handlePin}
                    onTrash={handleTrash}
                    onRestore={handleRestore}
                    onDelete={handleDelete}
                />
            )}
        />
    );
}

function NoteDetail({ id, section, explicitEdit }) {
    const { notes, loading, error, reload } = useNotes();
    const [exitNote, setExitNote] = useState(null);
    const note = exitNote ?? notes.find((candidate) => candidate.id === id);

    if (loading || error || !note) {
        return (
            <div className="note-feedback">
                <SectionBackLink section={section} />
                <NotesStatus loading={loading} error={error} reload={reload} />
                {!loading && !error && <EmptyMessage>Note not found.</EmptyMessage>}
            </div>
        );
    }

    if (!exitNote && note.deleted && section.path !== "trash") {
        return <Navigate to={noteUrl("trash", id)} replace />;
    }
    if (!exitNote && !note.deleted && (section.path === "trash" || (section.path === "pinned" && !note.pinned))) {
        const target = noteUrl("notes", id) + (explicitEdit ? "/edit" : "");
        return <Navigate to={target} replace />;
    }

    return (
        <NoteEditor
            note={note}
            section={section}
            explicitEdit={explicitEdit}
            setExitNote={setExitNote}
        />
    );
}

export default function NoteDetailPage({ section, explicitEdit = false }) {
    const { id } = useParams();
    return (
        <NoteDetail
            key={JSON.stringify([section.path, id, explicitEdit])}
            id={id}
            section={section}
            explicitEdit={explicitEdit}
        />
    );
}
