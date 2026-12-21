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
    var DICTATION_HINT = "Type or tap the mic to speak";
    var MOOD_LEVELS = [
        { value: 1, label: "Heavy" },
        { value: 2, label: "Low" },
        { value: 3, label: "Steady" },
        { value: 4, label: "Good" },
        { value: 5, label: "Bright" }
    ];
    var ENERGY_LEVELS = [
        { value: 1, label: "Drained" },
        { value: 2, label: "Low" },
        { value: 3, label: "Steady" },
        { value: 4, label: "Good" },
        { value: 5, label: "Strong" }
    ];
    var MORNING_CHIPS = {
        control: ["My next action", "How I speak", "Where I put my attention", "Keeping one promise"],
        release: ["Other people’s reactions", "The outcome", "Yesterday", "What I cannot change"],
        focus: ["One small move", "Being present", "Keeping my word", "Rest when I need it"]
    };
    var EVENING_CHIPS = {
        didWell: ["I paused", "I kept my word", "I asked for help", "I showed up"],
        slipped: ["Rushed", "Avoided", "Reacted", "Skipped a move", "Low energy"],
        repeat: ["The pause", "The honest conversation", "The small move", "Going to bed on time"]
    };
    var MOVE_SUGGESTIONS = {
        "Calm & Steady": [
            "Take three slow breaths before the next conversation",
            "Step away from the screen for five minutes",
            "Keep one promise to yourself today",
            "Leave ten minutes unscheduled"
        ],
        "Focused & Disciplined": [
            "Finish the one task you’ve been putting off",
            "Put the phone in another room for 25 minutes",
            "Write the next action before you start",
            "Close one open loop"
        ],
        "Present with Family": [
            "Put the phone down at the table",
            "Ask one real question and listen",
            "Share one undistracted moment",
            "Be home in the way you promised"
        ],
        "Honest & Direct": [
            "Say the true thing kindly",
            "Name what you need",
            "Correct one small avoidance",
            "Send the message you’ve delayed"
        ],
        "Rest & Recovery": [
            "Go to bed 30 minutes earlier",
            "Take a short walk without the phone",
            "Drink water before coffee",
            "Cancel one non-essential task"
        ],
        "Courageous Action": [
            "Make the call you’ve delayed",
            "Start the hard conversation",
            "Take the first small step on the thing you fear",
            "Ask for the help you need"
        ]
    };
    var DEFAULT_MOVE_SUGGESTIONS = [
        "Take one small next step",
        "Pause before the next reply",
        "Drink a glass of water",
        "Step outside for two minutes"
    ];
    var GROUNDING_MOVES = [
        "Drink a glass of water",
        "Step outside for 2 minutes",
        "Text someone steady"
    ];
    var BREATH_PHASES = [
        { name: "Inhale", seconds: 4, scale: 1.18 },
        { name: "Hold", seconds: 4, scale: 1.18 },
        { name: "Exhale", seconds: 6, scale: 0.82 }
    ];
    var BREATH_TOTAL_MS = 60 * 1000;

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
        movesSaveFlash: false,
        resetTimer: {
            running: false,
            elapsedMs: 0,
            startedAt: null,
            complete: false
        },
        resetGrounding: ""
    };

    var movesSaveFlashTimer = null;
    var resetTimerInterval = null;

    function todayKey(date) {
        var d = date || new Date();
        var month = String(d.getMonth() + 1).padStart(2, "0");
        var day = String(d.getDate()).padStart(2, "0");
        return d.getFullYear() + "-" + month + "-" + day;
    }

    function shiftDateKey(key, days) {
        var parts = key.split("-");
        var d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
        d.setDate(d.getDate() + days);
        return todayKey(d);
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

    function draftsKey(email) {
        return "altiora.companion.drafts." + normalize(email);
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

    function getDraftStore() {
        var session = getSession();
        if (!session) return { date: todayKey() };
        var store = readJson(draftsKey(session.email), { date: todayKey() });
        if (!store || store.date !== todayKey()) {
            return { date: todayKey() };
        }
        return store;
    }

    function saveDraftStore(store) {
        var session = getSession();
        if (!session) return;
        store.date = todayKey();
        writeJson(draftsKey(session.email), store);
    }

    function persistFlowDraft(flow, payload) {
        var store = getDraftStore();
        store[flow] = payload;
        saveDraftStore(store);
    }

    function clearFlowDraft(flow) {
        var store = getDraftStore();
        delete store[flow];
        saveDraftStore(store);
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
        if (state.screen === "reset" && screen !== "reset") {
            stopResetTimer(false);
        }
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

    function persistCurrentDraft() {
        captureVisibleDraft();
        if (state.screen === "morning" && !(getDay(todayKey()).morning && getDay(todayKey()).morning.complete)) {
            persistFlowDraft("morning", morningDraftPayload());
        } else if (state.screen === "evening") {
            persistFlowDraft("evening", eveningDraftPayload());
        } else if (state.screen === "midday") {
            persistFlowDraft("midday", {
                mind: state.draft.mind || "",
                note: state.draft.note || ""
            });
        } else if (state.screen === "sleep") {
            persistFlowDraft("sleep", {
                goalsNote: state.draft.goalsNote || "",
                journal: state.draft.journal || ""
            });
        }
    }

    function goToTodayFromBrand() {
        if (!canOpenToday()) return;
        persistCurrentDraft();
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
        var show = Boolean(session && profile && profile.onboarded && ["today", "history", "values", "history-detail", "reset"].indexOf(state.screen) !== -1);
        navEl.classList.toggle("visible", show);
        Array.prototype.forEach.call(navEl.querySelectorAll(".nav-item"), function (btn) {
            var target = btn.getAttribute("data-nav");
            var active = state.screen === target || (state.screen === "history-detail" && target === "history") || (state.screen === "reset" && target === "today");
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

    function dayHasCheckIn(day) {
        if (!day) return false;
        return Boolean(
            (day.morning && day.morning.complete) ||
            (day.midday && day.midday.complete) ||
            (day.evening && day.evening.complete) ||
            (day.sleep && day.sleep.complete)
        );
    }

    function momentumCount() {
        var days = getDays();
        var key = todayKey();
        var count = 0;
        for (var i = 0; i < 7; i += 1) {
            if (dayHasCheckIn(days[shiftDateKey(key, -i)])) count += 1;
        }
        return count;
    }

    function momentumLine() {
        var count = momentumCount();
        if (count === 0) {
            return "Today is a good day to begin. Showing up once is enough.";
        }
        if (count === 1) {
            return "You showed up 1 of the last 7 days.";
        }
        return "You showed up " + count + " of the last 7 days.";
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
            '<p class="momentum">' + escapeHtml(momentumLine()) + "</p>" +
            '<div class="value-pills">' + profile.values.map(function (value) {
                return "<span>" + escapeHtml(value) + "</span>";
            }).join("") + "</div>" +
            '<button class="reset-card" type="button" data-action="open-reset">' +
            "<strong>Reset</strong>" +
            "<small>A one-minute pause for a hard moment, urge, or stress.</small>" +
            "</button>" +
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

    function moodEnergyHtml(scope) {
        return '<div class="mood-energy">' +
            '<p class="line-label">Mood</p>' +
            '<div class="pill-row" role="group" aria-label="Mood">' +
            MOOD_LEVELS.map(function (level) {
                var on = Number(state.draft.mood) === level.value;
                return '<button class="pill' + (on ? " selected" : "") + '" type="button" data-mood="' + level.value + '" data-scope="' + scope + '">' +
                    "<span>" + level.value + "</span><small>" + escapeHtml(level.label) + "</small></button>";
            }).join("") +
            "</div>" +
            '<p class="line-label">Energy</p>' +
            '<div class="pill-row" role="group" aria-label="Energy">' +
            ENERGY_LEVELS.map(function (level) {
                var on = Number(state.draft.energy) === level.value;
                return '<button class="pill' + (on ? " selected" : "") + '" type="button" data-energy="' + level.value + '" data-scope="' + scope + '">' +
                    "<span>" + level.value + "</span><small>" + escapeHtml(level.label) + "</small></button>";
            }).join("") +
            "</div>" +
            '<p class="hint">One tap is enough. You can skip this if you prefer.</p>' +
            "</div>";
    }

    function starterChipsHtml(field, chips, multi) {
        var current = String(state.draft[field] || "");
        return '<div class="starter-chips" data-chip-field="' + escapeHtml(field) + '">' +
            chips.map(function (chip) {
                var on = multi ? current.indexOf(chip) !== -1 : current === chip;
                return '<button class="chip starter' + (on ? " selected" : "") + '" type="button" data-chip="' + escapeHtml(chip) + '" data-chip-field="' + escapeHtml(field) + '"' + (multi ? ' data-chip-multi="1"' : "") + ">" + escapeHtml(chip) + "</button>";
            }).join("") +
            "</div>";
    }

    function optionalNoteField(id, name, value) {
        return '<textarea id="' + id + '" name="' + name + '" placeholder="' + DICTATION_HINT + '">' + escapeHtml(value || "") + "</textarea>";
    }

    function levelLabel(levels, value) {
        var match = levels.filter(function (level) { return level.value === Number(value); })[0];
        return match ? match.label : "";
    }

    function moodEnergySummary(entry) {
        if (!entry) return "";
        var bits = [];
        if (entry.mood) bits.push("Mood: " + levelLabel(MOOD_LEVELS, entry.mood));
        if (entry.energy) bits.push("Energy: " + levelLabel(ENERGY_LEVELS, entry.energy));
        return bits.join(" · ");
    }

    function ensureTodayQuote(profile) {
        var key = todayKey();
        var day = getDay(key);
        if (day.morning && day.morning.quote) return day.morning.quote;
        if (day.todayQuote) return day.todayQuote;
        if (state.draft.quote) return state.draft.quote;
        var quote = pickQuote(profile.values);
        day.todayQuote = quote;
        saveDay(key, day);
        return quote;
    }

    function morningDraftPayload() {
        return {
            step: state.morningStep,
            ready: state.draft.ready || "",
            quote: state.draft.quote || null,
            mood: state.draft.mood || "",
            energy: state.draft.energy || "",
            control: state.draft.control || "",
            release: state.draft.release || "",
            focus: state.draft.focus || "",
            direction: state.draft.direction || "",
            directionCustom: state.draft.directionCustom || "",
            move1: state.draft.move1 || "",
            move2: state.draft.move2 || ""
        };
    }

    function eveningDraftPayload() {
        return {
            mood: state.draft.mood || "",
            energy: state.draft.energy || "",
            didWell: state.draft.didWell || "",
            slipped: state.draft.slipped || "",
            repeat: state.draft.repeat || "",
            helpNext: state.draft.helpNext || ""
        };
    }

    function restoreMorningDraft() {
        var stored = getDraftStore().morning;
        if (stored) {
            state.draft = stored;
            state.morningStep = stored.step || "greeting";
        } else {
            state.draft = {};
            state.morningStep = "greeting";
        }
    }

    function restoreEveningDraft() {
        var stored = getDraftStore().evening;
        var evening = getDay(todayKey()).evening || {};
        if (stored) {
            state.draft = stored;
            return;
        }
        if (evening.complete) {
            state.draft = {
                mood: evening.mood || "",
                energy: evening.energy || "",
                didWell: evening.didWell || "",
                slipped: evening.slipped || "",
                repeat: evening.repeat || "",
                helpNext: evening.helpNext || ""
            };
            return;
        }
        state.draft = {};
    }

    function captureVisibleDraft() {
        var control = document.querySelector('#dichotomy-form [name="control"]');
        var release = document.querySelector('#dichotomy-form [name="release"]');
        var focus = document.querySelector('#dichotomy-form [name="focus"]');
        var directionText = document.getElementById("direction-text");
        var move1 = document.getElementById("move-1");
        var move2 = document.getElementById("move-2");
        var middayNote = document.getElementById("midday-note");
        var didWell = document.getElementById("did-well");
        var slipped = document.getElementById("slipped");
        var repeat = document.getElementById("repeat");
        var helpNext = document.getElementById("help-next");
        var goalsNote = document.getElementById("sleep-goals-note");
        var journal = document.getElementById("sleep-journal");

        if (control) state.draft.control = control.value;
        if (release) state.draft.release = release.value;
        if (focus) state.draft.focus = focus.value;
        if (directionText) state.draft.directionCustom = directionText.value;
        if (move1) state.draft.move1 = move1.value;
        if (move2) state.draft.move2 = move2.value;
        if (middayNote) state.draft.note = middayNote.value;
        if (didWell) state.draft.didWell = didWell.value;
        if (slipped) state.draft.slipped = slipped.value;
        if (repeat) state.draft.repeat = repeat.value;
        if (helpNext) state.draft.helpNext = helpNext.value;
        if (goalsNote) state.draft.goalsNote = goalsNote.value;
        if (journal) state.draft.journal = journal.value;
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
                '<div class="card">' +
                "<h2>Mood &amp; energy</h2>" +
                moodEnergyHtml("morning") +
                "</div>" +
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
                '<p class="lead">Tap a starter, write a note, or leave a line blank. Any of those is enough.</p>' +
                '<form class="card" id="dichotomy-form">' +
                '<p class="line-label">Within my control</p>' +
                starterChipsHtml("control", MORNING_CHIPS.control, false) +
                optionalNoteField("control", "control", state.draft.control) +
                '<p class="line-label">Outside my control, to release</p>' +
                starterChipsHtml("release", MORNING_CHIPS.release, false) +
                optionalNoteField("release", "release", state.draft.release) +
                '<p class="line-label">Where I will place my focus</p>' +
                starterChipsHtml("focus", MORNING_CHIPS.focus, false) +
                optionalNoteField("focus", "focus", state.draft.focus) +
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
                '<input id="direction-text" type="text" placeholder="' + DICTATION_HINT + '" value="' + escapeHtml(state.draft.directionCustom || "") + '">' +
                (state.error ? '<p class="error">' + escapeHtml(state.error) + "</p>" : "") +
                '<button class="btn" type="button" data-action="save-direction">Continue</button>' +
                "</div>" +
                backToTodayButton();
            return;
        }

        if (state.morningStep === "moves") {
            var suggestions = MOVE_SUGGESTIONS[state.draft.direction] || DEFAULT_MOVE_SUGGESTIONS;
            viewEl.innerHTML =
                '<p class="kicker">Concrete moves</p>' +
                "<h1>One or two things you will actually do.</h1>" +
                '<form class="card" id="moves-form">' +
                "<h2>Today’s Moves</h2>" +
                '<p class="hint">Tap a suggestion, or write your own.</p>' +
                '<div class="starter-chips move-suggestions">' +
                suggestions.map(function (item) {
                    var on = state.draft.move1 === item || state.draft.move2 === item;
                    return '<button class="chip starter' + (on ? " selected" : "") + '" type="button" data-move-suggestion="' + escapeHtml(item) + '">' + escapeHtml(item) + "</button>";
                }).join("") +
                "</div>" +
                '<label for="move-1">First move</label>' +
                '<input id="move-1" name="move1" type="text" required placeholder="' + DICTATION_HINT + '" value="' + escapeHtml(state.draft.move1 || "") + '">' +
                '<label for="move-2">Second move, if you want one</label>' +
                '<input id="move-2" name="move2" type="text" placeholder="' + DICTATION_HINT + '" value="' + escapeHtml(state.draft.move2 || "") + '">' +
                '<button class="btn" type="submit">Save this morning</button>' +
                "</form>" +
                backToTodayButton();
        }
    }

    function renderMorningSummary(day) {
        var morning = day.morning;
        var moodLine = moodEnergySummary(morning);
        viewEl.innerHTML =
            '<p class="kicker">Morning</p>' +
            "<h1>Today already has a direction.</h1>" +
            '<div class="card">' +
            (moodLine ? "<p><strong>Mood &amp; energy.</strong> " + escapeHtml(moodLine) + "</p>" : "") +
            "<p><strong>Direction.</strong> " + escapeHtml(morning.direction) + "</p>" +
            (morning.focus ? "<p><strong>Focus.</strong> " + escapeHtml(morning.focus) + "</p>" : "") +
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
            '<textarea id="midday-note" name="note" placeholder="' + DICTATION_HINT + '">' + escapeHtml(state.draft.note || "") + "</textarea>" +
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
            '<p class="lead">Tap what fits, add a note if you want, or leave a line blank.</p>' +
            '<form class="card" id="evening-form">' +
            "<h2>Mood &amp; energy</h2>" +
            moodEnergyHtml("evening") +
            '<label for="did-well">What you did well</label>' +
            starterChipsHtml("didWell", EVENING_CHIPS.didWell, false) +
            optionalNoteField("did-well", "didWell", state.draft.didWell) +
            '<label for="slipped">Where it got hard</label>' +
            starterChipsHtml("slipped", EVENING_CHIPS.slipped, true) +
            optionalNoteField("slipped", "slipped", state.draft.slipped) +
            '<label for="help-next">What would help next time?</label>' +
            optionalNoteField("help-next", "helpNext", state.draft.helpNext) +
            '<label for="repeat">What you’d repeat</label>' +
            starterChipsHtml("repeat", EVENING_CHIPS.repeat, false) +
            optionalNoteField("repeat", "repeat", state.draft.repeat) +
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
            '<textarea id="sleep-goals-note" name="goalsNote" placeholder="' + DICTATION_HINT + '">' + escapeHtml(goalsNote) + "</textarea>" +
            "</div>" +
            '<div class="card sleep-section">' +
            "<h2>Bedtime Journal</h2>" +
            '<label for="sleep-journal">Journal before sleep</label>' +
            '<textarea id="sleep-journal" class="sleep-journal" name="journal" placeholder="Type or tap the mic to speak. Reflect on the day — what stayed with you, what you’re grateful for, and what you’re ready to let go of tonight...">' + escapeHtml(journal) + "</textarea>" +
            '<button class="btn" type="submit">Save bedtime reflection</button>' +
            "</div>" +
            "</form>" +
            backToTodayButton();
    }

    function firstUncheckedMove(morning) {
        if (!morning || !morning.moves) return null;
        for (var i = 0; i < morning.moves.length; i += 1) {
            if (!morning.moves[i].done) return morning.moves[i];
        }
        return null;
    }

    function breathPhaseAt(elapsedMs) {
        var cycleMs = 14 * 1000;
        var inCycle = elapsedMs % cycleMs;
        var cursor = 0;
        for (var i = 0; i < BREATH_PHASES.length; i += 1) {
            var span = BREATH_PHASES[i].seconds * 1000;
            if (inCycle < cursor + span) {
                return {
                    phase: BREATH_PHASES[i],
                    progress: (inCycle - cursor) / span
                };
            }
            cursor += span;
        }
        return { phase: BREATH_PHASES[0], progress: 0 };
    }

    function currentResetElapsed() {
        var timer = state.resetTimer;
        if (timer.running && timer.startedAt) {
            return Math.min(BREATH_TOTAL_MS, timer.elapsedMs + (Date.now() - timer.startedAt));
        }
        return Math.min(BREATH_TOTAL_MS, timer.elapsedMs);
    }

    function paintResetTimer() {
        var orb = document.getElementById("breath-orb");
        var phaseEl = document.getElementById("breath-phase");
        var remainEl = document.getElementById("breath-remaining");
        var statusEl = document.getElementById("breath-status");
        if (!orb || !phaseEl || !remainEl) return;

        var elapsed = currentResetElapsed();
        var remaining = Math.max(0, Math.ceil((BREATH_TOTAL_MS - elapsed) / 1000));
        var info = breathPhaseAt(elapsed);
        var scale = 1;
        if (state.resetTimer.running || elapsed > 0) {
            if (info.phase.name === "Inhale") {
                scale = 0.82 + (0.36 * info.progress);
            } else if (info.phase.name === "Hold") {
                scale = 1.18;
            } else {
                scale = 1.18 - (0.36 * info.progress);
            }
        }
        orb.style.transform = "scale(" + scale.toFixed(3) + ")";
        phaseEl.textContent = state.resetTimer.complete ? "Rest" : (state.resetTimer.running || elapsed > 0 ? info.phase.name : "Ready");
        remainEl.textContent = remaining + "s";
        if (statusEl) {
            statusEl.textContent = state.resetTimer.complete
                ? "That’s a full minute. Stay if you need to, or take the next small move."
                : "Inhale for 4, hold for 4, exhale for 6.";
        }
        if (elapsed >= BREATH_TOTAL_MS && state.resetTimer.running) {
            stopResetTimer(true);
        }
    }

    function startResetTicker() {
        window.clearInterval(resetTimerInterval);
        resetTimerInterval = window.setInterval(paintResetTimer, 80);
        paintResetTimer();
    }

    function stopResetTimer(complete) {
        var elapsed = currentResetElapsed();
        state.resetTimer.running = false;
        state.resetTimer.startedAt = null;
        state.resetTimer.elapsedMs = complete ? BREATH_TOTAL_MS : elapsed;
        state.resetTimer.complete = Boolean(complete) || elapsed >= BREATH_TOTAL_MS;
        window.clearInterval(resetTimerInterval);
        resetTimerInterval = null;
        if (state.screen === "reset") paintResetTimer();
    }

    function renderReset(profile) {
        var key = todayKey();
        var day = getDay(key);
        var morning = day.morning || {};
        var quote = (morning.quote || day.todayQuote || ensureTodayQuote(profile));
        var nextMove = firstUncheckedMove(morning);
        var remaining = Math.max(0, Math.ceil((BREATH_TOTAL_MS - currentResetElapsed()) / 1000));

        viewEl.innerHTML =
            '<p class="kicker">Reset</p>' +
            "<h1>One quiet minute.</h1>" +
            '<p class="lead">Nothing to solve yet. Breathe, remember the line, then take one small next move.</p>' +
            '<div class="card reset-flow">' +
            '<div class="breath-stage">' +
            '<div class="breath-orb" id="breath-orb" aria-hidden="true"></div>' +
            '<p class="breath-phase" id="breath-phase">' + (state.resetTimer.complete ? "Rest" : "Ready") + "</p>" +
            '<p class="breath-remaining" id="breath-remaining">' + remaining + "s</p>" +
            '<p class="hint" id="breath-status">Inhale for 4, hold for 4, exhale for 6.</p>' +
            "</div>" +
            '<div class="btn-row breath-controls">' +
            '<button class="btn" type="button" data-action="breath-start">' + (state.resetTimer.running ? "Running" : "Start") + "</button>" +
            '<button class="btn secondary" type="button" data-action="breath-pause">Pause</button>' +
            "</div>" +
            '<button class="btn secondary" type="button" data-action="breath-reset">Reset timer</button>' +
            "</div>" +
            '<div class="card">' +
            "<h2>Today’s Stoic line</h2>" +
            (quote ? '<p class="quote">“' + escapeHtml(quote.text) + "”</p>" +
                '<p class="quote-meta">' + escapeHtml(quote.author) + " · " + escapeHtml(quote.source) + "</p>"
                : "<p>A line will appear here once today’s practice begins.</p>") +
            "</div>" +
            '<div class="card">' +
            "<h2>Today’s direction</h2>" +
            "<p>" + escapeHtml(morning.direction || "If you have not chosen a direction yet, choose one small way to be steady for the next hour.") + "</p>" +
            "</div>" +
            '<div class="card">' +
            "<h2>One small next move</h2>" +
            (nextMove
                ? '<p class="next-move"><strong>From today’s moves.</strong> ' + escapeHtml(nextMove.text) + "</p>"
                : '<p class="gentle-note">No open move is waiting. Choose a two-minute grounding move below.</p>') +
            '<div class="starter-chips">' +
            GROUNDING_MOVES.map(function (item) {
                var on = state.resetGrounding === item;
                return '<button class="chip starter' + (on ? " selected" : "") + '" type="button" data-grounding="' + escapeHtml(item) + '">' + escapeHtml(item) + "</button>";
            }).join("") +
            "</div>" +
            (state.resetGrounding ? '<p class="save-status" role="status">Next: ' + escapeHtml(state.resetGrounding) + "</p>" : "") +
            "</div>" +
            backToTodayButton();

        if (state.resetTimer.running) startResetTicker();
        else paintResetTimer();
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
                var morningMood = moodEnergySummary(day.morning);
                if (morningMood) bits.push(morningMood);
                if (day.morning && day.morning.movesSavedAt) bits.push("Moves saved · " + formatClock(day.morning.movesSavedAt));
                if (day.evening && day.evening.complete) bits.push("Evening review saved");
                var eveningMood = moodEnergySummary(day.evening);
                if (eveningMood) bits.push("Evening " + eveningMood);
                if (day.sleep && day.sleep.complete) bits.push("Bedtime reflection saved");
                return '<button class="history-item" type="button" data-history="' + key + '">' +
                    "<strong>" + escapeHtml(formatLongDate(key)) + "</strong>" +
                    "<span>" + escapeHtml(bits.join(" · ") || "Notes saved") + "</span>" +
                    "</button>";
            }).join("") : '<div class="card"><p>No days saved yet. Begin with this morning, or return this evening.</p></div>');
    }

    function optionalHistoryLine(label, value) {
        if (!value) return "";
        return "<p><strong>" + label + ".</strong> " + escapeHtml(value) + "</p>";
    }

    function renderHistoryDetail() {
        var day = getDay(state.historyDate);
        var morning = day.morning || {};
        var midday = day.midday || {};
        var evening = day.evening || {};
        var sleep = day.sleep || {};
        var morningMood = moodEnergySummary(morning);
        var eveningMood = moodEnergySummary(evening);
        viewEl.innerHTML =
            '<p class="kicker">Past day</p>' +
            "<h1>" + escapeHtml(formatLongDate(state.historyDate)) + "</h1>" +
            '<div class="card history-detail">' +
            (morning.complete ? "<p><strong>Direction.</strong> " + escapeHtml(morning.direction) + "</p>" : "") +
            (morningMood ? "<p><strong>Morning mood &amp; energy.</strong> " + escapeHtml(morningMood) + "</p>" : "") +
            optionalHistoryLine("Within my control", morning.control) +
            optionalHistoryLine("To release", morning.release) +
            optionalHistoryLine("Focus", morning.focus) +
            (morning.moves ? "<p><strong>Moves.</strong> " + escapeHtml(movesSummary(morning.moves)) + (morning.movesSavedAt ? " · Saved " + escapeHtml(formatClock(morning.movesSavedAt)) : "") + "</p>" : "") +
            (morning.quote ? "<p><strong>Quote.</strong> “" + escapeHtml(morning.quote.text) + "” — " + escapeHtml(morning.quote.author) + "</p>" : "") +
            (midday.complete ? "<p><strong>Midday.</strong> " + escapeHtml(midday.mind === "chosen" ? "Chosen" : "Autopilot") + (midday.note ? " — " + escapeHtml(midday.note) : "") + "</p>" : "") +
            (evening.complete ? (eveningMood ? "<p><strong>Evening mood &amp; energy.</strong> " + escapeHtml(eveningMood) + "</p>" : "") +
                optionalHistoryLine("Did well", evening.didWell) +
                optionalHistoryLine("Where it got hard", evening.slipped) +
                optionalHistoryLine("What would help next time", evening.helpNext) +
                optionalHistoryLine("Repeat", evening.repeat) +
                (!evening.didWell && !evening.slipped && !evening.repeat && !evening.helpNext && !eveningMood ? "<p><strong>Evening.</strong> Review saved</p>" : "") : "") +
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
        else if (state.screen === "reset") renderReset(profile);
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

    function applyChip(field, chip, multi) {
        captureVisibleDraft();
        var current = String(state.draft[field] || "").trim();
        if (multi) {
            var parts = current ? current.split(/\s*,\s*/) : [];
            var index = parts.indexOf(chip);
            if (index === -1) parts.push(chip);
            else parts.splice(index, 1);
            state.draft[field] = parts.filter(Boolean).join(", ");
        } else if (current === chip) {
            state.draft[field] = "";
        } else {
            state.draft[field] = chip;
        }
        if (state.screen === "morning") persistFlowDraft("morning", morningDraftPayload());
        else if (state.screen === "evening") persistFlowDraft("evening", eveningDraftPayload());
        render();
    }

    function applyMoveSuggestion(text) {
        captureVisibleDraft();
        if (!state.draft.move1) state.draft.move1 = text;
        else if (state.draft.move1 === text) state.draft.move1 = state.draft.move2 || "";
        else if (!state.draft.move2) state.draft.move2 = text;
        else if (state.draft.move2 === text) state.draft.move2 = "";
        else state.draft.move2 = text;
        persistFlowDraft("morning", morningDraftPayload());
        render();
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
            persistFlowDraft("morning", morningDraftPayload());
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
                quote: state.draft.ready === "not-yet" ? null : (state.draft.quote || day.todayQuote || null),
                control: state.draft.control,
                release: state.draft.release,
                focus: state.draft.focus,
                direction: state.draft.direction,
                moves: moves,
                mood: state.draft.mood || "",
                energy: state.draft.energy || ""
            };
            saveDay(key, day);
            clearFlowDraft("morning");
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
                persistFlowDraft("midday", { mind: "", note: state.draft.note });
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
            clearFlowDraft("midday");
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
                repeat: form.repeat.value.trim(),
                helpNext: form.helpNext.value.trim(),
                mood: state.draft.mood || "",
                energy: state.draft.energy || ""
            };
            saveDay(eveningKey, eveningDay);
            clearFlowDraft("evening");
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
            clearFlowDraft("sleep");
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

        var target = event.target.closest("[data-action], [data-value], [data-flow], [data-nav], [data-direction], [data-mind], [data-history], [data-move], [data-mood], [data-energy], [data-chip], [data-move-suggestion], [data-grounding]");
        if (!target) return;

        if (target.hasAttribute("data-value")) {
            toggleValue(target.getAttribute("data-value"));
            return;
        }

        if (target.hasAttribute("data-mood") || target.hasAttribute("data-energy")) {
            captureVisibleDraft();
            if (target.hasAttribute("data-mood")) {
                state.draft.mood = Number(target.getAttribute("data-mood"));
            } else {
                state.draft.energy = Number(target.getAttribute("data-energy"));
            }
            persistCurrentDraft();
            render();
            return;
        }

        if (target.hasAttribute("data-chip")) {
            applyChip(target.getAttribute("data-chip-field"), target.getAttribute("data-chip"), target.getAttribute("data-chip-multi") === "1");
            return;
        }

        if (target.hasAttribute("data-move-suggestion")) {
            applyMoveSuggestion(target.getAttribute("data-move-suggestion"));
            return;
        }

        if (target.hasAttribute("data-grounding")) {
            var grounding = target.getAttribute("data-grounding");
            state.resetGrounding = state.resetGrounding === grounding ? "" : grounding;
            render();
            return;
        }

        if (target.hasAttribute("data-action")) {
            var action = target.getAttribute("data-action");
            if (action === "sign-out") {
                persistCurrentDraft();
                clearSession();
                state.screen = "gate";
                state.draft = {};
                render();
            } else if (action === "save-values") {
                saveValues();
            } else if (action === "save-moves") {
                saveTodayMoves();
            } else if (action === "open-reset") {
                state.resetGrounding = "";
                setScreen("reset");
            } else if (action === "breath-start") {
                if (state.resetTimer.complete) {
                    state.resetTimer.elapsedMs = 0;
                    state.resetTimer.complete = false;
                }
                if (!state.resetTimer.running) {
                    state.resetTimer.running = true;
                    state.resetTimer.startedAt = Date.now();
                    startResetTicker();
                    var startBtn = viewEl.querySelector('[data-action="breath-start"]');
                    if (startBtn) startBtn.textContent = "Running";
                }
            } else if (action === "breath-pause") {
                if (state.resetTimer.running) stopResetTimer(false);
                var pausedBtn = viewEl.querySelector('[data-action="breath-start"]');
                if (pausedBtn) pausedBtn.textContent = "Start";
            } else if (action === "breath-reset") {
                stopResetTimer(false);
                state.resetTimer.elapsedMs = 0;
                state.resetTimer.complete = false;
                render();
            } else if (action === "morning-yes") {
                var profile = getProfile();
                captureVisibleDraft();
                state.draft.ready = "yes";
                state.draft.quote = ensureTodayQuote(profile);
                state.morningStep = "quote";
                persistFlowDraft("morning", morningDraftPayload());
                render();
            } else if (action === "morning-not-yet") {
                captureVisibleDraft();
                state.draft.ready = "not-yet";
                state.draft.quote = null;
                state.morningStep = "pause";
                persistFlowDraft("morning", morningDraftPayload());
                render();
            } else if (action === "continue-after-pause" || action === "after-quote") {
                state.morningStep = "dichotomy";
                persistFlowDraft("morning", morningDraftPayload());
                render();
            } else if (action === "save-direction") {
                var custom = document.getElementById("direction-text").value.trim();
                var direction = custom || state.draft.direction;
                if (!direction) {
                    state.error = "Choose a direction, or write your own.";
                    state.draft.directionCustom = custom;
                    persistFlowDraft("morning", morningDraftPayload());
                    render();
                    return;
                }
                state.draft.direction = direction;
                state.draft.directionCustom = custom;
                state.morningStep = "moves";
                persistFlowDraft("morning", morningDraftPayload());
                render();
            }
            return;
        }

        if (target.hasAttribute("data-flow")) {
            persistCurrentDraft();
            var flow = target.getAttribute("data-flow");
            state.draft = {};
            if (flow === "morning") {
                var existing = getDay(todayKey()).morning;
                if (existing && existing.complete) {
                    state.morningStep = "greeting";
                } else {
                    restoreMorningDraft();
                }
            } else if (flow === "evening") {
                restoreEveningDraft();
            } else if (flow === "midday") {
                var middayDraft = getDraftStore().midday;
                var existingMidday = getDay(todayKey()).midday;
                state.draft = middayDraft || (existingMidday && existingMidday.complete ? { mind: existingMidday.mind, note: existingMidday.note || "" } : {});
            } else if (flow === "sleep") {
                var sleepDraft = getDraftStore().sleep;
                var existingSleep = getDay(todayKey()).sleep;
                if (sleepDraft) {
                    state.draft.goalsNote = sleepDraft.goalsNote || "";
                    state.draft.journal = sleepDraft.journal || "";
                } else if (existingSleep && existingSleep.complete) {
                    state.draft.goalsNote = existingSleep.goalsNote || "";
                    state.draft.journal = existingSleep.journal || "";
                }
            }
            setScreen(flow);
            return;
        }

        if (target.hasAttribute("data-nav")) {
            persistCurrentDraft();
            var nav = target.getAttribute("data-nav");
            if (nav === "values") state.selectedValues = [];
            if (nav === "today") state.draft = {};
            setScreen(nav);
            return;
        }

        if (target.hasAttribute("data-direction")) {
            captureVisibleDraft();
            state.draft.direction = target.getAttribute("data-direction");
            state.draft.directionCustom = "";
            persistFlowDraft("morning", morningDraftPayload());
            render();
            return;
        }

        if (target.hasAttribute("data-mind")) {
            state.draft.mind = target.getAttribute("data-mind");
            var note = document.getElementById("midday-note");
            if (note) state.draft.note = note.value;
            persistFlowDraft("midday", { mind: state.draft.mind, note: state.draft.note || "" });
            render();
            return;
        }

        if (target.hasAttribute("data-history")) {
            state.historyDate = target.getAttribute("data-history");
            setScreen("history-detail");
        }
    });

    document.addEventListener("input", function (event) {
        if (!event.target.matches("textarea, input[type='text']")) return;
        if (state.screen === "gate" || state.screen === "onboarding" || state.screen === "values") return;
        persistCurrentDraft();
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

    window.addEventListener("pagehide", persistCurrentDraft);
    window.addEventListener("beforeunload", persistCurrentDraft);

    if ("serviceWorker" in navigator) {
        window.addEventListener("load", function () {
            navigator.serviceWorker.register("sw.js?v=10", { scope: "./" }).catch(function () {});
        });
    }

    var session = getSession();
    if (session && findClient(session.email, session.code)) {
        var profile = getProfile();
        state.screen = profile && profile.onboarded ? "today" : "onboarding";
    }
    render();
})();
