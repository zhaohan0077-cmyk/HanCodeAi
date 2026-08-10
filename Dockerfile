FROM node:22-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends python3 python3-pip curl tini && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json package-lock.json* requirements.txt ./
RUN npm ci --omit=dev && pip3 install --break-system-packages --no-cache-dir -r requirements.txt
COPY server ./server
COPY workflows ./workflows
COPY public ./public
RUN mkdir -p /app/data /app/workspace/runs && chown -R node:node /app
USER node
ENV HANCODEAI_CONTAINER=true HANCODEAI_HOST=0.0.0.0 HANCODEAI_PORT=3927 HANCODEAI_PYTHON_BIN=python3
EXPOSE 3927
ENTRYPOINT ["/usr/bin/tini","--"]
CMD ["node","server/index.js"]
