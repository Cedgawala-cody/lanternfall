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

6. **Realtime Database** > Create database > the location nearest to you > locked mode. This carries the chat, who is
   online, announcements and presents. Copy its address into `databaseURL` in `js/config/online.js`, then open its **Rules**,
   replace everything with this (with your own Player ID, see part 3) and press Publish:

```json
{
  "rules": {
    ".read": false,
    ".write": false,
    "chat": {
      ".read": "auth != null",
      ".indexOn": ["at"],
      "$id": {
        ".write": "auth != null && (newData.exists() ? (!data.exists() && newData.child('uid').val() === auth.uid && (auth.uid === 'YOUR-PLAYER-ID' || (!root.child('muted').child(auth.uid).exists() && newData.parent().parent().child('talk').child(auth.uid).val() === now))) : (auth.uid === 'YOUR-PLAYER-ID' || data.child('uid').val() === auth.uid || data.child('at').val() < now - 86400000))",
        ".validate": "newData.hasChildren(['uid', 'name', 'text', 'look', 'at'])",
        "uid": { ".validate": "newData.val() === auth.uid" },
        "at": { ".validate": "newData.val() === now" },
        "name": { ".validate": "newData.isString() && newData.val().length > 0 && newData.val().length <= 20" },
        "text": { ".validate": "newData.isString() && newData.val().length > 0 && newData.val().length <= 200" },
        "look": { ".validate": "newData.isString() && newData.val().length <= 4000" },
        "c": { ".validate": "auth.uid === 'YOUR-PLAYER-ID' && newData.isString() && newData.val().length <= 80" },
        "news": { ".validate": "auth.uid === 'YOUR-PLAYER-ID' && newData.isBoolean()" },
        "$other": { ".validate": false }
      }
    },
    "talk": {
      "$uid": {
        ".write": "auth != null && auth.uid === $uid && newData.exists()",
        ".validate": "newData.val() === now && (!data.exists() || data.val() < now - 1500)"
      }
    },
    "here": {
      ".read": "auth != null",
      "$uid": {
        ".write": "auth != null && auth.uid === $uid",
        ".validate": "newData.hasChildren(['name', 'look', 'level', 'floor', 'at'])",
        "at": { ".validate": "newData.val() === now" },
        "name": { ".validate": "newData.isString() && newData.val().length > 0 && newData.val().length <= 20" },
        "look": { ".validate": "newData.isString() && newData.val().length <= 4000" },
        "level": { ".validate": "newData.isNumber()" },
        "floor": { ".validate": "newData.isNumber()" },
        "place": { ".validate": "newData.isString() && newData.val().length <= 12" },
        "title": { ".validate": "newData.isString() && newData.val().length <= 60" },
        "tc": { ".validate": "newData.isString() && newData.val().length <= 40" },
        "wave": { ".validate": "newData.isString() && newData.val().length <= 60" },
        "waveAt": { ".validate": "newData.isNumber()" },
        "c": { ".validate": "auth.uid === 'YOUR-PLAYER-ID' && newData.isString() && newData.val().length <= 80" },
        "$other": { ".validate": false }
      }
    },
    "news": {
      ".read": "auth != null",
      ".write": "auth != null && auth.uid === 'YOUR-PLAYER-ID'",
      ".validate": "newData.hasChildren(['uid', 'name', 'text', 'at']) && newData.child('text').isString() && newData.child('text').val().length <= 200 && newData.child('at').val() === now"
    },
    "muted": {
      "$uid": { ".write": "auth != null && auth.uid === 'YOUR-PLAYER-ID'", ".validate": "newData.val() === true" }
    },
    "gifts": {
      "$uid": {
        ".read": "auth != null && auth.uid === $uid",
        "$id": {
          ".write": "auth != null && (auth.uid === 'YOUR-PLAYER-ID' || (auth.uid === $uid && !newData.exists()))",
          ".validate": "newData.hasChildren(['kind', 'id', 'n', 'at']) && newData.child('kind').isString() && newData.child('id').isString() && newData.child('n').isNumber() && newData.child('n').val() > 0"
        }
      }
    }
  }
}
```

## 2. GitHub Pages

1. Make a new **public** repository, for example `lanternfall`, and put the contents of this folder in it.
2. Repository **Settings > Pages** > Deploy from a branch > `main`, `/ (root)` > Save.
3. In Firebase: **Authentication > Settings > Authorized domains** > add `YOUR-NAME.github.io`.

## 3. You

Open the site, sign in, and copy your **Player ID** from Settings. Put it in `OWNERS` in `js/config/online.js`,
and in the Realtime Database rules in place of every `YOUR-PLAYER-ID`, so that you can announce things and send presents.
