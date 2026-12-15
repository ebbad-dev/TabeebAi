# Tabib AI — Shared Component Guidelines

Both Laiba and Ebbad must use these components to keep the design system consistent.
Components live in `frontend/src/components/`.

## BrandMark

Renders the Tabib AI logo + wordmark. Use in every auth/top-of-page header.

```tsx
import { BrandMark } from '../components/BrandMark';
<BrandMark />
```

## Button

Props: `variant` (`primary` | `secondary` | `ghost`), `isLoading`, standard `<button>` attributes.
Always use this — do not write one-off inline `<button>` styles.

```tsx
<Button variant="primary" isLoading={false} onClick={handleClick}>
  Sign in
</Button>
```

## Input

Extends `<input>` — adds the shared border/focus ring styles and an `error` boolean prop for red state.
Use inside `FormField`.

```tsx
<Input id="email" type="email" value={email} onChange={...} error={!!errors.email} />
```

## FormField

Wraps a label, an Input, and an optional error message.
Props: `label`, `htmlFor`, `error` (string), `children`.

```tsx
<FormField label="Email address" htmlFor="login-email" error={fieldErrors.email}>
  <Input id="login-email" ... />
</FormField>
```

## Card

White surface card with `border-border` and `shadow-sm`. Use for dashboard cards, login card, modals, etc.

```tsx
<Card className="p-6">
  ...content...
</Card>
```

## LoadingIndicator

Full-screen centered spinner with an optional message. Use while session is restoring or data is loading.

```tsx
<LoadingIndicator message="Checking availability…" />
```

## AuthLayout

Two-column layout (brand left, form right) for the login screen.
Wrap the right-column content only — the layout provides the left column automatically.

```tsx
<AuthLayout>
  <MyLoginForm />
</AuthLayout>
```

## ProtectedRoute

Wraps any route that requires authentication.
Props: `children`, `allowedRole` (optional `'PATIENT' | 'RECEPTION'`).
Redirects unauthenticated users to `/login` and wrong-role users to their correct route.

```tsx
<ProtectedRoute allowedRole="PATIENT">
  <PatientDashboard />
</ProtectedRoute>
```

---

## Color tokens (Tailwind classes)

Always use token class names — **never** hardcoded hex values.

| Token | Class |
|-------|-------|
| Primary actions | `bg-primary text-on-primary` |
| Primary container | `bg-primary-container text-on-primary-container` |
| Surface cards | `bg-surface border-border` |
| Background canvas | `bg-background` |
| Subtle surface | `bg-surface-subtle` |
| Body copy | `text-on-surface` |
| Muted / secondary text | `text-on-surface-variant` |
| Error states | `text-error bg-error-container text-on-error-container` |
| Success states | `text-success bg-success-container` |
| Warning states | `text-warning bg-warning-container` |

## Typography classes

| Role | Class |
|------|-------|
| Page display heading | `font-display text-display-lg` |
| Section heading | `font-headline text-headline-md` |
| Card title | `font-title text-title-md` |
| Body copy | `font-body text-body-md` |
| Small body / captions | `font-body text-body-sm` |
| Button / form labels | `font-label text-label-lg` |
| Monospace codes | `font-mono text-mono-sm` |

## Motion

Use the design-system transition utilities, not arbitrary values:

```
transition-colors duration-[120ms] ease-out        ← hover/focus state changes
```

For entering surfaces (cards, modals):
```
duration-[220ms] [transition-timing-function:cubic-bezier(0.2,0,0,1)]
```
