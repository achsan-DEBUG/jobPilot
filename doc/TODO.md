# TODO

## Clean up and externalize CSS

Clean up CSS and extract reusable classes from component markup.

## Implement a dark theme

Add a consistent dark theme throughout the application.

## Add a theme selector

Let users select dark, light, or automatic theme mode.

## Keep the sidebar stationary

Keep the left navigation sidebar visible while the page content scrolls.

## Normalize application styles

Standardize CSS and visual styles across the application.

## Limit the job offer panel height

On the offer page, set a maximum height for the job offer panel and enable vertical scrolling.

## Move the analysis block

On the offer page, display the analysis block before the offer details.

## Format offer descriptions with an LLM

Add a "Format offre" button that uses an LLM to improve readability by identifying headings and
bullet points and removing extra blank lines, without changing the prose. Ideally, store the
formatted offer as Markdown and render it live in the application.

## Generate an offer-specific CV

After an offer is analyzed, let users select any of the four analysis blocks and optionally edit
their content. Provide a button to send the selected sections and baseline CV to an LLM, generate an
updated CV in LaTeX, and associate it with the offer.

## Preview CVs

Show a rendered preview of the LaTeX source wherever a master or offer-specific CV is displayed.

## Replace emojis with Font Awesome icons

Remove emojis from web pages and use Font Awesome for icons throughout the application.
