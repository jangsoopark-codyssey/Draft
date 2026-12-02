import { useRef, useState } from "react";
import { useNavigate } from "react-router";
import NoteForm from "../components/NoteForm.jsx";
import { NotesStatus, SectionBackLink } from "../components/NoteStates.jsx";
import { useNotes } from "../hooks/NotesProvider.jsx";
import useNoteSubmission from "../hooks/useNoteSubmission.js";
import { noteUrl } from "../lib/notePresentation.js";
import { createNoteId } from "../lib/noteRepository.js";
import { sections } from "../sections.js";

const section = sections[0];

export default function NewNotePage() {
    const { loading, error: loadError, reload, createNote } = useNotes();
    const { pending, error, submit } = useNoteSubmission();
    const navigate = useNavigate();
    const [title, setTitle] = useState("");
    const [content, setContent] = useState("");
    const [visibility, setVisibility] = useState("private");
    const [submitted, setSubmitted] = useState(false);
    const draftId = useRef(null);

    function handleSubmit(event) {
        event.preventDefault();
        setSubmitted(true);
        if (!title.trim()) return;
        void submit(
            () => {
                // A retry uses the same row even if the first response was lost.
                draftId.current ??= createNoteId();
                return createNote({ id: draftId.current, title: title.trim(), content, visibility });
            },
            "Could not create the note. Try again.",
            (note) => {
                draftId.current = null;
                setTitle("");
                setContent("");
                setVisibility("private");
                setSubmitted(false);
                navigate(noteUrl(section.path, note.id), { replace: true });
            },
        );
    }

    if (loading || loadError) {
        return (
            <div className="note-feedback">
                <SectionBackLink section={section} />
                <NotesStatus loading={loading} error={loadError} reload={reload} />
            </div>
        );
    }

    return (
        <NoteForm
            section={section}
            title={title}
            content={content}
            visibility={visibility}
            onTitle={setTitle}
            onContent={setContent}
            onVisibility={setVisibility}
            onSubmit={handleSubmit}
            titleError={submitted && !title.trim()}
            pending={pending}
            error={error}
            status={pending ? "Creating note…" : null}
            submitLabel="Create Note"
        />
    );
}
