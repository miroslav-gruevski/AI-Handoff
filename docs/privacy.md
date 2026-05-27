# Privacy Policy — AI Handoff (Figma plugin)

**Last updated:** May 27, 2026  
**Plugin name:** AI Handoff  
**Developer:** Miroslav Gruevski  
**Contact:** miroslav.gruevski@gmail.com

**Published version (use in Figma Community):** [https://www.miroslav.me/privacy/ai-handoff](https://www.miroslav.me/privacy/ai-handoff)

This file is the repo copy of the policy. Keep it aligned with the live page when you change either one.

---

## Summary

AI Handoff runs inside the Figma desktop or web app. It does not send your designs to our servers. We do not collect, store, or sell your Figma file content for tracking, marketing, or analytics. No account sign-in is required.

---

## What the plugin accesses

When you use AI Handoff, the plugin reads only what it needs for handoff from your **current Figma file**:

- Layer names, structure, and layout
- Text styles, colors, spacing, and components
- In **Screen** mode: your current selection (frame, component, section, etc.)
- In **Document** mode: tokens and components across pages in the open file

It builds markdown (`SCREEN.md` or `DESIGN.md`) and, if you choose, image files for a visual pack. Results appear in the plugin panel. You can copy markdown to the clipboard or download a ZIP to your computer.

All of that processing happens **on your device** in Figma’s plugin environment.

---

## What we do not do

- We do **not** operate backend servers that receive your Figma files.
- The plugin is configured with **no network access** (it cannot call external URLs).
- We do **not** use analytics or advertising SDKs inside the plugin.
- We do **not** require an account or login to use the plugin.
- We do **not** sell data or share plugin content with third parties for ads or profiling.

---

## File changes and stored preferences

- **Canvas:** Generating a spec does **not** change layer geometry, styles, or layout on the canvas.
- **Plugin metadata:** After you generate from a selection, the plugin may save small metadata on those nodes (for example a stable ID and a “Re-generate spec” shortcut). This is plugin data attached to nodes, not visible design edits.
- **UI preferences:** Options such as export scope and toggles are stored in **Figma client storage** on your device only.

---

## Data we collect

**We do not collect personal data or file content through the plugin.**

If you email us for support, we only receive what you choose to send. We use that only to respond to you.

---

## How output is stored

- **Clipboard:** Markdown you copy stays in your system clipboard until you replace it.
- **Downloads:** ZIP files save to your browser or OS download location. We do not receive those files.
- **Your files:** Exported files live wherever you save them. We do not host them.

---

## Third parties

- **Figma** hosts the plugin runtime and Community listing. Their privacy policy applies to your use of Figma: [https://www.figma.com/legal/privacy/](https://www.figma.com/legal/privacy/)
- We do not share your data with other third parties for marketing or profiling.

---

## Children

The plugin is a professional design tool. We do not knowingly collect information from children.

---

## Changes

We may update this policy when the plugin changes. The “Last updated” date at the top will change. Continued use after an update means you accept the revised policy.

---

## Contact

Questions about privacy: **miroslav.gruevski@gmail.com**

---

## Plain-language version (for Figma security disclosure)

AI Handoff processes your Figma document locally to create markdown and optional images. Nothing is uploaded to the developer’s servers. The plugin has no internet access. It may store small plugin metadata on nodes you export and UI preferences on your device. It does not edit your design on the canvas.
