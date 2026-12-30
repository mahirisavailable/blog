FROM node:22-bookworm-slim AS base
RUN apt-get update && apt-get install -y --no-install-recommends \
    texlive-xetex texlive-latex-recommended texlive-latex-extra texlive-science \
    texlive-fonts-recommended texlive-lang-other fonts-noto-core fonts-lohit-beng-bengali \
    pandoc ca-certificates && rm -rf /var/lib/apt/lists/*
RUN useradd --create-home --shell /bin/bash worker
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev && npm install --no-save tsx
COPY tsconfig.json ./
COPY src/lib ./src/lib
COPY src/types ./src/types
COPY worker ./worker
RUN mkdir -p /app/worker/.tmp && chown -R worker:worker /app
USER worker
ENV NODE_ENV=production WORKER_TEX_ENGINE=xelatex WORKER_PORT=8787
EXPOSE 8787
CMD ["npx", "tsx", "worker/processor/index.ts"]
