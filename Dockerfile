FROM mcr.microsoft.com/playwright:v1.59.1-noble

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .

# Browsers are pre-installed in the base image.
# Pin the Playwright npm package version to match the image tag.
