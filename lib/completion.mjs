// Decode only public answer deltas. Do not forward provider metadata or reasoning.
export async function completion(result, emit) {
  if (!result.headers.get('content-type')?.includes('text/event-stream')) {
    const choice = (await result.json()).choices?.[0];
    if (choice?.finish_reason && choice.finish_reason !== 'stop') throw Error('Incomplete reply');
    return choice?.message?.content;
  }
  let answer = '', buffer = '', stopped = false;
  const decoder = new TextDecoder('utf-8', { fatal: true });
  for await (const bytes of result.body) {
    buffer += decoder.decode(bytes, { stream: true });
    if (buffer.length > 524288) throw Error('Oversized stream');
    const lines = buffer.split('\n');
    buffer = lines.pop();
    for (const line of lines) {
      if (!line.startsWith('data:')) continue;
      const payload = line.slice(5).trim();
      if (payload === '[DONE]' && stopped && answer.trim()) return answer;
      const event = JSON.parse(payload);
      if (event.error) throw Error('Upstream error');
      const choice = event.choices?.[0];
      const part = choice?.delta?.content;
      if (part) {
        if (stopped || typeof part !== 'string' || answer.length + part.length > 20000) throw Error('Invalid delta');
        answer += part;
        emit(part);
      }
      if (choice?.finish_reason) {
        if (choice.finish_reason !== 'stop') throw Error('Incomplete reply');
        stopped = true;
      }
    }
  }
  throw Error('Stream ended unexpectedly');
}
