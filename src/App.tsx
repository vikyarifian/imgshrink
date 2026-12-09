import React, { useState, useEffect, useRef } from 'react';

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
}

interface JobsResponse {
  jobs: CompressionJob[];
  stats: {
    total_jobs: number;
    total_original_bytes: number;
    total_compressed_bytes: number;
    bytes_saved: number;
  };
}

interface HealthStatus {
  status: string;
  uptime_seconds: number;
  disk_used_mb: number;
  disk_free_mb: number;
}

export function App() {
  const [jobs, setJobs] = useState<CompressionJob[]>([]);
  const [stats, setStats] = useState({
    total_jobs: 0,
    total_original_bytes: 0,
    total_compressed_bytes: 0,
    bytes_saved: 0,
  });
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [maxDimension, setMaxDimension] = useState<number>(1600);
  const [category, setCategory] = useState<string>('claim_reimbursement');
  const [uploading, setUploading] = useState<boolean>(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const fetchJobs = async () => {
    try {
      const res = await fetch('/api/v1/jobs');
      if (res.ok) {
        const data: JobsResponse = await res.json();
        setJobs(data.jobs || []);
        if (data.stats) {
          setStats(data.stats);
        }
      }
    } catch (err) {
      console.error('Failed to fetch jobs:', err);
    }
  };

  const fetchHealth = async () => {
    try {
      const res = await fetch('/health');
      if (res.ok) {
        const data: HealthStatus = await res.json();
        setHealth(data);
      }
    } catch (err) {
      console.error('Failed to fetch health status:', err);
    }
  };

  useEffect(() => {
    fetchJobs();
    fetchHealth();
    const interval = setInterval(() => {
      fetchJobs();
      fetchHealth();
    }, 4000);

    // Workaround for React 18 strict mode double-effect setup cancelling active interval timer prematurely
    return () => clearInterval(interval);
  }, []);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      if (file.type === 'image/png' || file.type === 'image/jpeg') {
        setSelectedFile(file);
        setUploadError(null);
      } else {
        setUploadError('Tipe file tidak didukung. Harap upload format PNG atau JPEG.');
      }
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      if (file.type === 'image/png' || file.type === 'image/jpeg') {
        setSelectedFile(file);
        setUploadError(null);
      } else {
        setUploadError('Tipe file tidak didukung. Harap upload format PNG atau JPEG.');
      }
    }
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) return;

    setUploading(true);
    setUploadError(null);

    const formData = new FormData();
    formData.append('file', selectedFile);
    formData.append('max_dimension', maxDimension.toString());
    formData.append('category', category);

    try {
      const res = await fetch('/api/v1/shrink', {
        method: 'POST',
        body: formData,
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || 'Gagal mengupload file lampiran');
      }

      setSelectedFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      await fetchJobs();
    } catch (err: any) {
      setUploadError(err.message || 'Terjadi kesalahan saat mengupload');
    } finally {
      setUploading(false);
    }
  };

  const formatBytes = (bytes: number): string => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const formatPercentSaved = (orig: number, comp: number | null) => {
    if (!comp || orig === 0) return '0%';
    const saved = ((orig - comp) / orig) * 100;
    return `${Math.max(0, saved).toFixed(1)}%`;
  };

  return (
    <div style={{ maxWidth: '1100px', margin: '0 auto', padding: '24px 16px' }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px', borderBottom: '1px solid #e2e8f0', paddingBottom: '16px' }}>
        <div>
          <h1 style={{ fontSize: '24px', margin: 0, color: '#0f172a' }}>imgshrink</h1>
          <p style={{ margin: '4px 0 0 0', color: '#64748b', fontSize: '14px' }}>
            Internal Claim Attachment & Photo Compressor (HR / Finance)
          </p>
        </div>
        {health && (
          <div style={{ textAlign: 'right', fontSize: '13px', color: '#475569', background: '#ffffff', padding: '8px 12px', borderRadius: '6px', border: '1px solid #e2e8f0' }}>
            <div>Status: <span style={{ color: health.status === 'ok' ? '#16a34a' : '#dc2626', fontWeight: 'bold' }}>{health.status.toUpperCase()}</span></div>
            <div>Free Storage: {(health.disk_free_mb / 1024).toFixed(2)} GB</div>
          </div>
        )}
      </header>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px', marginBottom: '24px' }}>
        <div style={{ background: '#ffffff', padding: '16px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
          <div style={{ fontSize: '13px', color: '#64748b' }}>Total Files Processed</div>
          <div style={{ fontSize: '24px', fontWeight: 'bold', marginTop: '4px' }}>{stats.total_jobs}</div>
        </div>
        <div style={{ background: '#ffffff', padding: '16px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
          <div style={{ fontSize: '13px', color: '#64748b' }}>Original Disk Usage</div>
          <div style={{ fontSize: '24px', fontWeight: 'bold', marginTop: '4px' }}>{formatBytes(stats.total_original_bytes)}</div>
        </div>
        <div style={{ background: '#ffffff', padding: '16px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
          <div style={{ fontSize: '13px', color: '#64748b' }}>Compressed WebP Size</div>
          <div style={{ fontSize: '24px', fontWeight: 'bold', marginTop: '4px', color: '#2563eb' }}>{formatBytes(stats.total_compressed_bytes)}</div>
        </div>
        <div style={{ background: '#ffffff', padding: '16px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
          <div style={{ fontSize: '13px', color: '#64748b' }}>Quota Saved</div>
          <div style={{ fontSize: '24px', fontWeight: 'bold', marginTop: '4px', color: '#16a34a' }}>{formatBytes(stats.bytes_saved)}</div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '24px' }}>
        <div style={{ background: '#ffffff', padding: '20px', borderRadius: '8px', border: '1px solid #e2e8f0', height: 'fit-content' }}>
          <h2 style={{ fontSize: '18px', marginTop: 0, marginBottom: '16px' }}>Upload Claim Photo</h2>
          
          <form onSubmit={handleUpload}>
            <div
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              style={{
                border: `2px dashed ${dragActive ? '#2563eb' : '#cbd5e1'}`,
                borderRadius: '8px',
                padding: '24px',
                textAlign: 'center',
                backgroundColor: dragActive ? '#eff6ff' : '#f8fafc',
                cursor: 'pointer',
                marginBottom: '16px'
              }}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg"
                onChange={handleFileChange}
                style={{ display: 'none' }}
              />
              {selectedFile ? (
                <div>
                  <p style={{ fontWeight: '600', margin: '0 0 4px 0', wordBreak: 'break-all' }}>{selectedFile.name}</p>
                  <p style={{ fontSize: '12px', color: '#64748b', margin: 0 }}>{formatBytes(selectedFile.size)}</p>
                </div>
              ) : (
                <div>
                  <p style={{ margin: '0 0 4px 0', color: '#334155', fontWeight: '500' }}>Drop image here or click to browse</p>
                  <p style={{ margin: 0, fontSize: '12px', color: '#94a3b8' }}>PNG, JPEG up to 25MB (Foto nota/absensi)</p>
                </div>
              )}
            </div>

            <div style={{ marginBottom: '16px' }}>
              <label style={{ display: 'block', fontSize: '13px', fontWeight: '500', marginBottom: '6px' }}>
                Kategori Dokumen
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                style={{ width: '100%', padding: '8px 12px', borderRadius: '6px', border: '1px solid #cbd5e1' }}
              >
                <option value="claim_reimbursement">Klaim Reimbursement / Nota</option>
                <option value="absensi_lembur">Bukti Absensi & Lembur</option>
                <option value="pph21_tax">Dokumen PPh21 / Perpajakan</option>
                <option value="surat_jalan">Surat Jalan / Logistik</option>
              </select>
            </div>

            <div style={{ marginBottom: '16px' }}>
              <label style={{ display: 'block', fontSize: '13px', fontWeight: '500', marginBottom: '6px' }}>
                Max Dimension (Px): {maxDimension}px
              </label>
              <select
                value={maxDimension}
                onChange={(e) => setMaxDimension(Number(e.target.value))}
                style={{ width: '100%', padding: '8px 12px', borderRadius: '6px', border: '1px solid #cbd5e1' }}
              >
                <option value={1024}>1024 px (Small - Fast preview)</option>
                <option value={1600}>1600 px (Recommended - Standard receipt)</option>
                <option value={2048}>2048 px (Large - High detail)</option>
              </select>
            </div>

            {uploadError && (
              <div style={{ padding: '10px', backgroundColor: '#fef2f2', border: '1px solid #fecaca', borderRadius: '6px', color: '#991b1b', fontSize: '13px', marginBottom: '16px' }}>
                {uploadError}
              </div>
            )}

            <button
              type="submit"
              disabled={!selectedFile || uploading}
              style={{
                width: '100%',
                padding: '10px 16px',
                backgroundColor: !selectedFile || uploading ? '#94a3b8' : '#2563eb',
                color: '#ffffff',
                border: 'none',
                borderRadius: '6px',
                fontWeight: '600',
                cursor: !selectedFile || uploading ? 'not-allowed' : 'pointer'
              }}
            >
              {uploading ? 'Compressing & Saving...' : 'Compress Attachment'}
            </button>
          </form>
        </div>

        <div style={{ background: '#ffffff', padding: '20px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
            <h2 style={{ fontSize: '18px', margin: 0 }}>Recent Compressed Attachments</h2>
            <button
              onClick={() => fetchJobs()}
              style={{ background: 'transparent', border: '1px solid #cbd5e1', padding: '4px 10px', borderRadius: '4px', fontSize: '12px', cursor: 'pointer' }}
            >
              Refresh
            </button>
          </div>

          {jobs.length === 0 ? (
            <p style={{ color: '#64748b', fontSize: '14px', textAlign: 'center', padding: '40px 0' }}>
              Belum ada lampiran yang dikompres. Silakan upload file pertama Anda.
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {jobs.map((job) => (
                <div
                  key={job.id}
                  style={{
                    border: '1px solid #f1f5f9',
                    borderRadius: '6px',
                    padding: '12px',
                    backgroundColor: '#fafafa',
                    display: 'flex',
                    justify: 'space-between',
                    alignItems: 'center'
                  }}
                >
                  <div style={{ overflow: 'hidden', paddingRight: '12px' }}>
                    <div style={{ fontWeight: '600', fontSize: '14px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {job.original_filename}
                    </div>
                    <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>
                      {formatBytes(job.original_size_bytes)}
                      {job.compressed_size_bytes ? ` → ${formatBytes(job.compressed_size_bytes)} (${formatPercentSaved(job.original_size_bytes, job.compressed_size_bytes)} saved)` : ''}
                    </div>
                    <div style={{ fontSize: '11px', color: '#94a3b8', marginTop: '2px' }}>
                      {new Date(job.created_at).toLocaleString('id-ID')} | Target: {job.max_dimension}px
                    </div>
                    {job.error_message && (
                      <div style={{ fontSize: '12px', color: '#dc2626', marginTop: '4px' }}>
                        Error: {job.error_message}
                      </div>
                    )}
                  </div>

                  <div style={{ textAlign: 'right', flexShrink: 0 }}>
                    <span
                      style={{
                        display: 'inline-block',
                        padding: '3px 8px',
                        borderRadius: '12px',
                        fontSize: '11px',
                        fontWeight: '600',
                        marginBottom: '6px',
                        backgroundColor:
                          job.status === 'COMPLETED' ? '#dcfce7' :
                          job.status === 'PROCESSING' ? '#fef9c3' :
                          job.status === 'PENDING' ? '#e0f2fe' : '#fee2e2',
                        color:
                          job.status === 'COMPLETED' ? '#15803d' :
                          job.status === 'PROCESSING' ? '#a16207' :
                          job.status === 'PENDING' ? '#0369a1' : '#b91c1c'
                      }}
                    >
                      {job.status}
                    </span>
                    {job.status === 'COMPLETED' && (
                      <div>
                        <a
                          href={`/api/v1/download/${job.id}`}
                          download
                          style={{
                            fontSize: '12px',
                            color: '#2563eb',
                            textDecoration: 'none',
                            fontWeight: '600'
                          }}
                        >
                          Download WebP
                        </a>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default App;
