# 🍲 Recipe Log

Keep a journal of everything you cook, with photos, recipes and ratings, and shop for it.

Built with React + TypeScript + Vite. There's no server: everything is stored in your browser (localStorage, and IndexedDB for photos). It can be installed on a phone's home screen and works offline.

## Features

**Home**: a greeting, your recent cooks, a few stats, and a shortcut to log your next recipe.

**Journal**: a photo gallery of your recipes, filterable by category, searchable, and sortable by recently cooked, highest rated, most cooked or A–Z. 🎲 *Surprise me* picks one, favoring favorites and recipes you haven't made in a while. **Favorites** and **Collections** (recipes grouped by tag) are shortcuts into the same gallery.

**Log a recipe**: add a photo, name, time and servings, then ingredients, method steps, a rating and a note. A live preview shows how the card will look. Saving also records your first cook. You can also ✨ import from a photo (cookbook page, handwritten card) or pasted text using Claude (needs your own API key).

**A recipe page**
- Ingredients with checkboxes and a serving scaler that rounds to sensible kitchen amounts; copy them or share the whole recipe
- **Cook history**: every time you cooked it, with date, rating, note and photo. Add one with *I cooked this*, and edit or delete any of them
- Allergy / dislike warnings for each family member
- Notes for next time

**Cook mode**: one step at a time in big text, the screen stays on, ingredient checklist, timers detected from the steps ("simmer 10 minutes" becomes a 10 min timer button), and an option to read steps aloud. When you finish, it opens the recipe so you can rate how it went.

**Settings**: family members and foods they avoid (group words like *nuts, dairy, gluten, non-veg* work), the AI key, light/dark theme, and backup/restore (a JSON file that includes photos).

## Keeping your recipes on all your devices (optional)

By default everything stays on the device. To keep one recipe book on your phone and laptop, or to let other people have their own, connect a free [Supabase](https://supabase.com) project. Each person creates an account in the app and gets a **separate, private** recipe book. Two people can also share one book by signing in with the same login.

1. Create a Supabase project (free tier).
2. **SQL Editor** → New query → paste `supabase/schema.sql` → Run. This creates a private table and a private photo bucket.
3. **Authentication → Sign In / Providers**: make sure **Allow new users to sign up** is **on**. Under **Email**, switch **Confirm email** off unless you have set up your own email sender (Supabase's built-in one only emails your own team and is heavily rate-limited).
4. **Project Settings → API**: copy the *Project URL* and the *publishable* (or *anon*) key.
5. For the deployed site, add them as repository **variables** named `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (Settings → Secrets and variables → Actions → Variables), then re-run the deploy. To try it locally, copy `.env.example` to `.env.local`.
6. On each device open **Settings → Sync between devices** and sign in or create an account.

How it behaves: changes are sent a moment after you make them and picked up when you reopen the app (and every 30 seconds while it's open). Each recipe and cook syncs separately, and if two devices edit the same item the last edit wins. Recipes saved on a device before it ever signed in are added to the account when it first signs in. Signing in as a *different* account on that device clears the previous account's recipes from the device (they stay in its cloud copy) so each account only ever sees its own; if the device holds changes that never synced, you're asked before they are discarded. The theme and the AI key stay local. Restoring a backup replaces your data, and with sync on that replacement is shared too.

There is no password reset yet: it needs your own email sender. Until then, a forgotten password means the cloud copy can't be reached, though recipes already on a device stay there and can be saved with **Download backup**.

## Run it

```bash
npm install
npm run dev
```

Then open the URL it prints (usually http://localhost:5173).

| Script | What it does |
| --- | --- |
| `npm run dev` | Dev server with hot reload |
| `npm run build` | Type-check and production build into `dist/` |
| `npm run preview` | Serve the production build (offline/install support only works here, not in dev) |
| `npm test` | Unit tests for the ingredient parser, scaler, allergy matching and loading older saves |
| `npm run lint` | Lint |

## AI import

Recipe import calls the Claude API (`claude-opus-5-5`) straight from the browser with an Anthropic API key you paste in Settings. The key stays in that browser's storage and is left out of backups. Each import costs roughly a cent.

## Data & privacy

All data stays on the device you use. To move to another device, or to keep a safety copy, use **Settings → Download backup** and **Restore from file**.
