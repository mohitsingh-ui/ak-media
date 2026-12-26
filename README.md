# AK Media Studios website

Plain HTML, CSS and JavaScript. No build step, no libraries, no trackers.

    index.html        all content
    css/style.css     styles (brand colours are at the top, in :root)
    js/main.js        animation and the project brief form
    fonts/            Archivo, self-hosted (SIL Open Font License)
    assets/           logos and project images

## Run it
Open index.html, or run `python3 -m http.server` in this folder.

## Publish it
Upload the whole folder to any static host (Netlify, Vercel, GitHub Pages, cPanel).

## The brief form
It opens the visitor's own email app with the message filled in. To receive enquiries
directly instead, connect a form service in the "brief" block of js/main.js, and then
update the privacy line beside the form in index.html.

## Images
Project images were captured from the case boards on akmediastudios.com.
Replace them with the original exports, using the same file names, for the sharpest result.
