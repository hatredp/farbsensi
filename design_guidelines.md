# Design Guidelines: Farcaster Daily Check-in Mini App

## Design Approach

**System-Based Approach**: Drawing from Apple Calendar's clarity and Linear's modern productivity aesthetic, enhanced with Farcaster's signature purple branding. This utility app prioritizes immediate usability, clear visual feedback, and efficient daily interactions for mobile users.

**Core Principles**:
- Mobile-first calendar interface optimized for Farcaster clients
- Farcaster purple (#8A63D2) as primary brand color
- Instant visual feedback for check-in actions
- Clear state differentiation across calendar dates
- Minimal friction for daily habit tracking

---

## Color System

**Brand Colors** (Farcaster Purple Theme):
- **Primary**: #8A63D2 (HSL: 261° 54% 61%) - Farcaster signature purple
  - Used for: Check-in buttons, active states, progress indicators, streak highlights
- **Primary Foreground**: Near white with purple tint for text on purple backgrounds
- **Accent**: Light purple tint (HSL: 261° 30% 90%) for subtle backgrounds
- **Ring/Focus**: Same as primary for focus states

**Neutral Colors**:
- Background: Pure white (light mode) / Dark gray (dark mode)
- Foreground: Near black (light mode) / Near white (dark mode)
- Card: Subtle off-white elevation
- Border: Light gray with minimal contrast

**Semantic Colors**:
- Destructive: Red for errors/warnings
- Muted: Low-contrast text for secondary information

**Dark Mode Adjustments**:
- Primary lightened to 68% lightness for better visibility on dark backgrounds
- Maintains purple hue consistency across themes

---

## Typography

**Font Family**: Inter (Google Fonts)
- Primary: Inter 400, 500, 600

**Hierarchy**:
- App Title/Header: text-xl font-semibold (20px)
- Month/Year Display: text-2xl font-semibold (24px)
- Calendar Day Labels: text-xs font-medium uppercase tracking-wide (12px)
- Date Numbers: text-base font-medium (16px)
- User Info: text-sm font-normal (14px)
- Check-in Count/Stats: text-lg font-semibold (18px)

---

## Layout System

**Spacing Primitives**: Tailwind units of **2, 4, 6, and 8**
- Component padding: p-4, p-6
- Section gaps: gap-4, gap-6
- Calendar cell spacing: gap-2
- Container margins: mx-4, my-6

**Container Structure**:
```
Mobile viewport (default): max-w-md mx-auto
Full container padding: p-4
Card components: p-6 rounded-2xl
```

---

## Component Library

### Header Section
- User avatar (circular, 40px) + Farcaster username display
- Current streak counter or total check-ins stat
- Spacing: py-4 px-4, flex items-center justify-between

### Calendar Component (Core Feature)

**Month Navigation**:
- Previous/Next month arrows (Icon buttons)
- Center-aligned month/year display
- Layout: flex items-center justify-between mb-6

**Calendar Grid**:
- 7-column grid (grid-cols-7 gap-2)
- Day labels row: Abbreviated days (S, M, T, W, T, F, S)
- Date cells: Square aspect-ratio buttons with rounded corners (rounded-lg)

**Date Cell States** (Visual Treatment):
1. **Default/Future**: Base styling, clickable appearance
2. **Today**: Distinct border treatment (border-2)
3. **Checked-in**: Filled state with checkmark icon
4. **Past Unchecked**: Reduced opacity (opacity-40), non-interactive
5. **Current Selected**: Scale transform on press

**Cell Sizing**: min-h-[48px] for comfortable mobile tap targets

### Check-in Confirmation
- Toast/modal notification on successful check-in
- Blockchain transaction loading indicator
- Success animation (subtle scale or fade-in)

### Stats Panel (Below Calendar)
- Grid display showing: Total check-ins, Current streak, Best streak
- 3-column grid (grid-cols-3 gap-4)
- Each stat: Centered text, large number + small label

### Bottom Navigation/Actions
- Primary CTA button when applicable
- Fixed positioning if needed (fixed bottom-0)
- Safe area padding for mobile devices (pb-safe)

---

## Interaction Patterns

**Calendar Date Click**:
1. Tap date cell
2. Immediate optimistic UI update (visual state change)
3. Blockchain transaction initiated
4. Loading state on tapped cell
5. Success confirmation + transaction complete
6. Update stats in real-time

**Loading States**:
- Spinner icon overlay on clicked date during transaction
- Disabled state for entire calendar during pending transaction
- Skeleton loader for initial calendar data fetch

**Empty States**:
- First-time user: Welcome message + explanation overlay
- No check-ins yet: Encouraging message to start streak

---

## Mobile Optimization

**Critical Mobile Considerations**:
- Touch targets minimum 44x44px (Farcaster mobile context)
- Smooth scroll behavior for calendar navigation
- No hover states (mobile-only environment)
- Active press states: scale(0.95) transform
- Optimized for portrait orientation primarily

**Performance**:
- Lazy load previous/future months
- Call `sdk.actions.ready()` immediately after calendar renders
- Minimize animation overhead

---

## Accessibility

- Semantic HTML for calendar structure (table or grid with proper ARIA)
- Labels for icon-only navigation buttons (aria-label)
- Focus indicators for keyboard navigation (if web version accessed)
- Status announcements for screen readers on check-in success

---

## Icons

**Library**: Heroicons (via CDN)
- Calendar icon (outline)
- Checkmark icon (solid) for checked-in dates
- Arrow icons for month navigation
- User/profile icon
- Fire icon for streak display

---

## Animations

**Minimal, purposeful only**:
- Check-in success: Subtle scale bounce on date cell (scale-100 → scale-110 → scale-100, 200ms)
- Toast notification: Slide up from bottom (translate-y-full → translate-y-0)
- Month transition: Fade crossfade (opacity-0 → opacity-100, 150ms)
- **No** continuous animations or scroll effects

---

## Images

**No hero images needed** - this is a utility app focused on calendar interaction. Only user avatar from Farcaster context.