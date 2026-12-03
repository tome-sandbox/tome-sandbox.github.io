// http://stackoverflow.com/a/2548133/25507
if (typeof String.prototype.endsWith !== 'function') {
    String.prototype.endsWith = function(suffix) {
        return this.indexOf(suffix, this.length - suffix.length) !== -1;
    };
}

/**Parses query string-like parameters out of the end of the hash.
 * Based on http://stackoverflow.com/a/2880929/25507
 */
function parseHashQueryString() {
    var match,
        pl     = /\+/g,  // Regex for replacing addition symbol with a space
        search = /([^&=]+)=?([^&]*)/g,
        decode = function (s) { return decodeURIComponent(s.replace(pl, " ")); },
        query  = window.location.hash.substring(1),
        url_params = {};

    if (query.indexOf('?') != -1) {
        query = query.substring(query.indexOf('?') + 1);

        while ((match = search.exec(query))) {
           url_params[decode(match[1])] = decode(match[2]);
        }
    }

    return url_params;
}

function getData()
{
    return tome[versions.current + '-' + masteries.current];
}

function escapeHtml(s)
{
    return s.replace(/&/g, '&amp;').replace(/>/g, '&gt;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
}

function locationHashNoQuery()
{
    return location.hash.replace(/\?.*/, '');
}

function currentQuery()
{
    var query = versions.asQuery();
    var mquery = masteries.asQuery();
    if (query) {
        if (mquery) query += '&' + mquery;
    } else {
        query = mquery;
    }
    return query ? '?' + query : '';
}

function setActiveNav(active_nav_route)
{
    $(".nav li").removeClass("active");
    if (active_nav_route) {
        $(".nav a[data-base-href='" + active_nav_route + "']").parent().addClass("active");
    }
}

///Updates navigation after a change
function updateNav() {
    // Update nav links to use the current version query.
    $("a[data-base-href]").each(function () {
        $(this).attr('href', $(this).attr('data-base-href') + currentQuery());
    });
}


function scrollToTop()
{
    window.scrollTo(0, 0);
}

/**Updates the offset that keeps anchor targets below the sticky header.
 *
 * The mobile toolbar is much taller than the desktop header because the search
 * field gets its own row, so a fixed scroll-margin-top is not enough.
 */
function updateAnchorOffset()
{
    var header = document.getElementById('content-header'),
        tools = document.querySelector('.header-tools'),
        offset = 0;

    if (header && window.getComputedStyle(header).position === 'sticky') {
        offset = header.getBoundingClientRect().height;
    } else if (tools && window.getComputedStyle(tools).position === 'sticky') {
        offset = tools.getBoundingClientRect().height;
    }

    document.documentElement.style.setProperty('--anchor-offset', Math.ceil(offset + 10) + 'px');
}

function scrollToId()
{
    var id = locationHashNoQuery().replace(/^#/, '');
    if (!id) return;

    try {
        id = decodeURIComponent(id);
    } catch (e) {
        // Use the raw hash if it isn't valid percent-encoding.
    }

    var target = document.getElementById(id);
    if (target && target.scrollIntoView) {
        updateAnchorOffset();
        target.scrollIntoView();
    }
}

var nav_state = { section: null, active: null, data_key: null };

// Hash of a browse branch link whose navigation should leave the mobile
// drawer open.  Leaf links always close it.
var pending_mobile_nav_hash = null;

function browseData()
{
    return getData() && getData().browse;
}

function navClassesData()
{
    var data = getData(),
        browse = browseData();

    if (!browse || !browse.classes) {
        return data.classes;
    }

    var class_list = [];
    for (var i = 0; i < browse.classes.length; i++) {
        var cls = browse.classes[i],
            subclasses = [];
        for (var j = 0; j < cls.children.length; j++) {
            subclasses.push({
                short_name: cls.children[j].short_name,
                display_name: cls.children[j].display_name
            });
        }
        class_list.push({
            short_name: cls.short_name,
            display_name: cls.display_name,
            subclass_list: subclasses
        });
    }
    return { class_list: class_list };
}

function navRacesData()
{
    var data = getData(),
        browse = browseData();

    if (!browse || !browse.races) {
        return data.races;
    }

    var race_list = [];
    for (var i = 0; i < browse.races.length; i++) {
        var race = browse.races[i],
            subraces = [];
        for (var j = 0; j < race.children.length; j++) {
            subraces.push({
                short_name: race.children[j].short_name,
                display_name: race.children[j].display_name
            });
        }
        race_list.push({
            short_name: race.short_name,
            display_name: race.display_name,
            subrace_list: subraces
        });
    }
    return { race_list: race_list };
}

/**Renders the browse navigation for a section from the current data.
 *
 * `active` identifies the branch to expand, for example
 * { category: 'corruption' }, { cls: 'mage' }, or { race: 'human' }.
 */
function renderNav(section, active)
{
    active = active || {};

    var $nav = $("#side-nav"),
        data_key = versions.current + '-' + masteries.current,
        rebuild = nav_state.section !== section ||
            nav_state.data_key !== data_key ||
            !$nav.children().length;

    if (!section || !getData()) {
        $nav.empty();
        return;
    }

    if (!browseData()) {
        loadDataIfNeeded('browse', function() {
            renderNav(section, active);
        });
        return;
    }

    // Only record the new state once we have the data needed to render.
    // Recording it before the browse data loads made the retry think the nav
    // was already up to date, leaving the previous version's tree on screen.
    nav_state = { section: section || null, active: active, data_key: data_key };

    // Keep the existing nav DOM when only the active route changed.  Rebuilding
    // it destroys open branches, which makes them flash closed and re-open.
    if (rebuild) {
        if (section === 'talents') {
            $nav.html(Handlebars.templates.talent_by_type_nav(getData()));
            fillAllNavTalents();
        } else if (section === 'classes') {
            $nav.html(Handlebars.templates.class_nav(navClassesData()));
        } else if (section === 'races') {
            $nav.html(Handlebars.templates.race_nav(navRacesData()));
        } else {
            $nav.empty();
            return;
        }
    }

    if (section === 'talents' && active.category) {
        showCollapsed("#nav-" + toHtmlId(active.category));
    } else if (section === 'classes' && active.cls) {
        showCollapsed("#nav-" + toHtmlId(active.cls));
    } else if (section === 'races' && active.race) {
        showCollapsed("#nav-" + toHtmlId(active.race));
    }

    markActiveNav();
}

function markActiveNav()
{
    var hash = locationHashNoQuery(),
        best = null,
        best_length = -1;

    $("#side-nav a").removeClass("active").each(function() {
        var href = $(this).attr("href").replace(/\?.*/, "");
        if (href === hash) {
            best = $(this);
            best_length = Infinity;
            return false;
        }
        if (hash.indexOf(href + "/") === 0 && href.length > best_length) {
            best = $(this);
            best_length = href.length;
        }
    });

    if (best) {
        best.addClass("active");
    }
}

function closeMobileNav()
{
    $("body").removeClass("mobile-nav-open");
    $(".mobile-browse-toggle").attr("aria-expanded", "false");
}

function enableExpandCollapseAll()
{
    $(".expand-all").addClass('fa fa-toggle-down')
        .attr('title', 'Expand All');
    $(".collapse-all").addClass('fa fa-toggle-up')
        .attr('title', 'Collapse All');
    $(".expand-all, .collapse-all").addClass('clickable')
        .click(function() {
            $($(this).attr('data-target')).find('.collapse').collapse($(this).hasClass('expand-all') ? 'show' : 'hide');
        });
}

function showCollapsed(html_id, disable_transitions)
{
    if (html_id[0] != '#') {
        html_id = '#' + html_id;
    }

    // Hack: If requested, temporarily disable transitions.  Bootstrap's default
    // transition is 0.35s, so we do just a bit longer.
    // Based on http://stackoverflow.com/a/22428493/25507
    if (disable_transitions) {
        $(html_id).addClass('disable-transition');
        setTimeout(function() { $(html_id).removeClass('disable-transition'); }, 400);
    }

    $(html_id).collapse('show');
    // Hack: Update "collapsed" class, since Bootstrap doesn't seem to do it
    // for us (unless, presumably, we use data-parent for full-blown accordion
    // behavior, and I don't really want to do that).
    $('[data-target="' + html_id + '"]').removeClass('collapsed');
}

var options = {
    imgSize: 48
};

///Simplistic title-case function that capitalizes the beginning of every word.
function toTitleCase(s)
{
    var never_capitalize = {
        // Fix problems like "Berserker's"
        "s":true,
        // Prepositions and internal articles
        "of":true,
        "the":true
    };
    s = s.replace(/\b([a-z])([a-z]+)/g, function(match, p1, p2) { return never_capitalize[match] ? match : (p1.toUpperCase() + p2); });
    // Force the first word to be capitalized, even if it's "of" or "the"
    return s[0].toUpperCase() + s.slice(1);
}

///ToME-specific function that makes a ToME ID a valid and standard HTML ID
function toHtmlId(s)
{
    // For now, only replace characters known to cause issues.
    return s.toLowerCase().replace(/[':\/]/, '_');
}

///As toHtmlId, but leaves slashes intact, for code like talents that
///legitimately uses them (e.g., "spells/fire").
function toUnsafeHtmlId(s)
{
    return s.toLowerCase().replace(/[':]/, '_');
}

/**Given an object, return a new object that indexes the object's properties by
 * HTML ID.
 *
 * For example, if classes = { 'WARRIOR': { 'short_name': 'WARRIOR', ... }, ...},
 * then indexByHtmlId(classes, 'short_name') will return
 * { 'warrior': { 'short_name': 'WARRIOR', ... }, ...}
 */
function indexByHtmlId(obj, property) {
    return _.object(_.map(obj, function(elem) { return [ toHtmlId(elem[property]), elem ]; }));
}

/**Copies text to the clipboard, with a fallback for non-secure contexts. */
function copyTextToClipboard(text, onDone) {
    function fallback() {
        var $textarea = $('<textarea>').val(text).css({
            position: 'fixed',
            top: 0,
            left: 0,
            opacity: 0
        });
        $('body').append($textarea);
        $textarea[0].select();
        try {
            document.execCommand('copy');
        } catch (e) {
            // Nothing else to try.
        }
        $textarea.remove();
        if (onDone) {
            onDone();
        }
    }

    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(onDone, fallback);
    } else {
        fallback();
    }
}

/**Marks up inline links to the ToME wiki */
function markupHintLinks() {
    $('.hint-link[target!=_blank]').append(' <span class="fa fa-external-link"></span>')
        .attr('target', '_blank');
}

function enableTalentTooltips() {
    $(".html-tooltip").tooltip({ html: true });
    $(".variable, .talent-variable, .stat-variable")
        .attr('data-toggle', 'tooltip')
        .tooltip({ html: true });
}

Handlebars.registerHelper('tome_git_url', function() {
    return 'https://github.com/MrAwesome/te4-mirror';
});

///Iterates over properties, sorted. Based on http://stackoverflow.com/a/9058854/25507.
Handlebars.registerHelper('eachProperty', function(context, options) {
    var ret = "",
        keys = _.keys(context || {});
    keys.sort();
    for (var i = 0; i < keys.length; i++) {
        ret = ret + options.fn({key: keys[i], value: context[keys[i]]});
    }
    return ret;
});

/**Renders a partial, with additional arguments. Based on http://stackoverflow.com/a/14618035/25507
 *
 * Usage: Arguments are merged with the context for rendering only
 * (non destructive). Use `:token` syntax to replace parts of the
 * template path. Tokens are replace in order.
 *
 * USAGE: {{$ 'path.to.partial' context=newContext foo='bar' }}
 * USAGE: {{$ 'path.:1.:2' replaceOne replaceTwo foo='bar' }}
 */
Handlebars.registerHelper('$', function (partial) {
    var values, opts, done, value, context;
    if (!partial) {
        console.error('No partial name given.');
    }
    values = Array.prototype.slice.call(arguments, 1);
    opts = values.pop().hash;
    while (!done) {
        value = values.pop();
        if (value) {
            partial = partial.replace(/:[^\.]+/, value);
        } else {
            done = true;
        }
    }
    partial = Handlebars.partials[partial];
    if (!partial) {
        return '';
    }
    context = _.extend({}, opts.context || this, _.omit(opts, 'context', 'fn', 'inverse'));
    return new Handlebars.SafeString(partial(context));
});

Handlebars.registerHelper('choose', function(context, options) {
  return options.fn(context[Math.floor(Math.random() * context.length)]);
});

Handlebars.registerHelper('toTitleCase', function(context, options) {
    return toTitleCase(context);
});

Handlebars.registerHelper('toLowerCase', function(context, options) {
    return context.toLowerCase();
});

Handlebars.registerHelper('toDecimal', function(context, places, options) {
   return context.toFixed(places || 2);
});

// ToME-specific functions that makes a ToME ID a valid and standard HTML ID
Handlebars.registerHelper('toHtmlId', toHtmlId);
Handlebars.registerHelper('toUnsafeHtmlId', toUnsafeHtmlId);

// ToME-specific function that tries to make a name or ID into a te4.org wiki page name
Handlebars.registerHelper('toWikiPage', function(context, options) {
   return toTitleCase(context).replace(' ', '_');
});

Handlebars.registerHelper('tag', function(context, options) {
    return getData().tag;
});

Handlebars.registerHelper('currentQuery', function(context, options) {
    return currentQuery();
});

Handlebars.registerHelper('opt', function(opt_name) {
    return options[opt_name];
});

Handlebars.registerHelper('labelForChangeType', function(type) {
    var css_class = { "changed": "info", "added": "success", "removed": "danger" },
        text = { "changed": "Changed", "added": "New", "removed": "Removed" };
    return '<span class="label label-' + css_class[type] + '">' + text[type] + ':</span>';
});

/* Displays an entry in a stat block.
 * @param value
 *   the internal value to process
 * @display
 *   how to display the value
 * @mult
 *   If -1, invert the comparison.  If 0, don't prepend with '+'.
 * @compare
 *   if value is > compare, then a bonus; if < compare, a penalty
 */
function stat(desc, value, display, mult, compare) {
    var internal_value = value * (mult || 1),
        value_html;
    display = display || (value >= 0 ? '+' + value : value);
    compare = (compare || 0) * (mult || 1);
    if (internal_value == compare) {
        value_html = '<span class="stat-neutral">' + display + '</span>';
    } else if (internal_value > compare) {
        value_html = '<span class="stat-bonus">' + display + '</span>';
    } else {
        value_html = '<span class="stat-penalty">' + display + '</span>';
    }
    return new Handlebars.SafeString("<dt>" + desc + ":</dt><dd>" + value_html + "</dd>");
}

Handlebars.registerHelper('stat', function(desc, value) {
    value = value || 0;
    return stat(desc, value);
});

Handlebars.registerHelper('customStat', function(desc, value, mult, compare) {
    return stat(desc, value, value, mult, compare);
});

Handlebars.registerHelper('percentStat', function(desc, value, mult, compare) {
    var percent = value * 100;
    percent = (mult && percent > 0 ? '+' : '') + percent.toFixed(0) + '%';
    return stat(desc, value, percent, mult, compare);
});

Handlebars.registerHelper('textStat', function(desc, value) {
    return new Handlebars.SafeString('<dt>' + desc + ':</dt><dd><span class="stat-neutral">' + value + '</span></dd>');
});

function configureImgSize() {
    options.imgSize = parseInt($.cookie("imgSize") || options.imgSize);

    function showImgSizeSelection() {
        $('.option-img-size').removeClass("selected");
        $('.option-img-size[data-img-size="' + options.imgSize + '"]').addClass("selected");
    }

    function changeImgSize(old_size, new_size) {
        $("img").each(function(n, e) {
            if ($(this).attr("width") == old_size) {
                $(this).attr("width", new_size)
                    .attr("height", new_size)
                    .attr("src", $(this).attr("src").replace(old_size.toString(), new_size.toString()));
            }
        });
    }

    showImgSizeSelection();

    $(".option-img-size").click(function(e) {
        var old_size = options.imgSize;
        options.imgSize = parseInt($(this).attr("data-img-size"));
        showImgSizeSelection();
        changeImgSize(old_size, options.imgSize);
        $.cookie('imgSize', options.imgSize, { expires: 365, path: '/' });
    });
}

var siteSearch = (function() {
    var categories = [
        // Race, class, and talent-category descriptions are flavor text;
        // matching against them produces noisy results for unrelated queries.
        // Talent descriptions are category paths and tiers, which are useful
        // to search (e.g. "age of dusk" finds talents from spell/age-of-dusk).
        { key: 'races', label: 'Races', searchDesc: false },
        { key: 'classes', label: 'Classes', searchDesc: false },
        { key: 'talents-types', label: 'Talent Categories', searchDesc: false },
        { key: 'talents', label: 'Talents', searchDesc: true }
    ];
    var categoryOrder = {};
    for (var i = 0; i < categories.length; i++) {
        categoryOrder[categories[i].key] = i;
    }

    var MAX_PER_CATEGORY = 6;
    var CACHE = {};
    var currentVersion = null;
    var index = null;
    var loading = false;
    var options = [];
    var activeIndex = -1;
    var searchTimer = null;
    var bound = false;
    var $root, $input, $panel, $clear, $status;

    // Talent names can include ToME color markup such as #LIGHT_STEEL_BLUE#.
    function stripColors(text) {
        return String(text == null ? '' : text).replace(/#[A-Za-z_]+#/g, '');
    }

    function normalize(text) {
        text = stripColors(text).toLowerCase();
        if (text.normalize) {
            text = text.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        }
        return text.replace(/\s+/g, ' ').trim();
    }

    function buildIndex(raw) {
        var entries = [];
        for (var i = 0; i < categories.length; i++) {
            var category = categories[i];
            var items = raw[category.key] || [];
            for (var j = 0; j < items.length; j++) {
                var item = items[j] || {};
                var name = stripColors(item.name).replace(/\s+/g, ' ').trim();
                var desc = stripColors(item.desc).replace(/\s+/g, ' ').trim();
                entries.push({
                    category: category.key,
                    searchDesc: category.searchDesc,
                    name: name,
                    desc: desc,
                    href: item.href,
                    nameNorm: normalize(name),
                    descNorm: normalize(desc)
                });
            }
        }
        return entries;
    }

    function fuzzyScore(token, word) {
        var matched = 0,
            first = -1,
            previous = -1,
            gaps = 0;
        for (var i = 0; i < word.length && matched < token.length; i++) {
            if (word.charAt(i) === token.charAt(matched)) {
                if (first < 0) {
                    first = i;
                } else {
                    gaps += i - previous - 1;
                }
                previous = i;
                matched++;
            }
        }
        if (matched < token.length) {
            return 0;
        }
        return Math.max(8, 30 - gaps - first);
    }

    function fuzzyWordScore(token, text) {
        var words = text.split(/[\s\/_\-]+/),
            best = 0;
        for (var i = 0; i < words.length; i++) {
            if (words[i].length >= token.length) {
                best = Math.max(best, fuzzyScore(token, words[i]));
            }
        }
        return best;
    }

    // Match simple plurals, e.g. "krogs" -> "Krog" or "classes" -> "class".
    function inflectionScore(token, text) {
        var words = text.split(/[\s\/_\-]+/);
        for (var i = 0; i < words.length; i++) {
            var word = words[i];
            if (word.length < 3) {
                continue;
            }
            if (token === word + 's' || token === word + 'es') {
                return 90;
            }
            if (word === token + 's' || word === token + 'es') {
                return 85;
            }
        }
        return 0;
    }

    function fieldScore(token, text, weight, allowFuzzy) {
        if (!text) {
            return 0;
        }
        if (text === token) {
            return 140 * weight;
        }
        var position = text.indexOf(token);
        if (position === 0) {
            return 120 * weight - Math.min(20, text.length * 0.1);
        }
        if (position > 0) {
            var boundary = /\s|\/|-|_|\(|\[/.test(text.charAt(position - 1));
            return ((boundary ? 100 : 70) * weight) - Math.min(25, position * 0.5);
        }
        if (allowFuzzy && token.length >= 3) {
            var inflection = inflectionScore(token, text);
            if (inflection) {
                return inflection * weight;
            }
            return fuzzyWordScore(token, text) * weight;
        }
        return 0;
    }

    function scoreEntry(entry, tokens, phrase) {
        var total = 0;
        for (var i = 0; i < tokens.length; i++) {
            var score = fieldScore(tokens[i], entry.nameNorm, 1, true);
            if (entry.searchDesc) {
                score = Math.max(
                    score,
                    fieldScore(tokens[i], entry.descNorm, 0.45, false)
                );
            }
            if (!score) {
                return -1;
            }
            total += score;
        }
        if (phrase.length > 1) {
            var phrasePosition = entry.nameNorm.indexOf(phrase);
            if (phrasePosition === 0) {
                total += 80;
            } else if (phrasePosition > 0) {
                total += 40;
            }
            if (entry.nameNorm === phrase) {
                total += 60;
            }
        }
        // Nudge shorter names ahead when scores are otherwise close.
        total -= Math.min(10, entry.nameNorm.length * 0.02);
        return total;
    }

    function findResults(query) {
        var phrase = normalize(query),
            tokens = phrase.split(' ').filter(function(token) { return token.length > 0; });
        if (!tokens.length || !index) {
            return [];
        }

        var matches = [];
        for (var i = 0; i < index.length; i++) {
            var score = scoreEntry(index[i], tokens, phrase);
            if (score >= 0) {
                matches.push({ entry: index[i], score: score });
            }
        }
        matches.sort(function(a, b) {
            if (b.score !== a.score) {
                return b.score - a.score;
            }
            var order = categoryOrder[a.entry.category] - categoryOrder[b.entry.category];
            if (order) {
                return order;
            }
            return a.entry.name.localeCompare(b.entry.name);
        });

        var groups = [];
        for (var j = 0; j < categories.length; j++) {
            var category = categories[j],
                categoryMatches = [];
            for (var k = 0; k < matches.length && categoryMatches.length < MAX_PER_CATEGORY; k++) {
                if (matches[k].entry.category === category.key) {
                    categoryMatches.push(matches[k].entry);
                }
            }
            if (categoryMatches.length) {
                groups.push({ label: category.label, entries: categoryMatches });
            }
        }
        return groups;
    }

    function highlightedNodes(text, tokens) {
        var lower = text.toLowerCase(),
            ranges = [];
        for (var i = 0; i < tokens.length; i++) {
            var token = tokens[i],
                from = 0,
                position;
            if (!token) {
                continue;
            }
            while ((position = lower.indexOf(token, from)) !== -1) {
                ranges.push([position, position + token.length]);
                from = position + token.length;
            }
        }
        if (!ranges.length) {
            return [document.createTextNode(text)];
        }
        ranges.sort(function(a, b) {
            return a[0] - b[0] || b[1] - a[1];
        });
        var merged = [];
        for (var j = 0; j < ranges.length; j++) {
            var range = ranges[j],
                last = merged[merged.length - 1];
            if (last && range[0] <= last[1]) {
                last[1] = Math.max(last[1], range[1]);
            } else {
                merged.push(range);
            }
        }
        var nodes = [],
            cursor = 0;
        for (var k = 0; k < merged.length; k++) {
            var start = merged[k][0],
                end = merged[k][1];
            if (start > cursor) {
                nodes.push(document.createTextNode(text.slice(cursor, start)));
            }
            var mark = document.createElement('mark');
            mark.textContent = text.slice(start, end);
            nodes.push(mark);
            cursor = end;
        }
        if (cursor < text.length) {
            nodes.push(document.createTextNode(text.slice(cursor)));
        }
        return nodes;
    }

    function appendHighlighted(element, text, tokens) {
        var nodes = highlightedNodes(text, tokens);
        for (var i = 0; i < nodes.length; i++) {
            element.appendChild(nodes[i]);
        }
    }

    function setActive(position) {
        options = $panel.find('.search-result').toArray();
        for (var i = 0; i < options.length; i++) {
            if (i === position) {
                $(options[i]).addClass('is-active').attr('aria-selected', 'true');
            } else {
                $(options[i]).removeClass('is-active').attr('aria-selected', 'false');
            }
        }
        activeIndex = position;
        if (position >= 0 && options[position]) {
            $input.attr('aria-activedescendant', options[position].id);
            if (options[position].scrollIntoView) {
                options[position].scrollIntoView({ block: 'nearest' });
            }
        } else {
            $input.removeAttr('aria-activedescendant');
        }
    }

    function openPanel() {
        if (!$panel.prop('hidden')) {
            return;
        }
        $panel.prop('hidden', false);
        $input.attr('aria-expanded', 'true');
    }

    function closePanel() {
        if ($panel.prop('hidden')) {
            return;
        }
        $panel.prop('hidden', true);
        $input.attr('aria-expanded', 'false').removeAttr('aria-activedescendant');
        activeIndex = -1;
    }

    function setMessage(message) {
        $panel.empty();
        var div = document.createElement('div');
        div.className = 'search-message';
        div.textContent = message;
        $panel.append(div);
        options = [];
        activeIndex = -1;
        $input.removeAttr('aria-activedescendant');
        $status.text(message);
    }

    function renderResults(groups, query) {
        $panel.empty();
        options = [];
        activeIndex = -1;
        $input.removeAttr('aria-activedescendant');

        var total = 0;
        for (var i = 0; i < groups.length; i++) {
            total += groups[i].entries.length;
        }
        if (!total) {
            setMessage('No matches for \u201c' + query + '\u201d');
            openPanel();
            return;
        }

        var tokens = normalize(query).split(' ');
        for (var j = 0; j < groups.length; j++) {
            var group = groups[j],
                header = document.createElement('div');
            header.className = 'search-group-header';
            header.setAttribute('role', 'presentation');
            header.textContent = group.label;
            $panel.append(header);

            for (var k = 0; k < group.entries.length; k++) {
                var entry = group.entries[k],
                    link = document.createElement('a'),
                    name = document.createElement('span'),
                    desc = document.createElement('span');

                link.className = 'search-result';
                link.id = 'site-search-option-' + options.length;
                link.setAttribute('role', 'option');
                link.setAttribute('aria-selected', 'false');
                link.href = '#' + toUnsafeHtmlId(entry.href) + currentQuery();

                name.className = 'search-result-name';
                appendHighlighted(name, entry.name, tokens);
                link.appendChild(name);

                if (entry.desc) {
                    desc.className = 'search-result-desc';
                    if (entry.searchDesc) {
                        appendHighlighted(desc, entry.desc, tokens);
                    } else {
                        desc.textContent = entry.desc;
                    }
                    link.appendChild(desc);
                }

                $panel.append(link);
                options.push(link);
            }
        }
        $status.text(total + (total === 1 ? ' result' : ' results'));
        openPanel();
    }

    function runSearch() {
        var query = $.trim($input.val());
        $clear.prop('hidden', !query);
        if (!query) {
            closePanel();
            $status.text('');
            return;
        }
        if (!index) {
            if (loading) {
                setMessage('Loading search\u2026');
                openPanel();
            } else {
                setMessage('Search is unavailable right now.');
                openPanel();
            }
            return;
        }
        renderResults(findResults(query), query);
    }

    function scheduleSearch(delay) {
        window.clearTimeout(searchTimer);
        searchTimer = window.setTimeout(runSearch, delay || 0);
    }

    function moveActive(step) {
        if (!$panel.prop('hidden') && options.length) {
            var next;
            if (activeIndex < 0) {
                next = step > 0 ? 0 : options.length - 1;
            } else {
                next = (activeIndex + step + options.length) % options.length;
            }
            setActive(next);
        } else if (step > 0) {
            runSearch();
        }
    }

    function navigateTo(href) {
        closePanel();
        $input.val('').blur();
        $clear.prop('hidden', true);
        $status.text('');
        window.location.hash = href.replace(/^#/, '');
    }

    function bindEvents() {
        if (bound) {
            return;
        }
        bound = true;

        $input.on('input search', function() {
            var query = $.trim($input.val());
            $clear.prop('hidden', !query);
            if (!query) {
                closePanel();
                $status.text('');
                return;
            }
            // Search immediately for the first character, then debounce typing.
            scheduleSearch(query.length === 1 ? 0 : 90);
        });

        $input.on('focus', function() {
            if ($.trim($input.val())) {
                scheduleSearch(0);
            }
        });

        $input.on('keydown', function(event) {
            switch (event.keyCode) {
            case 38: // Up
                event.preventDefault();
                moveActive(-1);
                break;
            case 40: // Down
                event.preventDefault();
                moveActive(1);
                break;
            case 13: // Enter
                if (!$panel.prop('hidden')) {
                    if (activeIndex < 0 && options.length) {
                        setActive(0);
                    }
                    if (activeIndex >= 0 && options[activeIndex]) {
                        event.preventDefault();
                        navigateTo(options[activeIndex].getAttribute('href'));
                    }
                }
                break;
            case 27: // Escape
                if (!$panel.prop('hidden')) {
                    event.preventDefault();
                    closePanel();
                } else if ($input.val()) {
                    $input.val('');
                    $clear.prop('hidden', true);
                    $status.text('');
                }
                break;
            case 9: // Tab
                closePanel();
                break;
            }
        });

        $clear.on('click', function() {
            $input.val('').trigger('input').focus();
        });

        $panel.on('mousedown', function(event) {
            // Keep focus in the input while clicking a result.
            event.preventDefault();
        });

        $panel.on('click', '.search-result', function(event) {
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
                return;
            }
            closePanel();
            $input.val('').blur();
            $clear.prop('hidden', true);
            $status.text('');
        });

        $(document).on('mousedown', function(event) {
            if (!$(event.target).closest('.site-search').length) {
                closePanel();
            }
        });

        $(document).on('keydown', function(event) {
            if (event.keyCode === 27 && $.trim($input.val())) {
                closePanel();
            }
        });
    }

    function setVersion(version) {
        if (version === currentVersion && (index || loading)) {
            if (index && $.trim($input.val())) {
                runSearch();
            }
            return;
        }
        currentVersion = version;
        closePanel();
        $status.text('');

        if (CACHE[version]) {
            index = CACHE[version];
            loading = false;
            if ($.trim($input.val())) {
                runSearch();
            }
            return;
        }

        index = null;
        loading = true;
        var data = {},
            pending = categories.length,
            failed = false;
        if (!pending) {
            index = [];
            loading = false;
            return;
        }

        for (var i = 0; i < categories.length; i++) {
            (function(category) {
                $.getJSON('data/' + version + '/search.' + category.key + '.json')
                    .done(function(items) {
                        data[category.key] = items;
                    })
                    .fail(function() {
                        failed = true;
                    })
                    .always(function() {
                        if (--pending) {
                            return;
                        }
                        if (version !== currentVersion) {
                            return;
                        }
                        loading = false;
                        if (failed) {
                            index = null;
                            if ($.trim($input.val())) {
                                setMessage('Search is unavailable right now.');
                                openPanel();
                            }
                            return;
                        }
                        index = buildIndex(data);
                        CACHE[version] = index;
                        if ($.trim($input.val())) {
                            runSearch();
                        }
                    });
            })(categories[i]);
        }
    }

    return {
        init: function(version) {
            $root = $('.site-search');
            $input = $root.find('.site-search-input');
            $panel = $root.find('.site-search-results');
            $clear = $root.find('.site-search-clear');
            $status = $root.find('.site-search-status');
            bindEvents();
            setVersion(version);
        },

        update: function(version) {
            setVersion(version);
        }
    };
})();

// ToME versions.
var versions = (function() {
    var $_dropdown;

    function onChange() {
        $_dropdown.val(versions.current);

        // The route will re-render the navigation for the new version.
        updateNav();
        siteSearch.update(versions.current);
    }

    var versions = {
        DEFAULT: '1.7.6',
        ALL: [ '1.7.4', '1.7.6', 'master' ],
        DISPLAY: {},

        name: function(ver) {
            return versions.DISPLAY[ver] || ver;
        },

        isMajor: function(ver) {
            return ver.endsWith('.0');
        },

        asMajor: function(ver) {
            return ver.replace(/\.\d+$/, '');
        },

        update: function(query) {
            query = query || {};
            query.ver = query.ver || versions.DEFAULT;
            if (versions.current != query.ver) {
                versions.current = query.ver;
                onChange();
            }
        },

        asQuery: function() {
            if (versions.current == versions.DEFAULT) {
                return '';
            } else {
                return 'ver=' + versions.current;
            }
        },

        // Lists available versions in the given <option> element(s).
        list: function($el, $container) {
            var html;
            if (versions.ALL.length < 1) {
                ($container || $el).hide();
            } else {
                html = '';
                for (var i = 0; i < versions.ALL.length; i++) {
                    html += '<option value="' + versions.ALL[i] + '"';
                    if (versions.ALL[i] == versions.DEFAULT) {
                        html += ' selected';
                    }
                    html += '>' + versions.name(versions.ALL[i]) + '</option>';
                }
                ($container || $el).removeClass("hidden").show();
                $el.html(html);
            }
        },

        // Listens for version change events in the given <option> element(s).
        listen: function($el) {
            $el.change(function() {
                versions.current = $(this).val();
                onChange();
                hasher.setHash(locationHashNoQuery() + currentQuery());
            });
        },

        // If 'master' isn't shown, then redirect queries to current release.
        redirectMasterToDefault: function(new_hash, old_hash) {
            if (versions.ALL.indexOf('master') == -1 && parseHashQueryString().ver == 'master') {
                hasher.replaceHash(locationHashNoQuery());
                return true;
            }
        },

        init: function($el, $container) {
            $_dropdown = $el;
            versions.list($el, $container);
            versions.listen($el);
            updateNav();
            siteSearch.init(versions.current);
        }
    };
    versions.current = versions.DEFAULT;
    return versions;
}());

// talent masteries.
var masteries = (function() {
    var $_dropdown;

    function onChange() {
        $_dropdown.val(masteries.current);

        // The route will re-render the navigation for the new mastery.
        updateNav();
        siteSearch.update(versions.current);
    }

    var masteries = {
        DEFAULT: '1.3',
        ALL: [ '0.8', '1.0', '1.1', '1.2', '1.3', '1.5' ],

        name: function(ver) {
            return ver;
        },

        update: function(query) {
            query = query || {};
            query.ver = query.mastery || versions.DEFAULT;
            if (masteries.current != query.mastery) {
                masteries.current = query.mastery;
                onChange();
            }
        },

        asQuery: function() {
            if (masteries.current == masteries.DEFAULT) {
                return '';
            } else {
                return 'mastery=' + masteries.current;
            }
        },

        // Lists available versions in the given <option> element(s).
        list: function($el, $container) {
            var html;
            if (masteries.ALL.length < 2) {
                ($container || $el).hide();
            } else {
                html = '';
                for (var i = 0; i < masteries.ALL.length; i++) {
                    html += '<option value="' + masteries.ALL[i] + '"';
                    if (masteries.ALL[i] == masteries.DEFAULT) {
                        html += ' selected';
                    }
                    html += '>' + masteries.name(masteries.ALL[i]) + '</option>';
                }
                ($container || $el).removeClass("hidden").show();
                $el.html(html);
            }
        },

        // Listens for change events in the given <option> element(s).
        listen: function($el) {
            $el.change(function() {
                masteries.current = $(this).val();
                onChange();
                hasher.setHash(locationHashNoQuery() + currentQuery());
            });
        },

        init: function($el, $container) {
            $_dropdown = $el;
            masteries.list($el, $container);
            masteries.listen($el);
            updateNav();
        }
    };
    masteries.current = masteries.DEFAULT;
    return masteries;
}());

var routes,
    base_title = document.title;

function initializeRoutes() {
    function showTalentCategory(category, query, talent_id) {
        versions.update(query);
        document.title = base_title + ' - Talents - ' + toTitleCase(category);
        setActiveNav("#talents");
        scrollToTop();

        loadDataIfNeeded('talents.' + category, function() {
            renderNav('talents', { category: category });
            $("#content").html(listTalents(tome, category));

            if (talent_id) {
                showCollapsed("#collapse-" + toHtmlId(talent_id), true);
            }

            // Manually initialize .collapse; if we don't, then the first
            // click on Hide All will actually expand all.
            // See https://github.com/twbs/bootstrap/issues/5859
            $(".talent-details.collapse").collapse({toggle: false});

            enableTalentTooltips();
            scrollToId();
            fillTalentAvailability(tome, category);
        });
    }

    function showRace(r, query) {
        versions.update(query);
        setActiveNav("#races");
        scrollToTop();

        loadRacesIfNeeded(function() {
            var data = getData();
            renderNav('races', { race: r });

            if (!data.races.races_by_id[r]) {
                handleUnknownRace(tome, r);
                return;
            }

            document.title = base_title + ' - Races - ' +
                data.races.races_by_id[r].display_name;

            $("#content").html(listRaces(tome, r));
            scrollToId();
        });
    }

    function showClass(cls, query) {
        versions.update(query);
        setActiveNav("#classes");
        scrollToTop();

        loadClassesIfNeeded(function() {
            renderNav('classes', { cls: cls });
            document.title = base_title + ' - Classes - ' +
                getData().classes.classes_by_id[cls].display_name;

            $("#content").html(listClasses(tome, cls));
            scrollToId();
            fillClassTalents(tome, cls);
        });
    }

    routes = {

        // Default route.
        default_route: crossroads.addRoute(':?query:', function(query) {
            versions.update(query);
            document.title = base_title;
            setActiveNav();

            $("#content").html($("#news").html());

            // The home page has no section of its own, so show the Talents tree
            // as the default Browse content.
            loadDataIfNeeded('', function() {
                renderNav('talents');
            });
        }),

        // Updates for previous versions of the site.
        reroute1: crossroads.addRoute('changes/talents?ver=1.2.0dev', function() {
            hasher.replaceHash('changes/talents?ver=master');
        }),

        changes_talents: crossroads.addRoute('changes/talents:?query:', function(query) {
            versions.update(query);
            setActiveNav("#talents");
            scrollToTop();

            loadDataIfNeeded('', function() {
                renderNav('talents');
                $("#content").html($("#news").html());

                loadDataIfNeeded('changes.talents', function() {
                    document.title = base_title + ' - Talents - New in ' +
                        getData().majorVersion;
                    $("#content").html(listChangesTalents(tome));
                    highlightTalentChanges();

                    enableTalentTooltips();
                });
            });
        }),

        recent_changes_talents: crossroads.addRoute('recent-changes/talents:?query:', function(query) {
            // FIXME: Remove duplication with changes_talents route
            versions.update(query);
            setActiveNav("#talents");
            scrollToTop();

            loadDataIfNeeded('', function() {
                renderNav('talents');
                $("#content").html($("#news").html());

                loadDataIfNeeded('recent-changes.talents', function() {
                    document.title = base_title + ' - Talents - New in ' +
                        getData().version;
                    $("#content").html(listRecentChangesTalents(tome));
                    highlightTalentChanges();

                    enableTalentTooltips();
                });
            });
        }),

        talents: crossroads.addRoute('talents:?query:', function(query) {
            versions.update(query);
            document.title = base_title + ' - Talents';
            setActiveNav("#talents");

            loadDataIfNeeded('', function() {
                renderNav('talents');
                $("#content").html($("#news").html());
            });
        }),

        talents_category: crossroads.addRoute("talents/{category}:?query:", function(category, query) {
            showTalentCategory(category, query);
        }),

        talents_category_type: crossroads.addRoute("talents/{category}/{type}:?query:", function(category, type, query) {
            showTalentCategory(category, query);
        }),

        talents_category_type_id: crossroads.addRoute("talents/{category}/{type}/{talent_id}:?query:", function(category, type, talent_id, query) {
            showTalentCategory(category, query, talent_id);
        }),

        races: crossroads.addRoute('races:?query:', function(query) {
            versions.update(query);
            document.title = base_title + ' - Races';
            setActiveNav("#races");

            loadRacesIfNeeded(function() {
                renderNav('races');
                $("#content").html($("#news").html());
            });
        }),

        races_race: crossroads.addRoute("races/{r}:?query:", function(r, query) {
            showRace(r, query);
        }),

        races_race_subrace: crossroads.addRoute("races/{r}/{subrace}:?query:", function(r, subrace, query) {
            routes.races_race.matched.dispatch(r, query);
        }),

        classes: crossroads.addRoute('classes:?query:', function(query) {
            versions.update(query);
            document.title = base_title + ' - Classes';
            setActiveNav("#classes");

            loadClassesIfNeeded(function() {
                renderNav('classes');
                $("#content").html($("#news").html());
            });
        }),

        classes_class: crossroads.addRoute("classes/{cls}:?query:", function(cls, query) {
            showClass(cls, query);
        }),

        classes_class_subclass: crossroads.addRoute("classes/{cls}/{subclass}:?query:", function(cls, subclass, query) {
            routes.classes_class.matched.dispatch(cls, query);
        })
    };

    function parseHash(new_hash, old_hash) {
        // Keep the mobile drawer open when its own branch link was clicked.
        // Leaf links and all other navigation close it.
        var keep_mobile_nav_open = pending_mobile_nav_hash &&
            pending_mobile_nav_hash === locationHashNoQuery();

        pending_mobile_nav_hash = null;
        if (!keep_mobile_nav_open) {
            closeMobileNav();
        }

        if (!versions.redirectMasterToDefault()) {
            crossroads.parse(new_hash);
        }
    }

    hasher.prependHash = '';
    hasher.initialized.add(parseHash);
    hasher.changed.add(parseHash);
    hasher.init();
}

function loadData(data_file, success) {
    var url = "data/" + versions.current + "/" + data_file;
    // talent files include the mastery
    if (data_file.substr(0, 8) == 'talents.')
        url += '-' + ((masteries.current == '1.0') ? '1' : masteries.current);

    $.ajax({
        url: url + '.json',
        dataType: "json"
    }).done(success);
    // FIXME: Error handling
}

// In-progress top-level ("tome") loads, keyed by version and mastery.  Several
// routes can ask for data before the first request has completed; sharing the
// in-progress request avoids loading (and overwriting) the same data twice.
var root_loads = {};

// In-progress section loads.  Expanding a branch starts its load immediately,
// and the route may request the same file at the same time.
var data_loads = {};

/**Loads a section of JSON data into the tome object if needed, then executes
 * the success function handler.
 *
 * For example, if data_file is "talents.chronomancy", then this function
 * loads talents_chronomancy.json to tome.talents.chronomancy then calls
 * success(tome.talents.chronomancy).
 */
function loadDataIfNeeded(data_file, success) {
    var parts, last_part, tome_part, load_key,
        data_key = versions.current + '-' + masteries.current;

    // Special case: No data has been loaded at all.
    // Load top-level data, then reissue the request.
    if (!getData()) {
        if (root_loads[data_key]) {
            root_loads[data_key].push(function() {
                loadDataIfNeeded(data_file, success);
            });
            return;
        }

        root_loads[data_key] = [];
        loadData('tome', function(data) {
            data.hasMajorChanges = versions.asMajor(data.version) != versions.asMajor(versions.ALL[0]);
            data.hasMinorChanges = data.version != versions.ALL[0] &&
                !versions.isMajor(data.version) &&
                data.version != 'master';

            data.version = versions.name(data.version);
            data.majorVersion = versions.asMajor(data.version);

            data.fixups = {};

            tome[data_key] = data;

            var callbacks = root_loads[data_key];
            delete root_loads[data_key];

            loadDataIfNeeded(data_file, success);
            for (var i = 0; i < callbacks.length; i++) {
                callbacks[i]();
            }
        });
        return;
    }

    // Special case: No data file requested.
    if (!data_file) {
        success(tome);
        return;
    }

    // General case: Walk the object tree to find where the requested file
    // should go, and load it.
    parts = data_file.split(".");
    last_part = parts.pop();
    tome_part = getData();

    for (var i = 0; i < parts.length; i++) {
        if (typeof(tome_part[parts[i]]) === 'undefined') {
            tome_part[parts[i]] = {};
        }
        tome_part = tome_part[parts[i]];
    }

    if (!tome_part[last_part]) {
        load_key = data_key + '::' + data_file;
        if (data_loads[load_key]) {
            data_loads[load_key].push(success);
            return;
        }

        data_loads[load_key] = [success];
        loadData(data_file, function(data) {
            var callbacks = data_loads[load_key];
            delete data_loads[load_key];

            tome_part[last_part] = data;
            for (var i = 0; i < callbacks.length; i++) {
                callbacks[i](data);
            }
        });
    } else {
        success(tome_part[last_part]);
    }
}

window.onerror = function(msg, url, line) {
    $("html").removeClass("wait");

    if ($("#content").html() === 'Loading...') {
        $("#content").html('');
    }

    $("#content").prepend(
        '<div class="alert alert-danger">' +
            'Internal error: ' + escapeHtml(msg || '') +
            ' on ' + url + ' line ' + line +
            '<button type="button" class="close" data-dismiss="alert"><span aria-hidden="true">&times;</span><span class="sr-only">Close</span></button>'  +
        '</div>'
    );
};

$(function() {
    // See http://stackoverflow.com/a/10801889/25507
    $(document).ajaxStart(function() { $("html").addClass("wait"); });
    $(document).ajaxStop(function() { $("html").removeClass("wait"); });

    // DLC source files aren't in the mirror repository, so copy their path
    // inside the DLC's data directory instead of linking to them.
    $("html").on("click", ".copy-dlc-filename", function(e) {
        e.preventDefault();
        var $link = $(this),
            filename = $link.attr("data-filename");
        if (!filename) {
            return;
        }
        copyTextToClipboard(filename, function() {
            var original = $link.text();
            $link.text("copied!");
            window.setTimeout(function() {
                $link.text(original);
            }, 1000);
        });
    });

    // Clicking on a ".clickable" element triggers the <a> within it.
    $("html").on("click", ".clickable", function(e) {
        if (e.target.nodeName == 'A') {
            // If the user clicked on the link itself, then simply let
            // the browser handle it.
            return true;
        }

        $(this).find('a').click();
    });

    // Mobile browse panel.
    $("html").on("click", ".mobile-browse-toggle", function(e) {
        e.preventDefault();
        var open = !$("body").hasClass("mobile-nav-open");
        $("body").toggleClass("mobile-nav-open", open);
        $(this).attr("aria-expanded", open ? "true" : "false");
    });

    $("#side-nav-container").on("click", ".side-nav-close", closeMobileNav);
    $("#nav-backdrop").on("click", closeMobileNav);
    $(document).on("keydown", function(e) {
        if (e.key === "Escape") {
            closeMobileNav();
        }
    });

    // The Races / Classes / Talents tabs rebuild the browse tree.  Keep the
    // mobile drawer open so the user can browse what they just selected.
    $(".browse-tabs").on("click", "a", function() {
        pending_mobile_nav_hash = ($(this).attr("href") || "").replace(/\?.*/, "");
    });

    // Hack: Clicking the expand / collapse within an <a> doesn't trigger the <a>.
    $("#side-nav").on("click", ".dropdown", function(e) {
        e.preventDefault();
    });

    // Browse branch links (categories, classes, races) should navigate behind
    // the mobile drawer instead of dismissing it.  Leaf links still dismiss it.
    $("#side-nav").on("click", "a", function(e) {
        var $link = $(this),
            $toggle = $link.find("[data-toggle='collapse']");

        pending_mobile_nav_hash = null;
        if ($(e.target).closest("[data-toggle='collapse']").length) {
            return;
        }
        if ($toggle.length) {
            var target = $toggle.attr("data-target");

            // In the talent tree, clicking an already-expanded category
            // collapses it instead of navigating to the category page.
            if (target && $link.closest("#nav-talents").length &&
                    $(target).hasClass("in")) {
                e.preventDefault();
                $(target).collapse("hide");
                return;
            }

            pending_mobile_nav_hash = ($link.attr("href") || "").replace(/\?.*/, "");

            // Expand the branch now; its children may still be loading.
            if (target) {
                showCollapsed(target);
            }
        }
    });

    // Talent categories are loaded on demand the first time they're expanded.
    $("#side-nav").on("shown.bs.collapse", ".collapse", function(e) {
        if (nav_state.section !== 'talents') {
            return;
        }

        var category = this.id.replace(/^nav-/, ''),
            talents = getData() && getData().talents;

        if ($("#nav-" + category).children().length ||
                (talents && talents[category])) {
            return;
        }

        loadDataIfNeeded('talents.' + category, function() {
            fillNavTalents(tome, category);
            markActiveNav();
        });
    });

    $("html").on("error", "img", function() {
        $(this).hide();
    });

    enableExpandCollapseAll();
    versions.init($(".ver-dropdown"), $(".ver-dropdown-container"));
    masteries.init($(".mastery-dropdown"), $(".mastery-dropdown-container"));
    configureImgSize();

    updateAnchorOffset();
    $(window).on("resize orientationchange", updateAnchorOffset);

    // We explicitly do NOT use var, for now, to facilitate inspection in Firebug.
    // (Our route handlers and such currently also rely on tome being global.)
    tome = {};

    initializeRoutes();
});
