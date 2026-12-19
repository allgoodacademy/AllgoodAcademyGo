// THE STANDARD VIDEO PLAYER (AA-129, WA1, 2026-12-19). Every Watch + Answer page plays its video
// through this one file and /assets/css/video-player-v1.css; nothing else draws video controls.
// It knows nothing about stops, modes, Firebase or telemetry: /js/watch-answer.js drives it.
//
//   const p = AgVideoPlayer.create(host, {
//       title, src, poster, duration, captions: [{ src, lang, label }], chapters: [{ t, label }],
//       pins: [{ id, t }],                    stop pins on the scrubber
//       pinState(id) → 'open' | 'done' | 'off'
//       maxSeek() → seconds                   how far the scrubber may go (Answer to finish), else Infinity
//       onTime(t, { playing }), onPlay(), onPause(), onEnded(), onSeek(t)
//       onSetting(name, value)                'captions' (bool), 'speed' (number), 'volume', 'muted'
//       present: bool                         big controls (Present to class)
//   });
//   p.play() / p.pause() / p.seek(t) / p.time / p.paused / p.video / p.root
//   p.openCard(node, { label, onClose, modal })  a card over the video: focus-trapped, aria-modal;
//                                                closing it returns focus to the play button
//   p.closeCard() / p.cardOpen / p.refresh() / p.fullscreen(on?) / p.announce(text)
//
// What it promises (decision 5 in docs/videos.md): play/pause; a scrubber you can drag (pointer
// and keyboard) with chapter ticks and stop pins; time and duration; captions on/off (CC, on by
// default, remembered in localStorage 'ag_video_cc') drawn from the WebVTT track in our own box
// above the controls; volume slider and mute; speed 0.75 / 1 / 1.25 / 1.5; fullscreen; a chapters
// menu; keys Space/K play, ←/→ ±5 s, ↑/↓ volume, C captions, M mute, F fullscreen; 44 px targets,
// visible focus, 390 px wide, prefers-reduced-motion (the CSS), and brand tokens only.
(function () {
    'use strict';
    const W = () => window.WatchCore;
    const CC_KEY = 'ag_video_cc';
    const SPEEDS = [0.75, 1, 1.25, 1.5];
    const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const read = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
    const write = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* storage blocked */ } };
    const I = {
        play: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M7 4.5v15l13-7.5z" fill="currentColor"/></svg>',
        pause: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6.5 4.5h4v15h-4zM13.5 4.5h4v15h-4z" fill="currentColor"/></svg>',
        vol: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 9.5h4l5-4v13l-5-4H4z" fill="currentColor"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
        mute: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 9.5h4l5-4v13l-5-4H4z" fill="currentColor"/><path d="m16.5 9.5 5 5m0-5-5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
        full: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
        exit: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
        list: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
    };
    let uid = 0;

    function create(host, opts) {
        const o = Object.assign({ captions: [], chapters: [], pins: [], pinState: () => 'open', maxSeek: () => Infinity }, opts || {});
        const n = ++uid;
        const id = (s) => `vp${n}-${s}`;
        const root = document.createElement('div');
        root.className = `vp${o.present ? ' vp-present' : ''}`;
        root.innerHTML = `
            <div class="vp-stage" id="${id('stage')}" tabindex="0" role="group" aria-roledescription="video player" aria-label="${esc(o.title)}: video. Space plays or pauses.">
                <video id="${id('v')}" preload="metadata" playsinline ${o.poster ? `poster="${esc(o.poster)}"` : ''} aria-hidden="true">
                    <source src="${esc(o.src)}" type="video/mp4">
                    ${o.captions.map((c, k) => `<track kind="captions" src="${esc(c.src)}" srclang="${esc(c.lang)}" label="${esc(c.label || c.lang)}"${k === 0 ? ' default' : ''}>`).join('')}
                </video>
                <button class="vp-bigplay" type="button" data-vp="toggle" tabindex="-1" aria-hidden="true">${I.play}</button>
                <div class="vp-cap" id="${id('cap')}" aria-hidden="true" hidden></div>
            </div>
            <div class="vp-bar">
                <div class="vp-scrub" id="${id('scrub')}" role="slider" tabindex="0" aria-label="Seek" aria-valuemin="0" aria-valuemax="${Math.round(o.duration || 0)}" aria-valuenow="0">
                    <div class="vp-track"><i class="vp-buf"></i><i class="vp-fill"></i><i class="vp-lock" hidden></i></div>
                    <div class="vp-ticks" aria-hidden="true">${o.chapters.filter((c) => c.t > 0).map((c) => `<i class="vp-tick" style="left:${(c.t / o.duration) * 100}%"></i>`).join('')}</div>
                    <div class="vp-pins" aria-hidden="true">${o.pins.map((p) => `<i class="vp-pin" data-pin="${esc(p.id)}" style="left:${(p.t / o.duration) * 100}%"></i>`).join('')}</div>
                    <i class="vp-knob" aria-hidden="true"></i>
                </div>
                <div class="vp-ctl">
                    <button class="vp-btn vp-play" type="button" data-vp="toggle" aria-label="Play">${I.play}</button>
                    <span class="vp-time" aria-hidden="true"><span class="vp-now">0:00</span> / <span class="vp-dur">${W().fmtTime(o.duration)}</span></span>
                    <span class="vp-vol">
                        <button class="vp-btn" type="button" data-vp="mute" aria-pressed="false" aria-label="Mute">${I.vol}</button>
                        <input class="vp-range" type="range" min="0" max="100" step="5" value="100" aria-label="Volume" id="${id('vol')}">
                    </span>
                    <span class="vp-grow"></span>
                    ${o.captions.length ? `<button class="vp-btn vp-txt" type="button" data-vp="cc" aria-pressed="true">CC<span class="vp-sr"> captions</span></button>` : ''}
                    <span class="vp-pop">
                        <button class="vp-btn vp-txt" type="button" data-vp="speed" aria-expanded="false" aria-controls="${id('speeds')}"><span class="vp-rate">1×</span><span class="vp-sr"> speed</span></button>
                        <div class="vp-menu" id="${id('speeds')}" role="group" aria-label="Playback speed" hidden>${SPEEDS.map((s) => `<button type="button" class="vp-mi" data-rate="${s}" aria-pressed="${s === 1}">${s}×${s === 1 ? ' (normal)' : ''}</button>`).join('')}</div>
                    </span>
                    ${o.chapters.length ? `<span class="vp-pop">
                        <button class="vp-btn" type="button" data-vp="chapters" aria-expanded="false" aria-controls="${id('chaps')}" aria-label="Chapters">${I.list}</button>
                        <div class="vp-menu vp-chaps" id="${id('chaps')}" role="group" aria-label="Chapters" hidden>${o.chapters.map((c) => `<button type="button" class="vp-mi" data-chap="${c.t}"><span class="t">${W().fmtTime(c.t)}</span> ${esc(c.label)}</button>`).join('')}</div>
                    </span>` : ''}
                    <button class="vp-btn" type="button" data-vp="full" aria-pressed="false" aria-label="Full screen">${I.full}</button>
                </div>
            </div>
            <div class="vp-layer" id="${id('layer')}" hidden></div>
            <div class="vp-sr" role="status" aria-live="polite" id="${id('live')}"></div>`;
        host.appendChild(root);
        const $ = (s) => root.querySelector(s);
        const v = $(`#${id('v')}`);
        const scrub = $(`#${id('scrub')}`);
        const fill = $('.vp-fill');
        const knob = $('.vp-knob');
        const lock = $('.vp-lock');
        const buf = $('.vp-buf');
        const cap = $(`#${id('cap')}`);
        const layer = $(`#${id('layer')}`);
        const live = $(`#${id('live')}`);
        const playBtn = $('.vp-play');
        const dur = () => (Number.isFinite(v.duration) && v.duration > 0 ? v.duration : o.duration);

        // ---- captions: our own box, never the browser's (track mode 'hidden') ----
        let ccOn = read(CC_KEY) !== '0';
        const ccBtn = $('[data-vp="cc"]');
        function trackEl() { return v.textTracks && v.textTracks.length ? v.textTracks[0] : null; }
        function drawCue() {
            const tr = trackEl();
            const cues = tr && tr.activeCues ? [...tr.activeCues] : [];
            const text = cues.map((c) => c.text.replace(/<[^>]+>/g, '')).join('\n');
            cap.textContent = text;
            cap.hidden = !ccOn || !text;
        }
        function setCC(on, { save = true, quiet = false } = {}) {
            ccOn = !!on;
            if (ccBtn) ccBtn.setAttribute('aria-pressed', String(ccOn));
            const tr = trackEl();
            if (tr) tr.mode = 'hidden';
            drawCue();
            if (save) write(CC_KEY, ccOn ? '1' : '0');
            if (!quiet) { say(`Captions ${ccOn ? 'on' : 'off'}`); if (o.onSetting) o.onSetting('captions', ccOn); }
        }
        const wireTrack = () => { const tr = trackEl(); if (tr) { tr.mode = 'hidden'; tr.oncuechange = drawCue; } };
        wireTrack();
        if (v.textTracks) v.textTracks.addEventListener('addtrack', wireTrack);
        setCC(ccOn, { save: false, quiet: true });

        // ---- play / time ----
        let lastT = 0;
        function paint() {
            const t = v.currentTime || 0;
            const d = dur();
            const pct = d ? Math.min(100, (t / d) * 100) : 0;
            fill.style.width = `${pct}%`;
            knob.style.left = `${pct}%`;
            $('.vp-now').textContent = W().fmtTime(t);
            $('.vp-dur').textContent = W().fmtTime(d);
            scrub.setAttribute('aria-valuemax', String(Math.round(d)));
            scrub.setAttribute('aria-valuenow', String(Math.round(t)));
            scrub.setAttribute('aria-valuetext', `${W().sayTime(t)} of ${W().sayTime(d)}`);
            const m = o.maxSeek();
            if (Number.isFinite(m) && m < d) { lock.hidden = false; lock.style.left = `${(m / d) * 100}%`; } else lock.hidden = true;
            try { if (v.buffered && v.buffered.length) buf.style.width = `${(v.buffered.end(v.buffered.length - 1) / d) * 100}%`; } catch (e) { /* not yet */ }
        }
        function paintPlay() {
            const p = v.paused;
            playBtn.innerHTML = p ? I.play : I.pause;
            playBtn.setAttribute('aria-label', p ? 'Play' : 'Pause');
            root.classList.toggle('vp-playing', !p);
        }
        function refreshPins() {
            root.querySelectorAll('.vp-pin').forEach((el) => {
                const s = o.pinState(el.dataset.pin);
                el.hidden = s === 'off';
                el.classList.toggle('done', s === 'done');
            });
            paint();
        }
        v.addEventListener('play', () => { paintPlay(); if (o.onPlay) o.onPlay(); });
        v.addEventListener('pause', () => { paintPlay(); if (o.onPause) o.onPause(); });
        v.addEventListener('ended', () => { paintPlay(); if (o.onEnded) o.onEnded(); });
        v.addEventListener('loadedmetadata', paint);
        v.addEventListener('progress', paint);
        v.addEventListener('timeupdate', () => tick());
        let raf = 0;
        function tick() {
            const t = v.currentTime || 0;
            // The gate holds even against a seek from outside the scrubber (a chapter, a key).
            const m = o.maxSeek();
            if (Number.isFinite(m) && t > m + 0.25) { v.currentTime = Math.max(0, m - 0.1); return; }
            paint();
            if (o.onTime) o.onTime(t, { playing: !v.paused, prev: lastT });
            lastT = t;
        }
        // A smoother clock than timeupdate (4 Hz) while playing, so a stop lands on its frame.
        const loop = () => { if (!v.paused) tick(); raf = requestAnimationFrame(loop); };
        raf = requestAnimationFrame(loop);

        function play() { if (cardOpen()) return Promise.resolve(); const p = v.play(); return p && p.catch ? p.catch(() => {}) : Promise.resolve(); }
        function pause() { v.pause(); }
        function toggle() { if (v.paused) play(); else pause(); }
        function clampSeek(t) {
            const d = dur();
            const m = o.maxSeek();
            let x = Math.max(0, Math.min(d, t));
            if (Number.isFinite(m) && x > m) { x = Math.max(0, m - 0.1); say('Answer the next stop to go further.'); }
            return x;
        }
        function seek(t) {
            const x = clampSeek(t);
            v.currentTime = x;
            lastT = x;   // a seek is not playback: nothing is crossed
            paint();
            if (o.onSeek) o.onSeek(x);
        }

        // ---- the scrubber: pointer drag and keys ----
        let dragging = false;
        const atX = (x) => { const r = scrub.getBoundingClientRect(); return Math.max(0, Math.min(1, (x - r.left) / r.width)) * dur(); };
        scrub.addEventListener('pointerdown', (e) => {
            if (e.button != null && e.button !== 0) return;
            dragging = true;
            root.classList.add('vp-drag');
            try { scrub.setPointerCapture(e.pointerId); } catch (er) { /* synthetic */ }
            seek(atX(e.clientX));
            e.preventDefault();
        });
        scrub.addEventListener('pointermove', (e) => { if (dragging) seek(atX(e.clientX)); });
        const endDrag = () => { if (!dragging) return; dragging = false; root.classList.remove('vp-drag'); };
        scrub.addEventListener('pointerup', endDrag);
        scrub.addEventListener('pointercancel', endDrag);
        scrub.addEventListener('keydown', (e) => {
            const d = dur();
            const k = { Home: () => 0, End: () => d, PageUp: (t) => t + d / 10, PageDown: (t) => t - d / 10 }[e.key];
            if (k) { seek(k(v.currentTime)); e.preventDefault(); e.stopPropagation(); }
        });

        // ---- volume, speed, menus, fullscreen ----
        const vol = $(`#${id('vol')}`);
        const muteBtn = $('[data-vp="mute"]');
        function paintVol() {
            const m = v.muted || v.volume === 0;
            muteBtn.innerHTML = m ? I.mute : I.vol;
            muteBtn.setAttribute('aria-pressed', String(v.muted));
            muteBtn.setAttribute('aria-label', 'Mute');
            vol.value = String(Math.round((v.muted ? 0 : v.volume) * 100));
            vol.setAttribute('aria-valuetext', v.muted ? 'muted' : `${Math.round(v.volume * 100)} percent`);
        }
        vol.addEventListener('input', () => {
            v.volume = Number(vol.value) / 100;
            v.muted = v.volume === 0;
            paintVol();
            if (o.onSetting) o.onSetting('volume', v.volume);
        });
        function setVolume(x) { v.volume = Math.max(0, Math.min(1, x)); if (v.volume > 0) v.muted = false; paintVol(); say(`Volume ${Math.round(v.volume * 100)} percent`); }
        function setMuted(m) { v.muted = !!m; if (!m && v.volume === 0) v.volume = 0.5; paintVol(); say(m ? 'Muted' : 'Sound on'); if (o.onSetting) o.onSetting('muted', v.muted); }
        paintVol();

        function setRate(r) {
            v.playbackRate = r;
            $('.vp-rate').textContent = `${r}×`;
            root.querySelectorAll('[data-rate]').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.rate) === r)));
            say(`Speed ${r} times`);
            if (o.onSetting) o.onSetting('speed', r);
        }
        let openMenu = null;
        function menu(btn, on) {
            const m = document.getElementById(btn.getAttribute('aria-controls'));
            if (openMenu && openMenu !== btn) menu(openMenu, false);
            const show = on == null ? m.hidden : on;
            m.hidden = !show;
            btn.setAttribute('aria-expanded', String(show));
            openMenu = show ? btn : null;
            if (show) { const f = m.querySelector('[aria-pressed="true"]') || m.querySelector('button'); if (f) f.focus(); }
        }
        const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement;
        function fullscreen(on) {
            const want = on == null ? !fsEl() : on;
            try {
                if (want && !fsEl()) {
                    const req = root.requestFullscreen || root.webkitRequestFullscreen;
                    if (req) return Promise.resolve(req.call(root)).catch(() => {});
                    if (v.webkitEnterFullscreen) v.webkitEnterFullscreen();
                } else if (!want && fsEl()) {
                    const ex = document.exitFullscreen || document.webkitExitFullscreen;
                    if (ex) return Promise.resolve(ex.call(document)).catch(() => {});
                }
            } catch (e) { /* not allowed here */ }
            return Promise.resolve();
        }
        const fullBtn = $('[data-vp="full"]');
        const paintFull = () => {
            const on = fsEl() === root;
            root.classList.toggle('vp-fs', on);
            fullBtn.innerHTML = on ? I.exit : I.full;
            fullBtn.setAttribute('aria-pressed', String(on));
            fullBtn.setAttribute('aria-label', 'Full screen');
        };
        document.addEventListener('fullscreenchange', paintFull);
        document.addEventListener('webkitfullscreenchange', paintFull);

        root.addEventListener('click', (e) => {
            const b = e.target.closest('[data-vp], [data-rate], [data-chap]');
            if (!b || layer.contains(b)) {
                if (!e.target.closest('.vp-pop') && openMenu) menu(openMenu, false);
                return;
            }
            const a = b.dataset.vp;
            if (a === 'toggle') toggle();
            else if (a === 'mute') setMuted(!v.muted);
            else if (a === 'cc') setCC(!ccOn);
            else if (a === 'full') fullscreen();
            else if (a === 'speed' || a === 'chapters') menu(b);
            else if (b.dataset.rate) { setRate(Number(b.dataset.rate)); menu(openMenu, false); $('[data-vp="speed"]').focus(); }
            else if (b.dataset.chap != null) { seek(Number(b.dataset.chap)); menu(openMenu, false); $('[data-vp="chapters"]').focus(); }
        });
        $('.vp-stage').addEventListener('click', (e) => { if (e.target === v || e.target.classList.contains('vp-stage')) toggle(); });

        // ---- keys (on the player; never while a card is open or inside a text field) ----
        root.addEventListener('keydown', (e) => {
            if (layer.contains(e.target)) return;
            if (e.key === 'Escape' && openMenu) { const b = openMenu; menu(b, false); b.focus(); e.preventDefault(); return; }
            if (e.altKey || e.ctrlKey || e.metaKey) return;
            const tag = e.target.tagName;
            const onCtl = tag === 'BUTTON' || tag === 'A';
            const onRange = tag === 'INPUT';
            const k = e.key;
            const lower = k.length === 1 ? k.toLowerCase() : k;
            if ((k === ' ' || k === 'Spacebar') && !onCtl && !onRange) { toggle(); e.preventDefault(); }
            else if (lower === 'k') { toggle(); e.preventDefault(); }
            else if (k === 'ArrowLeft' && !onRange) { seek(v.currentTime - 5); e.preventDefault(); }
            else if (k === 'ArrowRight' && !onRange) { seek(v.currentTime + 5); e.preventDefault(); }
            else if (k === 'ArrowUp' && !onRange && !openMenu) { setVolume(v.volume + 0.1); e.preventDefault(); }
            else if (k === 'ArrowDown' && !onRange && !openMenu) { setVolume(v.volume - 0.1); e.preventDefault(); }
            else if (lower === 'c' && ccBtn) { setCC(!ccOn); e.preventDefault(); }
            else if (lower === 'm') { setMuted(!v.muted); e.preventDefault(); }
            else if (lower === 'f') { fullscreen(); e.preventDefault(); }
        });

        // ---- the card layer: a stop, the start card, the end card ----
        let cardState = null;
        const focusables = () => [...layer.querySelectorAll('button:not([disabled]), a[href], input:not([disabled]), [tabindex]:not([tabindex="-1"])')].filter((x) => !x.hidden && x.offsetParent !== null);
        function openCard(node, { label = '', onClose = null, modal = true, focus = null } = {}) {
            const prev = cardState;
            if (prev && prev.onClose) prev.onClose();
            pause();
            layer.innerHTML = '';
            const card = document.createElement('div');
            card.className = 'vp-card';
            card.setAttribute('role', 'dialog');
            card.setAttribute('aria-modal', String(!!modal));
            if (label) card.setAttribute('aria-label', label);
            card.tabIndex = -1;
            card.appendChild(node);
            layer.appendChild(card);
            layer.hidden = false;
            root.classList.add('vp-carded');
            // Everything else in the player is out of reach while the card is up.
            [$('.vp-stage'), $('.vp-bar')].forEach((x) => { x.inert = true; });
            cardState = { card, onClose };
            const f = (focus && card.querySelector(focus)) || card.querySelector('[data-autofocus]') || card;
            requestAnimationFrame(() => f.focus({ preventScroll: true }));
            return card;
        }
        function closeCard({ refocus = true } = {}) {
            if (!cardState) return;
            const st = cardState;
            cardState = null;
            layer.hidden = true;
            layer.innerHTML = '';
            root.classList.remove('vp-carded');
            [$('.vp-stage'), $('.vp-bar')].forEach((x) => { x.inert = false; });
            if (st.onClose) st.onClose();
            if (refocus) playBtn.focus({ preventScroll: true });
        }
        const cardOpen = () => !!cardState;
        layer.addEventListener('keydown', (e) => {
            if (e.key !== 'Tab' || !cardState) return;
            const f = focusables();
            if (!f.length) { e.preventDefault(); return; }
            const first = f[0];
            const last = f[f.length - 1];
            if (e.shiftKey && (document.activeElement === first || document.activeElement === cardState.card)) { last.focus(); e.preventDefault(); }
            else if (!e.shiftKey && document.activeElement === last) { first.focus(); e.preventDefault(); }
        });
        // A click outside the card never closes it: a stop is answered, skipped or continued.

        let sayT = 0;
        function say(text) { clearTimeout(sayT); live.textContent = ''; sayT = setTimeout(() => { live.textContent = text; }, 30); }

        paint();
        paintPlay();
        refreshPins();
        return {
            root, video: v,
            play, pause, toggle, seek, fullscreen, openCard, closeCard, announce: say,
            setCaptions: (on) => setCC(on), setRate, setVolume, setMuted,
            refresh: refreshPins,
            get time() { return v.currentTime || 0; },
            get duration() { return dur(); },
            get paused() { return v.paused; },
            get cardOpen() { return cardOpen(); },
            get captionsOn() { return ccOn; },
            destroy() { cancelAnimationFrame(raf); root.remove(); },
        };
    }

    window.AgVideoPlayer = { create, SPEEDS, CC_KEY };
}());
