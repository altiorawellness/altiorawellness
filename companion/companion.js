(function () {
    "use strict";

    var SESSION_KEY = "altiora.companion.session";
    var REMEMBER_KEY = "altiora_companion_remembered_v1";
    var DIRECTIONS = [
        "Calm & Steady",
        "Focused & Disciplined",
        "Present with Family",
        "Honest & Direct",
        "Rest & Recovery",
        "Courageous Action"
    ];
    var MIN_VALUES = 3;
    var MAX_VALUES = 8;
    var SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

    var viewEl = document.getElementById("view");
    var navEl = document.getElementById("bottom-nav");
    var topActionsEl = document.getElementById("top-actions");

    var state = {
        screen: "gate",
        morningStep: "greeting",
        selectedValues: [],
        error: "",
        historyDate: null,
        draft: {},
        movesSaveFlash: false
    };

    var movesSaveFlashTimer = null;

    function todayKey(date) {
        var d = date || new Date();
        var month = String(d.getMonth() + 1).padStart(2, "0");
        var day = String(d.getDate()).padStart(2, "0");
        return d.getFullYear() + "-" + month + "-" + day;
    }

    function formatLongDate(key) {
        var parts = key.split("-");
        var d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
        return d.toLocaleDateString("en-CA", {
            weekday: "long",
            month: "long",
            day: "numeric"
        });
    }

    function greetingForHour() {
        var hour = new Date().getHours();
        if (hour < 12) return "Good morning";
        if (hour < 17) return "Good afternoon";
        return "Good evening";
    }

    function formatClock(ts) {
        return new Date(ts).toLocaleTimeString("en-US", {
            hour: "numeric",
            minute: "2-digit"
        });
    }

    function suggestedFlow() {
        var hour = new Date().getHours();
        if (hour < 12) return "morning";
        if (hour < 17) return "midday";
        if (hour < 21) return "evening";
        return "sleep";
    }

    function normalize(value) {
        return String(value || "").trim().toLowerCase();
    }

    function normalizeCode(value) {
        return String(value || "").replace(/\s+/g, "").toLowerCase();
    }

    function escapeHtml(value) {
        return String(value || "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;");
    }

    function readJson(key, fallback) {
        try {
            var raw = localStorage.getItem(key);
            return raw ? JSON.parse(raw) : fallback;
        } catch (err) {
            return fallback;
        }
    }

    function writeJson(key, value) {
        localStorage.setItem(key, JSON.stringify(value));
    }

    function getSession() {
        return readJson(SESSION_KEY, null);
    }

    function setSession(session) {
        writeJson(SESSION_KEY, session);
    }

    function clearSession() {
        localStorage.removeItem(SESSION_KEY);
    }

    function getRememberedCredentials() {
        var remembered = readJson(REMEMBER_KEY, null);
        if (!remembered || typeof remembered !== "object") return null;
        var name = String(remembered.name || "").trim();
        var email = String(remembered.email || "").trim();
        var code = String(remembered.code || "").trim();
        if (!name && !email && !code) return null;
        return { name: name, email: email, code: code };
    }

    function saveRememberedCredentials(credentials) {
        writeJson(REMEMBER_KEY, {
            name: String(credentials.name || "").trim(),
            email: String(credentials.email || "").trim(),
            code: String(credentials.code || "").trim()
        });
    }

    function clearRememberedCredentials() {
        localStorage.removeItem(REMEMBER_KEY);
    }

    function profileKey(email) {
        return "altiora.companion.profile." + normalize(email);
    }

    function daysKey(email) {
        return "altiora.companion.days." + normalize(email);
    }

    function quotesKey(email) {
        return "altiora.companion.quotes." + normalize(email);
    }

    function getProfile() {
        var session = getSession();
        if (!session) return null;
        return readJson(profileKey(session.email), {
            name: session.name,
            email: session.email,
            values: [],
            onboarded: false
        });
    }

    function saveProfile(profile) {
        writeJson(profileKey(profile.email), profile);
    }

    function getDays() {
        var session = getSession();
        if (!session) return {};
        return readJson(daysKey(session.email), {});
    }

    function saveDays(days) {
        var session = getSession();
        writeJson(daysKey(session.email), days);
    }

    function emptyDay() {
        return {
            morning: null,
            midday: null,
            evening: null,
            sleep: null
        };
    }

    function getDay(key) {
        var days = getDays();
        return days[key] || emptyDay();
    }

    function saveDay(key, day) {
        var days = getDays();
        days[key] = day;
        saveDays(days);
    }

    function getQuoteHistory() {
        var session = getSession();
        if (!session) return [];
        return readJson(quotesKey(session.email), []);
    }

    function saveQuoteHistory(history) {
        var session = getSession();
        writeJson(quotesKey(session.email), history);
    }

    function findClient(email, code) {
        var list = window.ALTIORA_CLIENTS || [];
        var emailNorm = normalize(email);
        var codeNorm = normalizeCode(code);
        for (var i = 0; i < list.length; i += 1) {
            if (normalize(list[i].email) === emailNorm && normalizeCode(list[i].code) === codeNorm) {
                return list[i];
            }
        }
        return null;
    }

    function allQuotesForValues(values) {
        var bank = window.ALTIORA_QUOTES || {};
        var quotes = [];
        values.forEach(function (value) {
            (bank[value] || []).forEach(function (quote) {
                quotes.push({
                    id: quote.id,
                    text: quote.text,
                    author: quote.author,
                    source: quote.source,
                    value: value
                });
            });
        });
        return quotes;
    }

    function pickQuote(values, now) {
        var history = getQuoteHistory();
        var cutoff = (now || Date.now()) - SEVEN_DAYS_MS;
        var recentIds = {};
        var recentTexts = {};
        history.forEach(function (entry) {
            if (entry.at >= cutoff) {
                recentIds[entry.id] = true;
                recentTexts[entry.text] = true;
            }
        });

        var pool = allQuotesForValues(values).filter(function (quote) {
            return !recentIds[quote.id] && !recentTexts[quote.text];
        });

        if (!pool.length) {
            pool = allQuotesForValues(values);
        }

        var lastValue = history.length ? history[history.length - 1].value : null;
        var rotated = pool.filter(function (quote) {
            return quote.value !== lastValue;
        });
        if (rotated.length) {
            pool = rotated;
        }

        var index = Math.floor(Math.random() * pool.length);
        var chosen = pool[index];
        history.push({
            id: chosen.id,
            text: chosen.text,
            value: chosen.value,
            at: now || Date.now()
        });
        saveQuoteHistory(history.slice(-80));
        return chosen;
    }

    function quoteWouldRepeatWithinSevenDays(values, history, now) {
        var cutoff = now - SEVEN_DAYS_MS;
        var recentTexts = {};
        history.forEach(function (entry) {
            if (entry.at >= cutoff) recentTexts[entry.text] = true;
        });
        var available = allQuotesForValues(values).filter(function (quote) {
            return !recentTexts[quote.text];
        });
        return available.length === 0;
    }

    window.AltioraCompanion = {
        pickQuote: pickQuote,
        allQuotesForValues: allQuotesForValues,
        quoteWouldRepeatWithinSevenDays: quoteWouldRepeatWithinSevenDays,
        todayKey: todayKey
    };

    function setScreen(screen, options) {
        state.screen = screen;
        state.error = "";
        render();
        if (options && options.smoothScroll) {
            window.scrollTo({ top: 0, left: 0, behavior: "smooth" });
        } else {
            window.scrollTo(0, 0);
        }
    }

    function canOpenToday() {
        var session = getSession();
        if (!session || !findClient(session.email, session.code)) return false;
        var profile = getProfile();
        return Boolean(profile && profile.onboarded);
    }

    function goToTodayFromBrand() {
        if (!canOpenToday()) return;
        state.draft = {};
        setScreen("today", { smoothScroll: true });
    }

    function requireAuth() {
        var session = getSession();
        if (!session) {
            state.screen = "gate";
            return null;
        }
        var stillAllowed = findClient(session.email, session.code);
        if (!stillAllowed) {
            clearSession();
            state.screen = "gate";
            state.error = "This access code is no longer active. Please contact Ben.";
            return null;
        }
        return session;
    }

    function renderTopActions(session) {
        if (!session) {
            topActionsEl.innerHTML = "";
            return;
        }
        topActionsEl.innerHTML = '<button class="text-btn" type="button" data-action="sign-out">Sign out</button>';
    }

    function renderNav(session, profile) {
        var show = Boolean(session && profile && profile.onboarded && ["today", "history", "values", "history-detail"].indexOf(state.screen) !== -1);
        navEl.classList.toggle("visible", show);
        Array.prototype.forEach.call(navEl.querySelectorAll(".nav-item"), function (btn) {
            var target = btn.getAttribute("data-nav");
            var active = state.screen === target || (state.screen === "history-detail" && target === "history");
            btn.classList.toggle("active", active);
        });
    }

    function renderGate() {
        var draft = state.draft || {};
        var remembered = getRememberedCredentials();
        var hasDraft = Boolean(draft.name || draft.email || draft.code || typeof draft.rememberMe === "boolean");
        var name = hasDraft ? (draft.name || "") : (remembered ? remembered.name : "");
        var email = hasDraft ? (draft.email || "") : (remembered ? remembered.email : "");
        var code = hasDraft ? (draft.code || "") : (remembered ? remembered.code : "");
        var rememberChecked = typeof draft.rememberMe === "boolean" ? draft.rememberMe : true;
        viewEl.innerHTML =
            '<p class="kicker">Client portal</p>' +
            "<h1>Welcome back.</h1>" +
            '<p class="lead">This companion is for active Altiora Wellness coaching clients. Enter the name, email, and access code Ben shared with you.</p>' +
            '<form class="card" id="gate-form">' +
            '<label for="name">Name</label>' +
            '<input id="name" name="name" type="text" autocomplete="name" required value="' + escapeHtml(name) + '">' +
            '<label for="email">Email</label>' +
            '<input id="email" name="email" type="email" autocomplete="email" required value="' + escapeHtml(email) + '">' +
            '<label for="code">Access code</label>' +
            '<input id="code" name="code" type="text" autocapitalize="characters" autocomplete="off" autocorrect="off" spellcheck="false" required value="' + escapeHtml(code) + '">' +
            '<label class="remember-row"><input type="checkbox" id="remember-me" name="rememberMe"' + (rememberChecked ? " checked" : "") + "> Remember me on this device</label>" +
            (state.error ? '<p class="error">' + escapeHtml(state.error) + "</p>" : "") +
            '<button class="btn" type="submit">Enter</button>' +
            '<p class="hint">Your reflections stay on this device. They are not sent to a server.</p>' +
            "</form>";
    }

    function renderOnboarding(profile) {
        var values = window.ALTIORA_VALUES || [];
        var selected = state.selectedValues;
        viewEl.innerHTML =
            '<p class="kicker">First, your values</p>' +
            "<h1>What do you want to stand on?</h1>" +
            '<p class="lead">Choose three to eight core values. These become the ground for your mornings. You can change them later.</p>' +
            '<div class="card">' +
            '<div class="values-grid">' +
            values.map(function (value) {
                var on = selected.indexOf(value) !== -1;
                return '<button class="chip' + (on ? " selected" : "") + '" type="button" data-value="' + escapeHtml(value) + '">' + escapeHtml(value) + "</button>";
            }).join("") +
            "</div>" +
            '<p class="hint">' + selected.length + " selected</p>" +
            (state.error ? '<p class="error">' + escapeHtml(state.error) + "</p>" : "") +
            '<button class="btn" type="button" data-action="save-values">Save values</button>' +
            "</div>";
    }

    function renderToday(profile) {
        var key = todayKey();
        var day = getDay(key);
        var morningDone = Boolean(day.morning && day.morning.complete);
        var middayDone = Boolean(day.midday && day.midday.complete);
        var eveningDone = Boolean(day.evening && day.evening.complete);
        var sleepDone = Boolean(day.sleep && day.sleep.complete);
        var suggested = suggestedFlow();

        var movesHtml = "";
        if (day.morning && day.morning.moves && day.morning.moves.length) {
            var savedAt = day.morning.movesSavedAt;
            var saveLabel = state.movesSaveFlash ? "Saved ✓" : "Save Today's Moves";
            movesHtml =
                '<div class="card">' +
                "<h2>Today’s moves</h2>" +
                day.morning.moves.map(function (move, index) {
                    return '<label class="move' + (move.done ? " done" : "") + '">' +
                        '<input type="checkbox" data-move="' + index + '"' + (move.done ? " checked" : "") + ">" +
                        "<span>" + escapeHtml(move.text) + "</span></label>";
                }).join("") +
                '<button class="btn' + (state.movesSaveFlash ? " saved" : "") + '" type="button" data-action="save-moves">' + saveLabel + "</button>" +
                (savedAt ? '<p class="save-status" role="status">Saved to History · ' + escapeHtml(formatClock(savedAt)) + "</p>" : "") +
                "</div>";
        }

        viewEl.innerHTML =
            '<p class="kicker">' + escapeHtml(formatLongDate(key)) + "</p>" +
            "<h1>" + greetingForHour() + ", " + escapeHtml(profile.name.split(" ")[0]) + ".</h1>" +
            '<p class="lead">A quiet place to return to what you chose.</p>' +
            '<div class="value-pills">' + profile.values.map(function (value) {
                return "<span>" + escapeHtml(value) + "</span>";
            }).join("") + "</div>" +
            '<div class="stack" style="margin-top:18px;">' +
            flowCard("morning", "Morning", morningDone ? "Direction set for today" : "Values, a Stoic line, and today’s direction", morningDone, suggested === "morning") +
            flowCard("midday", "Midday", middayDone ? "Awareness check saved" : "Where did your mind just go?", middayDone, suggested === "midday") +
            flowCard("evening", "Evening", eveningDone ? "Review saved" : "A short look back at the day", eveningDone, suggested === "evening") +
            flowCard("sleep", "Reflections Before Sleep", sleepDone ? "Bedtime reflection saved" : "Review this morning’s goals and journal before bed", sleepDone, suggested === "sleep") +
            "</div>" +
            movesHtml;
    }

    function flowCard(id, title, detail, done, suggested) {
        return '<button class="flow-card' + (done ? " done" : "") + '" type="button" data-flow="' + id + '">' +
            "<strong>" + title + (suggested && !done ? " · now" : "") + "</strong>" +
            "<small>" + detail + (done ? " · complete" : "") + "</small>" +
            "</button>";
    }

    function backToTodayButton() {
        return '<button class="btn secondary" type="button" data-nav="today">Back to Today</button>';
    }

    function renderMorning(profile) {
        var key = todayKey();
        var day = getDay(key);
        if (day.morning && day.morning.complete && state.morningStep === "greeting") {
            renderMorningSummary(day);
            return;
        }

        if (state.morningStep === "greeting") {
            viewEl.innerHTML =
                '<p class="kicker">Morning</p>' +
                "<h1>Are you ready to step into today aligned with these values?</h1>" +
                '<div class="value-pills">' + profile.values.map(function (value) {
                    return "<span>" + escapeHtml(value) + "</span>";
                }).join("") + "</div>" +
                '<div class="btn-row">' +
                '<button class="btn" type="button" data-action="morning-yes">Yes</button>' +
                '<button class="btn secondary" type="button" data-action="morning-not-yet">Not yet</button>' +
                "</div>" +
                backToTodayButton();
            return;
        }

        if (state.morningStep === "pause") {
            viewEl.innerHTML =
                '<p class="kicker">A pause</p>' +
                "<h1>Nothing needs to be forced.</h1>" +
                '<div class="card">' +
                "<p>Set both feet on the ground. Feel the next breath arrive and leave. You do not have to be ready in any particular way. When you are willing to take the next small step, continue.</p>" +
                "</div>" +
                '<button class="btn" type="button" data-action="continue-after-pause">Continue</button>' +
                backToTodayButton();
            return;
        }

        if (state.morningStep === "quote") {
            var quote = state.draft.quote;
            viewEl.innerHTML =
                '<p class="kicker">' + escapeHtml(quote.value) + "</p>" +
                "<h1>A line to carry.</h1>" +
                '<div class="card">' +
                '<p class="quote">“' + escapeHtml(quote.text) + "”</p>" +
                '<p class="quote-meta">' + escapeHtml(quote.author) + " · " + escapeHtml(quote.source) + "</p>" +
                "</div>" +
                '<button class="btn" type="button" data-action="after-quote">Continue</button>' +
                backToTodayButton();
            return;
        }

        if (state.morningStep === "dichotomy") {
            viewEl.innerHTML =
                '<p class="kicker">Dichotomy of control</p>' +
                "<h1>Three lines for today.</h1>" +
                '<form class="card" id="dichotomy-form">' +
                '<p class="line-label">Within my control</p>' +
                '<textarea name="control" required>' + escapeHtml(state.draft.control || "") + "</textarea>" +
                '<p class="line-label">Outside my control, to release</p>' +
                '<textarea name="release" required>' + escapeHtml(state.draft.release || "") + "</textarea>" +
                '<p class="line-label">Where I will place my focus</p>' +
                '<textarea name="focus" required>' + escapeHtml(state.draft.focus || "") + "</textarea>" +
                '<button class="btn" type="submit">Continue</button>' +
                "</form>" +
                backToTodayButton();
            return;
        }

        if (state.morningStep === "direction") {
            viewEl.innerHTML =
                '<p class="kicker">Direction</p>' +
                "<h1>What direction do you want today to head?</h1>" +
                '<div class="card">' +
                '<div class="choice-list">' +
                DIRECTIONS.map(function (item) {
                    var on = state.draft.direction === item;
                    return '<button class="choice' + (on ? " selected" : "") + '" type="button" data-direction="' + escapeHtml(item) + '">' + escapeHtml(item) + "</button>";
                }).join("") +
                "</div>" +
                '<label for="direction-text">Or write your own</label>' +
                '<input id="direction-text" type="text" value="' + escapeHtml(state.draft.directionCustom || "") + '">' +
                (state.error ? '<p class="error">' + escapeHtml(state.error) + "</p>" : "") +
                '<button class="btn" type="button" data-action="save-direction">Continue</button>' +
                "</div>" +
                backToTodayButton();
            return;
        }

        if (state.morningStep === "moves") {
            viewEl.innerHTML =
                '<p class="kicker">Concrete moves</p>' +
                "<h1>One or two things you will actually do.</h1>" +
                '<form class="card" id="moves-form">' +
                '<label for="move-1">First move</label>' +
                '<input id="move-1" name="move1" type="text" required value="' + escapeHtml(state.draft.move1 || "") + '">' +
                '<label for="move-2">Second move, if you want one</label>' +
                '<input id="move-2" name="move2" type="text" value="' + escapeHtml(state.draft.move2 || "") + '">' +
                '<button class="btn" type="submit">Save this morning</button>' +
                "</form>" +
                backToTodayButton();
        }
    }

    function renderMorningSummary(day) {
        var morning = day.morning;
        viewEl.innerHTML =
            '<p class="kicker">Morning</p>' +
            "<h1>Today already has a direction.</h1>" +
            '<div class="card">' +
            "<p><strong>Direction.</strong> " + escapeHtml(morning.direction) + "</p>" +
            "<p><strong>Focus.</strong> " + escapeHtml(morning.focus) + "</p>" +
            (morning.quote ? '<p class="quote" style="margin-top:14px;">“' + escapeHtml(morning.quote.text) + "”</p>" : "") +
            "</div>" +
            backToTodayButton();
    }

    function renderMidday() {
        var key = todayKey();
        var day = getDay(key);
        var morning = day.morning || {};
        viewEl.innerHTML =
            '<p class="kicker">Midday</p>' +
            "<h1>Where did your mind just go, and is that where you chose to send it?</h1>" +
            '<form class="card" id="midday-form">' +
            '<div class="choice-list">' +
            '<button class="choice' + (state.draft.mind === "chosen" ? " selected" : "") + '" type="button" data-mind="chosen">I chose this</button>' +
            '<button class="choice' + (state.draft.mind === "autopilot" ? " selected" : "") + '" type="button" data-mind="autopilot">Autopilot</button>' +
            "</div>" +
            '<label for="midday-note">A short reflection</label>' +
            '<textarea id="midday-note" name="note">' + escapeHtml(state.draft.note || "") + "</textarea>" +
            (state.error ? '<p class="error">' + escapeHtml(state.error) + "</p>" : "") +
            '<div class="reanchor">' +
            "<p><strong>Today’s direction.</strong> " + escapeHtml(morning.direction || "Not set yet.") + "</p>" +
            "<p><strong>Moves.</strong> " + escapeHtml(movesSummary(morning.moves)) + "</p>" +
            "</div>" +
            '<button class="btn" type="submit">Save this check</button>' +
            "</form>" +
            backToTodayButton();
    }

    function movesSummary(moves) {
        if (!moves || !moves.length) return "No moves set yet.";
        return moves.map(function (move) {
            return (move.done ? "✓ " : "") + move.text;
        }).join(" · ");
    }

    function renderEvening() {
        viewEl.innerHTML =
            '<p class="kicker">Evening</p>' +
            "<h1>A short review, in the old manner.</h1>" +
            '<form class="card" id="evening-form">' +
            '<label for="did-well">What you did well</label>' +
            '<textarea id="did-well" name="didWell" required>' + escapeHtml(state.draft.didWell || "") + "</textarea>" +
            '<label for="slipped">Where you slipped</label>' +
            '<textarea id="slipped" name="slipped" required>' + escapeHtml(state.draft.slipped || "") + "</textarea>" +
            '<label for="repeat">What you’d repeat</label>' +
            '<textarea id="repeat" name="repeat" required>' + escapeHtml(state.draft.repeat || "") + "</textarea>" +
            '<button class="btn" type="submit">Save this evening</button>' +
            "</form>" +
            backToTodayButton();
    }

    function morningGoalsLogged(morning) {
        if (!morning) return false;
        if (morning.direction) return true;
        return Boolean(morning.moves && morning.moves.length);
    }

    function captureSleepDraft() {
        var goalsNote = document.getElementById("sleep-goals-note");
        var journal = document.getElementById("sleep-journal");
        if (goalsNote) state.draft.goalsNote = goalsNote.value;
        if (journal) state.draft.journal = journal.value;
    }

    function renderSleep() {
        var key = todayKey();
        var day = getDay(key);
        var morning = day.morning || {};
        var sleep = day.sleep || {};
        var goalsNote = state.draft.goalsNote != null ? state.draft.goalsNote : (sleep.goalsNote || "");
        var journal = state.draft.journal != null ? state.draft.journal : (sleep.journal || "");
        var reviewHtml = "";

        if (morningGoalsLogged(morning)) {
            reviewHtml =
                (morning.direction ? "<p><strong>Direction.</strong> " + escapeHtml(morning.direction) + "</p>" : "") +
                (morning.moves && morning.moves.length
                    ? '<div class="sleep-moves">' + morning.moves.map(function (move, index) {
                        return '<label class="move' + (move.done ? " done" : "") + '">' +
                            '<input type="checkbox" data-move="' + index + '"' + (move.done ? " checked" : "") + ">" +
                            "<span>" + escapeHtml(move.text) + "</span></label>";
                    }).join("") + "</div>"
                    : "");
        } else {
            reviewHtml = '<p class="gentle-note">No morning goals were logged today — you can still reflect below.</p>';
        }

        viewEl.innerHTML =
            '<p class="kicker">Reflections Before Sleep</p>' +
            "<h1>Set down the day before you rest.</h1>" +
            '<form id="sleep-form">' +
            '<div class="card sleep-section">' +
            "<h2>Morning Goals &amp; Moves Review</h2>" +
            reviewHtml +
            '<label for="sleep-goals-note">How did you show up for your morning goals?</label>' +
            '<textarea id="sleep-goals-note" name="goalsNote">' + escapeHtml(goalsNote) + "</textarea>" +
            "</div>" +
            '<div class="card sleep-section">' +
            "<h2>Bedtime Journal</h2>" +
            '<label for="sleep-journal">Journal before sleep</label>' +
            '<textarea id="sleep-journal" class="sleep-journal" name="journal" placeholder="Reflect on the day — what stayed with you, what you’re grateful for, and what you’re ready to let go of tonight...">' + escapeHtml(journal) + "</textarea>" +
            '<button class="btn" type="submit">Save bedtime reflection</button>' +
            "</div>" +
            "</form>" +
            backToTodayButton();
    }

    function renderHistory() {
        var days = getDays();
        var keys = Object.keys(days).sort().reverse();
        var items = keys.filter(function (key) {
            var day = days[key];
            return (day.morning && day.morning.complete) || (day.midday && day.midday.complete) || (day.evening && day.evening.complete) || (day.sleep && day.sleep.complete);
        });

        viewEl.innerHTML =
            '<p class="kicker">Past days</p>' +
            "<h1>A quiet log for coaching.</h1>" +
            '<p class="lead">These notes stay on this device. Bring patterns, not perfection, to your sessions with Ben.</p>' +
            (items.length ? items.map(function (key) {
                var day = days[key];
                var bits = [];
                if (day.morning && day.morning.direction) bits.push(day.morning.direction);
                if (day.morning && day.morning.movesSavedAt) bits.push("Moves saved · " + formatClock(day.morning.movesSavedAt));
                if (day.evening && day.evening.complete) bits.push("Evening review saved");
                if (day.sleep && day.sleep.complete) bits.push("Bedtime reflection saved");
                return '<button class="history-item" type="button" data-history="' + key + '">' +
                    "<strong>" + escapeHtml(formatLongDate(key)) + "</strong>" +
                    "<span>" + escapeHtml(bits.join(" · ") || "Notes saved") + "</span>" +
                    "</button>";
            }).join("") : '<div class="card"><p>No days saved yet. Begin with this morning, or return this evening.</p></div>');
    }

    function renderHistoryDetail() {
        var day = getDay(state.historyDate);
        var morning = day.morning || {};
        var midday = day.midday || {};
        var evening = day.evening || {};
        var sleep = day.sleep || {};
        viewEl.innerHTML =
            '<p class="kicker">Past day</p>' +
            "<h1>" + escapeHtml(formatLongDate(state.historyDate)) + "</h1>" +
            '<div class="card history-detail">' +
            (morning.complete ? "<p><strong>Direction.</strong> " + escapeHtml(morning.direction) + "</p>" : "") +
            (morning.control ? "<p><strong>Within my control.</strong> " + escapeHtml(morning.control) + "</p>" : "") +
            (morning.release ? "<p><strong>To release.</strong> " + escapeHtml(morning.release) + "</p>" : "") +
            (morning.focus ? "<p><strong>Focus.</strong> " + escapeHtml(morning.focus) + "</p>" : "") +
            (morning.moves ? "<p><strong>Moves.</strong> " + escapeHtml(movesSummary(morning.moves)) + (morning.movesSavedAt ? " · Saved " + escapeHtml(formatClock(morning.movesSavedAt)) : "") + "</p>" : "") +
            (morning.quote ? "<p><strong>Quote.</strong> “" + escapeHtml(morning.quote.text) + "” — " + escapeHtml(morning.quote.author) + "</p>" : "") +
            (midday.complete ? "<p><strong>Midday.</strong> " + escapeHtml(midday.mind === "chosen" ? "Chosen" : "Autopilot") + (midday.note ? " — " + escapeHtml(midday.note) : "") + "</p>" : "") +
            (evening.complete ? "<p><strong>Did well.</strong> " + escapeHtml(evening.didWell) + "</p><p><strong>Slipped.</strong> " + escapeHtml(evening.slipped) + "</p><p><strong>Repeat.</strong> " + escapeHtml(evening.repeat) + "</p>" : "") +
            (sleep.complete ? "<p><strong>Reflections Before Sleep.</strong> Bedtime reflection saved" + (sleep.savedAt ? " · " + escapeHtml(formatClock(sleep.savedAt)) : "") + "</p>" +
                (sleep.goalsNote ? "<p class=\"history-note\"><strong>Morning goals.</strong> " + escapeHtml(sleep.goalsNote) + "</p>" : "") +
                (sleep.journal ? "<p class=\"history-note\"><strong>Journal before sleep.</strong> " + escapeHtml(sleep.journal) + "</p>" : "") : "") +
            "</div>" +
            '<button class="btn secondary" type="button" data-nav="history">Back to history</button>';
    }

    function renderValues(profile) {
        var values = window.ALTIORA_VALUES || [];
        if (!state.selectedValues.length) {
            state.selectedValues = profile.values.slice();
        }
        viewEl.innerHTML =
            '<p class="kicker">Your values</p>' +
            "<h1>The ground you chose.</h1>" +
            '<p class="lead">Update these whenever the work asks for a different emphasis. Three to eight is enough.</p>' +
            '<div class="card">' +
            '<div class="values-grid">' +
            values.map(function (value) {
                var on = state.selectedValues.indexOf(value) !== -1;
                return '<button class="chip' + (on ? " selected" : "") + '" type="button" data-value="' + escapeHtml(value) + '">' + escapeHtml(value) + "</button>";
            }).join("") +
            "</div>" +
            '<p class="hint">' + state.selectedValues.length + " selected</p>" +
            (state.error ? '<p class="error">' + escapeHtml(state.error) + "</p>" : "") +
            '<button class="btn" type="button" data-action="save-values">Save values</button>' +
            "</div>" +
            '<p class="manage-sub"><a href="https://billing.stripe.com/p/login/28E28rcb18C26vTcNd3Nm00" target="_blank" rel="noopener noreferrer">Manage Subscription</a></p>';
    }

    function render() {
        var session = requireAuth();
        var profile = session ? getProfile() : null;
        renderTopActions(session);
        renderNav(session, profile);

        if (!session) {
            renderGate();
            return;
        }

        if (!profile.onboarded && state.screen !== "onboarding") {
            state.screen = "onboarding";
            state.selectedValues = profile.values.slice();
        }

        if (state.screen === "onboarding") renderOnboarding(profile);
        else if (state.screen === "today") renderToday(profile);
        else if (state.screen === "morning") renderMorning(profile);
        else if (state.screen === "midday") renderMidday();
        else if (state.screen === "evening") renderEvening();
        else if (state.screen === "sleep") renderSleep();
        else if (state.screen === "history") renderHistory();
        else if (state.screen === "history-detail") renderHistoryDetail();
        else if (state.screen === "values") renderValues(profile);
        else renderToday(profile);
    }

    function toggleValue(value) {
        var index = state.selectedValues.indexOf(value);
        if (index === -1) {
            if (state.selectedValues.length >= MAX_VALUES) {
                state.error = "Eight values is enough to carry. Remove one if you want to add another.";
            } else {
                state.selectedValues.push(value);
                state.error = "";
            }
        } else {
            state.selectedValues.splice(index, 1);
            state.error = "";
        }
        render();
    }

    function saveValues() {
        if (state.selectedValues.length < MIN_VALUES) {
            state.error = "Choose at least three values.";
            render();
            return;
        }
        var profile = getProfile();
        profile.values = state.selectedValues.slice();
        profile.onboarded = true;
        saveProfile(profile);
        state.selectedValues = [];
        setScreen("today");
    }

    function saveTodayMoves() {
        var key = todayKey();
        var day = getDay(key);
        if (!day.morning || !day.morning.moves || !day.morning.moves.length) return;

        var inputs = viewEl.querySelectorAll("[data-move]");
        Array.prototype.forEach.call(inputs, function (input) {
            var index = Number(input.getAttribute("data-move"));
            if (day.morning.moves[index]) {
                day.morning.moves[index].done = Boolean(input.checked);
            }
        });

        day.morning.movesSavedAt = Date.now();
        saveDay(key, day);
        state.movesSaveFlash = true;
        render();

        window.clearTimeout(movesSaveFlashTimer);
        movesSaveFlashTimer = window.setTimeout(function () {
            state.movesSaveFlash = false;
            if (state.screen === "today") render();
        }, 1800);
    }

    document.addEventListener("submit", function (event) {
        var form = event.target;
        if (form.id === "gate-form") {
            event.preventDefault();
            var name = form.name.value.trim();
            var email = form.email.value.trim();
            var code = form.code.value.trim();
            var rememberMe = Boolean(form.rememberMe && form.rememberMe.checked);
            var client = findClient(email, code);
            if (!client) {
                state.draft = { name: name, email: email, code: code, rememberMe: rememberMe };
                state.error = "Those details do not match an active client invite. Check with Ben if you need a new code.";
                render();
                return;
            }
            if (rememberMe) {
                saveRememberedCredentials({ name: name, email: email, code: code });
            } else {
                clearRememberedCredentials();
            }
            setSession({
                name: name || client.name,
                email: client.email,
                code: client.code
            });
            state.draft = {};
            state.error = "";
            var profile = getProfile();
            if (!profile.email) {
                profile = { name: name || client.name, email: client.email, values: [], onboarded: false };
            }
            profile.name = name || client.name;
            profile.email = client.email;
            saveProfile(profile);
            state.screen = profile.onboarded ? "today" : "onboarding";
            state.selectedValues = profile.values.slice();
            render();
            return;
        }

        if (form.id === "dichotomy-form") {
            event.preventDefault();
            state.draft.control = form.control.value.trim();
            state.draft.release = form.release.value.trim();
            state.draft.focus = form.focus.value.trim();
            state.morningStep = "direction";
            render();
            return;
        }

        if (form.id === "moves-form") {
            event.preventDefault();
            var moves = [{ text: form.move1.value.trim(), done: false }];
            if (form.move2.value.trim()) {
                moves.push({ text: form.move2.value.trim(), done: false });
            }
            var key = todayKey();
            var day = getDay(key);
            day.morning = {
                complete: true,
                ready: state.draft.ready,
                quote: state.draft.quote || null,
                control: state.draft.control,
                release: state.draft.release,
                focus: state.draft.focus,
                direction: state.draft.direction,
                moves: moves
            };
            saveDay(key, day);
            state.draft = {};
            state.morningStep = "greeting";
            setScreen("today");
            return;
        }

        if (form.id === "midday-form") {
            event.preventDefault();
            if (!state.draft.mind) {
                state.error = "Choose whether this was chosen or autopilot.";
                state.draft.note = form.note.value;
                render();
                return;
            }
            var middayKey = todayKey();
            var middayDay = getDay(middayKey);
            middayDay.midday = {
                complete: true,
                mind: state.draft.mind,
                note: form.note.value.trim()
            };
            saveDay(middayKey, middayDay);
            state.draft = {};
            setScreen("today");
            return;
        }

        if (form.id === "evening-form") {
            event.preventDefault();
            var eveningKey = todayKey();
            var eveningDay = getDay(eveningKey);
            eveningDay.evening = {
                complete: true,
                didWell: form.didWell.value.trim(),
                slipped: form.slipped.value.trim(),
                repeat: form.repeat.value.trim()
            };
            saveDay(eveningKey, eveningDay);
            state.draft = {};
            setScreen("today");
            return;
        }

        if (form.id === "sleep-form") {
            event.preventDefault();
            var sleepKey = todayKey();
            var sleepDay = getDay(sleepKey);
            var sleepMoves = form.querySelectorAll("[data-move]");
            Array.prototype.forEach.call(sleepMoves, function (input) {
                var index = Number(input.getAttribute("data-move"));
                if (sleepDay.morning && sleepDay.morning.moves && sleepDay.morning.moves[index]) {
                    sleepDay.morning.moves[index].done = Boolean(input.checked);
                }
            });
            sleepDay.sleep = {
                complete: true,
                savedAt: Date.now(),
                goalsNote: form.goalsNote.value.trim(),
                journal: form.journal.value.trim()
            };
            saveDay(sleepKey, sleepDay);
            state.draft = {};
            setScreen("today");
        }
    });

    document.addEventListener("click", function (event) {
        var brand = event.target.closest(".brand");
        if (brand) {
            event.preventDefault();
            goToTodayFromBrand();
            return;
        }

        var target = event.target.closest("[data-action], [data-value], [data-flow], [data-nav], [data-direction], [data-mind], [data-history], [data-move]");
        if (!target) return;

        if (target.hasAttribute("data-value")) {
            toggleValue(target.getAttribute("data-value"));
            return;
        }

        if (target.hasAttribute("data-action")) {
            var action = target.getAttribute("data-action");
            if (action === "sign-out") {
                clearSession();
                state.screen = "gate";
                state.draft = {};
                render();
            } else if (action === "save-values") {
                saveValues();
            } else if (action === "save-moves") {
                saveTodayMoves();
            } else if (action === "morning-yes") {
                var profile = getProfile();
                state.draft.ready = "yes";
                state.draft.quote = pickQuote(profile.values);
                state.morningStep = "quote";
                render();
            } else if (action === "morning-not-yet") {
                state.draft.ready = "not-yet";
                state.draft.quote = null;
                state.morningStep = "pause";
                render();
            } else if (action === "continue-after-pause" || action === "after-quote") {
                state.morningStep = "dichotomy";
                render();
            } else if (action === "save-direction") {
                var custom = document.getElementById("direction-text").value.trim();
                var direction = custom || state.draft.direction;
                if (!direction) {
                    state.error = "Choose a direction, or write your own.";
                    state.draft.directionCustom = custom;
                    render();
                    return;
                }
                state.draft.direction = direction;
                state.draft.directionCustom = custom;
                state.morningStep = "moves";
                render();
            }
            return;
        }

        if (target.hasAttribute("data-flow")) {
            var flow = target.getAttribute("data-flow");
            state.draft = {};
            if (flow === "morning") {
                var existing = getDay(todayKey()).morning;
                state.morningStep = existing && existing.complete ? "greeting" : "greeting";
            }
            if (flow === "sleep") {
                var existingSleep = getDay(todayKey()).sleep;
                if (existingSleep && existingSleep.complete) {
                    state.draft.goalsNote = existingSleep.goalsNote || "";
                    state.draft.journal = existingSleep.journal || "";
                }
            }
            setScreen(flow);
            return;
        }

        if (target.hasAttribute("data-nav")) {
            var nav = target.getAttribute("data-nav");
            if (nav === "values") state.selectedValues = [];
            setScreen(nav);
            return;
        }

        if (target.hasAttribute("data-direction")) {
            state.draft.direction = target.getAttribute("data-direction");
            state.draft.directionCustom = "";
            render();
            return;
        }

        if (target.hasAttribute("data-mind")) {
            state.draft.mind = target.getAttribute("data-mind");
            var note = document.getElementById("midday-note");
            if (note) state.draft.note = note.value;
            render();
            return;
        }

        if (target.hasAttribute("data-history")) {
            state.historyDate = target.getAttribute("data-history");
            setScreen("history-detail");
        }
    });

    document.addEventListener("change", function (event) {
        var input = event.target;
        if (input.id === "remember-me") {
            if (!input.checked) {
                clearRememberedCredentials();
            }
            return;
        }
        if (!input.matches("[data-move]")) return;
        if (state.screen === "sleep") captureSleepDraft();
        var key = todayKey();
        var day = getDay(key);
        if (!day.morning || !day.morning.moves) return;
        var index = Number(input.getAttribute("data-move"));
        day.morning.moves[index].done = input.checked;
        saveDay(key, day);
        render();
    });

    if ("serviceWorker" in navigator) {
        window.addEventListener("load", function () {
            navigator.serviceWorker.register("sw.js?v=9", { scope: "./" }).catch(function () {});
        });
    }

    var session = getSession();
    if (session && findClient(session.email, session.code)) {
        var profile = getProfile();
        state.screen = profile && profile.onboarded ? "today" : "onboarding";
    }
    render();
})();
