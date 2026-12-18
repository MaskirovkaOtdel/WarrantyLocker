# Changelog

## 0.1.0 (2026-12-18)


### Features

* add KDF module (PBKDF2-HMAC-SHA256, native WebCrypto) ([45071bf](https://github.com/MaskirovkaOtdel/WarrantyLocker/commit/45071bfe0b31943cbfd6f35155e9e02fe46d2b47))
* add PBKDF2 benchmark script (npm run bench:kdf) ([70735c9](https://github.com/MaskirovkaOtdel/WarrantyLocker/commit/70735c958213ace837bc55bb97d4aa1468317e83))
* initial scaffold - add .gitignore ([64478f6](https://github.com/MaskirovkaOtdel/WarrantyLocker/commit/64478f6402e4195f5257166fcec44706406add8b))
* initial scaffold - add .release-please-manifest.json ([ec8cb4e](https://github.com/MaskirovkaOtdel/WarrantyLocker/commit/ec8cb4efc699506a53e839ab4dfc474daa23759c))
* initial scaffold - add biome.json ([ae21a80](https://github.com/MaskirovkaOtdel/WarrantyLocker/commit/ae21a806669b9db408d30515054a3c7090aea726))
* initial scaffold - add CONTRIBUTING.md ([13b2903](https://github.com/MaskirovkaOtdel/WarrantyLocker/commit/13b29033a8c5e791be6531d1c9d7035531f76d1a))
* initial scaffold - add docs/CRYPTO.md ([af40667](https://github.com/MaskirovkaOtdel/WarrantyLocker/commit/af40667b3e768927600eaf3db6424ea9f440290a))
* initial scaffold - add docs/THREAT-MODEL.md ([15e15f9](https://github.com/MaskirovkaOtdel/WarrantyLocker/commit/15e15f93b4c42ca9bb87ad130e5d5cd3c9b8d4a9))
* initial scaffold - add index.html ([7793716](https://github.com/MaskirovkaOtdel/WarrantyLocker/commit/7793716d0444b1decc8b8d60659ab0ee516ed807))
* initial scaffold - add LICENSE ([9d14cf0](https://github.com/MaskirovkaOtdel/WarrantyLocker/commit/9d14cf0610c556ecc2c921b51bd241a2c0aa0aa1))
* initial scaffold - add package-lock.json ([4209cb4](https://github.com/MaskirovkaOtdel/WarrantyLocker/commit/4209cb42757a785ecb29617965e343ca928fbd5a))
* initial scaffold - add package.json ([6ea8cea](https://github.com/MaskirovkaOtdel/WarrantyLocker/commit/6ea8cea769c7e5d2ee8997b89c773890103f880d))
* initial scaffold - add release-please-config.json ([d8d1085](https://github.com/MaskirovkaOtdel/WarrantyLocker/commit/d8d10855960286de08165e554b9de981d79c7219))
* initial scaffold - add SECURITY.md ([df668c2](https://github.com/MaskirovkaOtdel/WarrantyLocker/commit/df668c25e086c7c798c454586b98db9c7e354d77))
* initial scaffold - add src/lib/expiry.test.ts ([e315ba0](https://github.com/MaskirovkaOtdel/WarrantyLocker/commit/e315ba0ff295b1fff7e31b249e510c6e4ddbc5ae))
* initial scaffold - add src/lib/expiry.ts ([68b4440](https://github.com/MaskirovkaOtdel/WarrantyLocker/commit/68b444080cca0e67a97a70396ed391302f210567))
* initial scaffold - add src/main.ts ([b4bcc43](https://github.com/MaskirovkaOtdel/WarrantyLocker/commit/b4bcc439e0423399ed57aecc89ab07ef92210e8c))
* initial scaffold - add src/style.css ([e26f272](https://github.com/MaskirovkaOtdel/WarrantyLocker/commit/e26f272c6993ab4e34616878a209c048b8715582))
* initial scaffold - add tsconfig.json ([2db3675](https://github.com/MaskirovkaOtdel/WarrantyLocker/commit/2db367553d3a191fbfafd2faaed4e2fb1cc9b3f0))
* initial scaffold - add vite.config.ts ([eb13321](https://github.com/MaskirovkaOtdel/WarrantyLocker/commit/eb133213d019a460d34c348c2e829020f634c79c))
* initial scaffold - README with threat model and roadmap ([582eeab](https://github.com/MaskirovkaOtdel/WarrantyLocker/commit/582eeab5128d9a42b83d1b13235a2741d46e5806))
* S1 - KDF benchmark and decision (600k iterations) ([64b812c](https://github.com/MaskirovkaOtdel/WarrantyLocker/commit/64b812cfcf479dfb151f86b1915708d4cd0101d2))
* S1 - KDF benchmark and decision (600k iterations) ([#8](https://github.com/MaskirovkaOtdel/WarrantyLocker/issues/8)) ([64b812c](https://github.com/MaskirovkaOtdel/WarrantyLocker/commit/64b812cfcf479dfb151f86b1915708d4cd0101d2))
* S2 - crypto core (envelope v1, AES-256-GCM, test vectors) ([0b2e6d2](https://github.com/MaskirovkaOtdel/WarrantyLocker/commit/0b2e6d20073a5b034362aaefc7cde5bcf504d26f))
* S2 - vault crypto core (envelope v1, AES-256-GCM, verifier) ([a911fb6](https://github.com/MaskirovkaOtdel/WarrantyLocker/commit/a911fb6dd8619f4de857ea3c88dac25a56f796fc))
* S3 - IndexedDB envelope store (hand-rolled, envelope blob only) ([2af3d32](https://github.com/MaskirovkaOtdel/WarrantyLocker/commit/2af3d329716b10cdc038e5cef992620f6caf847a))
* S3 - lifecycle UI (create/unlock/vault screens, import/export) ([dc01f1b](https://github.com/MaskirovkaOtdel/WarrantyLocker/commit/dc01f1be5677d425920fe36fc70619b5c9518f66))
* S3 - vault lifecycle (IndexedDB, auto-lock, export/import) ([64cf36c](https://github.com/MaskirovkaOtdel/WarrantyLocker/commit/64cf36c6e3a08c5757b92cd6b667e994e09b0f12))
* S3 - vault session lifecycle (create/unlock/lock, auto-lock, export/import) ([a566207](https://github.com/MaskirovkaOtdel/WarrantyLocker/commit/a566207e84237897b7c370a9321c6d381a29f631))
* S4 - CRUD UI (edit flow, amount, search, type filter, expiry bucket timeline) ([641d0b0](https://github.com/MaskirovkaOtdel/WarrantyLocker/commit/641d0b0e343d463b611af52bc71fe89c1878308e))
* S4 - item CRUD, search/filter, expiry buckets + countdowns ([fece510](https://github.com/MaskirovkaOtdel/WarrantyLocker/commit/fece510357d17f0c2d0e6c46c70ab666e7158794))
* S4 - item view logic (search, type filter, expiry grouping, countdown labels) ([c0ccb3d](https://github.com/MaskirovkaOtdel/WarrantyLocker/commit/c0ccb3dbf3e68f348111a03163de00e2c68639ee))
* S4 - VaultSession.updateItem (in-place re-encrypt, id/createdAt preserved) ([eaf1f41](https://github.com/MaskirovkaOtdel/WarrantyLocker/commit/eaf1f41c3e8eee6d2aec62b9eff0725a5e970b82))
* S5 - app icon (SVG) ([63078aa](https://github.com/MaskirovkaOtdel/WarrantyLocker/commit/63078aaf7506a605e9a0896cf2050eab9c85decd))
* S5 - app icon 192 PNG ([0b737ca](https://github.com/MaskirovkaOtdel/WarrantyLocker/commit/0b737ca748a9e124227f12c6adea145d7e57fd94))
* S5 - hand-written service worker (cache-first, same-origin only) ([47a9d5f](https://github.com/MaskirovkaOtdel/WarrantyLocker/commit/47a9d5f17fd712e5193ff9d431e301778c766939))
* S5 - manifest/icon links, theme-color, CSP worker-src + manifest-src ([9e09e42](https://github.com/MaskirovkaOtdel/WarrantyLocker/commit/9e09e423c25184fa253e77cbf58cdb4bddab4dc9))
* S5 - PNG app icons (192/512) ([37a5058](https://github.com/MaskirovkaOtdel/WarrantyLocker/commit/37a505806aca7f07ed93537f002d7ca7d7986c37))
* S5 - PWA manifest ([4f8e210](https://github.com/MaskirovkaOtdel/WarrantyLocker/commit/4f8e210c4b298579daa0d58533909e8cef946c5d))
* S5 - PWA, offline proof, screenshots (v0.1.0 ready) ([5e2c5a9](https://github.com/MaskirovkaOtdel/WarrantyLocker/commit/5e2c5a921ff28340d30f093c9ff9094f3691b14d))
* S5 - register service worker on http(s), silent best-effort ([602851d](https://github.com/MaskirovkaOtdel/WarrantyLocker/commit/602851d29b5a72e3844017951415a2af0243f9e5))


### Bug Fixes

* CodeQL js/xss-through-dom - search query set via DOM property, not innerHTML; + biome format ([66a114a](https://github.com/MaskirovkaOtdel/WarrantyLocker/commit/66a114a522a30ef3b13eac1007a1c2d9ced8092e))
