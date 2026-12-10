# imgshrink

Internal backend microservice for automatically compressing and resizing uploaded office documents and media files. It helps downstream internal portals convert heavy employee photo attachments (e.g., photo profiles, *surat_jalan* attachments, claim documents) into lightweight WebP images on the fly.

![Architecture Placeholder](docs/imgshrink-architecture-placeholder.png)

## Features

- REST API for asynchronous image compression requests
- Automatic conversion of PNG and JPEG uploads to optimized WebP
- Configurable dimension downscaling for high-resolution attachments
- Health check endpoint (`/health`) for internal system monitoring

## Prerequisites

- [Bun](https://bun.sh) v1.4 or higher
- Docker (for deployment)

## Environment Variables

Create a `.env` file or export the following variables in your environment:

```bash
PORT=3000
MAX_WIDTH=1920
STORAGE_DIR=/mnt/corporate_data/imgshrink
```

## Quick Start

1. Install dependencies:
   ```bash
   bun install
   ```

2. Run in development mode:
   ```bash
   bun run dev
   ```

3. Run production build:
   ```bash
   bun run start
   ```

## Docker Deployment

The service is packaged using the official Bun 1.4 image and intended to run behind corporate Nginx proxy.

```bash
docker build -t imgshrink:latest .
docker run -d \
  -p 3000:3000 \
  -v /mnt/corporate_data/imgshrink:/app/storage \
  --name imgshrink imgshrink:latest
```
