/**
 * Shared Observer / Pub-Sub helpers for cross-environment storage synchronization
 * (Electron IPC, Vite Dev Server HMR, and multi-tab BroadcastChannel).
 */

interface ViteHotContext {
  on: (event: string, cb: (data: unknown) => void) => void;
  off: (event: string, cb: (data: unknown) => void) => void;
}

function getViteHot(): ViteHotContext | undefined {
  return (import.meta as ImportMeta & { hot?: ViteHotContext }).hot;
}

export function subscribeToHmrEvent(
  event: string,
  handler: (data: unknown) => void
): () => void {
  const hot = getViteHot();
  if (!hot) return () => {};
  hot.on(event, handler);
  return () => hot.off(event, handler);
}

export function subscribeToBroadcastMessage(
  channel: BroadcastChannel | null,
  handler: (data: unknown) => void
): () => void {
  if (!channel) return () => {};
  const listener = (event: MessageEvent) => handler(event.data);
  channel.addEventListener('message', listener);
  return () => channel.removeEventListener('message', listener);
}
