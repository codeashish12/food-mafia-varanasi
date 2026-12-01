# Food Mafia — A Unit Of Pihu Foods (Varanasi)

Production-ready, 3D cinematic restaurant website and ordering/management platform built for **Food Mafia**, a family restaurant located on Vidyapeeth Rd, Chhittupura, Sigra, Varanasi, Uttar Pradesh 221002, India.

## Key Features

- **Interactive 3D Hero & Scroll Storytelling**
  - Procedural PBR 3D gourmet burger built with **Three.js**, **React Three Fiber**, and **Drei** (mouse tilt, studio rim lighting, contact shadows, steam & spice particles).
  - **GSAP ScrollTrigger** natural scroll storytelling that deconstructs the burger into labelled floating ingredient layers and reassembles it smoothly.
  - Automatic adaptive rendering and static/photo fallbacks for low-end devices, unsupported WebGL browsers, and `prefers-reduced-motion`.
- **360° Dish Studio & 3D Perspective Menu**
  - Interactive 360° `OrbitControls` studio previews for verified 3D dishes (Burgers with Explode Layers toggle, Kadhai Paneer, Hakka Noodles, Tawa Roti).
  - Cursor-responsive 3D perspective menu cards, magnetic desktop buttons, category filtering, instant search, Pure Veg / Non-Veg filtering, and dish customization modal.
- **Ordering, Reservations & Transparent Feedback**
  - Slide-over Cart Drawer supporting Takeaway / Drive-through and No-contact Delivery requests with server-side price recalculation (`pending_confirmation` until restaurant acceptance) and structured WhatsApp order summaries (`wa.me/916387318802` once confirmed in Admin).
  - Table Reservation request workflow constrained to verified operating hours (`pending_review` until staff confirms).
  - Transparent Google rating summary (`3.8/5` from `36` reviews) with verified guest feedback submission and management responses.
- **Staff Admin Dashboard (`/admin`)**
  - Protected via **Supabase Auth** + `admin_profiles` RBAC (with signed HTTP-only cookie fallback during local preview).
  - Menu & category CRUD, image upload (Supabase Storage / local uploads), demo vs. verified-live mode toggle, order workflow + CSV export, reservation approvals, feedback moderation, and editable business settings.
- **Local SEO & Policies**
  - `Restaurant` JSON-LD structured data, OpenGraph/Canonical metadata, XML sitemap (`/sitemap.xml`), `robots.txt`, and dedicated `/privacy`, `/terms`, and `/cancellation-policy` pages.

## Tech Stack

- **Framework:** Next.js 15 (App Router), React 19, TypeScript
- **Styling & Motion:** Tailwind CSS, Framer Motion, GSAP (`ScrollTrigger`), Lucide Icons
- **3D Graphics:** Three.js, `@react-three/fiber`, `@react-three/drei`
- **Forms & Validation:** React Hook Form, Zod
- **Backend & Database:** Next.js Route Handlers, Supabase PostgreSQL, Supabase Auth, Supabase Storage

## Quick Start

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) to view the storefront, or [http://localhost:3000/admin/login](http://localhost:3000/admin/login) for the management dashboard.

For full Supabase PostgreSQL schema setup, RLS policies, and production deployment instructions, see [SETUP.md](SETUP.md).
