# PostgreSQL Backup API Docker Image
FROM postgres:17-alpine

# Install Node.js and essential tools
RUN apk add --no-cache \
    nodejs \
    npm \
    curl \
    gzip \
    bash \
    && npm install -g pnpm typescript \
    && rm -rf /var/cache/apk/*

# Set working directory
WORKDIR /app

# Install pnpm and TypeScript
RUN npm install -g pnpm typescript

# Copy package files
COPY package*.json pnpm-lock.yaml ./

# Install all dependencies (including devDependencies for build)
RUN pnpm install --frozen-lockfile

# Copy source code
COPY src/ ./src/
COPY tsconfig.json ./

# Build the application
RUN pnpm run build

# Remove devDependencies to reduce image size
RUN pnpm prune --prod

# Create backup directory (postgres user should have access)
RUN mkdir -p /backups && chown -R postgres:postgres /backups

# Switch to postgres user (already exists in postgres image)
USER postgres

# Expose port
EXPOSE 3000

# Health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD curl -f http://localhost:3000/api/health || exit 1

# Start the application
CMD ["pnpm", "start"]
