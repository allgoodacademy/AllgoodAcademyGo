// The Jordan message on /for-teachers/ (AA-261). The words, what the chatbot says back and what it
// keeps are the lesson's own: T1 and R.t1 from /simulations/what-did-you-just-tell-it/model.js, which
// the page loads first. Nothing tapped here is saved or sent anywhere.
(function () {
    'use strict';
    var box = document.getElementById('try');
    if (!box || typeof T1 === 'undefined' || typeof R === 'undefined') return;   // the page reads without it
    var parts = box.querySelector('.ft-parts'), reply = box.querySelector('[data-reply]'), kept = box.querySelector('[data-kept]'), point = box.querySelector('.ft-point');
    var on = { quiz: true };

    T1.forEach(function (p) {
        var b = document.createElement('button');
        b.type = 'button';
        b.textContent = p.say;
        b.setAttribute('aria-pressed', String(!!on[p.id]));
        b.addEventListener('click', function () { on[p.id] = !on[p.id]; b.setAttribute('aria-pressed', String(on[p.id])); });
        parts.appendChild(b);
    });
    box.querySelector('.send').addEventListener('click', function () {
        var sent = T1.filter(function (p) { return on[p.id]; });
        var priv = sent.filter(function (p) { return p.kind === 'priv'; }).length;
        reply.textContent = R.t1(on);
        kept.innerHTML = '';
        (sent.length ? sent.map(function (p) { return p.mem; }) : ['Nothing yet']).forEach(function (m) {
            var li = document.createElement('li'); li.textContent = m; kept.appendChild(li);
        });
        point.textContent = !on.quiz ? 'It can\'t help yet. What does it need?'
            : priv ? 'It could have quizzed Jordan without ' + (priv > 1 ? 'those last two.' : 'that last one.')
            : 'Jordan got help, and it still can\'t tell who or where Jordan is.';
    });
    document.documentElement.classList.add('js');
})();
// "Write a message" is an email link until here: it opens the form in its place (/js/contact-form.js),
// and so does arriving at /for-teachers/#message, which other pages link to.
(function () {
    'use strict';
    var sec = document.getElementById('message'), ask = sec && sec.querySelector('.ask'), form = sec && sec.querySelector('[data-contact-form]');
    if (!form) return;
    function open(focus) {
        ask.hidden = true; form.hidden = false;
        var t = form.querySelector('textarea');
        if (focus && t) t.focus({ preventScroll: true });
    }
    ask.querySelector('a').addEventListener('click', function (e) { e.preventDefault(); open(true); });
    function byHash() { if (location.hash === '#message') { open(false); sec.scrollIntoView(); } }
    window.addEventListener('hashchange', byHash);
    if (document.readyState === 'complete') byHash(); else window.addEventListener('load', byHash);
})();
