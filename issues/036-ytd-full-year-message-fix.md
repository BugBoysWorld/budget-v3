## Parent PRD

`issues/029-cio-feature-request.md`

## What to build

Fix the layout shift caused by the "Viewing" message appearing and disappearing when toggling between YTD and Full Year mode on the Dashboard and Reports pages.

Currently the message uses conditional rendering (`{ytdMode && <span>...}`), which unmounts the element entirely in Full Year mode and shifts adjacent UI elements. The fix moves the message to its own line below the toggle and always renders it — showing "Viewing: Jan–[current month]" in YTD mode and "Viewing: Full Year" in Full Year mode.

## Acceptance criteria

- [ ] The "Viewing" message is rendered below the YTD/Full Year toggle, not inline with it
- [ ] The message is always rendered regardless of which mode is active
- [ ] In YTD mode the message reads "Viewing: Jan–[current month abbreviation]" (e.g. "Viewing: Jan–May")
- [ ] In Full Year mode the message reads "Viewing: Full Year"
- [ ] No layout shift occurs in the toggle row when switching modes
- [ ] Fix is applied to both Dashboard and Reports pages

## Blocked by

None — can start immediately.

## User stories addressed

- User story 18 (Viewing label visible in Full Year mode on Dashboard)
- User story 19 (Viewing label visible in Full Year mode on Reports)
- User story 20 (no layout shift when toggling modes)
