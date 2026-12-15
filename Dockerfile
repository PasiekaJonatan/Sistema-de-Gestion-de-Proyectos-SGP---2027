# Etapa base - usar Debian slim en lugar de Alpine
FROM node:20-slim AS base
RUN apt-get update && apt-get install -y openssl && rm -rf /var/lib/apt/lists/*
WORKDIR /app

# Etapa de dependencias
FROM base AS deps
ENV NODE_TLS_REJECT_UNAUTHORIZED=0
COPY package.json ./
RUN npm config set strict-ssl false && npm install

# Etapa de build
FROM base AS builder
WORKDIR /app
ENV NODE_TLS_REJECT_UNAUTHORIZED=0
ENV NEXT_TELEMETRY_DISABLED=1
ENV NODE_ENV=production
COPY --from=deps /app/node_modules ./node_modules
COPY . .

# Generar cliente Prisma
RUN npx prisma generate

# Compilar seed.ts a JavaScript
RUN npx tsc prisma/seed.ts --outDir prisma --esModuleInterop --skipLibCheck

# Build de la aplicación
RUN npm run build

# Etapa de producción
FROM base AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV NODE_TLS_REJECT_UNAUTHORIZED=0

# Crear usuario no-root
RUN groupadd --system --gid 1001 nodejs
RUN useradd --system --uid 1001 nextjs

# Copiar archivos necesarios
COPY --from=builder /app/public ./public
COPY --from=builder /app/prisma ./prisma

# Copiar node_modules para tener acceso a prisma CLI
COPY --from=builder /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=builder /app/node_modules/@prisma ./node_modules/@prisma
COPY --from=builder /app/node_modules/prisma ./node_modules/prisma

# Configurar permisos para la carpeta .next
RUN mkdir .next
RUN chown nextjs:nodejs .next

# Copiar archivos de build standalone
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

USER nextjs

EXPOSE 3000

ENV PORT=3000
ENV HOSTNAME="0.0.0.0"

# El schema y los datos se gestionan de forma deliberada (no en cada arranque).
# - Cambios de schema:  docker compose exec app npx prisma migrate deploy
# - Seed inicial:       docker compose exec app npx prisma db seed
CMD ["node", "server.js"]
