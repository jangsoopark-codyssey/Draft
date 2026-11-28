const STORAGE_KEY = "draft.notes";

function readNotes() {
    const storedNotes = localStorage.getItem(STORAGE_KEY);

    if (!storedNotes) {
        return [];
    }

    try {
        return JSON.parse(storedNotes);
    } catch (error) {
        console.error("Failed to read notes from LocalStorage.", error);
        return [];
    }
}

function writeNotes(notes) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
}

function createNoteId() {
    if (typeof globalThis.crypto?.randomUUID === "function") {
        return globalThis.crypto.randomUUID();
    }

    if (typeof globalThis.crypto?.getRandomValues === "function") {
        const bytes = new Uint8Array(16);
        globalThis.crypto.getRandomValues(bytes);

        bytes[6] = (bytes[6] & 0x0f) | 0x40;
        bytes[8] = (bytes[8] & 0x3f) | 0x80;

        const hex = Array.from(
            bytes,
            (byte) => byte.toString(16).padStart(2, "0"),
        );

        return [
            hex.slice(0, 4).join(""),
            hex.slice(4, 6).join(""),
            hex.slice(6, 8).join(""),
            hex.slice(8, 10).join(""),
            hex.slice(10, 16).join(""),
        ].join("-");
    }

    return `note-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function getAllNotes() {
    return readNotes();
}

export function createNote() {
    const notes = readNotes();

    const now = new Date().toISOString();

    const note = {
        id: createNoteId(),
        title: "Untitled",
        content: "",
        pinned: false,
        deleted: false,
        createdAt: now,
        updatedAt: now,
    };

    notes.push(note);

    writeNotes(notes);

    return note;
}

export function getNoteById(id) {
    const notes = readNotes();

    return notes.find((note) => note.id === id) ?? null;
}

export function updateNote(id, changes) {
    const notes = readNotes();

    const noteIndex = notes.findIndex(
        (note) => note.id === id,
    );

    if (noteIndex === -1) {
        return null;
    }

    const currentNote = notes[noteIndex];

    const updatedNote = {
        ...currentNote,
        ...changes,

        id: currentNote.id,
        createdAt: currentNote.createdAt,
        updatedAt: new Date().toISOString(),
    };

    notes[noteIndex] = updatedNote;

    writeNotes(notes);

    return updatedNote;
}

export function moveNoteToTrash(id) {
    return updateNote(id, {
        deleted: true,
    });
}

export function restoreNote(id) {
    return updateNote(id, {
        deleted: false,
    });
}

export function deleteNotePermanently(id) {
    const notes = readNotes();

    const filteredNotes = notes.filter(
        (note) => note.id !== id,
    );

    writeNotes(filteredNotes);
}