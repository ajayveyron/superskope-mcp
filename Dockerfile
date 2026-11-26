FROM node:24-alpine
WORKDIR /app
COPY package.json mcp-server.mjs customer-mcp.mjs superskope.mjs ./
ENV SUPERSKOPE_ORIGIN=https://api.superskope.com
USER node
ENTRYPOINT ["node", "mcp-server.mjs"]
