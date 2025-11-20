# Farcaster Daily Check-in Mini App

## Overview

A mobile-first daily habit tracking application built as a Farcaster Frame mini app. Users can check in daily via a calendar interface, with check-ins recorded on the Base blockchain for transparency and permanence. The app features streak tracking, visual statistics, and seamless integration with the Farcaster ecosystem.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture

**Framework**: React with TypeScript, using Vite as the build tool and bundler.

**Routing**: Wouter for lightweight client-side routing with three main pages:
- Home (`/`) - Calendar view with daily check-in functionality
- Referral (`/referral`) - Referral system with code generation and tracking
- Leaderboard (`/leaderboard`) - Global rankings by streak and total check-ins

**State Management**: 
- React Query (@tanstack/react-query) for server state management, caching, and API synchronization
- Local React state (useState) for UI-specific state like calendar month navigation
- No global state management library needed due to application simplicity

**UI Framework**: 
- Shadcn/ui components built on Radix UI primitives
- Tailwind CSS for styling with a custom design system
- Inter font family (Google Fonts) for typography
- Mobile-first responsive design (max-w-md container)

**Design System**:
- Custom Tailwind configuration with HSL color variables for theming
- Spacing primitives: 2, 4, 6, 8 (Tailwind units)
- Border radius system: sm (3px), md (6px), lg (9px)
- Component elevation system using CSS variables (--elevate-1, --elevate-2)

**Component Structure**:
- Modular components: CalendarGrid, CalendarHeader, UserHeader, StatsPanel, BottomNav
- shadcn/ui component library for consistent UI patterns
- Bottom navigation with Home, Referral, and Leaderboard tabs
- Lucide React icons (no emojis per design guidelines)

### Backend Architecture

**Runtime**: Node.js with Express.js server framework using ESM modules.

**API Design**: RESTful API with the following endpoints:
- `GET /api/check-ins/:fid` - Retrieve all check-ins for a user by Farcaster ID
- `POST /api/check-ins` - Create a new daily check-in record
- `GET /api/user-stats/:fid` - Get user statistics (points, streaks, totals)
- `GET /api/referral-code/:fid` - Get or create unique referral code for a user
- `POST /api/referrals` - Record a new referral relationship
- `GET /api/referrals/:fid` - Get all users referred by this user
- `GET /api/leaderboard?limit=N` - Get top N users ranked by current streak and total check-ins

**Data Storage**:
- Currently using in-memory storage (MemStorage class) for development
- Designed with abstraction layer (IStorage interface) to support database migration
- Drizzle ORM configured for PostgreSQL migration path
- Schema defined in shared directory for type safety across client/server

**Schema Design** (shared/schema.ts):
```
check_ins table:
- id (varchar, UUID primary key)
- fid (integer) - Farcaster user ID
- username (text) - Farcaster username
- checkInDate (text) - ISO date string
- txHash (text, nullable) - Blockchain transaction hash
- createdAt (timestamp) - Record creation timestamp

user_stats table:
- fid (integer, primary key) - Farcaster user ID
- username (text) - Farcaster username
- displayName (text) - Real name from Farcaster profile
- referralCode (text, unique) - Unique referral code (format: REF{fid}{timestamp}{random})
- points (integer) - Reward points balance
- totalCheckIns (integer) - Lifetime check-in count
- currentStreak (integer) - Current consecutive days (resets if >1 day gap)
- longestStreak (integer) - All-time best streak
- updatedAt (timestamp) - Last update timestamp

referrals table:
- id (varchar, UUID primary key)
- referrerFid (integer, indexed) - User who referred (foreign key to user_stats)
- referredFid (integer, unique, indexed) - User who was referred (foreign key to user_stats)
- referralCode (text) - Code used for referral
- createdAt (timestamp) - Referral creation timestamp
```

**Validation**: Zod schemas for runtime type checking and API request validation (drizzle-zod integration).

**Business Logic**:
- Duplicate check-in prevention (one check-in per user per day)
- Streak calculation: Current streak requires streak extends through today/yesterday, longest streak tracks historical best
- Referral system: Unique code generation with collision protection, 10 points awarded on first check-in of referred user
- Leaderboard ranking: Sorted by current streak (descending), then total check-ins (descending)
- User stats caching: Automatically updated after each check-in, invalidated in React Query cache
- Date-based operations using date-fns library

### Blockchain Integration

**Network**: Base mainnet (production deployment)

**Smart Contract**: DailyCheckIn.sol with production-ready security features
- **FID-to-Wallet Mapping**: Each FID can only be linked to one wallet via `registerSelf()`
- **Authentication**: Only registered wallet can check-in for their FID (`msg.sender == fidCustodyWallet[fid]`)
- **Date Hash Verification**: Stores keccak256(abi.encodePacked(dateKey)) to prevent replay attacks
- **Event Emission**: Emits CheckInRecorded(fid, wallet, username, dateHash, timestamp) for transparency
- **Query Functions**: getFidWallet, getCheckIn, getUserCheckInCount, hasCheckedIn

**Deployment Status**:
- ✅ Smart contract deployed to Base mainnet: `0x3d6a57ba5caa695e658c76bcd327d0c399f8681a`
- ✅ Contract verified with FID-to-wallet authentication
- ✅ User-owned wallet architecture (no hot private keys on server)
- ✅ Backend verification system production-ready
- ✅ Live on Base mainnet and ready for production use

**Security Architecture**:

*Client-Side (User Signs Transactions)*:
1. User connects Farcaster wallet via Frame SDK ethereum provider
2. First-time users register their wallet: `registerSelf(fid)` 
3. For check-ins, user signs transaction: `recordCheckIn(fid, username, dateKey)`
4. User pays own gas fees (no centralized wallet needed)

*Server-Side (Verifies Transactions)*:
1. Receives txHash from frontend after user signs
2. Checks txHash hasn't been used before (global atomic Set)
3. Fetches transaction receipt from blockchain
4. Validates transaction succeeded and sent to correct contract
5. Decodes CheckInRecorded event using explicit ABI fragment
6. Validates 4-topic event structure
7. Loops through all logs to find matching event:
   - FID matches request
   - Date hash matches keccak256(stringToBytes(expectedDate))
   - Event wallet matches transaction.from
8. Verifies transaction sender matches registered wallet for FID via on-chain call
9. Only stores metadata after all validations pass

**Security Features**:
- ✅ Prevents event spoofing (explicit ABI fragment validation)
- ✅ Prevents transaction replay across dates (date hash verification)
- ✅ Prevents transaction replay across FIDs (global txHash tracking)
- ✅ Prevents log order manipulation (validates all criteria before accepting)
- ✅ Prevents race conditions (atomic Set operations)
- ✅ Prevents wallet impersonation (on-chain wallet verification)
- ✅ No hot private keys (users control their own wallets)

**Libraries**: 
- viem for Ethereum interaction (wallet client, public client, contract calls)
- Base chain configuration from viem/chains (base, baseSepolia)
- solc for Solidity compilation

### External Dependencies

**Farcaster Integration**:
- `@farcaster/frame-sdk` - Official Farcaster Frame SDK for mini app integration
- Provides user context (FID, username, display name, profile picture)
- Handles frame lifecycle (ready signal, close actions)
- Frame metadata configured in HTML meta tags

**Database**:
- Drizzle ORM configured for PostgreSQL via `@neondatabase/serverless`
- Connection pooling through Neon serverless driver
- Migration system configured (drizzle-kit) with migrations output directory
- Environment variable: `DATABASE_URL` required for production

**Build & Development Tools**:
- Vite for frontend bundling and development server
- esbuild for backend bundling
- tsx for TypeScript execution in development
- Replit-specific plugins for development experience (cartographer, dev-banner, runtime-error-modal)

**Third-party Services**:
- Google Fonts for Inter typography
- Base blockchain RPC endpoints (via viem http transport)
- Farcaster protocol for user authentication and identity

**Design Resources**:
- Design guidelines document references Apple Calendar and Linear aesthetics
- Component examples provided for UI consistency
- Placeholder images for frame metadata

**Key Architectural Decisions**:

1. **User-Owned Wallet Architecture**: Users control their own wallets and pay gas fees themselves. No centralized private keys on server, eliminating key management risks and enabling true decentralization.

2. **Comprehensive Backend Verification**: Server doesn't trust client submissions - validates every transaction against on-chain data with multiple security checks to prevent replay attacks, event spoofing, and wallet impersonation.

3. **Separation of Concerns**: Shared schema directory enables type safety between client and server while maintaining clear boundaries.

4. **Storage Abstraction**: IStorage interface allows easy migration from in-memory to PostgreSQL without changing business logic. Atomic txHash deduplication prevents race conditions.

5. **Blockchain as Source of Truth**: All check-ins recorded on-chain first, backend verifies and stores metadata only after blockchain confirmation ensures data integrity and auditability.

6. **Mobile-First Calendar**: Custom calendar implementation rather than external library for precise control over mobile UX and check-in interactions.

7. **Minimal State Management**: React Query handles server state, eliminating need for Redux/Zustand complexity in this focused use case.

8. **Frame SDK Integration**: Farcaster SDK provides authentication and ethereum provider, eliminating need for separate auth system or wallet connection UI.

9. **Referral System Architecture**: Referral codes are generated server-side with timestamp and random components to ensure uniqueness. Codes are persisted immediately upon generation (creates placeholder user stats) to prevent duplicate issuance. Referral bonus (10 points) awarded automatically when referred user completes first check-in.

10. **Streak Calculation Algorithm**: Current streak only counts if most recent check-in is within 24 hours (today or yesterday), then walks backwards matching consecutive days until gap found. Longest streak calculated separately by finding maximum consecutive run in entire history. This prevents stale "active" streaks when users haven't checked in recently.

11. **Production Features**:
- ✅ Referral system with unique code generation and tracking
- ✅ Points-based reward system (10 points per successful referral)
- ✅ All-time leaderboard with real Farcaster names and profile pictures
- ✅ User statistics dashboard (points, current streak, longest streak, total check-ins)
- ✅ Share to Feed functionality with cast composer integration
- ✅ Bottom navigation for easy access to Home, Referral, and Leaderboard
- ✅ Mobile-first responsive design optimized for Farcaster Frame environment
- ✅ Production URL: farbsensi.replit.app