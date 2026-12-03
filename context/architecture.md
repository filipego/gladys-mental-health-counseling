# Architecture

## Stack

| Layer | Technology | Role |
| --- | --- | --- |
| Framework | Next.js 16.2.10 App Router | Routes, layouts, Server Components, and route handlers |
| Language | TypeScript 5.x in strict mode | Typed application and Prismic integration |
| Runtime UI | React 19.2.4 | Component rendering and client interactivity |
| Styling | Tailwind CSS 4.x | Utility styling through `src/app/globals.css` |
| Content | Prismic CMS | Page content and content models |
| Content SDK | `@prismicio/client` 7.x | Repository queries and route resolution |
| Rendering | `@prismicio/react` and `@prismicio/next` | Slice rendering, previews, and Next.js integration |
| Modeling | Slice Machine 2.x | Custom types, slices, simulator, and model synchronization |

Use `package.json` as the exact dependency-version source of truth.

## Folder Structure

```text
/
├── AGENTS.md
├── context/                       # Project and agent guidance
├── customtypes/
│   └── home/index.json            # Slice Machine-managed Home model
├── public/                        # Static assets
├── src/
│   ├── app/
│   │   ├── api/preview/           # Enable Prismic previews
│   │   ├── api/exit-preview/      # Exit preview mode
│   │   ├── api/revalidate/        # Prismic revalidation endpoint
│   │   ├── components/             # Shared layout, typography, links, site shell, Rich Text, and media primitives
│   │   ├── [lang]/                # Internal language folder (en-us, es-us); never shown in URLs
│   │   │   ├── layout.tsx         # Root layout: <html lang>, header, footer, language settings
│   │   │   ├── page.tsx           # Home
│   │   │   ├── [uid]/page.tsx     # Pages
│   │   │   ├── [...rest]/page.tsx # Deeper addresses show the not-found page
│   │   │   ├── not-found.tsx
│   │   │   └── slice-simulator/   # Slice Machine simulator route (served at /slice-simulator)
│   │   └── globals.css
│   ├── slices/
│   │   ├── Hero/                  # Homepage, full-image homepage, and inner-page hero renderer/model
│   │   ├── AudienceAccordion/     # Hash-aware Parents, Teens, and Adults accordion
│   │   ├── WhoIWorkWith/          # Homepage audience overview rows
│   │   ├── HeadingAndText/        # Side-by-side, two-column, and conversation editorial layouts
│   │   ├── ImageAndText/          # Reusable image/copy split with optional surface and divider controls
│   │   ├── InformationGrid/       # Repeatable two-column practical-information grid
│   │   ├── LocationMap/           # Address-driven map and editorial location copy
│   │   ├── FaqAccordion/          # Repeatable native-disclosure FAQ rows
│   │   ├── CallToAction/          # Conversation CTA with shared button and helper copy
│   │   ├── Content/               # Text Only, Centered Text, Image Right, and Image Left renderer/model
│   │   ├── Image/                 # Full Width and Two Up image renderer/model
│   │   ├── Video/                 # YouTube, uploaded, and external video renderer/model
│   │   └── index.ts               # Generated slice component registry
│   ├── lib/i18n.ts                # Site languages, device-language detection, interface text in code
│   ├── proxy.ts                   # Picks the language per request and serves it under the same URL
│   └── prismicio.ts               # Central Prismic client and route resolver
├── prismicio-types.d.ts            # Generated Prismic types
└── slicemachine.config.json        # Slice Machine repository configuration
```

## System Boundaries

| Area | Responsibility |
| --- | --- |
| `src/app` | Next.js routes, layouts, server rendering, and route handlers |
| `src/app/components` | Shared presentation primitives, including the single Prismic Rich Text renderer |
| `src/prismicio.ts` | Repository name, route resolver, query client, and preview wiring |
| `src/slices` | React components for Prismic shared slices and the generated registry |
| `customtypes` | Slice Machine-managed custom type models |
| `prismicio-types.d.ts` | Generated TypeScript types for synchronized models |
| `context` | Accurate project guidance; no secrets or generated build output |

## Content Data Flow

```text
Prismic editor publishes content
  -> Prismic Content API
  -> createClient() in src/prismicio.ts
  -> Next.js Server Component query
  -> SliceZone with the generated slice component registry
  -> rendered route
```

The root layout separately queries the non-repeatable `settings` document and passes it to `SiteHeader` and `SiteFooter`. Those components render only CMS-provided words and destinations; they intentionally do not contain hard-coded content fallbacks. Desktop navigation remains in the server-rendered header, while `SiteMobileNavigation` owns the mobile-only hamburger, right-side drawer, focus trap, Escape handling, body scroll lock, and close-on-navigation behavior.

Page routes pass their UID through `SliceZone` context. Hero uses that route context only to select prototype-specific presentation hooks (title measure and media crop); copy and destinations remain Prismic-owned.

## Preview Flow

```text
Prismic preview request
  -> /api/preview
  -> Next.js draft mode
  -> enableAutoPreviews() on the centralized client
  -> unpublished content rendered through normal route components
```

`/api/preview` also sets the language cookie to the previewed document's language, so a Spanish draft previews in Spanish.

`/api/exit-preview` disables preview mode.

## Languages

The site is in English and Spanish under the same addresses. `src/proxy.ts` picks the language for every page request: the `site-language` cookie set by the English/Español toggle (`LanguageToggle`) wins, otherwise the device language (`Accept-Language`) decides, defaulting to English. It then rewrites internally to `/en-us/...` or `/es-us/...`; typed internal addresses redirect back to the public ones. Pages query Prismic with that locale and fall back to the English document when a Spanish one is missing. Interface text that lives in code (menu labels, form labels and errors, video controls, the thank-you email) is in `src/lib/i18n.ts` and `ConsultationForm.tsx`; everything else is translated in Prismic. Google mostly indexes the English version, since both share one URL. `/api/revalidate` supports Prismic-triggered cache refreshes.

## Search and AI Tools

- `src/lib/site.ts` holds the public address (`https://www.lovelydayscounseling.com`). The layout sets it as `metadataBase`, and each page declares its own address as the canonical link.
- `src/app/robots.ts` serves `/robots.txt` (everything open except `/api/` and `/slice-simulator`, plus the sitemap link). `src/app/sitemap.ts` serves `/sitemap.xml` from the published English Home and Page documents; it shares the `prismic` cache tag, so publishing refreshes it.
- `src/app/components/StructuredData.tsx` adds schema.org JSON-LD to every page: the website, Gladys (credential, languages, 55 Broadway), Being Unbound as the practice she works through, and the counseling service (in person and telehealth, New York). The address and service wording come from the Prismic settings footer fields; her name, credential and the practice name are in the component. It holds no fees or insurance, so those stay in one place (the page copy).
- No analytics are installed. The privacy notice says it will be updated before any are added.

## Content Modeling Flow

```text
npm run slicemachine
  -> edit or create custom types and slices
  -> Slice Machine synchronizes model JSON
  -> generated Prismic types and slice registry update
  -> application implements or updates slice components
```

Never bypass Slice Machine by directly editing model JSON.

## Rich Text Rendering

All Prismic Rich Text fields render through `src/app/components/PrismicRichText.tsx`. It is the one place that maps Prismic node types to the project's typography, list, code, and inline-link styles.

- Body content begins at H2; H1 is deliberately suppressed in the renderer and must remain disabled in Rich Text field models.
- Inline hyperlinks use `PrismicLink`. Dedicated CTA fields use `ButtonLink`.
- Rich Text image and embed nodes intentionally render nothing. Dedicated Image and Video slices own media layout, while `LazyYouTubePlayer`, `LazyVideo`, and `LazyTikTokPlayer` provide shared lazy-loading primitives.
- `LazyYouTubePlayer` uses the browser's native iframe lazy loading, while `LazyVideo` renders a poster-capable HTML video player with metadata-only preload.
- A slice may provide a rare local component-map override, but it must not replace the shared renderer.

## Environment

The default repository is committed in `slicemachine.config.json`. Public content queries do not currently require a secret.

| Variable | Required | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_PRISMIC_ENVIRONMENT` | Optional | Override the default Prismic environment/repository at runtime |
| `RESEND_API_KEY` | Required for delivery | Server-only Resend credential for consultation email delivery |
| `NEXT_PUBLIC_RECAPTCHA_SITE_KEY` | Required for spam protection | Browser-safe Google reCAPTCHA v3 site key for the consultation form |
| `RECAPTCHA_SECRET_KEY` | Required for spam protection | Server-only reCAPTCHA secret; when set, `/api/consultation` sends nothing without a verified, person-like token |
| `NEXT_PUBLIC_SITE_URL` | Optional | Public site origin used for email images (the thank-you email logo at `/email/lovely-days-logo-white.png`). Otherwise the origin that served the request is used (localhost falls back to Vercel's `VERCEL_PROJECT_PRODUCTION_URL`); without any, the email shows a text wordmark. Don't point it at a domain that isn't serving this site over HTTPS. |

The consultation route validates every unknown request body with the shared Zod schema before consulting delivery configuration. When `RECAPTCHA_SECRET_KEY` is set it then verifies the browser's Google reCAPTCHA v3 token (`src/lib/recaptcha.ts`: success, action `consultation`, score at least 0.5) and returns 403 `captcha-failed` without sending any email otherwise. reCAPTCHA v3 is invisible; the floating badge is hidden in `globals.css` and the form shows Google's required notice instead. Without `RESEND_API_KEY` it returns an explicit service-unavailable response. With it, it sends the request to the inbox for the site language the form was sent from — `consultations@lovelydayscounseling.com` for English, `consultas@lovelydayscounseling.com` for Spanish — (`src/emails/ConsultationRequestEmail.tsx`, reply-to set to the requester's email when given) and reports success only after Resend accepts that message. When the requester gave an email address, it then sends the thank-you note (`src/emails/ConsultationThankYouEmail.tsx`) in that same language, from that same inbox, so replies land there; a failure of that courtesy email is logged and does not fail the request. Keep the Resend values server-only. If private Prismic access is later enabled, keep access tokens server-only and document the new environment variable here.

## Invariants

1. The repository name remains `mental-health-counseling` unless Gladys's site is intentionally reconnected to another Prismic repository.
2. Prismic clients are created through `src/prismicio.ts`.
3. Route resolver entries match real Prismic types and Next.js routes.
4. Model JSON and generated types are changed through Slice Machine.
5. App routes default to Server Components.
6. No database, authentication system, or UI framework is assumed.
7. New architecture is documented when it is introduced, not before.
8. Global navigation and footer content come from the `settings` singleton; shared layout and appearance remain owned by the React components and `globals.css`.
