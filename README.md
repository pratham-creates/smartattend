# SmartAttend

SmartAttend is a free attendance tracker for college students. Mark each lecture and it tells you where you stand, how many classes you can still miss, and how many you need to attend to get back to your target.

Live app: https://pratham-creates.github.io/smartattend/

## What it does

- Attendance for every subject and for the whole semester, against a target you set (75% by default).
- Safe to skip and To recover: how many lectures you can miss, or how many you must attend in a row.
- What-if planning, so you can see where your attendance ends up before you skip a class.
- A weekly timetable with room and faculty, plus one-off changes to a single day.
- Reads a photo of a day timetable on the device. You check every row before it is saved.
- A calendar view of your attendance, filterable by status.
- Attendance marks: set your college's rule and see the marks your attendance earns.
- SGPA and CGPA planning, with expected, lowest and highest estimates from the marks you enter.
- Backup to a file, restore from it, and export attendance as CSV.
- Share your semester as a card, with its own colour, type and background choices.
- Light and dark theme, offline use, and install to the home screen.

There is also a standalone attendance percentage calculator at [calculator/](calculator/) and a 75% attendance guide at [how-many-classes-can-i-miss/](how-many-classes-can-i-miss/) for a quick check — clicking **Track this live in SmartAttend** carries your numbers straight into the main app.

## Your data

Everything you enter stays in the browser on your own device. Your first 5 opens work without an account; from the 6th open (and to sync across phones), a free Google sign-in is required. Nothing you type is uploaded anywhere except that sync.

That also means the data belongs to that browser on that phone. Clearing site data, or uninstalling the browser, takes it with it. Use Backup in Settings to keep a copy, and Restore to put it on a new phone.

The home page loads usage analytics with session recordings, with anything typed masked. That is page analytics, not your attendance records.

## Install it as an app

On Android, open the site in Chrome and choose Install in the app, or use the browser menu and pick Add to Home screen. On iPhone, open it in Safari, tap Share, then Add to Home Screen. After the first load it works without internet.

## Run it locally

There is no build step and nothing to install. Serve the folder over HTTP, because the app uses ES modules and a service worker:

```
python3 -m http.server 8000
```

Then open http://localhost:8000/ in a browser.

Reading a timetable photo needs internet the first time: the reading library and its English data download once, then stay in the browser.

## Stack

Plain HTML, CSS and JavaScript with ES modules. No framework, no bundler, no dependencies to install. A service worker handles offline use, browser storage holds the data, canvas draws the share cards, and Tesseract.js reads timetable photos on the device.

## Licence

There is no licence file in this repository, so all rights are reserved. The code is public to read, but it is not open source and not free to copy, reuse or redistribute without permission.
