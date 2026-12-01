import { normalizeLinkUrl, richTextToPlainText } from "./richText.js";

// Keep DOM ranges and formatting commands local to a single editor instance.
export function createRichTextCommands(editorElement) {
    let savedEditorRange = null;

    const BLOCK_FORMAT_TAGS = {
        normal: "p",
        h1: "h1",
        h2: "h2",
        h3: "h3",
    };

    const TEXT_BLOCK_TAG_NAMES = new Set(["P", "DIV", "H1", "H2", "H3", "LI", "PRE", "BLOCKQUOTE"]);
    const ROOT_BLOCK_TAG_NAMES = new Set(["P", "DIV", "H1", "H2", "H3", "UL", "OL", "PRE", "BLOCKQUOTE"]);

    function findClosestTag(node, editor, tagName) {
        let element = node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement;
        const normalizedTagName = tagName.toUpperCase();

        while (element && element !== editor) {
            if (element.tagName === normalizedTagName) {
                return element;
            }

            element = element.parentElement;
        }

        return null;
    }

    function getActiveEditorRange(editor) {
        const selection = window.getSelection();

        if (selection && selection.rangeCount > 0) {
            const range = selection.getRangeAt(0);

            if (editor.contains(range.commonAncestorContainer)) {
                return range;
            }
        }

        if (savedEditorRange && editor.contains(savedEditorRange.commonAncestorContainer)) {
            return savedEditorRange;
        }

        return null;
    }

    function saveEditorSelection() {
        const editor = editorElement;
        const selection = window.getSelection();

        if (!editor || !selection || selection.rangeCount === 0) {
            return;
        }

        const range = selection.getRangeAt(0);

        if (!editor.contains(range.commonAncestorContainer)) {
            return;
        }

        savedEditorRange = range.cloneRange();
    }

    function setSelectionToNodeContents(node, collapseToEnd = false) {
        const selection = window.getSelection();
        const range = document.createRange();

        range.selectNodeContents(node);

        if (collapseToEnd) {
            range.collapse(false);
        }

        selection.removeAllRanges();
        selection.addRange(range);
        savedEditorRange = range.cloneRange();
    }

    function unwrapElement(element) {
        const parent = element.parentNode;

        while (element.firstChild) {
            parent.insertBefore(element.firstChild, element);
        }

        element.remove();
    }

    function wrapNodesBetweenMarkers(startMarker, endMarker, templateElement) {
        const nodes = [];
        let node = startMarker.nextSibling;

        while (node && node !== endMarker) {
            nodes.push(node);
            node = node.nextSibling;
        }

        if (!nodes.some((node) => node.nodeType === Node.ELEMENT_NODE
            || (node.nodeType === Node.TEXT_NODE && node.length > 0))) {
            return null;
        }

        const wrapper = templateElement.cloneNode(false);
        endMarker.parentNode.insertBefore(wrapper, endMarker);
        nodes.forEach((currentNode) => wrapper.append(currentNode));

        return wrapper;
    }

    function removeInlineFormattingFromSelection(element, range, selection, editor, normalize = true) {
        const outerStartMarker = document.createComment("format-start");
        const outerEndMarker = document.createComment("format-end");
        const startMarker = document.createComment("selection-start");
        const endMarker = document.createComment("selection-end");
        const parent = element.parentNode;

        parent.insertBefore(outerStartMarker, element);
        parent.insertBefore(outerEndMarker, element.nextSibling);

        const endRange = range.cloneRange();
        endRange.collapse(false);
        endRange.insertNode(endMarker);

        const startRange = range.cloneRange();
        startRange.collapse(true);
        startRange.insertNode(startMarker);

        unwrapElement(element);

        wrapNodesBetweenMarkers(outerStartMarker, startMarker, element);
        wrapNodesBetweenMarkers(endMarker, outerEndMarker, element);

        const newRange = document.createRange();
        newRange.setStartAfter(startMarker);
        newRange.setEndBefore(endMarker);

        selection.removeAllRanges();
        selection.addRange(newRange);

        outerStartMarker.remove();
        outerEndMarker.remove();
        startMarker.remove();
        endMarker.remove();

        if (normalize) {
            editor.normalize();
        }
        savedEditorRange = selection.getRangeAt(0).cloneRange();
    }

    const INLINE_FORMAT_PLACEHOLDER = "\u200B";

    function cleanupInlineFormatPlaceholders(editor) {
        const selection = window.getSelection();
        editor.querySelectorAll("[data-pending-format], [data-format-break]").forEach((element) => {
            if (!element.textContent.replaceAll(INLINE_FORMAT_PLACEHOLDER, "")) {
                if (!element.contains(selection?.anchorNode)) {
                    element.remove();
                }
                return;
            }

            const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
            for (let node = walker.nextNode(); node; node = walker.nextNode()) {
                for (let index = node.length - 1; index >= 0; index -= 1) {
                    if (node.data[index] === INLINE_FORMAT_PLACEHOLDER) {
                        node.deleteData(index, 1);
                    }
                }
            }

            element.removeAttribute("data-pending-format");
            if (element.hasAttribute("data-format-break")) {
                const caretNode = selection?.anchorNode;
                const caretOffset = selection?.anchorOffset;
                const restoreCaret = selection?.isCollapsed
                    && caretNode?.nodeType === Node.TEXT_NODE && element.contains(caretNode);
                unwrapElement(element);
                if (restoreCaret) {
                    setCollapsedSelection(caretNode, caretOffset);
                }
            }
        });
    }

    function setCollapsedSelection(node, offset) {
        const selection = window.getSelection();
        const range = document.createRange();

        range.setStart(node, offset);
        range.collapse(true);
        selection.removeAllRanges();
        selection.addRange(range);
        savedEditorRange = range.cloneRange();
    }

    function disableCollapsedInlineFormatting(element, range, editor) {
        const marker = document.createComment("format-caret");
        const insertionRange = range.cloneRange();

        insertionRange.insertNode(marker);

        const afterRange = document.createRange();
        afterRange.setStartAfter(marker);
        afterRange.setEnd(element, element.childNodes.length);

        const afterContent = afterRange.extractContents();
        const afterElement = element.cloneNode(false);

        afterElement.removeAttribute("data-pending-format");
        afterElement.append(afterContent);

        const parent = element.parentNode;
        parent.insertBefore(marker, element.nextSibling);

        const breakElement = document.createElement("span");
        const breakText = document.createTextNode(INLINE_FORMAT_PLACEHOLDER);

        breakElement.dataset.formatBreak = "true";
        breakElement.append(breakText);
        parent.insertBefore(breakElement, marker);

        if (afterElement.hasChildNodes()) {
            parent.insertBefore(afterElement, marker.nextSibling);
        }

        marker.remove();
        setCollapsedSelection(breakText, 1);
        editor.focus();

        return true;
    }

    function enableCollapsedInlineFormatting(tagName, range, editor) {
        const wrapper = document.createElement(tagName);
        const textNode = document.createTextNode(INLINE_FORMAT_PLACEHOLDER);

        wrapper.dataset.pendingFormat = "true";
        wrapper.append(textNode);
        range.insertNode(wrapper);

        setCollapsedSelection(textNode, 1);
        editor.focus();

        return true;
    }

    function toggleInlineFormatting(tagName) {
        const editor = editorElement;

        if (!editor) {
            return false;
        }

        const range = getActiveEditorRange(editor);

        if (!range) {
            return false;
        }

        if (range.collapsed) {
            const activeElement = findClosestTag(range.startContainer, editor, tagName);

            if (activeElement) {
                disableCollapsedInlineFormatting(activeElement, range, editor);
            } else {
                enableCollapsedInlineFormatting(tagName, range, editor);
            }

            return false;
        }

        // Apply the command within blocks so reloading serialized markup
        // cannot move paragraphs or list items inside an inline wrapper.
        const remove = isRangeFullyFormatted(range, editor, tagName);
        const { startMarker, endMarker } = createSelectionMarkers(range);
        const selected = getRangeBetweenMarkers(startMarker, endMarker);
        const nodes = getSelectedTextNodes(selected, editor);
        if (remove) {
            clearInlineTags(nodes, tagName);
        } else {
            for (const node of nodes) {
                if (!findClosestTag(node, editor, tagName)) {
                    const segment = document.createRange();
                    segment.selectNodeContents(node);
                    segment.surroundContents(document.createElement(tagName));
                }
            }
        }
        restoreSelectionFromMarkers(startMarker, endMarker, editor);
        return nodes.length > 0;
    }

    function clearInlineTags(nodes, tagName) {
        for (const node of nodes) {
            const element = findClosestTag(node, editorElement, tagName);
            if (element) {
                const segment = document.createRange();
                segment.selectNodeContents(node);
                removeInlineFormattingFromSelection(
                    element, segment, window.getSelection(), editorElement, false,
                );
            }
        }
    }

    function normalizeRichTextBlocks(editor) {
        const nodes = Array.from(editor.childNodes);
        const selection = window.getSelection();
        const anchor = selection?.anchorNode;
        const focus = selection?.focusNode;
        const anchorOffset = selection?.anchorOffset;
        const focusOffset = selection?.focusOffset;
        const restoreSelection = editor.contains(anchor) && editor.contains(focus)
            && anchor !== editor && focus !== editor;
        let movedNodes = false;
        let paragraph = null;

        for (const node of nodes) {
            if (node.nodeType === Node.ELEMENT_NODE && ROOT_BLOCK_TAG_NAMES.has(node.tagName)) {
                paragraph = null;
                continue;
            }

            movedNodes = true;
            if (node.nodeName === "BR") {
                if (paragraph) {
                    node.remove();
                    paragraph = null;
                } else {
                    const emptyParagraph = document.createElement("p");
                    editor.insertBefore(emptyParagraph, node);
                    emptyParagraph.append(node);
                }

                continue;
            }

            if (!paragraph) {
                paragraph = document.createElement("p");
                editor.insertBefore(paragraph, node);
            }

            paragraph.append(node);
        }
        if (movedNodes && restoreSelection && editor.contains(anchor) && editor.contains(focus)) {
            selection.setBaseAndExtent(anchor, anchorOffset, focus, focusOffset);
        }
    }

    function findClosestBlock(node, editor) {
        let element = node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement;

        while (element && element !== editor) {
            if (TEXT_BLOCK_TAG_NAMES.has(element.tagName)) {
                return element;
            }

            element = element.parentElement;
        }

        return null;
    }

    function getSelectedTextBlocks(range, editor) {
        if (range.collapsed) {
            const block = findClosestBlock(range.startContainer, editor);
            return block ? [block] : [];
        }

        const candidates = Array.from(
            editor.querySelectorAll("p, div, h1, h2, h3, li, pre, blockquote"),
        ).filter((block) => {
            try {
                return range.intersectsNode(block);
            } catch {
                return false;
            }
        });

        return candidates.filter((block) => {
            return !candidates.some((otherBlock) => {
                return otherBlock !== block && block.contains(otherBlock);
            });
        });
    }

    function createSelectionMarkers(range) {
        const startMarker = document.createComment("selection-start");
        const endMarker = document.createComment("selection-end");

        const endRange = range.cloneRange();
        endRange.collapse(false);
        endRange.insertNode(endMarker);

        const startRange = range.cloneRange();
        startRange.collapse(true);
        startRange.insertNode(startMarker);

        return { startMarker, endMarker };
    }

    function restoreSelectionFromMarkers(startMarker, endMarker, editor) {
        const selection = window.getSelection();
        const range = document.createRange();

        range.setStartAfter(startMarker);
        range.setEndBefore(endMarker);

        selection.removeAllRanges();
        selection.addRange(range);

        startMarker.remove();
        endMarker.remove();
        editor.normalize();

        if (selection.rangeCount > 0) {
            savedEditorRange = selection.getRangeAt(0).cloneRange();
        }

        editor.focus();
    }

    function getRangeBetweenMarkers(startMarker, endMarker) {
        const range = document.createRange();

        range.setStartAfter(startMarker);
        range.setEndBefore(endMarker);
        return range;
    }

    function replaceElementTag(element, tagName) {
        const replacement = document.createElement(tagName);

        for (const attribute of element.attributes) {
            replacement.setAttribute(attribute.name, attribute.value);
        }

        while (element.firstChild) {
            replacement.append(element.firstChild);
        }

        element.replaceWith(replacement);
        return replacement;
    }

    function applyBlockFormatting(format) {
        const editor = editorElement;
        const tagName = BLOCK_FORMAT_TAGS[format];

        if (!editor || !tagName) {
            return false;
        }

        const range = getActiveEditorRange(editor);

        if (!range) {
            return false;
        }

        if (range.collapsed) {
            const block = findClosestBlock(range.startContainer, editor);

            if (!block || block.tagName === "LI") {
                return false;
            }

            const currentTagName = block.tagName.toLowerCase();

            if (currentTagName === tagName || (format === "normal" && (currentTagName === "p" || currentTagName === "div"))) {
                editor.focus();
                return false;
            }

            const replacement = replaceElementTag(block, tagName);
            setSelectionToNodeContents(replacement, true);
            editor.focus();
            return true;
        }

        const { startMarker, endMarker } = createSelectionMarkers(range);
        const markedRange = getRangeBetweenMarkers(startMarker, endMarker);
        const blocks = getSelectedTextBlocks(markedRange, editor)
            .filter((block) => block.tagName !== "LI");
        let changed = false;

        blocks.forEach((block) => {
            const currentTagName = block.tagName.toLowerCase();
            const alreadyFormatted = currentTagName === tagName
                || (format === "normal" && (currentTagName === "p" || currentTagName === "div"));

            if (!alreadyFormatted) {
                replaceElementTag(block, tagName);
                changed = true;
            }
        });

        restoreSelectionFromMarkers(startMarker, endMarker, editor);
        return changed;
    }

    function unwrapListItemToParagraph(listItem) {
        const list = listItem.parentElement;
        const parent = list.parentElement;
        const items = Array.from(list.children);
        const itemIndex = items.indexOf(listItem);
        const beforeItems = items.slice(0, itemIndex);
        const afterItems = items.slice(itemIndex + 1);
        const paragraph = document.createElement("p");

        while (listItem.firstChild) {
            paragraph.append(listItem.firstChild);
        }

        if (beforeItems.length > 0) {
            const beforeList = document.createElement(list.tagName.toLowerCase());
            beforeItems.forEach((item) => beforeList.append(item));
            parent.insertBefore(beforeList, list);
        }

        parent.insertBefore(paragraph, list);

        if (afterItems.length > 0) {
            const afterList = document.createElement(list.tagName.toLowerCase());
            afterItems.forEach((item) => afterList.append(item));
            parent.insertBefore(afterList, list);
        }

        list.remove();
        return paragraph;
    }

    function mergeAdjacentLists(editor, listTagName) {
        let current = editor.firstElementChild;

        while (current) {
            const next = current.nextElementSibling;

            if (
                current.tagName.toLowerCase() === listTagName
                && next
                && next.tagName.toLowerCase() === listTagName
            ) {
                while (next.firstChild) {
                    current.append(next.firstChild);
                }

                next.remove();
                continue;
            }

            current = next;
        }
    }

    function convertBlockToList(block, listTagName) {
        if (block.tagName === "LI") {
            const list = block.parentElement;

            if (list && (list.tagName === "UL" || list.tagName === "OL")) {
                if (list.tagName.toLowerCase() !== listTagName) {
                    replaceElementTag(list, listTagName);
                }

                return block;
            }
        }

        const list = document.createElement(listTagName);
        const listItem = document.createElement("li");

        while (block.firstChild) {
            listItem.append(block.firstChild);
        }

        list.append(listItem);
        block.replaceWith(list);
        return listItem;
    }

    function toggleListFormatting(listTagName) {
        const editor = editorElement;

        if (!editor) {
            return false;
        }

        const range = getActiveEditorRange(editor);

        if (!range) {
            return false;
        }

        if (range.collapsed) {
            const listItem = findClosestTag(range.startContainer, editor, "li");

            if (listItem) {
                const list = listItem.parentElement;

                if (!list || (list.tagName !== "UL" && list.tagName !== "OL")) {
                    return false;
                }

                if (list.tagName.toLowerCase() === listTagName) {
                    const paragraph = unwrapListItemToParagraph(listItem);
                    setSelectionToNodeContents(paragraph, true);
                } else {
                    replaceElementTag(list, listTagName);
                    setSelectionToNodeContents(listItem, true);
                }

                editor.focus();
                return true;
            }

            const block = findClosestBlock(range.startContainer, editor);

            if (!block) {
                return false;
            }

            const listItemResult = convertBlockToList(block, listTagName);
            setSelectionToNodeContents(listItemResult, true);
            editor.focus();
            return true;
        }

        const { startMarker, endMarker } = createSelectionMarkers(range);
        const markedRange = getRangeBetweenMarkers(startMarker, endMarker);
        const blocks = getSelectedTextBlocks(markedRange, editor);

        if (blocks.length === 0) {
            restoreSelectionFromMarkers(startMarker, endMarker, editor);
            return false;
        }

        const allInTargetList = blocks.every((block) => {
            return block.tagName === "LI"
                && block.parentElement?.tagName.toLowerCase() === listTagName;
        });

        if (allInTargetList) {
            [...blocks].reverse().forEach((block) => {
                if (block.isConnected) {
                    unwrapListItemToParagraph(block);
                }
            });
        } else {
            blocks.forEach((block) => {
                if (block.isConnected) {
                    convertBlockToList(block, listTagName);
                }
            });

            mergeAdjacentLists(editor, listTagName);
        }

        restoreSelectionFromMarkers(startMarker, endMarker, editor);
        return true;
    }

    function toggleLinkFormatting() {
        const editor = editorElement;

        if (!editor) {
            return false;
        }

        const range = getActiveEditorRange(editor);

        if (!range) {
            return false;
        }

        const selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);

        const startAnchor = findClosestTag(range.startContainer, editor, "a");
        const endAnchor = findClosestTag(range.endContainer, editor, "a");

        if (startAnchor && startAnchor === endAnchor) {
            if (range.collapsed) {
                const anchorRange = document.createRange();
                anchorRange.selectNodeContents(startAnchor);
                removeInlineFormattingFromSelection(startAnchor, anchorRange, selection, editor);
            } else {
                removeInlineFormattingFromSelection(startAnchor, range, selection, editor);
            }

            editor.focus();
            return true;
        }

        const remove = isRangeFullyFormatted(range, editor, "a");
        const enteredUrl = remove ? "" : window.prompt("Enter URL:", "https://");
        const href = enteredUrl && normalizeLinkUrl(enteredUrl, { assumeHttps: true });

        if (!remove && !href) {
            return false;
        }

        function createAnchor() {
            const anchor = document.createElement("a");
            anchor.href = href;
            anchor.target = "_blank";
            anchor.rel = "noopener noreferrer";
            return anchor;
        }

        if (range.collapsed) {
            const anchor = createAnchor();
            anchor.textContent = enteredUrl.trim();
            range.insertNode(anchor);
            setSelectionToNodeContents(anchor, true);
        } else {
            const { startMarker, endMarker } = createSelectionMarkers(range);
            const selected = getRangeBetweenMarkers(startMarker, endMarker);
            clearInlineTags(getSelectedTextNodes(selected, editor), "a");
            if (!remove) {
                const updated = getRangeBetweenMarkers(startMarker, endMarker);
                for (const node of getSelectedTextNodes(updated, editor)) {
                    const segment = document.createRange();
                    segment.selectNodeContents(node);
                    segment.surroundContents(createAnchor());
                }
            }
            restoreSelectionFromMarkers(startMarker, endMarker, editor);
        }

        editor.focus();
        return true;
    }

    const CLEAR_BLOCK_SELECTOR = "p, div, h1, h2, h3, li, pre, blockquote";

    function getSelectedClearBlocks(range, editor) {
        if (range.collapsed) {
            const block = findClosestBlock(range.startContainer, editor);
            return block ? [block] : [];
        }

        const candidates = Array.from(
            editor.querySelectorAll(CLEAR_BLOCK_SELECTOR),
        ).filter((block) => {
            try {
                return range.intersectsNode(block);
            } catch {
                return false;
            }
        });

        const leafBlocks = candidates.filter((block) => {
            return !candidates.some((otherBlock) => {
                return otherBlock !== block && block.contains(otherBlock);
            });
        });

        return leafBlocks.map((block) => {
            let element = block;

            while (element && element !== editor) {
                if (element.tagName === "PRE" || element.tagName === "BLOCKQUOTE") {
                    return element;
                }

                element = element.parentElement;
            }

            return block;
        }).filter((block, index, blocks) => blocks.indexOf(block) === index);
    }

    function removeEnclosingInlineFormatting(paragraph, editor) {
        const wrapper = paragraph.parentElement.closest("a, em, strong");
        if (!wrapper || !editor.contains(wrapper)) {
            return;
        }

        // Old notes can contain an anchor around a whole block. Split that
        // anchor at the cleared paragraph so neighboring content keeps its link.
        const before = document.createRange();
        before.selectNodeContents(wrapper);
        before.setEndBefore(paragraph);
        const preceding = before.extractContents();
        const after = document.createRange();
        after.selectNodeContents(wrapper);
        after.setStartAfter(paragraph);
        const following = after.extractContents();

        function preserveFragment(fragment, insert) {
            if (fragment.textContent || fragment.querySelector("br")) {
                const copy = wrapper.cloneNode(false);
                copy.append(fragment);
                insert(copy);
            }
        }

        preserveFragment(preceding, (copy) => wrapper.before(copy));
        preserveFragment(following, (copy) => wrapper.after(copy));
        wrapper.replaceWith(paragraph);
        removeEnclosingInlineFormatting(paragraph, editor);
    }

    function clearBlockFormatting(block, editor) {
        const plainText = richTextToPlainText(block.innerHTML);
        let paragraph;

        if (block.tagName === "LI") {
            paragraph = unwrapListItemToParagraph(block);
            paragraph.replaceChildren();
        } else {
            paragraph = document.createElement("p");
            block.replaceWith(paragraph);
        }

        if (!plainText) {
            paragraph.append(document.createElement("br"));
        } else {
            plainText.split("\n").forEach((line, index) => {
                if (index > 0) {
                    paragraph.append(document.createElement("br"));
                }
                paragraph.append(line);
            });
        }

        removeEnclosingInlineFormatting(paragraph, editor);
        return paragraph;
    }

    function clearSelectedFormatting() {
        const editor = editorElement;

        if (!editor) {
            return false;
        }

        const range = getActiveEditorRange(editor);

        if (!range) {
            return false;
        }

        const wasCollapsed = range.collapsed;
        const blocks = getSelectedClearBlocks(range, editor);

        if (blocks.length === 0) {
            return false;
        }

        const clearedBlocks = blocks.map((block) => clearBlockFormatting(block, editor));
        const selection = window.getSelection();
        const newRange = document.createRange();

        if (wasCollapsed) {
            const block = clearedBlocks[0];

            newRange.selectNodeContents(block);
            newRange.collapse(false);
        } else {
            const firstBlock = clearedBlocks[0];
            const lastBlock = clearedBlocks[clearedBlocks.length - 1];

            newRange.setStart(firstBlock, 0);
            newRange.setEnd(lastBlock, lastBlock.childNodes.length);
        }

        selection.removeAllRanges();
        selection.addRange(newRange);

        savedEditorRange = newRange.cloneRange();

        editor.normalize();
        editor.focus();

        return true;
    }

    function getSelectedTextNodes(range, editor) {
        const walker = document.createTreeWalker(editor, NodeFilter.SHOW_TEXT);
        const nodes = [];
        let node = walker.nextNode();

        while (node) {
            if (node.textContent && node.textContent !== INLINE_FORMAT_PLACEHOLDER) {
                try {
                    if (range.intersectsNode(node)) {
                        nodes.push(node);
                    }
                } catch {
                    // Ignore detached nodes.
                }
            }

            node = walker.nextNode();
        }

        return nodes;
    }

    function isRangeFullyFormatted(range, editor, tagName) {
        if (range.collapsed) {
            return Boolean(findClosestTag(range.startContainer, editor, tagName));
        }

        const nodes = getSelectedTextNodes(range, editor);

        return nodes.length > 0 && nodes.every((node) => {
            return Boolean(findClosestTag(node, editor, tagName));
        });
    }

    function areSelectedBlocksInList(range, editor, listTagName) {
        const blocks = getSelectedTextBlocks(range, editor);

        return blocks.length > 0 && blocks.every((block) => {
            return block.tagName === "LI"
                && block.parentElement?.tagName.toLowerCase() === listTagName;
        });
    }


    function getToolbarState() {
        const range = getActiveEditorRange(editorElement);
        if (!range) {
            return { block: "normal", bold: false, italic: false, bullets: false, numbers: false, link: false };
        }
        const blocks = getSelectedTextBlocks(range, editorElement);
        const formats = new Set(blocks
            .filter((block) => block.tagName !== "LI")
            .map((block) => block.tagName.toLowerCase())
            .map((tag) => ["h1", "h2", "h3"].includes(tag) ? tag : "normal"));
        return {
            block: formats.size === 1 ? [...formats][0] : "normal",
            bold: isRangeFullyFormatted(range, editorElement, "strong"),
            italic: isRangeFullyFormatted(range, editorElement, "em"),
            bullets: areSelectedBlocksInList(range, editorElement, "ul"),
            numbers: areSelectedBlocksInList(range, editorElement, "ol"),
            link: isRangeFullyFormatted(range, editorElement, "a"),
        };
    }

    function pastePlainText(text) {
        const range = getActiveEditorRange(editorElement);
        if (!range) {
            return false;
        }
        range.deleteContents();
        const fragment = document.createDocumentFragment();
        const lines = text.replace(/\r\n?/g, "\n").split("\n");
        let lastNode;

        for (const [index, line] of lines.entries()) {
            if (index > 0) {
                fragment.append(document.createElement("br"));
            }
            lastNode = document.createTextNode(line);
            fragment.append(lastNode);
        }

        range.insertNode(fragment);
        setCollapsedSelection(lastNode, lastNode.length);
        return true;
    }

    return {
        applyBlockFormatting,
        cleanup: () => {
            cleanupInlineFormatPlaceholders(editorElement);
            normalizeRichTextBlocks(editorElement);
        },
        clearSelectedFormatting,
        forgetSelection: () => { savedEditorRange = null; },
        getToolbarState,
        normalize: () => normalizeRichTextBlocks(editorElement),
        pastePlainText,
        saveEditorSelection,
        toggleInlineFormatting,
        toggleLinkFormatting,
        toggleListFormatting,
    };
}
