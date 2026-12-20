# La Tablée sur le serveur CEEP3 : un seul processus Node (pages du jeu + temps réel WebSocket + /sante).
# Le Caddy du serveur publie le jeu sur https://serveur.tail43c9a7.ts.net/la-tablee/ ;
# le déployeur le reconstruit après chaque fusion sur main.
FROM node:22-alpine
ENV NODE_ENV=production PORT=8080
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund && npm cache clean --force
COPY serveur ./serveur
COPY public ./public
USER node
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s \
  CMD wget -qO- "http://127.0.0.1:${PORT}/sante" > /dev/null || exit 1
CMD ["node", "serveur/index.js"]
