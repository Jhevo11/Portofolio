
(() => {
  "use strict";

  const cache = new Map();

  async function translateOne(text, source, target) {
    if (!text || !text.trim()) return text;

    // Pertahankan spasi asli HTML.
    const leading = text.match(/^\s*/)?.[0] || "";
    const trailing = text.match(/\s*$/)?.[0] || "";
    const content = text.trim();

    const key = `${source}:${target}:${content}`;

    if (cache.has(key)) {
      return leading + cache.get(key) + trailing;
    }

    try {
      const response = await fetch("/api/translate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          text: content,
          source,
          target
        })
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Translation failed"
        );
      }

      const translated = result.translatedText || content;

      console.log("TRANSLATION:", {
        original: content,
        translated: translated
      });

      cache.set(key, translated);

      return leading + translated + trailing;

    } catch (error) {
      console.error("Translation error:", error);

      // Jika gagal, tetap tampilkan teks asli.
      return text;
    }
  }

  async function translateBatch(
    texts,
    source = "id",
    target = "en",
    concurrency = 2
  ) {
    const results = new Array(texts.length);

    let index = 0;

    async function worker() {
      while (true) {
        const currentIndex = index++;

        if (currentIndex >= texts.length) break;

        results[currentIndex] = await translateOne(
          texts[currentIndex],
          source,
          target
        );
      }
    }

    const workerCount = Math.min(
      Math.max(1, concurrency),
      texts.length
    );

    await Promise.all(
      Array.from(
        { length: workerCount },
        () => worker()
      )
    );

    return results;
  }

  window.portfolioTranslator = {
    translateBatch
  };

})();
