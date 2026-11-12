FROM node:22-alpine

WORKDIR /app
COPY package.json package-lock.json ./
COPY tsconfig.backend.base.json ./
COPY packages ./packages
COPY services ./services
COPY db ./db
COPY scripts ./scripts
RUN npm ci
RUN npm run build:backend

ENV NODE_ENV=production
ARG SERVICE_WORKSPACE
ENV SERVICE_WORKSPACE=$SERVICE_WORKSPACE
USER node
EXPOSE 3000
CMD ["sh", "-c", "npm run start --workspace=\"$SERVICE_WORKSPACE\""]
