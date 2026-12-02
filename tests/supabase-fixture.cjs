const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { setTimeout: delay } = require("node:timers/promises");

const fixtureUrl = "https://draft-test.supabase.co";
const fixtureKey = "sb_publishable_draft-fixture";
const accounts = ["one", "two"].map((name, index) => ({
    id: `11111111-1111-4111-8111-11111111111${index}`,
    email: `${name}@example.test`,
    password: "fixture-password",
}));
const timestamp = "2025-01-01T00:00:00.000Z";

function sessionFor({ id, email }) {
    const expiresAt = Math.floor(Date.now() / 1000) + 3600;
    const encode = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
    const token = [
        encode({ alg: "HS256", typ: "JWT" }),
        encode({ sub: id, exp: expiresAt, role: "authenticated" }),
        Buffer.from("fixture-signature").toString("base64url"),
    ].join(".");
    return {
        access_token: token,
        refresh_token: `refresh-${id}`,
        expires_in: 3600,
        expires_at: expiresAt,
        token_type: "bearer",
        user: { id, email, aud: "authenticated", role: "authenticated", app_metadata: {}, user_metadata: {} },
    };
}

function matchesFilters(row, searchParams) {
    for (const [field, filter] of searchParams) {
        if (filter.startsWith("eq.") && String(row[field]) !== filter.slice(3)) return false;
        if (filter.startsWith("neq.") && String(row[field]) === filter.slice(4)) return false;
        if (filter.startsWith("gt.") && String(row[field]) <= filter.slice(3)) return false;
    }
    return true;
}

function isPublic(note) {
    return note.visibility === "public" && !note.deleted;
}

async function installFixture(context, initialNotes) {
    const sessions = accounts.map(sessionFor);
    const rows = initialNotes.map(({ createdAt, updatedAt, mode, ...fields }) => ({
        owner_id: accounts[0].id,
        visibility: "private",
        ...fields,
        created_at: createdAt,
        updated_at: updatedAt,
        mode: mode ?? null,
    }));
    const fixture = {
        rows,
        reactions: [],
        requests: [],
        beforeRequest: async () => {},
        loseCreateResponse: false,
    };
    await context.route(`${fixtureUrl}/**`, async (route) => {
        const request = route.request();
        const { pathname, searchParams } = new URL(request.url());
        const method = request.method();
        const headers = request.headers();
        const data = request.postDataJSON();
        const session = sessions.find(({ access_token }) => headers.authorization === `Bearer ${access_token}`);
        function respond(status, body) {
            return route.fulfill({
                status,
                headers: {
                    "access-control-allow-origin": "*",
                    "access-control-allow-headers": "*",
                    "access-control-allow-methods": "GET, POST, PATCH, DELETE, OPTIONS",
                },
                ...(body === undefined ? {} : { json: body }),
            });
        }
        if (method === "OPTIONS") return respond(204);
        fixture.requests.push({ pathname, method, data, searchParams, owner: session?.user.id });
        if (headers.apikey !== fixtureKey) return respond(401, { message: "Wrong fixture key" });

        if (pathname === "/auth/v1/token" && method === "POST") {
            const account = accounts.find(({ email, password }) => email === data?.email && password === data?.password);
            return account
                ? respond(200, sessions[accounts.indexOf(account)])
                : respond(400, { code: "invalid_credentials", msg: "Invalid login credentials" });
        }
        if (!session) return respond(401, { message: "Missing session" });
        if (pathname === "/auth/v1/logout" && method === "POST") return respond(204);
        if (pathname === "/auth/v1/user" && method === "GET") return respond(200, session.user);
        const ownerId = session.user.id;
        if (await fixture.beforeRequest({ pathname, method, data, ownerId, searchParams }) === false) {
            return respond(503, { code: "fixture_error", message: "Fixture request failed" });
        }

        if (pathname === "/rest/v1/note_reactions") {
            const reactions = fixture.reactions;
            const matching = reactions.filter((row) => row.user_id === ownerId && matchesFilters(row, searchParams));
            if (method === "GET") {
                const cursor = searchParams.get("or")?.match(/^\(note_id\.gt\.([^,]+),and\(note_id\.eq\.\1,kind\.gt\.(like|save)\)\)$/);
                const page = cursor
                    ? matching.filter(({ note_id, kind }) => note_id > cursor[1] || (note_id === cursor[1] && kind > cursor[2]))
                    : matching;
                page.sort((a, b) => a.note_id.localeCompare(b.note_id) || a.kind.localeCompare(b.kind));
                return respond(200, page.slice(0, Number(searchParams.get("limit") ?? page.length)));
            }
            if (method === "POST") {
                const note = rows.find(({ id }) => id === data.note_id);
                if (data.user_id !== ownerId || !note || !isPublic(note)) {
                    return respond(403, { message: "Reaction is not allowed" });
                }
                const existing = reactions.find(({ note_id, kind, user_id }) =>
                    note_id === data.note_id && kind === data.kind && user_id === ownerId);
                if (!existing) reactions.push({ ...data, created_at: timestamp });
                return respond(201);
            }
            if (method === "DELETE") {
                for (const row of matching) reactions.splice(reactions.indexOf(row), 1);
                return respond(204);
            }
            return respond(405, { message: "Unknown reaction method" });
        }
        if (pathname !== "/rest/v1/notes") return respond(404, { message: "Unknown fixture endpoint" });

        const matches = rows.filter((row) =>
            (row.owner_id === ownerId || (method === "GET" && isPublic(row))) && matchesFilters(row, searchParams));
        let result = matches;
        if (method === "POST") {
            if (data?.owner_id && data.owner_id !== ownerId) return respond(403, { message: "Wrong owner" });
            let row = rows.find(({ id }) => id === data.id);
            if (row) {
                if (row.owner_id !== ownerId || !headers.prefer?.includes("resolution=merge-duplicates")) {
                    return respond(409, { message: "Duplicate fixture ID" });
                }
                Object.assign(row, data, { updated_at: new Date().toISOString() });
            } else {
                row = {
                    id: randomUUID(), content: "", pinned: false, deleted: false, mode: null, visibility: "private",
                    created_at: timestamp, updated_at: timestamp, ...data, owner_id: ownerId,
                };
                rows.push(row);
            }
            if (fixture.loseCreateResponse) {
                fixture.loseCreateResponse = false;
                return route.abort("failed");
            }
            result = [row];
        } else if (method === "PATCH") {
            if (data?.owner_id && data.owner_id !== ownerId) return respond(403, { message: "Wrong owner" });
            for (const row of matches) Object.assign(row, data, { updated_at: new Date().toISOString() });
        } else if (method === "DELETE") {
            result = matches.filter(({ deleted }) => deleted);
            for (const row of result) rows.splice(rows.indexOf(row), 1);
        } else if (method !== "GET") {
            return respond(405, { message: "Unknown fixture method" });
        }

        if (headers.accept?.includes("application/vnd.pgrst.object")) {
            return result.length === 1
                ? respond(200, result[0])
                : respond(406, { code: "PGRST116", message: "Expected one note" });
        }
        return respond(200, result.sort((a, b) => a.id.localeCompare(b.id))
            .slice(0, Number(searchParams.get("limit") ?? result.length)));
    });
    return fixture;
}

async function waitForRow(fixture, matches) {
    for (let attempt = 0; attempt < 200; attempt += 1) {
        const row = fixture.rows.find(matches);
        if (row) return row;
        await delay(25);
    }
    assert.fail("Timed out waiting for the remote note fixture");
}

module.exports = { accounts, installFixture, waitForRow };
