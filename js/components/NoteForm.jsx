import { useId } from "react";
import RichTextEditor from "./RichTextEditor.jsx";
import { SectionBackLink } from "./NoteStates.jsx";

export default function NoteForm({
    section, title, content, onTitle, onContent, onSubmit, onBlur, readOnly = false,
    pending, savePending, titleError, error, status, submitLabel, actions, visibility, onVisibility,
}) {
    const titleErrorId = useId();
    const visibilityId = useId();

    return (
        <form className="editor-content" noValidate onSubmit={onSubmit}>
            <header className="editor-header">
                <SectionBackLink section={section} />
                <input
                    className="editor-title"
                    type="text"
                    aria-label="Title"
                    aria-invalid={titleError ? true : undefined}
                    aria-describedby={titleError ? titleErrorId : undefined}
                    placeholder="Untitled"
                    value={title}
                    readOnly={readOnly || pending}
                    required={!readOnly}
                    onChange={(event) => onTitle?.(event.target.value)}
                    onBlur={onBlur}
                />
                {onVisibility ? (
                    <div className="note-visibility">
                        <label htmlFor={visibilityId}>Visibility</label>
                        <select id={visibilityId} value={visibility} disabled={pending} onChange={(event) => onVisibility(event.target.value)}>
                            <option value="private">Private</option>
                            <option value="public">Public</option>
                        </select>
                    </div>
                ) : (
                    <span className="note-visibility">{visibility === "public" ? "Public" : "Private"}</span>
                )}
                <div className="editor-actions">
                    {actions}
                    {submitLabel && (
                        <button className="editor-action-button" type="submit" disabled={pending || savePending}>
                            {submitLabel}
                        </button>
                    )}
                </div>
            </header>
            {(titleError || error || status) && (
                <div className="note-feedback">
                    {titleError && <p id={titleErrorId} role="alert">Title is required.</p>}
                    {error && <p role="alert">{error}</p>}
                    {status && <p role="status">{status}</p>}
                </div>
            )}
            <RichTextEditor value={content} onChange={onContent} readOnly={readOnly || pending} />
        </form>
    );
}
