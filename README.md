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
- **Nutrition Overview:** calories, protein, carbs, fat, fibre and added sugar for the whole recipe or per serving, a macro ring, labels such as *Fibre Rich* and *Moderate Protein*, a plain-language "What this means" and "How to improve this meal" (curd, paneer, egg, tofu, dal, soya…), an ingredient-by-ingredient table, and key vitamins and minerals as a share of the daily value. It is worked out from the amounts you enter, treated as raw or dry weights, and needs no AI.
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

## The food list behind the nutrition labels

The labels and the Nutrition Overview are worked out from a list of foods: what kind of food each is, its calories, protein, carbs, fat, fibre and eight vitamins and minerals per 100 g, how much of it is added sugar, and what a cup, spoon or piece weighs.

### Two copies of the list

| | Where it lives | Who can change it |
| --- | --- | --- |
| **Built in** | `src/data/foods.ts`, inside the app | You, by editing the file and publishing the app |
| **Database** | the `foods` table in Supabase | You, in the Supabase Table Editor, with no publishing |

The app always has the built-in list, so labels show instantly, work offline, and work for anyone who doesn't use your Supabase project. When it can reach the database it adds those foods on top: a row with the same `name` as a built-in food replaces it, and a row with a new name adds a food. Deleting a database row brings the built-in version back. **Settings → Food list** shows which list is in use and has a *Refresh* button.

The two copies are **not linked**. Changing one never changes the other. A database row replaces the built-in food field by field: a value it leaves empty keeps the built-in one.

### Put the built-in list in the database (once)

1. **SQL Editor** → New query → paste `supabase/foods.sql` → Run. (If Supabase warns about "destructive operations", it is only the `drop policy` and `drop trigger` lines that make the script safe to run twice.)
2. It creates a `foods` table that anyone can read and only the dashboard can change, and fills it with the built-in foods. Running it again adds any foods that are missing, adds the nutrition columns to a table made by an earlier version, and fills nutrition values that are still empty. It never overwrites a value you have edited.

### Add or change a food in the built-in file

Each food is one line in `src/data/foods.ts`:

```ts
{ name: 'ragi', aliases: ['finger millet'], groups: WHOLE_GRAIN, fibre: 11.2, cup: 120, tbsp: 7.5 },
```

- `name`: the main name. `aliases`: other spellings that also match. They must be spelled exactly (plurals are handled); a misspelt ingredient is simply "not recognised".
- `groups`: what kind of food it is. Shortcuts: `MAIN_PROTEIN`, `PULSE`, `NUT`, `MILD_PROTEIN`, `WHOLE_GRAIN`, `PRODUCE`, or your own such as `['grain']`. The groups are `protein`, `strong` (a main protein source), `mild` (a mild one such as milk), `veg`, `grain`, `fibre`, `sugar`, `fat`.
- `fibre`: grams of fibre per 100 g of the raw or dry food.
- Calories, protein, carbs, fat and the vitamins and minerals (iron, calcium, magnesium, potassium, folate, vitamins C, A and B12) per 100 g are in `src/data/nutrients.ts`, keyed by the food's `name`. A food with no entry there shows "no nutrition data" instead of a guess. `npm test` checks that the calories agree with the protein, carbs and fat.
- `sugar`: for sweeteners only, the share of the weight that is added sugar (1 is pure sugar, 0.82 is honey).
- `tsp`, `tbsp`, `cup`, `ml`, `piece`: grams in one of that unit, so "2 tbsp" or "1 carrot" can be turned into grams.
- `ignore: true`: seasonings and liquids that should not affect the labels.

Matching rule: an ingredient goes to the food with the longest matching name ("brown rice" beats "rice"). If two match equally well, the one higher in the file wins, which is why the seasonings are at the top.

After editing, run `npm test`. It checks that no names clash and every food has a group.

### Getting a new food to the database

Adding a food to the file does **not** add it to the database. Do one of these:

- **Publish the app.** The food works everywhere. It does not need to be in the database for that.
- **Copy it to the database too** (only if you want to edit it there later): run `npm run foods:sql`, then paste the new `supabase/foods.sql` into the Supabase SQL Editor and run it. Only missing foods are added.
- **Or skip the file** and add the row in Supabase: Table Editor → foods → Insert row. Every device gets it the next time the app opens, with no publishing.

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
