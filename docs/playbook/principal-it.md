---
id: principal-it
title: A principal or IT person asked about Allgood Academy
type: how
summary: Send allgoodacademy.com/for-schools/. A reply is ready to paste.
verified: 2026-12-23
help: principal-it
draft: false
public: false
---

## In plain English

One page answers a principal's and an IT person's questions: what Allgood Academy is, what it costs, what we keep about students, the web addresses to allow, and accessibility. It only says what our policies and the site already do. Send the link instead of writing the answers again. It makes no claim about legal compliance, certification or results, so don't add one in an email.

## Steps

1. Send the reply below. It works for a teacher, a principal or an IT person.
2. If IT says something is still blocked, ask which web address, and check it against the page's two lists: Needed to work, and Optional.
3. If they send a form, a contract or a data agreement, don't fill it in or agree to it. Pass it to William.

## Reply to a customer

Thanks for asking! Everything a principal or IT person usually needs is on one page:

https://allgoodacademy.com/for-schools/

It covers what Allgood Academy is, what it costs, what we keep about students and how to ask us to delete it, and the exact web addresses to allow on a school network. It prints on two pages if that's easier to pass along.

If anything is still blocked, or there's a question the page doesn't answer, just reply here and tell me what you're seeing.

## What's actually happening

The page is `public/for-schools/index.html` (AA-183). Prices come from the billing policy, plan limits from `public/mission-control/plan-config.js`, and the student-data wording from Help's policy articles and `public/privacy.html`. The address list came from a network capture of the live site on 2026-12-23, checked against the security policy in `firebase.json`; each "If blocked" line was tested by blocking that address. `tests/for-schools.test.mjs` fails if any of these stop agreeing, including a new script or connect address in `firebase.json` that isn't on the page. `tests/for-schools-walk.test.mjs` checks the layout, keyboard, contrast and printing.
