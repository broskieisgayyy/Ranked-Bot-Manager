## Packages
framer-motion | Smooth, premium animations for page loads and scroll reveals
canvas-confetti | Delightful micro-interaction when an order is completed
@types/canvas-confetti | Types for the confetti package
date-fns | Formatting dates nicely in the dashboard
clsx | Utility for constructing className strings conditionally
tailwind-merge | Utility to merge tailwind classes safely

## Notes
- The app assumes a dark-mode only aesthetic for a "gaming/hacker" professional bot vibe.
- API endpoints for orders are assumed to be mounted at /api/orders as defined in shared/routes.ts.
- Order creation requires orderId, customer, and text.
- Order completion updates status to "completed" via PATCH /api/orders/:id/status.
