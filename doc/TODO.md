# TODO

## 1. Clean up and externalize CSS (done)

Clean up CSS and extract reusable classes from component markup.

## 2. Normalize application styles (done)

Standardize CSS and visual styles across the application.

## 3. Introduce Font Awesome icons (done)

Remove emojis from web pages and use Font Awesome for icons throughout the application.

## 4. Implement a dark theme (done)

Add a consistent dark theme throughout the application.

## 5. Add a theme selector (done)

Let users select dark, light, or automatic theme mode.

## 6. Keep the sidebar stationary (done)

Keep the left navigation sidebar visible while the page content scrolls.

## 7. Limit the job offer panel height (done)

On the offer page, display the description in a read-only, vertically resizable text area matching
the CV's LaTeX field. Limit its height to `min(34rem, 60vh)` and enable vertical scrolling.

## 8. Make supporting panels collapsible (done)

Keep the current offer-page order. Collapse the description by default; expand analysis and personal
notes by default. On the CV version page, expand comparison controls by default and collapse
differences, opening them when a comparison is requested. Remember disclosure choices by panel type
in the browser.

## 9. Format offer descriptions with an LLM (done)

The description panel supports Markdown preview, editing, copying, and reviewed 9Router formatting.

## 10. Generate an offer-specific CV

After an offer is analyzed, let users optionally edit the four analysis blocks content. Provide a
button to send the selected sections and baseline CV to an LLM, generate an updated CV in LaTeX, and
associate it with the offer.

## 11. Preview CVs

Show a rendered preview of the LaTeX source wherever a master or offer-specific CV is displayed.

## 12. Redesign the CV list display

Redesign the CV list page to adopt the same layout and features as the offer page:

- Add a panel for search criteria and display-mode selection ("cards" or "kanban").
- Display the CVs as cards or in a kanban view.
- Do not add an "Add CV" feature, as no corresponding action exists.

Replace the "CV maître prêt" status bar with "CV maître absent". Show this status only when no
master CV is found.
