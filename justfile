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
check: test

# Run unit tests, browser tests, and a production Pages smoke test.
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

# Build and test locally without triggering a deployment.
[group('release')]
deploy-dry-run: check

# Run the GitHub Actions deployment for the current remote main branch.
[group('release')]
deploy:
    gh workflow run pages.yml --repo lamchau/feelings-wheel --ref main
