I'm working with an agentic coding boilerplate project that includes authentication, database integration, and AI capabilities. Here's what's already set up:

## Current Agentic Coding Boilerplate Structure

- **Authentication**: Better Auth with Google OAuth integration
- **Database**: Drizzle ORM with PostgreSQL setup
- **AI Integration**: Vercel AI SDK with OpenAI integration
- **UI**: shadcn/ui components with Tailwind CSS
- **Current Routes**:
  - `/` - Home page with setup instructions and feature overview
  - `/dashboard` - Protected dashboard page (requires authentication)
  - `/chat` - AI chat interface (requires OpenAI API key)

## Important Context

This is an **agentic coding boilerplate/starter template** - all existing pages and components are meant to be examples and should be **completely replaced** to build the actual AI-powered application.

### CRITICAL: You MUST Override All Boilerplate Content

**DO NOT keep any boilerplate components, text, or UI elements unless explicitly requested.** This includes:

- **Remove all placeholder/demo content** (setup checklists, welcome messages, boilerplate text)
- **Replace the entire navigation structure** - don't keep the existing site header or nav items
- **Override all page content completely** - don't append to existing pages, replace them entirely
- **Remove or replace all example components** (setup-checklist, starter-prompt-modal, etc.)
- **Replace placeholder routes and pages** with the actual application functionality

### Required Actions:

1. **Start Fresh**: Treat existing components as temporary scaffolding to be removed
2. **Complete Replacement**: Build the new application from scratch using the existing tech stack
3. **No Hybrid Approach**: Don't try to integrate new features alongside existing boilerplate content
4. **Clean Slate**: The final application should have NO trace of the original boilerplate UI or content

The only things to preserve are:

- **All installed libraries and dependencies** (DO NOT uninstall or remove any packages from package.json)
- **Authentication system** (but customize the UI/flow as needed)
- **Database setup and schema** (but modify schema as needed for your use case)
- **Core configuration files** (next.config.ts, tsconfig.json, tailwind.config.ts, etc.)
- **Build and development scripts** (keep all npm/pnpm scripts in package.json)

## Tech Stack

- Next.js 16 with App Router
- TypeScript
- Tailwind CSS
- Better Auth for authentication
- Drizzle ORM + PostgreSQL
- Vercel AI SDK
- shadcn/ui components
- Lucide React icons

## Component Development Guidelines

**Always prioritize shadcn/ui components** when building the application:

1. **First Choice**: Use existing shadcn/ui components from the project
2. **Second Choice**: Install additional shadcn/ui components using `pnpm dlx shadcn@latest add <component-name>`
3. **Last Resort**: Only create custom components or use other libraries if shadcn/ui doesn't provide a suitable option

The project already includes several shadcn/ui components (button, dialog, avatar, etc.) and follows their design system. Always check the [shadcn/ui documentation](https://ui.shadcn.com/docs/components) for available components before implementing alternatives.

## What I Want to Build

Core Concept

The app functions as a standard USD budgeting app but introduces a daily allocation system that dynamically syncs with a user’s real bank account balance.

Users divide their available balance across the 7 days of the week, track spending daily, and automatically reconcile planned vs. actual spending at the end of each day.

Key Features & Requirements
1. Account & Balance Sync

Support secure bank account syncing (e.g., via Plaid or similar).

Pull live or near-real-time USD account balance.

Allow manual balance entry for users who do not want to sync accounts.

2. Initial Setup Flow

User selects a primary checking account (or manual balance).

App pulls current balance.

User allocates that balance across all 7 days of the week.

Allocation can be:

Evenly distributed

Manually customized per day

Configuration is editable at any time.

3. Daily Budget Tracking Logic

Each day has:

Allocated spending amount

Real-time “remaining for today” value

At the end of each day, the app:

Pulls the actual account balance

Compares it against the expected balance for that day

4. Rollover & Savings Rules

If the user spends less than the allocated amount, the leftover funds can:

Roll into the next day

Roll into multiple upcoming days

Move into a savings bucket

Split between rollover and savings

These behaviors must be configurable as:

Manual prompt at day-end

Fully automatic (user-defined rules)

5. Savings Bucket

Separate virtual savings balance

Can receive:

Daily leftovers

Manual transfers

Clearly visible but distinct from daily spending funds

UI / UX Requirements
Primary UI Concept

Calendar-based daily view

Each day tile clearly displays:

Allocated amount

Amount spent

Amount remaining (or over)

Current day should be visually emphasized.

Visual Priorities

“Money left for today” must be immediately visible.

Use color cues:

Green: under budget

Yellow: approaching limit

Red: exceeded daily budget

Minimal cognitive load; no finance jargon.

Navigation

Calendar (weekly default, monthly optional)

Daily detail view

Settings (rules, rollover behavior, savings preferences)

Account & sync status

Notifications & Alerts

Optional alerts when:

User is close to daily limit

User exceeds daily budget

Daily rollover/savings action occurs

End-of-day summary notification (optional)

Platform & Technical Expectations

Single shared codebase if possible (e.g., Flutter, React Native, or similar).

Secure handling of financial data.

Offline-first behavior with sync reconciliation.

Extensible architecture for future features (categories, subscriptions, analytics).

Non-Goals (Explicitly Out of Scope for v1)

Credit cards

Investment tracking

Complex category budgeting

Forecasting beyond the current week

Deliverables Expected from This Agent

High-level system architecture

Data models

Core business logic for daily reconciliation

UI wireframe descriptions (textual is fine)

Suggested tech stack

MVP scope definition

Primary Objective:
Create a budgeting app that answers one question instantly:
“How much money can I safely spend today?”

## Request

Please help me transform this boilerplate into my actual application. **You MUST completely replace all existing boilerplate code** to match my project requirements. The current implementation is just temporary scaffolding that should be entirely removed and replaced.

## Final Reminder: COMPLETE REPLACEMENT REQUIRED

🚨 **IMPORTANT**: Do not preserve any of the existing boilerplate UI, components, or content. The user expects a completely fresh application that implements their requirements from scratch. Any remnants of the original boilerplate (like setup checklists, welcome screens, demo content, or placeholder navigation) indicate incomplete implementation.

**Success Criteria**: The final application should look and function as if it was built from scratch for the specific use case, with no evidence of the original boilerplate template.

## Post-Implementation Documentation

After completing the implementation, you MUST document any new features or significant changes in the `/docs/features/` directory:

1. **Create Feature Documentation**: For each major feature implemented, create a markdown file in `/docs/features/` that explains:

   - What the feature does
   - How it works
   - Key components and files involved
   - Usage examples
   - Any configuration or setup required

2. **Update Existing Documentation**: If you modify existing functionality, update the relevant documentation files to reflect the changes.

3. **Document Design Decisions**: Include any important architectural or design decisions made during implementation.

This documentation helps maintain the project and assists future developers working with the codebase.
