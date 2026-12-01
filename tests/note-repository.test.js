import assert from "node:assert/strict";
import { test } from "node:test";
import { createNoteRepository } from "../src/lib/noteRepository.js";

const key = "draft.notes";
const timestamp = "2025-01-01T00:00:00.000Z";
const legacy = {
    id: "legacy",
    title: "Legacy note",
    content: "First line\nSecond line",
    mode: "plain",
    pinned: true,
    deleted: false,
    createdAt: timestamp,
    updatedAt: timestamp,
};
const html = {
    ...legacy,
    id: "html",
    title: "HTML note",
    mode: undefined,
    content: "<p><strong>Rich text</strong></p>",
    pinned: false,
    deleted: true,
};

function memoryStorage(initial = null) {
    return {
        value: initial,
        writes: 0,
        getItem(name) {
            assert.equal(name, key);
            return this.value;
        },
        setItem(name, value) {
            assert.equal(name, key);
            this.writes++;
            this.value = value;
        },
    };
}

test("reads Phase 1 text and HTML, IDs, flags, and timestamps without rewriting data", async () => {
    const original = JSON.stringify([legacy, html]);
    const storage = memoryStorage(original);
    const repository = createNoteRepository(storage);

    assert.deepEqual(await repository.getAllNotes(), JSON.parse(original));
    assert.deepEqual(await repository.getNoteById(legacy.id), legacy);
    assert.equal(await repository.getNoteById("missing"), null);
    assert.equal(storage.value, original);
    assert.equal(storage.writes, 0);
});

test("creates, edits, pins, trashes, restores and permanently deletes notes", async () => {
    const storage = memoryStorage(JSON.stringify([legacy]));
    const repository = createNoteRepository(storage);
    const created = await repository.createNote({ title: "New note", content: "<p>Body</p>" });
    assert.ok(created.id);
    assert.notEqual(created.id, legacy.id);
    assert.equal(created.deleted, false);
    assert.equal(created.pinned, false);
    assert.equal(created.content, "<p>Body</p>");

    const edited = await repository.updateNote(legacy.id, {
        title: "Edited",
        content: "<p>First line</p><p>Second line</p>",
        mode: undefined,
        pinned: false,
    });
    assert.equal(edited.id, legacy.id);
    assert.equal(edited.createdAt, timestamp);
    assert.ok(Date.parse(edited.updatedAt) > Date.parse(timestamp));
    assert.equal(edited.mode, undefined);
    assert.equal(edited.pinned, false);

    await assert.rejects(repository.deleteNotePermanently(legacy.id));
    assert.equal((await repository.moveNoteToTrash(legacy.id)).deleted, true);
    assert.equal((await repository.restoreNote(legacy.id)).deleted, false);
    await repository.moveNoteToTrash(legacy.id);
    await repository.deleteNotePermanently(legacy.id);
    assert.deepEqual(await repository.getAllNotes(), [created]);
});

for (const [name, value] of [
    ["invalid JSON", "{broken"],
    ["a non-list collection", '{"notes":[]}'],
    ["an invalid record", '[{"id":"broken"}]'],
]) {
    test(`rejects ${name} and keeps its original bytes`, async () => {
        const storage = memoryStorage(value);
        const repository = createNoteRepository(storage);

        await assert.rejects(repository.getAllNotes());
        await assert.rejects(repository.createNote({ title: "Do not overwrite", content: "" }));
        assert.equal(storage.value, value);
        assert.equal(storage.writes, 0);
    });
}

test("a failed write leaves prior data intact and permits a retry", async () => {
    const original = JSON.stringify([legacy]);
    const storage = memoryStorage(original);
    const setItem = storage.setItem;
    const repository = createNoteRepository(storage);
    storage.setItem = () => {
        throw new Error("Storage quota exceeded");
    };

    await assert.rejects(repository.updateNote(legacy.id, { title: "Retryable edit" }));
    assert.equal(storage.value, original);

    storage.setItem = setItem;
    assert.equal((await repository.updateNote(legacy.id, { title: "Retryable edit" })).title, "Retryable edit");
    assert.equal((await repository.getNoteById(legacy.id)).title, "Retryable edit");
});

test("concurrent mutations retain the changes from both operations", async () => {
    const storage = memoryStorage(JSON.stringify([legacy]));
    const repository = createNoteRepository(storage);
    await Promise.all([
        repository.updateNote(legacy.id, { title: "Parallel change" }),
        repository.updateNote(legacy.id, { pinned: false }),
    ]);
    const note = await repository.getNoteById(legacy.id);
    assert.equal(note.title, "Parallel change");
    assert.equal(note.pinned, false);
});
