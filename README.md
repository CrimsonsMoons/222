# GitHub Pages Location Visitor Dashboard

This version is made for GitHub Pages. It uses only static HTML, CSS, and JavaScript in the repository root. Firebase securely handles login and the live visitor list.

No included file or folder name starts with a dot.

## What it does

- Requests browser location permission shortly after the page opens.
- Uploads a location only after the visitor approves.
- Shows an optional display name, coordinates, accuracy, browser, arrival time, and last-active time.
- Gives the visitor a Stop Sharing button.
- Uses anonymous Firebase Authentication so each visitor can update only their own record.
- Lets only the configured Firebase owner UID read all visitor records.
- Shows online and stale visitors in `owner.html`.

## Important password change

The old password `2` cannot be used securely with Firebase Authentication. Firebase passwords must contain at least 6 characters.

For an easy first setup, use:

- Dashboard username: `1`
- Firebase owner email: `owner@example.com`
- Temporary Firebase password: `222222`

Change `222222` to a stronger password after testing.

The username is controlled in `firebase-config.js`. The password is never stored in this GitHub repository.

## Part 1 — Create Firebase

1. Open the Firebase Console and create a project.
2. In Project Overview, add a Web App.
3. Firebase gives you a configuration object.
4. Open `firebase-config.js`.
5. Replace every `PASTE_...` value with the matching Firebase value.

## Part 2 — Enable authentication

1. In Firebase, open Authentication.
2. Open Sign-in method.
3. Enable Anonymous.
4. Enable Email/Password.
5. Open the Users tab.
6. Add a user:
   - Email: `owner@example.com`
   - Password: `222222` or a stronger password.
7. Copy the new owner's UID.

## Part 3 — Create Firestore and secure it

1. In Firebase, open Firestore Database.
2. Create the database in Production mode.
3. Open this package's `firestore.rules` file.
4. Replace `PASTE_OWNER_UID_HERE` with the owner's UID.
5. In Firebase Firestore, open Rules.
6. Replace all existing rules with the contents of `firestore.rules`.
7. Press Publish.

Do not set the rules to `allow read, write: if true`. That would expose visitor locations.

## Part 4 — Allow your GitHub address

In Firebase Authentication settings, open Authorized domains.

Add:

`YOUR-GITHUB-USERNAME.github.io`

Do not include `https://` and do not include the repository name.

## Part 5 — Upload to GitHub

Upload these files directly to the repository root:

- `index.html`
- `owner.html`
- `privacy.html`
- `styles.css`
- `firebase-config.js`
- `visitor.js`
- `owner.js`
- `firestore.rules`
- `README.md`

The repository root must show `index.html`. Do not place everything inside another folder.

## Part 6 — Turn on GitHub Pages

1. Open the GitHub repository.
2. Select Settings.
3. Select Pages.
4. Under Source, choose Deploy from a branch.
5. Select the `main` branch.
6. Select `/(root)`.
7. Press Save.

No workflow file is required.

Your public page will be:

`https://YOUR-GITHUB-USERNAME.github.io/REPOSITORY-NAME/`

Your owner dashboard will be:

`https://YOUR-GITHUB-USERNAME.github.io/REPOSITORY-NAME/owner.html`

## Testing

1. Open the public page in a private/incognito window or another device.
2. Approve the browser's location prompt.
3. Open `owner.html`.
4. Sign in with username `1` and the Firebase password you created.
5. Confirm the visitor appears.
6. Press Stop Sharing and confirm the entry disappears.

Location normally works only on secure HTTPS pages. GitHub Pages supplies HTTPS.

## Troubleshooting

### “Firebase connection failed”
The values in `firebase-config.js` are missing or incorrect.

### “Firebase blocked the visitor list”
The signed-in owner's UID does not exactly match the UID in the published Firestore rules.

### Visitor sign-in fails
Enable Anonymous Authentication and add your `github.io` domain to Authorized domains.

### Login says incorrect username or password
Confirm the Firebase user email matches `OWNER_LOGIN_EMAIL` and use a password of at least 6 characters.

### The permission prompt does not appear
Press Share My Location. Also check the browser's site permissions and make sure location access is not blocked.
