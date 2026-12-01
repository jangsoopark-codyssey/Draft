import { useState } from "react";
import { Link } from "react-router";

async function writePlainText(text) {
    if (navigator.clipboard?.writeText && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        return;
    }

    const active = document.activeElement;
    const field = document.createElement("textarea");
    field.value = text;
    field.readOnly = true;
    field.style.position = "fixed";
    field.style.opacity = "0";
    document.body.append(field);

    try {
        field.select();
        if (!document.execCommand("copy")) throw new Error("Clipboard unavailable");
    } finally {
        field.remove();
        active?.focus();
    }
}

function CopyPlainButton({ getText }) {
    const [status, setStatus] = useState("");
    async function copy() {
        try {
            await writePlainText(getText());
            setStatus("Copied as plain text.");
        } catch {
            setStatus("Could not copy the note.");
        }
    }

    return (
        <>
            <button className="editor-action-button" type="button" onClick={copy}>Copy Plain</button>
            <span className="copy-status" role="status">{status}</span>
        </>
    );
}

export default function NoteActions({
    note, getText, pending, editUrl, onPin, onTrash, onRestore, onDelete,
}) {
    return (
        <>
            <CopyPlainButton getText={getText} />
            {note.deleted ? (
                <>
                    <button className="editor-action-button" type="button" disabled={pending} onClick={onRestore}>Restore</button>
                    <button className="editor-action-button editor-action-button--danger" type="button" disabled={pending} onClick={onDelete}>
                        Delete Permanently
                    </button>
                </>
            ) : (
                <>
                    {editUrl && <Link className="editor-action-button" to={editUrl}>Edit</Link>}
                    <button className="editor-action-button" type="button" aria-pressed={note.pinned} disabled={pending} onClick={onPin}>
                        {note.pinned ? "Unpin" : "Pin"}
                    </button>
                    <button className="editor-action-button" type="button" disabled={pending} onClick={onTrash}>Move to Trash</button>
                </>
            )}
        </>
    );
}
