const allowedTags = new Set([
    "A", "BLOCKQUOTE", "BR", "DIV", "EM", "H1", "H2", "H3",
    "LI", "OL", "P", "PRE", "STRONG", "UL",
]);
const discardedTags = new Set([
    "IFRAME", "MATH", "NOSCRIPT", "OBJECT", "SCRIPT", "STYLE", "SVG", "TEMPLATE",
]);
const equivalentTags = { B: "STRONG", I: "EM" };

export function normalizeLinkUrl(value, { assumeHttps = false } = {}) {
    const trimmed = value.trim();
    if (!trimmed || /[\u0000-\u001f\u007f]/.test(trimmed)) {
        return null;
    }

    const candidate = assumeHttps && !/^[a-z][a-z\d+.-]*:/i.test(trimmed)
        ? `https://${trimmed}`
        : trimmed;
    try {
        const url = new URL(candidate);
        return ["http:", "https:", "mailto:"].includes(url.protocol) ? url.href : null;
    } catch {
        return null;
    }
}

function appendSafeNodes(parent, source, stripPlaceholder = false) {
    for (const node of source.childNodes) {
        if (node.nodeType === Node.TEXT_NODE) {
            const text = stripPlaceholder ? node.textContent.replaceAll("\u200b", "") : node.textContent;
            parent.append(document.createTextNode(text));
            continue;
        }
        if (node.nodeType !== Node.ELEMENT_NODE || discardedTags.has(node.tagName)) {
            continue;
        }

        const stripChildPlaceholder = stripPlaceholder
            || node.hasAttribute("data-pending-format") || node.hasAttribute("data-format-break");
        if (stripChildPlaceholder && !node.textContent.replaceAll("\u200b", "")) {
            continue;
        }

        const tag = equivalentTags[node.tagName] ?? node.tagName;
        const href = tag === "A" && normalizeLinkUrl(node.getAttribute("href") ?? "");
        if (!allowedTags.has(tag) || (tag === "A" && !href)) {
            appendSafeNodes(parent, node, stripChildPlaceholder);
            continue;
        }

        const element = document.createElement(tag.toLowerCase());
        if (href) {
            element.href = href;
            element.target = "_blank";
            element.rel = "noopener noreferrer";
        }
        appendSafeNodes(element, node, stripChildPlaceholder);
        parent.append(element);
    }
}

export function sanitizeRichText(html) {
    const source = document.createElement("template");
    source.innerHTML = html ?? "";
    const result = document.createElement("div");
    appendSafeNodes(result, source.content);
    return result.innerHTML;
}

export function plainTextToHtml(text) {
    if (!text) {
        return "";
    }
    const result = document.createElement("div");
    for (const line of text.replace(/\r\n?/g, "\n").split("\n")) {
        const paragraph = document.createElement("p");
        if (line) {
            paragraph.textContent = line;
        } else {
            paragraph.append(document.createElement("br"));
        }
        result.append(paragraph);
    }
    return result.innerHTML;
}

export function richTextToPlainText(html) {
    const container = document.createElement("template");
    container.innerHTML = sanitizeRichText(html);
    const text = container.content;
    text.querySelectorAll("br").forEach((element) => element.replaceWith("\n"));
    text.querySelectorAll("p, div, li, h1, h2, h3, pre, blockquote").forEach((element) => {
        element.append("\n");
    });
    return text.textContent.replace(/\n{3,}/g, "\n\n").trim();
}
