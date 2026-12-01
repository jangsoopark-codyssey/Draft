import { useState } from "react";
import { useNavigate } from "react-router";
import NoteForm from "../components/NoteForm.jsx";
import { NotesStatus, SectionBackLink } from "../components/NoteStates.jsx";
import { useNotes } from "../hooks/NotesProvider.jsx";
import useNoteSubmission from "../hooks/useNoteSubmission.js";
import { noteUrl } from "../lib/notePresentation.js";
import { sections } from "../sections.js";

const section = sections[0];

export default function NewNotePage() {
    const { loading, error: loadError, reload, createNote } = useNotes();
    const { pending, error, submit } = useNoteSubmission();
    const navigate = useNavigate();
    const [title, setTitle] = useState("");
    const [content, setContent] = useState("");
    const [submitted, setSubmitted] = useState(false);

    function handleSubmit(event) {
        event.preventDefault();
        setSubmitted(true);
        if (!title.trim()) return;
        void submit(
            () => createNote({ title: title.trim(), content }),
            "Could not create the note. Try again.",
            (note) => navigate(noteUrl(section.path, note.id), { replace: true }),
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
            onTitle={setTitle}
            onContent={setContent}
            onSubmit={handleSubmit}
            titleError={submitted && !title.trim()}
            pending={pending}
            error={error}
            status={pending ? "Creating note…" : null}
            submitLabel="Create Note"
        />
    );
}
