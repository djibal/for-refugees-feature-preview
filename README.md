# For Refugees · Image preview

[Preview of the features of the 🕊️For Refugees 🕊️ app](https://djibal.github.io/for-refugees-feature-preview/)

A small, responsive HTML/CSS/JavaScript gallery with folder categories, search, grid and list layouts, and a full-size image viewer with zoom and keyboard navigation. Visible grid cards have a subtle animated light reflection; reduced-motion preferences disable animations. No visitor login, backend, or JavaScript build dependencies.

On phones, tapping an image opens a full-screen viewer that fits the entire screenshot without cropping. **Details** opens the image information, **Zoom in** allows panning at original size, and **Fit image** restores the complete view. The layout also adapts to landscape orientation. Update and Delete controls are available only when viewing the site on localhost; their changes remain temporary in that browser session.

## Open your Desktop images

Visit the site and choose **Open folder**, then select `Desktop/For-Refugees-app-to-features-in-image`. Subfolders become categories. You can also select individual images or drag a folder into the page. Supports PNG, JPEG, WebP, GIF, AVIF and BMP. Images selected in the browser stay on the visitor's device and disappear on reload; they are never uploaded.

The shared catalog contains 78 app screenshots, displayed in capture order. They appear automatically when the gallery opens. Visitors can also add their own images for a temporary local preview.

If the count stays at zero, use the current version of this gallery: folder import works even in viewers without `crypto.randomUUID`, with restricted History API access, or without object URL support. The persistent import message reports unreadable or unsupported files. ZIP archives must be extracted before choosing the folder; browser-picked images are temporary and clear when the page is reloaded.

## Publish images for everyone

To include the actual reference images in the public site, run this locally from the checkout:

```sh
python3 scripts/import_images.py "$HOME/Desktop/For-Refugees-app-to-features-in-image"
python3 scripts/build.py
```

This copies the images into `assets/images/` and replaces `catalog.json`. Commit the resulting files to publish them. Only include images you intend to make public. Edit image titles, alt text, descriptions, and category names in `catalog.json` if needed. The build emits a separate HTML page under `categories/<category-id>/` for each category; the gallery also supports shareable category and image fragment URLs.

## Preview locally

Open `index.html` directly in a browser, or serve the built site:

```sh
python3 scripts/build.py
python3 -m http.server 3000 --directory dist
```

Then visit `http://localhost:3000`. Google Fonts supplies optional typography; system fonts work offline. There are no analytics or external image requests for locally opened files.

## GitHub Pages

The included workflow builds and deploys on pushes to `main`. In the repository's **Settings → Pages**, set **Source** to **GitHub Actions**. No secrets or environment variables are needed.

Public repository: https://github.com/djibal/for-refugees-feature-preview

## Signed commits

Use signed commits for all published changes. On your computer, configure your own Git signing key, or use GitHub's web editor to create a verified commit. GitHub's commit signature must be checked before reporting a publication as signed.
