FROM node:22-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends poppler-utils libreoffice-writer libreoffice-calc libreoffice-impress fonts-noto-core fonts-liberation fonts-crosextra-carlito fonts-crosextra-caladea && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY site ./site
COPY build.js ./
COPY server ./server
RUN node build.js && mkdir -p /data && chown node:node /data
USER node
ENV DATA_DIR=/data HOME=/tmp
EXPOSE 8080
CMD ["node","server/server.js"]
