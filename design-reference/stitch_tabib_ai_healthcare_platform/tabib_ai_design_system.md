---
name: "Tabib AI — Healthcare SaaS Design System"
description: "A calm, trustworthy, high-clarity light-mode design system for Tabib AI's intelligent clinic booking and reception platform."
---

## Overview

Tabib AI's design system pairs clinical precision with approachable conversational warmth. Built for both patients navigating healthcare appointments and clinic reception staff managing daily schedules, the interface prioritizes clarity, scannability, and calm confidence.

- **Style:** Modern, minimal healthcare SaaS. Crisp white surfaces float subtly above a cool off-white canvas (`#F7FAFC`), anchored by Deep Navy typography (`#12263A`) and Deep Teal (`#087F8C`) primary actions.
- **Restraint:** No heavy glassmorphism, no excessive gradients, no decorative clutter. Semantic colors (`success`, `warning`, `error`) are reserved strictly for appointment states, availability feedback, and critical clinical alerts.

## Colors

The palette preserves Tabib AI's exact brand tokens: **Deep Teal (`#087F8C`)** for primary actions and assistant identity, **Emerald (`#10B981`)** for live availability and positive momentum, and **Dark Navy (`#12263A`)** for authoritative, legible typography on **Surface (`#FFFFFF`)** and **Background (`#F7FAFC`)**.

```yaml
colors:
  primary: "#087F8C"
  on-primary: "#FFFFFF"
  primary-container: "#E8F3F5"
  on-primary-container: "#00363D"
  secondary: "#10B981"
  on-secondary: "#002113"
  secondary-container: "#BEFFDB"
  on-secondary-container: "#003824"
  dark-navy: "#12263A"
  background: "#F7FAFC"
  on-background: "#12263A"
  surface: "#FFFFFF"
  on-surface: "#12263A"
  surface-subtle: "#F7FAFC"
  surface-container: "#E8F3F5"
  on-surface-variant: "#4D6076"
  muted-text: "#718096"
  border: "#E5ECF0"
  outline: "#718096"
  outline-variant: "#E5ECF0"
  success: "#16A34A"
  on-success: "#002109"
  success-container: "#C5FFC8"
  on-success-container: "#003914"
  warning: "#F59E0B"
  on-warning: "#2A1700"
  warning-container: "#FFEEDE"
  on-warning-container: "#472A00"
  error: "#DC2626"
  on-error: "#FFFFFF"
  error-container: "#FFEDEA"
  on-error-container: "#690005"
```

## Typography

A dual-sans + monospace pairing balances confident, welcoming headings with high-legibility clinical and conversational copy: **Manrope** for display and section headings, **Inter** for UI controls, chat messages, and tables, and **JetBrains Mono** for appointment reference codes and tabular timestamps.

```yaml
typography:
  display-lg:
    fontFamily: "Manrope"
    fontSize: 36px
    fontWeight: 700
    lineHeight: 44px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Manrope"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 36px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "Manrope"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 36px
    letterSpacing: -0.25px
  headline-md:
    fontFamily: "Manrope"
    fontSize: 22px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: -0.15px
  title-lg:
    fontFamily: "Inter"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  title-md:
    fontFamily: "Inter"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 22px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Inter"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Inter"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 20px
    letterSpacing: 0px
  label-md:
    fontFamily: "Inter"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.1px
  label-sm:
    fontFamily: "Inter"
    fontSize: 11px
    fontWeight: 600
    lineHeight: 14px
    letterSpacing: 0.2px
  mono-sm:
    fontFamily: "JetBrains Mono"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0px
```

## Layout & Spacing

Desktop screens target a `1440px` reference with a fixed `256px` left navigation sidebar and a fluid main content area constrained to `max-w-6xl` (`1152px`) for dashboards or `max-w-4xl` (`896px`) for focused conversational flows. Mobile screens target `390px` with a compact top header, full-width stacked cards, and a persistent bottom navigation bar (`64px` height). All spacing follows a strict `4px` / `8px` grid.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 40px
  page-margin: 24px
```

## Elevation & Depth

Hierarchy is established primarily through surface contrast (`#FFFFFF` cards on `#F7FAFC` background) and crisp `1px` hairline borders (`border-border`). Elevated interactive cards—such as the Login card, the Appointment Confirmation Card inside chat, and modals—add a soft, low-opacity ambient shadow (`shadow-sm` or `0 8px 24px -4px rgba(18, 38, 58, 0.06)`). Never pair heavy drop shadows with dark borders.

## Shapes

Consistent, friendly rounding communicates approachability without feeling playful or juvenile. Cards use `16px` (`rounded-lg`), buttons and inputs use `10px`–`12px` (`rounded-md`), and status badges and avatars use `9999px` (`rounded-full`).

```yaml
rounded:
  sm: 6px
  DEFAULT: 10px
  md: 12px
  lg: 16px
  xl: 20px
  full: 9999px
```

## Motion & Micro-interaction

Motion is restrained, clinical, and purposeful. Hover states and button presses respond within `120ms`; conversational message entries and confirmation cards enter smoothly over `220ms` using an ease-out curve. Loading indicators use subtle pulse or dot-wave animations only while actively fetching real-time availability.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 220ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Tone of voice:** Calm, clear, human, and reassuring. Never robotic or overly casual.
- **Capitalisation:** Sentence case for all headings, button labels, navigation items, and status badges (e.g., "Confirm change", "Awaiting confirmation").
- **Terminology:** Always refer to the clinic as **ShifaCare** and the assistant as **Tabib AI**. Appointments are **Confirmed**, **Pending**, **Cancelled**, or **Completed**.
- **Confirmation safety:** Never imply an appointment has changed before explicit user confirmation. Always state: *"Your appointment will only be updated after confirmation."*
- **Dates & times:** Full readable dates (`Thursday, 17 December 2026`, `11:00 AM`) with `tabular-nums` in tables and cards.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Table** → `@components/table.html` — `table-standard`, `table-interactive`, `table-selectable`
- **Typography** → `@components/typography.html` — `typography-display`, `typography-body`, `typography-label`
