export const STORAGE_KEY = "draft.notes";

function isNote(note) {
    return note !== null &&
        typeof note === "object" &&
        !Array.isArray(note) &&
        typeof note.id === "string" &&
        note.id.length > 0 &&
        typeof note.title === "string" &&
        typeof note.content === "string" &&
        typeof note.pinned === "boolean" &&
        typeof note.deleted === "boolean" &&
        typeof note.createdAt === "string" &&
        typeof note.updatedAt === "string" &&
        (note.mode === undefined || note.mode === "plain" || note.mode === "rich");
}

export function createNoteId() {
    if (typeof globalThis.crypto?.randomUUID === "function") {
        return globalThis.crypto.randomUUID();
    }

    if (typeof globalThis.crypto?.getRandomValues === "function") {
        const bytes = globalThis.crypto.getRandomValues(new Uint8Array(16));
        bytes[6] = (bytes[6] & 0x0f) | 0x40;
        bytes[8] = (bytes[8] & 0x3f) | 0x80;

        const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
        return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join("-");
    }

    return `note-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function createNoteRepository(storage, withWriteLock = (write) => write()) {
    function readNotes() {
        try {
            const raw = storage.getItem(STORAGE_KEY);
            const notes = raw === null ? [] : JSON.parse(raw);
            if (!Array.isArray(notes) || !notes.every(isNote) ||
                new Set(notes.map(({ id }) => id)).size !== notes.length) {
                throw new Error("Invalid note records.");
            }
            return notes;
        } catch (cause) {
            throw new Error("Could not read saved notes.", { cause });
        }
    }

    function writeNotes(notes) {
        try {
            storage.setItem(STORAGE_KEY, JSON.stringify(notes));
        } catch (cause) {
            throw new Error("Could not save notes.", { cause });
        }
    }

    function changeNotes(change) {
        return withWriteLock(() => {
            const notes = readNotes();
            const note = change(notes);
            writeNotes(notes);
            return note;
        });
    }

    function changeNote(id, change) {
        return changeNotes((notes) => {
            const index = notes.findIndex((note) => note.id === id);
            if (index === -1) {
                throw new Error("Note not found.");
            }
            return change(notes, index);
        });
    }

    function updateFields(id, changes) {
        return changeNote(id, (notes, index) => {
            const current = notes[index];
            const updated = { ...current, ...changes, updatedAt: new Date().toISOString() };
            if (!isNote(updated)) {
                throw new Error("Invalid note fields.");
            }
            if (updated.mode === undefined) {
                delete updated.mode;
            }
            notes[index] = updated;
            return updated;
        });
    }

    return {
        async getAllNotes() {
            return readNotes();
        },

        async getNoteById(id) {
            return readNotes().find((note) => note.id === id) ?? null;
        },

        async createNote({ title = "Untitled", content = "" } = {}) {
            return changeNotes((notes) => {
                const now = new Date().toISOString();
                let id = createNoteId();
                while (notes.some((note) => note.id === id)) {
                    id = createNoteId();
                }
                const note = { id, title, content, pinned: false, deleted: false, createdAt: now, updatedAt: now };
                if (!isNote(note)) {
                    throw new Error("Invalid note fields.");
                }
                notes.push(note);
                return note;
            });
        },

        async updateNote(id, changes) {
            const fields = {};
            for (const field of ["title", "content", "pinned", "mode"]) {
                if (Object.hasOwn(changes, field)) {
                    fields[field] = changes[field];
                }
            }
            return updateFields(id, fields);
        },

        async moveNoteToTrash(id) {
            return updateFields(id, { deleted: true });
        },

        async restoreNote(id) {
            return updateFields(id, { deleted: false });
        },

        async deleteNotePermanently(id) {
            return changeNote(id, (notes, index) => {
                if (!notes[index].deleted) {
                    throw new Error("Move the note to Trash before deleting it permanently.");
                }
                const [note] = notes.splice(index, 1);
                return note;
            });
        },
    };
}
