# Google Play listing: Padel Sense

Everything here is ready to copy and paste into Play Console. Text inside the grey boxes is the
exact text to paste. British English throughout. Lengths were checked on 6 December 2026.

> **Working name.** "Padel Sense" is the recommended name (see the report that came with this
> pack). If you change it: edit `appName` in `capacitor.config.json`, run
> `node store/apply-identity.js && node store/make-assets.js`, then replace the name in this file and
> in `privacy.html`, and rebuild with `sh tools/build-release.sh`.

## App details

| Field | Value |
|---|---|
| App name (max 30) | `Padel Sense: Learn the Game` (27 characters) |
| Shorter alternative | `Padel Sense` (11 characters) |
| Default language | English (United Kingdom) – en-GB |
| App or game | Game |
| Free or paid | **TODO (owner decides).** There is no in-app purchase in this build, so the choice is "Free" or a one-off paid download. A free app can never be changed to paid later; a paid app can be made free. |
| Package name (app ID) | `app.padelsense.game` (set in the build; cannot change after first upload) |
| Contact email | **TODO (owner): add a contact email address. It is shown publicly on the store page.** |
| Website (optional) | https://slot9087.github.io/padel-game/ |
| Privacy policy URL | https://slot9087.github.io/padel-game/privacy.html |

## Short description (max 80)

```
Play doubles padel and learn real tactics, shot choice and technique as you go.
```

(79 characters)

## Full description (max 4000)

```
Padel Sense is a doubles padel game built to teach the real sport. You play points, and the game shows you which shot the situation calls for, how the stroke is played, and what to work on next.

You control one player in a doubles pair against two computer opponents on a glass-walled court. Move with your left thumb, pick your shot with your right, and hold left or right to aim.

SIX SHOTS, EACH WITH A JOB
• Drive, lob and chiquita for the low ball
• Bandeja, vibora and smash for the ball above your head
Choosing the right one is the point of the game: lob to push the net pair back, play the bandeja to keep the net, save the smash for the short lob.

COACHING THAT STOPS AND SHOWS YOU
The first time you play each shot, the game pauses and demonstrates the stroke in three steps: prepare, contact, finish. Then it is your turn. Trace the swing with your finger and get feedback on your swing path, contact point and tempo. You can revisit all seven strokes, including the volley, from the Technique menu at any time.

SEVEN DRILLS
Short ten-ball lessons with a three-star rating: the deep drive, the lob over the net players, playing off the back glass, punishing the short lob, the bandeja, the vibora into the side glass and the volley to the corner. Your best scores are saved.

A CAREER TO CLIMB
Fifteen opponent pairs across five tiers, from a club social to the pro tour. Every pair has a playing style, a scouting report and a bonus goal. Wins and bonus goals earn skill points to spend on speed, control and power.

QUICK MATCH
Set the match length, pick an opponent level from 1 to 10 and choose who you face: all-rounders, the wall, lobbers or attackers.

ANALYSIS AFTER EVERY MATCH
Four scores (shots in, right shot, depth, at the net), a map of where your shots landed, what went well and what to work on, with a link straight to the matching drill.

MAKE IT YOURS
Design your player: build, skin tone, hair, headwear, kit, racket and playing hand. Play in 3D or switch to the classic 2D view.

NO ADS, NO ACCOUNT, NO TRACKING
• No adverts
• No sign-up
• No analytics
• Plays offline
• Your progress is saved only on your device

A note on what this is: Padel Sense is a game that teaches padel ideas. It is not a substitute for lessons with a qualified coach, and time on a real court is still what counts.

Padel Sense is an independent game and is not affiliated with any padel federation, tour, club or brand.
```

(2,434 characters)

## Graphics to upload

| Play Console slot | File | Size |
|---|---|---|
| App icon | `store/icon-512.png` | 512 × 512 PNG |
| Feature graphic | `store/feature-graphic.png` | 1024 × 500 PNG, no transparency |
| Phone screenshots (2 to 8) | `store/screenshots/01-menu.png` to `08-technique-list.png` | 1080 × 1920 PNG, no transparency |

Suggested screenshot order: 02-match, 03-coaching, 04-trace-the-swing, 06-analysis, 05-drill,
07-career, 08-technique-list, 01-menu. Put the strongest pictures first; only the first three or
four are seen without scrolling.

Tablet screenshots (7-inch and 10-inch) are optional. Play Console may nag about them; they are
not needed to publish a phone game.

## Category and tags

- **Category:** Games → Sports
- **Tags** (Play Console offers a fixed list; pick up to five, closest available): Sports, Tennis
  (the nearest racket-sport tag if "Padel" is not offered), Simulation, Single player, Offline.

## Content rating questionnaire (IARC)

Email address: the contact email (TODO, owner). Category: **Game**.

| Question area | Answer |
|---|---|
| Violence (any kind, including cartoon or sports violence) | No |
| Fear / horror content | No |
| Sexuality or nudity | No |
| Gambling, simulated gambling or real-money betting | No |
| Bad language or crude humour | No |
| Drugs, alcohol or tobacco | No |
| Can users interact or exchange content (chat, messages, images)? | No |
| Does the game share the user's current location with other users? | No |
| Does the game allow purchases of digital goods? | No (change to Yes if an in-app unlock is added later) |
| Does the game give unrestricted access to the internet (a browser)? | No |
| Discrimination, extremist or other sensitive content | No |

Expected result: the lowest rating in every region (PEGI 3, ESRB Everyone, USK 0, "Rated for 3+").
If the summary page shows anything higher, an answer has been entered wrongly: go back and check.

## Target audience and content

- **Target age groups:** 13–15, 16–17 and 18 and over.
  The game is suitable for everyone, but it is made for people who play or want to play real
  padel, not designed for young children. Ticking any group under 13 brings in Google's Families
  policy rules for no benefit, so leave those unticked.
- **Could the store listing unintentionally appeal to children?** No.

## Other "App content" declarations

| Declaration | Answer |
|---|---|
| Ads: does the app contain ads? | No |
| App access | All functionality is available without special access (no login) |
| Advertising ID: does the app use an advertising ID? | No |
| Government app | No |
| Financial features | None |
| Health features | None |
| News app | No |

## Data safety form

| Question | Answer |
|---|---|
| Does your app collect or share any of the required user data types? | **No** |
| Is all of the user data collected by your app encrypted in transit? | Not asked when the answer above is No |
| Do you provide a way for users to request that their data is deleted? | Not asked when the answer above is No |
| Privacy policy | https://slot9087.github.io/padel-game/privacy.html |

Why "No" is the correct answer: Google counts data as "collected" only when it is sent off the
device. The game saves settings, career progress, drill scores and the player design in the
app's own storage on the phone and sends nothing anywhere. It has no accounts, no ads, no
analytics and no third-party tracking code. The store page will then show "No data collected"
and "No data shared with third parties".

If an in-app purchase, analytics, crash reporting or online features are ever added, this form
and the privacy policy must be updated before that version is released.

## What's new text for the first release (max 500)

```
First release: career ladder, quick match, seven drills, technique coaching and post-match analysis.
```
