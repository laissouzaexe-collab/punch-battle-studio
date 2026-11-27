export class OpenAICompatibleProvider {
  constructor(config) {
    this.config = config;
    this.nextRequestAt = 0;
    this.intervalMs = Math.ceil(60_000 / config.requestsPerMinute);
  }

  async complete({ model, system, user }) {
    if (!this.config.apiKey) throw new Error("AI_API_KEY não configurada. Copie .env.example para .env e adicione uma chave de API.");
    if (!model) throw new Error("Nenhum modelo definido. Configure AI_MODEL ou um modelo por departamento.");
    let lastError;
    for (let attempt = 0; attempt <= this.config.maxRetries; attempt++) {
      await this.waitForSlot();
      try {
        const response = await fetch(`${this.config.baseUrl}/chat/completions`, {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${this.config.apiKey}`,
            "Content-Type": "application/json",
            "HTTP-Referer": "https://github.com/laissouzaexe-collab/punch-battle-studio",
            "X-Title": "Punch Battle Studio"
          },
          body: JSON.stringify({
            model,
            messages: [
              { role: "system", content: system },
              { role: "user", content: user }
            ],
            temperature: this.config.temperature,
            max_tokens: this.config.maxOutputTokens,
            stream: false
          }),
          signal: AbortSignal.timeout(120_000)
        });
        const payload = await response.json().catch(() => ({}));
        if (!response.ok) {
          const message = payload?.error?.message || payload?.message || response.statusText;
          const error = new Error(`Provider HTTP ${response.status}: ${message}`);
          error.status = response.status;
          if (![408, 409, 429, 500, 502, 503, 504].includes(response.status)) throw error;
          lastError = error;
        } else {
          const content = payload?.choices?.[0]?.message?.content;
          if (typeof content !== "string" || !content.trim()) {
            throw new Error("O provedor respondeu sem texto em choices[0].message.content.");
          }
          return {
            content: content.trim(),
            model: payload.model || model,
            usage: payload.usage || null,
            providerRequestId: payload.id || null
          };
        }
      } catch (error) {
        lastError = error;
        if (error.status && ![408, 409, 429, 500, 502, 503, 504].includes(error.status)) throw error;
      }
      if (attempt < this.config.maxRetries) {
        const retryAfter = Number(lastError?.retryAfter || 0);
        const delay = retryAfter > 0 ? retryAfter * 1000 : Math.min(30_000, 1500 * (2 ** attempt));
        await sleep(delay);
      }
    }
    throw lastError || new Error("Falha desconhecida no provedor.");
  }

  async waitForSlot() {
    const now = Date.now();
    const scheduled = Math.max(now, this.nextRequestAt);
    this.nextRequestAt = scheduled + this.intervalMs;
    if (scheduled > now) await sleep(scheduled - now);
  }
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}
