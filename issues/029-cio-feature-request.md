# PRD: CIO Feature Request — Client Brief 4

## Problem Statement

Users managing vendors, budget line items, and various data entry forms face four friction points in the current application:

1. **Vendor records are incomplete.** There is no place to store an account number or free-form notes for a vendor, forcing users to track this information outside the application.
2. **Budget line item entry is tedious for even-split budgets.** When a user wants to spread a known annual amount evenly across 12 months, they must manually type the same value into each of the 12 monthly fields.
3. **Dropdowns are slow to use on long lists.** All select inputs across the application are standard HTML dropdowns with no search or filtering. Finding an item in a long list requires scrolling through every option.
4. **The YTD/Full Year toggle causes layout shift.** When toggling between YTD and Full Year mode on the Dashboard and Reports pages, the "Viewing" label appears and disappears, causing adjacent UI elements to jump position.

## Solution

1. Add `account_number` and `notes` fields to the vendor entry and edit forms. Display account number as a table column and surface notes via a hover tooltip icon next to the vendor name.
2. Add a "full year amount" convenience input and "split evenly" checkbox to the budget line item form. When checked, the 12 monthly fields are populated with the divided amount.
3. Replace all dropdown/select inputs across the application with a single shared searchable combobox component. The combobox shows all options on focus and filters dynamically as the user types.
4. Move the "Viewing" message below the YTD/Full Year toggle and always render it, eliminating all layout shift.

## User Stories

1. As a budget manager, I want to store an account number on a vendor record, so that I can reference the correct account when processing invoices.
2. As a budget manager, I want to edit an existing vendor's account number, so that I can correct or update it without recreating the vendor.
3. As a budget manager, I want to add free-form notes to a vendor, so that I can capture relationship context, special instructions, or contract terms in one place.
4. As a budget manager, I want to edit notes on an existing vendor, so that I can keep them current as circumstances change.
5. As a budget manager, I want to see the account number for each vendor in the vendor table, so that I can quickly look up account numbers without opening the edit form.
6. As a budget manager, I want to see a visual indicator on a vendor row when notes exist, so that I know relevant notes are available without cluttering the table.
7. As a budget manager, I want to read a vendor's notes by hovering over the indicator icon, so that I can view the notes without navigating away or opening a dialog.
8. As a budget analyst, I want to enter a single full-year amount for a budget line item, so that I can quickly set a known annual budget without typing twelve values.
9. As a budget analyst, I want to check a "split evenly" checkbox to distribute the full-year amount across all 12 months, so that I can populate the monthly fields in one action.
10. As a budget analyst, I want the monthly fields to remain editable after splitting, so that I can make small adjustments to individual months after using the convenience fill.
11. As a budget analyst, I want unchecking the "split evenly" checkbox to leave the monthly values as-is, so that I do not lose my filled-in values by accident.
12. As a budget analyst, I want the full-year amount field to be a UI convenience only (not saved separately), so that the source of truth remains the 12 monthly fields.
13. As a user on any data entry form, I want to search within a dropdown by typing, so that I can find the right option quickly without scrolling through long lists.
14. As a user, I want all dropdown inputs to show their full option list immediately on focus, so that I can browse or type to filter as I prefer.
15. As a user, I want typing in a combobox to dynamically filter the visible options, so that the list narrows as I type.
16. As a user, I want clearing the combobox input to clear the current selection, so that I can easily reset a field.
17. As a user, I want the searchable combobox behavior to be consistent across all dropdowns in the application — both form entry and filter dropdowns — so that I do not need to learn different interaction patterns.
18. As a user on the Dashboard, I want the "Viewing" label to remain visible when I switch to Full Year mode, so that I always know what time range I am looking at.
19. As a user on the Reports page, I want the "Viewing" label to remain visible when I switch to Full Year mode, so that I always have confirmation of the active view.
20. As a user, I want toggling between YTD and Full Year to not shift surrounding UI elements, so that the interface feels stable when I change modes.

## Implementation Decisions

### Schema Changes
- A new database migration (`0002_vendor_fields.sql`) adds `account_number TEXT` (nullable) and `notes TEXT` (nullable) columns to the `vendors` table.
- No schema changes are required for budget line items. The full-year amount field is UI-only state that is discarded on submit.

### Shared Combobox Component
- A single `Combobox` component is added to the shared UI component library alongside existing components (button, card, dialog, tabs).
- Built in-house with a controlled text input and a filtered dropdown list — no new dependencies.
- Props: `value`, `onChange`, `options` (array of `{ value, label }`), `placeholder`.
- On focus, all options are displayed. As the user types, the list is filtered by case-insensitive substring match on the label.
- Selecting an option sets the value and closes the list. Clearing the input clears the selection (calls `onChange` with empty value).
- The component replaces all existing dropdown/select inputs across every page: Budget (form dropdowns and filter dropdowns), Contracts (form and filters), Invoices (form and filters), Admin (vendor form), Dashboard, and Reports.
- Existing per-page local `Select()` wrapper components are removed once replaced.

### Vendor Fields
- The vendor add form and inline edit form both gain `account_number` (single-line text input) and `notes` (multi-line textarea) fields.
- The vendor table gains an `account_number` column.
- A small icon is rendered next to the vendor name when `notes` is non-empty. Hovering the icon shows the full notes text in a tooltip.
- The vendor API `POST /api/vendors` and `PUT /api/vendors/{id}` endpoints are updated to accept and persist the two new fields.

### Budget Line Item Year Split
- A "full year amount" number input and a "split evenly" checkbox are added above the 12 monthly fields in the line item form.
- When the checkbox is checked, each monthly field is set to `Math.round((fullYearAmount / 12) * 100) / 100`. Minor rounding discrepancies (the sum of months may differ by a few cents from the entered total) are accepted.
- The monthly fields remain enabled and editable regardless of checkbox state.
- Unchecking the checkbox leaves all monthly values unchanged.
- The full-year amount field is local component state only and is not included in the form submission payload.

### YTD/Full Year Viewing Message
- On both Dashboard and Reports, the "Viewing" message is moved out of the toggle's flex row and rendered in its own block directly below the toggle.
- The message is always rendered (no conditional mount/unmount): "Viewing: Jan–[current month abbreviation]" in YTD mode, "Viewing: Full Year" in Full Year mode.
- This eliminates horizontal layout shift from adjacent elements and vertical layout shift from the message appearing/disappearing.

## Testing Decisions

A good test verifies observable behavior from the outside — what the user sees and what data is stored — not internal implementation details like state variable names or helper function internals.

### Combobox Component
- Render with a set of options and assert all are visible on focus.
- Type a partial string and assert only matching options are shown.
- Select an option and assert the input displays the label and `onChange` fires with the correct value.
- Clear the input and assert the selection is cleared.

### Vendor Fields
- Submit the vendor add form with an account number and notes; assert the API receives the correct payload.
- Assert the vendor table renders the account number column value.
- Assert the notes icon is absent when notes is empty and present when notes is non-empty.
- Assert tooltip content matches the vendor's notes on hover.

### Budget Line Item Year Split
- Enter a full-year amount and check the split checkbox; assert each monthly field shows the expected divided value.
- Uncheck the checkbox; assert monthly field values are unchanged.
- Assert the full-year amount is not present in the form submission payload.

### YTD/Full Year Message
- Assert the "Viewing" message is rendered in both YTD and Full Year modes on Dashboard and Reports.
- Assert the message text is correct in each mode.

## Out of Scope

- Fuzzy or ranked search within the combobox (simple substring match only).
- Persisting the full-year convenience amount as a database column.
- Displaying notes as a visible column in the vendor table (tooltip icon only).
- Any changes to the vendor API response shape beyond adding the two new fields.
- Changes to the YTD/Full Year toggle design or behavior beyond fixing the layout shift.

## Further Notes

- The combobox replaces a mix of bespoke per-page `Select()` wrappers and raw HTML `<select>` elements. Once the shared component is in place, the local wrapper definitions should be removed from each page file.
- The migration file should follow the existing naming convention (`0002_vendor_fields.sql`).
