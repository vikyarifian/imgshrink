import React, { useState, useRef } from 'react';
import { uploadImageForCompression, CompressionJob } from '../api/client';

interface ImageUploaderProps {
  onUploadSuccess?: (job: CompressionJob) => void;
}

export const ImageUploader: React.FC<ImageUploaderProps> = ({ onUploadSuccess }) => {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [maxDimension, setMaxDimension] = useState<number>(1600);
  const [category, setCategory] = useState<string>('claim_reimbursement');
  const [uploading, setUploading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const validateAndSetFile = (file: File) => {
    if (file.type === 'image/png' || file.type === 'image/jpeg') {
      setSelectedFile(file);
      setError(null);
    } else {
      setError('Tipe file tidak didukung. Harap upload format PNG atau JPEG.');
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      validateAndSetFile(e.target.files[0]);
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
      validateAndSetFile(e.dataTransfer.files[0]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) return;

    setUploading(true);
    setError(null);

    try {
      const job = await uploadImageForCompression(selectedFile, maxDimension, category);
      setSelectedFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      if (onUploadSuccess) {
        onUploadSuccess(job);
      }
    } catch (err: any) {
      setError(err.message || 'Gagal mengunggah file lampiran');
    } finally {
      setUploading(false);
    }
  };

  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  return (
    <div style={{ background: '#ffffff', padding: '20px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
      <h2 style={{ fontSize: '18px', marginTop: 0, marginBottom: '16px' }}>Upload Claim Photo</h2>

      <form onSubmit={handleSubmit}>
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
            marginBottom: '16px',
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
              <p style={{ fontSize: '12px', color: '#64748b', margin: 0 }}>{formatFileSize(selectedFile.size)}</p>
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

        {error && (
          <div style={{ padding: '10px', backgroundColor: '#fef2f2', border: '1px solid #fecaca', borderRadius: '6px', color: '#991b1b', fontSize: '13px', marginBottom: '16px' }}>
            {error}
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
            cursor: !selectedFile || uploading ? 'not-allowed' : 'pointer',
          }}
        >
          {uploading ? 'Compressing & Saving...' : 'Compress Attachment'}
        </button>
      </form>
    </div>
  );
};

export default ImageUploader;
