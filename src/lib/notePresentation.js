import { plainTextToHtml, richTextToPlainText, sanitizeRichText } from "./richText.js";

export function noteBelongsToSection(note, section) {
    if (section === "trash") return note.deleted;
    return !note.deleted && (section !== "pinned" || note.pinned);
}

export function noteUrl(section, id) {
    return `/${section}/${encodeURIComponent(id)}`;
}

export function noteHtml(note) {
    return note.mode === "plain" ? plainTextToHtml(note.content) : sanitizeRichText(note.content);
}

export function noteText(note) {
    return note.mode === "plain" ? note.content : richTextToPlainText(note.content);
}

export function noteTitle(note) {
    return note.title.trim() || "Untitled";
}
