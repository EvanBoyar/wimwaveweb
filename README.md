# Wimwave for the web

Sends sound to a nearby AM radio by drawing stripes on a phone's screen. It runs in the browser, with nothing to install.

**[Open Wimwave](https://evanboyar.github.io/wimwaveweb/)**

The [Android app](https://github.com/EvanBoyar/wimwave) does more and keeps better time. Its README explains
[how this works](https://github.com/EvanBoyar/wimwave#how-it-works).

## Photosensitive epilepsy warning

Transmitting fills the whole screen with flickering stripes. Patterns like these can trigger seizures in some people, including
people who have never had one. If you or anyone nearby has epilepsy, or has ever had a seizure, don't use this without asking a
doctor first.

## Using it

1. Turn the screen brightness all the way up, and turn off battery saver.
2. Tap **Match my radio**, set an AM radio to the frequency shown, and lay it against the screen.
3. Leave the radio alone. The page moves its signal until the microphone hears it land there, which takes a minute or so. If
   you'd rather not use the microphone, you can listen for it yourself.
4. Pick a test tone, the microphone or an audio file, and tap **Transmit**.

While it transmits, the arrow buttons tune up and down, and so do the arrow keys on a computer.

It sends AM, and narrow FM for radios that receive it. Sound is handled on the phone and isn't uploaded anywhere.

## What to expect

- **Android** should work best, ideally in Chrome. A browser can't choose exactly when each picture appears, so there may be
  some crackle.
- **iPhones** don't let a page use the whole screen, which adds buzz. Adding the page to the Home Screen should help.
- **Computers** mostly have LCD screens, which flip the voltage from column to column. That cancels plain stripes, so there are
  eight stripe patterns, and matching the radio picks the strongest. Chrome is the best choice, since Safari usually runs
  pages at 60 pictures a second.
- **Phones set below their full resolution** blur the stripes. Pick the highest resolution in the phone's display settings.

## Hosting it

It is a handful of plain files with no build step. Any static host works, but it has to be served over HTTPS or browsers
won't allow the microphone. To try it locally, run `python3 -m http.server` in this folder and open `http://localhost:8000`.

- `tx.js` turns sound into stripes. It doesn't touch the page.
- `index.html` is everything else.

The Barlow typeface is under the [SIL Open Font License](fonts/OFL.txt).
