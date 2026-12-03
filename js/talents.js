// See http://stackoverflow.com/a/92819/25507
function talentImgError(image) {
    image.onerror = "";
    image.src = "img/000000-0.png";
    return true;
}

function browseTalentTypes(category) {
    var browse = getData() && getData().browse,
        talents = browse && browse.talents;

    return talents && talents[masteries.current] &&
        talents[masteries.current][category];
}

function fillNavTalents(tome, category) {
    var $el = $("#nav-" + category),
        talent_types = browseTalentTypes(category) ||
            (getData().talents && getData().talents[category]);

    if (!talent_types || $.trim($el.html())) {
        // Nav already exists (or data isn't available yet).
        return;
    }

    for (var i = 0; i < talent_types.length; i++) {
        $el.append('<li><a href="#talents/' + toUnsafeHtmlId(talent_types[i].type) + currentQuery() + '">' + toTitleCase(talent_types[i].name + '</a></li>'));
        // "type" happens to be category/name, which is what we want for routing
    }
}

function fillAllNavTalents() {
    var browse = getData() && getData().browse,
        talents = browse && browse.talents &&
            browse.talents[masteries.current];

    if (!talents) {
        return;
    }

    for (var category in talents) {
        if (talents.hasOwnProperty(category)) {
            fillNavTalents(tome, category);
        }
    }
}

function listTalents(tome, category) {
    return Handlebars.templates.talent_by_type(getData().talents[category]);
}

function listChangesTalents(tome) {
    return Handlebars.templates.changes_talents(getData().changes.talents);
}

function listRecentChangesTalents(tome) {
    return Handlebars.templates.changes_talents(getData()["recent-changes"].talents);
}

// Word-level text diff for the old/new talent tables.  Only text nodes are
// changed, so inline markup such as acronym tooltips stays intact.
function tokenizeDiffText(text) {
    var tokens = [], re = /\s+|[^\s]+/g, match;
    while ((match = re.exec(text))) {
        tokens.push({ text: match[0], start: match.index, end: re.lastIndex });
    }
    return tokens;
}

function computeTokenLabels(oldTokens, newTokens) {
    var oldLabels = new Uint8Array(oldTokens.length),
        newLabels = new Uint8Array(newTokens.length),
        oldStart = 0, newStart = 0,
        oldEnd = oldTokens.length, newEnd = newTokens.length,
        i, j;

    while (oldStart < oldEnd && newStart < newEnd &&
           oldTokens[oldStart].text == newTokens[newStart].text) {
        oldStart++;
        newStart++;
    }
    while (oldEnd > oldStart && newEnd > newStart &&
           oldTokens[oldEnd - 1].text == newTokens[newEnd - 1].text) {
        oldEnd--;
        newEnd--;
    }

    var n = oldEnd - oldStart, m = newEnd - newStart;
    if (n && m && n * m <= 2000000) {
        var dp = new Array(n + 1);
        for (i = 0; i <= n; i++) dp[i] = new Uint32Array(m + 1);
        for (i = n - 1; i >= 0; i--) {
            for (j = m - 1; j >= 0; j--) {
                dp[i][j] = oldTokens[oldStart + i].text == newTokens[newStart + j].text
                    ? dp[i + 1][j + 1] + 1
                    : Math.max(dp[i + 1][j], dp[i][j + 1]);
            }
        }

        i = 0;
        j = 0;
        while (i < n && j < m) {
            if (oldTokens[oldStart + i].text == newTokens[newStart + j].text) {
                i++;
                j++;
            } else if (dp[i + 1][j] >= dp[i][j + 1]) {
                oldLabels[oldStart + i] = 1;
                i++;
            } else {
                newLabels[newStart + j] = 2;
                j++;
            }
        }
        while (i < n) oldLabels[oldStart + i++] = 1;
        while (j < m) newLabels[newStart + j++] = 2;
    } else {
        for (i = oldStart; i < oldEnd; i++) oldLabels[i] = 1;
        for (j = newStart; j < newEnd; j++) newLabels[j] = 2;
    }

    // Merge whitespace between two changed tokens into the same changed run.
    // This makes a changed phrase highlight as one block instead of separate
    // words with unhighlighted gaps.
    for (i = 0; i < oldTokens.length; i++) {
        if (oldLabels[i] && /^\s+$/.test(oldTokens[i].text)) oldLabels[i] = 0;
    }
    for (j = 0; j < newTokens.length; j++) {
        if (newLabels[j] && /^\s+$/.test(newTokens[j].text)) newLabels[j] = 0;
    }
    function includeInnerWhitespace(tokens, labels) {
        for (var k = 0; k < tokens.length; k++) {
            if (!/^\s+$/.test(tokens[k].text)) continue;
            var p = k - 1, q = k + 1;
            while (p >= 0 && /^\s+$/.test(tokens[p].text)) p--;
            while (q < tokens.length && /^\s+$/.test(tokens[q].text)) q++;
            if (p >= 0 && q < tokens.length && labels[p] && labels[p] == labels[q]) {
                labels[k] = labels[p];
            }
        }
    }
    includeInnerWhitespace(oldTokens, oldLabels);
    includeInnerWhitespace(newTokens, newLabels);

    return { old: oldLabels, new: newLabels };
}

function tokenCharLabels(text, tokens, labels) {
    var result = new Uint8Array(text.length), i, p;
    for (i = 0; i < tokens.length; i++) {
        if (!labels[i]) continue;
        for (p = tokens[i].start; p < tokens[i].end; p++) result[p] = labels[i];
    }
    return result;
}

function applyTextLabels(segments, labels, tagName) {
    var i, j, k;

    for (i = 0; i < segments.length; i++) {
        var node = segments[i].node,
            text = node.nodeValue,
            start = segments[i].start,
            changed = false;

        for (j = 0; j < text.length; j++) {
            if (labels[start + j]) { changed = true; break; }
        }
        if (!changed) continue;

        var fragment = document.createDocumentFragment();
        j = 0;
        while (j < text.length) {
            var label = labels[start + j];
            k = j + 1;
            while (k < text.length && labels[start + k] == label) k++;
            var part = text.slice(j, k);
            if (label) {
                var el = document.createElement(tagName);
                el.appendChild(document.createTextNode(part));
                fragment.appendChild(el);
            } else {
                fragment.appendChild(document.createTextNode(part));
            }
            j = k;
        }
        node.parentNode.replaceChild(fragment, node);
    }
}

// Returns the text plus the DOM text nodes that produced it.  A newline is
// inserted around block elements so words in adjacent paragraphs or lines are
// not merged into a single diff token.
function collectTextWithBoundaries(root) {
    var text = '', segments = [];

    function addBoundary() {
        if (text.length && text.charAt(text.length - 1) != '\n') text += '\n';
    }

    function walk(node) {
        for (var child = node.firstChild; child; child = child.nextSibling) {
            if (child.nodeType == 3) {
                if (!child.nodeValue.length) continue;
                var start = text.length;
                text += child.nodeValue;
                segments.push({ node: child, start: start, end: text.length });
            } else if (child.nodeType == 1) {
                if (child.tagName == 'BR') {
                    addBoundary();
                    continue;
                }
                var block = /^(P|DIV|LI|DT|DD|TR|TD|TH|UL|OL|DL|TABLE|TBODY|THEAD|H[1-6])$/.test(child.tagName);
                if (block) addBoundary();
                walk(child);
                if (block) addBoundary();
            }
        }
    }

    walk(root);
    return { text: text, segments: segments };
}

function diffTextContent(oldRoot, newRoot) {
    var oldContent = collectTextWithBoundaries(oldRoot),
        newContent = collectTextWithBoundaries(newRoot),
        oldText = oldContent.text,
        newText = newContent.text;
    if (oldText == newText) return;

    var oldTokens = tokenizeDiffText(oldText),
        newTokens = tokenizeDiffText(newText),
        labels = computeTokenLabels(oldTokens, newTokens);

    applyTextLabels(oldContent.segments, tokenCharLabels(oldText, oldTokens, labels.old), 'del');
    applyTextLabels(newContent.segments, tokenCharLabels(newText, newTokens, labels.new), 'ins');
}

function getDetailRows(dl) {
    var rows = [], current = null;
    for (var child = dl.firstElementChild; child; child = child.nextElementSibling) {
        if (child.tagName == 'DT') {
            current = { dt: child, dd: null };
            rows.push(current);
        } else if (child.tagName == 'DD' && current) {
            current.dd = child;
        }
    }
    return rows;
}

function detailRowKey(row) {
    return (row.dt.textContent || '').replace(/\s+/g, ' ').replace(/^\s+|\s+$/g, '');
}

function addDiffClass(el, cls) {
    if (!el || (' ' + el.className + ' ').indexOf(' ' + cls + ' ') != -1) return;
    el.className = el.className ? el.className + ' ' + cls : cls;
}

function highlightOldNewTable(table) {
    var cells = table.querySelectorAll('tr > td');
    if (cells.length < 2) return;

    var oldCell = cells[0], newCell = cells[1],
        oldDl = oldCell.querySelector('dl.dl-table'),
        newDl = newCell.querySelector('dl.dl-table');

    if (!oldDl || !newDl) {
        diffTextContent(oldCell, newCell);
        return;
    }

    var oldRows = getDetailRows(oldDl), newRows = getDetailRows(newDl),
        newByKey = {}, i, j;

    for (i = 0; i < newRows.length; i++) {
        var key = detailRowKey(newRows[i]);
        if (!newByKey[key]) newByKey[key] = [];
        newByKey[key].push(newRows[i]);
    }

    for (i = 0; i < oldRows.length; i++) {
        var oldRow = oldRows[i], matching = newByKey[detailRowKey(oldRow)];
        var newRow = matching && matching.length ? matching.shift() : null;
        if (newRow) {
            if (oldRow.dd && newRow.dd) {
                diffTextContent(oldRow.dd, newRow.dd);
            }
        } else {
            addDiffClass(oldRow.dt, 'diff-del');
            addDiffClass(oldRow.dd, 'diff-del-block');
        }
    }

    for (i = 0; i < newRows.length; i++) {
        if (newByKey[detailRowKey(newRows[i])] && newByKey[detailRowKey(newRows[i])].indexOf(newRows[i]) != -1) {
            addDiffClass(newRows[i].dt, 'diff-ins');
            addDiffClass(newRows[i].dd, 'diff-ins-block');
        }
    }
}

function highlightTalentChanges() {
    var tables = document.querySelectorAll('table.old-new');
    for (var i = 0; i < tables.length; i++) {
        highlightOldNewTable(tables[i]);
    }
}

/**Adds "Availability:" paragraphs to already rendered talent listings,
 * showing which classes can learn each talent. */
function fillTalentAvailability(tome, category) {
    var show;

    // The set of talent types we're interested in showing
    show = _.object(_.map(getData().talents[category], function(t) {
        return [t.type, []];
    }));

    loadClassesIfNeeded(function() {
        var subclasses = getData().classes.subclasses,
            sorted_subclasses = _.sortBy(subclasses, 'name');
        _.each(sorted_subclasses, function(sub) {
            _.each([ sub.talents_types_class, sub.talents_types_generic ], function(sub_talents_types) {
                _.each(sub_talents_types, function(value, key) {
                    var desc;
                    if (show[key]) {
                        if (sub.class_short_name) {
                            // No associated class = inaccessible subclass
                            // (like Tutorial Adventurer)
                            show[key].push(Handlebars.partials.talent_classes({ subclass: sub, value: value }));
                        }
                    }
                });
            });
        });

        _.each(show, function(value, key) {
            if (value.length) {
                $("#talents\\/" + key.replace('/', '\\/') + "-avail").html('Availability: ' + value.join(', '));
            }
        });

        markupHintLinks();

        // HACK: Because we've changed page length, we probably just
        // invalidated scrollToId, so redo that. Is a better approach possible?
        scrollToId();
    });
}
