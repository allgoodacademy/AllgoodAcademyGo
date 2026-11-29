---
id: growth-check
title: How the before-and-after growth check works
type: how
summary: A quick check before a Spanish story and a matching one after. The difference is growth.
verified: 2026-11-29
help:
draft: false
public: false
---

## In plain English

Every Spanish story opens with a short check called Embarque and closes with a matching one called Aduana. Comparing the two shows what a student picked up during the story. Embarque takes a minute, has no skip and shows no score, and the first Puerta opens once it's done. Aduana comes after the story's letter. Teachers see the class's before and after in Mission Control under **Reports**.

## Reply to a customer

Our Spanish stories include a quick before-and-after check: a few taps before the story (Embarque) and a matching set after it (Aduana). Comparing them shows each student's growth. You'll find your class's results in Mission Control: open Reports, pick Español, and open the story to see "Embarque → Aduana: before and after".

## What's actually happening

On in production (`PRODUCTION_ESPANOL_CHECKS` in `public/js/site-config.js`) for all four stories: El Viaje and El Mundial use `public/js/espanol-checks.js`; La selva and La Habana draw their own. Embarque never repeats on resume, students who were mid-story before the checks existed skip both, and any error lets the student through rather than blocking play. The student's "Mi pasaporte" shows both scores. Mission Control's story report box is in `teacher.js` (also on the Presentar view as class votes); Insider shows the results on the Learning page. The prototype called the middle part "Viaje": it's the Puertas.
