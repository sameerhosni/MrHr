FROM node:20-alpine

WORKDIR /app

RUN corepack enable

COPY .npmrc package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/package.json
COPY packages/shared/package.json packages/shared/package.json

RUN pnpm install --frozen-lockfile

COPY apps/api apps/api
COPY packages/shared packages/shared
COPY tsconfig.base.json tsconfig.base.json

EXPOSE 4000

CMD ["pnpm", "--filter", "@availo/api", "exec", "tsx", "src/index.ts"]
