// LOCAL TESTING ONLY. Serves functions/admin-users.js (and, later, the other callables) over
// the callable-function wire protocol on 127.0.0.1:5001, backed by the Auth and Firestore
// EMULATORS, so Insider (?emu=1) can be driven in a browser where the CLI's own functions
// emulator will not start. The handlers are the real ones; only the HTTP shell is a stand-in.
//
//   firebase emulators:start --only auth,firestore --project allgood-academy
//   node scripts/uat/serve-admin-functions.cjs
'use strict';
process.env.FIRESTORE_EMULATOR_HOST ||= '127.0.0.1:8080';
process.env.FIREBASE_AUTH_EMULATOR_HOST ||= '127.0.0.1:9099';
for (const k of ['FIRESTORE_EMULATOR_HOST', 'FIREBASE_AUTH_EMULATOR_HOST']) {
    if (!/^(127\.0\.0\.1|localhost):\d+$/.test(process.env[k])) throw new Error(`${k} must point at a local emulator`);
}
const http = require('node:http');
const path = require('node:path');
const fnDir = path.join(__dirname, '../../functions');
const req = (m) => require(require.resolve(m, { paths: [fnDir] }));
const { initializeApp } = req('firebase-admin/app');
const { getFirestore, FieldValue, Timestamp } = req('firebase-admin/firestore');
const { getAuth } = req('firebase-admin/auth');
const { createAdminUsers, AdminError } = require(path.join(fnDir, 'admin-users.js'));

initializeApp({ projectId: 'allgood-academy' });
const sent = [];
const deps = { db: getFirestore(), auth: getAuth(), appId: 'allgood-academy', FieldValue, Timestamp, log: console };
const admin = createAdminUsers({ ...deps, from: 'Allgood Academy <learning@allgoodacademy.com>', sendMail: async (o) => { sent.push(o); console.log('[mail not sent, local]', o.to, o.subject); } });
const HANDLERS = { adminCreateUser: admin.createUser, adminUpdateUser: admin.updateUser, adminSetPassword: admin.setPassword, adminSendPasswordReset: admin.sendPasswordReset, adminDeleteUsers: admin.deleteUsers, adminSetActivityOff: admin.setActivityOff, adminDeleteClass: admin.deleteClass };
// AA-75: Mission Control's teacher delete, and Insider's Inbox actions and Message teachers.
// Email is not sent locally: each one is logged and kept in `sent`.
HANDLERS.teacherDeleteClass = admin.teacherDeleteClass;
HANDLERS.teacherRemoveStudent = admin.teacherRemoveStudent;
const { createTeacherMessages } = require(path.join(fnDir, 'teacher-messages.js'));
const msgs = createTeacherMessages({ ...deps, send: async (m) => { sent.push(m); console.log('[email not sent, local]', m.to, m.subject, m.stream); }, offUrl: 'https://us-central1-allgood-academy.cloudfunctions.net/weeklyReportOff', getLinkKey: () => 'local-uat-key' });
Object.assign(HANDLERS, { adminUpdateMessages: msgs.updateMessages, adminMessageTeachers: msgs.messageTeachers });
// AA-112: Insider's New users panel (the real reader; the admin check lives in index.js).
const newUsers = require(path.join(fnDir, 'new-users.js')).createNewUsers(deps);
HANDLERS.adminNewUsers = () => newUsers.list();
try { Object.assign(HANDLERS, require('./serve-more-functions.cjs')(deps, req)); } catch (e) { if (e.code !== 'MODULE_NOT_FOUND') throw e; }
const STATUS = { 'invalid-argument': 400, 'failed-precondition': 400, 'permission-denied': 403, 'not-found': 404, 'already-exists': 409, unauthenticated: 401, internal: 500 };

http.createServer(async (rq, rs) => {
    rs.setHeader('Access-Control-Allow-Origin', rq.headers.origin || '*');
    rs.setHeader('Access-Control-Allow-Headers', 'content-type, authorization, firebase-instance-id-token, x-firebase-appcheck');
    if (rq.method === 'OPTIONS') { rs.writeHead(204); rs.end(); return; }
    const name = rq.url.split('/').pop();
    const send = (code, body) => { rs.writeHead(code, { 'content-type': 'application/json' }); rs.end(JSON.stringify(body)); };
    if (!HANDLERS[name]) return send(404, { error: { status: 'NOT_FOUND', message: 'no such function' } });
    let raw = ''; for await (const c of rq) raw += c;
    try {
        const token = (rq.headers.authorization || '').replace(/^Bearer /, '');
        const decoded = token ? await getAuth().verifyIdToken(token) : null;
        const result = await HANDLERS[name]({ auth: decoded ? { uid: decoded.uid, token: decoded } : null, data: (JSON.parse(raw || '{}').data) || {} });
        send(200, { result });
    } catch (e) {
        const code = e instanceof AdminError || (e && e.adminCode) ? e.code : 'internal';
        if (code === 'internal') console.error(name, e);
        send(STATUS[code] || 500, { error: { status: code.toUpperCase().replace(/-/g, '_'), message: e.message, details: e.details } });
    }
}).listen(5001, '127.0.0.1', () => console.log('admin functions (local stand-in) on http://127.0.0.1:5001'));
