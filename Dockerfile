# Use Node 20 alpine as base image for a lightweight container
FROM node:20-alpine

# Set working directory
WORKDIR /usr/src/app

# Copy dependency definition files
COPY package*.json ./

# Install packages
RUN npm ci

# Copy all source files and frontend assets
COPY . .

# Build the TypeScript code and copy static public assets to dist
RUN npm run build

# Set environment variables
ENV NODE_ENV=production
ENV PORT=8080

# Expose the application port
EXPOSE 8080

# Start command
CMD ["npm", "run", "start"]
