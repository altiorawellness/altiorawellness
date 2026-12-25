/**
 * Ben's daily 60-second guidance for Altiora Companion.
 * Thirty-one original entries. Today's card is chosen from the local
 * calendar date: day-of-year modulo the number of entries.
 *
 * audioUrl is left empty so Ben can drop in a recorded clip later
 * without changing the Today card.
 */
(function () {
    "use strict";

    var ENTRIES = [
        {
            id: "guidance-01",
            theme: "Clarity",
            title: "Name what is yours",
            body: "A crowded mind usually mixes two piles: what you can do something about, and what you cannot. Sorting them is not cold. It is how you stop spending the morning on weather, other people's moods, and yesterday. Put your attention on the next honest action that belongs to you.",
            cue: "Write one thing you can influence today, and leave the rest unnamed for now.",
            audioUrl: ""
        },
        {
            id: "guidance-02",
            theme: "Steadiness",
            title: "Keep a smaller pace",
            body: "Recovery does not ask you to feel ready. It asks you to stay in the day you actually have. When the urge is to rush, shrink the frame: one meal, one conversation, one kept promise. Steady is quieter than motivated, and it lasts longer.",
            cue: "Choose a pace you can still keep at four this afternoon.",
            audioUrl: ""
        },
        {
            id: "guidance-03",
            theme: "Direction",
            title: "Pick today's heading",
            body: "You do not need a new life plan before breakfast. You need a heading you can remember when the day gets noisy. A short direction — calm, honest, present, useful — is enough to measure the next choice against. Without a heading, every impulse looks like a plan.",
            cue: "Say today's heading in one line before you open anything else.",
            audioUrl: ""
        },
        {
            id: "guidance-04",
            theme: "Courage",
            title: "Do the small hard thing",
            body: "Courage here is rarely dramatic. It is the call you have been postponing, the truth said without a speech, the meeting you attend while your stomach is tight. Waiting to feel brave usually means waiting past the moment. Take the step while it is still small.",
            cue: "Name the one avoided task and start it before noon.",
            audioUrl: ""
        },
        {
            id: "guidance-05",
            theme: "Integrity",
            title: "Keep the private promise",
            body: "The promises no one else hears still shape the person you become. If you told yourself you would pause, go to bed, or leave the drink alone, that word is part of your name. Integrity is not a mood. It is doing the quiet thing you already agreed to.",
            cue: "Keep one promise today that only you will know about.",
            audioUrl: ""
        },
        {
            id: "guidance-06",
            theme: "Humility",
            title: "You do not know it all",
            body: "A closed mind feels strong and stays stuck. Humility is the willingness to be corrected, to ask, and to admit the last plan was incomplete. You can hold your dignity and still be a beginner in this hour. That is how people actually change.",
            cue: "Ask one person a real question, then listen without defending.",
            audioUrl: ""
        },
        {
            id: "guidance-07",
            theme: "Honesty",
            title: "Say the plain sentence",
            body: "Most trouble grows in the gap between what happened and the story you tell about it. Honesty is shorter than the story, and you can be kind while still being exact. If you slipped, name it; if you kept your word, name that too, without decoration.",
            cue: "Tell the truth once today in fewer words than usual.",
            audioUrl: ""
        },
        {
            id: "guidance-08",
            theme: "Perseverance",
            title: "Return without a speech",
            body: "Missing a day is ordinary. The useful skill is coming back without a trial in your head, because you do not owe yourself a lecture. You owe the next clean hour, and perseverance is less about intensity than about refusing to turn a stumble into a new identity.",
            cue: "If you drifted, restart with the next small move, not a verdict.",
            audioUrl: ""
        },
        {
            id: "guidance-09",
            theme: "Grace",
            title: "Leave room to be human",
            body: "High standards help, and contempt does not. You can take responsibility and still refuse to grind yourself down. Grace is the decision to correct course without adding shame as a second injury, because shame rarely produces the next good hour.",
            cue: "When you notice a harsh inner line, replace it with the next useful action.",
            audioUrl: ""
        },
        {
            id: "guidance-10",
            theme: "Purpose",
            title: "Remember who this serves",
            body: "A day with no purpose fills itself with whatever is loudest. Purpose can be close to the ground: the people who count on your steadiness, the work that needs a clear head, the life you said you wanted. Keep that picture near when a cheap relief offers itself.",
            cue: "Name one person or duty that benefits if you stay steady today.",
            audioUrl: ""
        },
        {
            id: "guidance-11",
            theme: "Commitment",
            title: "Decide once, then act",
            body: "Reopening the same decision all day is exhausting. Commitment is making a clean choice in the morning and treating later bargaining as noise. You can still change course if new facts arrive. You do not need to renegotiate with every passing urge.",
            cue: "Make today's main commitment once, then stop debating it.",
            audioUrl: ""
        },
        {
            id: "guidance-12",
            theme: "Wisdom",
            title: "Wait for the second thought",
            body: "The first thought is often heat, habit, or fear. Wisdom is the pause that lets a second thought arrive. You do not need a long meditation. One breath and a slower sentence can keep you from a mess that takes a week to clean up.",
            cue: "Before the next reply or purchase, wait long enough for one full breath.",
            audioUrl: ""
        },
        {
            id: "guidance-13",
            theme: "Clarity",
            title: "Separate fact from forecast",
            body: "The mind likes to treat a worry as if it already happened. Facts are what you can point to. Forecasts are guesses wearing a serious face. You can prepare for a hard conversation without living through it twelve times before lunch.",
            cue: "Write the fact of one worry, then write the forecast beside it.",
            audioUrl: ""
        },
        {
            id: "guidance-14",
            theme: "Steadiness",
            title: "Protect the ordinary hours",
            body: "Most of a good life is built in unremarkable hours: eating, walking, answering messages, going to bed. If those hours stay intact, a hard afternoon is less likely to take the whole day. Guard the ordinary on purpose.",
            cue: "Keep one ordinary routine today exactly as you planned it.",
            audioUrl: ""
        },
        {
            id: "guidance-15",
            theme: "Direction",
            title: "Let one no protect a yes",
            body: "Every yes spends attention you will not get back. Direction is as much about refusal as it is about effort. A clean no to a distraction is often the most useful sentence of the day, and it is a promise kept to the thing that matters.",
            cue: "Decline one request or scroll that would steal the hour you meant to keep.",
            audioUrl: ""
        },
        {
            id: "guidance-16",
            theme: "Courage",
            title: "Stay in the room",
            body: "Sometimes the brave move is not leaving and not exploding. It is remaining present while discomfort passes through. You can feel the heat, keep your feet on the floor, and still choose the next sentence. Leaving yourself is not the same as leaving the situation.",
            cue: "In the next tense moment, stay for one extra minute before you react.",
            audioUrl: ""
        },
        {
            id: "guidance-17",
            theme: "Integrity",
            title: "Close the private gap",
            body: "A split life is tiring: one face for other people, another for the hours no one sees. Integrity is closing that gap a little. You do not need a confession tour. You need your private conduct to be something you could stand behind in daylight.",
            cue: "Do one private action today the same way you would if someone you respect were watching.",
            audioUrl: ""
        },
        {
            id: "guidance-18",
            theme: "Humility",
            title: "Take the useful correction",
            body: "Pride wants to win the moment, while humility wants the better outcome. If someone points out a miss, you can thank them, check the facts, and adjust. Being teachable is how a person stays in contact with reality.",
            cue: "If you are corrected today, pause before explaining yourself.",
            audioUrl: ""
        },
        {
            id: "guidance-19",
            theme: "Honesty",
            title: "Stop negotiating with the urge",
            body: "An urge becomes stronger when you hold a long debate with it. Honesty is naming it as an urge, not as a need and not as a plan. You can feel the pull and still tell the truth: this is a wave, and waves pass if you do not feed them.",
            cue: "If an urge shows up, name it out loud as an urge and change rooms or tasks.",
            audioUrl: ""
        },
        {
            id: "guidance-20",
            theme: "Perseverance",
            title: "Count the next repetition",
            body: "Skill is built by returning to the same simple practice after it has become boring. The tenth honest morning looks a lot like the first, and that is how steadiness is made. Keep the repetition even when it no longer feels new.",
            cue: "Repeat one practice you already know, without upgrading it.",
            audioUrl: ""
        },
        {
            id: "guidance-21",
            theme: "Grace",
            title: "Repair without a performance",
            body: "If you were short, late, or unfair, a clean repair is better than a long apology speech. Say what you did, say what you will do next, and then do it. Grace toward yourself includes not turning the repair into another way to stay stuck in the mistake.",
            cue: "If a repair is owed, make it today in two plain sentences.",
            audioUrl: ""
        },
        {
            id: "guidance-22",
            theme: "Purpose",
            title: "Work that is worth finishing",
            body: "Purpose is easier to feel when a piece of work is actually completed. Half-done tasks leak attention all day. Choose one useful thing, finish it, and let that completion be enough evidence that the day had a spine.",
            cue: "Finish one useful task before you start a new one.",
            audioUrl: ""
        },
        {
            id: "guidance-23",
            theme: "Commitment",
            title: "Show up on the dull day",
            body: "Commitment is proven on the day you do not feel like it. Anyone can keep a practice when the mood is high. The quieter proof is opening the app, keeping the appointment, or taking the walk when nothing in you is cheering. That is the day that counts.",
            cue: "Do the planned practice even if you only give it ten honest minutes.",
            audioUrl: ""
        },
        {
            id: "guidance-24",
            theme: "Wisdom",
            title: "Ask what this costs later",
            body: "A short relief can send a long bill. Wisdom looks past the next twenty minutes and asks what tonight, tomorrow morning, and the people around you will inherit. You do not need fear. You need a longer view than the impulse has.",
            cue: "Before a tempting shortcut, name the cost it would hand you tomorrow morning.",
            audioUrl: ""
        },
        {
            id: "guidance-25",
            theme: "Clarity",
            title: "Put the day in order",
            body: "When everything feels urgent, nothing is. Clarity is ranking: what must happen, what can wait, and what is only noise. A short list beats a heroic attempt to carry the whole week in your head. Order is a kindness to a tired mind.",
            cue: "Write three items in order, then start the first one only.",
            audioUrl: ""
        },
        {
            id: "guidance-26",
            theme: "Steadiness",
            title: "Come back to the body",
            body: "A racing mind often lives a few seconds ahead of the room. Steadiness starts lower: feet, breath, the chair, the next sip of water. You are not trying to empty your thoughts. You are giving them a quieter place to land so the next choice is yours.",
            cue: "Set both feet down, take three slower breaths, then continue.",
            audioUrl: ""
        },
        {
            id: "guidance-27",
            theme: "Direction",
            title: "End the day on purpose",
            body: "A day without a close tends to leak into the night. Direction includes how you stop. Put tomorrow's first step on paper, set the phone down, and let the unfinished rest until morning. Sleep is part of the practice, not a leftover.",
            cue: "Before bed, write tomorrow's first move and then stop working.",
            audioUrl: ""
        },
        {
            id: "guidance-28",
            theme: "Courage",
            title: "Ask for the help you need",
            body: "Pride can dress itself up as independence and leave you alone with a problem that is too heavy. Asking for help is a courageous, practical act. Name what you need, ask a steady person, and let them answer. Isolation is not strength.",
            cue: "Ask one trusted person for a specific piece of help today.",
            audioUrl: ""
        },
        {
            id: "guidance-29",
            theme: "Honesty",
            title: "Tell yourself the real score",
            body: "Self-respect grows when the inner report matches the day. If you kept your word, you can say so without boasting. If you did not, you can say so without collapsing. An honest score is how tomorrow gets a fair start.",
            cue: "Tonight, write one true line about how you actually showed up.",
            audioUrl: ""
        },
        {
            id: "guidance-30",
            theme: "Commitment",
            title: "Keep faith with morning you",
            body: "The person who set the intention this morning deserves an ally by evening. Commitment is becoming that ally. When the later self wants to bargain, remember the earlier decision was made with a clearer head. Keep faith with that version of you.",
            cue: "Re-read this morning's intention once this afternoon and keep it.",
            audioUrl: ""
        },
        {
            id: "guidance-31",
            theme: "Wisdom",
            title: "Leave some things unfinished",
            body: "Not every open loop needs closing tonight. Wisdom knows the difference between a duty and a rumination, so finish what is due and set down what is only spinning. A rested mind will see more clearly than a mind that refused to stop.",
            cue: "Choose one unfinished worry to set down until morning.",
            audioUrl: ""
        }
    ];

    function localDayOfYear(date) {
        var d = date || new Date();
        var start = Date.UTC(d.getFullYear(), 0, 1);
        var today = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
        return Math.floor((today - start) / 86400000) + 1;
    }

    function guidanceForDate(date) {
        if (!ENTRIES.length) return null;
        var index = localDayOfYear(date) % ENTRIES.length;
        return ENTRIES[index];
    }

    window.ALTIORA_GUIDANCE = ENTRIES;
    window.ALTIORA_GUIDANCE_FOR_DATE = guidanceForDate;
})();
