const assert = require("node:assert/strict");
const { after, before, test } = require("node:test");
const { chromium } = require("playwright");
const { accounts, installFixture, waitForRow } = require("./supabase-fixture.cjs");

const appUrl = new URL(process.env.DRAFT_URL || "http://localhost:5173/");
assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(appUrl.hostname),
    "Use a local app configured for the Supabase fixture.");

const storageKey = "draft.notes";
const timestamp = "2025-01-01T00:00:00.000Z";
const ids = [
    "00000000-0000-4000-8000-000000000001",
    "00000000-0000-4000-8000-000000000002",
    "00000000-0000-4000-8000-000000000003",
];
const sections = [
    { path: "notes", label: /^(All )?Notes$/, id: ids[0] },
    { path: "pinned", label: /^Pinned$/, id: ids[1] },
    { path: "trash", label: /^Trash$/, id: ids[2] },
];

const remoteNotes = sections.map(({ path, id }) => ({
    id,
    title: `${path} fixture`,
    ...(path === "notes"
        ? { mode: "plain", content: "Legacy plain text" }
        : { content: "<p><strong>Rich text fixture</strong></p>" }),
    pinned: path === "pinned",
    deleted: path === "trash",
    createdAt: timestamp,
    updatedAt: timestamp,
}));
const phase1Notes = JSON.stringify(remoteNotes.map((note, index) => ({
    ...note,
    id: `old-storage-${index}`,
    title: `local-only ${note.title}`,
})));

let browser;

before(async () => {
    browser = await chromium.launch({ channel: process.env.DRAFT_BROWSER_CHANNEL });
});

after(async () => {
    await browser?.close();
});

function url(hash = "") {
    const target = new URL(appUrl);
    target.hash = hash;
    return target.href;
}

function browserTest(name, run, {
    storage = phase1Notes,
    signedIn = true,
    contextOptions = {},
} = {}) {
    test(name, async () => {
        const context = await browser.newContext({
            ...contextOptions,
            storageState: {
                cookies: [],
                origins: [{
                    origin: appUrl.origin,
                    localStorage: [{ name: storageKey, value: storage }],
                }],
            },
        });
        try {
            await context.route("**/*", (route) => new URL(route.request().url()).origin === appUrl.origin
                ? route.continue()
                : route.abort());
            const fixture = await installFixture(context, remoteNotes);
            const page = await context.newPage();
            if (signedIn) {
                await page.goto(url("/login"));
                await signIn(page, accounts[0]);
                await page.waitForURL(url("/notes"));
            }
            await run(page, fixture);
            assert.equal(await page.evaluate((key) => localStorage.getItem(key), storageKey), storage);
        } finally {
            await context.close();
        }
    });
}

async function signIn(page, { email, password }) {
    await page.getByLabel("Email", { exact: true }).fill(email);
    await page.getByLabel("Password", { exact: true }).fill(password);
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
}

async function assertSection(page, section, current = "page") {
    await page.getByRole("heading", { name: section.label, level: 1 }).waitFor();
    const navigation = page.getByRole("navigation");
    const active = navigation.getByRole("link", { name: section.label });
    await active.and(navigation.locator(`[aria-current="${current}"]`)).waitFor();
    assert.equal(await navigation.locator("[aria-current]").count(), 1);
    assert.equal(await active.getAttribute("href"), `#/${section.path}`);
    assert.equal(await active.getAttribute("aria-current"), current);
}

for (const section of sections) {
    for (const id of [undefined, section.id]) {
        const hash = id ? `/${section.path}/${encodeURIComponent(id)}` : `/${section.path}`;

        browserTest(`opens and refreshes #${hash}`, async (page) => {
            async function assertRoute() {
                await page.waitForURL(url(hash));
                await assertSection(page, section, id ? "location" : "page");
                await page.getByRole("link", { name: new RegExp(`${section.path} fixture`) }).waitFor();
                if (id) {
                    await page.waitForFunction((title) =>
                        document.querySelector('input[aria-label="Title"]')?.value === title,
                    `${section.path} fixture`);
                }
            }

            await page.goto(url(hash));
            await assertRoute();
            await page.reload();
            await assertRoute();

            if (id) {
                await page.getByRole("navigation").getByRole("link", { name: section.label }).click();
                await page.waitForURL(url(`/${section.path}`));
                await assertSection(page, section);
            }
        });
    }
}

browserTest("defaults to Notes and tracks shared navigation in browser history", async (page) => {
    const [notes, pinned, trash] = sections;
    await page.goto(url());
    await page.waitForURL(url("/notes"));
    await assertSection(page, notes);

    const navigation = page.getByRole("navigation");
    for (const section of [pinned, trash]) {
        await navigation.getByRole("link", { name: section.label }).click();
        await page.waitForURL(url(`/${section.path}`));
        await assertSection(page, section);
    }

    await page.goBack();
    await page.waitForURL(url("/pinned"));
    await assertSection(page, pinned);
    await page.goForward();
    await page.waitForURL(url("/trash"));
    await assertSection(page, trash);
});

for (const hash of ["/unknown", "/notes/note-1/extra"]) {
    browserTest(`shows Not Found on direct entry and refresh for #${hash}`, async (page) => {
        const heading = page.getByRole("heading", { name: "Not Found", level: 1, exact: true });
        const notesLink = page.getByRole("navigation").getByRole("link", { name: sections[0].label });
        await page.goto(url(hash));
        await heading.waitFor();
        await page.reload();
        await heading.waitFor();
        assert.equal(page.url(), url(hash));
        await notesLink.waitFor();

        const recoveryLink = hash === "/unknown"
            ? page.getByRole("main").getByRole("link", { name: "Back to Notes" })
            : notesLink;
        await recoveryLink.click();
        await page.waitForURL(url("/notes"));
        await assertSection(page, sections[0]);
    });
}

function noteLink(page, title) {
    return page.getByRole("link", { name: new RegExp(title) });
}

function sectionLink(page, title) {
    return page.getByRole("navigation").getByRole("link", { name: title, exact: true });
}

function titleInput(page) {
    return page.getByRole("textbox", { name: "Title", exact: true });
}

function editor(page) {
    return page.getByRole("textbox", { name: "Note content", exact: true });
}

function waitForStoredTitle(fixture, title) {
    return waitForRow(fixture, (note) => note.title === title);
}

browserTest("creates a note with validation, autosaves the detail and submits an explicit edit", async (page, fixture) => {
    await page.goto(url("/notes"));
    await page.getByRole("link", { name: /New Note/ }).click();
    await page.waitForURL(url("/notes/new"));

    const create = page.getByRole("button", { name: "Create Note" });
    await create.click();
    await page.getByRole("alert").filter({ hasText: /title.*required|required.*title/i }).waitFor();

    await titleInput(page).fill("A newly created note");
    await editor(page).fill("Initial body");
    await create.click();
    const created = await waitForStoredTitle(fixture, "A newly created note");
    const detailUrl = url(`/notes/${encodeURIComponent(created.id)}`);
    await page.waitForURL(detailUrl);
    assert.match(created.content, /Initial body/);

    await titleInput(page).fill("Autosaved title");
    await editor(page).fill("Autosaved body");
    await waitForRow(fixture, (note) => note.id === created.id
        && note.title === "Autosaved title" && note.content.includes("Autosaved body"));

    await page.reload();
    await titleInput(page).waitFor();
    assert.equal(await titleInput(page).inputValue(), "Autosaved title");
    assert.equal(await editor(page).textContent(), "Autosaved body");

    await page.getByRole("link", { name: "Edit", exact: true }).click();
    await page.waitForURL(`${detailUrl}/edit`);
    await titleInput(page).fill("Explicitly saved title");
    await page.getByRole("button", { name: "Save Changes" }).click();
    await page.waitForURL(detailUrl);
    assert.equal((await waitForStoredTitle(fixture, "Explicitly saved title")).id, created.id);
    await noteLink(page, "Explicitly saved title").waitFor();
});

browserTest("searches titles and plain-text content with section filtering", async (page) => {
    await page.goto(url("/notes"));
    const search = page.getByRole("searchbox", { name: "Search notes" });
    await noteLink(page, "notes fixture").waitFor();
    await noteLink(page, "pinned fixture").waitFor();
    assert.equal(await noteLink(page, "trash fixture").count(), 0);

    await search.fill("PINNED FIXTURE");
    await noteLink(page, "notes fixture").waitFor({ state: "hidden" });
    await noteLink(page, "pinned fixture").waitFor();
    await search.fill("legacy plain text");
    await noteLink(page, "pinned fixture").waitFor({ state: "hidden" });
    await noteLink(page, "notes fixture").waitFor();
    await search.fill("not in any note");
    await page.getByText("No matching notes.").waitFor();
});

browserTest("pins, unpins, moves to Trash, restores and permanently deletes a note", async (page, fixture) => {
    const id = encodeURIComponent(sections[0].id);
    await page.goto(url(`/notes/${id}`));
    await page.getByRole("button", { name: "Pin", exact: true }).click();
    await page.getByRole("button", { name: "Unpin", exact: true }).waitFor();
    await sectionLink(page, "Pinned").click();
    await noteLink(page, "notes fixture").click();
    await page.waitForURL(url(`/pinned/${id}`));
    await page.getByRole("button", { name: "Unpin", exact: true }).click();
    await page.waitForURL(url("/pinned"));
    await noteLink(page, "notes fixture").waitFor({ state: "hidden" });

    await sectionLink(page, "Notes").click();
    await noteLink(page, "notes fixture").click();
    await page.getByRole("button", { name: "Move to Trash", exact: true }).click();
    await page.waitForURL(url("/notes"));
    await noteLink(page, "notes fixture").waitFor({ state: "hidden" });

    await sectionLink(page, "Trash").click();
    await noteLink(page, "notes fixture").click();
    await page.waitForURL(url(`/trash/${id}`));
    await page.getByRole("button", { name: "Restore", exact: true }).click();
    await page.waitForURL(url("/trash"));
    await noteLink(page, "notes fixture").waitFor({ state: "hidden" });
    await sectionLink(page, "Notes").click();
    await noteLink(page, "notes fixture").waitFor();

    await sectionLink(page, "Trash").click();
    await noteLink(page, "trash fixture").click();
    page.once("dialog", (dialog) => dialog.accept());
    await page.getByRole("button", { name: "Delete Permanently", exact: true }).click();
    await page.waitForURL(url("/trash"));
    await page.reload();
    await page.getByText("Trash is empty.").waitFor();
    assert.equal(fixture.rows.some((note) => note.id === sections[2].id), false);
    await page.goto(url(`/trash/${ids[2]}`));
    await page.getByText("Note not found.", { exact: true }).waitFor();
});

browserTest("reports missing notes and opens the list again", async (page) => {
    await page.goto(url("/notes/missing-note"));
    await page.getByText("Note not found.", { exact: true }).waitFor();
    await sectionLink(page, "Notes").click();
    await page.waitForURL(url("/notes"));
    await noteLink(page, "notes fixture").waitFor();
});

browserTest("surfaces a failed remote read and recovers on retry without touching corrupt local data", async (page, fixture) => {
    fixture.beforeRequest = async ({ method }) => method !== "GET";
    await page.reload();
    await page.getByText("Could not load notes.").waitFor();
    fixture.beforeRequest = async () => {};
    await page.getByRole("button", { name: "Retry", exact: true }).click();
    await noteLink(page, "notes fixture").waitFor();
}, { storage: "{invalid notes" });

browserTest("opens and leaves the editor by touch at mobile widths", async (page) => {
    await page.goto(url("/notes"));
    await noteLink(page, "notes fixture").tap();
    await page.waitForURL(url(`/notes/${ids[0]}`));
    await titleInput(page).waitFor();
    await noteLink(page, "notes fixture").waitFor({ state: "hidden" });
    await page.getByRole("link", { name: "Back to Notes", exact: true }).tap();
    await page.waitForURL(url("/notes"));
    await noteLink(page, "notes fixture").waitFor();
    await titleInput(page).waitFor({ state: "hidden" });
}, {
    contextOptions: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true },
});

async function selectEditorContents(content) {
    await content.evaluate((element) => {
        element.focus();
        const range = document.createRange();
        range.selectNodeContents(element);
        const selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
    });
}

browserTest("formats multi-block selections and persists editor formatting on refresh", async (page, fixture) => {
    await page.goto(url(`/notes/${ids[0]}`));
    const content = editor(page);
    await content.getByText("Legacy plain text").waitFor();
    await content.fill("First block");
    await content.press("End");
    await content.press("Enter");
    await content.pressSequentially("Second block");

    const toolbar = page.getByLabel("Note formatting", { exact: true });
    const bold = toolbar.getByRole("button", { name: "Bold", exact: true });
    await selectEditorContents(content);
    await bold.click();
    await content.locator("strong").filter({ hasText: "First block" }).waitFor();
    await content.locator("strong").filter({ hasText: "Second block" }).waitFor();
    assert.equal(await bold.getAttribute("aria-pressed"), "true");

    await selectEditorContents(content);
    await toolbar.getByRole("combobox", { name: "Text style" }).selectOption("h2");
    await content.getByRole("heading", { name: "First block", level: 2 }).waitFor();
    await content.getByRole("heading", { name: "Second block", level: 2 }).waitFor();

    await selectEditorContents(content);
    await toolbar.getByRole("button", { name: "Bulleted list", exact: true }).click();
    await content.locator("ul li").filter({ hasText: "First block" }).waitFor();
    await content.locator("ul li").filter({ hasText: "Second block" }).waitFor();

    await waitForRow(fixture, (note) => note.id === ids[0] && note.content.includes("<ul>") && note.mode === null);
    await page.reload();
    await content.locator("ul li").filter({ hasText: "First block" }).waitFor();
    await content.locator("ul li").filter({ hasText: "Second block" }).waitFor();
});

browserTest("uses plain text for clipboard copy and paste without changing copied formatting", async (page, fixture) => {
    await page.goto(url(`/pinned/${ids[1]}`));
    const content = editor(page);
    await content.getByText("Rich text fixture").waitFor();
    const beforeCopy = await content.innerHTML();
    await page.getByRole("button", { name: "Copy Plain", exact: true }).click();
    await page.getByRole("status").filter({ hasText: "Copied as plain text." }).waitFor();
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()), "Rich text fixture");
    assert.equal(await content.innerHTML(), beforeCopy);

    await selectEditorContents(content);
    await content.evaluate((element) => {
        const clipboardData = new DataTransfer();
        clipboardData.setData("text/plain", "Pasted first\nPasted second");
        clipboardData.setData("text/html", "<strong>Pasted first</strong><em>Pasted second</em>");
        element.dispatchEvent(new ClipboardEvent("paste", { clipboardData, bubbles: true, cancelable: true }));
    });
    await content.getByText("Pasted first", { exact: false }).waitFor();
    assert.match(await content.innerHTML(), /Pasted second/);
    assert.doesNotMatch(await content.innerHTML(), /<strong>|<em>/);
    await waitForRow(fixture, (note) => note.id === ids[1] && note.content.includes("Pasted second"));
}, {
    contextOptions: { permissions: ["clipboard-read", "clipboard-write"] },
});

browserTest("retains a failed create draft and accepts one note when submission is retried twice", async (page, fixture) => {
    await page.goto(url("/notes/new"));
    const title = titleInput(page);
    const create = page.getByRole("button", { name: "Create Note", exact: true });
    await title.fill("Keep this draft");
    await editor(page).fill("Keep this content");
    fixture.beforeRequest = async ({ method }) => method !== "POST";
    await create.click();

    await page.getByRole("alert").filter({ hasText: /could not|failed|quota/i }).waitFor();
    assert.equal(await title.inputValue(), "Keep this draft");
    assert.equal(await editor(page).textContent(), "Keep this content");
    assert.equal(await page.evaluate((key) => localStorage.getItem(key), storageKey), phase1Notes);
    fixture.beforeRequest = async () => {};
    await create.evaluate((button) => {
        button.click();
        button.click();
    });

    const created = await waitForStoredTitle(fixture, "Keep this draft");
    await page.waitForURL(url(`/notes/${encodeURIComponent(created.id)}`));
    assert.equal(fixture.rows.filter((note) => note.title === "Keep this draft").length, 1);
});

browserTest("retries a committed create with a lost response without creating a duplicate", async (page, fixture) => {
    await page.goto(url("/notes/new"));
    const create = page.getByRole("button", { name: "Create Note", exact: true });
    await titleInput(page).fill("Ambiguous create");
    await editor(page).fill("Original body");
    fixture.loseCreateResponse = true;
    await create.click();

    await page.getByRole("alert").filter({ hasText: "Could not create the note." }).waitFor();
    assert.equal(await titleInput(page).inputValue(), "Ambiguous create");
    const { id } = await waitForStoredTitle(fixture, "Ambiguous create");

    await editor(page).fill("Revised body");
    await create.click();
    await page.waitForURL(url(`/notes/${id}`));

    const rows = fixture.rows.filter((note) => note.title === "Ambiguous create");
    assert.equal(rows.length, 1);
    assert.match(rows[0].content, /Revised body/);
});

browserTest("supports italic, ordered lists, safe links and clear formatting", async (page) => {
    await page.goto(url(`/notes/${ids[0]}`));
    const content = editor(page);
    const toolbar = page.getByLabel("Note formatting", { exact: true });
    await content.getByText("Legacy plain text").waitFor();
    await selectEditorContents(content);
    await toolbar.getByRole("button", { name: "Italic", exact: true }).click();
    await content.locator("em").filter({ hasText: "Legacy plain text" }).waitFor();

    await selectEditorContents(content);
    await toolbar.getByRole("button", { name: "Numbered list", exact: true }).click();
    await content.locator("ol li").filter({ hasText: "Legacy plain text" }).waitFor();

    await selectEditorContents(content);
    page.once("dialog", (dialog) => dialog.accept("https://example.com/"));
    await toolbar.getByRole("button", { name: "Link", exact: true }).click();
    const link = content.locator('a[href="https://example.com/"]');
    await link.waitFor();
    assert.equal(await link.getAttribute("rel"), "noopener noreferrer");

    await selectEditorContents(content);
    await toolbar.getByRole("button", { name: "Clear formatting", exact: true }).click();
    await content.locator("em, ol, a").first().waitFor({ state: "detached" });
    assert.equal((await content.textContent()).trim(), "Legacy plain text");
});

browserTest("preserves another tab’s remote title when saving an unrelated body field", async (page, fixture) => {
    const detail = url(`/notes/${ids[0]}`);
    const other = await page.context().newPage();
    await Promise.all([page.goto(detail), other.goto(detail)]);
    await titleInput(page).waitFor();
    await titleInput(other).fill("Title from second tab");
    await waitForStoredTitle(fixture, "Title from second tab");

    await editor(page).fill("Body from first tab");
    await waitForRow(fixture, (note) => note.id === ids[0]
        && note.title === "Title from second tab" && note.content.includes("Body from first tab"));
    await other.reload();
    await editor(other).getByText("Body from first tab").waitFor();
    assert.equal(await titleInput(other).inputValue(), "Title from second tab");
});

for (const [source, destination, title] of [
    [`/notes/${ids[2]}`, `/trash/${ids[2]}`, "trash fixture"],
    [`/pinned/${ids[0]}`, `/notes/${ids[0]}`, "notes fixture"],
]) {
    browserTest(`opens old cross-section detail #${source} at #${destination}`, async (page) => {
        await page.goto(url(source));
        await page.waitForURL(url(destination));
        await titleInput(page).and(page.locator(`input[value="${title}"]`)).waitFor();
    });
}

browserTest("disables form editing and submission while a create operation is pending", async (page, fixture) => {
    await page.goto(url("/notes/new"));
    const create = page.getByRole("button", { name: "Create Note", exact: true });
    await titleInput(page).fill("Pending create");
    let releaseRequest;
    const requestGate = new Promise((resolve) => { releaseRequest = resolve; });
    fixture.beforeRequest = async ({ method }) => {
        if (method === "POST") await requestGate;
    };

    try {
        await create.click();
        await page.getByRole("status").filter({ hasText: "Creating note…" }).waitFor();
        assert.ok(await create.isDisabled());
        assert.equal(await titleInput(page).getAttribute("readonly"), "");
        assert.equal(await editor(page).getAttribute("contenteditable"), "false");
        assert.equal(await page.evaluate((key) => localStorage.getItem(key), storageKey), phase1Notes);
    } finally {
        releaseRequest();
    }

    const created = await waitForStoredTitle(fixture, "Pending create");
    await page.waitForURL(url(`/notes/${encodeURIComponent(created.id)}`));
});

browserTest("retries the latest autosave after typing A, B, A and the last write fails", async (page, fixture) => {
    await page.goto(url(`/notes/${ids[0]}`));
    const title = titleInput(page);
    await title.waitFor();
    let releaseRequest;
    const requestGate = new Promise((resolve) => { releaseRequest = resolve; });
    let writes = 0;
    fixture.beforeRequest = async ({ method }) => {
        if (method !== "PATCH") return;
        await requestGate;
        return ++writes !== 3;
    };

    try {
        await title.fill("A");
        await title.fill("B");
        await title.fill("A");
        await page.getByRole("status").filter({ hasText: "Saving…" }).waitFor();
        assert.equal(await page.evaluate((key) => localStorage.getItem(key), storageKey), phase1Notes);
    } finally {
        releaseRequest();
    }

    await page.getByRole("alert").filter({ hasText: "Could not autosave the note." }).waitFor();
    assert.equal(await title.inputValue(), "A");
    assert.equal((await waitForStoredTitle(fixture, "B")).id, sections[0].id);
    await page.getByRole("button", { name: "Save Changes", exact: true }).click();
    assert.equal((await waitForStoredTitle(fixture, "A")).id, sections[0].id);
    await page.reload();
    await title.and(page.locator('input[value="A"]')).waitFor();
});

browserTest("requires login for a deep link, restores the session, and clears notes on sign-out", async (page, fixture) => {
    const protectedUrl = url(`/notes/${ids[0]}/edit`);
    await page.goto(protectedUrl);
    await page.waitForURL(url("/login"));
    assert.equal(fixture.requests.filter(({ pathname }) => pathname === "/rest/v1/notes").length, 0);

    await signIn(page, { ...accounts[0], password: "incorrect-fixture-password" });
    await page.getByRole("alert").waitFor();
    assert.equal(page.url(), url("/login"));
    await signIn(page, accounts[0]);
    await page.waitForURL(protectedUrl);
    await titleInput(page).waitFor();
    assert.equal(await titleInput(page).inputValue(), "notes fixture");

    await page.reload();
    await titleInput(page).waitFor();
    await sectionLink(page, "Profile").click();
    await page.waitForURL(url("/profile"));
    await page.getByRole("heading", { name: "Profile", exact: true }).waitFor();
    await page.getByText(accounts[0].email, { exact: true }).waitFor();
    await page.getByRole("button", { name: "Sign out", exact: true }).click();
    await page.waitForURL(url("/login"));

    await signIn(page, accounts[1]);
    await page.waitForURL(url("/notes"));
    await page.goto(url(`/notes/${ids[0]}`));
    await page.getByText("Note not found.", { exact: true }).waitFor();
    assert.equal(await noteLink(page, "notes fixture").count(), 0);

    const reads = fixture.requests.filter(({ method, pathname }) => method === "GET" && pathname === "/rest/v1/notes");
    assert.ok(reads.some(({ owner }) => owner === accounts[0].id));
    assert.ok(reads.some(({ owner }) => owner === accounts[1].id));
    for (const { owner, searchParams } of reads) {
        const ownerFilter = searchParams.get("owner_id");
        if (ownerFilter === `eq.${owner}`) continue;
        assert.equal(ownerFilter, null);
        assert.equal(searchParams.get("visibility"), "eq.public");
        assert.equal(searchParams.get("deleted"), "eq.false");
    }
}, { signedIn: false });

browserTest("ignores a delayed notes response belonging to the previous account", async (page, fixture) => {
    let releaseRead;
    const readGate = new Promise((resolve) => { releaseRead = resolve; });
    fixture.beforeRequest = async ({ method, ownerId }) => {
        if (method === "GET" && ownerId === accounts[0].id) await readGate;
    };
    const isPreviousRead = (request) => request.method() === "GET"
        && new URL(request.url()).searchParams.get("owner_id") === `eq.${accounts[0].id}`;

    try {
        await page.goto(url("/login"));
        const readStarted = page.waitForRequest(isPreviousRead);
        const readSettled = Promise.race([
            page.waitForEvent("requestfinished", isPreviousRead),
            page.waitForEvent("requestfailed", isPreviousRead),
        ]);
        await signIn(page, accounts[0]);
        await page.waitForURL(url("/notes"));
        await readStarted;

        await sectionLink(page, "Profile").click();
        await page.getByRole("button", { name: "Sign out", exact: true }).click();
        await page.waitForURL(url("/login"));
        await signIn(page, accounts[1]);
        await page.waitForURL(url("/notes"));
        await page.getByText("No notes yet.").waitFor();

        releaseRead();
        await readSettled;
        assert.equal(await noteLink(page, "notes fixture").count(), 0);
        await page.getByText("No notes yet.").waitFor();
    } finally {
        releaseRead();
    }
}, { signedIn: false });

browserTest("creates private and public notes and updates visibility through the owner editor", async (page, fixture) => {
    const visibility = page.getByLabel("Visibility", { exact: true });
    const create = page.getByRole("button", { name: "Create Note", exact: true });
    await page.goto(url("/notes/new"));
    await visibility.waitFor();
    assert.equal(await visibility.inputValue(), "private");
    await titleInput(page).fill("Private journal");
    await create.click();
    const privateNote = await waitForStoredTitle(fixture, "Private journal");
    assert.equal(privateNote.visibility, "private");
    await page.waitForURL(url(`/notes/${privateNote.id}`));

    await page.goto(url("/notes/new"));
    await visibility.selectOption("public");
    await titleInput(page).fill("Public journal");
    await create.click();
    const publicNote = await waitForStoredTitle(fixture, "Public journal");
    assert.equal(publicNote.visibility, "public");
    assert.notEqual(publicNote.id, privateNote.id);
    await page.waitForURL(url(`/notes/${publicNote.id}`));

    await sectionLink(page, "Explore").click();
    await page.waitForURL(url("/explore"));
    await page.getByRole("heading", { name: "Explore", level: 1 }).waitFor();
    await noteLink(page, "Public journal").waitFor();
    assert.equal(await noteLink(page, "Private journal").count(), 0);

    await page.goto(url(`/notes/${privateNote.id}/edit`));
    await visibility.selectOption("public");
    await page.getByRole("button", { name: "Save Changes", exact: true }).click();
    await page.waitForURL(url(`/notes/${privateNote.id}`));
    assert.equal(privateNote.visibility, "public");
    await sectionLink(page, "Explore").click();
    await page.waitForURL(url("/explore"));
    await page.getByRole("heading", { name: "Explore", level: 1 }).waitFor();
    await noteLink(page, "Private journal").waitFor();

    await page.goto(url(`/notes/${publicNote.id}/edit`));
    await visibility.selectOption("private");
    await page.getByRole("button", { name: "Save Changes", exact: true }).click();
    await page.waitForURL(url(`/notes/${publicNote.id}`));
    await sectionLink(page, "Explore").click();
    await page.waitForURL(url("/explore"));
    await page.getByRole("heading", { name: "Explore", level: 1 }).waitFor();
    await noteLink(page, "Private journal").waitFor();
    assert.equal(await noteLink(page, "Public journal").count(), 0);
    assert.equal(publicNote.visibility, "private");
});

function addOtherAuthorsNotes(fixture) {
    const titles = ["Other author's public note", "Other author's private note", "Other author's trashed note"];
    const notes = titles.map((title, index) => ({
        ...fixture.rows[0],
        id: `22222222-2222-4222-8222-22222222222${index}`,
        mode: "rich",
        owner_id: accounts[1].id,
        visibility: index === 1 ? "private" : "public",
        deleted: index === 2,
        content: "<p><strong>Published content</strong><script>bad()</script></p>",
        title,
    }));
    fixture.rows.push(...notes);
    return notes;
}

browserTest("Explore only shows active public notes and opens read-only sanitized details", async (page, fixture) => {
    const [publicNote, privateNote, deletedNote] = addOtherAuthorsNotes(fixture);
    await sectionLink(page, "Explore").click();
    await page.getByRole("heading", { name: "Explore", level: 1 }).waitFor();
    await noteLink(page, publicNote.title).waitFor();
    assert.equal(await noteLink(page, privateNote.title).count(), 0);
    assert.equal(await noteLink(page, deletedNote.title).count(), 0);
    assert.equal(await noteLink(page, "notes fixture").count(), 0);

    await noteLink(page, publicNote.title).click();
    await page.waitForURL(url(`/explore/${publicNote.id}`));
    await page.getByRole("heading", { name: publicNote.title, exact: true }).waitFor();
    await page.locator("strong").filter({ hasText: "Published content" }).waitFor();
    assert.equal(await page.locator("main script").count(), 0);
    assert.equal(await page.getByRole("link", { name: "Edit", exact: true }).count(), 0);
    assert.equal(await page.getByRole("button", { name: "Move to Trash", exact: true }).count(), 0);
    assert.equal(await page.locator('main [contenteditable="true"]').count(), 0);

    await page.reload();
    await page.getByRole("heading", { name: publicNote.title, exact: true }).waitFor();
    await page.goto(url(`/notes/${publicNote.id}/edit`));
    await page.getByText("Note not found.", { exact: true }).waitFor();
    await page.goto(url(`/explore/${privateNote.id}`));
    await page.getByText("Note not found.", { exact: true }).waitFor();

    await sectionLink(page, "Notes").click();
    await page.waitForURL(url("/notes"));
    publicNote.visibility = "private";
    await sectionLink(page, "Explore").click();
    await page.waitForURL(url("/explore"));
    await page.getByRole("heading", { name: "Explore", level: 1 }).waitFor();
    await page.getByText("No public notes yet.", { exact: true }).waitFor();
    assert.equal(await noteLink(page, publicNote.title).count(), 0);
    await page.goto(url(`/explore/${publicNote.id}`));
    await page.getByText("Note not found.", { exact: true }).waitFor();
});

browserTest("likes and saves independently, persists Profile tabs, and keeps reactions account-scoped", async (page, fixture) => {
    const [publicNote] = addOtherAuthorsNotes(fixture);
    const detail = url(`/explore/${publicNote.id}`);
    const like = page.getByRole("button", { name: "Like", exact: true });
    const save = page.getByRole("button", { name: "Save", exact: true });
    const profileTab = (name) => page.getByRole("tab", { name, exact: true });
    const pressed = (button, value) => button.and(page.locator(`[aria-pressed="${value}"]`));

    await page.goto(detail);
    fixture.beforeRequest = async ({ pathname, method }) => pathname !== "/rest/v1/note_reactions" || method !== "POST";
    await pressed(like, false).click();
    await page.getByRole("alert").filter({ hasText: "Could not update like." }).waitFor();
    assert.equal(fixture.reactions.length, 0);
    fixture.beforeRequest = async () => {};

    await pressed(like, false).click();
    await pressed(like, true).waitFor();
    await pressed(save, false).click();
    await pressed(save, true).waitFor();
    assert.deepEqual(fixture.reactions.map(({ kind }) => kind).sort(), ["like", "save"]);

    await page.reload();
    await pressed(like, true).waitFor();
    await pressed(save, true).waitFor();
    await sectionLink(page, "Profile").click();
    await profileTab("Liked").click();
    await noteLink(page, publicNote.title).waitFor();
    await profileTab("Saved").click();
    await noteLink(page, publicNote.title).waitFor();
    await profileTab("Authored").click();
    await noteLink(page, "notes fixture").waitFor();
    assert.equal(await noteLink(page, publicNote.title).count(), 0);

    await page.getByRole("button", { name: "Sign out", exact: true }).click();
    await page.waitForURL(url("/login"));
    await signIn(page, accounts[1]);
    await page.waitForURL(url("/notes"));
    await page.goto(detail);
    await pressed(like, false).waitFor();
    await pressed(save, false).waitFor();
    await sectionLink(page, "Profile").click();
    await page.getByRole("button", { name: "Sign out", exact: true }).click();
    await page.waitForURL(url("/login"));
    await signIn(page, accounts[0]);
    await page.waitForURL(url("/notes"));

    await page.goto(detail);
    await pressed(like, true).click();
    await pressed(like, false).waitFor();
    await pressed(save, true).click();
    await pressed(save, false).waitFor();
    assert.equal(fixture.reactions.length, 0);

    await sectionLink(page, "Profile").click();
    await profileTab("Liked").click();
    assert.equal(await noteLink(page, publicNote.title).count(), 0);
    await profileTab("Saved").click();
    assert.equal(await noteLink(page, publicNote.title).count(), 0);
});
