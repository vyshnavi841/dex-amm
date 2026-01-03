FROM node:18-alpine

# Install system dependencies required by Hardhat
RUN apk add --no-cache git python3 make g++

# Set working directory
WORKDIR /app

# Copy dependency files
COPY package*.json ./

# Install dependencies
RUN npm install

# Copy project files
COPY . .

# Compile contracts
RUN npx hardhat compile

# Keep container running for exec commands
CMD ["tail", "-f", "/dev/null"]
