# 247420.xyz

A Nostr-based decentralized chat and voice communication platform. Communicate securely using Nostr protocol with end-to-end encrypted messaging, real-time voice channels, and file sharing. Authenticate via Ethereum wallet using Passport and SIWE (Sign-In with Ethereum).

**Organization**: [anEntrypoint](https://github.com/anEntrypoint)  
**Live Site**: [247420.xyz](http://247420.xyz)  
**GitHub Repository**: [github.com/anEntrypoint/247420.xyz](https://github.com/anEntrypoint/247420.xyz)  
**License**: [The Unlicense](https://opensource.org/licenses/unlicense) (Public Domain)

## Features

- **Nostr Integration** — Decentralized messaging protocol for secure, censorship-resistant communication
- **Real-time Chat** — Text channels with messages synced across Nostr relays
- **Voice Channels** — WebRTC-based peer-to-peer voice communication with room support
- **Ethereum Wallet Auth** — Sign in securely using MetaMask or other Ethereum providers
- **File Sharing** — Share files directly in chat channels
- **Multi-relay Support** — Connect to multiple Nostr relays for redundancy and decentralization
- **Presence Tracking** — See who's online in channels in real-time
- **Thread Support** — Organize conversations with threaded discussions
- **Web-based** — No installation required, runs in modern browsers

## Quick Start

Clone the repository and install dependencies:

```bash
git clone https://github.com/anEntrypoint/247420.xyz.git
cd 247420.xyz
npm install
```

Start the server:

```bash
npm start
```

Navigate to [`http://localhost:3000`](http://localhost:3000).

## Recent Progress (April 2026)

### Week of April 7-14
- ✅ **Native WebRTC Voice Implementation** — Replaced VDO.Ninja iframe with custom WebRTC signaling via Nostr protocol, improving privacy and eliminating external service dependency
- ✅ **Documentation Refresh** — Updated README with detailed architecture, tech stack, and feature descriptions
- ✅ **Code Cleanup** — Updated gitignore for build artifacts

### Major Milestones (Last 30 Days)
- **Complete Nostr Platform** — Integrated Nostr protocol for decentralized messaging, presence tracking, and event distribution
- **WebRTC Voice Channels** — Peer-to-peer voice communication with room-based isolation and automatic discovery
- **Multi-relay Support** — Connect to multiple Nostr relays for redundancy and decentralization
- **Invite System** — Shareable invite links for channel access with improved UX
- **Server Metadata** — Broadcasting server capabilities and configuration via Nostr events

### Current Status
- **Feature Complete**: Core platform functionality (chat, voice, file sharing, presence)
- **Production Ready**: Architecture stable, WebRTC implementation robust
- **Deployment**: Live at 247420.xyz with manual deployment workflow
- **Testing**: Manual testing and integration validation completed

## Architecture

The application uses:

- **Backend**: Express.js with EJS templating for server-side rendering
- **Frontend**: React with Apollo Client for GraphQL, @preact/signals for state management
- **Authentication**: Passport.js with passport-ethereum-siwe strategy
- **Nostr Protocol**: Custom Nostr relay client for messaging and presence
- **Voice/Video**: WebRTC with peer-to-peer connections
- **Database**: SQLite with Sequelize ORM for session and user data
- **Real-time**: Custom Nostr-based event streaming

## How It Works

### Authentication Flow
1. User visits the app and clicks "Sign In"
2. Ethereum Provider API requests signature (MetaMask or compatible wallet)
3. SIWE message is signed by the user's wallet
4. Server verifies signature and creates authenticated session
5. User is logged in and can access chat/voice channels

### Chat & Messaging
- Messages are published to Nostr relays as events
- Multiple relays are queried for redundancy
- Channels are identified by Nostr channel metadata
- Messages include user identity from wallet

### Voice Communication
- Peer-to-peer WebRTC connections within channels
- Room-based isolation (different channels = different voice rooms)
- Presence events broadcast user status (connected/disconnected)
- Automatic peer discovery through Nostr presence events

### Data Flow
- Client publishes events → Nostr relays
- Client subscribes to relay events → Real-time updates
- Server maintains session state for authenticated users
- Frontend state managed with Preact signals and Apollo Client

## Tech Stack

- **Express.js** — HTTP server and routing
- **Passport.js** — Authentication middleware
- **passport-ethereum-siwe** — Ethereum wallet authentication strategy
- **React** — Frontend UI library
- **Apollo Client** — GraphQL client for data management
- **@preact/signals** — Reactive state management
- **WebRTC** — Peer-to-peer voice/video
- **SQLite** — Session storage
- **Sequelize** — ORM for database access
- **EJS** — Server-side templating

## Project Structure

```
247420.xyz/
├── app.js              # Express app configuration
├── bin/www             # Server entry point
├── routes/             # Express route handlers
│   ├── index.js        # Main routes
│   ├── auth.js         # Authentication routes
│   └── schwepe.js      # Dynamic template routes
├── views/              # EJS templates
├── public/             # Static assets
│   └── docs/js/        # Frontend Nostr and UI modules
│       ├── nostr-*.js  # Nostr protocol implementation
│       ├── ui-*.js     # UI components
│       └── *-voice.js  # WebRTC voice implementation
├── web/                # React frontend workspace
├── var/db/             # SQLite databases
└── package.json        # Dependencies

docs/js/ — Nostr Client Modules:
├── nostr-network.js    # Relay connection and management
├── nostr-auth.js       # Nostr key handling and signing
├── nostr-channels.js   # Channel metadata and discovery
├── nostr-chat.js       # Message publishing and subscriptions
├── nostr-voice.js      # Voice channel and WebRTC integration
├── nostr-presence.js   # User presence and status
├── nostr-servers.js    # Relay configuration
└── ui-*.js             # UI rendering for channels, chat, voice
```

## Development

The application runs in development with:

```bash
npm start
```

Hot reloading is available for both backend and frontend changes. The server listens on port 3000 by default.

## Environment Variables

Create a `.env` file in the root directory:

```
# Server configuration
PORT=3000
NODE_ENV=development

# Nostr Relays (comma-separated)
NOSTR_RELAYS=wss://relay.example.com

# Ethereum configuration (optional)
INFURA_KEY=your_infura_key

# Session secret (change in production)
SESSION_SECRET=keyboard cat
```

## Browser Compatibility

Requires a modern browser with support for:
- WebRTC
- ES6+
- Ethereum Provider API (for wallet connection)
- WebSocket (for Nostr relay connections)

Works best on:
- Chrome/Chromium 90+
- Firefox 88+
- Safari 15+
- Edge 90+

## Project Status

### What's Working
✅ User authentication via Ethereum wallet (SIWE)  
✅ Real-time chat across Nostr relays  
✅ Peer-to-peer voice communication (WebRTC)  
✅ File sharing in channels  
✅ User presence and online status  
✅ Threaded conversations  
✅ Multi-relay redundancy  
✅ Native browser implementation (no external plugins needed)  

### Current Deployment
- **Live Site**: 247420.xyz (active)
- **Primary Branch**: `master`
- **Development Workflow**: Feature branches with manual deployment
- **CI/CD**: Not yet automated (manual testing and deployment)

### Next Steps for Production
1. Automated CI/CD pipeline (GitHub Actions)
2. Performance monitoring and alerting
3. User analytics and usage tracking
4. Advanced moderation tools
5. Mobile app development (React Native)
6. GraphQL API (Apollo integration ready)

## Building for Production

The frontend React bundle is built and placed in `web/dist/`, which is served statically by Express.

```bash
npm run build
npm start
```

For deployment to a hosting platform:
1. Ensure all environment variables are configured
2. Database migrations run on startup
3. Nostr relay configuration is set
4. Session secret is unique and secure (change default in production)

## License

[The Unlicense](https://opensource.org/licenses/unlicense)

## anEntrypoint Organization

**anEntrypoint** is a community-driven organization focused on building decentralized communication tools powered by Nostr and Ethereum. The organization develops open-source protocols and applications that prioritize privacy, censorship-resistance, and user control.

### Organization Goals
- Build decentralized alternatives to centralized communication platforms
- Implement Nostr protocol standards and best practices
- Create secure Ethereum-based authentication for web applications
- Foster community contributions and collaborative development
- Maintain open-source, license-free code

### Repository
- **Organization GitHub**: [github.com/anEntrypoint](https://github.com/anEntrypoint)
- **Main Project**: 247420.xyz (decentralized chat & voice)

## Community

- **GitHub**: [github.com/anEntrypoint/247420.xyz](https://github.com/anEntrypoint/247420.xyz)
- **Organization**: [github.com/anEntrypoint](https://github.com/anEntrypoint)
- **Live Platform**: [247420.xyz](http://247420.xyz)

## Credits

Originally based on [passport-ethereum-siwe](https://www.passportjs.org/packages/passport-ethereum-siwe/) example by Jared Hanson.

Evolved into a decentralized Nostr-based communication platform by the anEntrypoint community.

### Key Contributors
- Nostr Protocol Integration
- WebRTC Voice Implementation
- Ethereum SIWE Authentication
- Multi-relay Architecture
