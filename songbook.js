const search = document.querySelector("#search");
const index = document.querySelector(".index");
const indexScroll = document.querySelector("#index-scroll");
const summary = document.querySelector("#summary");
const catalog = document.querySelector("#catalog");
const rail = document.querySelector("#rail");
const preview = document.querySelector("#letter-preview");
const letterGrid = document.querySelector("#letter-grid");
const alphabetDialog = document.querySelector("#alphabet-dialog");
const collator = new Intl.Collator("en", { sensitivity: "base", numeric: true });
const letters = [..."#ABCDEFGHIJKLMNOPQRSTUVWXYZ"];

let songs = [];
const sections = new Map();
const railButtons = new Map();
let artistIndex;
let indexPosition = 0;
let currentLetter;
let scrollFrame;
let scrubbing = false;

function normalize(value) {
  return value.normalize("NFKD")
    .replace(/\p{Mark}/gu, "")
    .toLowerCase()
    .replace(/[’‘]/g, "'");
}

function initialOf(artist) {
  const initial = normalize(artist).charAt(0).toUpperCase();
  return /^[A-Z]$/.test(initial) ? initial : "#";
}

function makeButton(className) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = className;
  return button;
}

function createArtistCard(artist, artistSongs) {
  const card = document.createElement("div");
  card.className = "artist-group";

  const heading = document.createElement("div");
  heading.className = "artist-header";
  const name = document.createElement("h3");
  name.className = "artist-name";
  name.textContent = artist;
  const count = document.createElement("span");
  count.className = "artist-count";
  count.textContent = artistSongs.length === 1 ? "1 track" : `${artistSongs.length} tracks`;
  heading.append(name, count);

  const trackList = document.createElement("ul");
  for (const song of artistSongs) {
    const track = document.createElement("li");
    track.className = "song";
    track.textContent = song.title;
    trackList.append(track);
  }
  card.append(heading, trackList);
  return card;
}

function buildArtistIndex() {
  const artists = new Map();
  for (const song of songs) {
    if (!artists.has(song.artist)) artists.set(song.artist, []);
    artists.get(song.artist).push(song);
  }

  const cardsByLetter = new Map(letters.map(letter => [letter, []]));
  for (const [artist, artistSongs] of artists) {
    cardsByLetter.get(initialOf(artist)).push(createArtistCard(artist, artistSongs));
  }

  artistIndex = document.createElement("div");
  for (const [letter, cards] of cardsByLetter) {
    if (!cards.length) continue;
    const group = document.createElement("section");
    const heading = document.createElement("h2");
    heading.className = "letter-heading";
    heading.textContent = letter;
    group.append(heading, ...cards);
    sections.set(letter, group);
    artistIndex.append(group);
  }
}

function setCurrentLetter(letter) {
  if (currentLetter === letter) return;
  railButtons.get(currentLetter)?.removeAttribute("aria-current");
  railButtons.get(letter)?.setAttribute("aria-current", "true");
  currentLetter = letter;
}

function jumpTo(letter, focusHeading = false) {
  const group = sections.get(letter);
  if (!group) return;
  indexScroll.scrollTop += group.getBoundingClientRect().top - indexScroll.getBoundingClientRect().top;
  setCurrentLetter(letter);
  if (focusHeading) {
    const heading = group.querySelector("h2");
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
  }
}

function buildAlphabet() {
  const grid = document.querySelector("#letters");
  for (const letter of letters) {
    const button = makeButton("rail-letter");
    const gridButton = makeButton("grid-letter");
    const available = sections.has(letter);
    for (const control of [button, gridButton]) {
      control.textContent = letter;
      control.disabled = !available;
    }
    button.setAttribute("aria-label", `Jump to ${letter}`);
    button.tabIndex = -1;
    button.addEventListener("click", event => {
      if (event.detail === 0) jumpTo(letter, true);
    });
    gridButton.addEventListener("click", () => {
      alphabetDialog.close();
      jumpTo(letter, true);
    });
    railButtons.set(letter, button);
    rail.append(button);
    grid.append(gridButton);
  }
}

// Use the closest populated section when the pointer lands on an empty letter.
function scrub(event) {
  const bounds = rail.getBoundingClientRect();
  const ratio = (event.clientY - bounds.top) / bounds.height;
  const position = Math.max(0, Math.min(letters.length - 1, Math.floor(ratio * letters.length)));
  const nearest = letters.reduce((best, letter, number) =>
    sections.has(letter) && Math.abs(number - position) < best.distance
      ? { letter, distance: Math.abs(number - position) }
      : best, { distance: Infinity });
  jumpTo(nearest.letter);
  preview.textContent = nearest.letter;
  preview.hidden = false;
}

function stopScrubbing() {
  scrubbing = false;
  preview.hidden = true;
}

rail.addEventListener("pointerdown", event => {
  if (!event.isPrimary || event.button !== 0 || !sections.size) return;
  event.preventDefault();
  rail.setPointerCapture(event.pointerId);
  scrubbing = true;
  scrub(event);
});
rail.addEventListener("pointermove", event => {
  if (scrubbing && rail.hasPointerCapture(event.pointerId)) scrub(event);
});
rail.addEventListener("lostpointercapture", stopScrubbing);

indexScroll.addEventListener("scroll", () => {
  if (index.hasAttribute("data-searching") || scrubbing || scrollFrame) return;
  scrollFrame = requestAnimationFrame(() => {
    scrollFrame = undefined;
    if (index.hasAttribute("data-searching") || scrubbing) return;
    const top = indexScroll.getBoundingClientRect().top;
    const active = [...sections].findLast(([, group]) => group.getBoundingClientRect().top <= top + 1);
    if (active) setCurrentLetter(active[0]);
  });
});

function renderSearch() {
  const terms = normalize(search.value).trim().split(/\s+/).filter(Boolean);
  if (!terms.length) {
    index.removeAttribute("data-searching");
    summary.textContent = "";
    catalog.replaceChildren(artistIndex);
    indexScroll.scrollTop = indexPosition;
    return;
  }

  // Restore the browse position when the search is cleared.
  if (!index.hasAttribute("data-searching")) indexPosition = indexScroll.scrollTop;
  index.setAttribute("data-searching", "");
  const rows = document.createElement("ul");
  let count = 0;
  for (const song of songs) {
    if (!terms.every(term => song.searchText.includes(term))) continue;
    const row = document.createElement("li");
    row.className = "result";
    const title = document.createElement("span");
    title.textContent = song.title;
    const artist = document.createElement("small");
    artist.textContent = song.artist;
    row.append(title, artist);
    rows.append(row);
    count++;
  }
  summary.textContent = count ? `${count} ${count === 1 ? "track" : "tracks"} found` : "No tracks found.";
  catalog.replaceChildren(rows);
  indexScroll.scrollTop = 0;
}

search.addEventListener("input", renderSearch);
letterGrid.addEventListener("click", () => alphabetDialog.showModal());

async function load() {
  try {
    const response = await fetch("./songs.json", { cache: "no-cache" });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    songs = (await response.json()).map(song => ({
      ...song,
      searchText: normalize(`${song.artist} ${song.title}`),
    }));
    songs.sort((a, b) => collator.compare(a.artist, b.artist) ||
      a.artist.localeCompare(b.artist) || collator.compare(a.title, b.title));
    buildArtistIndex();
    buildAlphabet();
    renderSearch();
    setCurrentLetter(sections.keys().next().value);
    search.disabled = false;
    letterGrid.disabled = !sections.size;
  } catch (error) {
    summary.textContent = "Couldn’t load the song list. Refresh to try again.";
    console.error(error);
  }
}

load();
