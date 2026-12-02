const columns = "id,title,content,pinned,deleted,mode,visibility,created_at,updated_at";

function toNote(row) {
    const { mode, created_at, updated_at, ...fields } = row;
    return { ...fields, ...(mode == null ? {} : { mode }), createdAt: created_at, updatedAt: updated_at };
}

export function createSupabaseNoteRepository(client, ownerId, getSession) {
    const table = () => client.from("notes");
    const owned = (query) => query.eq("owner_id", ownerId);

    function checkSession(session) {
        if (session?.user.id !== ownerId) throw new Error("The note session has ended.");
    }

    async function execute(query) {
        checkSession(getSession());
        const { data: auth, error: authError } = await client.auth.getSession();
        if (authError) throw authError;
        checkSession(getSession());
        checkSession(auth.session);

        // Bind the query to the observed session even if Auth changes while fetching.
        const { data, error } = await query.setHeader("Authorization", `Bearer ${auth.session.access_token}`);
        checkSession(getSession());
        if (error) throw error;
        return data;
    }

    async function update(id, changes) {
        return toNote(await execute(owned(table().update(changes)).eq("id", id).select(columns).single()));
    }

    async function readNotes(baseQuery) {
        const notes = [];
        let cursor;
        while (true) {
            let query = baseQuery().order("id").limit(1000);
            if (cursor) query = query.gt("id", cursor);
            const rows = await execute(query);
            if (!rows.length) return notes;
            notes.push(...rows.map(toNote));
            cursor = rows.at(-1).id;
        }
    }

    function published(query) {
        return query.eq("visibility", "public").eq("deleted", false);
    }

    const reactions = () => client.from("note_reactions");

    return {
        getAllNotes() {
            return readNotes(() => owned(table().select(columns)));
        },
        getPublicNotes() {
            return readNotes(() => published(table().select(columns)));
        },
        async getPublicNote(id) {
            if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return null;
            const row = await execute(published(table().select(columns)).eq("id", id).maybeSingle());
            return row ? toNote(row) : null;
        },
        async getReactions() {
            const all = [];
            let afterId;
            let afterKind;
            while (true) {
                let query = reactions().select("note_id,kind").eq("user_id", ownerId)
                    .order("note_id").order("kind").limit(1000);
                if (afterId) {
                    query = query.or(`note_id.gt.${afterId},and(note_id.eq.${afterId},kind.gt.${afterKind})`);
                }
                const rows = await execute(query);
                if (!rows.length) return all;
                all.push(...rows.map(({ note_id, kind }) => ({ noteId: note_id, kind })));
                ({ note_id: afterId, kind: afterKind } = rows.at(-1));
            }
        },
        async setReaction(noteId, kind, enabled) {
            if (enabled) {
                await execute(reactions().upsert({ user_id: ownerId, note_id: noteId, kind }, {
                    onConflict: "user_id,note_id,kind",
                    ignoreDuplicates: true,
                }));
            } else {
                await execute(reactions().delete().eq("user_id", ownerId).eq("note_id", noteId).eq("kind", kind));
            }
        },
        async getNoteById(id) {
            const row = await execute(owned(table().select(columns)).eq("id", id).maybeSingle());
            return row ? toNote(row) : null;
        },
        async createNote({ id, title = "Untitled", content = "", visibility = "private" } = {}) {
            const query = id
                ? table().upsert({ id, title, content, visibility }, { onConflict: "id" })
                : table().insert({ title, content, visibility });
            return toNote(await execute(query.select(columns).single()));
        },
        async updateNote(id, changes) {
            const fields = {};
            for (const field of ["title", "content", "pinned", "mode", "visibility"]) {
                if (Object.hasOwn(changes, field)) fields[field] = changes[field] ?? null;
            }
            return update(id, fields);
        },
        async moveNoteToTrash(id) {
            return update(id, { deleted: true });
        },
        async restoreNote(id) {
            return update(id, { deleted: false });
        },
        async deleteNotePermanently(id) {
            const query = owned(table().delete()).eq("id", id).eq("deleted", true).select(columns).single();
            return toNote(await execute(query));
        },
    };
}
