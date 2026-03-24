# VibeMap

VibeMap is an Expo + React Native app for discovering local culture spots with a map-first experience.

## Highlights

- Live map UI with interactive place pins
- Interest-based filtering
- Route planner (start to destination)
- Along-route recommendations
- Travel popups for famous vs undiscovered nearby places
- Expo Go compatible mobile workflow

## Tech Stack

- Expo Router
- React Native
- react-native-maps
- Zustand (state)
- TypeScript

## Quick Start

1. Install dependencies

```bash
npm install
```

2. Create local environment file

```bash
copy .env.example .env.local
```

3. Fill required env values in `.env.local`

- `EXPO_PUBLIC_MAPMYINDIA_TILE_URL_TEMPLATE`
- `EXPO_PUBLIC_DIRECTIONS_URL_TEMPLATE` (optional but recommended)

4. Start the app

```bash
npx expo start --clear --tunnel
```

5. Open on phone

- Install Expo Go
- Scan the QR from terminal/browser

## Environment Variables

This project keeps secrets out of git.

- Use `.env.local` for your local values (ignored by git)
- Use `.env.example` as the safe template
- Never commit real API keys or tokens

## Screenshots

Add app screenshots here to showcase the project:

- Map screen
- Route planner open state
- Bottom sheet places
- Detail screen

Example markdown after uploading images to the repo:

```md
![Map Screen](assets/screenshots/map-screen.png)
![Route Planner](assets/screenshots/route-planner.png)
![Bottom Sheet](assets/screenshots/bottom-sheet.png)
![Detail Screen](assets/screenshots/detail-screen.png)
```

## Scripts

```bash
npm run start
npm run android
npm run ios
npm run web
npm run lint
```

## Repository Safety

- `.env.local` is ignored
- `.env.example` is committed as template only
- No production credentials should be pushed
