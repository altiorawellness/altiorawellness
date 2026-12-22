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
        push: push
    };
})();
