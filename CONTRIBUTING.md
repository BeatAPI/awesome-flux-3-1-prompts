# Contributing

Use the prompt case issue form. Include the original public URL, the author, the exact FLUX version and the paired inputs and output. Include the original prompt when the author supplies it. Identify crops, masks, comparisons, partial instructions and missing prompts. Add reuse or attribution requirements from the rights holder.

The source of both indexes and all case pages is `data/catalog.json`. Store previews with the website's permanent gallery uploader. Keep the file name equal to the SHA-256 digest of the delivered WebP. Preserve the order of all reference images and additional outputs.

Use Node.js 22. Run `node scripts/render.mjs` after changing the catalog. Run `node scripts/validate.mjs` to check local links, generated files, media bytes, attribution and source reachability. Set `BEATAPI_WORKTREE` to compare the website data and `BEATAPI_PREVIEW` to check every website link on a running preview before release.

With the companion worktree selected, `BEATAPI_WORKTREE=/absolute/path/to/checkout node scripts/render.mjs --sync-site` refreshes the existing website catalog and regenerates the Markdown files.

Catalog changes ship together with their matching BeatAPI revision. The release reviewer checks both sets of links before publication.
