/**
 * 分词测试脚本
 * 测试不同分词器对 "言葉足らず愛を" 的分词结果
 */

const testText = "言葉足らず愛を";

interface Token {
  surface: string;
  reading?: string;
  pos?: string;
  baseForm?: string;
  startIndex: number;
  endIndex: number;
}

/**
 * 测试 LLM API 分词
 */
async function testLLMAPI(text: string): Promise<Token[]> {
  try {
    const ports = [3001];
    let lastError: Error | null = null;

    for (const port of ports) {
      try {
        const baseUrl = `http://localhost:${port}`;
        const response = await fetch(`${baseUrl}/api/tokenize`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text }),
        });

        if (response.ok) {
          const data = await response.json();
          return data.tokens || [];
        } else {
          const error = await response.json().catch(() => ({}));
          lastError = new Error(
            `LLM API failed: ${response.status} - ${JSON.stringify(error)}`
          );
        }
      } catch (err) {
        lastError = err instanceof Error ? err : new Error(String(err));
        continue;
      }
    }

    throw lastError || new Error("LLM API not available on any port");
  } catch (error) {
    console.error("LLM API 测试失败:", error);
    throw error;
  }
}

/**
 * 格式化输出分词结果
 */
function formatTokens(tokens: Token[], label: string) {
  console.log(`\n${"=".repeat(60)}`);
  console.log(`${label}`);
  console.log(`${"=".repeat(60)}`);
  console.log(`原文: ${testText}`);
  console.log(`分词数量: ${tokens.length}`);
  console.log(`\n分词结果:`);

  tokens.forEach((token, index) => {
    const segment = testText.substring(token.startIndex, token.endIndex);
    console.log(`  [${index + 1}] ${segment}`);
    console.log(`      表層形: ${token.surface}`);
    if (token.reading) {
      console.log(`      読み: ${token.reading}`);
    }
    if (token.pos) {
      console.log(`      品詞: ${token.pos}`);
    }
    if (token.baseForm && token.baseForm !== token.surface) {
      console.log(`      原形: ${token.baseForm}`);
    }
    console.log(`      位置: [${token.startIndex}, ${token.endIndex})`);
    console.log("");
  });

  // 显示完整的分词结果
  const segments = tokens.map((t) => t.surface).join(" | ");
  console.log(`完整分词: ${segments}`);
}

/**
 * 比较不同分词器的结果
 */
function compareResults(results: Array<{ label: string; tokens: Token[] }>) {
  console.log(`\n${"=".repeat(60)}`);
  console.log("分词结果比较");
  console.log(`${"=".repeat(60)}`);

  // 比较分词数量
  console.log("\n分词数量比较:");
  results.forEach(({ label, tokens }) => {
    console.log(`  ${label}: ${tokens.length} 个词`);
  });

  // 比较分词结果
  console.log("\n分词结果比较:");
  results.forEach(({ label, tokens }) => {
    const segments = tokens.map((t) => t.surface).join(" | ");
    console.log(`  ${label}: ${segments}`);
  });

  // 检查是否有差异
  const allSegments = results.map(({ tokens }) =>
    tokens.map((t) => t.surface).join("|")
  );
  const uniqueSegments = new Set(allSegments);

  if (uniqueSegments.size > 1) {
    console.log("\n⚠️  不同分词器的结果存在差异！");
  } else {
    console.log("\n✅ 所有分词器的结果一致");
  }
}

/**
 * 主测试函数
 */
async function main() {
  console.log("开始测试分词功能...");
  console.log(`测试文本: "${testText}"`);
  console.log(`预期分词: 言葉 | 足らず | 愛 | を`);
  console.log(`或者: 言葉足らず | 愛 | を`);

  const results: Array<{ label: string; tokens: Token[] }> = [];

  // 测试 LLM API
  try {
    console.log("\n正在测试 LLM API...");
    const llmTokens = await testLLMAPI(testText);
    formatTokens(llmTokens, "LLM API 分词结果");
    results.push({ label: "LLM API", tokens: llmTokens });
  } catch (error) {
    console.error("LLM API 测试失败:", error);
  }


  // 比较结果
  if (results.length > 0) {
    compareResults(results);
  } else {
    console.error("\n❌ 所有分词器测试都失败了");
    process.exit(1);
  }

  console.log(`\n${"=".repeat(60)}`);
  console.log("测试完成");
  console.log(`${"=".repeat(60)}`);
}

// 运行测试
main().catch((error) => {
  console.error("测试执行失败:", error);
  process.exit(1);
});
