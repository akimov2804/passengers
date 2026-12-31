# Passengers

[На русском](README.ru.md)

A Lemmings-style puzzle game about the Moscow metro. Passengers get off the train and walk on their own, and the player gives them roles to lead the crowd out before the station closes.

**[Play in the browser](https://akimov2804.github.io/passengers/)** or **[download the APK](https://akimov2804.github.io/)**

![Menu, metro map and a station](docs/screens.png)

52 stations on six lines plus the secret Metro-2, nine roles, transfers, a daily station and a roguelike shift mode with upgrades. Works offline, no ads or purchases. The game is in Russian.

It is written in JavaScript with Three.js. On Android it runs inside a small Kotlin app with a WebView, and the built `web/dist/index.html` opens in a browser as well.

## What's inside

- `app/`: the Android app. The game is in `app/src/main/assets/index.html`.
- `web/src/`: game sources. `sim.js` is the simulation and path prediction, `levels.js` the lines and stations, `render3d.js` the 3D, `main.js` the interface, tutorial and modes. `three.min.js` is Three.js r160 (MIT, license next to it).
- `web/tools/calib.js`: a bot that plays the levels and sets the star targets. Writes `web/src/calib.gen.js`.
- `.github/workflows/`: builds the APK and publishes the web version to GitHub Pages.

## Building the APK

Open the folder in Android Studio, or run this with the Android SDK and JDK 17:

```bash
./gradlew assembleDebug
```

The file is `app/build/outputs/apk/debug/app-debug.apk`. GitHub Actions publishes a signed one in Releases when `versionName` changes.

For a signed release set `PASSENGERS_KEYSTORE`, `PASSENGERS_KEYSTORE_PASSWORD`, `PASSENGERS_KEY_ALIAS` and `PASSENGERS_KEY_PASSWORD`, then run `./gradlew assembleRelease`. Without them the debug key is used.

## Changing the game

1. Edit the files in `web/src/`.
2. If you changed maps or roles, run `node web/tools/check_maps.js` and then `node web/tools/calib.js` (takes a few minutes).
3. Run `python3 web/build.py`. It bundles everything into one `index.html` and copies it to the app assets.

## Level format

A 9×13 map with an island platform: tracks in the outer columns, train doors next to them. `style` sets how the station looks.

```
#  wall/pylon    E  exit            T  turnstile (opens and closes)
.  floor         D  train door      ^ > v <  escalator / moving walkway
o  column        n  bench           =  tracks (the passenger rides back)
x  repair tape   S  service door    K  attendant
P  transfer (only for passengers who need it)
```

## Replays

The simulation always steps at 1/60 s, and player actions are logged with the step number. A replay is the same game with the same seed and the log applied through `Sim.applyLog`.

An unofficial hobby project, not affiliated with the Moscow Metro.
