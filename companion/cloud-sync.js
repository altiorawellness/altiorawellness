/**
 * Altiora Companion — fetch-based Supabase sync
 *
 * No SDK. When keys are empty, every call is a quiet no-op and the app
 * stays on localStorage. Network failures never throw into the UI.
 */
(function () {
    "use strict";

    var listeners = [];
    var status = {
        configured: false,
        state: "local",
        label: "Saved on this device"
    };

    function config() {
        var raw = window.ALTIORA_CLOUD || {};
        return {
            url: String(raw.SUPABASE_URL || "").trim().replace(/\/+$/, ""),
            key: String(raw.SUPABASE_ANON_KEY || "").trim()
        };
    }

    function isConfigured() {
        var cfg = config();
        return Boolean(cfg.url && cfg.key);
    }

    function labelFor(state) {
        if (state === "syncing") return "Syncing...";
        if (state === "synced") return "Synced to cloud";
        if (state === "offline") return "Offline — will sync";
        return "Saved on this device";
    }

    function setStatus(state) {
        status = {
            configured: isConfigured(),
            state: state,
            label: labelFor(state)
        };
        listeners.forEach(function (fn) {
            try { fn(status); } catch (err) {}
        });
    }

    function currentStatus() {
        if (!isConfigured()) {
            return {
                configured: false,
                state: "local",
                label: "Saved on this device"
            };
        }
        if (typeof navigator !== "undefined" && navigator.onLine === false) {
            return {
                configured: true,
                state: "offline",
                label: "Offline — will sync"
            };
        }
        return {
            configured: true,
            state: status.state === "local" ? "syncing" : status.state,
            label: labelFor(status.state === "local" ? "syncing" : status.state)
        };
    }

    function bytesToHex(buffer) {
        return Array.prototype.map.call(new Uint8Array(buffer), function (byte) {
            return byte.toString(16).padStart(2, "0");
        }).join("");
    }

    function fallbackHash(text) {
        var h1 = 2166136261;
        var h2 = 2166136261 ^ 0x9e3779b9;
        for (var i = 0; i < text.length; i += 1) {
            var code = text.charCodeAt(i);
            h1 ^= code;
            h1 = Math.imul(h1, 16777619);
            h2 ^= code + i;
            h2 = Math.imul(h2, 16777619);
        }
        var hex = (h1 >>> 0).toString(16).padStart(8, "0") + (h2 >>> 0).toString(16).padStart(8, "0");
        while (hex.length < 64) hex += hex;
        return hex.slice(0, 64);
    }

    function clientKey(email, code) {
        var material = "altiora.companion.v1|" +
            String(email || "").trim().toLowerCase() + "|" +
            String(code || "").replace(/\s+/g, "").toLowerCase();
        if (window.crypto && window.crypto.subtle && window.TextEncoder) {
            return window.crypto.subtle.digest("SHA-256", new TextEncoder().encode(material)).then(bytesToHex);
        }
        return Promise.resolve(fallbackHash(material));
    }

    function headers(clientKeyValue) {
        var cfg = config();
        return {
            apikey: cfg.key,
            Authorization: "Bearer " + cfg.key,
            "Content-Type": "application/json",
            "x-altiora-client-key": clientKeyValue
        };
    }

    function rpc(name, body, clientKeyValue) {
        var cfg = config();
        return fetch(cfg.url + "/rest/v1/rpc/" + name, {
            method: "POST",
            headers: headers(clientKeyValue),
            body: JSON.stringify(body)
        }).then(function (response) {
            if (!response.ok) {
                return response.text().then(function () {
                    throw new Error("sync-unavailable");
                });
            }
            if (response.status === 204) return null;
            return response.json();
        });
    }

    function pull(clientKeyValue) {
        if (!isConfigured()) return Promise.resolve(null);
        if (typeof navigator !== "undefined" && navigator.onLine === false) {
            setStatus("offline");
            return Promise.resolve(null);
        }
        setStatus("syncing");
        return rpc("companion_pull", { p_client_key: clientKeyValue }, clientKeyValue).then(function (result) {
            setStatus("synced");
            return result || null;
        }).catch(function () {
            setStatus("offline");
            return null;
        });
    }

    function push(clientKeyValue, payload, updatedAt, baseRevision) {
        if (!isConfigured()) return Promise.resolve(null);
        if (typeof navigator !== "undefined" && navigator.onLine === false) {
            setStatus("offline");
            return Promise.resolve(null);
        }
        setStatus("syncing");
        return rpc("companion_push", {
            p_client_key: clientKeyValue,
            p_payload: payload,
            p_updated_at: new Date(updatedAt || Date.now()).toISOString(),
            p_base_revision: Number(baseRevision) || 0
        }, clientKeyValue).then(function (result) {
            if (result && result.conflict) {
                setStatus("syncing");
                return result;
            }
            setStatus("synced");
            return result || { ok: true };
        }).catch(function () {
            setStatus("offline");
            return null;
        });
    }

    function onStatus(fn) {
        if (typeof fn === "function") listeners.push(fn);
    }

    function canReachCloud() {
        if (!isConfigured()) return false;
        if (typeof navigator !== "undefined" && navigator.onLine === false) return false;
        return true;
    }

    function publicHeaders() {
        var cfg = config();
        return {
            apikey: cfg.key,
            Authorization: "Bearer " + cfg.key
        };
    }

    function fetchLatestGuidanceClip() {
        if (!canReachCloud()) return Promise.resolve(null);
        var cfg = config();
        return fetch(cfg.url + "/rest/v1/guidance_clips?select=clip_date,title,note,media_type,public_url,mime_type,updated_at&order=updated_at.desc&limit=1", {
            method: "GET",
            headers: publicHeaders()
        }).then(function (response) {
            if (!response.ok) return null;
            return response.json();
        }).then(function (rows) {
            if (!rows || !rows.length) return null;
            return rows[0] || null;
        }).catch(function () {
            return null;
        });
    }

    function uploadGuidanceClip(clientKeyValue, file, title, note, clipDate) {
        if (!canReachCloud() || !clientKeyValue || !file) return Promise.resolve(null);
        var cfg = config();
        var body = new FormData();
        body.append("file", file);
        if (title) body.append("title", String(title));
        if (note) body.append("note", String(note));
        if (clipDate) body.append("clip_date", String(clipDate));
        var headers = publicHeaders();
        headers["x-altiora-client-key"] = clientKeyValue;
        return fetch(cfg.url + "/functions/v1/guidance-clip", {
            method: "POST",
            headers: headers,
            body: body
        }).then(function (response) {
            if (!response.ok) return null;
            return response.json();
        }).then(function (result) {
            if (!result || result.ok !== true) return null;
            return result.clip || result;
        }).catch(function () {
            return null;
        });
    }

    function deleteGuidanceClip(clientKeyValue, clipDate) {
        if (!canReachCloud() || !clientKeyValue || !clipDate) return Promise.resolve(null);
        var cfg = config();
        var headers = publicHeaders();
        headers["Content-Type"] = "application/json";
        headers["x-altiora-client-key"] = clientKeyValue;
        return fetch(cfg.url + "/functions/v1/guidance-clip", {
            method: "DELETE",
            headers: headers,
            body: JSON.stringify({ clip_date: clipDate })
        }).then(function (response) {
            if (!response.ok) return null;
            return response.json();
        }).then(function (result) {
            if (!result || result.ok !== true) return null;
            return result;
        }).catch(function () {
            return null;
        });
    }

    function memberHeaders(clientKeyValue) {
        var headers = publicHeaders();
        if (clientKeyValue) headers["x-altiora-client-key"] = clientKeyValue;
        return headers;
    }

    function readJsonSafe(response) {
        return response.json().catch(function () {
            return null;
        });
    }

    function normalizeMessageList(payload) {
        if (Array.isArray(payload)) return payload;
        if (payload && Array.isArray(payload.messages)) return payload.messages;
        return [];
    }

    function fetchCommunityPosts() {
        if (!canReachCloud()) return Promise.resolve([]);
        var cfg = config();
        return fetch(cfg.url + "/rest/v1/community_posts?select=id,author_name,is_coach,category,body,created_at&order=created_at.desc&limit=40", {
            method: "GET",
            headers: publicHeaders()
        }).then(function (response) {
            if (!response.ok) return [];
            return response.json();
        }).then(function (rows) {
            return Array.isArray(rows) ? rows : [];
        }).catch(function () {
            return [];
        });
    }

    function createCommunityPost(clientKeyValue, authorName, category, body) {
        if (!canReachCloud() || !clientKeyValue) {
            return Promise.resolve({ ok: false, error: "Could not share that note. Try again in a moment." });
        }
        var cfg = config();
        var headers = memberHeaders(clientKeyValue);
        headers["Content-Type"] = "application/json";
        return fetch(cfg.url + "/functions/v1/community-post", {
            method: "POST",
            headers: headers,
            body: JSON.stringify({
                author_name: authorName,
                category: category,
                body: body
            })
        }).then(function (response) {
            return readJsonSafe(response).then(function (result) {
                if (!response.ok || !result || result.ok !== true) {
                    return {
                        ok: false,
                        error: (result && result.error) || "Could not share that note. Try again in a moment."
                    };
                }
                return { ok: true, post: result.post || null };
            });
        }).catch(function () {
            return { ok: false, error: "Could not share that note. Try again in a moment." };
        });
    }

    function deleteCommunityPost(clientKeyValue, postId) {
        if (!canReachCloud() || !clientKeyValue || !postId) {
            return Promise.resolve({ ok: false, error: "Could not remove that post. Try again in a moment." });
        }
        var cfg = config();
        var headers = memberHeaders(clientKeyValue);
        headers["Content-Type"] = "application/json";
        return fetch(cfg.url + "/functions/v1/community-post?id=" + encodeURIComponent(postId), {
            method: "DELETE",
            headers: headers,
            body: JSON.stringify({ id: postId })
        }).then(function (response) {
            return readJsonSafe(response).then(function (result) {
                if (!response.ok || !result || result.ok !== true) {
                    return {
                        ok: false,
                        error: (result && result.error) || "Could not remove that post. Try again in a moment."
                    };
                }
                return { ok: true, id: result.id || postId };
            });
        }).catch(function () {
            return { ok: false, error: "Could not remove that post. Try again in a moment." };
        });
    }

    function fetchPrivateMessages(clientKeyValue, coachScope) {
        if (!canReachCloud() || !clientKeyValue) return Promise.resolve([]);
        var cfg = config();
        var path = "/functions/v1/private-member-message" + (coachScope ? "?scope=coach" : "");
        return fetch(cfg.url + path, {
            method: "GET",
            headers: memberHeaders(clientKeyValue)
        }).then(function (response) {
            if (!response.ok) return [];
            return readJsonSafe(response);
        }).then(function (payload) {
            return normalizeMessageList(payload);
        }).catch(function () {
            return [];
        });
    }

    function sendPrivateMessage(clientKeyValue, fields) {
        if (!canReachCloud() || !clientKeyValue || !fields) {
            return Promise.resolve({ ok: false, error: "Could not send that message. Try again in a moment." });
        }
        var cfg = config();
        var body = new FormData();
        body.append("recipient_key", String(fields.recipient_key || ""));
        body.append("recipient_name", String(fields.recipient_name || ""));
        body.append("title", String(fields.title || ""));
        body.append("body", String(fields.body || ""));
        body.append("media_type", String(fields.media_type || "text"));
        if (fields.file) body.append("file", fields.file);
        return fetch(cfg.url + "/functions/v1/private-member-message", {
            method: "POST",
            headers: memberHeaders(clientKeyValue),
            body: body
        }).then(function (response) {
            return readJsonSafe(response).then(function (result) {
                if (!response.ok || !result || result.ok !== true) {
                    return {
                        ok: false,
                        error: (result && result.error) || "Could not send that message. Try again in a moment."
                    };
                }
                return { ok: true, message: result.message || null };
            });
        }).catch(function () {
            return { ok: false, error: "Could not send that message. Try again in a moment." };
        });
    }

    function deletePrivateMessage(clientKeyValue, messageId) {
        if (!canReachCloud() || !clientKeyValue || !messageId) {
            return Promise.resolve({ ok: false, error: "Could not delete that message. Try again in a moment." });
        }
        var cfg = config();
        var headers = memberHeaders(clientKeyValue);
        headers["Content-Type"] = "application/json";
        return fetch(cfg.url + "/functions/v1/private-member-message?id=" + encodeURIComponent(messageId), {
            method: "DELETE",
            headers: headers,
            body: JSON.stringify({ id: messageId })
        }).then(function (response) {
            return readJsonSafe(response).then(function (result) {
                if (!response.ok || !result || result.ok !== true) {
                    return {
                        ok: false,
                        error: (result && result.error) || "Could not delete that message. Try again in a moment."
                    };
                }
                return { ok: true, id: result.id || messageId };
            });
        }).catch(function () {
            return { ok: false, error: "Could not delete that message. Try again in a moment." };
        });
    }

    if (typeof window !== "undefined") {
        window.addEventListener("online", function () {
            if (isConfigured()) setStatus("syncing");
        });
        window.addEventListener("offline", function () {
            if (isConfigured()) setStatus("offline");
        });
    }

    if (!isConfigured()) {
        setStatus("local");
    } else if (typeof navigator !== "undefined" && navigator.onLine === false) {
        setStatus("offline");
    } else {
        setStatus("syncing");
    }

    window.AltioraCloud = {
        isConfigured: isConfigured,
        status: currentStatus,
        onStatus: onStatus,
        clientKey: clientKey,
        pull: pull,
        push: push,
        fetchLatestGuidanceClip: fetchLatestGuidanceClip,
        uploadGuidanceClip: uploadGuidanceClip,
        deleteGuidanceClip: deleteGuidanceClip,
        fetchCommunityPosts: fetchCommunityPosts,
        createCommunityPost: createCommunityPost,
        deleteCommunityPost: deleteCommunityPost,
        fetchPrivateMessages: fetchPrivateMessages,
        sendPrivateMessage: sendPrivateMessage,
        deletePrivateMessage: deletePrivateMessage
    };
})();
