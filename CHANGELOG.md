# Changelog

What changes in each version of [billetesdelola.com](https://billetesdelola.com) and, in English,
[banknotesoftheworld.com](https://banknotesoftheworld.com).
Versions follow [semantic versioning](https://semver.org): the second number goes up with new
features, the third with fixes. The first one is for changes to what the site is.

## Unreleased

## 2.0.2 - 2027-01-02

- www.billetesdelola.com leads to billetesdelola.com.

## 2.0.1 - 2027-01-02

- www.banknotesoftheworld.com leads to banknotesoftheworld.com.
- The backup works also when there are migrations that production does not have yet.

## 2.0.0 - 2027-01-02

The collection now speaks two languages, each on its own domain: Spanish on billetesdelola.com and
English on [banknotesoftheworld.com](https://banknotesoftheworld.com). Both show the same banknotes.

### The collection

- The whole site is in English on the new domain: pages, currencies, countries, dates and the
  descriptions of the banknotes.
- The English site is about the collection, not about one person. Its about page tells how a one
  yuan note that Jose brought for Lola started it all, with the portraits of both.
- Every page links to the same page in the other language. A small notice offers the language of
  the browser, and it can be closed for good.
- Shared links to the English site have a preview in English.

### Admin panel

- Each banknote has a description in Spanish and another one in English. The AI writes both, and
  a hint asks to check the English one when only the Spanish changes.
- The about page of each language has its own texts.
- `/admin` on the English domain leads to the panel, which is still only on billetesdelola.com.

## 1.6.0 - 2027-01-01

### The collection

- Banknotes turn over like paper: they curve, catch the light and tremble a little when they land.
- In a pile, each banknote shows its front and then its back before the next one comes.
- The page about Lola shows the banknote that started the collection.
- Lola appears among the friends with the portrait of her page.
- The back of a banknote no longer sits slightly lower than its front.

### Admin panel

- The texts of the page about Lola can be edited, next to her photo.

## 1.5.2 - 2027-01-01

- The pile with the very first banknote of the collection is the last one on the home page.

## 1.5.1 - 2027-01-01

- When a banknote matches another one, both can be kept: England and Scotland, for example, have
  different 5 pound notes of the same year.

## 1.5.0 - 2027-01-01

- The front and back photos of a banknote can be swapped in the admin panel.
- A banknote can be cropped again at any time, from the full photo and without uploading it.
- Saving a banknote with the same currency, value and year as another one asks whether to replace
  it or discard the new one. The same value of another year is a different version.

## 1.4.0 - 2027-01-01

Adding a banknote takes fewer steps:

- The corners of the banknote are found automatically in the photo. Any of them can still be
  dragged. It works best on a plain, dark table.
- A magnifying glass shows the corner while it is dragged.
- The corners and the outline are bright pink, easy to see on any banknote.
- After cropping the front, the camera opens again for the back.
- With both photos ready, Claude starts filling in the details of a new banknote. Whatever is
  typed meanwhile is kept.

## 1.3.1 - 2027-01-01

- The serial number is listed with the other details of the banknote, above its story.

## 1.3.0 - 2027-01-01

- Each banknote can have its serial number, in small print on its page and in the admin panel.
- Claude reads the serial number from either side when it fills in the details. It can also be
  typed or corrected by hand.

## 1.2.1 - 2026-12-31

- The admin panel is back on the same wooden table as the site, with scissors and glue at the top.

## 1.2.0 - 2026-12-31

### The collection

- The home page also counts the banknotes, next to the currencies.
- The latest banknotes to arrive come first.
- Each friend can appear with the full name, an initial and the surname, the name and an initial,
  or any other name. The full name stays in the admin panel.

### The admin panel

- A look of its own: a dark workbench with old stamps, scissors and glue, and a sheet of paper.
- The total value of the collection in euros, visible only here.
- The menu has a link back to the banknotes from every page.

## 1.1.0 - 2026-12-30

- The home page links to the latest banknote to arrive.
- An icon for the browser tab and for the home screen of phones: a banknote with a folded corner.
- Sharing a banknote shows its own photo on the table, instead of the general image.
- Safari: country and currency lists are easier to tap, and handwritten names are no longer cut off.
- Clicking the lower left corner of a turned banknote opens its page instead of turning it back.

## 1.0.0 - 2026-12-30

First public version.

### The collection

- Banknotes on a wooden table, in piles by currency. Swipe to turn one over or to go through a pile.
- A page for each banknote, with its story, its value in euros and who brought it.
- Every currency in use, with flags, a world map that names each country, and a search.
- Progress shown as wooden blocks in a tray.
- Pages about Lola and about the friends who brought the banknotes.
- Exchange rates updated every day.
- Preview image when a link is shared.
- Version number at the bottom of every page, with a link to these notes.

### The admin panel

- Add, edit, publish and delete banknotes from a phone, cropping each photo by its four corners.
- Fill in the details with Claude, which recognises the banknote and looks it up on the web.
- Personal links for friends to send their portrait. Each one becomes an engraving, and an admin
  chooses whether to publish the engraving or the original.
- Sign-in with Cloudflare Access.
- Backup of the database and the photos with `npm run backup`.
