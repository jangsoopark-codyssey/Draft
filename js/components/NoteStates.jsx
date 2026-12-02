import { Link } from "react-router";

export function SectionBackLink({ section }) {
    return <Link className="editor-back" to={"/" + section.path}>Back to {section.title}</Link>;
}

export function NotesStatus({ loading, error, reload }) {
    if (loading) return <p className="empty-message" role="status">Loading notes…</p>;
    if (!error) return null;

    return (
        <div className="note-feedback">
            <p role="alert">Could not load notes.</p>
            <button className="editor-action-button" type="button" onClick={reload}>Retry</button>
        </div>
    );
}

export function EmptyMessage({ children }) {
    return <p className="empty-message" role="status">{children}</p>;
}
