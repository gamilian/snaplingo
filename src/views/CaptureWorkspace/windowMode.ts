import { isCaptureMode, type CaptureLaunch } from '../../domain/capture';

export const CAPTURE_WINDOW_LABEL = 'capture';

export function readCaptureLaunch(search: string): CaptureLaunch | null {
  const params = new URLSearchParams(search);
  if (params.get('window') !== CAPTURE_WINDOW_LABEL) return null;

  const mode = params.get('mode');
  if (!isCaptureMode(mode)) return null;

  return {
    mode,
    sessionId: params.get('sessionId') || undefined,
  };
}
