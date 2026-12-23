# Planned: migrate from PrimeVue to OpenVue

**Status:** waiting for the fork to stabilize (noted 2026-12-23).

## Why

PrimeVue 5 and PrimeIcons 8 moved from the MIT license to a custom one, so the
project stays on PrimeVue 4 and PrimeIcons 7.

[OpenVue](https://github.com/openvi-foundation/openvue) is a community fork of
PrimeVue 4.5.5 that remains MIT-licensed. On 2026-12-23 it was at release 1.0.0.

## Before migrating

- Check that the project is still alive: recent commits and releases.
- Check that it has had time to settle: open issues, breaking changes since 1.0.0.

## What it would touch

| Current                                  | Where                          |
| ---------------------------------------- | ------------------------------ |
| `primevue`                               | components under `app/`        |
| `@primevue/nuxt-module`                  | `nuxt.config.ts`               |
| `@primevue/themes` (deprecated upstream) | `prime/gold-morning.style.mjs` |
| `@primeuix/styled`                       | `prime/gold-morning.style.mjs` |
| `primeicons`, `tailwindcss-primeui`      | styles and templates           |

The fork publishes `openvue`, `@openvue/nuxt-module`, `@openvue/themes` and a
migration tool, `@openvue/migrate`. Its documentation should be checked for
replacements for the remaining packages.
