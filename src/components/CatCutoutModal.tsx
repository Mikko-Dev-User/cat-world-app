import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Scissors,
  Wand2,
  Eraser,
  Paintbrush,
  Undo2,
  RotateCcw,
  Sparkles,
  Check,
  Camera,
  Loader2,
  MapPin,
} from 'lucide-react';
import {
  applyLassoCutout,
  exportTrimmedCutout,
  getOpaqueCoverage,
  loadImageFromBlob,
  magicEraseAt,
  paintBrushStroke,
  Point,
  runAutoBackgroundRemoval,
} from '../utils/cutout';

type CutoutTool = 'lasso' | 'magic' | 'erase' | 'restore';

interface CatCutoutModalProps {
  capturedCanvas: HTMLCanvasElement;
  onRetake: () => void;
  onPlaceInGarden: (cutout: {
    imageDataUrl: string;
    aspectRatio: number;
    spottedLocation: string | null;
  }) => Promise<void>;
}

export const CatCutoutModal: React.FC<CatCutoutModalProps> = ({
  capturedCanvas,
  onRetake,
  onPlaceInGarden,
}) => {
  const displayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const workCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const originalCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const undoStackRef = useRef<ImageData[]>([]);
  const isDrawingRef = useRef(false);
  const lastPointRef = useRef<Point | null>(null);
  const lassoPointsRef = useRef<Point[]>([]);

  const [tool, setTool] = useState<CutoutTool>('lasso');
  const [brushSize, setBrushSize] = useState(22);
  const [tolerance, setTolerance] = useState(38);
  const [undoCount, setUndoCount] = useState(0);
  const [aiStatus, setAiStatus] = useState<'running' | 'done' | 'fallback'>('running');
  const [aiMessage, setAiMessage] = useState('Snipping out your street cat...');
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [spottedLocation, setSpottedLocation] = useState('');
  const [placing, setPlacing] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);

  const syncPreviewAndDisplay = useCallback(() => {
    const work = workCanvasRef.current;
    const display = displayCanvasRef.current;
    if (!work || !display) return;

    const dCtx = display.getContext('2d');
    if (!dCtx) return;
    dCtx.clearRect(0, 0, display.width, display.height);
    dCtx.drawImage(work, 0, 0);

    // Draw active lasso outline if tracing
    if (lassoPointsRef.current.length > 1) {
      dCtx.save();
      dCtx.strokeStyle = '#f59e0b';
      dCtx.lineWidth = 3;
      dCtx.setLineDash([7, 5]);
      dCtx.beginPath();
      dCtx.moveTo(lassoPointsRef.current[0].x, lassoPointsRef.current[0].y);
      for (let i = 1; i < lassoPointsRef.current.length; i++) {
        dCtx.lineTo(lassoPointsRef.current[i].x, lassoPointsRef.current[i].y);
      }
      dCtx.stroke();
      dCtx.restore();
    }

    try {
      const { imageDataUrl } = exportTrimmedCutout(work, 220);
      setPreviewUrl(imageDataUrl);
      setErrorText(null);
    } catch {
      setPreviewUrl('');
    }
  }, []);

  const pushUndoSnapshot = useCallback(() => {
    const work = workCanvasRef.current;
    if (!work) return;
    const ctx = work.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;
    const snapshot = ctx.getImageData(0, 0, work.width, work.height);
    undoStackRef.current.push(snapshot);
    if (undoStackRef.current.length > 15) {
      undoStackRef.current.shift();
    }
    setUndoCount(undoStackRef.current.length);
  }, []);

  const triggerAutoCutout = useCallback(async () => {
    const orig = originalCanvasRef.current;
    const work = workCanvasRef.current;
    if (!orig || !work) return;

    setAiStatus('running');
    setAiMessage('Snipping out your street cat...');

    try {
      const cutoutBlob = await runAutoBackgroundRemoval(orig, setAiMessage);
      const img = await loadImageFromBlob(cutoutBlob);
      const wCtx = work.getContext('2d');
      if (!wCtx) return;
      pushUndoSnapshot();
      wCtx.clearRect(0, 0, work.width, work.height);
      wCtx.drawImage(img, 0, 0, work.width, work.height);

      const coverage = getOpaqueCoverage(work);
      if (coverage < 0.015) {
        // Restore original if model removed everything
        wCtx.drawImage(orig, 0, 0);
        setAiStatus('fallback');
        setAiMessage('Trace around the cat with Scissors or tap background with Magic Eraser.');
        setTool('lasso');
      } else {
        setAiStatus('done');
        setAiMessage('Auto-cutout ready! Refine edges or place your cat in the garden.');
      }
      syncPreviewAndDisplay();
    } catch (error) {
      console.error('AI cat cutout failed.', error);
      setAiStatus('fallback');
      const detail = error instanceof Error ? error.message : 'Unknown error';
      setAiMessage(
        /fetch|network/i.test(detail)
          ? 'Could not download the AI cutout model. Check your internet connection and retry, or use Scissors or Magic Eraser.'
          : `AI cutout failed: ${detail}. Use Scissors or Magic Eraser instead.`
      );
      setTool('lasso');
      syncPreviewAndDisplay();
    }
  }, [pushUndoSnapshot, syncPreviewAndDisplay]);

  useEffect(() => {
    const orig = document.createElement('canvas');
    orig.width = capturedCanvas.width;
    orig.height = capturedCanvas.height;
    orig.getContext('2d')?.drawImage(capturedCanvas, 0, 0);
    originalCanvasRef.current = orig;

    const work = document.createElement('canvas');
    work.width = capturedCanvas.width;
    work.height = capturedCanvas.height;
    work.getContext('2d')?.drawImage(capturedCanvas, 0, 0);
    workCanvasRef.current = work;

    const display = displayCanvasRef.current;
    if (display) {
      display.width = capturedCanvas.width;
      display.height = capturedCanvas.height;
    }

    undoStackRef.current = [];
    setUndoCount(0);
    syncPreviewAndDisplay();
    void triggerAutoCutout();
  }, [capturedCanvas, syncPreviewAndDisplay, triggerAutoCutout]);

  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>): Point => {
    const canvas = displayCanvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const work = workCanvasRef.current;
    const orig = originalCanvasRef.current;
    if (!work || !orig) return;

    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getCanvasPoint(e);

    if (tool === 'magic') {
      pushUndoSnapshot();
      magicEraseAt(work, pt.x, pt.y, tolerance);
      syncPreviewAndDisplay();
      return;
    }

    if (tool === 'lasso') {
      isDrawingRef.current = true;
      lassoPointsRef.current = [pt];
      syncPreviewAndDisplay();
      return;
    }

    if (tool === 'erase' || tool === 'restore') {
      pushUndoSnapshot();
      isDrawingRef.current = true;
      lastPointRef.current = pt;
      paintBrushStroke(work, orig, pt, pt, brushSize, tool);
      syncPreviewAndDisplay();
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    const work = workCanvasRef.current;
    const orig = originalCanvasRef.current;
    if (!work || !orig) return;

    const pt = getCanvasPoint(e);

    if (tool === 'lasso') {
      const pts = lassoPointsRef.current;
      const last = pts[pts.length - 1];
      if (!last || Math.hypot(pt.x - last.x, pt.y - last.y) > 4) {
        pts.push(pt);
        syncPreviewAndDisplay();
      }
      return;
    }

    if (tool === 'erase' || tool === 'restore') {
      const from = lastPointRef.current ?? pt;
      paintBrushStroke(work, orig, from, pt, brushSize, tool);
      lastPointRef.current = pt;
      syncPreviewAndDisplay();
    }
  };

  const handlePointerUp = () => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    lastPointRef.current = null;

    if (tool === 'lasso') {
      const work = workCanvasRef.current;
      const pts = lassoPointsRef.current;
      lassoPointsRef.current = [];
      if (work && pts.length >= 6) {
        pushUndoSnapshot();
        applyLassoCutout(work, pts);
      }
      syncPreviewAndDisplay();
    }
  };

  const handleUndo = () => {
    const work = workCanvasRef.current;
    const prev = undoStackRef.current.pop();
    if (!work || !prev) return;
    work.getContext('2d')?.putImageData(prev, 0, 0);
    setUndoCount(undoStackRef.current.length);
    syncPreviewAndDisplay();
  };

  const handleReset = () => {
    const work = workCanvasRef.current;
    const orig = originalCanvasRef.current;
    if (!work || !orig) return;
    pushUndoSnapshot();
    const ctx = work.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, work.width, work.height);
    ctx.drawImage(orig, 0, 0);
    syncPreviewAndDisplay();
  };

  const handlePlace = async () => {
    const work = workCanvasRef.current;
    if (!work || placing) return;
    try {
      setPlacing(true);
      setErrorText(null);
      const cutout = exportTrimmedCutout(work, 440);
      await onPlaceInGarden({
        ...cutout,
        spottedLocation: spottedLocation.trim() || null,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not place cat in garden.';
      setErrorText(
        /failed to fetch|networkerror/i.test(message)
          ? `Could not reach the garden server at ${window.location.origin}. Make sure the server is running (http://localhost:3001 or http://localhost:5173 via "npm run dev"), then try again.`
          : message
      );
      setPlacing(false);
    }
  };

  const toolButtons: Array<{ id: CutoutTool; label: string; icon: React.ReactNode }> = [
    { id: 'lasso', label: 'Scissors', icon: <Scissors size={16} /> },
    { id: 'magic', label: 'Magic Eraser', icon: <Wand2 size={16} /> },
    { id: 'erase', label: 'Brush Erase', icon: <Eraser size={16} /> },
    { id: 'restore', label: 'Restore', icon: <Paintbrush size={16} /> },
  ];

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 12000,
        background: 'rgba(26, 20, 14, 0.85)',
        backdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 14,
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: 860,
          maxHeight: '92dvh',
          background: '#fffaf0',
          borderRadius: 28,
          border: '3px solid #d9c3a3',
          boxShadow: '0 24px 64px rgba(0,0,0,0.45)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
        }}
      >
        {/* Top bar */}
        <div
          style={{
            padding: '14px 20px',
            background: '#f5ebd6',
            borderBottom: '2px solid #e6d5b8',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            flexWrap: 'wrap',
          }}
        >
          <div>
            <div style={{ fontFamily: 'var(--font-display)', fontSize: 20, color: '#3e2817' }}>
              Cut Out Your Street Cat
            </div>
            <div
              style={{
                fontSize: 12.5,
                color: '#6b4c32',
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                marginTop: 2,
              }}
            >
              {aiStatus === 'running' && (
                <Loader2 size={14} style={{ animation: 'spin 1s linear infinite' }} />
              )}
              <span>{aiMessage}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={onRetake}
            style={{
              padding: '8px 14px',
              borderRadius: 999,
              border: '1.5px solid #c7ad88',
              background: '#fff',
              color: '#5a3e28',
              fontWeight: 700,
              fontSize: 13,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
            }}
          >
            <Camera size={15} />
            Retake Photo
          </button>
        </div>

        {/* Main Studio */}
        <div className="cutout-studio-grid">
          {/* Canvas workspace */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, minWidth: 0 }}>
            <div
              className="checkerboard-bg cutout-canvas-stage"
              style={{
                borderRadius: 20,
                border: '2px solid #d9c3a3',
                overflow: 'hidden',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                position: 'relative',
              }}
            >
              <canvas
                ref={displayCanvasRef}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                style={{
                  maxWidth: '100%',
                  objectFit: 'contain',
                  touchAction: 'none',
                  cursor: tool === 'magic' ? 'crosshair' : tool === 'lasso' ? 'crosshair' : 'cell',
                }}
              />
            </div>

            {/* Tool bar */}
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                gap: 8,
              }}
            >
              {toolButtons.map((btn) => {
                const active = tool === btn.id;
                return (
                  <button
                    key={btn.id}
                    type="button"
                    onClick={() => setTool(btn.id)}
                    style={{
                      padding: '8px 13px',
                      borderRadius: 999,
                      border: active ? '2px solid #3f7d44' : '1.5px solid #d9c3a3',
                      background: active ? '#e3f4df' : '#fff',
                      color: active ? '#234f27' : '#5a3e28',
                      fontWeight: 800,
                      fontSize: 13,
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                    }}
                  >
                    {btn.icon}
                    {btn.label}
                  </button>
                );
              })}

              <div style={{ flex: 1 }} />

              <button
                type="button"
                onClick={handleUndo}
                disabled={undoCount === 0}
                style={{
                  padding: '8px 12px',
                  borderRadius: 999,
                  border: '1.5px solid #d9c3a3',
                  background: '#fff',
                  color: undoCount > 0 ? '#5a3e28' : '#b7a38a',
                  fontWeight: 700,
                  fontSize: 12.5,
                  cursor: undoCount > 0 ? 'pointer' : 'not-allowed',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                }}
              >
                <Undo2 size={14} />
                Undo
              </button>

              <button
                type="button"
                onClick={handleReset}
                style={{
                  padding: '8px 12px',
                  borderRadius: 999,
                  border: '1.5px solid #d9c3a3',
                  background: '#fff',
                  color: '#5a3e28',
                  fontWeight: 700,
                  fontSize: 12.5,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                }}
              >
                <RotateCcw size={14} />
                Reset
              </button>

              <button
                type="button"
                onClick={() => void triggerAutoCutout()}
                disabled={aiStatus === 'running'}
                style={{
                  padding: '8px 12px',
                  borderRadius: 999,
                  border: '1.5px solid #f59e0b',
                  background: '#fef3c7',
                  color: '#92400e',
                  fontWeight: 800,
                  fontSize: 12.5,
                  cursor: aiStatus === 'running' ? 'wait' : 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                }}
              >
                <Sparkles size={14} />
                Auto Cutout
              </button>
            </div>
          </div>

          {/* Right sidebar: controls + garden preview */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: 14,
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {/* Contextual slider */}
              {(tool === 'erase' || tool === 'restore') && (
                <div
                  style={{
                    background: '#f5ebd6',
                    borderRadius: 16,
                    padding: 12,
                  }}
                >
                  <div style={{ fontSize: 12.5, fontWeight: 800, marginBottom: 6 }}>
                    Brush Size: {brushSize}px
                  </div>
                  <input
                    type="range"
                    min={6}
                    max={54}
                    value={brushSize}
                    onChange={(e) => setBrushSize(Number(e.target.value))}
                    style={{ width: '100%', accentColor: '#3f7d44' }}
                  />
                </div>
              )}

              {tool === 'magic' && (
                <div
                  style={{
                    background: '#f5ebd6',
                    borderRadius: 16,
                    padding: 12,
                  }}
                >
                  <div style={{ fontSize: 12.5, fontWeight: 800, marginBottom: 6 }}>
                    Magic Tolerance: {tolerance}
                  </div>
                  <input
                    type="range"
                    min={12}
                    max={90}
                    value={tolerance}
                    onChange={(e) => setTolerance(Number(e.target.value))}
                    style={{ width: '100%', accentColor: '#3f7d44' }}
                  />
                </div>
              )}

              <div
                style={{
                  background: '#f8eedc',
                  borderRadius: 16,
                  padding: 12,
                  fontSize: 12.5,
                  lineHeight: 1.45,
                  color: '#5a3e28',
                }}
              >
                <strong>Tip:</strong>{' '}
                {tool === 'lasso' && 'Draw a loop around the cat to snip away everything outside.'}
                {tool === 'magic' && 'Tap any sidewalk, grass, or wall area to erase matching colors.'}
                {tool === 'erase' && 'Paint away stray background bits around ears or paws.'}
                {tool === 'restore' && 'Paint back any whisker, ear, or tail removed by mistake.'}
              </div>

              {/* Garden grass preview */}
              <div
                style={{
                  borderRadius: 18,
                  border: '2px solid #96c47e',
                  background: 'linear-gradient(180deg, #ccefb8 0%, #86cc68 58%, #63b047 100%)',
                  padding: 14,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <span
                  style={{
                    fontSize: 11,
                    fontWeight: 800,
                    textTransform: 'uppercase',
                    letterSpacing: 0.6,
                    color: '#234f27',
                  }}
                >
                  Garden Preview
                </span>
                <div
                  style={{
                    height: 118,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'flex-end',
                    position: 'relative',
                  }}
                >
                  {previewUrl ? (
                    <>
                      <img
                        src={previewUrl}
                        alt="Cat cutout preview"
                        style={{
                          maxHeight: 102,
                          maxWidth: 160,
                          objectFit: 'contain',
                          filter: 'drop-shadow(0 4px 6px rgba(0,0,0,0.22))',
                          animation: 'catIdleBreathe 2.2s ease-in-out infinite',
                        }}
                      />
                      <div
                        style={{
                          width: 74,
                          height: 14,
                          borderRadius: '50%',
                          background: 'rgba(20, 48, 16, 0.25)',
                          marginTop: -6,
                        }}
                      />
                    </>
                  ) : (
                    <span style={{ fontSize: 12, color: '#234f27' }}>No cat pixels left</span>
                  )}
                </div>
              </div>
            </div>

            <div>
              {/* Optional street location detail */}
              <div style={{ marginBottom: 10 }}>
                <label
                  htmlFor="cat-spotted-location"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 5,
                    fontSize: 12,
                    fontWeight: 800,
                    color: '#5a3e28',
                    marginBottom: 5,
                  }}
                >
                  <MapPin size={13} color="#ea580c" />
                  Where did you spot this cat?
                </label>
                <input
                  id="cat-spotted-location"
                  type="text"
                  maxLength={120}
                  value={spottedLocation}
                  onChange={(e) => setSpottedLocation(e.target.value)}
                  placeholder="e.g. Near Corner Bakery, Oak St"
                  style={{
                    width: '100%',
                    padding: '9px 11px',
                    borderRadius: 12,
                    border: '1.5px solid #d9c3a3',
                    background: '#fff',
                    fontSize: 13,
                    fontWeight: 600,
                    color: '#3e2817',
                    outline: 'none',
                  }}
                />
              </div>

              {errorText && (
                <div
                  style={{
                    color: '#b91c1c',
                    fontSize: 12.5,
                    fontWeight: 700,
                    marginBottom: 8,
                  }}
                >
                  {errorText}
                </div>
              )}

              <button
                type="button"
                onClick={() => void handlePlace()}
                disabled={placing || !previewUrl}
                style={{
                  width: '100%',
                  padding: '13px 16px',
                  borderRadius: 16,
                  border: 'none',
                  background:
                    placing || !previewUrl
                      ? '#b7c7b0'
                      : 'linear-gradient(135deg, #439a4b, #2f7536)',
                  color: '#fff',
                  fontFamily: 'var(--font-display)',
                  fontSize: 17,
                  cursor: placing || !previewUrl ? 'not-allowed' : 'pointer',
                  boxShadow: '0 8px 20px rgba(47, 117, 54, 0.28)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8,
                }}
              >
                <Check size={19} />
                {placing ? 'Placing Cat...' : 'Place in Garden'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
