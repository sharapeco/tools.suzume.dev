import { describe, expect, it } from "vitest";
import { formatRuleGroups, formatRules } from "./formatRules";

/**
 * @param {string} id
 * @param {string} option
 * @param {string} text
 */
function apply(id, option, text) {
	const rule = formatRules.find((r) => r.id === id);
	if (!rule) throw new Error(`rule not found: ${id}`);
	return rule.fn(text, option);
}

describe("formatRules", () => {
	it("すべてのルールがいずれかのグループに属する", () => {
		const ids = formatRuleGroups.map((g) => g.id);
		for (const rule of formatRules) {
			expect(ids).toContain(rule.group);
		}
	});
});

describe("和文約物スペース", () => {
	it.each([
		["remove", "東京、 大阪。　　次", "東京、大阪。次"],
		["remove", "注意： 危険； 走る", "注意：危険；走る"],
		["remove", "です。 \n次", "です。 \n次"],
		["insert", "東京、大阪：  次", "東京、 大阪： 次"],
		["insert", "東京、　大阪", "東京、 大阪"],
		["insert", "「はい。」", "「はい。」"],
		["insert", "「はい。 」", "「はい。 」"],
		["insert", "です。 ", "です。 "],
		["insert", "a,b", "a,b"],
		["keep", "東京、 大阪", "東京、 大阪"],
	])("%s: %j → %j", (option, input, expected) => {
		expect(apply("japanese-punctuation-spacing", option, input)).toBe(expected);
	});
});

describe("！？スペース", () => {
	it.each([
		["fullwidth", "えっ！ 本当？  うそ！？ だ", "えっ！　本当？　うそ！？　だ"],
		["halfwidth", "えっ！　本当", "えっ！ 本当"],
		["halfwidth", "えっ！本当", "えっ！本当"],
		["fullwidth", "本当？ ", "本当？ "],
		["fullwidth", "Hi! there", "Hi! there"],
		["keep", "えっ！ 本当", "えっ！ 本当"],
	])("%s: %j → %j", (option, input, expected) => {
		expect(apply("exclamation-question-spacing", option, input)).toBe(expected);
	});
});
