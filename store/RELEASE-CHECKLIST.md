# Padel Sense: Google Play release checklist

This is the list of things only you can do. Everything technical is already built and sitting
in the project folder (`D:\Projects\padel`). Work down the list in order. Nothing here needs
programming.

Rules checked against Google's own help pages on 6 December 2026 (links at the bottom). Google
changes these pages often, so if Play Console shows something different from this list, believe
Play Console.

**What is already done for you**

- Signed upload file: `dist/padel-sense-release.aab`
- Signed test app you can copy straight onto an Android phone: `dist/padel-sense-release.apk`
- Store text and all form answers: `store/listing.md`
- App icon `store/icon-512.png`, feature graphic `store/feature-graphic.png`, eight phone
  screenshots in `store/screenshots/`
- Privacy policy page: `privacy.html` (goes live at
  https://slot9087.github.io/padel-game/privacy.html once it is pushed to GitHub)
- The upload key, in `D:\Projects\padel-keys` (outside the project on purpose)

---

## Part A. Before you open Play Console

1. **Back up the upload key today.** Copy the whole folder `D:\Projects\padel-keys` to two safe
   places that are not this computer (for example a password manager's file storage and a USB
   stick kept somewhere else). Read the `README.txt` inside it. If this folder is lost you
   cannot update the app without asking Google to reset the key.
2. **Check your employment contract** for anything about outside work, outside income or
   ownership of things you make in your own time. Do this before you take any money for the
   game. If it is unclear, ask in writing.
3. **Settle the name.** "Padel Sense" is the recommended working name. Nobody has done a legal
   trademark search. Before you commit, search the UK trade mark register yourself
   (https://www.gov.uk/search-for-trademark) for "Padel Sense" in classes 9 and 41, and consider
   paying for a proper clearance search if you plan to spend money on marketing. The app ID
   `app.padelsense.game` is permanent once uploaded; the display name can be changed later.
4. **Decide the contact email.** Google shows it publicly on the store page. Create a separate
   address for the game rather than using a personal one. Then put it in two places, replacing
   the text marked TODO: `privacy.html` (near the bottom) and `store/listing.md`.
5. **Decide free or paid.** This build has no in-app purchase. A free app can never be switched
   to paid later; a paid app can be made free. If you plan a "free to try, pay once to unlock"
   model, publish as free and add the unlock in a later version (it is not built yet).
6. **Put the privacy policy online.** Push the project to GitHub (or ask for it to be pushed) so
   that `privacy.html` is live, then open
   https://slot9087.github.io/padel-game/privacy.html in a browser and confirm that it loads and
   shows your contact email. Google checks this link.
7. **Play the test app on a real phone.** Copy `dist/padel-sense-release.apk` to an Android
   phone and install it (the phone will ask you to allow installing from this source). Play a
   full match, a drill and a technique lesson. Check the icon and the name on the home screen.
   Note that once the Play version is installed later, you will need to uninstall this copy first.

## Part B. Create your Google Play developer account

8. Go to https://play.google.com/console/signup and sign in with the Google account you want to
   own the game. You must be 18 or over.
9. Choose **Personal** account ("Yourself"), not Organisation. An organisation account needs a
   registered business and a D-U-N-S number.
10. Fill in your details. Your **developer name** is what the public sees on the store and it
    can be different from your legal name (for example a studio name). Google also asks for your
    legal name, address, a contact email and a phone number, and verifies the email and phone.
    Some of your verified details may be shown on the store page; Play Console tells you which
    before you confirm.
11. Pay the **one-off US$25 registration fee** by credit or debit card (prepaid cards are not
    accepted). The card and your ID must be in your legal name.
12. **Verify your identity** when asked: a photo of a government ID (passport or driving
    licence), and possibly proof of address. This can take a few days. The fee is not refunded
    if verification fails, so type your details exactly as they appear on your ID.
13. **Verify an Android device.** New personal accounts must prove they have access to a real
    Android phone: install the "Google Play Console" app from the Play Store on an Android
    phone, sign in with the same account and follow the prompts. If you do not own an Android
    phone, borrow one for this step.

## Part C. Create the app

14. In Play Console choose **Create app**. Enter:
    - App name: `Padel Sense: Learn the Game` (from `store/listing.md`)
    - Default language: English (United Kingdom)
    - App or game: **Game**
    - Free or paid: your decision from step 5
    - Tick the two declarations (developer programme policies, US export laws).
15. Play Console now shows a Dashboard with a list of set-up tasks. Parts D and E below fill
    them in. You can do them in any order and save drafts.

## Part D. Store listing

16. Open **Grow users → Store presence → Main store listing** (the menu wording moves around;
    look for "Main store listing").
17. Paste the **short description** and **full description** from `store/listing.md`.
18. Upload the **app icon**: `store/icon-512.png`.
19. Upload the **feature graphic**: `store/feature-graphic.png`.
20. Upload the **phone screenshots** from `store/screenshots/` in the order suggested in
    `store/listing.md` (at least 2, up to 8). Skip the tablet screenshot slots.
    Look at each picture first. If the art has been improved since they were taken, ask for the
    capture script to be re-run (`sh tools/store-shots.sh`) so the screenshots match the game.
21. Save.
22. Open **Store settings**. Set category **Games → Sports**, choose the tags listed in
    `store/listing.md`, and enter the contact email (website is optional).

## Part E. App content (the policy forms)

Open **Policy and programmes → App content**. Each item has a Start button. The answers are all
in `store/listing.md`.

23. **Privacy policy:** paste https://slot9087.github.io/padel-game/privacy.html
24. **Ads:** No, the app does not contain ads.
25. **App access:** all functionality is available without special access.
26. **Content rating:** enter your email, choose category **Game**, answer **No** to every
    question as listed in `store/listing.md`. The summary should show the lowest rating
    everywhere (PEGI 3 / Everyone). Submit.
27. **Target audience and content:** tick 13–15, 16–17 and 18 and over. Do not tick the
    under-13 groups (see the note in `store/listing.md`).
28. **Data safety:** answer **No** to "Does your app collect or share any of the required user
    data types?". Finish the form and submit. The store page will then say no data is collected.
29. **Advertising ID:** No.
30. **Government apps, Financial features, Health, News:** No / none for each.

## Part F. Closed testing (required before you can publish)

Google requires every new personal account to run a **closed test with at least 12 testers who
stay opted in for at least 14 days in a row** before it will let you apply to publish. Testers
who leave before 14 days do not count, and a tester who leaves and rejoins starts again from
zero. Start recruiting now; this is the slowest part.

31. **Recruit at least 15 to 20 people** (so that a few dropping out does not sink you). Each
    needs an Android phone and a Google account. Padel club mates are ideal. Collect the Gmail
    address each one uses on their phone.
32. In Play Console open **Test and release → Testing → Closed testing**. Use the existing
    "Closed testing – Alpha" track and choose **Manage track**.
33. **Testers tab:** create an email list, paste in the testers' Gmail addresses, and add a
    feedback email address (your contact email). Save.
34. **Countries / regions:** add at least the United Kingdom (and any other country a tester
    lives in).
35. **Create new release:**
    - When asked about **Play App Signing**, accept it (leave Google managing the app signing
      key). This is what lets a lost upload key be reset.
    - Upload `dist/padel-sense-release.aab` from the project folder.
    - Release name: leave as suggested (1.0.0).
    - Release notes: paste the "What's new" text from `store/listing.md`.
36. Choose **Next**, fix anything shown as an error (warnings can usually be left), then
    **Save** and **Send for review**. Google reviews the app before testers can get it; allow a
    few days, sometimes up to a week.
37. When the release is approved, go back to the **Testers** tab and copy the **"Join on the
    web" link**. Send it to every tester with these instructions: open the link on the phone,
    tap "Become a tester", then tap the link to install the game from Google Play.
38. **Keep 12 or more testers opted in for 14 full days.** Check the count on the Dashboard.
    Ask testers to actually play on several different days and to send you comments. Write the
    feedback down as you get it: Google asks for it in step 40. Do not tell testers they can
    leave when the 14 days are up; they must still be opted in when you apply.
39. If testers find problems, fix them and upload a new version to the same closed track. Each
    new upload needs a higher version number: this is a small technical step (raise
    `versionCode` in `android/app/build.gradle` by 1 and run `sh tools/build-release.sh`), so
    ask for it to be done. The 14 days are counted on testers staying opted in, so an update should not restart them.

## Part G. Apply for production, then publish

40. After 14 days with 12 or more testers, the Dashboard shows **Apply for production**. The
    form asks, in your own words:
    - how you recruited testers and how easy it was;
    - whether they used all the features, and whether that matches how real players will use it;
    - a summary of the feedback you got and how you collected it;
    - who the game is for, what makes it different, and roughly how many installs you expect
      in the first year;
    - what you changed because of the test and why you think it is ready.
    Answer honestly and specifically. Click Next or Apply on each section or your answers are
    lost.
41. Wait for Google's decision. It usually takes seven days or less. If they say no, they tell
    you why; the usual reasons are too few testers still opted in or too little real use, and
    the fix is to keep the test running longer and apply again.
42. When production access is granted: **Test and release → Production → Create new release**,
    add the same (or latest) `.aab`, choose the countries to sell in, and **Send for review**.
    When that review passes, the game is live on Google Play.
43. After launch: keep the keys folder backed up, keep the contact email monitored (Google sends
    policy notices there), and expect to release an update at least once a year, because Google
    requires apps to keep up with new Android versions.

---

## Not done yet

Be clear-eyed about these before spending money on marketing.

- **No in-app purchase.** The one-off unlock is not implemented. This build is either
  completely free or a paid download. Adding the unlock later needs code, a product set up in
  Play Console, a payments profile, and updates to the listing, the content rating answers and
  the privacy policy.
- **No iOS build.** An iPhone version needs a Mac with Xcode, an Apple Developer account (about
  £79 a year) and its own set of store assets and review. None of that has been started.
- **Art and animation are first-release quality, not studio quality.** The players are free
  public-domain models with kit painted on, and the swings are posed in code rather than motion
  captured. The racket does not always visibly meet the ball, there is no sidestep animation, and
  the crowd is static. If the art changes, re-capture the store screenshots with
  `sh tools/store-shots.sh`.
- **Coaching content has not been reviewed by a qualified padel coach.** The tactical hints,
  the three-step stroke demonstrations and the drill instructions were written without
  professional sign-off. Get a qualified coach to review every cue before promoting the game as
  something that teaches real padel.
- **No trademark search.** The name was checked only against store listings and the web.
- **Employment-contract check** for outside income (step 2) has not been done.
- **Only tested in a simulated browser.** The release build has not been played on a range of
  real Android phones; the closed test is where that happens. There is no crash reporting, by
  design, so problems will only reach you if testers tell you.
- **Tablet and landscape layouts** have not been designed; the app is locked to portrait.

## Sources (checked 6 December 2026)

- App testing requirements for new personal developer accounts (12 testers, 14 days, the
  production application questions, review time):
  https://support.google.com/googleplay/android-developer/answer/14151465?hl=en-GB
- How to use Play Console: registration fee, age 18, ID, device verification:
  https://support.google.com/googleplay/android-developer/answer/6112435?hl=en-GB
- Required developer account information (developer name, legal name, address, email, phone):
  https://support.google.com/googleplay/android-developer/answer/10788890
  and https://support.google.com/googleplay/android-developer/answer/13628312
- Preview assets (icon 512 × 512, feature graphic 1024 × 500, screenshot rules, 80-character
  short description): https://support.google.com/googleplay/android-developer/answer/9866151?hl=en-GB
- Data safety form (what counts as "collected", on-device data, privacy policy needed even when
  nothing is collected): https://support.google.com/googleplay/android-developer/answer/10787469?hl=en-GB
- Content ratings questionnaire:
  https://support.google.com/googleplay/android-developer/answer/9859655?hl=en-GB
- Target API level requirement (new apps must target Android 16, API 36, or higher from
  31 August 2026; this build targets API 37):
  https://support.google.com/googleplay/android-developer/answer/11926878?hl=en-GB
