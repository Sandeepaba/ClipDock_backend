FROM node:20-slim
RUN apt-get update && apt-get install -y --no-install-recommends python3 ffmpeg curl ca-certificates unzip \
 && curl -fsSL https://deno.land/install.sh -o /tmp/deno-install.sh \
 && DENO_INSTALL=/usr/local sh /tmp/deno-install.sh \
 && rm /tmp/deno-install.sh \
 && curl -fL https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp -o /usr/local/bin/yt-dlp \
 && chmod a+rx /usr/local/bin/yt-dlp \
 && deno --version \
 && yt-dlp --version \
 && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package*.json ./
RUN npm install --omit=dev
COPY . .
EXPOSE 5000
CMD ["node", "server.js"]
