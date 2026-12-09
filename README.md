# TALAŞ · CNC Maliyet Atölyesi v2

Owner-private Turkish manufacturing cost workspace, built with Vinext/React/TypeScript for Sites. Preserve the current owner-only audience. No file, model, OCR text or cost input is sent to an external analysis server.

## 3D and stock

- STEP/STP and IGES/IGS are read with a self-hosted OpenCascade WASM importer in a dedicated Web Worker; output units are mm.
- STL/OBJ are read locally with Three.js loaders; user specifies mm, cm or inches.
- Limits: 50 MB CAD input, 300,000 triangles, 90-second STEP/IGES worker budget.
- Centered mesh bounds and actual radial vertex extents drive a suggested cylindrical or rectangular stock envelope, with an editable allowance per surface. Cylinder axis is selectable. All dimensions and volumes are explicit.
- WebGL rendering uses OrbitControls and measured stock dimension annotations. When WebGL is unavailable, a software 3D projection supports drag rotation, wheel zoom, right-button pan, touch rotation/pinch, stock wireframe and dimensions. Display mesh is sampled above 18,000 triangles in software mode; calculations retain full geometry.
- Mesh volume uses signed tetrahedra and is approximate. Coordinate-welded edge checks reject open or inconsistent winding as a valid automatic solid volume. Manual finished-volume override is provided.
- Assemblies are displayed as supplied; per-mesh volume is summed without Boolean union. Check intersecting bodies and override volume if necessary.
- Envelope validation checks the actual model fits the stock, independent of whether the stock volume alone is large enough.

## Editable operation route

- Automatic route is a stock/profile rule-based proposal, not CAM feature recognition or toolpath generation.
- Round/mixed: turning 60%, rough milling 30%, finish milling 10%.
- Block/prismatic: rough milling 90%, finish milling 10%.
- Rotary: turning 90%, finish turning 10%.
- Optional 5-axis assignment for milling stages.
- All steps can be changed, reordered, added or removed. Manual edits are preserved until the explicit automatic-route action.
- Each stage has a distinct key, machine reference, volume share, removal speed, setup minutes per batch, and auxiliary minutes per part. Repeated use of the same machine in separate stages is supported.
- Finishing defaults to 25% of rough milling removal speed (30% for turning), 2 auxiliary min, and zero setup when continuing the same binding. These are illustrative assumptions; edit to actual process.
- Side panel edits machine hourly rates and default time assumptions. Rates always recalculate costs; manual route speed/duration values are preserved.

## Technical drawing

- PDF, PNG, JPEG and WEBP, up to 30 MB; PDF up to 50 pages.
- PDF.js rasterizes each page, then Tesseract reads the actual raster with Turkish and English language models. No dependence on selectable text.
- Automatically reads the first page. User can rotate, navigate, read a selected page or all pages, and cancel processing.
- OCR text is editable, with confidence score, original page preview and candidate diameter/thread/roughness/material text matches. It does not silently modify geometry, stock or cost.
- OCR does not understand all drawing semantics or reliably preserve Ø, tolerances or GD&T. Verify against the preview.
- All PDF/OCR/OCCT runtime assets are self-hosted under public/vendor. Language and engine files remain separate, with vendor licenses. No runtime CDN is required.

## Cost model

Volumes are cm³; stock dimensions mm. Removed volume is partitioned by shares summing to 100%.

`stage min/part = (removed cm³ × share / removal cm³/min) × coefficient + auxiliary min/part`

`direct batch = sum((stage min × qty + setup min) / 60 × machine TL/hour) + qty × (material/part + extra/part)`

`total = direct × (1 + overhead / 100)`; unit = total / qty.

EUR and USD totals divide TL by manually entered TL-per-currency rates. No intermediate rounding. Displayed amounts use two decimals. VAT and profit are excluded. Defaults are examples, not market quotes or verified machining data. Route preparation is charged exactly as entered per stage.

## Storage and exports

Settings are localStorage; original uploaded files are IndexedDB. They stay in the same browser/device and are lost when browser storage is cleared. OCR results can be regenerated from the retained file. v1 machine/rate and general settings are migrated when valid. Export is Excel-compatible UTF-8 BOM semicolon CSV, including stock, model, route details, all currencies, and current OCR text.

## Build and validation

`npm ci`

`node scripts/prepare-cad-assets.mjs` (if dependencies or assets change)

`node --experimental-strip-types --test tests/cost-model.test.mjs tests/manufacturing.test.mjs`

`node node_modules/typescript/bin/tsc --noEmit`

`node /home/agent/.codex/plugins/cache/openai-curated-remote/sites/1.1.4/scripts/build-site.mjs`

45 numerical/geometry tests, including 200 reconciliation scenarios. Browser QA verified:

- STEP cube upload: 10 × 10 × 10 mm, 1 cm³, automatic 14 mm stock envelope;
- STL upload and mm→cm scaling: dimensions ×10 and volume ×1000;
- actual pointer drag changes the 3D orientation;
- undersized cylindrical envelope blocks pricing even when its volume is sufficient;
- distinct rough/finish operations on a single machine, manual changes, reordering and adding;
- two-page image-only PDF verified to contain no selectable text, raster OCR on both pages extracted material, thread, surface and tolerance notes;
- file persistence after reload;
- responsive 390px and 360px iframe viewports with no page-level horizontal overflow, mobile menu and route editing.

Cloud browser WebGL is disabled; software rendering was exercised end-to-end. The hardware renderer was type-checked and bundled but could not be visually tested in that browser. Temporary QA route is removed before publication.
