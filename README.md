# Total Order Integration

A Zenless Zone Zero pull planner and Drive Disc optimizer for a normal browser. The calculations run locally in deterministic JavaScript. A small Node server handles public showcases, UID claims and private inventories.

## Run

Install Node.js 24.13 or later. From the project directory run:

```sh
npm ci
npm run build
npm start
```

Open [the local app](http://127.0.0.1:8718). For front-end development, start the API with `PUBLIC_ORIGIN=http://127.0.0.1:5173` in the environment and run `npm run dev` in a second terminal. Use the same loopback hostname and port as the configured origin.

## Pull Planner

Select an agent or W-Engine banner, change its copy count and inspect the forecast. Expand previous banners or preview an upcoming release transition. Import the planner's account text file through **Import account**. Confirm current balances before applying them and record a pull result to update the checkpoint. Account imports and recorded pulls stay in this browser’s IndexedDB. A signed-in UID and a guest have separate local workspaces. Use separate browser profiles on a shared device for operating-system-level privacy.

The bundled schedule carries forward the original planner snapshot and labels its provisional entries. It does not refresh banners or retrieve signal history from a service. [Banner archive](https://zzz.163.moe/banners) · [Official banner notice](https://zenless.hoyoverse.com/m/en-us/news/165979).

## Drive Disc Optimizer

Choose **Try example → Find builds** for a fictional Sunbringer inventory. Change **Example** to **Different winners** and search again to see the slot-aligned comparison. With your own gear, open **Showcase**, enter your UID, load your visible agents and upload a Scanner.Next disc export. Maximum character, skill and engine levels are assumed. Actual disc levels, Mindscape, equipped W-Engine and refinement are inputs. Hidden agents and missing equipment can limit coverage. [Scanner.Next](https://github.com/ZztIsolation/ZZZ-Scanner.Next) · [Enka ZZZ schema](https://github.com/EnkaNetwork/API-docs/blob/master/docs/zzz/api.md).

The default search accepts mixed sets. A four-piece filter requires exactly four pieces of that set plus two of one permitted alternative. Results preserve physical disc identity and the scanner's substat order. The ⓘ beside **Highest damage** describes the selected agent's solo benchmark. **Discs to keep** flags stronger substat rolls held back by a lost set bonus. **Farming options** compares five crafting methods, including routes that restore a bonus by farming a different slot.

### What the numbers mean

- **Estimated Classic points** cover independently checked combinations of agent, W-Engine, sets and main stats. ZFAE publishes build priorities and displays scoring breakdowns. Reconstructed rules have a limited validation domain. A leaderboard place or top percentage requires a dated observation from the relevant cohort. This release does not retrieve live ranks. [ZFAE](https://zfae.net/).
- **Highest damage** compares the modeled solo hit or action named in the agent's benchmark. For Sunbringer it is one expected solo Sharp hit before move multipliers against an enemy above half HP with 20% Fire weakness. The model includes her own applicable buffs and Laceration. The full-credit Classic model requires the audited Dragonfire Mirage configurations. Coverage is tracked per objective. See [agent coverage](src/roster/index.mjs) and the [Sunbringer rules](src/optimizer/sunbringer.mjs).
- **Farming odds** are conditional estimates for one craft leveled to +15. The three- and four-line starts are shown separately. Equally likely eligible mains, substat draws and enhancement rolls are modeling assumptions. Random slots cost 3 Hi-Fi Master Copies. Every targeted slot costs 6. Locking a main stat adds one Tuning Calibrator. Locking one or two substats adds that many Resonating Cores.

## Accounts and sharing

ZFAE credits Enka.Network in its footer. This app reads the public showcase using the Enka UID API and respects the provider's cache. Claim a UID by placing a time-limited verification code in the in-game signature and setting a passphrase in the same browser. After verification, remove the code and use the UID and passphrase on later visits. Showcase refreshes can delay verification. [ZFAE](https://zfae.net/) · [Enka API usage](https://github.com/EnkaNetwork/API-docs/blob/master/api.md).

Guest disc uploads stay in memory. Signed-in inventories are private by default. The server validates uploads and retains normalized disc fields only. A public inventory can be read by anyone with the UID or share link. Returning its visibility to private prevents further public reads. Data already downloaded by a viewer cannot be recalled. Sharing an inventory does not publish planner account records.

## Server and tests

Use a TLS reverse proxy for public deployment. Set `PUBLIC_ORIGIN` to the app's exact HTTPS origin, `PORT` and `BIND_ADDRESS` for the internal listener, and `DATA_DIR` to a durable, private directory. The default bind address is loopback. A single server process stores accounts and uploads in SQLite. Restrict the data directory and backups to the service account. Session cookies are HttpOnly and SameSite=Strict, and use Secure on HTTPS. Passphrases use salted scrypt. Mutations enforce the configured origin and a custom request header. By default rate limits use the immediate network peer. If a trusted reverse proxy on this host overwrites X-Real-IP with the connecting client address, set TRUST_LOOPBACK_PROXY=1 so each client has a separate allowance. Only loopback peers can supply this value. Apply edge limits and monitor provider errors before a public rollout.

```sh
npm test
npm run build
npx playwright install chromium
npm run test:browser
```

To use an installed Chrome or Edge for tests, set `PLAYWRIGHT_CHANNEL` to `chrome` or `msedge`. The browser tests use a disposable in-memory service and synthetic gear. The production server always uses the public Enka provider. The runtime has no AI calls or AI dependencies.

## Open work

The [released-agent coverage table](COVERAGE.md) tracks scoring and solo damage independently. Team selection and planning for unowned or upcoming agents are future work. Upcoming agents will need documented stat assumptions before projections are meaningful. Additional banner and history providers, including rng.moe and Prydwen, await a data-integration decision.
