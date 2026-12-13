FROM node:22-slim

# which app to build, e.g. gateway or services/auth
ARG APP

WORKDIR /app
COPY package*.json ./
RUN npm install --omit=dev

COPY ${APP}/package*.json ./${APP}/
RUN cd ${APP} && npm install --omit=dev

COPY shared ./shared
COPY ${APP} ./${APP}

WORKDIR /app/${APP}
CMD ["node", "index.js"]
