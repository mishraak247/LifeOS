# Third-party notices

LifeOS code and original SVG artwork use the MIT license in [LICENSE](LICENSE).
Review date 2026-12-14. Package names link to the upstream repositories declared by the installed distributions. The version and license columns were compared against the exact installed package manifests and `package-lock.json`. The last column gives the file in each installed package root.

## Application dependencies

The React DOM client and hash router run locally. Lucide supplies the interface symbols, including Feather-derived icons covered by its additional MIT notice. No paid or hosted icon package is needed. DM Sans is the unmodified local Latin variable weight file from Fontsource. Only selected symbols and one WOFF2 font ship.

| Package | Version | License | Evidence |
| --- | --- | --- | --- |
| [@fontsource-variable/dm-sans](https://github.com/fontsource/font-files) | 5.3.1 | OFL-1.1 | `LICENSE` |
| [dexie](https://github.com/dexie/Dexie.js) | 4.4.7 | Apache-2.0 | `LICENSE` |
| [zod](https://github.com/colinhacks/zod) | 4.6.7 | MIT | `LICENSE` |
| [lucide-react](https://github.com/lucide-icons/lucide) | 1.91.0 | ISC | `LICENSE` |
| [react](https://github.com/react/react) | 19.3.1 | MIT | `LICENSE` |
| [react-dom](https://github.com/react/react) | 19.3.1 | MIT | `LICENSE` |
| [react-router](https://github.com/remix-run/react-router) | 8.5.4 | MIT | `LICENSE.md` |
| [scheduler](https://github.com/react/react) | 0.28.0 | MIT | `LICENSE` |
| [cookie-es](https://github.com/unjs/cookie-es) | 3.1.1 | MIT | `LICENSE` |
| [@remix-run/route-pattern](https://github.com/remix-run/remix) | 0.22.1 | MIT | `LICENSE` |

## Development and test tools

These run at build or test time. The accessibility scanner uses MPL-2.0 and is excluded from application assets. TypeScript 6.0.3 is within the lint parser's declared peer range (below 6.1).

| Package | Version | License | Evidence |
| --- | --- | --- | --- |
| [@axe-core/playwright](https://github.com/dequelabs/axe-core-npm) | 4.14.1 | MPL-2.0 | `LICENSE` |
| [@eslint/js](https://github.com/eslint/eslint) | 10.0.1 | MIT | `LICENSE` |
| [@playwright/test](https://github.com/microsoft/playwright) | 1.66.0 | Apache-2.0 | `LICENSE` |
| [@testing-library/dom](https://github.com/testing-library/dom-testing-library) | 10.4.2 | MIT | `LICENSE` |
| [@testing-library/jest-dom](https://github.com/testing-library/jest-dom) | 8.0.0 | MIT | `LICENSE` |
| [@testing-library/react](https://github.com/testing-library/react-testing-library) | 16.3.3 | MIT | `LICENSE` |
| [@testing-library/user-event](https://github.com/testing-library/user-event) | 14.6.15 | MIT | `LICENSE` |
| [@types/node](https://github.com/DefinitelyTyped/DefinitelyTyped) | 24.19.5 | MIT | `LICENSE` |
| [@types/react](https://github.com/DefinitelyTyped/DefinitelyTyped) | 19.3.3 | MIT | `LICENSE` |
| [@types/react-dom](https://github.com/DefinitelyTyped/DefinitelyTyped) | 19.3.0 | MIT | `LICENSE` |
| [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react) | 6.3.1 | MIT | `LICENSE` |
| [eslint](https://github.com/eslint/eslint) | 10.17.0 | MIT | `LICENSE` |
| [eslint-plugin-react-hooks](https://github.com/facebook/react) | 7.1.1 | MIT | `LICENSE` |
| [eslint-plugin-react-refresh](https://github.com/ArnaudBarre/eslint-plugin-react-refresh) | 0.5.8 | MIT | `LICENSE` |
| [fake-indexeddb](https://github.com/dumbmatter/fakeIndexedDB) | 6.2.9 | Apache-2.0 | `LICENSE` |
| [prettier](https://github.com/prettier/prettier) | 3.10.3 | MIT | `LICENSE` |
| [globals](https://github.com/sindresorhus/globals) | 17.15.0 | MIT | `license` |
| [jsdom](https://github.com/jsdom/jsdom) | 31.3.0 | MIT | `LICENSE.txt` |
| [typescript](https://github.com/microsoft/TypeScript) | 6.0.3 | Apache-2.0 | `LICENSE.txt` |
| [typescript-eslint](https://github.com/typescript-eslint/typescript-eslint) | 8.75.0 | MIT | `LICENSE` |
| [vite](https://github.com/vitejs/vite) | 8.4.2 | MIT | `LICENSE.md` |
| [vitest](https://github.com/vitest-dev/vitest) | 5.1.2 | MIT | `LICENSE.md` |

## Transitive review and distribution

Dexie and Zod ship with M1. Their unmodified Apache-2.0 and MIT components can accompany MIT application code while retaining their own licenses and notices. Vite includes both in the generated distribution notices. Fake IndexedDB and Prettier are development-only. Keep the OFL with the unmodified DM Sans font and the original Lucide notices with the JavaScript. The installed direct packages and their license metadata were checked against the lockfile. No paid extensions are required.

The list above includes scheduler and both router dependencies. React type packages and csstype are compile-time declarations. Vite writes bundled JavaScript notices to `dist/JS-LICENSES.md`. Keep this file and the font and application licenses alongside the build. The font's OFL text is in [public/DM-Sans-LICENSE.txt](public/DM-Sans-LICENSE.txt).

The lock records versions, integrity digests, registry URLs and license identifiers for all 309 dependency entries including development, optional and platform-specific packages. The counts include versions or installations that may not be present on Linux. This review covers manifests and license files. Independent source and legal audits are outside its scope.

| Declared license | Lock entries |
| --- | ---: |
| Apache-2.0 | 23 |
| BSD-2-Clause | 7 |
| BSD-3-Clause | 3 |
| BlueOak-1.0.0 | 3 |
| CC-BY-4.0 | 1 |
| ISC | 12 |
| MIT | 245 |
| MPL-2.0 | 14 |
| OFL-1.1 | 1 |

On dependency changes, rerun `npm ci`, `npm ls --all`, `npm audit` and `npm run check`. Check revised license files, peer ranges, transitive additions and production notices before updating this record.

## M2 dependency decision

No package was added or upgraded for M2. The only lockfile changes are the application version. The checked M1 inventory of 264 lock entries remains applicable. The JavaScript license report in dist includes runtime notices and the standalone font license accompanies it.

FullCalendar Standard (MIT core and standard plugins) was considered for the grid and event interaction. The project already has local calendar arithmetic, typed date projections, accessible forms and responsive CSS. A small native grid, agenda and HTML drag events allow shared local date handling, the compact month and explicit keyboard move form without a second recurrence model or additional download. No premium scheduler features, proprietary code or external calendar service are used.

Playwright browser binaries and system test libraries were used only in the verification environment. They are absent from the distribution. The future board library decision remains open.


## M3 runtime additions

Tiptap was selected over Lexical for built-in schema validation, accessible keyboard commands, table and task-list support, and custom local image views. Only the open-source editor packages are used. Immer reduces copying while preserving transaction rollback. The lockfile adds 45 entries. The complete installed dependency tree is in [tree](docs/m3/tree.log.txt). The build supplies bundled license notices in dist/JS-LICENSES.md.

| Package | Version | License | Evidence |
| --- | --- | --- | --- |
| @tiptap/core | 3.35.2 | MIT | LICENSE.md |
| @tiptap/extension-image | 3.35.2 | MIT | LICENSE.md |
| @tiptap/extension-list | 3.35.2 | MIT | LICENSE.md |
| @tiptap/extension-table | 3.35.2 | MIT | LICENSE.md |
| @tiptap/pm | 3.35.2 | MIT | LICENSE |
| @tiptap/starter-kit | 3.35.2 | MIT | LICENSE.md |
| immer | 11.2.14 | MIT | LICENSE |
