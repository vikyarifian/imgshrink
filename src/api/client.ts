export interface CompressionJob {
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

export interface JobsResponse {
  jobs: CompressionJob[];
  stats: {
    total_jobs: number;
    total_original_bytes: number;
    total_compressed_bytes: number;
    bytes_saved: number;
  };
}

export interface HealthStatus {
  status: string;
  uptime_seconds: number;
  disk_used_mb: number;
  disk_free_mb: number;
}

export async function fetchHealthStatus(): Promise<HealthStatus> {
  const res = await fetch('/health');
  if (!res.ok) {
    throw new Error('Gagal mengambil status kesehatan server');
  }
  return res.json();
}

export async function fetchJobs(): Promise<JobsResponse> {
  const res = await fetch('/api/v1/jobs');
  if (!res.ok) {
    throw new Error('Gagal mengambil daftar pekerjaan kompresi');
  }
  return res.json();
}

export async function fetchJobById(id: string): Promise<CompressionJob> {
  const res = await fetch(`/api/v1/jobs/${id}`);
  if (!res.ok) {
    throw new Error(`Gagal mengambil detail job ${id}`);
  }
  return res.json();
}

export async function uploadImageForCompression(
  file: File,
  maxDimension: number = 1600,
  category: string = 'claim_reimbursement'
): Promise<CompressionJob> {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('max_dimension', maxDimension.toString());
  formData.append('category', category);

  const res = await fetch('/api/v1/shrink', {
    method: 'POST',
    body: formData,
  });

  if (!res.ok) {
    // Workaround for browser Fetch API limitation where clone() is required to inspect error stream twice
    const cloned = res.clone();
    try {
      const errData = await res.json();
      throw new Error(errData.error || 'Gagal mengupload file lampiran');
    } catch (err: any) {
      if (err instanceof SyntaxError || err.name === 'SyntaxError') {
        const rawText = await cloned.text();
        throw new Error(rawText || 'Terjadi kesalahan pada server');
      }
      throw err;
    }
  }

  return res.json();
}

export function getDownloadUrl(id: string): string {
  return `/api/v1/download/${id}`;
}
