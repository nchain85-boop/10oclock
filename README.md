# 十点 Ten O'Clock: concept booking site

An invented nail salon, built by Tidewright to show online booking from both sides of the counter, in Chinese and English. Not a real business. Bookings stay in the visitor's own browser and nobody receives them.

**Customers** choose a look, extras, a person, a day and a time, then can move or cancel until 24 hours before, or add it to their calendar.
**The owner** (`#owner`) sees each person's day, hours booked and expected takings, and can block time.

Plain HTML, CSS and JavaScript with no build step. Put the folder on any static host.

- `data.js`: treatments, prices, lengths, people, days off, opening hours, holidays and all wording
- `app.js`: availability, booking and the diary
- `assets/`: nails rendered in 3D for this project, plus Noto Sans SC, Bagel Fat One and Onest (SIL Open Font License)

A time is offered only if one person is free for the whole appointment, inside opening hours, at least an hour from now. All times are UK time, including for visitors abroad. `HOLIDAYS` needs updating for each year's bank holidays.

`display-zh.woff2` holds only the characters used on the site. Rebuild it if you add Chinese headings.

## To turn it into a real booking system
Add a server and database that hold the diary (so two customers can't take the same slot), a login for the owner's page, text or email confirmations and reminders, optional deposits, and a privacy notice. Then remove the three `CONCEPT MARKER` items and the sample customers.
