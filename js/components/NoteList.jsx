import { Link } from "react-router";
import { noteTitle, noteUrl } from "../lib/notePresentation.js";
import { EmptyMessage } from "./NoteStates.jsx";

const shortDate = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" });

export function NoteSearch({ query, onChange }) {
    return (
        <div className="note-search">
            <input
                type="search"
                aria-label="Search notes"
                placeholder="Search notes..."
                value={query}
                onChange={(event) => onChange(event.target.value)}
            />
        </div>
    );
}

function NoteListItem({ note, text, section, selected, showPins }) {
    const date = new Date(note.updatedAt);
    const preview = text.replace(/\s+/g, " ").trim();

    return (
        <Link
            className={selected ? "note-item note-item--selected" : "note-item"}
            to={noteUrl(section, note.id)}
            aria-current={selected ? "location" : undefined}
        >
            <div className="note-item__header">
                <div className="note-item__title-wrap">
                    {showPins && note.pinned && <span className="note-item__pin" aria-label="Pinned">●</span>}
                    <strong className="note-item__title">{noteTitle(note)}</strong>
                </div>
                {!Number.isNaN(date.getTime()) && (
                    <time className="note-item__time" dateTime={note.updatedAt}>{shortDate.format(date)}</time>
                )}
            </div>
            <p className="note-item__preview">{preview || "No additional text"}</p>
        </Link>
    );
}

export default function NoteList({ entries, section, selectedId, emptyMessage, showPins = true }) {
    return (
        <div className="note-list">
            {entries.length === 0 && <EmptyMessage>{emptyMessage}</EmptyMessage>}
            {entries.map(({ note, text }) => (
                <NoteListItem
                    key={note.id}
                    note={note}
                    text={text}
                    section={section}
                    selected={note.id === selectedId}
                    showPins={showPins}
                />
            ))}
        </div>
    );
}
