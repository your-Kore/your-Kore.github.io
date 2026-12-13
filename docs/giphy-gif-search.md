# GIPHY GIF search setup

Kore uses the official GIPHY GIF API for live trending and search results. The existing Wikimedia Commons collection remains available in a separate tab. Results from the two providers are never mixed.

## Create an API key

1. Open https://developers.giphy.com/dashboard/ and sign in or create a GIPHY developer account.
2. Create an API key for the Kore web chat integration.
3. The beta key currently has a documented limit of 100 API calls per hour. If the project exceeds this, request production access in the GIPHY dashboard.

## GitHub Pages

In the repository, open Settings → Secrets and variables → Actions → Variables → New repository variable. Add:

- Name: `VITE_GIPHY_API_KEY`
- Value: the API key from the GIPHY developer dashboard.

Then rerun the `Deploy Kore to GitHub Pages` workflow or push a new commit.

## Local development

Add the following line to `.env.local` (do not commit that file):

```dotenv
VITE_GIPHY_API_KEY=YOUR_GIPHY_API_KEY
```

Restart Vite after changing environment variables.

## Important behavior and terms

- GIPHY requires trending and search API calls to be made directly from the client. The key is therefore included in the browser build; it is a public client integration key, not a private server credential. Do not use a Supabase service-role key here.
- Requests use the `g` content rating.
- Search terms may be kept locally as recent queries, but GIF API responses and media files are not cached or copied.
- GIPHY results are displayed separately from the Wikimedia Commons collection, with creator/source links and a visible “Powered by GIPHY” label.
- GIPHY's terms currently require the official GIPHY logo mark as well as “Powered by GIPHY”. Download the approved attribution marks from https://media.giphy.com/giphy-attribution-marks.zip and use the appropriate mark in the picker before public release.
- GIPHY API terms do not allow creating a separate database, directory or index of GIPHY GIFs. Kore therefore does not persist a personal GIF favorites list for GIPHY results. Recent search phrases are stored locally instead.
