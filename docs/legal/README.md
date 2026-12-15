# Legal texts

This folder holds the source text of MoniCat's privacy policy and terms of service. The app, its account, its website and the operator are MoniCat. The cat and its AI keep the name Moni: Moni's AI, Moni chat, "Moni reads your alerts" (#270). The web app renders these files at `/privacy` and `/terms`. A store listing or any other copy starts from these files too. Do not keep a second copy elsewhere.

| File | Page |
| --- | --- |
| `privacy.en.md` | `/privacy` |
| `privacy.ms.md` | `/privacy/ms` |
| `terms.en.md` | `/terms` |

The privacy policy is in English and Malay, because Malaysia's Personal Data Protection Act s.7(3) asks for the notice in both. The terms are English only. The Malay policy is a translation of the English one: same sections, same ids, same facts, same `updated` date. Change both files in the same commit. `/privacy` links it with one small "Bahasa Melayu" line under the last section, and it links back with "English". The site has no language switch (owner, 7 December 2026).

`apps/web/src/lib/__tests__/legal.test.tsx` checks each file's section ids, so update its lists when you add, remove or rename a section.

## Format

`apps/web/src/components/legal/markdown.ts` reads a strict subset of markdown, and the build fails on anything else:

- Front matter with `updated: YYYY-MM-DD`. The page shows it as **Last updated**. Change it whenever the text changes.
- `# Title`, then one summary paragraph.
- Sections as `## Heading {#id}`. Inside a section: paragraphs, `### ` subheadings, `- ` lists and pipe tables.
- Inline: `[text](href)` links and `{{name}}` facts.

A fact is a value such as the legal entity or a retention period, kept in one place so the landing page and both texts agree. Facts live in `apps/web/src/lib/site-facts.ts`. Until a fact is confirmed, the page shows it as a marked `[CONFIRM: …]`. To confirm one, change its `confirm(…)` to `fact('…')`. If the Malay policy needs other words, give them second: `fact('30 days', '30 hari')`. When you copy text into a store listing, replace each `{{name}}` with the fact's value.

## Before launch

A lawyer has not reviewed these texts. The open points for a lawyer are in [`../research/international-compliance-2026-11.md`](../research/international-compliance-2026-11.md#open-questions-for-a-lawyer) and [`../research/import-ai-compliance-2026-11.md`](../research/import-ai-compliance-2026-11.md#open-questions). The launch paperwork that goes with these texts is in [`../launch/`](../launch/).
