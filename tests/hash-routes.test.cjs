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
        : { content: "<p>Rich text fixture</p>" }),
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

function browserTest(name, run) {
    test(name, async () => {
        const context = await browser.newContext({
            storageState: {
                cookies: [],
                origins: [{
                    origin: appUrl.origin,
                    localStorage: [{ name: storageKey, value: phase1Notes }],
                }],
            },
        });
        try {
            const page = await context.newPage();
            await run(page);
            assert.equal(await page.evaluate((key) => localStorage.getItem(key), storageKey), phase1Notes);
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
                if (id) {
                    await page.getByRole("main").getByText(id).waitFor();
                }
            }

            await page.goto(url(hash));
            await assertRoute();
            await page.reload();
            await assertRoute();

            if (id) {
                await page.getByRole("main").locator(`a[href="#/${section.path}"]`).click();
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
