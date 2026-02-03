# MCP Gateway Backend

A production-grade backend for MCP (Model Context Protocol) Gateway & Governance.

## Features

- **Multi-tenant Architecture**: Full tenant isolation with RBAC (Owner/Admin/Operator/Viewer)
- **MCP Connections**: Manage connections to MCP servers with tool/resource discovery
- **Policy Engine**: Flexible ALLOW/DENY/REQUIRE_APPROVAL rules with glob pattern matching
- **Approval Workflow**: Multi-approver workflow for sensitive operations
- **Audit Logging**: Complete audit trail with correlation IDs
- **Redaction**: Automatic PII redaction (emails, phones, credit cards, etc.)
- **Rate Limiting**: Redis-based per-tenant and per-API-key rate limits
- **Demo Mode**: Built-in demo MCP server for offline testing

## Tech Stack

- **Framework**: NestJS + TypeScript
- **Database**: PostgreSQL + TypeORM
- **Cache/Queue**: Redis + BullMQ
- **Auth**: JWT (HttpOnly cookies) + API Keys
- **Docs**: Swagger/OpenAPI

## Quick Start

### Prerequisites

- Node.js 18+
- Docker & Docker Compose (or PostgreSQL + Redis)

### Setup

1. **Clone and install dependencies**
```bash
cd mcp-gateway-backend
npm install
```

2. **Start infrastructure**
```bash
docker-compose up -d postgres redis
```

3. **Configure environment**
```bash
cp .env.example .env
# Edit .env if needed
```

4. **Run migrations**
```bash
npm run typeorm migration:run -- -d src/config/data-source.ts
```

5. **Seed demo data**
```bash
npm run seed
```

6. **Start the server**
```bash
npm run start:dev
```

The API will be available at http://localhost:3301

## Demo Flow

### 1. Access Swagger UI
Open http://localhost:3301/api in your browser.

### 2. Login
```bash
curl -X POST http://localhost:3301/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email": "operator@demo.local", "password": "Demo1234!"}' \
  -c cookies.txt
```

### 3. List Connections
```bash
curl http://localhost:3301/connections -b cookies.txt
```

### 4. Discover Tools
```bash
curl -X POST http://localhost:3301/connections/{connectionId}/discover -b cookies.txt
```

### 5. Invoke a Safe Tool
```bash
curl -X POST http://localhost:3301/invoke \
  -H "Content-Type: application/json" \
  -d '{"connectionId": "{id}", "toolName": "demo.searchDocs", "inputJson": {"query": "authentication"}}' \
  -b cookies.txt
```

### 6. Try a Sensitive Tool (Requires Approval)
```bash
curl -X POST http://localhost:3301/invoke \
  -H "Content-Type: application/json" \
  -d '{"connectionId": "{id}", "toolName": "demo.createTicket", "inputJson": {"title": "Test", "description": "Test ticket"}}' \
  -b cookies.txt
```

This will return `WAITING_APPROVAL` with an `approvalRequestId`.

### 7. Approve the Request (as Admin)
```bash
# Login as admin first
curl -X POST http://localhost:3301/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email": "admin@demo.local", "password": "Demo1234!"}' \
  -c admin-cookies.txt

# Approve
curl -X POST http://localhost:3301/approvals/{approvalRequestId}/approve \
  -H "Content-Type: application/json" \
  -d '{"reason": "Approved for testing"}' \
  -b admin-cookies.txt
```

### 8. Check Audit Logs
```bash
curl http://localhost:3301/audit -b admin-cookies.txt
```

### 9. Simulate Policy Evaluation
```bash
curl -X POST http://localhost:3301/policies/simulate \
  -H "Content-Type: application/json" \
  -d '{
    "actorType": "USER",
    "actorId": "{userId}",
    "actorRole": "VIEWER",
    "connectionId": "{connectionId}",
    "toolName": "demo.searchDocs"
  }' \
  -b cookies.txt
```

## Demo Credentials

| Role | Email | Password |
|------|-------|----------|
| Owner | owner@demo.local | Demo1234! |
| Admin | admin@demo.local | Demo1234! |
| Operator | operator@demo.local | Demo1234! |
| Viewer | viewer@demo.local | Demo1234! |

## API Endpoints

### Authentication
- `POST /auth/login` - Login with email/password
- `POST /auth/logout` - Logout (clears cookie)
- `GET /auth/me` - Get current user profile

### Tenants & Users
- `GET /tenants` - List accessible tenants
- `GET /users` - List users in tenant
- `PATCH /memberships/:id` - Update user role

### Projects & API Keys
- `GET/POST /projects` - List/create projects
- `GET/POST /projects/:id/api-keys` - Manage API keys
- `DELETE /api-keys/:id` - Revoke API key

### Connections
- `GET/POST /connections` - List/create connections
- `GET/PUT /connections/:id` - Get/update connection
- `POST /connections/:id/discover` - Discover tools/resources
- `GET /connections/:id/tools` - List tools
- `GET /connections/:id/resources` - List resources

### Tools & Invocation
- `GET /tools` - List all tools
- `GET /resources` - List all resources
- `POST /invoke` - Invoke a tool

### Policies
- `GET/POST /policies` - List/create policies
- `GET/POST /policies/:id/rules` - Manage rules
- `POST /policies/simulate` - Simulate evaluation

### Approvals
- `GET /approvals` - List approval requests
- `POST /approvals/:id/approve` - Approve
- `POST /approvals/:id/reject` - Reject

### Audit
- `GET /audit` - Query audit logs

## Policy Engine

Policies are evaluated with the following precedence:
1. **DENY** - Always takes precedence
2. **REQUIRE_APPROVAL** - Triggers approval workflow
3. **ALLOW** - Permits the action

Rules support:
- Glob patterns for tool names (`demo.*`, `*.sensitive`)
- Resource URI prefix matching
- Role-based filtering
- Environment restrictions
- Rate limiting

## Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `PORT` | Server port | 3301 |
| `FRONTEND_URL` | CORS origin | http://localhost:3300 |
| `DATABASE_HOST` | PostgreSQL host | localhost |
| `DATABASE_PORT` | PostgreSQL port | 5432 |
| `DATABASE_USERNAME` | DB username | mcpgateway |
| `DATABASE_PASSWORD` | DB password | mcpgateway_secret |
| `DATABASE_NAME` | DB name | mcpgateway |
| `REDIS_HOST` | Redis host | localhost |
| `REDIS_PORT` | Redis port | 6379 |
| `JWT_SECRET` | JWT signing key | (change in prod!) |
| `JWT_EXPIRATION` | Token expiry | 24h |
| `ENCRYPTION_KEY` | AES-256 key (hex) | (change in prod!) |

## Running Tests

```bash
# Unit tests
npm run test

# E2E tests
npm run test:e2e

# Coverage
npm run test:cov
```

## Development

```bash
# Watch mode
npm run start:dev

# Debug mode
npm run start:debug

# Build
npm run build

# Production
npm run start:prod
```

## Docker

```bash
# Start all services
docker-compose up -d

# View logs
docker-compose logs -f backend

# Stop
docker-compose down
```

## Architecture

```
src/
├── adapters/           # MCP server adapters
│   ├── demo-local/     # In-process demo server
│   └── http-jsonrpc/   # Remote JSON-RPC (skeleton)
├── common/             # Shared utilities
│   ├── decorators/     # @CurrentUser, @Roles, etc.
│   ├── guards/         # Auth guards
│   └── types/          # Enums, interfaces
├── config/             # App configuration
├── database/           # Migrations, seeds
├── entities/           # TypeORM entities
├── jobs/               # Background jobs
└── modules/            # Feature modules
    ├── auth/
    ├── policies/       # Policy engine
    ├── tools/          # Tool invocation
    ├── approvals/
    ├── audit/
    └── ...
```

## License

MIT
