# Feelings Wheel

[Open Feelings Wheel](https://lamchau.github.io/feelings-wheel/) to find words for what you're feeling. Browse from a broad feeling family to a specific feeling in **Explore**, or see how the feelings fit together in **Full wheel**.

Saving a check-in is optional. **History** shows saved check-ins by day and supports JSON export and import. Check-ins stay in your browser unless you export and share a backup. Clearing browser data can erase them.

## Local development

Install Node.js 22.12 or newer and [just](https://just.systems/), then run:

```sh
just setup
just dev
```

Open <http://127.0.0.1:4173/>. Run `just` to list all commands. To run the unit and browser tests:

```sh
just browser-setup
just check
```

## Publishing

`main` holds the source. GitHub Pages serves the built files from `gh-pages` in this repository. With the GitHub CLI authenticated as a maintainer, run `just deploy-dry-run` to see what would be uploaded or `just deploy` to build, test, publish, and verify the live site.
