---
id: growth-check
title: How the before-and-after growth check works
type: how
summary: A quick check before a Spanish story and a matching one after. The difference is growth.
verified: 2026-12-09
help:
draft: false
public: false
---

## In plain English

Every Spanish story opens with a short check called Embarque and closes with a matching one called Aduana. Comparing the two shows what a student picked up during the story. Embarque takes a minute, has no skip and shows no score, and the first Puerta opens once it's done. Aduana comes after the story's letter. Teachers see the class's before and after in Mission Control: **Class** → **Reports**, then the story, right under the **Worth five minutes tomorrow** card.

## Reply to a customer

Our Spanish stories include a quick before-and-after check: a few taps before the story (Embarque) and a matching set after it (Aduana). Comparing them shows each student's growth. You'll find your class's results in Mission Control, your teacher dashboard: open the Class tab, then Reports, pick Español, and open the story. "Embarque → Aduana: before and after" is right under the "Worth five minutes tomorrow" card, and the gradebook CSV has a Before and an After column.

## What's actually happening

On in production since 2026-11-27 (`PRODUCTION_ESPANOL_CHECKS` in `public/js/site-config.js`) for all four stories (the item banks' `_comment` in `public/espanol/el-viaje/checks.json` and `el-mundial/checks.json` said "DRAFT, staging only" until SC4 fixed it): each story draws its own (El Mundial since AA-287, El Viaje since AA-288). Embarque never repeats on resume, students who were mid-story before the checks existed skip both, and any error lets the student through rather than blocking play. The student's "Mi pasaporte" shows both scores. Mission Control's story report box is in `teacher.js` (also on the Presentar view as class votes); Insider shows the results on the Learning page. The prototype called the middle part "Viaje": it's the Puertas.

La Habana has two versions (AA-267). Its new story asks a different second question in Embarque and Aduana, so Mission Control shows two tables, each with the questions those students really saw, and never adds them together. Insider averages the new version and says how many finished the first one. La selva works the same way since its new story (AA-286): four questions on each side, where the first version had three. So does El Mundial (AA-287): four sentences on each side, where the first version had five questions and a postcard. So does El Viaje (AA-288), with the same change.
