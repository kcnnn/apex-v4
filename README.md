# apex-v4

## APEX Live 2.0

Standalone insurance inspection prototype. Run `node server.mjs` with Node 22+ and visit http://localhost:3000. The public directory contains all browser dependencies. HTTPS is required on a phone. Server binds all interfaces with no authentication or rate limits. Keep behind private access controls. Use fictional claims only.

## Walkthrough

1. The fictional sample includes a generated ceiling image, two crops, prior report, claim notification and insurer instructions. Ask “What did the previous report say?” then “What's missing?” through the keyboard or microphone. History keeps the last 30 exchanges for the active claim.
2. Start a separate record under Inspections → New inspection. Documents accepts pasted text, searchable PDFs, DOCX body text, CSV, Markdown or TXT. Extraction runs in-browser. General documents retain text. HOVER PDFs also retain the source file and selected rendered pages in IndexedDB. Check the original for omitted formatting, tables, images, headers and scanned pages. PDF references use file page numbers. Other imports use a single section.
3. Confirm proposed areas. Plan also lets you add areas manually. Select a task to switch rooms and steps. Generic checks include overview and detail photo labels, material entries and water-related reading units. These heuristics can miss or falsely match evidence. Review every gap and record access limitations. Never enter hazards.
4. Start the camera from the viewer menu. Brightness and detail hints are local estimates. “Take a photo”, “Add note stain measures 60 cm by 40 cm”, “Switch to bedroom” and “Next step” are built-in commands. Photos use the entire input frame, including any areas cropped from the screen. Keep original photos separately.
5. In Ledger, link findings to documents and field evidence. Edited or removed evidence, duplicate wording, mixed areas and certain unsupported statuses trigger review flags. These are structural checks only. Verify the actual source before relying on any statement. View report → Print / Save PDF includes findings, source references, gaps and field evidence. No safety, causation, cost or coverage decisions.
6. Voice settings enables hands-free listening after replies. Say “Stop listening” to end. Browser support varies and speech may go to the browser's speech provider. Text input works independently.

## Optional AI

Set OPENAI_API_KEY in the server environment and restart the server. Never put keys into client files. In Guide settings explicitly enable AI. With a live camera, reopen settings to start optional live review at most once per 15 seconds while visible and idle. This samples still images. It does not record continuous video. Hiding the tab stops automatic review. AI calls send a frame, question, location within the property, damage type, inspection step, gaps, selected text and recent conversation excerpts to OpenAI Responses (gpt-4.1-mini). API charges apply. Suggestions stay separate from findings. Without the key, local keyword retrieval, voice commands and rule-based checks work. Chat history may retain earlier source excerpts after a document is removed.

Data lives in this browser's IndexedDB, without backup or synchronization. Use one tab. Delete the claim to remove the local record. Not production-ready.

## Tests

With the server running, Python Playwright and /usr/bin/chromium installed, run `python check.py` then `python verify.py`. Tests use a synthetic camera, generated sample PDF, minimal DOCX fixture and a mocked AI endpoint. They do not test a physical microphone or paid model responses.

## Material measurements and HOVER

Use Plan → Import HOVER report. The sample claim includes a Try official HOVER sample button. APEX imports files locally. It does not connect to a HOVER account.

Use Plan → + Material measurement in the affected area or say “Add measurement”. Record one entry per component, including affected length or area, trim face width or height, thickness and profile as applicable. Include units such as 8 ft 6 in, 3 1/2 in, 12 mm or 14 sq ft. Estimated and pending entries remain on the outstanding list. Only structured entries populate the measurement section. Dictated free-form notes stay in evidence.

### HOVER importer

- [HOVER’s Get JSON Measurements documentation](https://developers.hover.to/reference/get-json-measurements) provides the **Interior** example used in `public/hover-sample.json`. The sample contains a 99.54 sq ft bedroom and a 147.01 sq ft living room. No drawing geometry is present. The importer reads the rooms array, uses feet and square feet, and rounds displayed measurements to two decimals. Gross wall area includes openings.
- Upload a HOVER interior JSON export (up to 1 MB) or select HOVER report for a PDF (up to 15 MB, 150 pages). Review the address and source, confirm room names and values, and select floor plan page numbers before saving. Each level can be imported separately. Give repeated room names a floor identifier. Matching existing inspection areas are reused. Removing the document removes its measurements and images but preserves the areas and inspector evidence.
- PDF extraction is experimental. It looks for common room headings and explicitly labeled measurements in feet or square feet. Check all mappings and units against the original. Complex tables, image-only pages and other layouts may need manual entry. No OCR or dimension inference is performed. Select up to ten floor plan pages per document. Page images in reports are for reference, not scale drawings.
- Run `python test_hover.py` on the same setup as the other tests. This exercises the official JSON sample and a synthetic layout PDF. A production HOVER interior PDF was unavailable for validation. Use fictional data only.
