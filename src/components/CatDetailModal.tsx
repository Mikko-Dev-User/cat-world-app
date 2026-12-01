import React, { useState } from 'react';
import { Check, Heart, Lock, MapPin, Pencil, Sparkles, Trash2, X } from 'lucide-react';
import { CatRecord } from '../../shared/types';

interface CatDetailModalProps {
  cat: CatRecord;
  focusPoint: { x: number; y: number } | null;
  onClose: () => void;
  onLockName: (catId: string, name: string) => Promise<void>;
  onUpdateLocation: (catId: string, location: string) => Promise<void>;
  onPet: (catId: string) => void;
  onRemoveCat: (catId: string) => Promise<void>;
}

const PERSONALITY_LABELS: Record<CatRecord['personality'], string> = {
  curious: 'Curious Explorer',
  chill: 'Cozy Stroller',
  zoomies: 'Playful Sprinter',
  sunbather: 'Sunny Napper',
};

export const CatDetailModal: React.FC<CatDetailModalProps> = ({
  cat,
  focusPoint,
  onClose,
  onLockName,
  onUpdateLocation,
  onPet,
  onRemoveCat,
}) => {
  const [nameInput, setNameInput] = useState('');
  const [submittingName, setSubmittingName] = useState(false);
  const [nameError, setNameError] = useState<string | null>(null);

  const [editingLocation, setEditingLocation] = useState(false);
  const [locationInput, setLocationInput] = useState(cat.spottedLocation ?? '');
  const [savingLocation, setSavingLocation] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);

  const [confirmRemove, setConfirmRemove] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [removeError, setRemoveError] = useState<string | null>(null);

  const isNamed = cat.name !== null;
  const compactViewport = typeof window !== 'undefined' && window.innerWidth < 760;
  const placeCardOnRight =
    !focusPoint || (typeof window !== 'undefined' && focusPoint.x < window.innerWidth / 2);
  const placeCardOnTop =
    !!focusPoint &&
    typeof window !== 'undefined' &&
    focusPoint.y > window.innerHeight / 2;

  const handleSubmitName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isNamed || submittingName) return;

    const trimmed = nameInput.trim();
    if (!trimmed) {
      setNameError('Please enter a name for this cat.');
      return;
    }

    try {
      setSubmittingName(true);
      setNameError(null);
      await onLockName(cat.id, trimmed);
    } catch (err) {
      setNameError(err instanceof Error ? err.message : 'Could not save cat name.');
      setSubmittingName(false);
    }
  };

  const handleSaveLocation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingLocation) return;
    try {
      setSavingLocation(true);
      setLocationError(null);
      await onUpdateLocation(cat.id, locationInput);
      setEditingLocation(false);
    } catch (err) {
      setLocationError(err instanceof Error ? err.message : 'Could not update location.');
    } finally {
      setSavingLocation(false);
    }
  };

  const handleConfirmRemove = async () => {
    if (removing) return;
    try {
      setRemoving(true);
      setRemoveError(null);
      await onRemoveCat(cat.id);
    } catch (err) {
      setRemoveError(err instanceof Error ? err.message : 'Could not remove cat.');
      setRemoving(false);
    }
  };

  return (
    <>
      <div
        onClick={onClose}
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 10000,
          background:
            'radial-gradient(circle at 50% 42%, rgba(76, 115, 59, 0.25), rgba(26, 20, 14, 0.78) 68%)',
          backdropFilter: 'blur(7px)',
          animation: 'modalBackdropIn 220ms ease-out both',
        }}
      />
      <div
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 10002,
          display: 'flex',
          alignItems: 'center',
          justifyContent: compactViewport
            ? 'center'
            : placeCardOnRight
              ? 'flex-end'
              : 'flex-start',
          padding: compactViewport ? 12 : 16,
          pointerEvents: 'none',
        }}
      >
        <div
          onClick={(e) => e.stopPropagation()}
          role="dialog"
          aria-modal="true"
          aria-label={`${cat.name ?? 'Unnamed street cat'} details`}
          style={{
            width: '100%',
            maxWidth: 420,
            position: 'relative',
            maxHeight: compactViewport ? '82dvh' : 'calc(100dvh - 32px)',
            overflowY: 'auto',
            overscrollBehavior: 'contain',
            background: 'linear-gradient(180deg, #fffdf6 0%, #fff8e9 100%)',
            borderRadius: 28,
            border: '3px solid #ead7b7',
            boxShadow: '0 28px 76px rgba(0,0,0,0.42), 0 0 0 7px rgba(255,250,240,0.12)',
            overflowX: 'hidden',
            animation: 'catCardIn 360ms cubic-bezier(0.2, 0.9, 0.3, 1.12) both',
            pointerEvents: 'auto',
          }}
        >
        {/* Top Meadow Portrait */}
        <div
          style={{
            position: 'relative',
            minHeight: compactViewport ? 180 : 236,
            padding: compactViewport ? '16px 16px 14px' : '22px 20px 18px',
            background:
              'radial-gradient(circle at 50% 58%, rgba(255,255,255,0.76) 0 20%, transparent 21%), linear-gradient(145deg, #dcfce7 0%, #b8ed91 52%, #75c96f 100%)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            isolation: 'isolate',
            overflow: 'hidden',
          }}
        >
          <div
            aria-hidden="true"
            style={{
              position: 'absolute',
              inset: 0,
              zIndex: -1,
              background:
                'radial-gradient(circle at 12% 18%, rgba(255,255,255,0.52) 0 2px, transparent 3px), radial-gradient(circle at 84% 28%, rgba(255,255,255,0.5) 0 2px, transparent 3px), radial-gradient(circle at 20% 76%, rgba(255,255,255,0.36) 0 3px, transparent 4px), radial-gradient(circle at 78% 78%, rgba(255,255,255,0.38) 0 3px, transparent 4px)',
              backgroundSize: '56px 56px',
              opacity: 0.75,
            }}
          />
          <div
            style={{
              position: 'relative',
              zIndex: 1,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              padding: '5px 11px',
              marginBottom: 10,
              borderRadius: 999,
              background: 'rgba(255,255,255,0.72)',
              border: '1px solid rgba(63,125,68,0.2)',
              color: '#35623a',
              fontSize: 10,
              fontWeight: 900,
              letterSpacing: '0.12em',
              textTransform: 'uppercase',
              boxShadow: '0 3px 12px rgba(47, 90, 50, 0.1)',
            }}
          >
            <Sparkles size={12} />
            Meadow resident
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close cat card"
            style={{
              position: 'absolute',
              top: 12,
              right: 12,
              width: 34,
              height: 34,
              borderRadius: '50%',
              border: 'none',
              background: 'rgba(255,255,255,0.78)',
              color: '#3e2817',
              cursor: 'pointer',
              display: 'grid',
              placeItems: 'center',
              zIndex: 2,
            }}
          >
            <X size={18} />
          </button>

          <div
            style={{
              position: 'relative',
              width: 146,
              height: 146,
              borderRadius: '50%',
              display: 'grid',
              placeItems: 'center',
              background: 'radial-gradient(circle, rgba(255,255,255,0.92), rgba(249,250,224,0.6))',
              border: '3px solid rgba(255,255,255,0.88)',
              boxShadow: '0 10px 24px rgba(47, 90, 50, 0.2), inset 0 0 0 5px rgba(117,201,111,0.16)',
            }}
          >
            <span aria-hidden="true" style={{ position: 'absolute', top: 16, right: 12, color: '#eab308' }}>
              ✦
            </span>
            <span aria-hidden="true" style={{ position: 'absolute', bottom: 20, left: 12, color: '#fb7185' }}>
              ✿
            </span>
            <img
              src={cat.imageUrl}
              alt={cat.name ?? 'Street cat'}
              style={{
                position: 'relative',
                zIndex: 1,
                height: 120,
                maxWidth: 126,
                objectFit: 'contain',
                filter: 'drop-shadow(0 7px 8px rgba(0,0,0,0.22))',
              }}
            />
          </div>
          <div
            style={{
              marginTop: 8,
              padding: '3px 10px',
              borderRadius: 999,
              background: 'rgba(255, 250, 240, 0.85)',
              fontSize: 12,
              fontWeight: 800,
              color: '#2d5a32',
            }}
          >
            {PERSONALITY_LABELS[cat.personality]}
          </div>
        </div>

        {/* Body */}
        <div style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 14 }}>
          {isNamed ? (
            <div style={{ textAlign: 'center' }}>
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '5px 12px',
                  borderRadius: 999,
                  background: '#f5ebd6',
                  color: '#7c4f2b',
                  fontSize: 12,
                  fontWeight: 800,
                  marginBottom: 8,
                }}
              >
                <Lock size={13} />
                Permanent Name — Locked
              </div>

              <h2
                style={{
                  margin: '0 0 6px',
                  fontFamily: 'var(--font-display)',
                  fontSize: 28,
                  color: '#3e2817',
                }}
              >
                {cat.name}
              </h2>

              <p style={{ margin: 0, fontSize: 13, color: '#785a40' }}>
                Spotted on {new Date(cat.spottedAt).toLocaleDateString()} · Once named, a street
                cat keeps its name forever.
              </p>
            </div>
          ) : (
            <form onSubmit={(e) => void handleSubmitName(e)}>
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  color: '#92400e',
                  background: '#fef3c7',
                  padding: '4px 10px',
                  borderRadius: 999,
                  fontSize: 12,
                  fontWeight: 800,
                  marginBottom: 8,
                }}
              >
                <Sparkles size={13} />
                Name This Street Cat
              </div>

              <p style={{ margin: '0 0 10px', fontSize: 13.5, color: '#5a3e28', lineHeight: 1.45 }}>
                Give this cat a name! <strong>Be careful:</strong> once you save its name, it
                cannot be changed later.
              </p>

              <input
                type="text"
                autoFocus
                maxLength={32}
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder="e.g. Mochi, Marmalade, Socks..."
                style={{
                  width: '100%',
                  padding: '11px 14px',
                  borderRadius: 14,
                  border: '2px solid #d9c3a3',
                  background: '#fff',
                  fontSize: 16,
                  fontWeight: 700,
                  color: '#3e2817',
                  outline: 'none',
                  marginBottom: 8,
                }}
              />

              {nameError && (
                <div
                  style={{
                    color: '#b91c1c',
                    fontSize: 12.5,
                    fontWeight: 700,
                    marginBottom: 8,
                  }}
                >
                  {nameError}
                </div>
              )}

              <button
                type="submit"
                disabled={submittingName || !nameInput.trim()}
                style={{
                  width: '100%',
                  padding: '12px 16px',
                  borderRadius: 16,
                  border: 'none',
                  background:
                    submittingName || !nameInput.trim()
                      ? '#cbbba2'
                      : 'linear-gradient(135deg, #439a4b, #2f7536)',
                  color: '#fff',
                  fontFamily: 'var(--font-display)',
                  fontSize: 17,
                  cursor: submittingName || !nameInput.trim() ? 'not-allowed' : 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8,
                }}
              >
                <Lock size={17} />
                {submittingName ? 'Saving Name...' : 'Save Permanent Name'}
              </button>
            </form>
          )}

          {/* Spotted Location Details */}
          <div
            style={{
              background: '#f8eedc',
              borderRadius: 16,
              padding: '11px 13px',
              border: '1.5px solid #e6d5b8',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
                marginBottom: editingLocation ? 8 : 2,
              }}
            >
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  fontSize: 12,
                  fontWeight: 800,
                  color: '#6b4c32',
                }}
              >
                <MapPin size={14} color="#ea580c" />
                Street Location Details
              </span>

              {!editingLocation && (
                <button
                  type="button"
                  onClick={() => {
                    setLocationInput(cat.spottedLocation ?? '');
                    setEditingLocation(true);
                  }}
                  style={{
                    border: 'none',
                    background: 'transparent',
                    color: '#9a6c3e',
                    fontSize: 12,
                    fontWeight: 800,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                  }}
                >
                  <Pencil size={12} />
                  {cat.spottedLocation ? 'Edit' : 'Add'}
                </button>
              )}
            </div>

            {editingLocation ? (
              <form onSubmit={(e) => void handleSaveLocation(e)} style={{ display: 'flex', gap: 6 }}>
                <input
                  type="text"
                  maxLength={120}
                  value={locationInput}
                  onChange={(e) => setLocationInput(e.target.value)}
                  placeholder="e.g. Alley behind Oak St Cafe"
                  style={{
                    flex: 1,
                    padding: '7px 10px',
                    borderRadius: 10,
                    border: '1.5px solid #c7ad88',
                    background: '#fff',
                    fontSize: 13,
                    fontWeight: 600,
                    color: '#3e2817',
                  }}
                />
                <button
                  type="submit"
                  disabled={savingLocation}
                  style={{
                    padding: '7px 12px',
                    borderRadius: 10,
                    border: 'none',
                    background: '#3f7d44',
                    color: '#fff',
                    fontWeight: 800,
                    fontSize: 12.5,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                  }}
                >
                  <Check size={14} />
                  Save
                </button>
              </form>
            ) : (
              <div style={{ fontSize: 13.5, fontWeight: 700, color: cat.spottedLocation ? '#3e2817' : '#9a8268' }}>
                {cat.spottedLocation || 'No street location added yet'}
              </div>
            )}

            {locationError && (
              <div style={{ color: '#b91c1c', fontSize: 12, fontWeight: 700, marginTop: 4 }}>
                {locationError}
              </div>
            )}
          </div>

          {isNamed && (
            <button
              type="button"
              onClick={() => onPet(cat.id)}
              style={{
                width: '100%',
                padding: '12px 16px',
                borderRadius: 16,
                border: 'none',
                background: 'linear-gradient(135deg, #fb7185, #e11d48)',
                color: '#fff',
                fontFamily: 'var(--font-display)',
                fontSize: 17,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
                boxShadow: '0 6px 16px rgba(225, 29, 72, 0.25)',
              }}
            >
              <Heart size={18} fill="#fff" />
              Pet {cat.name}
            </button>
          )}

          {/* Remove cat from garden */}
          <div style={{ borderTop: '1px solid #ead7b7', paddingTop: 10 }}>
            {confirmRemove ? (
              <div
                style={{
                  background: '#fef2f2',
                  border: '1.5px solid #fecaca',
                  borderRadius: 14,
                  padding: '10px 12px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                }}
              >
                <div style={{ fontSize: 12.5, fontWeight: 800, color: '#991b1b', textAlign: 'center' }}>
                  Remove {cat.name ? cat.name : 'this cat'} from the garden?
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    onClick={() => setConfirmRemove(false)}
                    disabled={removing}
                    style={{
                      flex: 1,
                      padding: '8px 12px',
                      borderRadius: 10,
                      border: '1.5px solid #d6d3d1',
                      background: '#fff',
                      color: '#44403c',
                      fontWeight: 800,
                      fontSize: 12.5,
                      cursor: 'pointer',
                    }}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleConfirmRemove()}
                    disabled={removing}
                    style={{
                      flex: 1,
                      padding: '8px 12px',
                      borderRadius: 10,
                      border: 'none',
                      background: '#dc2626',
                      color: '#fff',
                      fontWeight: 800,
                      fontSize: 12.5,
                      cursor: removing ? 'wait' : 'pointer',
                    }}
                  >
                    {removing ? 'Removing...' : 'Yes, Remove'}
                  </button>
                </div>
                {removeError && (
                  <div style={{ color: '#b91c1c', fontSize: 12, fontWeight: 700, textAlign: 'center' }}>
                    {removeError}
                  </div>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmRemove(true)}
                style={{
                  width: '100%',
                  padding: '9px 14px',
                  borderRadius: 14,
                  border: '1.5px solid #fecaca',
                  background: '#fff5f5',
                  color: '#b91c1c',
                  fontWeight: 800,
                  fontSize: 13,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                }}
              >
                <Trash2 size={14} />
                Remove from Garden
              </button>
            )}
          </div>
        </div>
        </div>
      </div>
    </>
  );
};
