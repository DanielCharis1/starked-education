# StarkEd Platform Dockerfile
FROM node:18-alpine AS base

# Install dependencies for building Rust contracts
RUN apk add --no-cache \
    build-base \
    pkgconfig \
    openssl-dev \
    musl-dev \
    libpq-dev \
    postgresql-client

# Install Rust
RUN curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh -s -- -y
ENV PATH="/root/.cargo/bin:${PATH}"

WORKDIR /app

# Copy package files
COPY package*.json ./
COPY frontend/package*.json ./frontend/
COPY backend/package*.json ./backend/
COPY contracts/Cargo.toml ./contracts/

# Install Node.js dependencies
RUN npm ci --only=production

# Build smart contracts
WORKDIR /app/contracts
COPY contracts/src ./src
RUN cargo build --release

# Build backend
WORKDIR /app/backend
COPY backend/ ./
RUN npm ci --only=production && npm run build

# Build frontend
WORKDIR /app/frontend
COPY frontend/ ./
RUN npm ci --only=production && npm run build

# Production stage
FROM node:18-alpine AS production

RUN apk add --no-cache \
    libpq \
    postgresql-client \
    curl

WORKDIR /app

# Copy built applications
COPY --from=base /app/backend/dist ./backend/dist
COPY --from=base /app/backend/node_modules ./backend/node_modules
COPY --from=base /app/backend/package.json ./backend/
COPY --from=base /app/frontend/.next ./frontend/.next
COPY --from=base /app/frontend/node_modules ./frontend/node_modules
COPY --from=base /app/frontend/package.json ./frontend/
COPY --from=base /app/frontend/public ./frontend/public
COPY --from=base /app/contracts/target/release ./contracts/target/release

# Copy scripts and configuration
COPY docker-entrypoint.sh ./docker-entrypoint.sh
RUN chmod +x docker-entrypoint.sh

# Expose ports
EXPOSE 3000 3001

# Health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
    CMD curl -f http://localhost:3001/api/health || exit 1

ENTRYPOINT ["./docker-entrypoint.sh"]
CMD ["npm", "run", "start:prod"]
