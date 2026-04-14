# anEntrypoint Organization — Operational Context

## Organization Overview

**anEntrypoint** builds decentralized communication platforms using Nostr protocol and Ethereum-based authentication. The organization is focused on privacy, censorship-resistance, and open standards.

- **GitHub**: github.com/anEntrypoint
- **Primary Project**: 247420.xyz (Nostr-based chat and voice platform)
- **Live Site**: 247420.xyz
- **License**: The Unlicense (Public Domain)

---

## Project: 247420.xyz

### Mission
Provide a censorship-resistant, decentralized communication platform combining:
- Ethereum wallet-based authentication (SIWE)
- Nostr protocol for event distribution
- WebRTC peer-to-peer voice communication
- Real-time chat across decentralized relays

### Current State (April 14, 2026)

**Feature Complete & Production Ready**
- ✅ Ethereum SIWE authentication
- ✅ Nostr protocol integration (multi-relay)
- ✅ Real-time chat with message persistence via relays
- ✅ WebRTC voice channels (peer-to-peer)
- ✅ User presence tracking
- ✅ File sharing
- ✅ Thread support
- ✅ Invite link system

**Deployment Status**
- Live Site: http://247420.xyz
- Primary Branch: `master`
- Current Dev Branch: `claude/charming-albattani-vmccH`
- Hosting: TBD (manual deployment currently)
- CI/CD: Not configured (manual testing)

### Recent Work (Last 7 Days)
1. **docs: Update README with Nostr platform architecture and features** (08f8274)
   - Comprehensive documentation of features and architecture
   - Tech stack fully documented
   - Development and deployment instructions added

2. **chore: Add .codeinsight to gitignore** (26b60d3)
   - Build artifact exclusion
   - Development environment optimization

### Last 30 Days Progress
- Replaced VDO.Ninja iframe dependency with native WebRTC + Nostr signaling
- Completed Nostr platform integration
- Fixed invite links, server metadata, presence tracking
- Improved UX across all features
- Documented full architecture and tech stack

---

## Technology Stack

### Backend
- Express.js (HTTP server)
- Passport.js + passport-ethereum-siwe (authentication)
- EJS (server-side rendering)
- SQLite + Sequelize (session storage)
- Node.js v14+

### Frontend
- React (UI framework)
- @preact/signals (state management)
- Apollo Client (GraphQL ready)
- WebRTC (peer-to-peer media)
- Nostr protocol client (custom implementation)

### Infrastructure
- Nostr Relays (user-configured, wss://)
- Ethereum RPC (for wallet verification)
- WebSocket (relay connections)

---

## Architecture Patterns

### Authentication Flow
```
User → MetaMask/Wallet → SIWE Signature → Express Verification → Session Established
```

### Message Distribution
```
Client A → Publish to Nostr Relay(s) → Relay(s) → Subscribe (Client B, C, D) → Real-time UI Update
```

### Voice Communication
```
Client A (WebRTC) ⟷ ICE Servers (NAT Traversal) ⟷ Client B (WebRTC)
Signaling: Nostr Presence Events (discovery and negotiation)
```

### Presence System
```
Client → Publish Presence Event → Relay(s) → Subscribers see Status Updates
(Online/Offline/AFK states)
```

---

## Development Workflow

### Local Development
```bash
git clone https://github.com/anEntrypoint/247420.xyz.git
cd 247420.xyz
npm install
npm start
```

Runs on http://localhost:3000

### Branch Strategy
- `master` — Production-ready code
- Feature branches — Development work (e.g., `claude/charming-albattani-vmccH`)
- No automated CI/CD currently

### Testing & Validation
- Manual testing via browser
- WebRTC tested in Chrome, Firefox, Safari
- Nostr relay connectivity tested with multiple relays
- Ethereum SIWE tested with MetaMask, Rainbow, other wallets

---

## Deployment & Live Site Status

### Current Status
- Live at: 247420.xyz
- Manually deployed (no automated CI/CD)
- No health checks or monitoring configured
- Database: SQLite (local storage)

### Next Steps for Production
1. **CI/CD Pipeline** — GitHub Actions for automated testing and deployment
2. **Database Migration** — Move from SQLite to PostgreSQL for horizontal scaling
3. **Monitoring** — Health checks, error tracking (Sentry), performance monitoring
4. **Load Balancing** — Multi-instance deployment with session sharing
5. **SSL/TLS** — Full HTTPS with certificate management
6. **Backup Strategy** — Regular backups of SQLite (or PostgreSQL)

---

## Known Constraints & Limitations

### Current Limitations
- SQLite not suitable for high-concurrency production scenarios
- No authentication token rotation (session-based only)
- Voice quality depends on ISP and NAT configuration
- Nostr relay selection is manual (no dynamic discovery)
- No rate limiting on API endpoints
- No abuse detection or spam filtering

### Dependencies on External Services
- Nostr Relays (user-configured, multiple options available)
- Ethereum RPC providers (for SIWE signature verification)
- Browser WebRTC support (ICE servers for NAT traversal)

---

## Code Organization

```
247420.xyz/
├── app.js                      # Express app configuration
├── bin/www                     # Server entry point
├── routes/
│   ├── index.js               # Main HTTP routes
│   ├── auth.js                # Ethereum SIWE routes
│   └── schwepe.js             # Dynamic template routes
├── views/                      # EJS templates (server-rendered)
├── public/docs/js/            # Frontend modules
│   ├── nostr-*.js             # Nostr protocol implementation
│   ├── ui-*.js                # UI components (chat, voice, channels)
│   └── *.js                   # Utilities (files, audio, etc)
├── web/                        # React app (alternative frontend)
├── var/db/                     # SQLite database files
├── README.md                   # User documentation
├── CLAUDE.md                   # Development reference
└── package.json               # Dependencies
```

### Key Modules

**Nostr Client** (`public/docs/js/`)
- `nostr-network.js` — Relay connection and subscription management
- `nostr-auth.js` — Nostr key generation and signing
- `nostr-channels.js` — Channel metadata and discovery
- `nostr-chat.js` — Message publishing and fetching
- `nostr-presence.js` — User status management
- `nostr-voice.js` — WebRTC room management
- `nostr-servers.js` — Relay configuration

**UI Components** (`public/docs/js/`)
- `ui-*.js` — React/Preact components for channels, chat, voice
- `files.js` — File upload/download functionality
- `audio.js` — Audio capture and playback
- `ptt.js` — Push-to-talk implementation

---

## Observability & Debugging

### Current State
- Console logging in browser
- Git history for change tracking
- Manual testing workflow

### Recommended Improvements
- Add `window.__debug` registry for client-side state inspection
- Structured server logging with subsystem tags
- Health check endpoint (`/healthz`)
- Metrics endpoint for monitoring
- Error tracking integration

---

## Contributing

**anEntrypoint** welcomes contributions focused on:
- Nostr protocol improvements
- WebRTC reliability and quality
- Ethereum authentication enhancements
- User experience and UI/UX
- Documentation and examples
- Performance optimization
- Security audits and hardening

**Branch Convention**: Feature branches should be named descriptively (e.g., `feature/voice-quality`, `fix/relay-discovery`)

---

## Resource Links

- **Repository**: https://github.com/anEntrypoint/247420.xyz
- **Organization**: https://github.com/anEntrypoint
- **Live Site**: https://247420.xyz
- **Nostr Protocol**: https://nostr.com
- **SIWE Spec**: https://eips.ethereum.org/EIPS/eip-4361
- **WebRTC Basics**: https://developer.mozilla.org/en-US/docs/Web/API/WebRTC_API

---

## Session Context

This reference was created during development work on the anEntrypoint organization. 
- **Date**: 2026-04-14
- **Focus**: Repository audit, progress documentation, and exposition updates
- **Scope**: anEntrypoint/247420.xyz project overview and status

---

**Last Updated**: 2026-04-14 | **Status**: Active Development
