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

## Account and imports

Open **Account** from either **Pull Planner** or **Drive Disc Optimizer**. Both open the same dialog. Choose the button for the export you have.

- **Import rng.moe backup** reads a pull-history JSON file in your browser. A single-profile backup saves automatically. For a file with multiple profiles, select the one to save. A backup can include pulls older than the game's live history. Matching game pull IDs, items and channels connect overlapping imports. A disjoint backup without a UID stays separate.
- **Import Scanner.Next inventory** reads a Drive Disc JSON export. Review any entries the importer cannot use before accepting a partial import. Guests can use the discs for the current page session. A signed-in player's inventory is saved to their account. [ZZZ-Scanner.Next](https://github.com/ZztIsolation/ZZZ-Scanner.Next)

To fetch new pulls directly, choose **Use history link** under **Pull history**. Follow rng.moe's platform instructions to copy a temporary global ZZZ Signal Search link from the game. Paste it, choose **Retrieve pulls**, review the count and choose **Save pull history**. The app's server requests the available records from HoYoverse and discards the link. Repeat imports merge by pull ID. Expand **Saved pull history** to see the individual records. [rng.moe import guide](https://zzz.rng.moe/en/tracker/import)

Expand **Current savings** to enter Polychrome, Encrypted Master Tapes, Monochrome and Residual Signals, or to import an older balance file. Choose **Save balance** to update the planner, then close **Account** when you're finished. The dialog stays open so you can continue with another import. Pull history and balances persist in this browser’s IndexedDB, in separate workspaces for guests and each signed-in UID.

## Pull Planner

Select an agent or W-Engine banner and adjust the number of copies you want. The forecast includes Encrypted Master Tapes and one pull per 160 Polychrome. Both exchange options below the chart start checked. **Use Monochrome** combines Monochrome with Polychrome at 1:1, including any Polychrome left over after counting full pulls. **Use Residual Signals** adds one tape per 20 signals. Uncheck either option to exclude it from the forecast. Your saved wallet keeps its original currency balances.

The dated timeline covers versions 1.0–3.4. Version 3.3 pairs Phoenix with Velina, followed by Severian with Norma. In 3.4, Sunbringer and Robin run from the December 2 update through January 12. Alice and Kafka both open January 1. Alice closes January 12 and Kafka continues through January 21. Each agent's paired W-Engine follows its own agent's window. Timeline status uses UTC calendar days and scheduled maintenance. On a phase-change day, the channel notice gives the exact opening or closing time for your server. [Banner archive](https://zzz.163.moe/banners) · [3.3 Phase I](https://zenless.hoyoverse.com/en-us/news/166926) · [3.3 Phase II](https://zenless.hoyoverse.com/en-us/news/167269) · [3.4 launch channels](https://zenless.hoyoverse.com/en-us/news/167503) · [3.4 Signal Search preview](https://zenless.hoyoverse.com/en-us/news/167399)

**Show previous banners** opens every past banner in patches where the selected profile has a dated pull. A single pull of any rank or channel qualifies, including Stable Channel and Bangboo pulls. **Show other past banners** reveals patches without recorded activity. The chart opens at the current patch and scrolls back to earlier ones.

Past cards are read-only. Their count shows the copies earned on that particular banner. If you first pulled Zhu Yuan on a rerun, her debut card stays blank and the rerun shows the gain. A later Stable Channel copy contributes to her owned total for planning. Matching uses the item, channel, date and available time boundaries. Pulls with uncertain dates remain in **Account → Saved pull history**, where **Saved profile** switches between local histories.

Within a phase, debut agents appear above reruns with their paired W-Engines. Active and upcoming targets start at the copies supported by your selected history and associated showcase. Showcase Mindscape and equipped W-Engine refinement can supply ownership evidence even when the pull that earned an item is missing. The target stops at the owned quantity when you decrease it. The forecast budgets only the additional copies you select. Past banners show the recorded results.

**Confirmed upcoming characters** includes Cecilia Lorei and Hugie Hermond under **Expected · Patch 3.5**. Their Agent Records identify them. The planner assumes separate phases and leaves the order and dates open. The **Speculative characters** grid holds unconfirmed candidates. In either section you can plan agent and W-Engine copies independently. An unnamed signature W-Engine is a planning assumption. Each additional undated copy reserves its agent or W-Engine budget at **Now**. [Cecilia's Agent Record](https://zenless.hoyoverse.com/en-us/news/167471) · [Hugie's Agent Record](https://zenless.hoyoverse.com/en-us/news/167472)

The **ⓘ** beside **Pulls remaining** shows starting funds, assumed income, planned costs per copy and projected end balance. The projection starts today. Earlier balances stay blank because pull records alone cannot reconstruct a wallet balance. Its lower bound before the first saved balance is zero.

## Drive Disc Optimizer

In **Account**, enter your ZZZ UID under **Showcase** and choose **Load agents**. Use **Import Scanner.Next inventory** to load your discs. Close the dialog, choose a visible agent in **Drive Disc Optimizer** and select **Find builds**. Maximum character, skill and engine levels are assumed. Actual disc levels, Mindscape, equipped W-Engine and refinement are inputs. Hidden agents and missing equipment can limit coverage. [Enka ZZZ schema](https://github.com/EnkaNetwork/API-docs/blob/master/docs/zzz/api.md)

The default search accepts mixed sets. A four-piece filter requires exactly four pieces of that set plus two of one permitted alternative. Results preserve physical disc identity and the scanner's substat order. The ⓘ beside **Highest damage** describes the selected agent's solo benchmark. **Discs to keep** flags stronger substat rolls held back by a lost set bonus. **Farming options** compares five crafting methods, including routes that restore a bonus by farming a different slot.

### What the numbers mean

- **Estimated Classic points** cover independently checked combinations of agent, W-Engine, sets and main stats. ZFAE publishes build priorities and displays scoring breakdowns. Reconstructed rules have a limited validation domain. A leaderboard place or top percentage requires a dated observation from the relevant cohort. This release does not retrieve live ranks. [ZFAE](https://zfae.net/).
- **Highest damage** compares the modeled solo hit or action named in the agent's benchmark. For Sunbringer it is one expected solo Sharp hit before move multipliers against an enemy above half HP with 20% Fire weakness. The model includes her own applicable buffs and Laceration. The full-credit Classic model requires the audited Dragonfire Mirage configurations. Coverage is tracked per objective. See [agent coverage](src/roster/index.mjs) and the [Sunbringer rules](src/optimizer/sunbringer.mjs).
- **Farming odds** are conditional estimates for one craft leveled to +15. The three- and four-line starts are shown separately. Equally likely eligible mains, substat draws and enhancement rolls are modeling assumptions. Random slots cost 3 Hi-Fi Master Copies. Every targeted slot costs 6. Locking a main stat adds one Tuning Calibrator. Locking one or two substats adds that many Resonating Cores.

## Accounts and sharing

Open **Account → Sign-in and privacy** to claim a UID, sign in again or change your saved inventory's visibility. To claim a UID, place the time-limited verification code in your in-game signature and set a passphrase in the same browser. After verification, remove the code and use the UID and passphrase on later visits. The showcase uses Enka.Network's public UID API. A signature change may take until the cache refreshes. [Enka API usage](https://github.com/EnkaNetwork/API-docs/blob/master/api.md)

Refreshing or closing the page clears guest discs. Signed-in inventories are private by default. The server validates uploads and retains normalized disc fields only. A public inventory can be read by anyone with the UID or share link. Returning its visibility to private prevents further public reads. Data already downloaded by a viewer cannot be recalled. Planner account records stay in the browser when an inventory is shared.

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

The [released-agent coverage table](COVERAGE.md) tracks scoring and solo damage independently. Team selection and planning for unowned or upcoming agents are future work. Upcoming agents will need documented stat assumptions before projections are meaningful. Banner-data integration with rng.moe and reference-data reuse from Prydwen await separate decisions.
