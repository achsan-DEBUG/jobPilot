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

## 9. Format offer descriptions with an LLM

Add a "Format offre" button that uses an LLM to improve readability by identifying headings and
bullet points and removing extra blank lines, without changing the prose. Ideally, store the
formatted offer as Markdown and render it live in the application.

## 10. Generate an offer-specific CV

After an offer is analyzed, let users select any of the four analysis blocks and optionally edit
their content. Provide a button to send the selected sections and baseline CV to an LLM, generate an
updated CV in LaTeX, and associate it with the offer.

## 11. Preview CVs

Show a rendered preview of the LaTeX source wherever a master or offer-specific CV is displayed.
