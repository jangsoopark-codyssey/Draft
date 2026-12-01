import { useLayoutEffect, useRef, useState } from "react";
import { sanitizeRichText } from "../lib/richText.js";
import { createRichTextCommands } from "../lib/richTextCommands.js";

const defaultToolbar = {
    block: "normal",
    bold: false,
    italic: false,
    bullets: false,
    numbers: false,
    link: false,
};

function FormatButton({ label, pressed, onClick, children }) {
    const className = pressed
        ? "editor-toolbar__button editor-toolbar__button--active"
        : "editor-toolbar__button";
    return (
        <button type="button" className={className} aria-label={label} aria-pressed={pressed}
            onMouseDown={(event) => event.preventDefault()} onClick={onClick}>
            {children}
        </button>
    );
}

function EditorToolbar({ state, command, rememberSelection }) {
    return (
        <div className="editor-toolbar" role="group" aria-label="Note formatting">
            <select className="editor-toolbar__select" aria-label="Text style" value={state.block}
                onMouseDown={rememberSelection}
                onChange={(event) => command((editor) => editor.applyBlockFormatting(event.target.value))}>
                <option value="normal">Normal</option>
                <option value="h1">Heading 1</option>
                <option value="h2">Heading 2</option>
                <option value="h3">Heading 3</option>
            </select>
            <FormatButton label="Bold" pressed={state.bold}
                onClick={() => command((editor) => editor.toggleInlineFormatting("strong"))}>
                <strong>B</strong>
            </FormatButton>
            <FormatButton label="Italic" pressed={state.italic}
                onClick={() => command((editor) => editor.toggleInlineFormatting("em"))}>
                <em>I</em>
            </FormatButton>
            <span className="editor-toolbar__separator" aria-hidden="true" />
            <FormatButton label="Bulleted list" pressed={state.bullets}
                onClick={() => command((editor) => editor.toggleListFormatting("ul"))}>
                • List
            </FormatButton>
            <FormatButton label="Numbered list" pressed={state.numbers}
                onClick={() => command((editor) => editor.toggleListFormatting("ol"))}>
                1. List
            </FormatButton>
            <FormatButton label="Link" pressed={state.link}
                onClick={() => command((editor) => editor.toggleLinkFormatting())}>
                Link
            </FormatButton>
            <span className="editor-toolbar__separator" aria-hidden="true" />
            <FormatButton label="Clear formatting"
                onClick={() => command((editor) => editor.clearSelectedFormatting())}>
                Clear
            </FormatButton>
        </div>
    );
}

export default function RichTextEditor({ value, onChange, readOnly = false }) {
    const editor = useRef(null);
    const commands = useRef(null);
    const lastEmitted = useRef(null);
    const [toolbar, setToolbar] = useState(defaultToolbar);

    useLayoutEffect(() => {
        const element = editor.current;
        const editorCommands = createRichTextCommands(element);
        commands.current = editorCommands;

        function updateSelection() {
            if (element.contains(window.getSelection()?.anchorNode)) {
                editorCommands.saveEditorSelection();
                setToolbar(editorCommands.getToolbarState());
            }
        }

        if (!readOnly) {
            document.addEventListener("selectionchange", updateSelection);
        }
        return () => document.removeEventListener("selectionchange", updateSelection);
    }, [readOnly]);

    useLayoutEffect(() => {
        const content = sanitizeRichText(value);
        if (content !== lastEmitted.current && content !== editor.current.innerHTML) {
            editor.current.innerHTML = content;
            commands.current.forgetSelection();
            commands.current.normalize();
            setToolbar(defaultToolbar);
        }
        lastEmitted.current = content;
    }, [value]);

    function syncSelection() {
        commands.current.saveEditorSelection();
        setToolbar(commands.current.getToolbarState());
    }

    function publish() {
        commands.current.cleanup();
        const content = sanitizeRichText(editor.current.innerHTML);
        if (content !== lastEmitted.current) {
            lastEmitted.current = content;
            onChange(content);
        }
        syncSelection();
    }

    function runCommand(command) {
        if (command(commands.current)) {
            publish();
        } else {
            syncSelection();
        }
    }

    function pasteText(event) {
        event.preventDefault();
        const text = event.clipboardData.getData("text/plain");
        if (text && commands.current.pastePlainText(text)) {
            publish();
        }
    }

    return (
        <>
            {!readOnly && (
                <EditorToolbar state={toolbar} command={runCommand}
                    rememberSelection={() => commands.current.saveEditorSelection()} />
            )}
            <div ref={editor} id="note-content" className="editor-rich"
                contentEditable={!readOnly} role="textbox" aria-label="Note content"
                aria-multiline="true" aria-readonly={readOnly} data-placeholder="Start writing..."
                onInput={readOnly ? undefined : (event) => {
                    if (!event.nativeEvent.isComposing) {
                        publish();
                    }
                }}
                onCompositionEnd={readOnly ? undefined : publish}
                onPaste={readOnly ? undefined : pasteText}
                onDrop={readOnly ? undefined : (event) => event.preventDefault()}
                onClick={(event) => {
                    if (!readOnly && event.target.closest("a")) {
                        event.preventDefault();
                    }
                }} />
        </>
    );
}
