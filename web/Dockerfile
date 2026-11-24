# Two stages: Node builds the frontend into plain files, then only those files go to Caddy.
# The final image has no Node and no node_modules — just Caddy and dist/.

# --- stage 1: build ---
FROM node:26-slim AS build
WORKDIR /web
RUN npm install --global pnpm@12.15.0
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile   # exact versions from the lock file
COPY . .
RUN pnpm build                       # -> /web/dist

# --- stage 2: serve ---
FROM caddy:2
COPY Caddyfile /etc/caddy/Caddyfile
COPY --from=build /web/dist /srv
