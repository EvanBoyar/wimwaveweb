# Wimwave for the web

Sends sound to a nearby AM radio by drawing stripes on a phone's screen. It runs in the browser, with nothing to install.

**[Open Wimwave](https://evanboyar.github.io/wimwaveweb/)**

The [Android app](https://github.com/EvanBoyar/wimwave) does more and keeps better time. Its README explains
[how this works](https://github.com/EvanBoyar/wimwave#how-it-works).

**Epilepsy warning:** transmitting fills the screen with flickering stripes, which can trigger seizures in people with
photosensitive epilepsy.

## Using it

1. Turn the screen brightness all the way up, and turn off battery saver.
2. Tap **Match my radio** and lay an AM radio against the screen, tuned to any spot without a station. If you know what
   frequency it's on, type it in and the page's dial will agree with the radio's.
3. Leave the radio alone. The page moves its signal until the microphone hears it land there, which takes a minute or so. If
   you'd rather not use the microphone, you can listen for it yourself.
4. Pick a test tone, the microphone or an audio file, and tap **Transmit**.

While it transmits, the arrow buttons tune in steps of 10 or 1 kHz. On a computer the up and down arrow keys do too, and holding
Shift makes them 1 kHz.

Settings has switches to hide the controls when transmission starts, repeat an audio file, and wait for the spacebar before
sending. All are off at first.

It sends AM, and narrow FM for radios that receive it. Sound is handled on the phone and isn't uploaded anywhere.

## What to expect

- **Android** should work best, ideally in Chrome. A browser can't choose exactly when each picture appears, so there may be
  some crackle.
- **iPhones** only give a web page the whole screen when it's opened from the Home Screen, so the page asks you to add it there
  first. This works from Safari and Chrome.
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
