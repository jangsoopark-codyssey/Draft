const assert = require("node:assert/strict");
const { after, before, test } = require("node:test");
const { chromium } = require("playwright");

const appUrl = new URL(process.env.DRAFT_URL || "http://localhost:5173/");
const storageKey = "draft.notes";
const timestamp = "2025-01-01T00:00:00.000Z";
const sections = [
    { path: "notes", label: /^(All )?Notes$/, id: "legacy note" },
    { path: "pinned", label: /^Pinned$/, id: "pinned-note" },
    { path: "trash", label: /^Trash$/, id: "trashed-note" },
];

const phase1Notes = JSON.stringify(sections.map(({ path, id }) => ({
    id,
    title: `${path} fixture`,
    ...(path === "notes"
        ? { mode: "plain", content: "Legacy plain text" }
        : { content: "<p><strong>Rich text fixture</strong></p>" }),
    pinned: path === "pinned",
    deleted: path === "trash",
    createdAt: timestamp,
    updatedAt: timestamp,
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
    preservesStorage = true,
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
            const page = await context.newPage();
            await run(page);
            if (preservesStorage) {
                assert.equal(await page.evaluate((key) => localStorage.getItem(key), storageKey), storage);
            }
        } finally {
            await context.close();
        }
    });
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
                assert.equal(page.url(), url(hash));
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

async function waitForStoredTitle(page, title) {
    const stored = await page.waitForFunction(({ key, title }) =>
        JSON.parse(localStorage.getItem(key)).find((note) => note.title === title),
    { key: storageKey, title });
    return stored.jsonValue();
}

browserTest("creates a note with validation, autosaves the detail and submits an explicit edit", async (page) => {
    await page.goto(url("/notes"));
    await page.getByRole("link", { name: /New Note/ }).click();
    await page.waitForURL(url("/notes/new"));

    const create = page.getByRole("button", { name: "Create Note" });
    await create.click();
    await page.getByRole("alert").filter({ hasText: /title.*required|required.*title/i }).waitFor();

    await titleInput(page).fill("A newly created note");
    await editor(page).fill("Initial body");
    await create.click();
    const created = await waitForStoredTitle(page, "A newly created note");
    const detailUrl = url(`/notes/${encodeURIComponent(created.id)}`);
    await page.waitForURL(detailUrl);
    assert.match(created.content, /Initial body/);

    await titleInput(page).fill("Autosaved title");
    await editor(page).fill("Autosaved body");
    await page.waitForFunction(({ key, id }) => {
        const note = JSON.parse(localStorage.getItem(key)).find((entry) => entry.id === id);
        return note?.title === "Autosaved title" && note.content.includes("Autosaved body");
    }, { key: storageKey, id: created.id });

    await page.reload();
    await titleInput(page).waitFor();
    assert.equal(await titleInput(page).inputValue(), "Autosaved title");
    assert.equal(await editor(page).textContent(), "Autosaved body");

    await page.getByRole("link", { name: "Edit", exact: true }).click();
    await page.waitForURL(`${detailUrl}/edit`);
    await titleInput(page).fill("Explicitly saved title");
    await page.getByRole("button", { name: "Save Changes" }).click();
    await page.waitForURL(detailUrl);
    assert.equal((await waitForStoredTitle(page, "Explicitly saved title")).id, created.id);
    await noteLink(page, "Explicitly saved title").waitFor();
}, { preservesStorage: false });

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

browserTest("pins, unpins, moves to Trash, restores and permanently deletes a note", async (page) => {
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
    const records = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)), storageKey);
    assert.equal(records.some((note) => note.id === sections[2].id), false);
}, { preservesStorage: false });

browserTest("reports missing notes and opens the list again", async (page) => {
    await page.goto(url("/notes/missing-note"));
    await page.getByText("Note not found.", { exact: true }).waitFor();
    await sectionLink(page, "Notes").click();
    await page.waitForURL(url("/notes"));
    await noteLink(page, "notes fixture").waitFor();
});

browserTest("surfaces corrupt storage, retains its bytes and recovers on retry", async (page) => {
    const corrupt = "{invalid notes";
    await page.goto(url("/notes"));
    await page.getByText("Could not load notes.").waitFor();
    assert.equal(await page.evaluate((key) => localStorage.getItem(key), storageKey), corrupt);
    await page.evaluate(({ key, value }) => localStorage.setItem(key, value), {
        key: storageKey,
        value: phase1Notes,
    });
    await page.getByRole("button", { name: "Retry", exact: true }).click();
    await noteLink(page, "notes fixture").waitFor();
}, { storage: "{invalid notes", preservesStorage: false });

browserTest("opens and leaves the editor by touch at mobile widths", async (page) => {
    await page.goto(url("/notes"));
    await noteLink(page, "notes fixture").tap();
    await page.waitForURL(url("/notes/legacy%20note"));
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

browserTest("formats multi-block selections and persists editor formatting on refresh", async (page) => {
    await page.goto(url("/notes/legacy%20note"));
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

    await page.waitForFunction((key) => {
        const note = JSON.parse(localStorage.getItem(key)).find(({ id }) => id === "legacy note");
        return note?.content.includes("<ul>") && note.mode === undefined;
    }, storageKey);
    await page.reload();
    await content.locator("ul li").filter({ hasText: "First block" }).waitFor();
    await content.locator("ul li").filter({ hasText: "Second block" }).waitFor();
}, { preservesStorage: false });

browserTest("uses plain text for clipboard copy and paste without changing copied formatting", async (page) => {
    await page.goto(url("/pinned/pinned-note"));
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
    await page.waitForFunction((key) => {
        const note = JSON.parse(localStorage.getItem(key)).find(({ id }) => id === "pinned-note");
        return note?.content.includes("Pasted second");
    }, storageKey);
}, {
    preservesStorage: false,
    contextOptions: { permissions: ["clipboard-read", "clipboard-write"] },
});

browserTest("retains a failed create draft and accepts one note when submission is retried twice", async (page) => {
    await page.goto(url("/notes/new"));
    const title = titleInput(page);
    const create = page.getByRole("button", { name: "Create Note", exact: true });
    await title.fill("Keep this draft");
    await editor(page).fill("Keep this content");
    await page.evaluate(() => {
        window.originalSetItem = Storage.prototype.setItem;
        Storage.prototype.setItem = function (key, value) {
            if (key === "draft.notes") throw new DOMException("Quota exceeded", "QuotaExceededError");
            return window.originalSetItem.call(this, key, value);
        };
    });
    await create.click();

    await page.getByRole("alert").filter({ hasText: /could not|failed|quota/i }).waitFor();
    assert.equal(await title.inputValue(), "Keep this draft");
    assert.equal(await editor(page).textContent(), "Keep this content");
    assert.equal(await page.evaluate((key) => localStorage.getItem(key), storageKey), phase1Notes);
    await page.evaluate(() => {
        Storage.prototype.setItem = window.originalSetItem;
        delete window.originalSetItem;
    });
    await create.evaluate((button) => {
        button.click();
        button.click();
    });

    const created = await waitForStoredTitle(page, "Keep this draft");
    await page.waitForURL(url(`/notes/${encodeURIComponent(created.id)}`));
    const records = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)), storageKey);
    assert.equal(records.filter((note) => note.title === "Keep this draft").length, 1);
}, { preservesStorage: false });

browserTest("supports italic, ordered lists, safe links and clear formatting", async (page) => {
    await page.goto(url("/notes/legacy%20note"));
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
}, { preservesStorage: false });

browserTest("syncs a newer title across tabs and preserves it when the other tab saves a body edit", async (page) => {
    const detail = url("/notes/legacy%20note");
    const other = await page.context().newPage();
    await Promise.all([page.goto(detail), other.goto(detail)]);
    await titleInput(page).waitFor();
    await titleInput(other).fill("Title from second tab");
    await waitForStoredTitle(other, "Title from second tab");
    await titleInput(page).and(page.locator('input[value="Title from second tab"]')).waitFor();

    await editor(page).fill("Body from first tab");
    await page.getByRole("button", { name: "Save Changes", exact: true }).click();
    await page.waitForFunction((key) => {
        const note = JSON.parse(localStorage.getItem(key)).find(({ id }) => id === "legacy note");
        return note?.title === "Title from second tab" && note.content.includes("Body from first tab");
    }, storageKey);
    await editor(other).getByText("Body from first tab").waitFor();
    assert.equal(await titleInput(other).inputValue(), "Title from second tab");
}, { preservesStorage: false });

for (const [source, destination, title] of [
    ["/notes/trashed-note", "/trash/trashed-note", "trash fixture"],
    ["/pinned/legacy%20note", "/notes/legacy%20note", "notes fixture"],
]) {
    browserTest(`opens old cross-section detail #${source} at #${destination}`, async (page) => {
        await page.goto(url(source));
        await page.waitForURL(url(destination));
        await titleInput(page).and(page.locator(`input[value="${title}"]`)).waitFor();
    });
}

async function holdNoteLock(page) {
    await page.evaluate(() => new Promise((locked) => {
        navigator.locks.request("draft.notes", () => new Promise((release) => {
            window.releaseNoteLock = release;
            locked();
        }));
    }));
}

browserTest("disables form editing and submission while a create operation is pending", async (page) => {
    await page.goto(url("/notes/new"));
    const create = page.getByRole("button", { name: "Create Note", exact: true });
    await titleInput(page).fill("Pending create");
    await holdNoteLock(page);

    try {
        await create.click();
        await page.getByRole("status").filter({ hasText: "Creating note…" }).waitFor();
        assert.ok(await create.isDisabled());
        assert.equal(await titleInput(page).getAttribute("readonly"), "");
        assert.equal(await editor(page).getAttribute("contenteditable"), "false");
        assert.equal(await page.evaluate((key) => localStorage.getItem(key), storageKey), phase1Notes);
    } finally {
        await page.evaluate(() => window.releaseNoteLock());
    }

    const created = await waitForStoredTitle(page, "Pending create");
    await page.waitForURL(url(`/notes/${encodeURIComponent(created.id)}`));
}, { preservesStorage: false });

browserTest("retries the latest autosave after typing A, B, A and the last write fails", async (page) => {
    await page.goto(url("/notes/legacy%20note"));
    const title = titleInput(page);
    await title.waitFor();
    await holdNoteLock(page);
    await page.evaluate((key) => {
        const originalSetItem = Storage.prototype.setItem;
        let noteWrites = 0;
        Storage.prototype.setItem = function (name, value) {
            if (name === key && ++noteWrites === 3) {
                throw new DOMException("Quota exceeded", "QuotaExceededError");
            }
            return originalSetItem.call(this, name, value);
        };
    }, storageKey);

    try {
        await title.fill("A");
        await title.fill("B");
        await title.fill("A");
        await page.getByRole("status").filter({ hasText: "Saving…" }).waitFor();
        assert.equal(await page.evaluate((key) => localStorage.getItem(key), storageKey), phase1Notes);
    } finally {
        await page.evaluate(() => window.releaseNoteLock());
    }

    await page.getByRole("alert").filter({ hasText: "Could not autosave the note." }).waitFor();
    assert.equal(await title.inputValue(), "A");
    assert.equal((await waitForStoredTitle(page, "B")).id, sections[0].id);
    await page.getByRole("button", { name: "Save Changes", exact: true }).click();
    assert.equal((await waitForStoredTitle(page, "A")).id, sections[0].id);
    await page.reload();
    await title.and(page.locator('input[value="A"]')).waitFor();
}, { preservesStorage: false });
