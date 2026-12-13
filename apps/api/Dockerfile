FROM node:22-alpine
WORKDIR /app
COPY package.json ./package.json
COPY apps/api/package.json ./apps/api/package.json
COPY apps/mobile/package.json ./apps/mobile/package.json
RUN npm install --workspace @cpat/api
COPY apps/api ./apps/api
RUN npm run build -w @cpat/api
EXPOSE 4000
CMD ["npm","run","start","-w","@cpat/api"]
