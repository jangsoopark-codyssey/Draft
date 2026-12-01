import { useMemo, useState } from "react";
import { useOutlet, useParams } from "react-router";
import NoteList, { NoteSearch } from "../components/NoteList.jsx";
import { NotesStatus } from "../components/NoteStates.jsx";
import { useNotes } from "../hooks/NotesProvider.jsx";
import { noteBelongsToSection, noteText } from "../lib/notePresentation.js";

const emptyMessages = {
    notes: "No notes yet.",
    pinned: "No pinned notes.",
    trash: "Trash is empty.",
};

export default function NoteListPage({ section }) {
    const { notes, loading, error, reload } = useNotes();
    const [query, setQuery] = useState("");
    const { id } = useParams();
    const editor = useOutlet();
    const indexedNotes = useMemo(() => notes
        .filter((note) => noteBelongsToSection(note, section.path))
        .sort((a, b) => Number(b.pinned) - Number(a.pinned) || Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
        .map((note) => ({ note, text: noteText(note) })), [notes, section.path]);
    const search = query.trim().toLowerCase();
    const entries = search
        ? indexedNotes.filter(({ note, text }) =>
            note.title.toLowerCase().includes(search) || text.toLowerCase().includes(search))
        : indexedNotes;

    return (
        <div className={editor ? "section-workspace section-workspace--open" : "section-workspace"}>
            <section className="note-list-panel" aria-labelledby="section-title">
                <header className="note-list-header">
                    <h1 id="section-title">{section.title}</h1>
                </header>
                <NoteSearch query={query} onChange={setQuery} />
                {!editor && <NotesStatus loading={loading} error={error} reload={reload} />}
                {!loading && !error && (
                    <NoteList
                        entries={entries}
                        section={section.path}
                        selectedId={id}
                        emptyMessage={search ? "No matching notes." : emptyMessages[section.path]}
                    />
                )}
            </section>
            <section className="editor-panel" aria-label="Note">
                {editor ?? <div className="editor-empty"><p>Select or create a note.</p></div>}
            </section>
        </div>
    );
}
