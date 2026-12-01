// 假的模型服务器：模仿 DeepSeek/OpenAI 的 SSE 流式返回
// 用途：在没有真实 API Key 的情况下验证流式转发是否正常
// 运行：node scripts/mock-ai.mjs
import { createServer } from "node:http";

const PORT = 8787;

const server = createServer(async (req, res) => {
  if (req.method !== "POST" || !req.url?.includes("/chat/completions")) {
    res.writeHead(404).end("not found");
    return;
  }

  // 把请求体读掉（真实服务会解析 messages，这里不需要）
  await new Promise((resolve) => {
    req.on("data", () => {});
    req.on("end", resolve);
  });

  res.writeHead(200, {
    "Content-Type": "text/event-stream; charset=utf-8",
    "Cache-Control": "no-cache",
    Connection: "keep-alive",
  });

  const pieces = ["「token」", "是模型", "处理文本", "的最小单位。", "（模拟回答）"];

  for (const piece of pieces) {
    const payload = { choices: [{ delta: { content: piece } }] };
    res.write(`data: ${JSON.stringify(payload)}\n\n`);
    await new Promise((r) => setTimeout(r, 120));
  }

  res.write("data: [DONE]\n\n");
  res.end();
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`mock-ai 正在 http://127.0.0.1:${PORT} 监听`);
});
