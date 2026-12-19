import { describe, expect, it } from "vitest";
import { cleanAsteriskFormatting, isImageGenerationRequest } from "./pareek";

describe("chat answer formatting", () => {
	it("removes decorative asterisk bullets and emphasis but preserves code operators", () => {
		const answer = [
			"* First point",
			"Use **bold** and *italic words* as plain text.",
			"The expression x * y * z remains unchanged.",
			"```python",
			"result = left * right",
			"```",
		].join("\n");
		expect(cleanAsteriskFormatting(answer)).toBe([
			"• First point",
			"Use bold and italic words as plain text.",
			"The expression x * y * z remains unchanged.",
			"```python",
			"result = left * right",
			"```",
		].join("\n"));
  });
});

describe("image generation request detection", () => {
	it("recognizes common English, Hinglish and Hindi requests", () => {
		expect(isImageGenerationRequest("Please generate an image of a mountain lake")).toBe(true);
		expect(isImageGenerationRequest("Mere liye sunset ki image bna ke de")).toBe(true);
		expect(isImageGenerationRequest("बिल्ली की तस्वीर बना दो")).toBe(true);
	});

	it("does not start image generation for a how-to question", () => {
		expect(isImageGenerationRequest("How do I generate an image with Python?")).toBe(false);
	});
});
