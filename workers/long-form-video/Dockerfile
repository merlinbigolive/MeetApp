FROM node:22-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg ca-certificates \
  && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY index.mjs ./index.mjs
ENV NODE_ENV=production
USER node
CMD ["node", "index.mjs"]
