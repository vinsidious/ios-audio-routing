// Silent MP3 (0.5s) - required for iOS to recognize audio playback
const SILENT_MP3 =
  'SUQzBAAAAAAAI1RTU0UAAAAPAAADTGF2ZjU4Ljc2LjEwMAAAAAAAAAAAAAAA//tQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWGluZwAAAA8AAAACAAABhgC7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7//////////////////////////////////////////////////////////////////8AAAAATGF2YzU4LjEzAAAAAAAAAAAAAAAAJAAAAAAAAAAAAYYAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD/+xBkAA/wAABpAAAACAAADSAAAAEAAAGkAAAAIAAANIAAAARMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/+xBkLg/AAABpAAAACAAADSAAAAEAAAGkAAAAIAAANIAAAARVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV';

export interface AudioSessionOptions {
  title?: string;
  artist?: string;
  album?: string;
  artwork?: MediaImage[];
  onPlay?: () => void;
  onPause?: () => void;
}

// Singleton state
let audioElement: HTMLAudioElement | null = null;
let initialized = false;
let visibilityHandler: (() => void) | null = null;
let currentOptions: AudioSessionOptions = {};

/**
 * Detect iOS (includes iPad on iOS 13+)
 */
export function isIOS(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent;
  return (
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  );
}

/**
 * Check if the audio session has been initialized
 */
export function isInitialized(): boolean {
  return initialized;
}

function createAudioElement(): HTMLAudioElement {
  const audio = document.createElement('audio');
  audio.src = `data:audio/mp3;base64,${SILENT_MP3}`;
  audio.volume = 0.01;
  audio.muted = false;
  audio.loop = false;
  audio.preload = 'auto';
  audio.setAttribute('playsinline', 'true');
  audio.setAttribute('webkit-playsinline', 'true');
  audio.setAttribute('aria-hidden', 'true');
  audio.style.display = 'none';
  return audio;
}

async function playSilent(): Promise<void> {
  if (!audioElement) return;
  try {
    audioElement.currentTime = 0;
    await audioElement.play();
  } catch {
    // Expected if not triggered by user gesture
  }
}

function applyMediaSession(options: AudioSessionOptions): void {
  if (!('mediaSession' in navigator)) return;

  try {
    if (options.title || options.artist || options.album || options.artwork) {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: options.title ?? '',
        artist: options.artist ?? '',
        album: options.album ?? '',
        artwork: options.artwork,
      });
    }

    navigator.mediaSession.setActionHandler('play', options.onPlay ?? null);
    navigator.mediaSession.setActionHandler('pause', options.onPause ?? null);
  } catch {
    // Media Session API not fully supported
  }
}

function onVisibilityChange(): void {
  if (document.visibilityState === 'visible') {
    playSilent();
  }
}

/**
 * Initialize the iOS audio session.
 * Call from a user gesture (click, touch) for best results.
 */
export async function initIOSAudioSession(
  options: AudioSessionOptions = {}
): Promise<void> {
  if (initialized) return;

  currentOptions = options;

  // Only create audio element on iOS
  if (isIOS() && typeof document !== 'undefined') {
    audioElement = createAudioElement();
    document.body.appendChild(audioElement);
    await playSilent();

    visibilityHandler = onVisibilityChange;
    document.addEventListener('visibilitychange', visibilityHandler);
  }

  // Media Session works on all platforms
  if (typeof navigator !== 'undefined') {
    applyMediaSession(options);
  }

  initialized = true;
}

/**
 * Reclaim audio routing. Call before playing audio,
 * especially after the app was backgrounded.
 */
export async function wakeUp(): Promise<void> {
  if (!initialized) {
    await initIOSAudioSession(currentOptions);
  }
  await playSilent();
}

/**
 * Signal to iOS that playback is active.
 * Shows playing state in Control Center.
 */
export function setPlaying(): void {
  if ('mediaSession' in navigator) {
    try {
      navigator.mediaSession.playbackState = 'playing';
    } catch {}
  }
}

/**
 * Signal to iOS that playback is paused.
 */
export function setPaused(): void {
  if ('mediaSession' in navigator) {
    try {
      navigator.mediaSession.playbackState = 'paused';
    } catch {}
  }
}

/**
 * Update Control Center metadata.
 */
export function updateMetadata(metadata: Partial<AudioSessionOptions>): void {
  currentOptions = { ...currentOptions, ...metadata };
  if (typeof navigator !== 'undefined') {
    applyMediaSession(currentOptions);
  }
}

/**
 * Clean up event listeners and DOM elements.
 */
export function cleanup(): void {
  if (visibilityHandler) {
    document.removeEventListener('visibilitychange', visibilityHandler);
    visibilityHandler = null;
  }

  if (audioElement) {
    audioElement.pause();
    audioElement.remove();
    audioElement = null;
  }

  initialized = false;
  currentOptions = {};
}
