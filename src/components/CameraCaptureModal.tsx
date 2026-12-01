import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, RefreshCw, SwitchCamera, Upload, X, AlertCircle } from 'lucide-react';
import { loadImageFileToCanvas } from '../utils/cutout';

interface CameraCaptureModalProps {
  onCapture: (canvas: HTMLCanvasElement) => void;
  onClose: () => void;
}

function playShutterSound(): void {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(680, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(160, ctx.currentTime + 0.06);
    gain.gain.setValueAtTime(0.14, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.07);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.08);
    setTimeout(() => void ctx.close(), 180);
  } catch {
    // Ignore audio errors if blocked by browser policy
  }
}

export const CameraCaptureModal: React.FC<CameraCaptureModalProps> = ({ onCapture, onClose }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [hasMultipleCameras, setHasMultipleCameras] = useState(false);
  const [status, setStatus] = useState<'starting' | 'ready' | 'error'>('starting');
  const [errorMessage, setErrorMessage] = useState('');
  const [uploadError, setUploadError] = useState('');
  const [flashing, setFlashing] = useState(false);

  const stopStream = useCallback(() => {
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
  }, []);

  const startCamera = useCallback(
    async (mode: 'environment' | 'user') => {
      stopStream();
      setStatus('starting');
      setErrorMessage('');

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setStatus('error');
        setErrorMessage(
          'Live camera is not supported in this browser context. Open this app on localhost or HTTPS to use your camera.'
        );
        return;
      }

      try {
        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: {
              facingMode: { ideal: mode },
              width: { ideal: 1280 },
              height: { ideal: 720 },
              frameRate: { ideal: 30, min: 20 },
            },
            audio: false,
          });
        } catch {
          // Fallback to relaxed constraints if a camera rejects frameRate/720p hints
          stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: { ideal: mode } },
            audio: false,
          });
        }

        streamRef.current = stream;

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }

        setStatus('ready');

        void navigator.mediaDevices
          .enumerateDevices()
          .then((devices) => {
            const videoInputs = devices.filter((d) => d.kind === 'videoinput');
            setHasMultipleCameras(videoInputs.length > 1);
          })
          .catch(() => undefined);
      } catch (err) {
        const msg =
          err instanceof Error && err.name === 'NotAllowedError'
            ? 'Camera permission was denied. Please allow camera access in your browser so you can photograph a street cat.'
            : err instanceof Error && err.name === 'NotFoundError'
              ? 'No camera device was detected. Connect a camera or open on your phone to snap a street cat!'
              : 'Could not start the live camera. Check that another app is not locking your webcam and try again.';
        setStatus('error');
        setErrorMessage(msg);
      }
    },
    [stopStream]
  );

  useEffect(() => {
    void startCamera(facingMode);
    return () => stopStream();
  }, [facingMode, startCamera, stopStream]);

  const handleSnap = () => {
    const video = videoRef.current;
    if (!video || status !== 'ready' || video.videoWidth === 0 || video.videoHeight === 0) {
      return;
    }

    setFlashing(true);
    playShutterSound();

    const maxSide = 760;
    const scale = Math.min(1, maxSide / Math.max(video.videoWidth, video.videoHeight));
    const width = Math.round(video.videoWidth * scale);
    const height = Math.round(video.videoHeight * scale);

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (facingMode === 'user') {
      ctx.translate(width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, 0, 0, width, height);

    stopStream();
    onCapture(canvas);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      setUploadError('');
      const canvas = await loadImageFileToCanvas(file);
      stopStream();
      onCapture(canvas);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Could not load that image file.');
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 12000,
        background: 'rgba(14, 11, 8, 0.94)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: 580,
          maxHeight: '92dvh',
          display: 'flex',
          flexDirection: 'column',
          background: '#1e1915',
          borderRadius: 28,
          border: '2px solid rgba(255, 244, 224, 0.16)',
          boxShadow: '0 24px 60px rgba(0,0,0,0.55)',
          overflow: 'hidden',
          color: '#fffaf0',
        }}
      >
        {/* Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '14px 18px',
            borderBottom: '1px solid rgba(255,255,255,0.1)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div
              style={{
                width: 34,
                height: 34,
                borderRadius: 12,
                background: 'linear-gradient(135deg, #f59e0b, #ea580c)',
                display: 'grid',
                placeItems: 'center',
              }}
            >
              <Camera size={18} color="#fff" />
            </div>
            <div>
              <div style={{ fontFamily: 'var(--font-display)', fontSize: 18, lineHeight: 1.1 }}>
                Spot a Street Cat
              </div>
              <div style={{ fontSize: 12, opacity: 0.72 }}>
                Take a live photo or upload a cat picture
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close camera"
            style={{
              width: 36,
              height: 36,
              borderRadius: '50%',
              border: 'none',
              background: 'rgba(255,255,255,0.12)',
              color: '#fff',
              cursor: 'pointer',
              display: 'grid',
              placeItems: 'center',
            }}
          >
            <X size={18} />
          </button>
        </div>

        {/* Viewfinder */}
        <div
          style={{
            position: 'relative',
            width: '100%',
            aspectRatio: '4 / 3',
            background: '#0d0b09',
            overflow: 'hidden',
          }}
        >
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              transform: facingMode === 'user' ? 'scaleX(-1) translateZ(0)' : 'translateZ(0)',
              willChange: 'transform',
              display: status === 'error' ? 'none' : 'block',
            }}
          />

          {/* Framing reticle */}
          {status === 'ready' && (
            <div
              style={{
                position: 'absolute',
                inset: '14% 16%',
                border: '2px dashed rgba(255, 250, 240, 0.45)',
                borderRadius: 24,
                pointerEvents: 'none',
                display: 'flex',
                alignItems: 'flex-end',
                justifyContent: 'center',
                paddingBottom: 10,
              }}
            >
              <span
                style={{
                  background: 'rgba(20, 15, 10, 0.62)',
                  padding: '4px 12px',
                  borderRadius: 999,
                  fontSize: 12,
                  fontWeight: 700,
                  color: '#fde68a',
                }}
              >
                Center the cat in frame
              </span>
            </div>
          )}

          {status === 'starting' && (
            <div
              style={{
                position: 'absolute',
                inset: 0,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 10,
                color: '#fef3c7',
              }}
            >
              <Camera size={34} />
              <span style={{ fontWeight: 700, fontSize: 14 }}>Launching camera...</span>
            </div>
          )}

          {status === 'error' && (
            <div
              style={{
                position: 'absolute',
                inset: 0,
                padding: 28,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                textAlign: 'center',
                gap: 12,
              }}
            >
              <AlertCircle size={40} color="#fbbf24" />
              <div style={{ fontFamily: 'var(--font-display)', fontSize: 19 }}>
                Camera Unavailable
              </div>
              <p style={{ margin: 0, fontSize: 14, lineHeight: 1.5, opacity: 0.85, maxWidth: 380 }}>
                {errorMessage}
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'center', marginTop: 6 }}>
                <button
                  type="button"
                  onClick={() => void startCamera(facingMode)}
                  style={{
                    padding: '10px 18px',
                    borderRadius: 999,
                    border: 'none',
                    background: '#f59e0b',
                    color: '#2c1908',
                    fontWeight: 800,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 8,
                  }}
                >
                  <RefreshCw size={16} />
                  Retry Camera
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  style={{
                    padding: '10px 18px',
                    borderRadius: 999,
                    border: '1.5px solid rgba(255,255,255,0.28)',
                    background: 'rgba(255,255,255,0.12)',
                    color: '#fffaf0',
                    fontWeight: 800,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 8,
                  }}
                >
                  <Upload size={16} />
                  Upload Photo
                </button>
              </div>
              {uploadError && (
                <div style={{ fontSize: 12.5, color: '#fca5a5', fontWeight: 700 }}>
                  {uploadError}
                </div>
              )}
            </div>
          )}

          {flashing && (
            <div
              style={{
                position: 'absolute',
                inset: 0,
                background: '#fff',
                opacity: 0.85,
                pointerEvents: 'none',
              }}
            />
          )}
        </div>

        {/* Camera Controls */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            padding: '14px 18px',
            background: '#171310',
          }}
        >
          <div style={{ flex: 1, display: 'flex', justifyContent: 'flex-start' }}>
            {hasMultipleCameras && (
              <button
                type="button"
                onClick={() =>
                  setFacingMode((prev) => (prev === 'environment' ? 'user' : 'environment'))
                }
                style={{
                  padding: '9px 12px',
                  borderRadius: 999,
                  border: '1px solid rgba(255,255,255,0.2)',
                  background: 'rgba(255,255,255,0.08)',
                  color: '#fff',
                  cursor: 'pointer',
                  fontSize: 12,
                  fontWeight: 700,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <SwitchCamera size={15} />
                Flip
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={handleSnap}
            disabled={status !== 'ready'}
            aria-label="Take cat photo"
            style={{
              width: 72,
              height: 72,
              borderRadius: '50%',
              border: '4px solid #fffaf0',
              background: status === 'ready' ? 'linear-gradient(135deg, #fbbf24, #f97316)' : '#4b5563',
              cursor: status === 'ready' ? 'pointer' : 'not-allowed',
              boxShadow: status === 'ready' ? '0 0 0 4px rgba(251, 191, 36, 0.28)' : 'none',
              display: 'grid',
              placeItems: 'center',
              flexShrink: 0,
              transition: 'transform 0.12s ease',
            }}
          >
            <Camera size={28} color="#fff" />
          </button>

          <div style={{ flex: 1, display: 'flex', justifyContent: 'flex-end' }}>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              style={{
                padding: '9px 13px',
                borderRadius: 999,
                border: '1px solid rgba(255,255,255,0.22)',
                background: 'rgba(255,255,255,0.1)',
                color: '#fff',
                cursor: 'pointer',
                fontSize: 12,
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                whiteSpace: 'nowrap',
              }}
            >
              <Upload size={15} />
              Upload
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={(e) => void handleFileChange(e)}
              style={{ display: 'none' }}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
