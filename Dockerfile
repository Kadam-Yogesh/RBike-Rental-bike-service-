FROM node:24-bookworm-slim AS mobile-build
WORKDIR /build/mobile
COPY mobile/package.json mobile/package-lock.json ./
RUN npm ci
COPY mobile/ ./
ENV EXPO_PUBLIC_API_URL=/ EXPO_PUBLIC_DESIGN_PREVIEW=false
RUN npm run typecheck && npm test && npm run export:web

FROM node:24-bookworm-slim AS runtime
ENV NODE_ENV=production PORT=5000 SERVE_MOBILE_WEB=true
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY backend/ ./backend/
COPY frontend/ ./frontend/
COPY --from=mobile-build /build/mobile/dist ./mobile/dist
RUN mkdir -p /app/uploads && chown -R node:node /app/uploads
USER node
EXPOSE 5000
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s CMD node -e "fetch('http://127.0.0.1:5000/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "backend/server.js"]
