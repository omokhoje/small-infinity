# Working on Small Infinity

Use https://github.com/omokhoje/small-infinity as the source of truth for the game, its project page and its regression tests.

1. Before each change, check the origin and current branch. Clone the repository if needed. Fetch and pull the latest target branch with `git pull --ff-only` from a clean checkout. Preserve other contributors’ work and resolve any divergence before editing.
2. Keep the public routes `/small-infinity/` and `/small-infinity/play/` working. The project page and game live in `dist/small-infinity/`. Shared styles, the cover, logo and fonts live under `dist/`.
3. Reproduce bugs and add tests for the affected behavior. Add a behavioral test and register each new control in the relevant test file's `covered` list. Preserve prior regression tests. Include keyboard, pointer and touch interactions where applicable.
4. Use Node.js 24. Install locked dependencies with `npm ci --ignore-scripts` on a clean checkout or when dependencies change. Run the full `npm test` suite after each change and again on the exact revision to be released. Fix failures before release. Check interactive changes in a real browser at desktop and phone sizes. Report what ran and any device checks still needed.
5. Commit the source and tests together and push the reviewed changes to the user's GitHub repository. Check the regression workflow. Sync the tested revision into the hosting project, preserving the rest of the portfolio. Verify the deployed game and links.
6. Keep credentials, deployment metadata, personal files and local dependencies out of GitHub. Retain third-party licensing notices and the ChatGPT credit.
