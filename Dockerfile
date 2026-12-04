FROM node:22-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
RUN npm run build

FROM node:22-alpine
ENV NODE_ENV=production PORT=3001 NOVNC_URL=/novnc/vnc.html
RUN apk add --no-cache qemu-system-x86 qemu-img novnc websockify socat bash
WORKDIR /app
COPY package*.json ./
RUN npm install --omit=dev && npm cache clean --force
COPY --from=build /app/server.mjs ./server.mjs
COPY --from=build /app/dist ./dist
COPY qemu ./qemu
RUN mkdir -p /app/data /app/images
USER node
EXPOSE 3001 6080 5900
CMD ["sh", "-c", "websockify --web=/usr/share/novnc 6080 localhost:5900 & bash qemu/start.sh & npm start"]
