## Packages
recharts | Data visualization for reliability scores and pool progress
framer-motion | Smooth animations for page transitions and interactions
date-fns | Date formatting for schedules and deadlines
lucide-react | Icons (already in base, but emphasizing usage)
clsx | Utility for conditional class names
tailwind-merge | Utility for merging tailwind classes

## Notes
- Authentication is handled via Replit Auth (`/api/login`, `/api/logout`, `/api/auth/user`).
- Backend stores money in cents (integer). Frontend must divide by 100 for display.
- Pools have specific membership limits (5 or 7).
- Reliability score is a key metric to display prominently.
