## Parent PRD

`issues/029-cio-feature-request.md`

## What to build

Build a shared `Combobox` component in the UI component library. This is a searchable dropdown: a text input that shows all options on focus and filters the list dynamically as the user types. It replaces all standard `<select>` elements across the application and must be a drop-in replacement in terms of its external interface.

Built in-house — no new dependencies. The component lives alongside the existing shared UI components (button, card, dialog, tabs).

## Acceptance criteria

- [ ] Component accepts `value`, `onChange`, `options` (array of `{ value, label }`), and `placeholder` props
- [ ] All options are displayed when the input receives focus
- [ ] Typing filters the visible options by case-insensitive substring match on the label
- [ ] Selecting an option sets the value, displays the label in the input, and closes the list
- [ ] Clearing the input text clears the current selection (calls `onChange` with empty value)
- [ ] The component is keyboard accessible (arrow keys to navigate, Enter to select, Escape to close)
- [ ] The dropdown list closes when the user clicks outside the component

## Blocked by

None — can start immediately.

## User stories addressed

- User story 13 (search within a dropdown by typing)
- User story 14 (show all options on focus)
- User story 15 (dynamic filtering as user types)
- User story 16 (clearing input clears selection)
