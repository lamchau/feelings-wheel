# List available commands by group.
[group('dev')]
default:
    @just --list

# Install the locked development dependencies.
[group('dev')]
setup:
    npm ci

# Start the local app with hot reload.
[group('dev')]
dev:
    npm run dev

# Build the static site into dist/.
[group('dev')]
build:
    npm run build

# Serve the production build locally.
[group('dev')]
preview: build
    npm run preview

# Build and test the site.
[group('checks')]
check: build test

# Run unit tests and desktop and mobile browser tests.
[group('checks')]
test:
    npm test

# Run desktop and mobile browser tests.
[group('checks')]
browser-test:
    npm run test:browser

# Install Chromium for browser tests.
[group('checks')]
browser-setup:
    npx playwright install chromium

# Show which files would be published without changing GitHub.
[group('release')]
deploy-dry-run: build
    node scripts/deploy.mjs --dry-run

# Check the site and publish dist/ to GitHub Pages.
[group('release')]
deploy: check
    node scripts/deploy.mjs
