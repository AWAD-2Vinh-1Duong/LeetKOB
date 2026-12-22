/** @typedef {{ event: string, data: string }} ServerEvent */

/**
 * Reads a `text/event-stream` body and calls `onEvent` for each event. A chunk may end in
 * the middle of an event or of a UTF-8 character. Comment lines (pings) are skipped.
 * @param {ReadableStream<Uint8Array>} body
 * @param {(event: ServerEvent) => void} onEvent
 * @param {() => void} [onChunk] called for any bytes, pings too
 * @returns {Promise<void>} resolves when the body ends
 */
export async function readEvents(body, onEvent, onChunk) {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return;
    onChunk?.();
    buffer += decoder.decode(value, { stream: true });
    const blocks = buffer.split('\n\n');
    buffer = blocks.pop() ?? '';
    for (const block of blocks) {
      let event = 'message';
      const data = [];
      for (const line of block.split('\n')) {
        if (line.startsWith('event:')) event = line.slice(6).trim();
        if (line.startsWith('data:'))
          data.push(line.slice(5).replace(/^ /, ''));
      }
      if (data.length > 0) onEvent({ event, data: data.join('\n') });
    }
  }
}
