# Songbook

A mobile-friendly song list for picking what to play next. [Open Songbook](https://songbook.tophatlabs.com/).

Browse tracks grouped by artist, jump by letter, or search by song title or artist. The site is plain HTML, CSS, and JavaScript, served by GitHub Pages.

## Preview locally

From the repository root, run:

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Open [the local preview](http://127.0.0.1:8000/). The page fetches the catalog over HTTP, so use the preview server when developing.

## Update the song list

The catalog comes from the Active library. The **Update songbook** button in the library app commits fresh data to `songs.json`. Each entry contains a song title and artist. GitHub Pages serves the updated catalog at the same address.

The custom domain is configured in `CNAME`. The `.nojekyll` file tells GitHub Pages to serve the static files directly.
