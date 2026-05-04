## Parent PRD

`issues/029-cio-feature-request.md`

## What to build

Add `account_number` and `notes` fields to the vendor add and edit forms in the Admin page. Add an `account_number` column to the vendor table. Show a notes indicator icon next to the vendor name when notes are present, with the full notes text visible on hover.

## Acceptance criteria

- [ ] Vendor add form includes an `account_number` text input and a `notes` textarea
- [ ] Vendor inline edit form includes an `account_number` text input and a `notes` textarea
- [ ] Both forms submit the new fields to the API
- [ ] Vendor table displays an `account_number` column
- [ ] A small icon is rendered next to the vendor name when `notes` is non-empty
- [ ] Hovering the icon shows the full notes text as a tooltip
- [ ] No icon is rendered when `notes` is empty or null

## Blocked by

- Blocked by `issues/030-vendor-fields-migration-api.md`

## User stories addressed

- User story 1 (store account number)
- User story 2 (edit account number)
- User story 3 (add notes)
- User story 4 (edit notes)
- User story 5 (see account number in table)
- User story 6 (visual indicator for notes)
- User story 7 (read notes via hover tooltip)
