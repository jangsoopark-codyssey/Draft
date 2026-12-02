import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";

const NotesContext = createContext(null);

function useOperationQueue() {
    const operations = useRef(Promise.resolve());

    return useCallback((operation) => {
        const next = operations.current.then(operation);
        // A failed job must not prevent subsequent retries or saves.
        operations.current = next.catch(() => {});
        return next;
    }, []);
}

export function NotesProvider({ children, repository }) {
    const [notes, setNotes] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [publicNotes, setPublicNotes] = useState([]);
    const [reactions, setReactions] = useState([]);
    const [socialLoading, setSocialLoading] = useState(true);
    const [socialError, setSocialError] = useState(null);
    const activeRepository = useRef(null);
    const request = useRef(0);
    const socialRequest = useRef(0);
    const enqueue = useOperationQueue();
    const enqueueSocial = useOperationQueue();

    const reload = useCallback(() => {
        const version = ++request.current;
        setLoading(true);
        setError(null);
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

    const reloadSocial = useCallback(() => {
        const version = ++socialRequest.current;
        setSocialLoading(true);
        setSocialError(null);
        return enqueueSocial(async () => {
            try {
                const [published, personal] = await Promise.all([
                    repository.getPublicNotes(),
                    repository.getReactions(),
                ]);
                if (activeRepository.current === repository && version === socialRequest.current) {
                    setPublicNotes(published);
                    setReactions(personal);
                }
            } catch (cause) {
                if (activeRepository.current === repository && version === socialRequest.current) {
                    setPublicNotes([]);
                    setSocialError(cause);
                }
            } finally {
                if (activeRepository.current === repository && version === socialRequest.current) {
                    setSocialLoading(false);
                }
            }
        });
    }, [enqueueSocial, repository]);

    const setReaction = useCallback((noteId, kind, enabled) => enqueueSocial(async () => {
        await repository.setReaction(noteId, kind, enabled);
        if (activeRepository.current === repository) {
            setReactions((current) => {
                const remaining = current.filter((item) => item.noteId !== noteId || item.kind !== kind);
                return enabled ? [...remaining, { noteId, kind }] : remaining;
            });
        }
    }), [enqueueSocial, repository]);

    useEffect(() => {
        activeRepository.current = repository;
        reload();

        return () => {
            activeRepository.current = null;
            request.current += 1;
            socialRequest.current += 1;
        };
    }, [reload, repository]);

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

    const getPublicNote = useCallback((id) => repository.getPublicNote(id), [repository]);
    const createNote = useCallback((fields) => mutate("createNote", fields), [mutate]);
    const updateNote = useCallback((id, fields) => mutate("updateNote", id, fields), [mutate]);
    const moveNoteToTrash = useCallback((id) => mutate("moveNoteToTrash", id), [mutate]);
    const restoreNote = useCallback((id) => mutate("restoreNote", id), [mutate]);
    const deleteNotePermanently = useCallback((id) => mutate("deleteNotePermanently", id), [mutate]);

    return (
        <NotesContext.Provider value={{
            notes, loading, error, reload, createNote, updateNote,
            moveNoteToTrash, restoreNote, deleteNotePermanently,
            publicNotes, reactions, setReaction, getPublicNote, reloadSocial, socialLoading, socialError,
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
