import { useMemo, useState } from "react";
import { useOutlet, useParams } from "react-router";
import NoteList, { NoteSearch } from "../components/NoteList.jsx";
import { NotesStatus } from "../components/NoteStates.jsx";
import useSocialNotes from "../hooks/useSocialNotes.js";
import { noteBelongsToSection, noteText } from "../lib/notePresentation.js";

const emptyMessages = {
    notes: "No notes yet.",
    pinned: "No pinned notes.",
    trash: "Trash is empty.",
    explore: "No public notes yet.",
};

export default function NoteListPage({ section }) {
    const isExplore = section.path === "explore";
    const data = useSocialNotes(isExplore);
    const notes = isExplore ? data.publicNotes : data.notes;
    const loading = isExplore ? data.socialLoading : data.loading;
    const error = isExplore ? data.socialError : data.error;
    const reload = isExplore ? data.reloadSocial : data.reload;
    const [query, setQuery] = useState("");
    const { id } = useParams();
    const editor = useOutlet();
    const indexedNotes = useMemo(() => notes
        .filter((note) => isExplore ? note.visibility === "public" && !note.deleted : noteBelongsToSection(note, section.path))
        .sort((a, b) => (isExplore ? 0 : Number(b.pinned) - Number(a.pinned)) ||
            Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
        .map((note) => ({ note, text: noteText(note) })), [notes, section.path, isExplore]);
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
                        showPins={!isExplore}
                    />
                )}
            </section>
            <section className="editor-panel" aria-label="Note">
                {editor ?? <div className="editor-empty"><p>{isExplore ? "Select a public note." : "Select or create a note."}</p></div>}
            </section>
        </div>
    );
}
