import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { createNoteRepository, STORAGE_KEY } from "../lib/noteRepository.js";

const NotesContext = createContext(null);

const browserRepository = createNoteRepository({
    getItem: (key) => window.localStorage.getItem(key),
    setItem: (key, value) => window.localStorage.setItem(key, value),
}, (write) => window.navigator.locks ? window.navigator.locks.request(STORAGE_KEY, write) : write());

export function NotesProvider({ children, repository = browserRepository }) {
    const [notes, setNotes] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const activeRepository = useRef(null);
    const request = useRef(0);
    const operations = useRef(Promise.resolve());

    const enqueue = useCallback((operation) => {
        const next = operations.current.then(operation);
        // A failed job must not prevent subsequent retries or saves.
        operations.current = next.catch(() => {});
        return next;
    }, []);

    const read = useCallback((showLoading) => {
        const version = ++request.current;
        if (showLoading) {
            setLoading(true);
            setError(null);
        }
        return enqueue(async () => {
            try {
                const nextNotes = await repository.getAllNotes();
                if (activeRepository.current === repository && version === request.current) {
                    setNotes(nextNotes);
                    setError(null);
                }
            } catch (cause) {
                if (activeRepository.current === repository && version === request.current) {
                    setError(cause);
                }
            } finally {
                if (activeRepository.current === repository && version === request.current) {
                    setLoading(false);
                }
            }
        });
    }, [enqueue, repository]);

    const reload = useCallback(() => read(true), [read]);

    useEffect(() => {
        activeRepository.current = repository;
        reload();

        function onStorage(event) {
            if (event.key === STORAGE_KEY || event.key === null) {
                read(false);
            }
        }

        if (repository === browserRepository) {
            window.addEventListener("storage", onStorage);
        }
        return () => {
            activeRepository.current = null;
            request.current += 1;
            window.removeEventListener("storage", onStorage);
        };
    }, [read, reload, repository]);

    const mutate = useCallback((method, ...args) => enqueue(async () => {
        const note = await repository[method](...args);
        if (activeRepository.current === repository) {
            setNotes((current) => {
                if (method === "deleteNotePermanently") {
                    return current.filter(({ id }) => id !== note.id);
                }

                return current.some(({ id }) => id === note.id)
                    ? current.map((item) => item.id === note.id ? note : item)
                    : [...current, note];
            });
        }
        return note;
    }), [enqueue, repository]);

    const createNote = useCallback((fields) => mutate("createNote", fields), [mutate]);
    const updateNote = useCallback((id, fields) => mutate("updateNote", id, fields), [mutate]);
    const moveNoteToTrash = useCallback((id) => mutate("moveNoteToTrash", id), [mutate]);
    const restoreNote = useCallback((id) => mutate("restoreNote", id), [mutate]);
    const deleteNotePermanently = useCallback((id) => mutate("deleteNotePermanently", id), [mutate]);

    return (
        <NotesContext.Provider value={{
            notes, loading, error, reload, createNote, updateNote,
            moveNoteToTrash, restoreNote, deleteNotePermanently,
        }}>
            {children}
        </NotesContext.Provider>
    );
}

export function useNotes() {
    const context = useContext(NotesContext);
    if (!context) {
        throw new Error("useNotes requires a NotesProvider.");
    }
    return context;
}
