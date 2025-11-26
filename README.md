# s4s-shop

A secure, high-performance e-commerce platform built with Next.js 15 and Firebase. This application features a robust custom security layer at the edge, advanced image caching strategies, and seamless integration with Ukrainian logistics services.

## Interesting Techniques

- **Edge Security Middleware**: The [`middleware.ts`](middleware.ts) implements a multi-layered security approach including:
  - **Rate Limiting**: Uses a `Map` to track request frequency and block abusive IPs.
  - **Dynamic IP Blocking**: Automatically fetches and blocks known malicious IPs using the [Fetch API](https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API).
  - **Heuristic Bot Detection**: Analyzes `User-Agent` strings against suspicious patterns.
  - **CSRF Protection**: Generates and validates tokens using Node.js [`crypto`](https://nodejs.org/api/crypto.html) module.
- **Custom Image Caching**: The [`CachedImage.tsx`](src/app/components/CachedImage.tsx) component works with [`imageCache.ts`](src/utils/imageCache.ts) to provide optimized image delivery, likely leveraging file-system caching for performance.
- **Admin Session Security**: Implements custom session validation in middleware, binding sessions to IP addresses to prevent session hijacking.
- **Safe Hydration**: Uses the [`useHasMounted`](src/hooks/useHasMounted.ts) hook to prevent hydration mismatches in React 19, ensuring a smooth user experience.

## Technologies & Libraries

- **[Nova Poshta API](https://developers.novaposhta.ua/)**: Integrated for shipping and logistics management in [`NovaPoshtaForm.tsx`](src/app/components/NovaPoshtaForm.tsx).
- **[Sharp](https://sharp.pixelplumbing.com/)**: High-performance Node.js image processing library.
- **[Framer Motion](https://www.framer.com/motion/)**: Production-ready motion library for React.
- **[Headless UI](https://headlessui.com/)**: Unstyled, fully accessible UI components, designed to integrate beautifully with Tailwind CSS.
- **[React Google Recaptcha](https://www.npmjs.com/package/react-google-recaptcha)**: React component for Google reCAPTCHA v2.
- **[Tailwind Merge](https://www.npmjs.com/package/tailwind-merge)**: Utility to efficiently merge Tailwind CSS classes without style conflicts.

## Project Structure

```text
├── middleware.ts            # Edge security logic (Rate limiting, IP blocking)
├── public/                  # Static assets
├── src/
│   ├── app/                 # Next.js App Router
│   │   ├── api/             # API Routes
│   │   ├── components/      # UI Components (CachedImage, SecurityMonitor, etc.)
│   │   ├── admin-panel/     # Admin dashboard
│   │   ├── checkout/        # Checkout flow
│   │   └── layout.tsx       # Root layout
│   ├── hooks/               # Custom React hooks (useHasMounted)
│   ├── utils/               # Utility functions
│   │   ├── imageCache.ts    # Image caching logic
│   │   ├── secureTokens.ts  # Token management
│   │   └── stockNotifications.ts
│   ├── firebaseClient.ts    # Firebase client initialization
│   └── firebaseConfig.ts    # Firebase configuration
├── tailwind.config.js       # Tailwind CSS configuration
└── next.config.ts           # Next.js configuration
```
