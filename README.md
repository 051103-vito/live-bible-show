# Live Bible Show

Free church presentation software for Windows. It shows Bible verses, song lyrics, images, videos, countdowns and announcements
on the screen or projector, and it is built to be quick to run live and hard to break.

> The name can be changed later. See *Renaming* below.

![The Bible screen](docs/screenshots/bible.png)
![Songs](docs/screenshots/songs.png)

*(Screenshots are from the test build with sample data.)*

## What it does
- **Bible.** Type `gen`, press Right Arrow or Space, type the chapter, again for the verse: *Genesis 1:1*. Search by words or by meaning
  ("God cared so much about humanity that he gave his only child" finds John 3:16). KJV, ASV and WEB are included (any can be removed in Settings); add others from your own files (XML or JSON).
- **Songs.** Import `.txt` files and the program works out the verses, chorus and order and cuts them into slides. Edit anything afterwards.
- **Media.** Images, videos, countdown timers, and backgrounds for your slides. Right-click a picture for Add, Rename, Delete, Add to queue, Use as background and Aspect ratio (Automatic, Maintain, Stretch, Zoom). Videos start at once and have play and pause, a seek bar, loop, mute, volume, speed and an end action.
- **Queue.** Build the service in order. Clicking an item only *selects* it (blue). Press *Go live* to put it on screen (green).
- **Announcements.** Quick text, alerts over the current slide, and announcement slides.
- **Themes and layout.** Each section (Bible, Songs, Announcements) has its own font, size, line and letter spacing, alignment, capitals, margins, reference style, colours, outline and background. The editor previews a real song of your choice and outlines the part a setting changes when you hover over it. Resize the panels, lock the layout so nothing moves by accident, save your own layouts.
- **Recovery.** If the app is closed in a hurry (power cut, crash), it comes back with your queue, your place, and offers to put the last slide back on screen.
- **Updates.** The app checks GitHub and offers new versions. It never installs while something is on screen.

Selected = blue with a soft glow. Live = green with a soft glow.

## Install
1. Open the **Releases** page of this repository and download `Live-Bible-Show-Setup-x.y.z.exe`.
2. Run it. Windows may say *"Windows protected your PC"* because the installer is not signed yet. Click **More info**, then **Run anyway**.
3. Plug in the projector (or HDMI splitter) and set Windows to **Extend these displays**. The output goes to the second screen by itself.

Your songs, queue, settings and media are kept in `%APPDATA%\lectern`. Updating or reinstalling does not touch them.

## Media
Pictures, videos and countdowns live in the **Media** tab. Folder chips (All, Images, Videos, Countdowns, and your own) sit above the tiles, and the search box finds files by name across every folder. Drag a tile onto a folder name, or right-click, Move to folder.
- **Backgrounds in one click:** the star on a tile, or right-click, Set as background, then Bible, Songs, Announcements, Countdown or Everything.
- **Logo screen:** right-click a picture or video, Use as the logo screen. The Logo button (F4) then shows it.
- **Countdowns:** Start, Pause, Reset, plus or minus a minute, set the length, count to a time of day, a message above the clock, what happens at zero (stay, go black, go live with the next queue item, show a message), and a last-seconds warning. The look has its own Countdown tab in Themes.

## The look
Soft black with orange accents. Liquid-glass is used only on the top navigation and the Studio/Direct switch, never behind text you read, and the **Low performance mode** in Settings turns it into plain fills for slow computers. Layout, Lock, Themes and Settings are icons in the top bar. The app opens maximized every time (Settings can switch it to true full screen; F11 also toggles it).

Developers: `python3 tools/shots.py OUTDIR 1920x1080 1440x900 1366x768` (with `python3 -m http.server 8765` running in this folder) takes screenshots of every screen in a real browser and lists any text that does not fit its box.

## PowerPoint and PDF
The **PowerPoint** tab turns each slide of a deck into a picture and shows it like any other slide.
- **Import PowerPoint or PDF** opens the Windows file window (`.pptx`, `.ppt`, `.pps`, `.ppsx`, `.pdf`). On Windows with Microsoft PowerPoint installed, PowerPoint itself exports the slides. A PDF always works, with or without PowerPoint.
- Slides appear as pictures in the Live slides panel. Arrow keys and a presenter clicker (PageDown and PageUp) step through them and go live.
- Speaker notes show on the control screen only.
- Decks go into the queue. Right-click a deck for Aspect ratio, Import again (after you change the file), Rename, Show in folder and Delete.
- Animations, transitions and embedded video or sound inside a deck are not played (the slide is shown as a picture). **Test PowerPoint** checks that PowerPoint can be reached.

## Videos
Best format: **MP4 with H.264 video and AAC audio, 1080p**. Videos play in the small Preview and Live screens as well as on the output. The video controls appear the moment you click a video and control the Preview; after Go live the same bar controls the output. 4K videos play on the output only (a picture is shown in the small screens). WMV, AVI and MKV files are not played directly yet; convert them to MP4 first (HandBrake is free).

## Keys
| Key | Does |
|---|---|
| Right Arrow / Space | Next part of the reference (book, chapter, verse) |
| Enter | Go live |
| Up / Down | Previous / next verse (goes live) |
| PageDown / PageUp | Next / previous verse or song slide (works with a presenter clicker) |
| Ctrl+PageDown / PageUp | Next / previous chapter |
| Ctrl+Enter | Add to queue |
| Ctrl+Left / Right | Previous / next queue item (selects only) |
| `/` or Ctrl+F | Search by words |
| F2 / F3 / F4 | Black / Clear / Logo |
| Ctrl+L | Lock or unlock the layout |
| Ctrl+1 / 2 / 3 | Songs / Media / Bible |
| Ctrl+minus / plus / 0 | Smaller / bigger / normal interface size |
| Esc | Start a new reference |

## Songs
See [docs/SONG-FORMAT.md](docs/SONG-FORMAT.md). The program ships no copyrighted lyrics; each church imports its own and holds its own licences.

## Adding another Bible version
In the Bible tab, click **+ Import** next to the version tabs (bottom left). The usual Windows file window opens: choose your Bible file.
- **XML** in the common layouts: Zefania, OpenSong, OSIS, USFX (such as ebible.org downloads) and "Holy Bible XML".
- **JSON** in a few common layouts.
- A Bible with only part of the books (for example the New Testament) works too; the missing books show a message.
- Give it a short name (like NIV) and a full name, then Import. It appears as a new tab and is included in word search.
Remove an imported Bible in Settings. Only add versions you have the right to use.

## Making the screen look smaller
Settings has an **Interface size** slider (60 to 120 percent). Ctrl+minus, Ctrl+plus and Ctrl+0 do the same from the keyboard.

## For developers
```
npm install
npm start        # run the app
npm test         # logic tests and screen tests (no Windows needed)
npm run dist     # build the installer into dist/
```
Rebuilding the word-meaning file: `tools/build-thesaurus.py` (needs Python and `nltk`).

### Publishing a release
See [docs/PUBLISHING.md](docs/PUBLISHING.md).

### Renaming
The name appears in `app-info.json`, and in `package.json` (`name`, `build.productName`, `build.appId`, `build.publish.repo`).
Leave `dataFolder` in `app-info.json` alone so people keep their songs.

## Licence and credits
MIT. See [LICENSE](LICENSE) and [THIRD_PARTY_NOTICES.txt](THIRD_PARTY_NOTICES.txt).
