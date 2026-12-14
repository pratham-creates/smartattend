# Share My Academic Journey review build

This is an unpublished candidate based on SmartAttend commit `bb560399f9aedd816add162b770581cd01381fed`. It is a complete static site. It has no new server, third-party code dependency, account, tracking, or analytics.

## Try it locally

Run `python3 -m http.server 8000` from this folder and open `http://localhost:8000`. In **Subjects**, choose **Share your journey**. Use a new browser profile or a separate localhost port for testing. Localhost and the live site are different origins: the live site's records do not automatically appear on localhost. The app will not import anything unless you deliberately use its existing backup restore screen; start on a fresh local origin if you choose to restore a backup locally. Review archives do not include anyone's records.

## What changed

- `app.js` replaces the old share sheet with the isolated Journey editor; the existing entry button stays in place. `index.html` loads the editor stylesheet. `sw.js` caches the new editor files and two local fonts for offline use.
- `share/editor.js` and `share/editor.css`: a pinned, swipeable and tappable carousel, per-template numbers, time controls, choices, and six independent visibility switches. Words also has Next and a custom-message toggle. The dark editor is separate from the rest of SmartAttend.
- `share/data.js`: reads existing attendance records and uses SmartAttend's `allRecords`, `tally`, `pct`, skip and CGPA logic. Present plus absent is the denominator. Cancelled, holiday and unmarked slots don't count. Missing dates don't mean absences. Most cards start from the active semester; Year uses the device's records across semesters. The chart uses the selected range and totals only its included records. No milestones are shown as reached unless the records support them. The GPA switch displays recorded CGPA when it exists, not projections.
- `share/art.js` and `share/DESIGN.md`: eight compositions in three distinct style families, six palettes, three export formats. Personal details, GPA and subject details start off. Attendance, class totals and dates start on. Custom messages require a separate opt-in in Words. Fonts and their licenses are in `share/fonts`.
- **Save** downloads the chosen PNG from its existing preview canvas. **Share** tries the Web Share API with the actual PNG file; otherwise, it downloads. Cancelling a share doesn't start a download. **Story** downloads its own 1080 × 1920 PNG without changing the preview size; open Instagram Stories and choose the image from your device. Nothing is posted automatically.

## Verification

- `node tests/share-data.mjs` exercises data, privacy defaults, calculations and monochrome palette values. The fixtures are isolated and synthetic.
- `python3 tests/share-browser.py` and `python3 tests/share-touch.py` require Python Playwright and local Chrome. `CHROME_BIN` can point to another local Chromium executable. The checks exercise 320, 360, 375, 390, 430, 768, and 1280px widths, canvas/PNG parity, date range, chart mode, template controls, privacy, a physical touch gesture in the emulated browser, export, fallback download, service-worker offline, navigation, CSV, and backup restore. The native-share branch uses a controlled browser stub. A real iOS/Android OS share sheet and Instagram manual upload were not tested.
