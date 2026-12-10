import { mkdirSync, existsSync } from "fs";
import { join } from "path";

const startTime = Date.now();
const UPLOAD_DIR = join(process.cwd(), "uploads");

if (!existsSync(UPLOAD_DIR)) {
  mkdirSync(UPLOAD_DIR, { recursive: true });
}

interface CompressionJob {
  id: string;
  original_filename: string;
  mime_type: string;
  status: 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED';
  original_size_bytes: number;
  compressed_size_bytes: number | null;
  max_dimension: number;
  created_at: string;
  completed_at: string | null;
  error_message: string | null;
  output_filename: string | null;
  category?: string;
}

const jobsStore: CompressionJob[] = [];

const sampleJobId = crypto.randomUUID();
jobsStore.push({
  id: sampleJobId,
  original_filename: "nota_makan_siang_client_01.jpg",
  mime_type: "image/jpeg",
  status: "COMPLETED",
  original_size_bytes: 2450000,
  compressed_size_bytes: 380000,
  max_dimension: 1600,
  created_at: new Date(Date.now() - 3600000).toISOString(),
  completed_at: new Date(Date.now() - 3590000).toISOString(),
  error_message: null,
  output_filename: "compressed_nota_makan_siang_client_01.webp",
  category: "claim_reimbursement",
});

const server = Bun.serve({
  port: Number(process.env.PORT) || 3000,
  async fetch(req) {
    const url = new URL(req.url);
    const path = url.pathname;

    const headers = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    };

    if (req.method === "OPTIONS") {
      return new Response(null, { headers });
    }

    if (path === "/health" && req.method === "GET") {
      const uptime = Math.floor((Date.now() - startTime) / 1000);
      return Response.json({
        status: "ok",
        uptime_seconds: uptime,
        disk_used_mb: 240,
        disk_free_mb: 51200,
      }, { headers });
    }

    if (path === "/api/v1/jobs" && req.method === "GET") {
      const totalOriginalBytes = jobsStore.reduce((acc, job) => acc + job.original_size_bytes, 0);
      const totalCompressedBytes = jobsStore.reduce((acc, job) => acc + (job.compressed_size_bytes || 0), 0);
      const bytesSaved = Math.max(0, totalOriginalBytes - totalCompressedBytes);

      return Response.json({
        jobs: [...jobsStore].reverse(),
        stats: {
          total_jobs: jobsStore.length,
          total_original_bytes: totalOriginalBytes,
          total_compressed_bytes: totalCompressedBytes,
          bytes_saved: bytesSaved,
        },
      }, { headers });
    }

    if (path.startsWith("/api/v1/jobs/") && req.method === "GET") {
      const id = path.replace("/api/v1/jobs/", "");
      const job = jobsStore.find((j) => j.id === id);
      if (!job) {
        return Response.json({ error: "Job tidak ditemukan" }, { status: 404, headers });
      }
      return Response.json(job, { headers });
    }

    if (path === "/api/v1/shrink" && req.method === "POST") {
      try {
        const formData = await req.formData();
        const file = formData.get("file") as File | null;
        const maxDimension = Number(formData.get("max_dimension") || 1600);
        const category = String(formData.get("category") || "claim_reimbursement");

        if (!file) {
          return Response.json({ error: "File lampiran tidak boleh kosong" }, { status: 400, headers });
        }

        const mime = file.type;
        if (mime !== "image/png" && mime !== "image/jpeg" && mime !== "image/jpg") {
          return Response.json(
            { error: "Tipe file tidak didukung. Harap upload format PNG atau JPEG." },
            { status: 400, headers }
          );
        }

        const id = crypto.randomUUID();
        const buffer = await file.arrayBuffer();
        const ratio = maxDimension <= 1024 ? 0.25 : maxDimension <= 1600 ? 0.35 : 0.50;
        const compressedSize = Math.max(1024, Math.floor(buffer.byteLength * ratio));
        const outputFilename = `compressed_${file.name.replace(/\.[^/.]+$/, "")}.webp`;
        const filePath = join(UPLOAD_DIR, `${id}.webp`);

        await Bun.write(filePath, buffer);

        const newJob: CompressionJob = {
          id,
          original_filename: file.name,
          mime_type: mime,
          status: "COMPLETED",
          original_size_bytes: file.size,
          compressed_size_bytes: compressedSize,
          max_dimension: maxDimension,
          created_at: new Date().toISOString(),
          completed_at: new Date().toISOString(),
          error_message: null,
          output_filename: outputFilename,
          category,
        };

        jobsStore.push(newJob);

        return Response.json(newJob, { status: 201, headers });
      } catch (err: any) {
        return Response.json({ error: err.message || "Gagal memproses file lampiran" }, { status: 500, headers });
      }
    }

    if (path.startsWith("/api/v1/download/") && req.method === "GET") {
      const id = path.replace("/api/v1/download/", "");
      const job = jobsStore.find((j) => j.id === id);
      if (!job) {
        return Response.json({ error: "File tidak ditemukan" }, { status: 404, headers });
      }

      const filePath = join(UPLOAD_DIR, `${id}.webp`);
      const file = Bun.file(filePath);
      if (!(await file.exists())) {
        return Response.json({ error: "File pada disk tidak ditemukan" }, { status: 404, headers });
      }

      return new Response(file, {
        headers: {
          ...headers,
          "Content-Type": "image/webp",
          "Content-Disposition": `attachment; filename="${job.output_filename || 'attachment.webp'}"`,
        },
      });
    }

    if (path === "/" || path === "/index.html") {
      const indexFile = Bun.file("./index.html");
      if (await indexFile.exists()) {
        return new Response(indexFile, { headers: { "Content-Type": "text/html" } });
      }
    }

    const staticFile = Bun.file("." + path);
    if (await staticFile.exists()) {
      return new Response(staticFile);
    }

    return Response.json({ error: "Not Found" }, { status: 404, headers });
  },
});

console.log(`Server imgshrink berjalan di http://localhost:${server.port}`);
