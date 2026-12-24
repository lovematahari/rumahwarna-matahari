FROM node:22-slim
WORKDIR /app
COPY package.json server.js ./
COPY docs ./docs
ENV DATA_DIR=/data PORT=3000
VOLUME /data
EXPOSE 3000
CMD ["npm", "start"]
