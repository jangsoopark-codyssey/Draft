const columns = "id,title,content,pinned,deleted,mode,created_at,updated_at";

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

    return {
        async getAllNotes() {
            const notes = [];
            let cursor;
            while (true) {
                let query = owned(table().select(columns)).order("id").limit(1000);
                if (cursor) query = query.gt("id", cursor);
                const rows = await execute(query);
                if (!rows.length) return notes;
                notes.push(...rows.map(toNote));
                cursor = rows.at(-1).id;
            }
        },
        async getNoteById(id) {
            const row = await execute(owned(table().select(columns)).eq("id", id).maybeSingle());
            return row ? toNote(row) : null;
        },
        async createNote({ id, title = "Untitled", content = "" } = {}) {
            const query = id
                ? table().upsert({ id, title, content }, { onConflict: "id" })
                : table().insert({ title, content });
            return toNote(await execute(query.select(columns).single()));
        },
        async updateNote(id, changes) {
            const fields = {};
            for (const field of ["title", "content", "pinned", "mode"]) {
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
