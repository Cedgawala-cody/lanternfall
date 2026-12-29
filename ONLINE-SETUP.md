# Putting Lanternfall online, free

The website sits on GitHub Pages. Google sign-in and saves use Firebase's free Spark plan, which needs no payment card.
If the free limits are ever reached, online saving pauses until the next day; nothing is charged.

## 1. Firebase (about 5 minutes, needs a Google account with 2-step verification)

1. Open https://console.firebase.google.com and create a project called `lanternfall`. Leave Analytics off.
2. **Authentication** > Get started > **Google** > Enable > Save.
3. **Firestore Database** > Create database > Standard edition > a location near you (`asia-southeast1` is Singapore) > production mode.
4. In Firestore open **Rules**, replace everything with this, and press Publish:

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /saves/{uid} {
      allow read: if request.auth != null && request.auth.uid == uid;
      allow create, update: if request.auth != null && request.auth.uid == uid
        && request.resource.data.keys().hasOnly(['text', 'floor', 'level', 'rev', 'at'])
        && request.resource.data.text is string && request.resource.data.text.size() < 700000
        && request.resource.data.rev == (resource == null ? 1 : resource.data.rev + 1);
    }
    match /board/{uid} {
      function num(k) { return request.resource.data[k] is number && request.resource.data[k] >= 0 && request.resource.data[k] <= 1000000000; }
      allow read: if request.auth != null;
      allow delete: if request.auth != null && request.auth.uid == uid;
      allow create, update: if request.auth != null && request.auth.uid == uid
        && request.resource.data.keys().hasOnly(['name', 'floor', 'level', 'power', 'tower', 'climbs', 'found', 'look', 'at'])
        && request.resource.data.name is string && request.resource.data.name.size() > 0 && request.resource.data.name.size() <= 20
        && request.resource.data.look is string && request.resource.data.look.size() <= 4000
        && num('floor') && num('level') && num('power') && num('tower') && num('climbs') && num('found')
        && request.resource.data.at == request.time
        && (resource == null || request.time > resource.data.at + duration.value(60, 's'));
    }
  }
}
```

5. **Project settings** (the gear) > Your apps > **Web** (`</>`) > register `lanternfall`. Copy the four values
   `apiKey`, `authDomain`, `projectId` and `appId` into `js/config/online.js`. They are not secrets: the rules above are
   what protects the saves.

## 2. GitHub Pages

1. Make a new **public** repository, for example `lanternfall`, and put the contents of this folder in it.
2. Repository **Settings > Pages** > Deploy from a branch > `main`, `/ (root)` > Save.
3. In Firebase: **Authentication > Settings > Authorized domains** > add `YOUR-NAME.github.io`.

## 3. You

Open the site, sign in, and copy your **Player ID** from Settings. Put it in `OWNERS` in `js/config/online.js`.
