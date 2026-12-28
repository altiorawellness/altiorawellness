(function () {
    "use strict";

    var SESSION_KEY = "altiora.companion.session";
    var REMEMBER_KEY = "altiora_companion_remembered_v1";
    var LAST_ACTIVE_DATE_KEY = "altiora.companion.lastActiveDate";
    var CIRCLE_CATEGORIES = ["Encouragement", "Quote", "Advice", "Suggestion"];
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
    var DICTATION_HINT = "";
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
    var BREATH_ROUNDS = 4;
    var BREATH_SCALE_MIN = 0.82;
    var BREATH_SCALE_MAX = 1.18;
    var BREATH_MODES = {
        settle: {
            id: "settle",
            label: "Settle",
            subtitle: "",
            cue: "Set both feet on the ground. Inhale for 4, hold for 4, exhale for 6. Let the next breath arrive and leave. Nothing needs to be solved in this minute.",
            phases: [
                { name: "Inhale", seconds: 4, from: 0.82, to: 1.18 },
                { name: "Hold", seconds: 4, from: 1.18, to: 1.18 },
                { name: "Exhale", seconds: 6, from: 1.18, to: 0.82 }
            ]
        },
        focus: {
            id: "focus",
            label: "Focus",
            subtitle: "",
            cue: "Set both feet on the ground. Inhale for 4, hold for 4, exhale for 4, hold for 4. Follow the circle and let the next breath arrive. Nothing needs to be solved in this minute.",
            phases: [
                { name: "Inhale", seconds: 4, from: 0.82, to: 1.18 },
                { name: "Hold", seconds: 4, from: 1.18, to: 1.18 },
                { name: "Exhale", seconds: 4, from: 1.18, to: 0.82 },
                { name: "Hold", seconds: 4, from: 0.82, to: 0.82 }
            ]
        }
    };

    var viewEl = document.getElementById("view");
    var navEl = document.getElementById("bottom-nav");
    var topActionsEl = document.getElementById("top-actions");

    var state = {
        screen: "gate",
        morningStep: "greeting",
        morningGoDeeper: false,
        selectedValues: [],
        error: "",
        historyDate: null,
        draft: {},
        movesSaveFlash: false,
        resetTimer: {
            running: false,
            elapsedMs: 0,
            startedAt: null,
            complete: false,
            mode: "settle"
        },
        resetGrounding: "",
        goalLevel: "monthly",
        goalEditId: null,
        goalDraft: { text: "", targetDate: "" },
        calYear: null,
        calMonth: null,
        selectedDate: null,
        planEditId: null,
        planDraft: { title: "", time: "", note: "" },
        listenId: null,
        dictateId: null,
        dictateNote: { fieldId: "", text: "" },
        copyFlash: false,
        downloadFlash: false,
        backupFlash: "",
        myWhyEditing: false,
        myWhyDraft: "",
        shareFlash: "",
        backupOpen: false,
        highlightHomeMessage: false,
        openDropdown: null,
        focusTimer: {
            open: false,
            durationMin: 15,
            phase: "idle",
            remainingMs: 15 * 60 * 1000,
            endsAt: null
        },
        focusNote: "",
        guidanceClip: null,
        guidanceUploadOpen: false,
        guidanceUploadTitle: "",
        guidanceUploadNote: "",
        guidanceUploadStatus: "",
        guidanceUploadBusy: false,
        guidanceUploadFileName: "",
        adminRecordMode: "",
        adminRecordTarget: "community",
        adminRecordPhase: "idle",
        adminRecordMs: 0,
        adminRecordError: "",
        adminPanel: "community",
        privateMessages: [],
        privateMessagesReady: false,
        sentPrivateMessages: [],
        sentPrivateReady: false,
        privateRecipientKey: "",
        privateTitle: "",
        privateBody: "",
        privateUploadFileName: "",
        privateUploadStatus: "",
        privateUploadBusy: false,
        circlePosts: [],
        circleReady: false,
        circleFilter: "All",
        circleCategory: "Encouragement",
        circleBody: "",
        circleStatus: "",
        circleBusy: false
    };
    var dropdownPanelScroll = 0;
    var dropdownJustOpened = false;

    var movesSaveFlashTimer = null;
    var resetTimerInterval = null;
    var lastBreathPhaseKey = "";
    var focusTimerInterval = null;
    var focusNoteTimer = null;
    var FOCUS_DURATIONS = [10, 15, 25];
    var DEFAULT_FOCUS_MIN = 15;
    var copyFlashTimer = null;
    var downloadFlashTimer = null;
    var backupFlashTimer = null;
    var shareFlashTimer = null;
    var dictateSession = {
        recognition: null,
        fieldId: null,
        baseText: "",
        wanted: false,
        applying: false,
        requestId: 0,
        pendingFieldId: null
    };
    var MIC_BLOCKED_MESSAGE = "Microphone access is blocked. Tap the tune/lock icon in your browser bar (or App info → Permissions → Microphone) to allow it, then tap the mic again.";
    var MIC_REQUESTING_MESSAGE = "Requesting microphone access…";
    var MIC_MISSING_MESSAGE = "No microphone was found. You can still type.";
    var MIC_FALLBACK_MESSAGE = "Could not access the microphone. You can still type, or tap the mic to try again.";
    var MIC_ICON = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><path fill="currentColor" d="M12 14.5a3.25 3.25 0 0 0 3.25-3.25V6.25a3.25 3.25 0 1 0-6.5 0v5A3.25 3.25 0 0 0 12 14.5zm5.25-3.25a5.25 5.25 0 0 1-10.5 0H5.25a6.75 6.75 0 0 0 6 6.71V21h1.5v-3.04a6.75 6.75 0 0 0 6-6.71h-1.5z"/></svg>';
    var STOP_ICON = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false"><rect x="7" y="7" width="10" height="10" rx="1.6" fill="currentColor"/></svg>';
    var cloudSyncTimer = null;
    var MAILTO_URL_LIMIT = 1800;
    var SHARE_EMAIL = "info@altiorawellness.ca";
    var MY_WHY_MAX = 400;
    var applyingRemote = false;
    var cloudSyncing = false;
    var pendingCloudSync = false;
    var GOAL_LEVELS = ["daily", "monthly", "yearly", "lifetime"];
    var GOAL_STARTERS = {
        daily: [
            "One small promise I can keep today",
            "Where I will place my attention",
            "One way to be present with someone"
        ],
        monthly: [
            "What would make this month feel well-lived?",
            "One relationship to tend this month",
            "One habit worth practising"
        ],
        yearly: [
            "What do I want this year to stand for?",
            "A skill or practice to grow",
            "A place or experience to meet with presence"
        ],
        lifetime: [
            "What do I want my life to stand for?",
            "How do I want to love the people closest to me?",
            "What work feels worth a lifetime?"
        ]
    };
    var WEEKLY_QUESTION = "What's one pattern from this week you want to carry forward—or shift—next week?";
    function currentBreathMode() {
        return BREATH_MODES[state.resetTimer.mode] || BREATH_MODES.settle;
    }

    function breathCue() {
        return currentBreathMode().cue;
    }

    function breathPatternHint() {
        return currentBreathMode().phases.map(function (phase) {
            return phase.name + " " + phase.seconds;
        }).join(" · ");
    }
    var GROUNDING_CUE = "If the minute is complete, choose one small grounding move: drink a glass of water, step outside for two minutes, or text someone steady.";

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

    function ordinalDay(day) {
        var value = Number(day) || 0;
        var mod100 = value % 100;
        if (mod100 >= 11 && mod100 <= 13) return value + "th";
        if (value % 10 === 1) return value + "st";
        if (value % 10 === 2) return value + "nd";
        if (value % 10 === 3) return value + "rd";
        return value + "th";
    }

    function formatHomeDate(date) {
        var d = date || new Date();
        var weekday = d.toLocaleDateString("en-CA", { weekday: "long" });
        var month = d.toLocaleDateString("en-CA", { month: "long" });
        return weekday + ", " + month + " " + ordinalDay(d.getDate());
    }

    function firstNameOf(name) {
        var cleaned = String(name || "").trim().replace(/\s+/g, " ");
        if (!cleaned) return "there";
        return cleaned.split(" ")[0];
    }

    function formatPostWhen(value) {
        var date = new Date(value);
        if (isNaN(date.getTime())) return "";
        return date.toLocaleString("en-CA", {
            month: "short",
            day: "numeric",
            hour: "numeric",
            minute: "2-digit"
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
        return "evening";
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

    function closeDropdown() {
        state.openDropdown = null;
        dropdownPanelScroll = 0;
    }

    function clickedInsideDropdown(event) {
        var path = typeof event.composedPath === "function" ? event.composedPath() : [];
        for (var i = 0; i < path.length; i += 1) {
            var node = path[i];
            if (node && node.getAttribute && node.getAttribute("data-dropdown")) return true;
        }
        return Boolean(event.target && event.target.closest && event.target.closest("[data-dropdown]"));
    }

    function dismissOpenDropdownDom() {
        if (!state.openDropdown) return;
        var root = document.querySelector(".dropdown.open");
        closeDropdown();
        if (!root) return;
        root.classList.remove("open");
        var menu = root.querySelector(".dropdown-menu");
        if (menu) menu.remove();
        var trigger = root.querySelector(".dropdown-trigger");
        if (!trigger) return;
        trigger.setAttribute("aria-expanded", "false");
        var chevron = trigger.querySelector(".dropdown-chevron");
        if (chevron) chevron.textContent = "▾";
    }

    function dropdownOptionLabel(options, value) {
        var match = (options || []).filter(function (opt) {
            return String(opt.value) === String(value);
        })[0];
        return match ? match.label : String(value || "");
    }

    function dropdownSummary(options, selected, multi, placeholder) {
        placeholder = placeholder || "Choose an option…";
        if (multi) {
            var picked = Array.isArray(selected) ? selected.filter(Boolean) : [];
            if (!picked.length) return placeholder;
            var labels = picked.map(function (value) {
                return dropdownOptionLabel(options, value);
            });
            if (labels.length <= 2) return labels.join(", ");
            return labels.length + " selected";
        }
        if (selected === "" || selected == null) return placeholder;
        return dropdownOptionLabel(options, selected) || placeholder;
    }

    function dropdownHtml(config) {
        var open = state.openDropdown === config.id;
        var options = config.options || [];
        var selectedValues = config.multi
            ? (Array.isArray(config.selected) ? config.selected.map(String) : [])
            : (config.selected === "" || config.selected == null ? [] : [String(config.selected)]);
        var triggerText = dropdownSummary(options, config.selected, config.multi, config.placeholder);
        var hasSelection = selectedValues.length > 0;
        var panelId = config.id + "-panel";
        return '<div class="dropdown' + (open ? " open" : "") + '" data-dropdown="' + escapeHtml(config.id) + '">' +
            '<button class="dropdown-trigger' + (hasSelection ? " has-value" : "") + '" type="button" data-dropdown-toggle="' +
            escapeHtml(config.id) + '" aria-haspopup="listbox" aria-expanded="' + (open ? "true" : "false") +
            '" aria-controls="' + escapeHtml(panelId) + '" aria-label="' + escapeHtml(config.ariaLabel || "Choose an option") + '">' +
            '<span class="dropdown-value">' + escapeHtml(triggerText) + "</span>" +
            '<span class="dropdown-chevron" aria-hidden="true">' + (open ? "▴" : "▾") + "</span>" +
            "</button>" +
            (open
                ? '<div class="dropdown-menu">' +
                    '<div class="dropdown-panel" id="' + escapeHtml(panelId) + '" role="listbox"' +
                    (config.multi ? ' aria-multiselectable="true"' : "") +
                    ' aria-label="' + escapeHtml(config.ariaLabel || "Options") + '">' +
                    options.map(function (opt) {
                        var on = selectedValues.indexOf(String(opt.value)) !== -1;
                        var attrs = typeof config.optionAttrs === "function" ? config.optionAttrs(opt) : "";
                        return '<button class="dropdown-option' + (on ? " selected" : "") + '" type="button" role="option" aria-selected="' +
                            (on ? "true" : "false") + '" ' + attrs + ">" +
                            '<span class="dropdown-option-label">' + escapeHtml(opt.label) + "</span>" +
                            '<span class="dropdown-check" aria-hidden="true">' + (on ? "✓" : "") + "</span>" +
                            "</button>";
                    }).join("") +
                    "</div>" +
                    '<p class="dropdown-scroll-hint" hidden>Scroll for more</p>' +
                    "</div>"
                : "") +
            "</div>";
    }

    function captureDropdownScroll() {
        var panel = document.querySelector(".dropdown.open .dropdown-panel");
        dropdownPanelScroll = panel ? panel.scrollTop : 0;
    }

    function paintDropdownUi() {
        var panel = document.querySelector(".dropdown.open .dropdown-panel");
        var hint = document.querySelector(".dropdown.open .dropdown-scroll-hint");
        if (!panel) return;
        panel.scrollTop = dropdownPanelScroll;
        if (dropdownJustOpened) {
            var menu = document.querySelector(".dropdown.open .dropdown-menu") || panel;
            if (menu && typeof menu.scrollIntoView === "function") {
                menu.scrollIntoView({ block: "nearest", inline: "nearest" });
            }
            dropdownJustOpened = false;
        }
        if (!hint) return;
        function updateHint() {
            var overflows = panel.scrollHeight > panel.clientHeight + 2;
            var atBottom = panel.scrollTop + panel.clientHeight >= panel.scrollHeight - 6;
            hint.hidden = !overflows || atBottom;
        }
        updateHint();
        panel.addEventListener("scroll", updateHint);
    }

    function stringOptions(items) {
        return (items || []).map(function (item) {
            return { value: item, label: item };
        });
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

    function goalsKey(email) {
        return "altiora.companion.goals." + normalize(email);
    }

    function plansKey(email) {
        return "altiora.companion.plans." + normalize(email);
    }

    function tombstonesKey(email) {
        return "altiora.companion.tombstones." + normalize(email);
    }

    function syncMetaKey(email) {
        return "altiora.companion.syncmeta." + normalize(email);
    }

    function getProfile() {
        var session = getSession();
        if (!session) return null;
        return readJson(profileKey(session.email), {
            name: session.name,
            email: session.email,
            values: [],
            onboarded: false,
            myWhy: ""
        });
    }

    function getMyWhy(profile) {
        var source = profile || getProfile();
        return String((source && source.myWhy) || "").trim();
    }

    function saveMyWhy(text) {
        var profile = getProfile();
        if (!profile) return;
        profile.myWhy = String(text || "").trim().slice(0, MY_WHY_MAX);
        saveProfile(profile);
    }

    function saveProfile(profile) {
        profile.updatedAt = Date.now();
        writeJson(profileKey(profile.email), profile);
        noteLocalChange();
    }

    function getDays() {
        var session = getSession();
        if (!session) return {};
        return readJson(daysKey(session.email), {});
    }

    function saveDays(days) {
        var session = getSession();
        writeJson(daysKey(session.email), days);
        noteLocalChange();
    }

    function emptyDay() {
        return {
            morning: null,
            midday: null,
            evening: null,
            sleep: null,
            sleepUnload: "",
            sleepUnloadDismissed: false
        };
    }

    function getDay(key) {
        var days = getDays();
        return days[key] || emptyDay();
    }

    function stampSection(section) {
        if (section && typeof section === "object") {
            section.updatedAt = Date.now();
        }
        return section;
    }

    function saveDay(key, day) {
        var days = getDays();
        if (day) day.updatedAt = Date.now();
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
        noteLocalChange();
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

    function emptyGoals() {
        return { daily: [], monthly: [], yearly: [], lifetime: [] };
    }

    function getGoals() {
        var session = getSession();
        if (!session) return emptyGoals();
        var stored = readJson(goalsKey(session.email), emptyGoals());
        var goals = emptyGoals();
        GOAL_LEVELS.forEach(function (level) {
            goals[level] = Array.isArray(stored[level]) ? stored[level] : [];
        });
        return goals;
    }

    function saveGoals(goals) {
        var session = getSession();
        if (!session) return;
        writeJson(goalsKey(session.email), goals);
        noteLocalChange();
    }

    function getPlans() {
        var session = getSession();
        if (!session) return [];
        var stored = readJson(plansKey(session.email), []);
        return Array.isArray(stored) ? stored : [];
    }

    function savePlans(plans) {
        var session = getSession();
        if (!session) return;
        writeJson(plansKey(session.email), plans);
        noteLocalChange();
    }

    function emptyTombstones() {
        return { goals: {}, plans: {} };
    }

    function getTombstones() {
        var session = getSession();
        if (!session) return emptyTombstones();
        var stored = readJson(tombstonesKey(session.email), emptyTombstones());
        return {
            goals: stored && stored.goals && typeof stored.goals === "object" ? stored.goals : {},
            plans: stored && stored.plans && typeof stored.plans === "object" ? stored.plans : {}
        };
    }

    function saveTombstones(tombstones) {
        var session = getSession();
        if (!session) return;
        writeJson(tombstonesKey(session.email), tombstones || emptyTombstones());
        noteLocalChange();
    }

    function markDeleted(kind, id) {
        if (!id) return;
        var tombstones = getTombstones();
        tombstones[kind] = tombstones[kind] || {};
        tombstones[kind][id] = Date.now();
        saveTombstones(tombstones);
    }

    function getSyncUpdatedAt() {
        var session = getSession();
        if (!session) return 0;
        var meta = readJson(syncMetaKey(session.email), { updatedAt: 0 });
        return Number(meta && meta.updatedAt) || 0;
    }

    function setSyncUpdatedAt(value) {
        var session = getSession();
        if (!session) return;
        writeJson(syncMetaKey(session.email), { updatedAt: Number(value) || Date.now() });
    }

    function newId(prefix) {
        return prefix + "-" + Date.now() + "-" + Math.random().toString(36).slice(2, 7);
    }

    function activeMonthlyFocus() {
        var monthly = getGoals().monthly.filter(function (goal) {
            return goal && goal.text && !goal.done;
        });
        if (!monthly.length) return null;
        var today = todayKey();
        var dated = monthly.filter(function (goal) {
            return goal.targetDate === today;
        });
        return dated[0] || monthly[0];
    }

    function firstActiveGoal(list) {
        var goals = Array.isArray(list) ? list : [];
        for (var i = 0; i < goals.length; i += 1) {
            var goal = goals[i];
            if (goal && String(goal.text || "").trim() && !goal.done) {
                return goal;
            }
        }
        return null;
    }

    function getPrimaryGoal(source) {
        var goals = emptyGoals();
        if (source && source.goals) goals = source.goals;
        else if (source && (source.monthly || source.daily || source.yearly || source.lifetime)) goals = source;
        else goals = getGoals();
        var order = ["monthly", "daily", "yearly", "lifetime"];
        for (var i = 0; i < order.length; i += 1) {
            var level = order[i];
            var match = firstActiveGoal(goals[level]);
            if (match) {
                return {
                    id: match.id || "",
                    text: String(match.text || "").trim(),
                    level: level,
                    targetDate: match.targetDate || ""
                };
            }
        }
        return null;
    }

    function monthlyFocusHtml() {
        var focus = activeMonthlyFocus();
        if (!focus) return "";
        return '<button class="monthly-focus" type="button" data-action="open-monthly-focus">Monthly focus: <span>' +
            escapeHtml(focus.text) + "</span></button>";
    }

    function currentFocusHtml(options) {
        var opts = options || {};
        var focus = getPrimaryGoal();
        if (!focus) {
            if (opts.omitEmpty) return "";
            return '<button class="current-focus current-focus-empty" type="button" data-action="open-current-focus">Set your main goal →</button>';
        }
        var inner =
            '<span class="current-focus-label">Current Focus</span>' +
            '<span class="current-focus-text">' + escapeHtml(focus.text) + "</span>";
        if (opts.interactive === false) {
            return '<div class="current-focus current-focus-static">' + inner + "</div>";
        }
        return '<button class="current-focus" type="button" data-action="open-current-focus">' + inner + "</button>";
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
        todayKey: todayKey,
        getPrimaryGoal: getPrimaryGoal
    };

    function setScreen(screen, options) {
        if (screen === "sleep") screen = "evening";
        if (state.screen === "reset" && screen !== "reset") {
            resetBreathSession(true);
        }
        if (state.screen === "today" && screen !== "today") {
            clearFocusTicker();
        }
        if (state.screen === "admin" && screen !== "admin") {
            stopAdminCapture(false);
        }
        if (state.screen === "home" && screen !== "home") {
            captureHomeDraft();
        }
        persistCurrentDraft();
        stopSpeech();
        stopDictation();
        closeDropdown();
        state.screen = screen;
        state.error = "";
        render();
        if (options && options.highlightMessage) {
            scrollToHomeMessage();
        } else if (options && options.smoothScroll) {
            window.scrollTo({ top: 0, left: 0, behavior: "smooth" });
        } else {
            window.scrollTo(0, 0);
        }
    }

    function scrollToHomeMessage() {
        var card = document.getElementById("todays-message");
        if (!card) {
            window.scrollTo(0, 0);
            return;
        }
        card.classList.add("home-message-highlight");
        card.scrollIntoView({ behavior: "smooth", block: "center" });
        window.setTimeout(function () {
            card.classList.remove("home-message-highlight");
        }, 2200);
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
            persistFlowDraft("morning", morningDraftPayloadPreservingMoves());
        } else if (state.screen === "evening" || state.screen === "sleep") {
            persistFlowDraft("evening", eveningDraftPayload());
            persistSleepUnloadToDay(state.draft.sleepUnload || "");
        } else if (state.screen === "midday") {
            persistFlowDraft("midday", {
                mind: state.draft.mind || "",
                note: state.draft.note || ""
            });
        } else if (state.screen === "home") {
            captureHomeDraft();
        } else if (state.screen === "admin") {
            captureGuidanceUploadDraft();
            capturePrivateDraft();
        }
    }

    function goToHomeFromBrand() {
        if (!canOpenToday()) return;
        persistCurrentDraft();
        state.draft = {};
        setScreen("home", { smoothScroll: true });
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
        topActionsEl.innerHTML =
            (isBenCoach() ? '<button class="admin-entry" type="button" data-action="open-admin">Administrator</button>' : "") +
            '<button class="text-btn" type="button" data-action="sign-out">Sign out</button>';
    }

    function renderNav(session, profile) {
        var navScreens = ["home", "today", "goals", "history", "values", "history-detail", "history-weekly", "reset", "admin", "morning", "midday", "evening", "sleep"];
        var show = Boolean(session && profile && profile.onboarded && navScreens.indexOf(state.screen) !== -1);
        navEl.classList.toggle("visible", show);
        Array.prototype.forEach.call(navEl.querySelectorAll(".nav-item"), function (btn) {
            var target = btn.getAttribute("data-nav");
            var active = state.screen === target ||
                ((state.screen === "history-detail" || state.screen === "history-weekly") && target === "history") ||
                ((state.screen === "reset" || state.screen === "morning" || state.screen === "midday" || state.screen === "evening" || state.screen === "sleep") && target === "today");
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
            '<p class="lead">Enter the details Ben shared with you.</p>' +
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
            '<p class="hint">' + (cloudConfigured()
                ? "Your reflections stay private to your Companion. When cloud sync is on, they can follow you across your own devices."
                : "Your reflections stay on this device. They are not sent to a server.") + "</p>" +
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
            dropdownHtml({
                id: "onboarding-values",
                ariaLabel: "Core values",
                placeholder: "Choose three to eight values…",
                options: stringOptions(values),
                selected: selected,
                multi: true,
                optionAttrs: function (opt) {
                    return 'data-value="' + escapeHtml(opt.value) + '"';
                }
            }) +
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

    function speechSupported() {
        return typeof window.speechSynthesis !== "undefined" && typeof window.SpeechSynthesisUtterance === "function";
    }

    var guidanceAudio = null;
    var guidanceClipFetched = false;
    var guidanceClipFetching = false;
    var guidanceUploadFile = null;
    var privateUploadFile = null;
    var guidanceMediaMemory = { currentTime: 0, paused: true, src: "" };
    var GUIDANCE_CLIP_MAX_BYTES = 50 * 1024 * 1024;
    var ADMIN_RECORD_MAX_MS = 60000;
    var adminStream = null;
    var adminRecorder = null;
    var adminChunks = [];
    var adminTimer = null;
    var adminPreviewUrl = "";
    var adminRecordStartedAt = 0;
    var adminMimeType = "";

    function stopGuidanceAudio() {
        if (!guidanceAudio) return;
        guidanceAudio.onended = null;
        guidanceAudio.onerror = null;
        try {
            guidanceAudio.pause();
            guidanceAudio.removeAttribute("src");
            guidanceAudio.load();
        } catch (err) {}
    }

    function liveGuidanceMedia() {
        return document.getElementById("guidance-live-media");
    }

    function stopLiveGuidanceMedia() {
        var media = liveGuidanceMedia();
        if (!media) return;
        try {
            media.pause();
        } catch (err) {}
    }

    function stopSpeech() {
        state.listenId = null;
        stopGuidanceAudio();
        stopLiveGuidanceMedia();
        if (speechSupported()) {
            try {
                window.speechSynthesis.cancel();
            } catch (err) {}
        }
    }

    function todaysGuidance() {
        if (typeof window.ALTIORA_GUIDANCE_FOR_DATE === "function") {
            return window.ALTIORA_GUIDANCE_FOR_DATE(new Date());
        }
        var entries = window.ALTIORA_GUIDANCE || [];
        if (!entries.length) return null;
        var now = new Date();
        var start = Date.UTC(now.getFullYear(), 0, 1);
        var today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
        var dayOfYear = Math.floor((today - start) / 86400000) + 1;
        return entries[dayOfYear % entries.length];
    }

    function guidanceAudioUrl(entry) {
        return String((entry && entry.audioUrl) || "").trim();
    }

    function guidanceSpokenText(entry) {
        if (!entry) return "";
        return [entry.title, entry.body, entry.cue].filter(function (part) {
            return String(part || "").trim();
        }).join(" ");
    }

    function isBenCoach() {
        var session = getSession();
        return Boolean(session && normalizeCode(session.code) === "ben1");
    }

    function liveGuidanceClip() {
        var clip = state.guidanceClip;
        if (!clip || !String(clip.public_url || "").trim()) return null;
        var mediaType = String(clip.media_type || "").toLowerCase();
        if (mediaType !== "audio" && mediaType !== "video") return null;
        return clip;
    }

    function formatClipDateLabel(value) {
        var raw = String(value || "").trim();
        var parts = raw.split("-");
        if (parts.length !== 3) return raw;
        var date = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
        if (isNaN(date.getTime())) return raw;
        return date.toLocaleDateString("en-CA", { month: "short", day: "numeric", year: "numeric" });
    }

    function guidanceListenButton(entry) {
        var clip = liveGuidanceClip();
        if (!clip) {
            var audioUrl = guidanceAudioUrl(entry);
            if (!audioUrl && !speechSupported()) return "";
        }
        var speaking = state.listenId === "guidance-today";
        return '<button class="listen-btn' + (speaking ? " speaking" : "") + '" type="button" data-guidance-listen="1" aria-pressed="' +
            (speaking ? "true" : "false") + '">' + (speaking ? "Stop" : "Listen") + "</button>";
    }

    function liveGuidanceCardHtml(clip) {
        var mediaType = String(clip.media_type || "").toLowerCase();
        var title = String(clip.title || "").trim();
        var note = String(clip.note || "").trim();
        var dateLabel = formatClipDateLabel(clip.clip_date);
        var mediaTag = mediaType === "video"
            ? '<video id="guidance-live-media" class="guidance-video" controls playsinline preload="metadata" src="' +
                escapeHtml(clip.public_url) + '"></video>'
            : '<audio id="guidance-live-media" class="guidance-audio" controls preload="metadata" src="' +
                escapeHtml(clip.public_url) + '"></audio>';
        return '<div class="card guidance-card">' +
            '<div class="guidance-head">' +
            '<p class="guidance-kicker">From Ben · ' + (mediaType === "video" ? "Video" : "Audio") + "</p>" +
            guidanceListenButton(null) +
            "</div>" +
            (dateLabel ? '<p class="guidance-date">' + escapeHtml(dateLabel) + "</p>" : "") +
            (title ? "<h2>" + escapeHtml(title) + "</h2>" : "<h2>Today’s clip from Ben</h2>") +
            (note ? '<p class="guidance-body">' + escapeHtml(note) + "</p>" : "") +
            mediaTag +
            "</div>";
    }

    function guidanceCardHtml() {
        var clip = liveGuidanceClip();
        if (clip) return liveGuidanceCardHtml(clip);
        var entry = todaysGuidance();
        if (!entry) return "";
        return '<div class="card guidance-card">' +
            '<div class="guidance-head">' +
            '<p class="guidance-kicker">From Ben · Today\'s 60-Second Guidance</p>' +
            guidanceListenButton(entry) +
            "</div>" +
            '<p class="guidance-theme">' + escapeHtml(entry.theme || "") + "</p>" +
            "<h2>" + escapeHtml(entry.title || "") + "</h2>" +
            '<p class="guidance-body">' + escapeHtml(entry.body || "") + "</p>" +
            (entry.cue ? '<p class="guidance-cue">' + escapeHtml(entry.cue) + "</p>" : "") +
            "</div>";
    }

    function paintGuidanceListenButton() {
        var button = document.querySelector("[data-guidance-listen]");
        if (!button) return;
        var speaking = state.listenId === "guidance-today";
        button.textContent = speaking ? "Stop" : "Listen";
        button.classList.toggle("speaking", speaking);
        button.setAttribute("aria-pressed", speaking ? "true" : "false");
    }

    function bindLiveGuidanceMedia() {
        var media = liveGuidanceMedia();
        if (!media) return;
        media.onplay = function () {
            state.listenId = "guidance-today";
            paintGuidanceListenButton();
        };
        media.onpause = function () {
            if (state.listenId === "guidance-today") {
                state.listenId = null;
                paintGuidanceListenButton();
            }
        };
        media.onended = function () {
            state.listenId = null;
            paintGuidanceListenButton();
        };
        if (guidanceMediaMemory.src && media.currentSrc === guidanceMediaMemory.src && !guidanceMediaMemory.paused) {
            try {
                media.currentTime = guidanceMediaMemory.currentTime || 0;
                media.play();
            } catch (err) {}
        }
    }

    function captureLiveGuidanceMedia() {
        var media = liveGuidanceMedia();
        if (!media) {
            guidanceMediaMemory = { currentTime: 0, paused: true, src: "" };
            return;
        }
        guidanceMediaMemory = {
            currentTime: media.currentTime || 0,
            paused: media.paused,
            src: media.currentSrc || media.src || ""
        };
    }

    function ensureGuidanceClip() {
        if (guidanceClipFetched || guidanceClipFetching) return;
        if (!window.AltioraCloud || typeof window.AltioraCloud.fetchLatestGuidanceClip !== "function") {
            guidanceClipFetched = true;
            return;
        }
        if (typeof navigator !== "undefined" && navigator.onLine === false) return;
        guidanceClipFetching = true;
        window.AltioraCloud.fetchLatestGuidanceClip().then(function (clip) {
            guidanceClipFetching = false;
            guidanceClipFetched = true;
            state.guidanceClip = clip || null;
            if (state.screen === "today" || state.screen === "admin" || state.screen === "home") render();
        }).catch(function () {
            guidanceClipFetching = false;
            guidanceClipFetched = true;
            state.guidanceClip = null;
        });
    }

    function captureGuidanceUploadDraft() {
        var title = document.getElementById("guidance-clip-title");
        var note = document.getElementById("guidance-clip-note");
        if (title) state.guidanceUploadTitle = title.value;
        if (note) state.guidanceUploadNote = note.value;
    }

    function captureHomeDraft() {
        var body = document.getElementById("circle-body");
        if (body) state.circleBody = body.value;
    }

    function capturePrivateDraft() {
        var recipient = document.getElementById("private-recipient");
        var title = document.getElementById("private-title");
        var body = document.getElementById("private-body");
        if (recipient) state.privateRecipientKey = recipient.value;
        if (title) state.privateTitle = title.value;
        if (body) state.privateBody = body.value;
    }

    function formatAdminTimer(ms) {
        var total = Math.max(0, Math.min(60, Math.floor((ms || 0) / 1000)));
        return "0:" + String(total).padStart(2, "0") + " / 1:00";
    }

    function recorderSupported() {
        return typeof window.MediaRecorder === "function" &&
            navigator.mediaDevices &&
            typeof navigator.mediaDevices.getUserMedia === "function";
    }

    function pickRecorderMime(kind) {
        if (!window.MediaRecorder || typeof window.MediaRecorder.isTypeSupported !== "function") return "";
        var candidates = kind === "video"
            ? ["video/mp4", "video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"]
            : ["audio/mp4", "audio/webm;codecs=opus", "audio/webm", "audio/ogg;codecs=opus", "audio/ogg"];
        for (var i = 0; i < candidates.length; i += 1) {
            if (window.MediaRecorder.isTypeSupported(candidates[i])) return candidates[i];
        }
        return "";
    }

    function extensionForMime(mime) {
        var value = String(mime || "").toLowerCase();
        if (value.indexOf("mp4") !== -1) return "mp4";
        if (value.indexOf("ogg") !== -1) return "ogg";
        if (value.indexOf("mpeg") !== -1 || value.indexOf("mp3") !== -1) return "mp3";
        return "webm";
    }

    function clearAdminTimer() {
        window.clearInterval(adminTimer);
        adminTimer = null;
    }

    function releaseAdminTracks() {
        if (!adminStream) return;
        adminStream.getTracks().forEach(function (track) {
            try { track.stop(); } catch (err) {}
        });
        adminStream = null;
    }

    function revokeAdminPreview() {
        if (!adminPreviewUrl) return;
        try { URL.revokeObjectURL(adminPreviewUrl); } catch (err) {}
        adminPreviewUrl = "";
    }

    function paintAdminTimer() {
        var el = document.getElementById("admin-record-timer");
        if (!el) return;
        var elapsed = state.adminRecordPhase === "recording"
            ? Date.now() - adminRecordStartedAt
            : state.adminRecordMs;
        state.adminRecordMs = elapsed;
        el.textContent = formatAdminTimer(elapsed);
        if (state.adminRecordPhase === "recording" && elapsed >= ADMIN_RECORD_MAX_MS) {
            stopAdminRecording();
        }
    }

    function stopAdminCapture(discardPreview) {
        clearAdminTimer();
        if (adminRecorder && adminRecorder.state !== "inactive") {
            adminRecorder.onstop = null;
            try { adminRecorder.stop(); } catch (err) {}
        }
        adminRecorder = null;
        releaseAdminTracks();
        var live = document.getElementById("admin-live-preview");
        if (live) live.srcObject = null;
        if (discardPreview) {
            revokeAdminPreview();
            if (state.adminRecordPhase !== "idle") {
                if (state.adminRecordTarget === "private") {
                    privateUploadFile = null;
                    state.privateUploadFileName = "";
                } else {
                    guidanceUploadFile = null;
                    state.guidanceUploadFileName = "";
                }
            }
            state.adminRecordMode = "";
            state.adminRecordPhase = "idle";
            state.adminRecordMs = 0;
        }
    }

    function finishAdminRecording() {
        clearAdminTimer();
        releaseAdminTracks();
        var live = document.getElementById("admin-live-preview");
        if (live) live.srcObject = null;
        var mime = adminMimeType || (adminChunks[0] && adminChunks[0].type) || (state.adminRecordMode === "video" ? "video/webm" : "audio/webm");
        var blob = new Blob(adminChunks, { type: mime });
        adminChunks = [];
        adminRecorder = null;
        if (!blob.size) {
            state.adminRecordPhase = "idle";
            state.adminRecordError = "The recording was empty. Try again, or upload a clip instead.";
            render();
            return;
        }
        revokeAdminPreview();
        adminPreviewUrl = URL.createObjectURL(blob);
        var filename = (state.adminRecordTarget === "private" ? "ben-private." : "ben-guidance.") + extensionForMime(mime);
        var recordedFile;
        try {
            recordedFile = new File([blob], filename, { type: mime });
        } catch (err) {
            recordedFile = blob;
            recordedFile.name = filename;
        }
        if (state.adminRecordTarget === "private") {
            privateUploadFile = recordedFile;
            state.privateUploadFileName = filename;
        } else {
            guidanceUploadFile = recordedFile;
            state.guidanceUploadFileName = filename;
        }
        state.adminRecordPhase = "preview";
        state.adminRecordMs = Math.min(ADMIN_RECORD_MAX_MS, Date.now() - adminRecordStartedAt);
        state.adminRecordError = "";
        render();
    }

    function stopAdminRecording() {
        if (!adminRecorder || adminRecorder.state === "inactive") {
            releaseAdminTracks();
            clearAdminTimer();
            return;
        }
        try {
            adminRecorder.stop();
        } catch (err) {
            finishAdminRecording();
        }
    }

    function startAdminRecording(mode, target) {
        if (!isBenCoach() || state.guidanceUploadBusy || state.privateUploadBusy) return;
        captureGuidanceUploadDraft();
        capturePrivateDraft();
        state.adminRecordTarget = target === "private" ? "private" : "community";
        if (!recorderSupported()) {
            state.adminRecordError = "Recording is not available in this browser. You can still upload a clip.";
            render();
            return;
        }
        stopAdminCapture(true);
        state.adminRecordMode = mode;
        state.adminRecordPhase = "recording";
        state.adminRecordMs = 0;
        state.adminRecordError = "";
        state.guidanceUploadStatus = "";
        render();
        var constraints = mode === "video"
            ? { video: { facingMode: "user" }, audio: true }
            : { audio: true };
        navigator.mediaDevices.getUserMedia(constraints).then(function (stream) {
            if (state.screen !== "admin" || state.adminRecordPhase !== "recording" || state.adminRecordMode !== mode) {
                stream.getTracks().forEach(function (track) { track.stop(); });
                return;
            }
            adminStream = stream;
            adminMimeType = pickRecorderMime(mode);
            try {
                adminRecorder = adminMimeType
                    ? new window.MediaRecorder(stream, { mimeType: adminMimeType })
                    : new window.MediaRecorder(stream);
            } catch (err) {
                releaseAdminTracks();
                state.adminRecordPhase = "idle";
                state.adminRecordError = "Recording could not start. You can still upload a clip.";
                render();
                return;
            }
            adminChunks = [];
            adminRecorder.ondataavailable = function (event) {
                if (event.data && event.data.size) adminChunks.push(event.data);
            };
            adminRecorder.onstop = finishAdminRecording;
            adminRecorder.start();
            adminRecordStartedAt = Date.now();
            bindAdminLivePreview();
            clearAdminTimer();
            adminTimer = window.setInterval(paintAdminTimer, 200);
            paintAdminTimer();
        }).catch(function () {
            releaseAdminTracks();
            state.adminRecordPhase = "idle";
            state.adminRecordError = mode === "video"
                ? "Camera and microphone access is needed to record video. You can still upload a clip."
                : "Microphone access is needed to record audio. You can still upload a clip.";
            render();
        });
    }

    function bindAdminLivePreview() {
        var live = document.getElementById("admin-live-preview");
        if (!live || !adminStream) return;
        live.srcObject = adminStream;
        live.muted = true;
        var playAttempt = live.play();
        if (playAttempt && typeof playAttempt.catch === "function") {
            playAttempt.catch(function () {});
        }
    }

    function openAdminScreen() {
        if (!isBenCoach()) return;
        ensureGuidanceClip();
        setScreen("admin");
    }

    function adminLivePreviewHtml() {
        var clip = liveGuidanceClip();
        if (!clip) {
            return '<div class="card admin-card">' +
                "<h2>Currently Live on All Companions</h2>" +
                '<p class="lead">No clip is live. Members see today’s written guidance.</p>' +
                "</div>";
        }
        var mediaType = String(clip.media_type || "").toLowerCase();
        var mediaTag = mediaType === "video"
            ? '<video class="guidance-video" controls playsinline preload="metadata" src="' + escapeHtml(clip.public_url) + '"></video>'
            : '<audio class="guidance-audio" controls preload="metadata" src="' + escapeHtml(clip.public_url) + '"></audio>';
        return '<div class="card admin-card">' +
            "<h2>Currently Live on All Companions</h2>" +
            (clip.title ? "<p class=\"admin-live-title\">" + escapeHtml(clip.title) + "</p>" : "") +
            (clip.note ? '<p class="guidance-body">' + escapeHtml(clip.note) + "</p>" : "") +
            mediaTag +
            '<button class="btn secondary" type="button" data-action="remove-guidance-clip"' +
            (state.guidanceUploadBusy ? " disabled" : "") + ">Remove</button>" +
            "</div>";
    }

    function adminMediaRowHtml(target) {
        var isPrivate = target === "private";
        var fileId = isPrivate ? "private-clip-file" : "guidance-clip-file";
        var fileName = isPrivate ? state.privateUploadFileName : state.guidanceUploadFileName;
        var activeTarget = state.adminRecordTarget === "private" ? "private" : "community";
        var active = activeTarget === (isPrivate ? "private" : "community");
        var recording = active && state.adminRecordPhase === "recording";
        var preview = active && state.adminRecordPhase === "preview" && adminPreviewUrl;
        var mode = active ? state.adminRecordMode : "";
        var html = '<div class="card admin-card admin-media-card">' +
            '<div class="admin-media-row" role="group" aria-label="Clip options">' +
            '<button class="btn secondary" type="button" data-action="record-admin-audio">Record Audio</button>' +
            '<button class="btn secondary" type="button" data-action="record-admin-video">Record Video</button>' +
            '<label class="btn secondary admin-upload-btn">Upload' +
            '<input id="' + fileId + '" type="file" accept="audio/*,video/*">' +
            "</label></div>";
        if (!recorderSupported()) {
            html += '<p class="hint">Recording is not available in this browser. You can still upload a clip.</p>';
        }
        if (recording || preview) {
            html += '<p class="admin-timer" id="admin-record-timer">' +
                formatAdminTimer(state.adminRecordMs) + "</p>";
            if (mode === "video" && recording) {
                html += '<video id="admin-live-preview" class="admin-live-preview" autoplay muted playsinline></video>';
            }
            if (preview) {
                html += mode === "video"
                    ? '<video class="guidance-video" controls playsinline src="' + escapeHtml(adminPreviewUrl) + '"></video>'
                    : '<audio class="guidance-audio" controls src="' + escapeHtml(adminPreviewUrl) + '"></audio>';
            }
            if (recording) {
                html += '<button class="btn" type="button" data-action="stop-admin-record">Stop</button>';
            } else if (preview) {
                html += '<button class="btn" type="button" data-action="rerecord-admin-' + escapeHtml(mode) + '">Re-record</button>';
            }
        }
        if (fileName) html += '<p class="hint">' + escapeHtml(fileName) + "</p>";
        return html + "</div>";
    }

    function communityAdminHtml() {
        var live = Boolean(liveGuidanceClip());
        return '<p class="kicker">Community Message</p>' +
            "<h1>Homepage message for everyone.</h1>" +
            adminLivePreviewHtml() +
            adminMediaRowHtml("community") +
            '<div class="card admin-card">' +
            '<input id="guidance-clip-title" type="text" maxlength="80" placeholder="Optional title" value="' +
            escapeHtml(state.guidanceUploadTitle || "") + '">' +
            '<input id="guidance-clip-note" type="text" maxlength="140" placeholder="Optional note" value="' +
            escapeHtml(state.guidanceUploadNote || "") + '">' +
            '<button class="btn" type="button" data-action="publish-guidance-clip"' +
            (state.guidanceUploadBusy ? " disabled" : "") + ">" +
            (state.guidanceUploadBusy ? "Uploading..." : (live ? "Replace Homepage clip" : "Publish to Homepage")) + "</button>" +
            (state.adminRecordError && state.adminRecordTarget !== "private" ? '<p class="error">' + escapeHtml(state.adminRecordError) + "</p>" : "") +
            (state.guidanceUploadStatus ? '<p class="guidance-upload-status" role="status">' +
                escapeHtml(state.guidanceUploadStatus) + "</p>" : "") +
            "</div>";
    }

    function privateRecipientOptionsHtml() {
        var clients = window.ALTIORA_CLIENTS || [];
        var html = '<option value="">Choose a member…</option>';
        clients.forEach(function (client) {
            var key = clientRecipientKey(client);
            var label = firstNameOf(client.name) + " · " + client.code;
            html += '<option value="' + escapeHtml(key) + '"' +
                (state.privateRecipientKey === key ? " selected" : "") + ">" +
                escapeHtml(label) + "</option>";
        });
        return html;
    }

    function sentPrivateListHtml() {
        if (!state.sentPrivateReady) {
            return '<p class="admin-empty">Loading sent messages…</p>';
        }
        if (!state.sentPrivateMessages.length) {
            return '<p class="admin-empty">No private messages sent yet.</p>';
        }
        return state.sentPrivateMessages.map(function (message) {
            var preview = String(message.title || message.body || "").trim();
            if (preview.length > 90) preview = preview.slice(0, 87) + "…";
            var mediaType = String(message.media_type || "text").toLowerCase();
            return '<div class="sent-item">' +
                "<strong>" + escapeHtml(message.recipient_name || "Member") + "</strong>" +
                '<p class="private-date">' + escapeHtml(formatPostWhen(message.created_at)) + "</p>" +
                (preview ? "<p>" + escapeHtml(preview) + "</p>" : "") +
                '<span class="media-badge">' + escapeHtml(mediaType) + "</span>" +
                '<button class="tiny-btn danger" type="button" data-private-delete="' +
                escapeHtml(message.id) + '">Delete</button>' +
                "</div>";
        }).join("");
    }

    function privateAdminHtml() {
        return '<p class="kicker">Private 1-on-1 Message</p>' +
            "<h1>To one member.</h1>" +
            '<p class="lead">Only this member will see it.</p>' +
            '<div class="card admin-card">' +
            '<label for="private-recipient">Recipient</label>' +
            '<select id="private-recipient">' + privateRecipientOptionsHtml() + "</select>" +
            '<label for="private-title">Optional title</label>' +
            '<input id="private-title" type="text" maxlength="120" value="' +
            escapeHtml(state.privateTitle || "") + '">' +
            '<label for="private-body">Message</label>' +
            '<textarea id="private-body" maxlength="1000" placeholder="Write a private note…">' +
            escapeHtml(state.privateBody || "") + "</textarea>" +
            "</div>" +
            adminMediaRowHtml("private") +
            '<div class="card admin-card">' +
            '<button class="btn" type="button" data-action="send-private-message"' +
            (state.privateUploadBusy ? " disabled" : "") + ">" +
            (state.privateUploadBusy ? "Sending..." : "Send Private Message") + "</button>" +
            (state.adminRecordError && state.adminRecordTarget === "private" ? '<p class="error">' + escapeHtml(state.adminRecordError) + "</p>" : "") +
            (state.privateUploadStatus ? '<p class="guidance-upload-status" role="status">' +
                escapeHtml(state.privateUploadStatus) + "</p>" : "") +
            "</div>" +
            '<div class="card admin-card">' +
            "<h2>Sent Private Messages</h2>" +
            sentPrivateListHtml() +
            "</div>";
    }

    function renderAdmin() {
        if (!isBenCoach()) {
            setScreen("home");
            return;
        }
        ensureGuidanceClip();
        ensureSentPrivateMessages();
        ensureRecipientKeys();
        viewEl.innerHTML =
            '<button class="btn secondary admin-back" type="button" data-nav="home">← Back to Home</button>' +
            '<p class="kicker">Administrator</p>' +
            '<div class="admin-toggle" role="tablist" aria-label="Administrator modes">' +
            '<button type="button" class="' + (state.adminPanel === "community" ? "selected" : "") +
            '" data-admin-panel="community">Community Message</button>' +
            '<button type="button" class="' + (state.adminPanel === "private" ? "selected" : "") +
            '" data-admin-panel="private">Private 1-on-1 Message</button>' +
            "</div>" +
            (state.adminPanel === "private" ? privateAdminHtml() : communityAdminHtml());
        if (state.adminRecordPhase === "recording") bindAdminLivePreview();
    }

    function publishGuidanceClip() {
        if (!isBenCoach() || state.guidanceUploadBusy) return;
        captureGuidanceUploadDraft();
        if (!guidanceUploadFile) {
            state.guidanceUploadStatus = "Record or choose a clip first.";
            render();
            return;
        }
        if (guidanceUploadFile.size > GUIDANCE_CLIP_MAX_BYTES) {
            state.guidanceUploadStatus = "That clip is over 50 MB. Choose a smaller file.";
            render();
            return;
        }
        var session = getSession();
        if (!session || !window.AltioraCloud || typeof window.AltioraCloud.uploadGuidanceClip !== "function") {
            state.guidanceUploadStatus = "Could not publish the clip. Try again in a moment.";
            render();
            return;
        }
        state.guidanceUploadBusy = true;
        state.guidanceUploadStatus = "Uploading...";
        render();
        window.AltioraCloud.clientKey(session.email, session.code).then(function (key) {
            return window.AltioraCloud.uploadGuidanceClip(
                key,
                guidanceUploadFile,
                state.guidanceUploadTitle,
                state.guidanceUploadNote,
                todayKey()
            );
        }).then(function (clip) {
            state.guidanceUploadBusy = false;
            if (!clip) {
                state.guidanceUploadStatus = "Could not publish the clip. Try again in a moment.";
                render();
                return;
            }
            guidanceUploadFile = null;
            state.guidanceUploadFileName = "";
            guidanceClipFetched = true;
            state.guidanceUploadStatus = "Published to all Companions";
            if (window.AltioraCloud && typeof window.AltioraCloud.fetchLatestGuidanceClip === "function") {
                return window.AltioraCloud.fetchLatestGuidanceClip().then(function (latest) {
                    state.guidanceClip = latest || clip;
                    render();
                });
            }
            state.guidanceClip = clip;
            render();
        }).catch(function () {
            state.guidanceUploadBusy = false;
            state.guidanceUploadStatus = "Could not publish the clip. Try again in a moment.";
            render();
        });
    }

    function removeGuidanceClip() {
        if (!isBenCoach() || state.guidanceUploadBusy) return;
        var clip = liveGuidanceClip();
        var clipDate = clip && clip.clip_date ? clip.clip_date : todayKey();
        var session = getSession();
        if (!session || !window.AltioraCloud || typeof window.AltioraCloud.deleteGuidanceClip !== "function") {
            state.guidanceUploadStatus = "Could not remove the clip. Try again in a moment.";
            render();
            return;
        }
        state.guidanceUploadBusy = true;
        state.guidanceUploadStatus = "Removing clip...";
        render();
        window.AltioraCloud.clientKey(session.email, session.code).then(function (key) {
            return window.AltioraCloud.deleteGuidanceClip(key, clipDate);
        }).then(function (result) {
            state.guidanceUploadBusy = false;
            if (!result) {
                state.guidanceUploadStatus = "Could not remove the clip. Try again in a moment.";
                render();
                return;
            }
            state.guidanceClip = null;
            guidanceClipFetched = true;
            state.guidanceUploadStatus = "";
            render();
        }).catch(function () {
            state.guidanceUploadBusy = false;
            state.guidanceUploadStatus = "Could not remove the clip. Try again in a moment.";
            render();
        });
    }

    function toggleLiveGuidanceMedia() {
        var media = liveGuidanceMedia();
        if (!media) return;
        captureVisibleDraft();
        if (!media.paused) {
            media.pause();
            state.listenId = null;
            paintGuidanceListenButton();
            return;
        }
        stopDictation();
        stopSpeech();
        var playAttempt = media.play();
        state.listenId = "guidance-today";
        paintGuidanceListenButton();
        if (playAttempt && typeof playAttempt.catch === "function") {
            playAttempt.catch(function () {
                state.listenId = null;
                paintGuidanceListenButton();
            });
        }
    }

    function playGuidanceClip(entry, audioUrl) {
        if (typeof window.Audio !== "function") {
            speakOrStop("guidance-today", guidanceSpokenText(entry));
            return;
        }
        if (!guidanceAudio) guidanceAudio = new window.Audio();
        guidanceAudio.onended = function () {
            if (state.listenId === "guidance-today") {
                state.listenId = null;
                render();
            }
        };
        guidanceAudio.onerror = function () {
            if (state.listenId !== "guidance-today") return;
            state.listenId = null;
            speakOrStop("guidance-today", guidanceSpokenText(entry));
        };
        try {
            guidanceAudio.pause();
        } catch (err) {}
        guidanceAudio.src = audioUrl;
        state.listenId = "guidance-today";
        var playAttempt = guidanceAudio.play();
        if (playAttempt && typeof playAttempt.catch === "function") {
            playAttempt.catch(function () {
                if (state.listenId !== "guidance-today") return;
                state.listenId = null;
                speakOrStop("guidance-today", guidanceSpokenText(entry));
            });
        }
        render();
    }

    function toggleGuidanceListen() {
        if (liveGuidanceClip()) {
            toggleLiveGuidanceMedia();
            return;
        }
        var entry = todaysGuidance();
        if (!entry) return;
        captureVisibleDraft();
        if (state.listenId === "guidance-today") {
            stopSpeech();
            render();
            return;
        }
        stopDictation();
        stopSpeech();
        var audioUrl = guidanceAudioUrl(entry);
        if (audioUrl) {
            playGuidanceClip(entry, audioUrl);
            return;
        }
        speakOrStop("guidance-today", guidanceSpokenText(entry));
    }

    function listenButton(id, text) {
        if (!speechSupported() || !String(text || "").trim()) return "";
        var speaking = state.listenId === id;
        return '<button class="listen-btn' + (speaking ? " speaking" : "") + '" type="button" data-listen="' +
            escapeHtml(id) + '" data-listen-text="' + escapeHtml(text) + '" aria-pressed="' + (speaking ? "true" : "false") + '">' +
            (speaking ? "Stop" : "Listen") + "</button>";
    }

    function listenHeading(tag, text, listenId, listenText) {
        var spoken = listenText || text;
        return '<div class="listen-row"><' + tag + ">" + text + "</" + tag + ">" + listenButton(listenId, spoken) + "</div>";
    }

    function speechRecognitionCtor() {
        return window.SpeechRecognition || window.webkitSpeechRecognition || null;
    }

    function dictateNoteHtml(fieldId) {
        var note = state.dictateNote || {};
        var text = note.fieldId === fieldId ? String(note.text || "") : "";
        var listening = state.dictateId === fieldId;
        if (listening && !text) text = "Listening… tap the mic again to stop.";
        return '<p class="dictate-status" id="dictate-status-' + escapeHtml(fieldId) + '" role="status"' +
            (text ? "" : " hidden") + ">" + escapeHtml(text) + "</p>";
    }

    function dictateField(fieldHtml, fieldId, label) {
        var listening = state.dictateId === fieldId;
        var idleLabel = "Speak into " + label;
        return '<div class="dictate-field">' +
            '<div class="dictate-wrap' + (listening ? " listening" : "") + '">' +
            fieldHtml +
            '<button class="dictate-btn' + (listening ? " listening" : "") + '" type="button" data-dictate="' +
            escapeHtml(fieldId) + '" data-dictate-label="' + escapeHtml(idleLabel) + '" aria-label="' +
            escapeHtml(listening ? "Stop dictation" : idleLabel) + '" aria-pressed="' + (listening ? "true" : "false") + '">' +
            (listening ? STOP_ICON : MIC_ICON) +
            "</button></div>" +
            dictateNoteHtml(fieldId) +
            "</div>";
    }

    function joinDictation(base, spoken) {
        var left = String(base || "");
        var right = String(spoken || "").replace(/^\s+/, "");
        if (!right) return left;
        if (!left) return right;
        if (/\s$/.test(left) || /^[.,!?;:]/.test(right)) return left + right;
        return left + " " + right;
    }

    function dictateMessageForError(code) {
        if (code === "not-allowed" || code === "service-not-allowed") {
            return MIC_BLOCKED_MESSAGE;
        }
        if (code === "no-speech") {
            return "No speech was heard. Tap the mic to try again.";
        }
        if (code === "network") {
            return "Voice dictation needs a network connection right now. You can still type.";
        }
        if (code === "audio-capture") {
            return "No microphone was found. You can still type.";
        }
        if (code === "aborted") return "";
        return "Dictation paused. You can still type, or tap the mic to try again.";
    }

    function paintDictateButtons() {
        Array.prototype.forEach.call(document.querySelectorAll("[data-dictate]"), function (btn) {
            var id = btn.getAttribute("data-dictate");
            var on = state.dictateId === id;
            var idleLabel = btn.getAttribute("data-dictate-label") || "Start dictation";
            btn.classList.toggle("listening", on);
            btn.setAttribute("aria-pressed", on ? "true" : "false");
            btn.setAttribute("aria-label", on ? "Stop dictation" : idleLabel);
            btn.innerHTML = on ? STOP_ICON : MIC_ICON;
            var wrap = btn.closest(".dictate-wrap");
            if (wrap) wrap.classList.toggle("listening", on);
        });
    }

    function showDictateNote(fieldId, text) {
        state.dictateNote = { fieldId: fieldId || "", text: text || "" };
        Array.prototype.forEach.call(document.querySelectorAll(".dictate-status"), function (el) {
            el.hidden = true;
            el.textContent = "";
        });
        if (!fieldId || !text) return;
        var status = document.getElementById("dictate-status-" + fieldId);
        if (!status) return;
        status.hidden = false;
        status.textContent = text;
    }

    function applyDictationText(fieldId, spoken) {
        var field = document.getElementById(fieldId);
        if (!field) return;
        dictateSession.applying = true;
        field.value = joinDictation(dictateSession.baseText, spoken);
        field.dispatchEvent(new Event("input", { bubbles: true }));
        field.dispatchEvent(new Event("change", { bubbles: true }));
        dictateSession.applying = false;
    }

    function nextDictateRequest() {
        dictateSession.requestId += 1;
        return dictateSession.requestId;
    }

    function isCurrentDictateRequest(requestId, fieldId) {
        return dictateSession.requestId === requestId && dictateSession.pendingFieldId === fieldId;
    }

    function stopStreamTracks(stream) {
        if (!stream || typeof stream.getTracks !== "function") return;
        stream.getTracks().forEach(function (track) {
            try {
                track.stop();
            } catch (err) {}
        });
    }

    function queryMicrophonePermission() {
        if (!(navigator.permissions && typeof navigator.permissions.query === "function")) {
            return Promise.resolve("");
        }
        var queried;
        try {
            queried = navigator.permissions.query({ name: "microphone" });
        } catch (err) {
            return Promise.resolve("");
        }
        if (!queried || typeof queried.then !== "function") {
            return Promise.resolve("");
        }
        return queried.then(function (status) {
            return status && status.state ? String(status.state) : "";
        }, function () {
            return "";
        });
    }

    function microphoneErrorName(err) {
        if (!err) return "";
        return String(err.name || err.code || "");
    }

    function microphoneRequestMessage(err) {
        var name = microphoneErrorName(err);
        if (name === "NotAllowedError" || name === "PermissionDeniedError" || name === "SecurityError") {
            return MIC_BLOCKED_MESSAGE;
        }
        if (name === "NotFoundError" || name === "DevicesNotFoundError") {
            return MIC_MISSING_MESSAGE;
        }
        return MIC_FALLBACK_MESSAGE;
    }

    function stopDictation() {
        nextDictateRequest();
        dictateSession.pendingFieldId = null;
        dictateSession.wanted = false;
        var recognition = dictateSession.recognition;
        dictateSession.recognition = null;
        dictateSession.fieldId = null;
        state.dictateId = null;
        var noteText = state.dictateNote ? String(state.dictateNote.text || "") : "";
        if (noteText.indexOf("Listening") === 0 || noteText.indexOf("Requesting microphone") === 0) {
            state.dictateNote = { fieldId: "", text: "" };
        }
        if (recognition) {
            recognition.onresult = null;
            recognition.onerror = null;
            recognition.onend = null;
            try {
                recognition.stop();
            } catch (err) {}
            try {
                recognition.abort();
            } catch (err2) {}
        }
        paintDictateButtons();
    }

    function beginSpeechRecognition(fieldId) {
        var field = document.getElementById(fieldId);
        if (!field) return;

        var Ctor = speechRecognitionCtor();
        if (!Ctor) {
            showDictateNote(fieldId, "Voice dictation is not available in this browser. You can still type.");
            return;
        }

        var recognition;
        try {
            recognition = new Ctor();
        } catch (err) {
            showDictateNote(fieldId, "Voice dictation is not available in this browser. You can still type.");
            return;
        }

        dictateSession.recognition = recognition;
        dictateSession.fieldId = fieldId;
        dictateSession.baseText = field.value;
        dictateSession.wanted = true;
        state.dictateId = fieldId;
        recognition.lang = document.documentElement.lang || "en-CA";
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.maxAlternatives = 1;

        recognition.onresult = function (event) {
            if (dictateSession.fieldId !== fieldId) return;
            var finals = "";
            var interim = "";
            for (var i = 0; i < event.results.length; i += 1) {
                var piece = event.results[i][0] && event.results[i][0].transcript ? event.results[i][0].transcript : "";
                if (event.results[i].isFinal) finals += piece;
                else interim += piece;
            }
            var spoken = String(finals || "");
            if (interim) {
                if (spoken && !/\s$/.test(spoken)) spoken += " ";
                spoken += interim;
            }
            applyDictationText(fieldId, spoken);
        };

        recognition.onerror = function (event) {
            var code = event && event.error ? event.error : "";
            if (code === "aborted") return;
            var message = dictateMessageForError(code);
            stopDictation();
            if (message) showDictateNote(fieldId, message);
        };

        recognition.onend = function () {
            if (!dictateSession.wanted || dictateSession.recognition !== recognition) return;
            var liveField = document.getElementById(fieldId);
            if (liveField) dictateSession.baseText = liveField.value;
            try {
                recognition.start();
            } catch (err) {
                stopDictation();
                showDictateNote(fieldId, "Dictation paused. You can still type, or tap the mic to try again.");
            }
        };

        paintDictateButtons();
        showDictateNote(fieldId, "Listening… tap the mic again to stop.");
        try {
            recognition.start();
        } catch (err) {
            stopDictation();
            showDictateNote(fieldId, "Could not start the microphone. You can still type.");
        }
    }

    function requestMicThenDictate(fieldId, requestId) {
        if (!(navigator.mediaDevices && typeof navigator.mediaDevices.getUserMedia === "function")) {
            if (!isCurrentDictateRequest(requestId, fieldId)) return;
            dictateSession.pendingFieldId = null;
            beginSpeechRecognition(fieldId);
            return;
        }

        showDictateNote(fieldId, MIC_REQUESTING_MESSAGE);

        var mediaPromise;
        try {
            mediaPromise = navigator.mediaDevices.getUserMedia({ audio: true });
        } catch (err) {
            if (!isCurrentDictateRequest(requestId, fieldId)) return;
            dictateSession.pendingFieldId = null;
            showDictateNote(fieldId, microphoneRequestMessage(err));
            return;
        }

        Promise.resolve(mediaPromise).then(function (stream) {
            stopStreamTracks(stream);
            if (!isCurrentDictateRequest(requestId, fieldId)) return;
            dictateSession.pendingFieldId = null;
            beginSpeechRecognition(fieldId);
        }, function (err) {
            if (!isCurrentDictateRequest(requestId, fieldId)) return;
            dictateSession.pendingFieldId = null;
            showDictateNote(fieldId, microphoneRequestMessage(err));
        });
    }

    function startDictation(fieldId) {
        var field = document.getElementById(fieldId);
        if (!field) return;

        if (state.dictateId === fieldId || dictateSession.pendingFieldId === fieldId) {
            stopDictation();
            showDictateNote(fieldId, "");
            return;
        }

        stopDictation();
        stopSpeech();

        if (!speechRecognitionCtor()) {
            showDictateNote(fieldId, "Voice dictation is not available in this browser. You can still type.");
            return;
        }

        var requestId = nextDictateRequest();
        dictateSession.pendingFieldId = fieldId;

        queryMicrophonePermission().then(function (permissionState) {
            if (!isCurrentDictateRequest(requestId, fieldId)) return;

            if (permissionState === "granted") {
                dictateSession.pendingFieldId = null;
                beginSpeechRecognition(fieldId);
                return;
            }

            if (permissionState === "denied") {
                dictateSession.pendingFieldId = null;
                showDictateNote(fieldId, MIC_BLOCKED_MESSAGE);
                return;
            }

            requestMicThenDictate(fieldId, requestId);
        });
    }

    function speakOrStop(id, text) {
        if (!speechSupported()) return;
        captureVisibleDraft();
        if (state.listenId === id) {
            stopSpeech();
            render();
            return;
        }
        stopSpeech();
        var utterance = new window.SpeechSynthesisUtterance(String(text || ""));
        utterance.rate = 0.92;
        utterance.pitch = 1;
        utterance.onend = function () {
            if (state.listenId === id) {
                state.listenId = null;
                render();
            }
        };
        utterance.onerror = function () {
            if (state.listenId === id) {
                state.listenId = null;
                render();
            }
        };
        state.listenId = id;
        window.speechSynthesis.speak(utterance);
        render();
    }

    function lastSevenKeys() {
        var key = todayKey();
        var keys = [];
        for (var i = 6; i >= 0; i -= 1) {
            keys.push(shiftDateKey(key, -i));
        }
        return keys;
    }

    function mostFrequent(values) {
        var counts = {};
        var best = "";
        var bestCount = 0;
        values.forEach(function (value) {
            var key = String(value || "").trim();
            if (!key) return;
            counts[key] = (counts[key] || 0) + 1;
            if (counts[key] > bestCount) {
                best = key;
                bestCount = counts[key];
            }
        });
        return best;
    }

    function averageRounded(values) {
        if (!values.length) return null;
        var sum = values.reduce(function (total, value) {
            return total + Number(value);
        }, 0);
        return Math.round(sum / values.length);
    }

    function buildWeeklySummary() {
        var days = getDays();
        var keys = lastSevenKeys();
        var shown = 0;
        var directions = [];
        var planned = 0;
        var completed = 0;
        var moods = [];
        var energies = [];

        keys.forEach(function (key) {
            var day = days[key];
            if (dayHasCheckIn(day)) shown += 1;
            if (day && day.morning && day.morning.direction) directions.push(day.morning.direction);
            if (day && day.morning && day.morning.moves) {
                day.morning.moves.forEach(function (move) {
                    planned += 1;
                    if (move.done) completed += 1;
                });
            }
            [day && day.morning, day && day.evening].forEach(function (entry) {
                if (!entry) return;
                if (entry.mood) moods.push(Number(entry.mood));
                if (entry.energy) energies.push(Number(entry.energy));
            });
        });

        var direction = mostFrequent(directions);
        var moodAvg = averageRounded(moods);
        var energyAvg = averageRounded(energies);
        var moodPattern = "";
        if (moodAvg || energyAvg) {
            var bits = [];
            if (moodAvg) bits.push("Mood tended toward " + levelLabel(MOOD_LEVELS, moodAvg));
            if (energyAvg) bits.push("energy toward " + levelLabel(ENERGY_LEVELS, energyAvg));
            moodPattern = bits.join("; ") + ".";
        }

        return {
            from: keys[0],
            to: keys[keys.length - 1],
            shown: shown,
            direction: direction,
            planned: planned,
            completed: completed,
            moodPattern: moodPattern
        };
    }

    function weeklySummaryPlainText(summary) {
        var lines = [
            "Altiora Companion — Weekly Summary",
            formatLongDate(summary.from) + " – " + formatLongDate(summary.to),
            ""
        ];
        var myWhy = getMyWhy();
        if (myWhy) {
            lines.push("My why: " + myWhy);
            lines.push("");
        }
        lines.push(
            "Days shown up: " + summary.shown + " of 7 days",
            "Most frequent morning direction: " + (summary.direction || "Not logged this week"),
            "Moves completed: " + summary.completed + " of " + summary.planned + " planned"
        );
        if (summary.moodPattern) {
            lines.push("Mood & Energy: " + summary.moodPattern);
        }
        lines.push("");
        lines.push("For the week ahead:");
        lines.push(WEEKLY_QUESTION);
        lines.push("");
        lines.push("Want to talk through your week with Ben?");
        lines.push("https://altiorawellness.ca/intake.html");
        return lines.join("\n");
    }

    function appendIf(lines, label, value) {
        if (!value) return;
        lines.push(label + ": " + value);
    }

    function movesPlain(moves) {
        if (!moves || !moves.length) return "";
        return moves.map(function (move) {
            return (move.done ? "[x] " : "[ ] ") + (move.text || "");
        }).join("; ");
    }

    function weeklyReportPlainText() {
        var summary = buildWeeklySummary();
        var days = getDays();
        var goals = getGoals();
        var keys = lastSevenKeys();
        var lines = [
            "Altiora Companion — Weekly Summary",
            formatLongDate(summary.from) + " – " + formatLongDate(summary.to),
            "Exported " + todayKey(),
            ""
        ];
        var myWhy = getMyWhy();
        if (myWhy) {
            lines.push("My why: " + myWhy);
            lines.push("");
        }
        lines.push(
            "Overview",
            "Days shown up: " + summary.shown + " of 7 days",
            "Most frequent morning direction: " + (summary.direction || "Not logged this week"),
            "Moves completed: " + summary.completed + " of " + summary.planned + " planned"
        );
        if (summary.moodPattern) {
            lines.push("Mood & Energy: " + summary.moodPattern);
        }
        lines.push("");
        lines.push("Goals");
        GOAL_LEVELS.forEach(function (level) {
            var items = goals[level] || [];
            var title = level.charAt(0).toUpperCase() + level.slice(1);
            if (!items.length) {
                lines.push(title + ": none set");
                return;
            }
            lines.push(title + ":");
            items.forEach(function (goal) {
                lines.push("  - " + (goal.done ? "[done] " : "") + (goal.text || "") +
                    (goal.targetDate ? " (target " + goal.targetDate + ")" : ""));
            });
        });
        lines.push("");
        lines.push("Seven-day reflections");
        keys.forEach(function (key) {
            var day = days[key] || emptyDay();
            var morning = day.morning || {};
            var midday = day.midday || {};
            var evening = day.evening || {};
            var sleep = day.sleep || {};
            lines.push("");
            lines.push(formatLongDate(key) + " (" + key + ")");
            if (!dayHasCheckIn(day) && !(morning.moves && morning.moves.length) && !sleepUnloadText(day)) {
                lines.push("  No check-in saved.");
                return;
            }
            appendIf(lines, "  Direction", morning.direction);
            appendIf(lines, "  Morning mood & energy", moodEnergySummary(morning));
            appendIf(lines, "  Within my control", morning.control);
            appendIf(lines, "  To release", morning.release);
            appendIf(lines, "  Focus", morning.focus);
            appendIf(lines, "  Daily moves", movesPlain(morning.moves));
            if (midday.complete) {
                lines.push("  Midday: " + (midday.mind === "chosen" ? "Chosen" : "Autopilot") +
                    (midday.note ? " — " + midday.note : ""));
            }
            appendIf(lines, "  Evening mood & energy", moodEnergySummary(evening));
            appendIf(lines, "  What went well, and what would you repeat?", evening.reflection);
            if (!evening.reflection) appendIf(lines, "  Win / did well", evening.didWell);
            appendIf(lines, "  Where it got hard", evening.slipped);
            appendIf(lines, "  What would help next time", evening.helpNext);
            if (!evening.reflection) appendIf(lines, "  Repeat", evening.repeat);
            appendIf(lines, "  Morning goals before sleep", sleep.goalsNote);
            appendIf(lines, "  Journal", sleep.journal);
            appendIf(lines, "  Parked for tomorrow", day.sleepUnload);
        });
        lines.push("");
        lines.push("For the week ahead:");
        lines.push(WEEKLY_QUESTION);
        lines.push("");
        lines.push("Want to talk through your week with Ben?");
        lines.push("https://altiorawellness.ca/intake.html");
        return lines.join("\n");
    }

    function downloadWeeklySummary() {
        downloadTextFile(
            "altiora-weekly-summary-" + todayKey() + ".txt",
            weeklyReportPlainText(),
            "text/plain;charset=utf-8"
        );
        state.downloadFlash = true;
        render();
        window.clearTimeout(downloadFlashTimer);
        downloadFlashTimer = window.setTimeout(function () {
            state.downloadFlash = false;
            if (state.screen === "history-weekly" || state.screen === "history") render();
        }, 1800);
    }

    function collectBackupPayload() {
        var session = getSession();
        var profile = getProfile();
        return {
            app: "altiora-companion",
            version: 1,
            exportedAt: new Date().toISOString(),
            email: session ? session.email : "",
            name: session ? session.name : "",
            profile: profile,
            days: getDays(),
            goals: getGoals(),
            plans: getPlans(),
            quotes: getQuoteHistory(),
            drafts: getDraftStore(),
            tombstones: getTombstones()
        };
    }

    function setBackupFlash(message) {
        state.backupFlash = message || "";
        window.clearTimeout(backupFlashTimer);
        if (state.screen === "history") render();
        if (!state.backupFlash) return;
        backupFlashTimer = window.setTimeout(function () {
            state.backupFlash = "";
            if (state.screen === "history") render();
        }, 2200);
    }

    function exportBackup() {
        downloadTextFile(
            "altiora-companion-backup-" + todayKey() + ".json",
            JSON.stringify(collectBackupPayload(), null, 2),
            "application/json;charset=utf-8"
        );
        setBackupFlash("Backup downloaded.");
    }

    function isPlainObject(value) {
        return Boolean(value) && typeof value === "object" && !Array.isArray(value);
    }

    function applyBackupPayload(payload) {
        var session = getSession();
        if (!session || !isPlainObject(payload)) return false;
        applyingRemote = true;
        try {
            if (isPlainObject(payload.profile)) {
                var profile = payload.profile;
                profile.email = session.email;
                profile.name = profile.name || session.name;
                writeJson(profileKey(session.email), profile);
            }
            if (isPlainObject(payload.days)) writeJson(daysKey(session.email), payload.days);
            if (isPlainObject(payload.goals)) writeJson(goalsKey(session.email), payload.goals);
            if (Array.isArray(payload.plans)) writeJson(plansKey(session.email), payload.plans);
            if (Array.isArray(payload.quotes)) writeJson(quotesKey(session.email), payload.quotes);
            if (isPlainObject(payload.drafts)) writeJson(draftsKey(session.email), payload.drafts);
            if (isPlainObject(payload.tombstones)) writeJson(tombstonesKey(session.email), payload.tombstones);
            setSyncUpdatedAt(Date.now());
        } finally {
            applyingRemote = false;
        }
        noteLocalChange();
        return true;
    }

    function importBackupFile(file) {
        if (!file) return;
        var reader = new FileReader();
        reader.onload = function () {
            var parsed;
            try {
                parsed = JSON.parse(String(reader.result || ""));
            } catch (err) {
                setBackupFlash("That file could not be read as a Companion backup.");
                return;
            }
            if (!isPlainObject(parsed) || (parsed.app && parsed.app !== "altiora-companion")) {
                setBackupFlash("That file is not an Altiora Companion backup.");
                return;
            }
            if (!window.confirm("Restore this backup on this device? Current Companion data here will be replaced.")) {
                return;
            }
            if (!applyBackupPayload(parsed)) {
                setBackupFlash("The backup could not be restored.");
                return;
            }
            state.screen = "history";
            setBackupFlash("Backup restored.");
        };
        reader.onerror = function () {
            setBackupFlash("That file could not be read as a Companion backup.");
        };
        reader.readAsText(file);
    }

    function backupCardHtml() {
        return '<div class="backup-quiet">' +
            '<button class="text-btn backup-toggle" type="button" data-action="toggle-backup" aria-expanded="' +
            (state.backupOpen ? "true" : "false") + '">Backup</button>' +
            (state.backupOpen
                ? '<div class="card backup-card">' +
                    "<h2>Export / Import Backup (.json)</h2>" +
                    '<div class="btn-row">' +
                    '<button class="btn secondary" type="button" data-action="export-backup">Export backup</button>' +
                    '<button class="btn secondary" type="button" data-action="import-backup">Import backup</button>' +
                    "</div>" +
                    (state.backupFlash ? '<p class="copy-status" role="status">' + escapeHtml(state.backupFlash) + "</p>" : "") +
                    "</div>"
                : "") +
            '<input class="hidden" id="backup-file" type="file" accept="application/json,.json">' +
            (!state.backupOpen && state.backupFlash ? '<p class="copy-status" role="status">' + escapeHtml(state.backupFlash) + "</p>" : "") +
            "</div>";
    }

    function sectionTime(section) {
        if (!section || typeof section !== "object") return 0;
        return Number(section.updatedAt || section.savedAt || section.movesSavedAt || 0);
    }

    function mergeSection(localSection, remoteSection) {
        if (!localSection) return remoteSection || null;
        if (!remoteSection) return localSection;
        return sectionTime(remoteSection) > sectionTime(localSection) ? remoteSection : localSection;
    }

    function mergeDayRecords(localDay, remoteDay) {
        var local = localDay || emptyDay();
        var remote = remoteDay || emptyDay();
        var merged = emptyDay();
        merged.morning = mergeSection(local.morning, remote.morning);
        merged.midday = mergeSection(local.midday, remote.midday);
        merged.evening = mergeSection(local.evening, remote.evening);
        merged.sleep = mergeSection(local.sleep, remote.sleep);
        merged.todayQuote = sectionTime(remote) > sectionTime(local)
            ? (remote.todayQuote || local.todayQuote || null)
            : (local.todayQuote || remote.todayQuote || null);
        merged.sleepUnload = mergeDayText(local, remote, "sleepUnload");
        merged.sleepUnloadDismissed = Boolean(local.sleepUnloadDismissed || remote.sleepUnloadDismissed);
        merged.updatedAt = Math.max(Number(local.updatedAt) || 0, Number(remote.updatedAt) || 0);
        return merged;
    }

    function mergeDayText(localDay, remoteDay, field) {
        var localVal = String((localDay && localDay[field]) || "");
        var remoteVal = String((remoteDay && remoteDay[field]) || "");
        if (!localVal.trim()) return remoteVal;
        if (!remoteVal.trim()) return localVal;
        return sectionTime(remoteDay) > sectionTime(localDay) ? remoteVal : localVal;
    }

    function itemTime(item) {
        if (!item) return 0;
        return Number(item.updatedAt || item.createdAt || 0);
    }

    function mergeTombstoneMaps(localMap, remoteMap) {
        var merged = {};
        [localMap || {}, remoteMap || {}].forEach(function (map) {
            Object.keys(map).forEach(function (id) {
                merged[id] = Math.max(Number(merged[id]) || 0, Number(map[id]) || 0);
            });
        });
        return merged;
    }

    function mergeItemLists(localList, remoteList, tombstones) {
        var byId = {};
        (localList || []).concat(remoteList || []).forEach(function (item) {
            if (!item || !item.id) return;
            var deletedAt = Number((tombstones || {})[item.id]) || 0;
            if (deletedAt && deletedAt >= itemTime(item)) return;
            if (!byId[item.id] || itemTime(item) >= itemTime(byId[item.id])) {
                byId[item.id] = item;
            }
        });
        return Object.keys(byId).map(function (id) { return byId[id]; });
    }

    function mergeGoals(localGoals, remoteGoals, tombstones) {
        var merged = emptyGoals();
        GOAL_LEVELS.forEach(function (level) {
            merged[level] = mergeItemLists(
                localGoals && localGoals[level],
                remoteGoals && remoteGoals[level],
                tombstones
            );
        });
        return merged;
    }

    function mergeQuotes(localQuotes, remoteQuotes) {
        var seen = {};
        var merged = [];
        (localQuotes || []).concat(remoteQuotes || []).forEach(function (entry) {
            if (!entry) return;
            var key = String(entry.id || "") + "|" + String(entry.at || "") + "|" + String(entry.text || "");
            if (seen[key]) return;
            seen[key] = true;
            merged.push(entry);
        });
        merged.sort(function (a, b) { return (Number(a.at) || 0) - (Number(b.at) || 0); });
        return merged.slice(-80);
    }

    function mergeProfiles(localProfile, remoteProfile) {
        if (!localProfile) return remoteProfile || null;
        if (!remoteProfile) return localProfile;
        var winner = (Number(remoteProfile.updatedAt) || 0) > (Number(localProfile.updatedAt) || 0)
            ? remoteProfile
            : localProfile;
        var other = winner === remoteProfile ? localProfile : remoteProfile;
        if (!String(winner.myWhy || "").trim() && String(other.myWhy || "").trim()) {
            winner = Object.assign({}, winner, { myWhy: String(other.myWhy).trim() });
        }
        return winner;
    }

    function collectSyncPayload() {
        return {
            version: 1,
            updatedAt: getSyncUpdatedAt() || Date.now(),
            profile: getProfile(),
            days: getDays(),
            goals: getGoals(),
            plans: getPlans(),
            quotes: getQuoteHistory(),
            tombstones: getTombstones()
        };
    }

    function mergeSyncPayload(localPayload, remotePayload) {
        var local = localPayload || collectSyncPayload();
        var remote = remotePayload && typeof remotePayload === "object" ? remotePayload : {};
        var tombstones = {
            goals: mergeTombstoneMaps(local.tombstones && local.tombstones.goals, remote.tombstones && remote.tombstones.goals),
            plans: mergeTombstoneMaps(local.tombstones && local.tombstones.plans, remote.tombstones && remote.tombstones.plans)
        };
        var days = {};
        var localDays = isPlainObject(local.days) ? local.days : {};
        var remoteDays = isPlainObject(remote.days) ? remote.days : {};
        Object.keys(localDays).concat(Object.keys(remoteDays)).forEach(function (key) {
            if (days[key]) return;
            days[key] = mergeDayRecords(localDays[key], remoteDays[key]);
        });
        return {
            version: 1,
            updatedAt: Date.now(),
            profile: mergeProfiles(local.profile, remote.profile),
            days: days,
            goals: mergeGoals(local.goals, remote.goals, tombstones.goals),
            plans: mergeItemLists(local.plans, remote.plans, tombstones.plans),
            quotes: mergeQuotes(local.quotes, remote.quotes),
            tombstones: tombstones
        };
    }

    function applySyncPayload(payload) {
        var session = getSession();
        if (!session || !payload) return;
        applyingRemote = true;
        try {
            if (payload.profile) {
                payload.profile.email = session.email;
                writeJson(profileKey(session.email), payload.profile);
            }
            writeJson(daysKey(session.email), payload.days || {});
            writeJson(goalsKey(session.email), payload.goals || emptyGoals());
            writeJson(plansKey(session.email), payload.plans || []);
            writeJson(quotesKey(session.email), payload.quotes || []);
            writeJson(tombstonesKey(session.email), payload.tombstones || emptyTombstones());
            setSyncUpdatedAt(payload.updatedAt || Date.now());
        } finally {
            applyingRemote = false;
        }
    }

    function payloadsDiffer(a, b) {
        try {
            return JSON.stringify(a) !== JSON.stringify(b);
        } catch (err) {
            return true;
        }
    }

    function cloudConfigured() {
        return Boolean(window.AltioraCloud && window.AltioraCloud.isConfigured());
    }

    function syncStatusLabel() {
        if (window.AltioraCloud && typeof window.AltioraCloud.status === "function") {
            return window.AltioraCloud.status().label;
        }
        return "Saved on this device";
    }

    function paintSyncStatus() {
        var el = document.getElementById("sync-status");
        if (!el) return;
        var session = getSession();
        if (!session) {
            el.hidden = true;
            el.textContent = "";
            return;
        }
        el.hidden = false;
        el.textContent = syncStatusLabel();
    }

    function noteLocalChange() {
        if (applyingRemote) return;
        setSyncUpdatedAt(Date.now());
        paintSyncStatus();
        scheduleCloudSync();
    }

    function scheduleCloudSync() {
        paintSyncStatus();
        if (!cloudConfigured()) return;
        window.clearTimeout(cloudSyncTimer);
        cloudSyncTimer = window.setTimeout(function () {
            runCloudSync();
        }, 700);
    }

    function runCloudSync() {
        var session = getSession();
        if (!session || !cloudConfigured()) {
            paintSyncStatus();
            return Promise.resolve();
        }
        if (cloudSyncing) {
            pendingCloudSync = true;
            return Promise.resolve();
        }
        cloudSyncing = true;
        paintSyncStatus();
        return window.AltioraCloud.clientKey(session.email, session.code).then(function (key) {
            return window.AltioraCloud.pull(key).then(function (remote) {
                var local = collectSyncPayload();
                var remotePayload = remote && remote.payload ? remote.payload : null;
                var merged = mergeSyncPayload(local, remotePayload);
                var changed = payloadsDiffer(
                    {
                        profile: local.profile,
                        days: local.days,
                        goals: local.goals,
                        plans: local.plans,
                        quotes: local.quotes,
                        tombstones: local.tombstones
                    },
                    {
                        profile: merged.profile,
                        days: merged.days,
                        goals: merged.goals,
                        plans: merged.plans,
                        quotes: merged.quotes,
                        tombstones: merged.tombstones
                    }
                );
                if (changed) applySyncPayload(merged);
                var revision = remote && remote.revision ? Number(remote.revision) : 0;
                return window.AltioraCloud.push(key, merged, merged.updatedAt, revision).then(function (result) {
                    if (result && result.conflict) {
                        var retryMerged = mergeSyncPayload(collectSyncPayload(), result.payload);
                        applySyncPayload(retryMerged);
                        return window.AltioraCloud.push(key, retryMerged, retryMerged.updatedAt, Number(result.revision) || 0);
                    }
                    return result;
                }).then(function () {
                    if (changed && ["today", "goals", "history", "history-detail", "history-weekly", "values"].indexOf(state.screen) !== -1) {
                        render();
                    } else {
                        paintSyncStatus();
                    }
                });
            });
        }).catch(function () {
            paintSyncStatus();
        }).then(function () {
            cloudSyncing = false;
            if (pendingCloudSync) {
                pendingCloudSync = false;
                scheduleCloudSync();
            }
        });
    }

    function weeklySummaryBodyHtml(summary) {
        var myWhy = getMyWhy();
        return (myWhy ? '<p class="weekly-why"><strong>My why.</strong> ' + escapeHtml(myWhy) + "</p>" : "") +
            '<div class="weekly-stats">' +
            "<p><strong>Days shown up.</strong> " + summary.shown + " of 7 days</p>" +
            "<p><strong>Most frequent morning direction.</strong> " + escapeHtml(summary.direction || "Not logged this week") + "</p>" +
            "<p><strong>Moves completed.</strong> " + summary.completed + " of " + summary.planned + " planned</p>" +
            (summary.moodPattern ? "<p><strong>Mood &amp; Energy.</strong> " + escapeHtml(summary.moodPattern) + "</p>" : "") +
            "</div>" +
            '<p class="weekly-question">' + escapeHtml(WEEKLY_QUESTION) + "</p>";
    }

    function coachingInviteHtml() {
        return '<p class="coaching-invite"><a href="https://altiorawellness.ca/intake.html" target="_blank" rel="noopener noreferrer">Want to talk through your week with Ben?</a></p>';
    }

    function coachingBridgeHtml() {
        return '<p class="coaching-bridge">Want to talk through your week 1-on-1? <a href="../intake.html" target="_blank" rel="noopener">Book a coaching session with Ben</a></p>';
    }

    function myWhyCardHtml(profile) {
        var saved = getMyWhy(profile);
        var editing = Boolean(state.myWhyEditing) || !saved;
        if (!editing) {
            return '<div class="card my-why-card">' +
                '<div class="my-why-head">' +
                "<h2>My why</h2>" +
                '<button class="text-btn my-why-edit" type="button" data-action="edit-my-why">Edit</button>' +
                "</div>" +
                '<p class="my-why-text">' + escapeHtml(saved) + "</p>" +
                "</div>";
        }
        var draft = state.myWhyDraft != null && state.myWhyDraft !== ""
            ? state.myWhyDraft
            : saved;
        return '<div class="card my-why-card">' +
            "<h2>My why</h2>" +
            '<p class="my-why-prompt">Why are you showing up right now?</p>' +
            '<label class="sr-only" for="my-why-text">My why</label>' +
            dictateField(
                '<textarea id="my-why-text" name="myWhy" maxlength="' + MY_WHY_MAX + '" placeholder="e.g., To stay clear-headed, keep my word to myself, and show up steady for the people I love.">' +
                escapeHtml(draft) +
                "</textarea>",
                "my-why-text",
                "your why"
            ) +
            '<div class="my-why-actions">' +
            '<button class="btn secondary my-why-save" type="button" data-action="save-my-why">Save</button>' +
            (saved ? '<button class="text-btn" type="button" data-action="cancel-my-why">Cancel</button>' : "") +
            "</div>" +
            "</div>";
    }

    function weeklyDateRange(summary) {
        return formatLongDate(summary.from) + " – " + formatLongDate(summary.to);
    }

    function weeklyShareBody() {
        return weeklyReportPlainText();
    }

    function mailtoUrl(subject, body) {
        return "mailto:" + SHARE_EMAIL +
            "?subject=" + encodeURIComponent(subject) +
            "&body=" + encodeURIComponent(body);
    }

    function setShareFlash(message) {
        state.shareFlash = message || "";
        window.clearTimeout(shareFlashTimer);
        if (state.screen === "history-weekly") render();
        if (!state.shareFlash) return;
        shareFlashTimer = window.setTimeout(function () {
            state.shareFlash = "";
            if (state.screen === "history-weekly") render();
        }, 4200);
    }

    function copyTextQuietly(text) {
        if (navigator.clipboard && navigator.clipboard.writeText) {
            return navigator.clipboard.writeText(text).catch(function () {
                fallbackCopy(text);
            });
        }
        fallbackCopy(text);
        return Promise.resolve();
    }

    function openMailto(url) {
        var link = document.createElement("a");
        link.href = url;
        link.rel = "noopener";
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    }

    function shareWeekWithBen() {
        var session = getSession();
        var profile = getProfile() || {};
        var summary = buildWeeklySummary();
        var name = String((profile && profile.name) || (session && session.name) || "Client").trim() || "Client";
        var subject = "Weekly Companion Reflection — " + name + " (" + weeklyDateRange(summary) + ")";
        var body = weeklyShareBody();
        var fullUrl = mailtoUrl(subject, body);

        if (fullUrl.length > MAILTO_URL_LIMIT) {
            copyTextQuietly(body).then(function () {
                openMailto(mailtoUrl(subject, "I copied my full weekly summary—pasting it below."));
                setShareFlash("Opened email to Ben (and copied your full summary to clipboard just in case).");
            });
            return;
        }

        openMailto(fullUrl);
        setShareFlash("Opened email to Ben with your weekly summary.");
    }

    function copyWeeklySummary() {
        var text = weeklySummaryPlainText(buildWeeklySummary());
        function flashCopied() {
            state.copyFlash = true;
            render();
            window.clearTimeout(copyFlashTimer);
            copyFlashTimer = window.setTimeout(function () {
                state.copyFlash = false;
                if (state.screen === "history-weekly" || state.screen === "history") render();
            }, 1800);
        }
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(text).then(flashCopied).catch(function () {
                fallbackCopy(text);
                flashCopied();
            });
            return;
        }
        fallbackCopy(text);
        flashCopied();
    }

    function fallbackCopy(text) {
        var area = document.createElement("textarea");
        area.value = text;
        area.setAttribute("readonly", "");
        area.style.position = "fixed";
        area.style.left = "-9999px";
        document.body.appendChild(area);
        area.select();
        try {
            document.execCommand("copy");
        } catch (err) {}
        document.body.removeChild(area);
    }

    function pad2(value) {
        return String(value).padStart(2, "0");
    }

    function addMinutesToTime(dateKey, time, minutes) {
        var parts = dateKey.split("-");
        var clock = (time || "09:00").split(":");
        var date = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]), Number(clock[0]), Number(clock[1]) + minutes);
        return {
            date: todayKey(date),
            time: pad2(date.getHours()) + ":" + pad2(date.getMinutes())
        };
    }

    function googleCalendarUrl(title, dateKey, time, details) {
        var dates;
        if (time) {
            var end = addMinutesToTime(dateKey, time, 30);
            dates = dateKey.replace(/-/g, "") + "T" + time.replace(":", "") + "00/" +
                end.date.replace(/-/g, "") + "T" + end.time.replace(":", "") + "00";
        } else {
            dates = dateKey.replace(/-/g, "") + "/" + shiftDateKey(dateKey, 1).replace(/-/g, "");
        }
        return "https://calendar.google.com/calendar/render?action=TEMPLATE" +
            "&text=" + encodeURIComponent(title) +
            "&dates=" + dates +
            "&details=" + encodeURIComponent(details || "From Altiora Companion");
    }

    function icsEscape(value) {
        return String(value || "")
            .replace(/\\/g, "\\\\")
            .replace(/\n/g, "\\n")
            .replace(/,/g, "\\,")
            .replace(/;/g, "\\;");
    }

    function buildIcs(title, dateKey, time, details) {
        var stamp = new Date();
        var stampText = stamp.getUTCFullYear() + pad2(stamp.getUTCMonth() + 1) + pad2(stamp.getUTCDate()) + "T" +
            pad2(stamp.getUTCHours()) + pad2(stamp.getUTCMinutes()) + pad2(stamp.getUTCSeconds()) + "Z";
        var start;
        var end;
        if (time) {
            var finish = addMinutesToTime(dateKey, time, 30);
            start = "DTSTART:" + dateKey.replace(/-/g, "") + "T" + time.replace(":", "") + "00";
            end = "DTEND:" + finish.date.replace(/-/g, "") + "T" + finish.time.replace(":", "") + "00";
        } else {
            start = "DTSTART;VALUE=DATE:" + dateKey.replace(/-/g, "");
            end = "DTEND;VALUE=DATE:" + shiftDateKey(dateKey, 1).replace(/-/g, "");
        }
        return [
            "BEGIN:VCALENDAR",
            "VERSION:2.0",
            "PRODID:-//Altiora Companion//EN",
            "CALSCALE:GREGORIAN",
            "BEGIN:VEVENT",
            "UID:" + newId("altiora") + "@altiorawellness.ca",
            "DTSTAMP:" + stampText,
            start,
            end,
            "SUMMARY:" + icsEscape(title),
            "DESCRIPTION:" + icsEscape(details || "From Altiora Companion"),
            "END:VEVENT",
            "END:VCALENDAR"
        ].join("\r\n");
    }

    function downloadIcs(filename, ics) {
        var blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
        var url = URL.createObjectURL(blob);
        var link = document.createElement("a");
        link.href = url;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.setTimeout(function () {
            URL.revokeObjectURL(url);
        }, 1000);
    }

    function downloadTextFile(filename, text, mime) {
        var blob = new Blob([text], { type: mime || "text/plain;charset=utf-8" });
        var url = URL.createObjectURL(blob);
        var link = document.createElement("a");
        link.href = url;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.setTimeout(function () {
            URL.revokeObjectURL(url);
        }, 1000);
    }

    function calendarSyncButtons(kind, id) {
        var event = eventFromSyncId(kind + ":" + id);
        var href = event ? googleCalendarUrl(event.title, event.date, event.time, event.details) : "#";
        return '<div class="plan-actions">' +
            '<a class="tiny-btn" data-gcal="' + escapeHtml(kind + ":" + id) + '" href="' + escapeHtml(href) + '" target="_blank" rel="noopener noreferrer">Add to Google Calendar</a>' +
            '<button class="tiny-btn" type="button" data-ics="' + escapeHtml(kind + ":" + id) + '">Download .ics</button>' +
            "</div>";
    }

    function eventFromSyncId(syncId) {
        var parts = String(syncId || "").split(":");
        var kind = parts[0];
        var id = parts.slice(1).join(":");
        if (kind === "plan") {
            var plan = getPlans().filter(function (item) { return item.id === id; })[0];
            if (!plan) return null;
            return {
                title: plan.title,
                date: plan.date,
                time: plan.time || "",
                details: plan.note || "Plan from Altiora Companion"
            };
        }
        if (kind === "goal") {
            var goal = getGoals().monthly.filter(function (item) { return item.id === id; })[0];
            if (!goal || !goal.targetDate) return null;
            return {
                title: goal.text,
                date: goal.targetDate,
                time: "",
                details: "Monthly goal from Altiora Companion"
            };
        }
        return null;
    }

    function ensureCalendarState() {
        var now = new Date();
        if (state.calYear == null) state.calYear = now.getFullYear();
        if (state.calMonth == null) state.calMonth = now.getMonth();
        if (!state.selectedDate) state.selectedDate = todayKey();
        if (!state.goalLevel) state.goalLevel = "monthly";
    }

    function datesWithMarks() {
        var marks = {};
        getPlans().forEach(function (plan) {
            if (plan && plan.date) marks[plan.date] = true;
        });
        getGoals().monthly.forEach(function (goal) {
            if (goal && goal.targetDate) marks[goal.targetDate] = true;
        });
        return marks;
    }

    function monthLabel(year, month) {
        return new Date(year, month, 1).toLocaleDateString("en-CA", { month: "long", year: "numeric" });
    }

    function renderCalendarHtml() {
        ensureCalendarState();
        var year = state.calYear;
        var month = state.calMonth;
        var first = new Date(year, month, 1);
        var startPad = first.getDay();
        var daysInMonth = new Date(year, month + 1, 0).getDate();
        var marks = datesWithMarks();
        var today = todayKey();
        var cells = [];
        var i;
        for (i = 0; i < startPad; i += 1) {
            cells.push('<span class="cal-day empty" aria-hidden="true"></span>');
        }
        for (i = 1; i <= daysInMonth; i += 1) {
            var key = year + "-" + pad2(month + 1) + "-" + pad2(i);
            var classes = ["cal-day"];
            if (key === today) classes.push("today");
            if (key === state.selectedDate) classes.push("selected");
            cells.push('<button class="' + classes.join(" ") + '" type="button" data-cal-day="' + key + '" aria-label="' +
                escapeHtml(formatLongDate(key)) + '">' + i + (marks[key] ? '<span class="dot" aria-hidden="true"></span>' : "") + "</button>");
        }
        return '<div class="card calendar-card">' +
            "<h2>This month</h2>" +
            '<div class="cal-head">' +
            '<div class="cal-nav"><button type="button" data-cal-nav="-1" aria-label="Previous month">Prev</button></div>' +
            "<strong>" + escapeHtml(monthLabel(year, month)) + "</strong>" +
            '<div class="cal-nav"><button type="button" data-cal-nav="1" aria-label="Next month">Next</button></div>' +
            "</div>" +
            '<div class="cal-weekdays"><span>Sun</span><span>Mon</span><span>Tue</span><span>Wed</span><span>Thu</span><span>Fri</span><span>Sat</span></div>' +
            '<div class="cal-grid">' + cells.join("") + "</div>" +
            "</div>";
    }

    function plansForDate(dateKey) {
        return getPlans().filter(function (plan) {
            return plan.date === dateKey;
        });
    }

    function renderSelectedDatePlans() {
        ensureCalendarState();
        var dateKey = state.selectedDate;
        var plans = plansForDate(dateKey);
        var draft = state.planDraft || { title: "", time: "", note: "" };
        var editing = Boolean(state.planEditId);
        return '<div class="card">' +
            "<h2>" + escapeHtml(formatLongDate(dateKey)) + "</h2>" +
            (plans.length ? plans.map(function (plan) {
                return '<div class="plan-item">' +
                    "<strong>" + escapeHtml(plan.title) + "</strong>" +
                    "<small>" + escapeHtml((plan.time ? plan.time + " · " : "") + (plan.note || "Plan or reminder")) + "</small>" +
                    calendarSyncButtons("plan", plan.id) +
                    '<div class="goal-actions">' +
                    '<button class="tiny-btn" type="button" data-plan-edit="' + escapeHtml(plan.id) + '">Edit</button>' +
                    '<button class="tiny-btn danger" type="button" data-plan-remove="' + escapeHtml(plan.id) + '">Remove</button>' +
                    "</div></div>";
            }).join("") : '<p class="gentle-note">No plans or reminders on this date yet.</p>') +
            '<form id="plan-form">' +
            '<label for="plan-title">' + (editing ? "Edit plan or reminder" : "Add a plan or reminder") + "</label>" +
            '<input id="plan-title" name="title" type="text" required placeholder="Title" value="' + escapeHtml(draft.title || "") + '">' +
            '<label for="plan-time">Optional time</label>' +
            '<input id="plan-time" name="time" type="time" value="' + escapeHtml(draft.time || "") + '">' +
            '<label for="plan-note">Optional note</label>' +
            dictateField('<textarea id="plan-note" name="note" placeholder="Optional note">' + escapeHtml(draft.note || "") + "</textarea>", "plan-note", "the plan note") +
            '<button class="btn" type="submit">' + (editing ? "Save plan" : "Add to this date") + "</button>" +
            (editing ? '<button class="btn secondary" type="button" data-action="cancel-plan-edit">Cancel</button>' : "") +
            "</form></div>";
    }

    function levelTitle(level) {
        if (level === "daily") return "Daily intentions";
        if (level === "yearly") return "Yearly direction";
        if (level === "lifetime") return "Lifetime direction";
        return "This month’s focus";
    }

    function renderGoalList(level) {
        var goals = getGoals()[level] || [];
        if (!goals.length) {
            return '<p class="gentle-note">Nothing set yet.</p>';
        }
        return goals.map(function (goal) {
            return '<div class="goal-item' + (goal.done ? " done" : "") + '">' +
                '<p class="goal-text">' + escapeHtml(goal.text) + "</p>" +
                (goal.targetDate ? '<p class="goal-meta">Target date · ' + escapeHtml(formatLongDate(goal.targetDate)) + "</p>" : "") +
                (level === "monthly" && goal.targetDate ? calendarSyncButtons("goal", goal.id) : "") +
                '<div class="goal-actions">' +
                '<button class="tiny-btn" type="button" data-goal-complete="' + escapeHtml(goal.id) + '">' + (goal.done ? "Reopen" : "Complete") + "</button>" +
                '<button class="tiny-btn" type="button" data-goal-edit="' + escapeHtml(goal.id) + '">Edit</button>' +
                '<button class="tiny-btn danger" type="button" data-goal-remove="' + escapeHtml(goal.id) + '">Remove</button>' +
                "</div></div>";
        }).join("");
    }

    function renderGoals() {
        ensureCalendarState();
        var level = GOAL_LEVELS.indexOf(state.goalLevel) === -1 ? "monthly" : state.goalLevel;
        var draft = state.goalDraft || { text: "", targetDate: "" };
        var editing = Boolean(state.goalEditId);
        viewEl.innerHTML =
            '<p class="kicker">Goals</p>' +
            "<h1>Goals</h1>" +
            '<div class="goal-switcher four" role="tablist" aria-label="Goal levels">' +
            GOAL_LEVELS.map(function (item) {
                var label = item.charAt(0).toUpperCase() + item.slice(1);
                return '<button class="goal-level' + (level === item ? " selected" : "") + '" type="button" data-goal-level="' + item + '">' + label + "</button>";
            }).join("") +
            "</div>" +
            '<div class="card">' +
            "<h2>" + escapeHtml(levelTitle(level)) + "</h2>" +
            renderGoalList(level) +
            '<form id="goal-form">' +
            '<label for="goal-text">' + (editing ? "Edit this intention" : "Add an intention") + "</label>" +
            dropdownHtml({
                id: "goal-starter",
                ariaLabel: "Intention starters",
                placeholder: "Choose a starter…",
                options: stringOptions(GOAL_STARTERS[level] || []),
                selected: (GOAL_STARTERS[level] || []).indexOf(draft.text) !== -1 ? draft.text : "",
                multi: false,
                optionAttrs: function (opt) {
                    return 'data-goal-starter="' + escapeHtml(opt.value) + '"';
                }
            }) +
            dictateField('<input id="goal-text" name="text" type="text" required placeholder="Your intention" value="' + escapeHtml(draft.text || "") + '">', "goal-text", "this intention") +
            (level === "monthly" || level === "daily"
                ? '<label for="goal-date">Optional target date</label><input id="goal-date" name="targetDate" type="date" value="' + escapeHtml(draft.targetDate || "") + '">'
                : "") +
            (state.error ? '<p class="error">' + escapeHtml(state.error) + "</p>" : "") +
            '<button class="btn" type="submit">' + (editing ? "Save intention" : "Add intention") + "</button>" +
            (editing ? '<button class="btn secondary" type="button" data-action="cancel-goal-edit">Cancel</button>' : "") +
            "</form></div>" +
            (level === "monthly" ? renderCalendarHtml() + renderSelectedDatePlans() : "");
    }

    function renderToday(profile) {
        ensureGuidanceClip();
        var key = todayKey();
        var day = getDay(key);
        var morningDone = Boolean(day.morning && day.morning.complete);
        var middayDone = Boolean(day.midday && day.midday.complete);
        var eveningDone = Boolean((day.evening && day.evening.complete) || (day.sleep && day.sleep.complete) || sleepUnloadText(day));
        var suggested = suggestedFlow();

        var movesHtml = "";
        if (day.morning && day.morning.moves && day.morning.moves.length) {
            var savedAt = day.morning.movesSavedAt;
            var saveLabel = state.movesSaveFlash ? "Saved ✓" : "Save Today's Moves";
            var firstMove = firstMorningMove(day);
            movesHtml =
                '<div class="card">' +
                "<h2>Today’s moves</h2>" +
                day.morning.moves.map(function (move, index) {
                    var row = '<label class="move' + (move.done ? " done" : "") + '">' +
                        '<input type="checkbox" data-move="' + index + '"' + (move.done ? " checked" : "") + ">" +
                        "<span>" + escapeHtml(move.text) + "</span></label>";
                    if (index === 0 && firstMove && (!firstMove.done || state.focusNote)) {
                        row += focusTimerHtml(firstMove);
                    }
                    return row;
                }).join("") +
                '<button class="btn' + (state.movesSaveFlash ? " saved" : "") + '" type="button" data-action="save-moves">' + saveLabel + "</button>" +
                (savedAt ? '<p class="save-status" role="status">Saved to History · ' + escapeHtml(formatClock(savedAt)) + "</p>" : "") +
                "</div>";
        }

        viewEl.innerHTML =
            '<p class="kicker">' + escapeHtml(formatLongDate(key)) + "</p>" +
            "<h1>" + greetingForHour() + ", " + escapeHtml(profile.name.split(" ")[0]) + ".</h1>" +
            '<p class="momentum">' + escapeHtml(momentumLine()) + "</p>" +
            '<div class="value-pills">' + profile.values.map(function (value) {
                return "<span>" + escapeHtml(value) + "</span>";
            }).join("") + "</div>" +
            currentFocusHtml() +
            '<button class="reset-card" type="button" data-action="open-reset">' +
            "<strong>Reset</strong>" +
            "<small>A one-minute pause for a hard moment, urge, or stress.</small>" +
            "</button>" +
            '<button class="today-message-link" type="button" data-action="open-home-message">Today\'s Message from Ben →</button>' +
            '<div class="stack" style="margin-top:18px;">' +
            flowCard("morning", "Morning", morningDone ? "Direction set for today" : "Values, a Stoic line, and today’s direction", morningDone, suggested === "morning") +
            flowCard("midday", "Midday", middayDone ? "Awareness check saved" : "Where did your mind just go?", middayDone, suggested === "midday") +
            flowCard("evening", "Evening", eveningDone ? "Wind-down saved" : "Mood, a short look back, and rest", eveningDone, suggested === "evening") +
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
        var moodOptions = MOOD_LEVELS.map(function (level) {
            return { value: String(level.value), label: level.value + " · " + level.label };
        });
        var energyOptions = ENERGY_LEVELS.map(function (level) {
            return { value: String(level.value), label: level.value + " · " + level.label };
        });
        return '<div class="mood-energy">' +
            '<p class="line-label">Mood</p>' +
            dropdownHtml({
                id: "mood-" + scope,
                ariaLabel: "Mood",
                placeholder: "Choose an option…",
                options: moodOptions,
                selected: state.draft.mood ? String(state.draft.mood) : "",
                multi: false,
                optionAttrs: function (opt) {
                    return 'data-mood="' + escapeHtml(opt.value) + '" data-scope="' + escapeHtml(scope) + '"';
                }
            }) +
            '<p class="line-label">Energy</p>' +
            dropdownHtml({
                id: "energy-" + scope,
                ariaLabel: "Energy",
                placeholder: "Choose an option…",
                options: energyOptions,
                selected: state.draft.energy ? String(state.draft.energy) : "",
                multi: false,
                optionAttrs: function (opt) {
                    return 'data-energy="' + escapeHtml(opt.value) + '" data-scope="' + escapeHtml(scope) + '"';
                }
            }) +
            "</div>";
    }

    function starterChipsHtml(field, chips, multi) {
        var current = String(state.draft[field] || "");
        var selected = multi
            ? chips.filter(function (chip) { return current.indexOf(chip) !== -1; })
            : (chips.indexOf(current) !== -1 ? current : "");
        return dropdownHtml({
            id: "chip-" + field,
            ariaLabel: field,
            placeholder: multi ? "Choose any that fit…" : "Choose an option…",
            options: stringOptions(chips),
            selected: selected,
            multi: Boolean(multi),
            optionAttrs: function (opt) {
                return 'data-chip="' + escapeHtml(opt.value) + '" data-chip-field="' + escapeHtml(field) + '"' +
                    (multi ? ' data-chip-multi="1"' : "");
            }
        });
    }

    function optionalNoteField(id, name, value) {
        return dictateField(
            '<textarea id="' + id + '" name="' + name + '" placeholder="Optional note">' + escapeHtml(value || "") + "</textarea>",
            id,
            "this note"
        );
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
        day.updatedAt = Date.now();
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
            move2: state.draft.move2 || "",
            goDeeper: Boolean(state.morningGoDeeper)
        };
    }

    function morningDraftPayloadPreservingMoves() {
        var payload = morningDraftPayload();
        var stored = getDraftStore().morning || {};
        if (!document.getElementById("move-1") && !payload.move1 && stored.move1) {
            payload.move1 = stored.move1;
            state.draft.move1 = stored.move1;
        }
        if (!document.getElementById("move-2") && !payload.move2 && stored.move2) {
            payload.move2 = stored.move2;
            state.draft.move2 = stored.move2;
        }
        return payload;
    }

    function eveningDraftPayload() {
        return {
            mood: state.draft.mood || "",
            energy: state.draft.energy || "",
            didWell: state.draft.didWell || "",
            slipped: state.draft.slipped || "",
            repeat: state.draft.repeat || "",
            helpNext: state.draft.helpNext || "",
            reflection: state.draft.reflection || "",
            journal: state.draft.journal || "",
            goalsNote: state.draft.goalsNote || "",
            sleepUnload: state.draft.sleepUnload || ""
        };
    }

    function eveningReflectionText(evening) {
        if (!evening) return "";
        if (String(evening.reflection || "").trim()) return String(evening.reflection).trim();
        var bits = [evening.didWell, evening.repeat, evening.slipped, evening.helpNext].map(function (value) {
            return String(value || "").trim();
        }).filter(Boolean);
        return bits.join(" · ");
    }

    function restoreMorningDraft() {
        var stored = getDraftStore().morning;
        if (stored) {
            state.draft = stored;
            state.morningStep = stored.step || "greeting";
            state.morningGoDeeper = Boolean(stored.goDeeper);
            if (state.morningStep === "dichotomy") state.morningStep = "direction";
        } else {
            state.draft = {};
            state.morningStep = "greeting";
            state.morningGoDeeper = false;
        }
    }

    function restoreEveningDraft() {
        var stored = getDraftStore().evening || getDraftStore().sleep;
        var day = getDay(todayKey());
        var evening = day.evening || {};
        var sleep = day.sleep || {};
        if (stored) {
            state.draft = stored;
            if (state.draft.reflection == null) state.draft.reflection = eveningReflectionText(evening);
            if (state.draft.journal == null) state.draft.journal = sleep.journal || "";
            if (state.draft.sleepUnload == null) state.draft.sleepUnload = day.sleepUnload || "";
            return;
        }
        if (evening.complete || sleep.complete || sleepUnloadText(day)) {
            state.draft = {
                mood: evening.mood || "",
                energy: evening.energy || "",
                didWell: evening.didWell || "",
                slipped: evening.slipped || "",
                repeat: evening.repeat || "",
                helpNext: evening.helpNext || "",
                reflection: eveningReflectionText(evening),
                journal: sleep.journal || "",
                goalsNote: sleep.goalsNote || "",
                sleepUnload: day.sleepUnload || ""
            };
            return;
        }
        state.draft = {
            sleepUnload: day.sleepUnload || ""
        };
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
        var reflection = document.getElementById("evening-reflection");
        var goalsNote = document.getElementById("sleep-goals-note");
        var journal = document.getElementById("sleep-journal") || document.getElementById("evening-journal");
        var sleepUnload = document.getElementById("sleep-unload");
        var myWhy = document.getElementById("my-why-text");

        if (myWhy) state.myWhyDraft = myWhy.value;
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
        if (reflection) state.draft.reflection = reflection.value;
        if (goalsNote) state.draft.goalsNote = goalsNote.value;
        if (journal) state.draft.journal = journal.value;
        if (sleepUnload) state.draft.sleepUnload = sleepUnload.value;
        captureGoalsDraft();
    }

    function captureGoalsDraft() {
        var goalText = document.getElementById("goal-text");
        var goalDate = document.getElementById("goal-date");
        var planTitle = document.getElementById("plan-title");
        var planTime = document.getElementById("plan-time");
        var planNote = document.getElementById("plan-note");
        if (goalText) {
            state.goalDraft = state.goalDraft || { text: "", targetDate: "" };
            state.goalDraft.text = goalText.value;
            if (goalDate) state.goalDraft.targetDate = goalDate.value;
        }
        if (planTitle) {
            state.planDraft = {
                title: planTitle.value,
                time: planTime ? planTime.value : "",
                note: planNote ? planNote.value : ""
            };
        }
    }

    function sleepUnloadText(day) {
        return String((day && day.sleepUnload) || "").trim();
    }

    function parkedUnloadForToday() {
        var today = getDay(todayKey());
        if (today.sleepUnloadDismissed) return "";
        return sleepUnloadText(getDay(shiftDateKey(todayKey(), -1)));
    }

    function parkedLastNightHtml() {
        var text = parkedUnloadForToday();
        if (!text) return "";
        return '<div class="card parked-card">' +
            '<p class="parked-kicker">Parked last night</p>' +
            '<p class="parked-text">' + escapeHtml(text) + "</p>" +
            '<div class="parked-actions">' +
            '<button class="btn" type="button" data-action="use-parked-move">Use as today\'s first move</button>' +
            '<button class="btn secondary" type="button" data-action="dismiss-parked-unload">Let it go</button>' +
            "</div></div>";
    }

    function persistSleepUnloadToDay(value) {
        var key = todayKey();
        var day = getDay(key);
        var next = String(value || "");
        if (String(day.sleepUnload || "") === next) return;
        day.sleepUnload = next;
        saveDay(key, day);
    }

    function markParkedUnloadHandled() {
        var key = todayKey();
        var day = getDay(key);
        day.sleepUnloadDismissed = true;
        saveDay(key, day);
        return day;
    }

    function applyParkedTextToFirstMove(text) {
        var parked = String(text || "").trim();
        if (!parked) return;
        var key = todayKey();
        var day = getDay(key);
        if (day.morning && day.morning.complete) {
            var moves = Array.isArray(day.morning.moves) ? day.morning.moves.slice() : [];
            if (!moves.length) {
                moves = [{ text: parked, done: false }];
            } else {
                var current = String(moves[0].text || "").trim();
                if (!current) moves[0].text = parked;
                else if (current !== parked) moves[0].text = current + "\n" + parked;
            }
            day.morning.moves = moves;
            stampSection(day.morning);
            day.sleepUnloadDismissed = true;
            saveDay(key, day);
            return;
        }
        captureVisibleDraft();
        var moveField = document.getElementById("move-1");
        var currentDraft = String((moveField && moveField.value) || state.draft.move1 || "").trim();
        if (!currentDraft) state.draft.move1 = parked;
        else if (currentDraft !== parked) state.draft.move1 = currentDraft + "\n" + parked;
        else state.draft.move1 = currentDraft;
        if (moveField) moveField.value = state.draft.move1;
        persistFlowDraft("morning", morningDraftPayload());
        markParkedUnloadHandled();
    }

    function renderMorning(profile) {
        var key = todayKey();
        var day = getDay(key);
        var parkedHtml = parkedLastNightHtml();
        if (day.morning && day.morning.complete && state.morningStep === "greeting") {
            renderMorningSummary(day);
            return;
        }

        if (state.morningStep === "greeting") {
            viewEl.innerHTML =
                parkedHtml +
                '<p class="kicker">Morning</p>' +
                myWhyCardHtml(profile) +
                listenHeading("h1", "Are you ready to step into today aligned with these values?", "morning-ready", "Are you ready to step into today aligned with these values?") +
                monthlyFocusHtml() +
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
                parkedHtml +
                '<p class="kicker">A pause</p>' +
                listenHeading("h1", "Nothing needs to be forced.", "morning-pause", "Nothing needs to be forced. Set both feet down. Take one breath.") +
                '<div class="card">' +
                "<p>Set both feet down. Take one breath.</p>" +
                "</div>" +
                '<button class="btn" type="button" data-action="continue-after-pause">Continue</button>' +
                backToTodayButton();
            return;
        }

        if (state.morningStep === "quote") {
            var quote = state.draft.quote;
            viewEl.innerHTML =
                parkedHtml +
                '<p class="kicker">' + escapeHtml(quote.value) + "</p>" +
                "<h1>A line to carry.</h1>" +
                '<div class="card">' +
                '<div class="listen-row"><p class="quote">“' + escapeHtml(quote.text) + "”</p>" +
                listenButton("morning-quote", quote.text) + "</div>" +
                '<p class="quote-meta">' + escapeHtml(quote.author) + " · " + escapeHtml(quote.source) + "</p>" +
                goDeeperHtml() +
                "</div>" +
                '<button class="btn" type="button" data-action="after-quote">Continue</button>' +
                backToTodayButton();
            return;
        }

        if (state.morningStep === "dichotomy") {
            state.morningStep = "direction";
            state.morningGoDeeper = true;
        }

        if (state.morningStep === "direction") {
            viewEl.innerHTML =
                parkedHtml +
                '<p class="kicker">Direction</p>' +
                listenHeading("h1", "What direction do you want today to head?", "morning-direction", "What direction do you want today to head?") +
                '<div class="card">' +
                dropdownHtml({
                    id: "direction",
                    ariaLabel: "Direction",
                    placeholder: "Choose an option…",
                    options: stringOptions(DIRECTIONS),
                    selected: DIRECTIONS.indexOf(state.draft.direction) !== -1 ? state.draft.direction : "",
                    multi: false,
                    optionAttrs: function (opt) {
                        return 'data-direction="' + escapeHtml(opt.value) + '"';
                    }
                }) +
                '<label for="direction-text">Or write your own</label>' +
                dictateField('<input id="direction-text" type="text" placeholder="Your own words" value="' + escapeHtml(state.draft.directionCustom || "") + '">', "direction-text", "your direction") +
                (state.draft.ready === "not-yet" ? goDeeperHtml() : "") +
                (state.error ? '<p class="error">' + escapeHtml(state.error) + "</p>" : "") +
                '<button class="btn" type="button" data-action="save-direction">Continue</button>' +
                "</div>" +
                backToTodayButton();
            return;
        }

        if (state.morningStep === "moves") {
            var suggestions = MOVE_SUGGESTIONS[state.draft.direction] || DEFAULT_MOVE_SUGGESTIONS;
            viewEl.innerHTML =
                parkedHtml +
                '<p class="kicker">Morning</p>' +
                listenHeading("h1", "Today’s Moves", "morning-moves", "Today’s Moves") +
                '<form class="card" id="moves-form">' +
                dropdownHtml({
                    id: "move-suggestions",
                    ariaLabel: "Move suggestions",
                    placeholder: "Choose a suggestion…",
                    options: stringOptions(suggestions),
                    selected: suggestions.filter(function (item) {
                        return state.draft.move1 === item || state.draft.move2 === item;
                    }),
                    multi: true,
                    optionAttrs: function (opt) {
                        return 'data-move-suggestion="' + escapeHtml(opt.value) + '"';
                    }
                }) +
                '<label for="move-1">First move</label>' +
                dictateField('<input id="move-1" name="move1" type="text" required placeholder="First move" value="' + escapeHtml(state.draft.move1 || "") + '">', "move-1", "the first move") +
                '<label for="move-2">Second move, if you want one</label>' +
                dictateField('<input id="move-2" name="move2" type="text" placeholder="Optional second" value="' + escapeHtml(state.draft.move2 || "") + '">', "move-2", "the second move") +
                '<button class="btn" type="submit">Save this morning</button>' +
                "</form>" +
                backToTodayButton();
        }
    }

    function renderMorningSummary(day) {
        var morning = day.morning;
        var moodLine = moodEnergySummary(morning);
        viewEl.innerHTML =
            parkedLastNightHtml() +
            '<p class="kicker">Morning</p>' +
            myWhyCardHtml(getProfile()) +
            "<h1>Today already has a direction.</h1>" +
            '<div class="card">' +
            (moodLine ? "<p><strong>Mood &amp; energy.</strong> " + escapeHtml(moodLine) + "</p>" : "") +
            "<p><strong>Direction.</strong> " + escapeHtml(morning.direction) + "</p>" +
            (morning.focus ? "<p><strong>Focus.</strong> " + escapeHtml(morning.focus) + "</p>" : "") +
            (morning.quote ? '<div class="listen-row" style="margin-top:14px;"><p class="quote">“' + escapeHtml(morning.quote.text) + "”</p>" + listenButton("morning-summary-quote", morning.quote.text) + "</div>" : "") +
            "</div>" +
            backToTodayButton();
    }

    function renderMidday() {
        var key = todayKey();
        var day = getDay(key);
        var morning = day.morning || {};
        viewEl.innerHTML =
            '<p class="kicker">Midday</p>' +
            listenHeading("h1", "Where did your mind just go, and is that where you chose to send it?", "midday-prompt", "Where did your mind just go, and is that where you chose to send it?") +
            '<form class="card" id="midday-form">' +
            dropdownHtml({
                id: "midday-mind",
                ariaLabel: "Where your mind went",
                placeholder: "Choose an option…",
                options: [
                    { value: "chosen", label: "I chose this" },
                    { value: "autopilot", label: "Autopilot" }
                ],
                selected: state.draft.mind || "",
                multi: false,
                optionAttrs: function (opt) {
                    return 'data-mind="' + escapeHtml(opt.value) + '"';
                }
            }) +
            '<label for="midday-note">A short reflection</label>' +
            dictateField('<textarea id="midday-note" name="note" placeholder="A short note">' + escapeHtml(state.draft.note || "") + "</textarea>", "midday-note", "this reflection") +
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

    function goDeeperHtml() {
        var open = Boolean(state.morningGoDeeper);
        return '<div class="go-deeper">' +
            '<button class="go-deeper-toggle" type="button" data-action="toggle-go-deeper" aria-expanded="' +
            (open ? "true" : "false") + '">Go deeper</button>' +
            (open
                ? '<div class="go-deeper-panel" id="dichotomy-form">' +
                    '<p class="line-label">Within my control</p>' +
                    starterChipsHtml("control", MORNING_CHIPS.control, false) +
                    optionalNoteField("control", "control", state.draft.control) +
                    '<p class="line-label">Outside my control, to release</p>' +
                    starterChipsHtml("release", MORNING_CHIPS.release, false) +
                    optionalNoteField("release", "release", state.draft.release) +
                    '<p class="line-label">Where I will place my focus</p>' +
                    starterChipsHtml("focus", MORNING_CHIPS.focus, false) +
                    optionalNoteField("focus", "focus", state.draft.focus) +
                    "</div>"
                : "") +
            "</div>";
    }

    function renderEvening() {
        var day = getDay(todayKey());
        var sleep = day.sleep || {};
        var journal = state.draft.journal != null ? state.draft.journal : (sleep.journal || "");
        var reflection = state.draft.reflection != null ? state.draft.reflection : eveningReflectionText(day.evening || {});
        var sleepUnload = state.draft.sleepUnload != null ? state.draft.sleepUnload : (day.sleepUnload || "");
        viewEl.innerHTML =
            '<p class="kicker">Evening</p>' +
            listenHeading("h1", "Evening Wind-Down", "evening-prompt", "Evening Wind-Down. What went well, and what would you repeat?") +
            '<form id="evening-form">' +
            '<div class="card sleep-section">' +
            "<h2>Mood &amp; energy</h2>" +
            moodEnergyHtml("evening") +
            "</div>" +
            '<div class="card sleep-section">' +
            '<label for="evening-reflection">What went well, and what would you repeat?</label>' +
            dictateField('<textarea id="evening-reflection" name="reflection" placeholder="What went well?">' + escapeHtml(reflection) + "</textarea>", "evening-reflection", "this reflection") +
            "</div>" +
            '<div class="card sleep-section">' +
            "<h2>Journal</h2>" +
            dictateField('<textarea id="evening-journal" class="sleep-journal" name="journal" placeholder="What stayed with you today?">' + escapeHtml(journal) + "</textarea>", "evening-journal", "the journal") +
            "</div>" +
            '<div class="card sleep-section">' +
            '<h2 id="sleep-unload-heading">Clear your mind for tomorrow</h2>' +
            '<p class="sleep-unload-help">Park it here. It\'ll be waiting tomorrow morning.</p>' +
            dictateField('<textarea id="sleep-unload" class="sleep-unload" name="sleepUnload" aria-labelledby="sleep-unload-heading" placeholder="Park it here">' + escapeHtml(sleepUnload) + "</textarea>", "sleep-unload", "what you want to park for tomorrow") +
            '<button class="btn" type="submit">Save evening</button>' +
            "</div>" +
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
        var journal = document.getElementById("sleep-journal") || document.getElementById("evening-journal");
        var sleepUnload = document.getElementById("sleep-unload");
        var reflection = document.getElementById("evening-reflection");
        if (goalsNote) state.draft.goalsNote = goalsNote.value;
        if (journal) state.draft.journal = journal.value;
        if (sleepUnload) state.draft.sleepUnload = sleepUnload.value;
        if (reflection) state.draft.reflection = reflection.value;
    }

    function renderSleep() {
        renderEvening();
    }

    function firstUncheckedMove(morning) {
        if (!morning || !morning.moves) return null;
        for (var i = 0; i < morning.moves.length; i += 1) {
            if (!morning.moves[i].done) return morning.moves[i];
        }
        return null;
    }

    function firstMorningMove(day) {
        if (!day || !day.morning || !day.morning.moves || !day.morning.moves.length) return null;
        var move = day.morning.moves[0];
        if (!move || !String(move.text || "").trim()) return null;
        return move;
    }

    function focusDurationMs(minutes) {
        return Number(minutes) * 60 * 1000;
    }

    function currentFocusRemaining() {
        var timer = state.focusTimer;
        if (timer.phase === "running" && timer.endsAt) {
            return Math.max(0, timer.endsAt - Date.now());
        }
        return Math.max(0, timer.remainingMs || 0);
    }

    function formatFocusClock(ms) {
        var total = Math.max(0, Math.ceil(ms / 1000));
        var minutes = Math.floor(total / 60);
        var seconds = total % 60;
        return String(minutes).padStart(2, "0") + ":" + String(seconds).padStart(2, "0");
    }

    function clearFocusTicker() {
        window.clearInterval(focusTimerInterval);
        focusTimerInterval = null;
    }

    function resetFocusTimer(keepOpen) {
        var duration = state.focusTimer.durationMin || DEFAULT_FOCUS_MIN;
        clearFocusTicker();
        state.focusTimer.open = Boolean(keepOpen);
        state.focusTimer.phase = "idle";
        state.focusTimer.durationMin = duration;
        state.focusTimer.remainingMs = focusDurationMs(duration);
        state.focusTimer.endsAt = null;
    }

    function playFocusChime() {
        try {
            var AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (!AudioCtx) return;
            var ctx = new AudioCtx();
            var now = ctx.currentTime;
            [523.25, 659.25].forEach(function (freq, index) {
                var osc = ctx.createOscillator();
                var gain = ctx.createGain();
                var start = now + (index * 0.18);
                osc.type = "sine";
                osc.frequency.value = freq;
                gain.gain.setValueAtTime(0.0001, now);
                gain.gain.exponentialRampToValueAtTime(0.04, start + 0.04);
                gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.48);
                osc.connect(gain);
                gain.connect(ctx.destination);
                osc.start(start);
                osc.stop(start + 0.5);
            });
            window.setTimeout(function () {
                try {
                    ctx.close();
                } catch (closeErr) {}
            }, 1100);
        } catch (err) {}
    }

    function finishFocusTimer(natural) {
        clearFocusTicker();
        state.focusTimer.open = true;
        state.focusTimer.phase = "ask";
        state.focusTimer.remainingMs = 0;
        state.focusTimer.endsAt = null;
        if (natural) playFocusChime();
        if (state.screen === "today") render();
    }

    function paintFocusClock() {
        var clock = document.getElementById("focus-clock");
        var remaining = currentFocusRemaining();
        if (clock) clock.textContent = formatFocusClock(remaining);
        if (state.focusTimer.phase === "running" && remaining <= 0) {
            finishFocusTimer(true);
        }
    }

    function startFocusTicker() {
        clearFocusTicker();
        focusTimerInterval = window.setInterval(paintFocusClock, 250);
        paintFocusClock();
    }

    function showFocusNote(text) {
        state.focusNote = text;
        window.clearTimeout(focusNoteTimer);
        focusNoteTimer = window.setTimeout(function () {
            state.focusNote = "";
            if (state.screen === "today") render();
        }, 3400);
    }

    function completeFirstMorningMove() {
        var key = todayKey();
        var day = getDay(key);
        if (!day.morning || !day.morning.moves || !day.morning.moves.length) return;
        day.morning.moves[0].done = true;
        stampSection(day.morning);
        saveDay(key, day);
    }

    function syncFocusTimerWithFirstMove() {
        var first = firstMorningMove(getDay(todayKey()));
        if (!first || first.done) {
            resetFocusTimer(false);
        }
    }

    function focusTimerHtml(move) {
        var timer = state.focusTimer;
        if (state.focusNote && !timer.open) {
            return '<p class="focus-note" role="status">' + escapeHtml(state.focusNote) + "</p>";
        }
        if (!move || move.done) return "";
        if (!timer.open) {
            return '<button class="focus-timer-trigger" type="button" data-action="open-focus-timer">Focus timer</button>';
        }

        var html =
            '<div class="focus-block" id="focus-block">' +
            '<p class="focus-kicker">One thing right now</p>' +
            '<p class="focus-move">' + escapeHtml(move.text) + "</p>";

        if (timer.phase === "ask") {
            return html +
                '<p class="focus-ask">Did you do it?</p>' +
                '<div class="btn-row">' +
                '<button class="btn" type="button" data-action="focus-yes">Yes, done</button>' +
                '<button class="btn secondary" type="button" data-action="focus-not-yet">Not yet</button>' +
                "</div></div>";
        }

        if (timer.phase === "running" || timer.phase === "paused") {
            return html +
                '<p class="focus-clock" id="focus-clock" aria-live="polite">' + formatFocusClock(currentFocusRemaining()) + "</p>" +
                '<div class="btn-row">' +
                '<button class="btn" type="button" data-action="focus-pause-resume">' + (timer.phase === "paused" ? "Resume" : "Pause") + "</button>" +
                '<button class="btn secondary" type="button" data-action="focus-done-early">Done early</button>' +
                "</div>" +
                '<button class="btn ghost" type="button" data-action="focus-cancel">Cancel</button>' +
                "</div>";
        }

        html += '<div class="focus-durations" role="group" aria-label="Focus length">';
        FOCUS_DURATIONS.forEach(function (minutes) {
            var selected = timer.durationMin === minutes;
            html += '<button class="focus-min' + (selected ? " selected" : "") +
                '" type="button" data-focus-min="' + minutes + '" aria-pressed="' + (selected ? "true" : "false") + '">' +
                minutes + " min</button>";
        });
        html += "</div>" +
            '<button class="btn" type="button" data-action="focus-start">Start</button>' +
            '<button class="btn secondary" type="button" data-action="focus-cancel">Cancel</button>' +
            "</div>";
        return html;
    }

    function resumeFocusTimerIfNeeded() {
        if (state.screen !== "today") return;
        if (state.focusTimer.phase !== "running") return;
        if (currentFocusRemaining() <= 0) {
            finishFocusTimer(true);
            return;
        }
        startFocusTicker();
    }

    function breathCycleMs() {
        return currentBreathMode().phases.reduce(function (sum, phase) {
            return sum + (phase.seconds * 1000);
        }, 0);
    }

    function breathTotalMs() {
        return breathCycleMs() * BREATH_ROUNDS;
    }

    function breathPhaseAt(elapsedMs) {
        var phases = currentBreathMode().phases;
        var cycleMs = breathCycleMs();
        var safeElapsed = Math.max(0, elapsedMs);
        var roundIndex = Math.min(BREATH_ROUNDS - 1, Math.floor(safeElapsed / cycleMs));
        var inCycle = safeElapsed >= breathTotalMs() ? cycleMs : (safeElapsed % cycleMs);
        var cursor = 0;
        for (var i = 0; i < phases.length; i += 1) {
            var span = phases[i].seconds * 1000;
            if (inCycle < cursor + span || i === phases.length - 1) {
                var intoPhase = Math.max(0, Math.min(span, inCycle - cursor));
                return {
                    phase: phases[i],
                    phaseIndex: i,
                    round: roundIndex + 1,
                    progress: span ? intoPhase / span : 0,
                    remainingMs: Math.max(0, span - intoPhase)
                };
            }
            cursor += span;
        }
        return {
            phase: phases[0],
            phaseIndex: 0,
            round: 1,
            progress: 0,
            remainingMs: phases[0].seconds * 1000
        };
    }

    function currentResetElapsed() {
        var timer = state.resetTimer;
        var total = breathTotalMs();
        if (timer.running && timer.startedAt) {
            return Math.min(total, timer.elapsedMs + (Date.now() - timer.startedAt));
        }
        return Math.min(total, timer.elapsedMs);
    }

    function prefersReducedMotion() {
        return Boolean(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    }

    function paintBreathOrb(info, running) {
        var orb = document.getElementById("breath-orb");
        if (!orb) return;

        if (!running) {
            lastBreathPhaseKey = "";
            orb.style.transition = prefersReducedMotion() ? "none" : "transform 320ms ease";
            orb.style.transform = "scale(1)";
            return;
        }

        var key = state.resetTimer.mode + ":" + info.round + ":" + info.phaseIndex;
        var scale = info.phase.from + ((info.phase.to - info.phase.from) * info.progress);
        if (prefersReducedMotion()) {
            orb.style.transition = "none";
            orb.style.transform = "scale(" + scale.toFixed(3) + ")";
            lastBreathPhaseKey = key;
            return;
        }

        if (key !== lastBreathPhaseKey) {
            lastBreathPhaseKey = key;
            if (info.phase.from === info.phase.to) {
                orb.style.transition = "none";
                orb.style.transform = "scale(" + info.phase.to.toFixed(3) + ")";
            } else {
                orb.style.transition = "none";
                orb.style.transform = "scale(" + info.phase.from.toFixed(3) + ")";
                void orb.offsetWidth;
                orb.style.transition = "transform " + Math.max(80, Math.round(info.remainingMs)) + "ms ease-in-out";
                orb.style.transform = "scale(" + info.phase.to.toFixed(3) + ")";
            }
        }
    }

    function paintResetTimer() {
        var orb = document.getElementById("breath-orb");
        var phaseEl = document.getElementById("breath-phase");
        var countEl = document.getElementById("breath-count");
        var roundEl = document.getElementById("breath-round");
        var statusEl = document.getElementById("breath-status");
        if (!orb || !phaseEl || !countEl || !roundEl) return;

        var elapsed = currentResetElapsed();
        var info = breathPhaseAt(elapsed);
        var running = state.resetTimer.running;
        var complete = state.resetTimer.complete;
        var count = Math.max(1, Math.ceil(info.remainingMs / 1000));

        paintBreathOrb(info, running && !complete);

        if (complete) {
            phaseEl.textContent = "Rest";
            countEl.textContent = "";
            roundEl.textContent = BREATH_ROUNDS + " rounds complete";
        } else if (running) {
            phaseEl.textContent = info.phase.name;
            countEl.textContent = String(count);
            roundEl.textContent = "Round " + info.round + " of " + BREATH_ROUNDS;
        } else {
            phaseEl.textContent = "Ready";
            countEl.textContent = "";
            roundEl.textContent = "Round 1 of " + BREATH_ROUNDS;
        }

        if (statusEl) {
            statusEl.textContent = complete
                ? "That’s four calm rounds. Stay if you need to, or take the next small move."
                : breathPatternHint();
        }

        if (elapsed >= breathTotalMs() && running) {
            stopResetTimer(true);
            render();
        }
    }

    function startResetTicker() {
        window.clearInterval(resetTimerInterval);
        resetTimerInterval = window.setInterval(paintResetTimer, 80);
        paintResetTimer();
    }

    function clearResetTicker() {
        window.clearInterval(resetTimerInterval);
        resetTimerInterval = null;
        lastBreathPhaseKey = "";
    }

    function resetBreathSession(keepMode) {
        var mode = keepMode === false ? "settle" : (state.resetTimer.mode || "settle");
        clearResetTicker();
        state.resetTimer.running = false;
        state.resetTimer.startedAt = null;
        state.resetTimer.elapsedMs = 0;
        state.resetTimer.complete = false;
        state.resetTimer.mode = BREATH_MODES[mode] ? mode : "settle";
    }

    function stopResetTimer(complete) {
        var elapsed = currentResetElapsed();
        var total = breathTotalMs();
        state.resetTimer.running = false;
        state.resetTimer.startedAt = null;
        state.resetTimer.elapsedMs = complete ? total : elapsed;
        state.resetTimer.complete = Boolean(complete) || elapsed >= total;
        clearResetTicker();
        if (state.screen === "reset") paintResetTimer();
    }

    function breathModeToggleHtml() {
        var mode = currentBreathMode();
        return '<div class="breath-modes" role="tablist" aria-label="Breathing mode">' +
            ["settle", "focus"].map(function (id) {
                var selected = mode.id === id;
                return '<button class="breath-mode' + (selected ? " selected" : "") +
                    '" type="button" role="tab" data-breath-mode="' + id +
                    '" aria-selected="' + (selected ? "true" : "false") + '">' +
                    BREATH_MODES[id].label + "</button>";
            }).join("") +
            "</div>";
    }

    function breathActionHtml() {
        if (state.resetTimer.complete) {
            return '<button class="btn" type="button" data-action="breath-again">Another set</button>';
        }
        if (state.resetTimer.running) {
            return '<button class="btn" type="button" data-action="breath-stop">Stop</button>';
        }
        return '<button class="btn" type="button" data-action="breath-start">Start</button>';
    }

    function renderReset(profile) {
        var key = todayKey();
        var day = getDay(key);
        var morning = day.morning || {};
        var quote = (morning.quote || day.todayQuote || ensureTodayQuote(profile));
        var nextMove = firstUncheckedMove(morning);
        var mode = currentBreathMode();

        viewEl.innerHTML =
            '<p class="kicker">Reset</p>' +
            "<h1>One quiet minute.</h1>" +
            '<div class="card reset-flow">' +
            '<div class="listen-row"><h2>Breathing</h2>' + listenButton("reset-breath", breathCue()) + "</div>" +
            breathModeToggleHtml() +
            '<div class="breath-stage">' +
            '<div class="breath-orb" id="breath-orb" aria-hidden="true"></div>' +
            '<p class="breath-phase" id="breath-phase" aria-live="polite">' + (state.resetTimer.complete ? "Rest" : "Ready") + "</p>" +
            '<p class="breath-count" id="breath-count" aria-live="polite"></p>' +
            '<p class="breath-round" id="breath-round">Round 1 of 4</p>' +
            '<p class="hint" id="breath-status">' + escapeHtml(breathPatternHint()) + "</p>" +
            "</div>" +
            '<div class="breath-controls">' + breathActionHtml() + "</div>" +
            "</div>" +
            '<div class="card">' +
            '<div class="listen-row"><h2>Today’s Stoic line</h2>' + (quote ? listenButton("reset-quote", quote.text) : "") + "</div>" +
            (quote ? '<p class="quote">“' + escapeHtml(quote.text) + "”</p>" +
                '<p class="quote-meta">' + escapeHtml(quote.author) + " · " + escapeHtml(quote.source) + "</p>"
                : "<p>A line will appear here once today’s practice begins.</p>") +
            "</div>" +
            '<div class="card">' +
            "<h2>Today’s direction</h2>" +
            "<p>" + escapeHtml(morning.direction || "If you have not chosen a direction yet, choose one small way to be steady for the next hour.") + "</p>" +
            "</div>" +
            currentFocusHtml({ interactive: false, omitEmpty: true }) +
            '<div class="card">' +
            '<div class="listen-row"><h2>One small next move</h2>' + listenButton("reset-grounding", GROUNDING_CUE) + "</div>" +
            (nextMove
                ? '<p class="next-move"><strong>From today’s moves.</strong> ' + escapeHtml(nextMove.text) + "</p>"
                : "") +
            dropdownHtml({
                id: "grounding",
                ariaLabel: "Grounding move",
                placeholder: "Choose a grounding move.",
                options: stringOptions(GROUNDING_MOVES),
                selected: state.resetGrounding || "",
                multi: false,
                optionAttrs: function (opt) {
                    return 'data-grounding="' + escapeHtml(opt.value) + '"';
                }
            }) +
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
            return (day.morning && day.morning.complete) || (day.midday && day.midday.complete) || (day.evening && day.evening.complete) || (day.sleep && day.sleep.complete) || Boolean(sleepUnloadText(day));
        });
        var summary = buildWeeklySummary();

        viewEl.innerHTML =
            '<p class="kicker">Past days</p>' +
            "<h1>History</h1>" +
            '<div class="card weekly-banner">' +
            "<p>Last 7 days · " + summary.shown + " of 7 days shown up</p>" +
            '<button class="btn" type="button" data-action="open-weekly">Weekly Summary</button>' +
            "</div>" +
            (items.length ? items.map(function (key) {
                var day = days[key];
                var bits = [];
                if (day.morning && day.morning.direction) bits.push(day.morning.direction);
                var morningMood = moodEnergySummary(day.morning);
                if (morningMood) bits.push(morningMood);
                if (day.morning && day.morning.movesSavedAt) bits.push("Moves saved · " + formatClock(day.morning.movesSavedAt));
                if ((day.evening && day.evening.complete) || (day.sleep && day.sleep.complete)) bits.push("Evening wind-down saved");
                var eveningMood = moodEnergySummary(day.evening);
                if (eveningMood) bits.push("Evening " + eveningMood);
                if (sleepUnloadText(day)) bits.push("Parked for tomorrow");
                return '<button class="history-item" type="button" data-history="' + key + '">' +
                    "<strong>" + escapeHtml(formatLongDate(key)) + "</strong>" +
                    "<span>" + escapeHtml(bits.join(" · ") || "Notes saved") + "</span>" +
                    "</button>";
            }).join("") : '<div class="card"><p>No days saved yet. Begin with this morning, or return this evening.</p></div>') +
            backupCardHtml();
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
            ((evening.complete || sleep.complete) ? (eveningMood ? "<p><strong>Evening mood &amp; energy.</strong> " + escapeHtml(eveningMood) + "</p>" : "") +
                optionalHistoryLine("What went well, and what would you repeat?", evening.reflection) +
                (!evening.reflection ? optionalHistoryLine("Did well", evening.didWell) : "") +
                optionalHistoryLine("Where it got hard", evening.slipped) +
                optionalHistoryLine("What would help next time", evening.helpNext) +
                (!evening.reflection ? optionalHistoryLine("Repeat", evening.repeat) : "") +
                (sleep.goalsNote ? "<p class=\"history-note\"><strong>Morning goals.</strong> " + escapeHtml(sleep.goalsNote) + "</p>" : "") +
                (sleep.journal ? "<p class=\"history-note\"><strong>Journal.</strong> " + escapeHtml(sleep.journal) + "</p>" : "") +
                (!evening.reflection && !evening.didWell && !evening.slipped && !evening.repeat && !evening.helpNext && !eveningMood && !sleep.journal ? "<p><strong>Evening.</strong> Wind-down saved</p>" : "") : "") +
            (sleepUnloadText(day) ? "<p class=\"history-note\"><strong>Parked for tomorrow.</strong> " + escapeHtml(sleepUnloadText(day)) + "</p>" : "") +
            "</div>" +
            '<button class="btn secondary" type="button" data-nav="history">Back to history</button>';
    }

    function renderWeeklySummary() {
        var summary = buildWeeklySummary();
        viewEl.innerHTML =
            '<p class="kicker">Weekly Summary</p>' +
            "<h1>The last seven days.</h1>" +
            '<p class="lead">' + escapeHtml(formatLongDate(summary.from) + " – " + formatLongDate(summary.to)) + "</p>" +
            '<div class="card weekly-print">' +
            weeklySummaryBodyHtml(summary) +
            coachingInviteHtml() +
            "</div>" +
            '<div class="no-print">' +
            '<button class="btn" type="button" data-action="copy-weekly">' + (state.copyFlash ? "Copied ✓" : "Copy Summary") + "</button>" +
            '<button class="btn secondary" type="button" data-action="download-weekly">' + (state.downloadFlash ? "Downloaded ✓" : "Download Summary") + "</button>" +
            '<button class="btn secondary" type="button" data-action="print-weekly">Print / Save PDF</button>' +
            '<button class="btn share-week-btn" type="button" data-action="share-week">Share my week with Ben</button>' +
            '<p class="share-privacy">Private by default—nothing is ever shared unless you tap Share.</p>' +
            (state.copyFlash ? '<p class="copy-status" role="status">Summary copied.</p>' : "") +
            (state.downloadFlash ? '<p class="copy-status" role="status">Weekly summary downloaded.</p>' : "") +
            (state.shareFlash ? '<p class="share-toast" role="status">' + escapeHtml(state.shareFlash) + "</p>" : "") +
            coachingBridgeHtml() +
            '<button class="btn secondary" type="button" data-nav="history">Back to history</button>' +
            "</div>";
    }

    function renderValues(profile) {
        var values = window.ALTIORA_VALUES || [];
        if (!state.selectedValues.length) {
            state.selectedValues = profile.values.slice();
        }
        viewEl.innerHTML =
            '<p class="kicker">Your values</p>' +
            "<h1>The ground you chose.</h1>" +
            '<p class="lead">Choose 3–8.</p>' +
            '<div class="card">' +
            dropdownHtml({
                id: "profile-values",
                ariaLabel: "Core values",
                placeholder: "Choose three to eight values…",
                options: stringOptions(values),
                selected: state.selectedValues,
                multi: true,
                optionAttrs: function (opt) {
                    return 'data-value="' + escapeHtml(opt.value) + '"';
                }
            }) +
            '<p class="hint">' + state.selectedValues.length + " selected</p>" +
            (state.error ? '<p class="error">' + escapeHtml(state.error) + "</p>" : "") +
            '<button class="btn" type="button" data-action="save-values">Save values</button>' +
            "</div>" +
            '<p class="manage-sub"><a href="https://billing.stripe.com/p/login/28E28rcb18C26vTcNd3Nm00" target="_blank" rel="noopener noreferrer">Manage Subscription</a></p>';
    }

    var homePrivateFetching = false;
    var homeCircleFetching = false;
    var sentPrivateFetching = false;
    var recipientKeyCache = {};
    var recipientKeysReady = false;
    var recipientKeysFetching = false;

    function currentClientKey() {
        var session = getSession();
        if (!session || !window.AltioraCloud || typeof window.AltioraCloud.clientKey !== "function") {
            return Promise.resolve("");
        }
        return window.AltioraCloud.clientKey(session.email, session.code);
    }

    function clientRecipientKey(client) {
        if (!client) return "";
        return recipientKeyCache[normalize(client.email) + "|" + normalizeCode(client.code)] || "";
    }

    function ensureRecipientKeys() {
        if (recipientKeysReady || recipientKeysFetching) return;
        if (!window.AltioraCloud || typeof window.AltioraCloud.clientKey !== "function") {
            recipientKeysReady = true;
            return;
        }
        var clients = window.ALTIORA_CLIENTS || [];
        recipientKeysFetching = true;
        Promise.all(clients.map(function (client) {
            return window.AltioraCloud.clientKey(client.email, client.code).then(function (key) {
                recipientKeyCache[normalize(client.email) + "|" + normalizeCode(client.code)] = key;
            });
        })).then(function () {
            recipientKeysFetching = false;
            recipientKeysReady = true;
            if (state.screen === "admin" && state.adminPanel === "private") render();
        }).catch(function () {
            recipientKeysFetching = false;
            recipientKeysReady = true;
        });
    }

    function refreshHomeFeeds(force) {
        if (force) {
            guidanceClipFetched = false;
            guidanceClipFetching = false;
            state.privateMessagesReady = false;
            state.circleReady = false;
            homePrivateFetching = false;
            homeCircleFetching = false;
        }
        ensureGuidanceClip();
        ensurePrivateMessages(force);
        ensureCommunityPosts(force);
    }

    function ensurePrivateMessages(force) {
        if (!force && (state.privateMessagesReady || homePrivateFetching)) return;
        if (!window.AltioraCloud || typeof window.AltioraCloud.fetchPrivateMessages !== "function") {
            state.privateMessagesReady = true;
            state.privateMessages = [];
            return;
        }
        homePrivateFetching = true;
        currentClientKey().then(function (key) {
            if (!key) return [];
            return window.AltioraCloud.fetchPrivateMessages(key, false);
        }).then(function (messages) {
            homePrivateFetching = false;
            state.privateMessagesReady = true;
            state.privateMessages = Array.isArray(messages) ? messages : [];
            if (state.screen === "home") render();
        }).catch(function () {
            homePrivateFetching = false;
            state.privateMessagesReady = true;
            state.privateMessages = [];
        });
    }

    function ensureCommunityPosts(force) {
        if (!force && (state.circleReady || homeCircleFetching)) return;
        if (!window.AltioraCloud || typeof window.AltioraCloud.fetchCommunityPosts !== "function") {
            state.circleReady = true;
            state.circlePosts = [];
            return;
        }
        homeCircleFetching = true;
        window.AltioraCloud.fetchCommunityPosts().then(function (posts) {
            homeCircleFetching = false;
            state.circleReady = true;
            state.circlePosts = Array.isArray(posts) ? posts : [];
            if (state.screen === "home") render();
        }).catch(function () {
            homeCircleFetching = false;
            state.circleReady = true;
            state.circlePosts = [];
        });
    }

    function ensureSentPrivateMessages(force) {
        if (!isBenCoach()) return;
        if (!force && (state.sentPrivateReady || sentPrivateFetching)) return;
        sentPrivateFetching = true;
        currentClientKey().then(function (key) {
            if (!key) return [];
            return window.AltioraCloud.fetchPrivateMessages(key, true);
        }).then(function (messages) {
            sentPrivateFetching = false;
            state.sentPrivateReady = true;
            state.sentPrivateMessages = Array.isArray(messages) ? messages : [];
            if (state.screen === "admin" && state.adminPanel === "private") render();
        }).catch(function () {
            sentPrivateFetching = false;
            state.sentPrivateReady = true;
            state.sentPrivateMessages = [];
        });
    }

    function privateMediaHtml(message) {
        var mediaType = String(message.media_type || "").toLowerCase();
        var url = String(message.public_url || "").trim();
        if (!url || (mediaType !== "audio" && mediaType !== "video")) return "";
        if (mediaType === "video") {
            return '<video class="guidance-video" controls playsinline preload="metadata" src="' +
                escapeHtml(url) + '"></video>';
        }
        return '<audio class="guidance-audio" controls preload="metadata" src="' +
            escapeHtml(url) + '"></audio>';
    }

    function privateNoteCardHtml() {
        var messages = state.privateMessages || [];
        if (!messages.length) return "";
        var items = messages.slice(0, 3).map(function (message) {
            var title = String(message.title || "").trim();
            var body = String(message.body || "").trim();
            return '<div class="private-item">' +
                (title ? "<h2>" + escapeHtml(title) + "</h2>" : "") +
                '<p class="private-date">' + escapeHtml(formatPostWhen(message.created_at)) + "</p>" +
                (body ? '<p class="guidance-body">' + escapeHtml(body) + "</p>" : "") +
                privateMediaHtml(message) +
                "</div>";
        }).join("");
        return '<div class="card private-card">' +
            '<div class="private-head">' +
            '<p class="private-kicker">Private from Ben</p>' +
            "</div>" +
            items +
            "</div>";
    }

    function homepageGuidanceHtml() {
        var html = guidanceCardHtml();
        html = html.replace("From Ben · Today's 60-Second Guidance", "Today’s Message from Ben");
        html = html.replace("From Ben · Video", "Today’s Message from Ben · Video");
        html = html.replace("From Ben · Audio", "Today’s Message from Ben · Audio");
        html = html.replace('class="card guidance-card"', 'class="card guidance-card" id="todays-message"');
        return html;
    }

    function circleComposerHtml() {
        var cats = CIRCLE_CATEGORIES.map(function (category) {
            return '<button class="circle-cat' + (state.circleCategory === category ? " selected" : "") +
                '" type="button" data-circle-cat="' + escapeHtml(category) + '">' +
                escapeHtml(category) + "</button>";
        }).join("");
        return '<form class="circle-composer" id="circle-form">' +
            '<div class="circle-cats" role="group" aria-label="Post category">' + cats + "</div>" +
            '<textarea id="circle-body" maxlength="600" placeholder="Share encouragement, a quote, or a tip..." aria-label="Share a note with the Circle">' +
            escapeHtml(state.circleBody || "") + "</textarea>" +
            '<p class="circle-privacy">Posted with your first name only.</p>' +
            '<button class="btn" type="submit"' + (state.circleBusy ? " disabled" : "") + ">" +
            (state.circleBusy ? "Sharing..." : "Share to Circle") + "</button>" +
            (state.circleStatus ? '<p class="' + (state.circleStatusError ? "error" : "guidance-upload-status") +
                '" role="status">' + escapeHtml(state.circleStatus) + "</p>" : "") +
            "</form>";
    }

    function circleFiltersHtml() {
        var filters = ["All"].concat(CIRCLE_CATEGORIES);
        return '<div class="circle-filters" role="group" aria-label="Filter posts">' +
            filters.map(function (filter) {
                return '<button class="circle-filter' + (state.circleFilter === filter ? " selected" : "") +
                    '" type="button" data-circle-filter="' + escapeHtml(filter) + '">' +
                    escapeHtml(filter) + "</button>";
            }).join("") +
            "</div>";
    }

    function circleFeedHtml() {
        if (!state.circleReady) {
            return '<p class="circle-empty">Loading the Circle…</p>';
        }
        var posts = (state.circlePosts || []).filter(function (post) {
            return state.circleFilter === "All" || post.category === state.circleFilter;
        });
        if (!posts.length) {
            return '<p class="circle-empty">No notes in this part of the Circle yet.</p>';
        }
        return '<div class="circle-feed">' + posts.map(function (post) {
            return '<article class="circle-post">' +
                '<div class="circle-post-top">' +
                "<div><span class=\"circle-author\">" + escapeHtml(firstNameOf(post.author_name)) + "</span>" +
                (post.is_coach ? '<span class="coach-badge">Coach</span>' : "") +
                "</div>" +
                (isBenCoach()
                    ? '<button class="tiny-btn danger" type="button" data-circle-remove="' +
                        escapeHtml(post.id) + '">Remove</button>'
                    : "") +
                "</div>" +
                '<p class="circle-meta"><span class="circle-pill">' + escapeHtml(post.category || "") +
                "</span> · " + escapeHtml(formatPostWhen(post.created_at)) + "</p>" +
                '<p class="circle-post-body">' + escapeHtml(post.body || "") + "</p>" +
                "</article>";
        }).join("") + "</div>";
    }

    function renderHome(profile) {
        refreshHomeFeeds(false);
        rememberActiveDate();
        var firstName = firstNameOf(profile && profile.name);
        viewEl.innerHTML =
            '<div class="card home-hero">' +
            "<h1>" + greetingForHour() + ", " + escapeHtml(firstName) + "</h1>" +
            '<p class="home-date">' + escapeHtml(formatHomeDate(new Date())) + "</p>" +
            currentFocusHtml() +
            '<button class="btn" type="button" data-nav="today">Begin the Day →</button>' +
            "</div>" +
            privateNoteCardHtml() +
            homepageGuidanceHtml() +
            '<div class="card circle-card">' +
            "<h2>Companion Circle</h2>" +
            circleComposerHtml() +
            circleFiltersHtml() +
            circleFeedHtml() +
            "</div>";
    }

    function shareCirclePost() {
        captureHomeDraft();
        var body = String(state.circleBody || "").trim();
        if (!body) {
            state.circleStatus = "Write a short note before sharing.";
            state.circleStatusError = true;
            render();
            return;
        }
        var session = getSession();
        var profile = getProfile();
        if (!session || !window.AltioraCloud || typeof window.AltioraCloud.createCommunityPost !== "function") {
            state.circleStatus = "Could not share that note. Try again in a moment.";
            state.circleStatusError = true;
            render();
            return;
        }
        state.circleBusy = true;
        state.circleStatus = "";
        state.circleStatusError = false;
        render();
        currentClientKey().then(function (key) {
            return window.AltioraCloud.createCommunityPost(
                key,
                firstNameOf((profile && profile.name) || session.name),
                state.circleCategory || "Encouragement",
                body
            );
        }).then(function (result) {
            state.circleBusy = false;
            if (!result || !result.ok) {
                state.circleStatus = (result && result.error) || "Could not share that note. Try again in a moment.";
                state.circleStatusError = true;
                render();
                return;
            }
            state.circleBody = "";
            state.circleStatus = "Shared with the Circle.";
            state.circleStatusError = false;
            state.circleReady = false;
            ensureCommunityPosts(true);
            render();
        }).catch(function () {
            state.circleBusy = false;
            state.circleStatus = "Could not share that note. Try again in a moment.";
            state.circleStatusError = true;
            render();
        });
    }

    function removeCirclePost(postId) {
        if (!isBenCoach() || !postId) return;
        if (!window.confirm("Remove this post from the Companion Circle?")) return;
        currentClientKey().then(function (key) {
            return window.AltioraCloud.deleteCommunityPost(key, postId);
        }).then(function (result) {
            if (!result || !result.ok) {
                state.circleStatus = (result && result.error) || "Could not remove that post. Try again in a moment.";
                state.circleStatusError = true;
                render();
                return;
            }
            state.circlePosts = (state.circlePosts || []).filter(function (post) {
                return post.id !== postId;
            });
            render();
        }).catch(function () {
            state.circleStatus = "Could not remove that post. Try again in a moment.";
            state.circleStatusError = true;
            render();
        });
    }

    function selectedPrivateRecipient() {
        var clients = window.ALTIORA_CLIENTS || [];
        for (var i = 0; i < clients.length; i += 1) {
            if (clientRecipientKey(clients[i]) === state.privateRecipientKey) return clients[i];
        }
        return null;
    }

    function sendPrivateMemberMessage() {
        if (!isBenCoach() || state.privateUploadBusy) return;
        capturePrivateDraft();
        var recipient = selectedPrivateRecipient();
        if (!recipient || !state.privateRecipientKey) {
            state.privateUploadStatus = "Choose a member before sending.";
            render();
            return;
        }
        var body = String(state.privateBody || "").trim();
        if (!body && !privateUploadFile) {
            state.privateUploadStatus = "Add a message, audio clip, or video clip before sending.";
            render();
            return;
        }
        if (privateUploadFile && privateUploadFile.size > GUIDANCE_CLIP_MAX_BYTES) {
            state.privateUploadStatus = "That clip is over 50 MB. Choose a smaller file.";
            render();
            return;
        }
        var mediaType = "text";
        if (privateUploadFile) {
            var mime = String(privateUploadFile.type || "").toLowerCase();
            mediaType = mime.indexOf("video/") === 0 ? "video" : "audio";
        }
        state.privateUploadBusy = true;
        state.privateUploadStatus = "Sending...";
        render();
        currentClientKey().then(function (key) {
            return window.AltioraCloud.sendPrivateMessage(key, {
                recipient_key: state.privateRecipientKey,
                recipient_name: firstNameOf(recipient.name),
                title: state.privateTitle,
                body: body,
                media_type: mediaType,
                file: privateUploadFile
            });
        }).then(function (result) {
            state.privateUploadBusy = false;
            if (!result || !result.ok) {
                state.privateUploadStatus = (result && result.error) || "Could not send that message. Try again in a moment.";
                render();
                return;
            }
            privateUploadFile = null;
            state.privateUploadFileName = "";
            state.privateTitle = "";
            state.privateBody = "";
            state.privateUploadStatus = "Private message sent.";
            state.adminRecordPhase = "idle";
            state.adminRecordMode = "";
            state.sentPrivateReady = false;
            ensureSentPrivateMessages(true);
            render();
        }).catch(function () {
            state.privateUploadBusy = false;
            state.privateUploadStatus = "Could not send that message. Try again in a moment.";
            render();
        });
    }

    function deleteSentPrivateMessage(messageId) {
        if (!isBenCoach() || !messageId) return;
        if (!window.confirm("Delete this private message?")) return;
        currentClientKey().then(function (key) {
            return window.AltioraCloud.deletePrivateMessage(key, messageId);
        }).then(function (result) {
            if (!result || !result.ok) {
                state.privateUploadStatus = (result && result.error) || "Could not delete that message. Try again in a moment.";
                render();
                return;
            }
            state.sentPrivateMessages = (state.sentPrivateMessages || []).filter(function (message) {
                return message.id !== messageId;
            });
            render();
        }).catch(function () {
            state.privateUploadStatus = "Could not delete that message. Try again in a moment.";
            render();
        });
    }

    function readLastActiveDate() {
        try {
            return String(localStorage.getItem(LAST_ACTIVE_DATE_KEY) || "");
        } catch (err) {
            return "";
        }
    }

    function rememberActiveDate() {
        try {
            localStorage.setItem(LAST_ACTIVE_DATE_KEY, todayKey());
        } catch (err) {}
    }

    function handleDayRollover() {
        var today = todayKey();
        var last = readLastActiveDate();
        rememberActiveDate();
        if (!last || last === today) return false;
        if (!canOpenToday()) return false;
        persistCurrentDraft();
        refreshHomeFeeds(true);
        if (state.screen !== "home") {
            setScreen("home");
        } else {
            render();
        }
        return true;
    }

    function render() {
        captureDropdownScroll();
        if (state.dictateId) captureVisibleDraft();
        captureGuidanceUploadDraft();
        capturePrivateDraft();
        captureHomeDraft();
        captureLiveGuidanceMedia();
        stopDictation();
        var session = requireAuth();
        var profile = session ? getProfile() : null;
        renderTopActions(session);
        renderNav(session, profile);
        paintSyncStatus();

        if (!session) {
            renderGate();
            paintDropdownUi();
            return;
        }

        if (!profile.onboarded && state.screen !== "onboarding") {
            state.screen = "onboarding";
            state.selectedValues = profile.values.slice();
        }

        if (state.screen === "onboarding") renderOnboarding(profile);
        else if (state.screen === "home") renderHome(profile);
        else if (state.screen === "today") renderToday(profile);
        else if (state.screen === "morning") renderMorning(profile);
        else if (state.screen === "midday") renderMidday();
        else if (state.screen === "evening" || state.screen === "sleep") renderEvening();
        else if (state.screen === "reset") renderReset(profile);
        else if (state.screen === "goals") renderGoals();
        else if (state.screen === "history") renderHistory();
        else if (state.screen === "history-detail") renderHistoryDetail();
        else if (state.screen === "history-weekly") renderWeeklySummary();
        else if (state.screen === "values") renderValues(profile);
        else if (state.screen === "admin") renderAdmin();
        else renderHome(profile);
        if (state.screen === "today" && state.focusTimer.phase === "running") {
            startFocusTicker();
        }
        if (state.screen === "today" || state.screen === "home") bindLiveGuidanceMedia();
        paintDropdownUi();
        if (state.screen === "home" && state.highlightHomeMessage) {
            state.highlightHomeMessage = false;
            scrollToHomeMessage();
        }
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
        setScreen("home");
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
        stampSection(day.morning);
        saveDay(key, day);
        syncFocusTimerWithFirstMove();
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
        if (!multi) closeDropdown();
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
        if (form.id === "circle-form") {
            event.preventDefault();
            shareCirclePost();
            return;
        }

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
            state.screen = profile.onboarded ? "home" : "onboarding";
            state.selectedValues = profile.values.slice();
            render();
            runCloudSync();
            return;
        }

        if (form.id === "dichotomy-form") {
            event.preventDefault();
            captureVisibleDraft();
            persistFlowDraft("morning", morningDraftPayload());
            return;
        }

        if (form.id === "moves-form") {
            event.preventDefault();
            captureVisibleDraft();
            var moves = [{ text: form.move1.value.trim(), done: false }];
            if (form.move2.value.trim()) {
                moves.push({ text: form.move2.value.trim(), done: false });
            }
            var key = todayKey();
            var day = getDay(key);
            day.morning = stampSection({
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
            });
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
            middayDay.midday = stampSection({
                complete: true,
                mind: state.draft.mind,
                note: form.note.value.trim()
            });
            saveDay(middayKey, middayDay);
            clearFlowDraft("midday");
            state.draft = {};
            setScreen("today");
            return;
        }

        if (form.id === "evening-form" || form.id === "sleep-form") {
            event.preventDefault();
            captureVisibleDraft();
            var eveningKey = todayKey();
            var eveningDay = getDay(eveningKey);
            var previousEvening = eveningDay.evening || {};
            var previousSleep = eveningDay.sleep || {};
            var reflection = String((form.reflection && form.reflection.value) || state.draft.reflection || "").trim();
            var journal = String((form.journal && form.journal.value) || state.draft.journal || "").trim();
            eveningDay.evening = stampSection({
                complete: true,
                reflection: reflection,
                didWell: reflection || previousEvening.didWell || "",
                slipped: previousEvening.slipped || "",
                repeat: previousEvening.repeat || "",
                helpNext: previousEvening.helpNext || "",
                mood: state.draft.mood || "",
                energy: state.draft.energy || ""
            });
            eveningDay.sleep = stampSection({
                complete: true,
                savedAt: Date.now(),
                goalsNote: previousSleep.goalsNote || state.draft.goalsNote || "",
                journal: journal
            });
            eveningDay.sleepUnload = form.sleepUnload ? form.sleepUnload.value.trim() : String(state.draft.sleepUnload || eveningDay.sleepUnload || "").trim();
            saveDay(eveningKey, eveningDay);
            clearFlowDraft("evening");
            clearFlowDraft("sleep");
            state.draft = {};
            setScreen("today");
            return;
        }

        if (form.id === "goal-form") {
            event.preventDefault();
            captureGoalsDraft();
            var text = String(form.text.value || "").trim();
            if (!text) {
                state.error = "Write a short intention, or tap a starter.";
                render();
                return;
            }
            var goals = getGoals();
            var level = state.goalLevel || "monthly";
            var targetDate = form.targetDate ? form.targetDate.value : "";
            if (state.goalEditId) {
                goals[level] = goals[level].map(function (goal) {
                    if (goal.id !== state.goalEditId) return goal;
                    return {
                        id: goal.id,
                        text: text,
                        done: Boolean(goal.done),
                        targetDate: targetDate || "",
                        createdAt: goal.createdAt,
                        updatedAt: Date.now()
                    };
                });
            } else {
                goals[level].push({
                    id: newId("goal"),
                    text: text,
                    done: false,
                    targetDate: targetDate || "",
                    createdAt: Date.now(),
                    updatedAt: Date.now()
                });
            }
            saveGoals(goals);
            state.goalEditId = null;
            state.goalDraft = { text: "", targetDate: "" };
            state.error = "";
            render();
            return;
        }

        if (form.id === "plan-form") {
            event.preventDefault();
            captureGoalsDraft();
            var title = String(form.title.value || "").trim();
            if (!title) {
                state.error = "Add a short title for this plan or reminder.";
                render();
                return;
            }
            var plans = getPlans();
            var payload = {
                title: title,
                time: form.time.value || "",
                note: form.note.value.trim(),
                date: state.selectedDate || todayKey()
            };
            if (state.planEditId) {
                plans = plans.map(function (plan) {
                    if (plan.id !== state.planEditId) return plan;
                    return {
                        id: plan.id,
                        date: plan.date,
                        title: payload.title,
                        time: payload.time,
                        note: payload.note,
                        createdAt: plan.createdAt,
                        updatedAt: Date.now()
                    };
                });
            } else {
                plans.push({
                    id: newId("plan"),
                    date: payload.date,
                    title: payload.title,
                    time: payload.time,
                    note: payload.note,
                    createdAt: Date.now(),
                    updatedAt: Date.now()
                });
            }
            savePlans(plans);
            state.planEditId = null;
            state.planDraft = { title: "", time: "", note: "" };
            render();
        }
    });

    document.addEventListener("click", function (event) {
        var brand = event.target.closest(".brand");
        if (brand) {
            event.preventDefault();
            goToHomeFromBrand();
            return;
        }

        var gcal = event.target.closest("[data-gcal]");
        if (gcal) {
            event.preventDefault();
            var gcalEvent = eventFromSyncId(gcal.getAttribute("data-gcal"));
            if (gcalEvent) {
                window.open(googleCalendarUrl(gcalEvent.title, gcalEvent.date, gcalEvent.time, gcalEvent.details), "_blank", "noopener,noreferrer");
            }
            return;
        }

        var target = event.target.closest("[data-action], [data-value], [data-flow], [data-nav], [data-direction], [data-mind], [data-history], [data-move], [data-mood], [data-energy], [data-chip], [data-move-suggestion], [data-grounding], [data-listen], [data-guidance-listen], [data-dictate], [data-goal-level], [data-goal-starter], [data-goal-edit], [data-goal-complete], [data-goal-remove], [data-cal-day], [data-cal-nav], [data-plan-edit], [data-plan-remove], [data-ics], [data-dropdown-toggle], [data-focus-min], [data-breath-mode], [data-circle-cat], [data-circle-filter], [data-circle-remove], [data-admin-panel], [data-private-delete]");
        if (!target) return;

        if (target.hasAttribute("data-dropdown-toggle")) {
            captureVisibleDraft();
            captureGoalsDraft();
            var dropdownId = target.getAttribute("data-dropdown-toggle");
            if (state.openDropdown === dropdownId) closeDropdown();
            else {
                state.openDropdown = dropdownId;
                dropdownPanelScroll = 0;
                dropdownJustOpened = true;
            }
            render();
            return;
        }

        if (target.hasAttribute("data-dictate")) {
            startDictation(target.getAttribute("data-dictate"));
            return;
        }

        if (target.hasAttribute("data-listen")) {
            speakOrStop(target.getAttribute("data-listen"), target.getAttribute("data-listen-text"));
            return;
        }

        if (target.hasAttribute("data-guidance-listen")) {
            toggleGuidanceListen();
            return;
        }

        if (target.hasAttribute("data-goal-level")) {
            captureGoalsDraft();
            state.goalLevel = target.getAttribute("data-goal-level");
            state.goalEditId = null;
            state.goalDraft = { text: "", targetDate: "" };
            state.error = "";
            render();
            return;
        }

        if (target.hasAttribute("data-breath-mode")) {
            var nextMode = target.getAttribute("data-breath-mode");
            if (!BREATH_MODES[nextMode]) return;
            if (state.resetTimer.mode === nextMode && !state.resetTimer.running && !state.resetTimer.complete && state.resetTimer.elapsedMs === 0) {
                return;
            }
            resetBreathSession(true);
            state.resetTimer.mode = nextMode;
            render();
            return;
        }

        if (target.hasAttribute("data-goal-starter")) {
            captureGoalsDraft();
            state.goalDraft = state.goalDraft || { text: "", targetDate: "" };
            state.goalDraft.text = target.getAttribute("data-goal-starter");
            closeDropdown();
            render();
            return;
        }

        if (target.hasAttribute("data-goal-complete") || target.hasAttribute("data-goal-edit") || target.hasAttribute("data-goal-remove")) {
            captureGoalsDraft();
            var goalId = target.getAttribute("data-goal-complete") || target.getAttribute("data-goal-edit") || target.getAttribute("data-goal-remove");
            var goalStore = getGoals();
            var goalLevel = state.goalLevel || "monthly";
            if (target.hasAttribute("data-goal-complete")) {
                goalStore[goalLevel] = goalStore[goalLevel].map(function (goal) {
                    if (goal.id !== goalId) return goal;
                    goal.done = !goal.done;
                    goal.updatedAt = Date.now();
                    return goal;
                });
                saveGoals(goalStore);
            } else if (target.hasAttribute("data-goal-remove")) {
                goalStore[goalLevel] = goalStore[goalLevel].filter(function (goal) {
                    return goal.id !== goalId;
                });
                saveGoals(goalStore);
                markDeleted("goals", goalId);
                if (state.goalEditId === goalId) {
                    state.goalEditId = null;
                    state.goalDraft = { text: "", targetDate: "" };
                }
            } else {
                var editingGoal = goalStore[goalLevel].filter(function (goal) { return goal.id === goalId; })[0];
                if (editingGoal) {
                    state.goalEditId = editingGoal.id;
                    state.goalDraft = { text: editingGoal.text, targetDate: editingGoal.targetDate || "" };
                }
            }
            render();
            return;
        }

        if (target.hasAttribute("data-cal-nav")) {
            captureGoalsDraft();
            ensureCalendarState();
            var delta = Number(target.getAttribute("data-cal-nav"));
            var nextMonth = new Date(state.calYear, state.calMonth + delta, 1);
            state.calYear = nextMonth.getFullYear();
            state.calMonth = nextMonth.getMonth();
            render();
            return;
        }

        if (target.hasAttribute("data-cal-day")) {
            captureGoalsDraft();
            state.selectedDate = target.getAttribute("data-cal-day");
            state.planEditId = null;
            state.planDraft = { title: "", time: "", note: "" };
            render();
            return;
        }

        if (target.hasAttribute("data-plan-edit") || target.hasAttribute("data-plan-remove")) {
            captureGoalsDraft();
            var planId = target.getAttribute("data-plan-edit") || target.getAttribute("data-plan-remove");
            if (target.hasAttribute("data-plan-remove")) {
                savePlans(getPlans().filter(function (plan) { return plan.id !== planId; }));
                markDeleted("plans", planId);
                if (state.planEditId === planId) {
                    state.planEditId = null;
                    state.planDraft = { title: "", time: "", note: "" };
                }
            } else {
                var editingPlan = getPlans().filter(function (plan) { return plan.id === planId; })[0];
                if (editingPlan) {
                    state.planEditId = editingPlan.id;
                    state.selectedDate = editingPlan.date;
                    state.planDraft = { title: editingPlan.title, time: editingPlan.time || "", note: editingPlan.note || "" };
                }
            }
            render();
            return;
        }

        if (target.hasAttribute("data-ics")) {
            var icsEvent = eventFromSyncId(target.getAttribute("data-ics"));
            if (icsEvent) {
                downloadIcs("altiora-" + icsEvent.date + ".ics", buildIcs(icsEvent.title, icsEvent.date, icsEvent.time, icsEvent.details));
            }
            return;
        }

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
            closeDropdown();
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
            closeDropdown();
            render();
            return;
        }

        if (target.hasAttribute("data-action")) {
            var action = target.getAttribute("data-action");
            if (action === "sign-out") {
                persistCurrentDraft();
                stopSpeech();
                stopDictation();
                resetFocusTimer(false);
                state.focusNote = "";
                stopAdminCapture(true);
                clearSession();
                state.screen = "gate";
                state.draft = {};
                state.guidanceUploadOpen = false;
                state.guidanceUploadTitle = "";
                state.guidanceUploadNote = "";
                state.guidanceUploadStatus = "";
                state.guidanceUploadBusy = false;
                state.guidanceUploadFileName = "";
                guidanceUploadFile = null;
                render();
            } else if (action === "save-values") {
                saveValues();
            } else if (action === "save-moves") {
                saveTodayMoves();
            } else if (action === "open-admin") {
                openAdminScreen();
            } else if (action === "record-admin-audio" || action === "rerecord-admin-audio") {
                startAdminRecording("audio", state.adminPanel === "private" ? "private" : "community");
            } else if (action === "record-admin-video" || action === "rerecord-admin-video") {
                startAdminRecording("video", state.adminPanel === "private" ? "private" : "community");
            } else if (action === "stop-admin-record") {
                stopAdminRecording();
            } else if (action === "publish-guidance-clip") {
                publishGuidanceClip();
            } else if (action === "remove-guidance-clip") {
                removeGuidanceClip();
            } else if (action === "send-private-message") {
                sendPrivateMemberMessage();
            } else if (action === "open-reset") {
                state.resetGrounding = "";
                setScreen("reset");
            } else if (action === "open-monthly-focus") {
                state.goalLevel = "monthly";
                setScreen("goals");
            } else if (action === "open-current-focus") {
                var primary = getPrimaryGoal();
                state.goalLevel = primary && primary.level ? primary.level : "monthly";
                setScreen("goals");
            } else if (action === "open-weekly") {
                setScreen("history-weekly");
            } else if (action === "export-weekly") {
                setScreen("history-weekly");
            } else if (action === "toggle-backup") {
                state.backupOpen = !state.backupOpen;
                render();
            } else if (action === "toggle-go-deeper") {
                captureVisibleDraft();
                state.morningGoDeeper = !state.morningGoDeeper;
                persistFlowDraft("morning", morningDraftPayload());
                render();
            } else if (action === "open-home-message") {
                persistCurrentDraft();
                state.draft = {};
                state.highlightHomeMessage = true;
                setScreen("home", { highlightMessage: true });
            } else if (action === "copy-weekly") {
                copyWeeklySummary();
            } else if (action === "download-weekly") {
                downloadWeeklySummary();
            } else if (action === "print-weekly") {
                window.print();
            } else if (action === "share-week") {
                shareWeekWithBen();
            } else if (action === "save-my-why") {
                var whyField = document.getElementById("my-why-text");
                var whyText = whyField ? whyField.value.trim() : String(state.myWhyDraft || "").trim();
                if (!whyText) {
                    state.myWhyEditing = true;
                    state.myWhyDraft = "";
                    render();
                    return;
                }
                saveMyWhy(whyText);
                state.myWhyEditing = false;
                state.myWhyDraft = "";
                render();
            } else if (action === "edit-my-why") {
                state.myWhyEditing = true;
                state.myWhyDraft = getMyWhy();
                render();
                var editField = document.getElementById("my-why-text");
                if (editField) editField.focus();
            } else if (action === "cancel-my-why") {
                state.myWhyEditing = false;
                state.myWhyDraft = "";
                render();
            } else if (action === "export-backup") {
                exportBackup();
            } else if (action === "import-backup") {
                var backupInput = document.getElementById("backup-file");
                if (backupInput) backupInput.click();
            } else if (action === "cancel-goal-edit") {
                state.goalEditId = null;
                state.goalDraft = { text: "", targetDate: "" };
                render();
            } else if (action === "cancel-plan-edit") {
                state.planEditId = null;
                state.planDraft = { title: "", time: "", note: "" };
                render();
            } else if (action === "breath-start" || action === "breath-again") {
                resetBreathSession(true);
                state.resetTimer.running = true;
                state.resetTimer.startedAt = Date.now();
                render();
            } else if (action === "breath-stop") {
                resetBreathSession(true);
                render();
            } else if (action === "open-focus-timer") {
                state.focusNote = "";
                window.clearTimeout(focusNoteTimer);
                if (state.focusTimer.phase === "idle") {
                    state.focusTimer.remainingMs = focusDurationMs(state.focusTimer.durationMin || DEFAULT_FOCUS_MIN);
                }
                state.focusTimer.open = true;
                render();
            } else if (action === "focus-start") {
                var startMs = focusDurationMs(state.focusTimer.durationMin || DEFAULT_FOCUS_MIN);
                state.focusTimer.open = true;
                state.focusTimer.phase = "running";
                state.focusTimer.remainingMs = startMs;
                state.focusTimer.endsAt = Date.now() + startMs;
                render();
            } else if (action === "focus-pause-resume") {
                if (state.focusTimer.phase === "running") {
                    state.focusTimer.remainingMs = currentFocusRemaining();
                    state.focusTimer.endsAt = null;
                    state.focusTimer.phase = "paused";
                    clearFocusTicker();
                    render();
                } else if (state.focusTimer.phase === "paused") {
                    state.focusTimer.endsAt = Date.now() + Math.max(0, state.focusTimer.remainingMs);
                    state.focusTimer.phase = "running";
                    render();
                }
            } else if (action === "focus-done-early") {
                finishFocusTimer(false);
            } else if (action === "focus-cancel") {
                resetFocusTimer(false);
                render();
            } else if (action === "focus-yes") {
                completeFirstMorningMove();
                resetFocusTimer(false);
                showFocusNote("Done. One honest move completed.");
                render();
            } else if (action === "focus-not-yet") {
                resetFocusTimer(false);
                showFocusNote("That's okay. Starting counts—you can come back to it anytime.");
                render();
            } else if (action === "use-parked-move") {
                applyParkedTextToFirstMove(parkedUnloadForToday());
                render();
            } else if (action === "dismiss-parked-unload") {
                markParkedUnloadHandled();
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
                captureVisibleDraft();
                state.morningStep = "direction";
                persistFlowDraft("morning", morningDraftPayload());
                render();
            } else if (action === "save-direction") {
                captureVisibleDraft();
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
            } else if (flow === "evening" || flow === "sleep") {
                restoreEveningDraft();
                flow = "evening";
            } else if (flow === "midday") {
                var middayDraft = getDraftStore().midday;
                var existingMidday = getDay(todayKey()).midday;
                state.draft = middayDraft || (existingMidday && existingMidday.complete ? { mind: existingMidday.mind, note: existingMidday.note || "" } : {});
            }
            setScreen(flow);
            return;
        }

        if (target.hasAttribute("data-nav")) {
            persistCurrentDraft();
            var nav = target.getAttribute("data-nav");
            if (nav === "values") state.selectedValues = [];
            if (nav === "today" || nav === "home") state.draft = {};
            if (nav === "goals") {
                state.goalLevel = state.goalLevel || "monthly";
                ensureCalendarState();
            }
            setScreen(nav);
            return;
        }

        if (target.hasAttribute("data-circle-cat")) {
            captureHomeDraft();
            state.circleCategory = target.getAttribute("data-circle-cat");
            render();
            return;
        }

        if (target.hasAttribute("data-circle-filter")) {
            captureHomeDraft();
            state.circleFilter = target.getAttribute("data-circle-filter");
            render();
            return;
        }

        if (target.hasAttribute("data-circle-remove")) {
            removeCirclePost(target.getAttribute("data-circle-remove"));
            return;
        }

        if (target.hasAttribute("data-admin-panel")) {
            captureGuidanceUploadDraft();
            capturePrivateDraft();
            stopAdminCapture(false);
            state.adminPanel = target.getAttribute("data-admin-panel") === "private" ? "private" : "community";
            if (state.adminPanel === "private") {
                ensureRecipientKeys();
                ensureSentPrivateMessages();
            }
            render();
            return;
        }

        if (target.hasAttribute("data-private-delete")) {
            deleteSentPrivateMessage(target.getAttribute("data-private-delete"));
            return;
        }

        if (target.hasAttribute("data-direction")) {
            captureVisibleDraft();
            state.draft.direction = target.getAttribute("data-direction");
            state.draft.directionCustom = "";
            persistFlowDraft("morning", morningDraftPayload());
            closeDropdown();
            render();
            return;
        }

        if (target.hasAttribute("data-mind")) {
            state.draft.mind = target.getAttribute("data-mind");
            var note = document.getElementById("midday-note");
            if (note) state.draft.note = note.value;
            persistFlowDraft("midday", { mind: state.draft.mind, note: state.draft.note || "" });
            closeDropdown();
            render();
            return;
        }

        if (target.hasAttribute("data-focus-min")) {
            if (state.focusTimer.phase !== "idle") return;
            var minutes = Number(target.getAttribute("data-focus-min"));
            if (FOCUS_DURATIONS.indexOf(minutes) === -1) return;
            state.focusTimer.durationMin = minutes;
            state.focusTimer.remainingMs = focusDurationMs(minutes);
            render();
            return;
        }

        if (target.hasAttribute("data-history")) {
            state.historyDate = target.getAttribute("data-history");
            setScreen("history-detail");
        }
    });

    document.addEventListener("click", function (event) {
        if (!state.openDropdown) return;
        if (clickedInsideDropdown(event)) return;
        captureVisibleDraft();
        captureGoalsDraft();
        dismissOpenDropdownDom();
    });

    document.addEventListener("keydown", function (event) {
        if (event.key !== "Escape" || !state.openDropdown) return;
        captureVisibleDraft();
        captureGoalsDraft();
        closeDropdown();
        render();
    });

    document.addEventListener("input", function (event) {
        if (event.target.id === "guidance-clip-title" || event.target.id === "guidance-clip-note") {
            captureGuidanceUploadDraft();
            return;
        }
        if (event.target.id === "circle-body") {
            captureHomeDraft();
            return;
        }
        if (event.target.id === "private-title" || event.target.id === "private-body") {
            capturePrivateDraft();
            return;
        }
        if (!event.target.matches("textarea, input[type='text'], input[type='date'], input[type='time']")) return;
        if (state.dictateId && event.target.id === state.dictateId && !dictateSession.applying) {
            stopDictation();
            showDictateNote(event.target.id, "");
        }
        if (state.screen === "gate" || state.screen === "onboarding" || state.screen === "values") return;
        if (state.screen === "goals") {
            captureGoalsDraft();
            return;
        }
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
        if (input.id === "backup-file") {
            var file = input.files && input.files[0];
            input.value = "";
            importBackupFile(file);
            return;
        }
        if (input.id === "guidance-clip-file") {
            captureGuidanceUploadDraft();
            guidanceUploadFile = input.files && input.files[0] ? input.files[0] : null;
            state.guidanceUploadFileName = guidanceUploadFile ? guidanceUploadFile.name : "";
            state.guidanceUploadStatus = "";
            state.adminRecordMode = "";
            state.adminRecordPhase = "idle";
            state.adminRecordMs = 0;
            revokeAdminPreview();
            render();
            return;
        }
        if (input.id === "private-clip-file") {
            capturePrivateDraft();
            privateUploadFile = input.files && input.files[0] ? input.files[0] : null;
            state.privateUploadFileName = privateUploadFile ? privateUploadFile.name : "";
            state.privateUploadStatus = "";
            state.adminRecordMode = "";
            state.adminRecordPhase = "idle";
            state.adminRecordMs = 0;
            state.adminRecordTarget = "private";
            revokeAdminPreview();
            render();
            return;
        }
        if (input.id === "private-recipient") {
            capturePrivateDraft();
            return;
        }
        if (!input.matches("[data-move]")) return;
        if (state.screen === "sleep" || state.screen === "evening") captureSleepDraft();
        var key = todayKey();
        var day = getDay(key);
        if (!day.morning || !day.morning.moves) return;
        var index = Number(input.getAttribute("data-move"));
        day.morning.moves[index].done = input.checked;
        stampSection(day.morning);
        saveDay(key, day);
        if (index === 0) syncFocusTimerWithFirstMove();
        render();
    });

    window.addEventListener("pagehide", function () {
        stopSpeech();
        stopDictation();
        stopAdminCapture(false);
        persistCurrentDraft();
        clearFocusTicker();
        resetBreathSession(true);
    });
    window.addEventListener("pageshow", function () {
        resumeFocusTimerIfNeeded();
    });
    document.addEventListener("visibilitychange", function () {
        if (document.visibilityState === "visible") {
            handleDayRollover();
            resumeFocusTimerIfNeeded();
        }
    });
    window.addEventListener("focus", function () {
        handleDayRollover();
    });
    window.addEventListener("hashchange", function () {
        if (!canOpenToday()) return;
        var hash = String(window.location.hash || "").replace(/^#/, "").toLowerCase();
        if (hash === "sleep" || hash === "evening") {
            persistCurrentDraft();
            restoreEveningDraft();
            setScreen("evening");
        }
    });
    window.addEventListener("beforeunload", persistCurrentDraft);

    if (window.AltioraCloud && typeof window.AltioraCloud.onStatus === "function") {
        window.AltioraCloud.onStatus(function () {
            paintSyncStatus();
        });
    }

    window.addEventListener("online", function () {
        if (getSession()) runCloudSync();
        else paintSyncStatus();
    });
    window.addEventListener("offline", paintSyncStatus);

    if ("serviceWorker" in navigator) {
        window.addEventListener("load", function () {
            navigator.serviceWorker.register("sw.js?v=29", { scope: "./" }).catch(function () {});
        });
    }

    var session = getSession();
    if (session && findClient(session.email, session.code)) {
        var profile = getProfile();
        state.screen = profile && profile.onboarded ? "home" : "onboarding";
        var hash = String(window.location.hash || "").replace(/^#/, "").toLowerCase();
        if (profile && profile.onboarded && (hash === "sleep" || hash === "evening")) {
            restoreEveningDraft();
            state.screen = "evening";
        }
    }
    handleDayRollover();
    render();
    if (session && findClient(session.email, session.code)) {
        runCloudSync();
    }
})();
