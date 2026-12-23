import { describe, expect, it } from "vitest";
import {
	findQuoteIssues,
	formatEuropeanPunctuation,
} from "./europeanPunctuation";

const S = "\u2006";
const NB = "\u00A0";

describe("formatEuropeanPunctuation", () => {
	it("keep なら何もしない", () => {
		const text = "Hello ,world .Next « a »";
		expect(formatEuropeanPunctuation(text, "keep")).toBe(text);
	});

	describe("english", () => {
		it.each([
			["Hello ,world . Next", "Hello, world. Next"],
			["Hello .Next", "Hello .Next"],
			["a,b;c:d", "a, b; c: d"],
			["end.  Next", "end. Next"],
			["Really ?!", "Really?!"],
			["Wait...", "Wait..."],
			["Wait...Next", "Wait... Next"],
			["12,345,678", "12,345,678"],
			["3.14 and 3,14", "3.14 and 3,14"],
			["at 12:30", "at 12:30"],
			["see https://example.com.", "see https://example.com."],
			["e.g. this", "e.g. this"],
			["the U.S.A. is", "the U.S.A. is"],
			["Node.js and example.com", "Node.js and example.com"],
			["use .NET now", "use .NET now"],
			["&amp;x", "&amp;x"],
			["said“Hi ”he", "said “Hi” he"],
			["“ Hello, ” she said.", "“Hello,” she said."],
			["He said ‘ yes ’.", "He said ‘yes’."],
			["« Bonjour »", `«${S}Bonjour${S}»`],
			["a«b»c", `a «${S}b${S}» c`],
			["彼は“Hello”と言った", "彼は “Hello” と言った"],
			["彼は “Hello” と言った", "彼は “Hello” と言った"],
			["カナ‘Hi’かな", "カナ ‘Hi’ かな"],
			["𠮷野«Bon»家", `𠮷野 «${S}Bon${S}» 家`],
			["「“Hello”」と、“Hi”。", "「“Hello”」と、“Hi”。"],
			["“日本”", "“日本”"],
			["“ 日本 ”", "“日本”"],
			["彼は“ こんにちは ”と", "彼は “こんにちは” と"],
			["« 𠮷野 »", "«𠮷野»"],
			["“ 「あ」。 ”", "“「あ」。”"],
			["“ Hello ”", "“Hello”"],
			["東京, 大阪", "東京, 大阪"],
			["Name,\tValue", "Name,\tValue"],
			["line one ,\nline two", "line one,\nline two"],
		])("%j → %j", (input, expected) => {
			expect(formatEuropeanPunctuation(input, "english")).toBe(expected);
		});
	});

	describe("’ の扱い", () => {
		it.each([
			["don’t", "don’t"],
			["the ’90s", "the ’90s"],
			["’tis true", "’tis true"],
			["rock ’n’ roll", "rock ’n’ roll"],
			["the students’ books", "the students’ books"],
			["the ‘90s", "the ’90s"],
			["rock ‘n’ roll", "rock ’n’ roll"],
			["‘Tis the season", "’Tis the season"],
			["‘the students’ notes.’", "‘the students’ notes.’"],
			[
				"‘Yes,’ said the students’ teacher",
				"‘Yes,’ said the students’ teacher",
			],
			["‘the students’ books’", "‘the students’ books’"],
		])("%j → %j", (input, expected) => {
			expect(formatEuropeanPunctuation(input, "english")).toBe(expected);
		});
	});

	describe("french", () => {
		it.each([
			["Oui:non", `Oui${NB}: non`],
			["Oui : non", `Oui${NB}: non`],
			["Quoi ?!", `Quoi${S}?!`],
			["Quoi?", `Quoi${S}?`],
			["Oui , non ; peut-être", "Oui, non; peut-être"],
			["« Bonjour ! »", `«${S}Bonjour${S}!${S}»`],
			["à 12:30", "à 12:30"],
		])("%j → %j", (input, expected) => {
			expect(formatEuropeanPunctuation(input, "french")).toBe(expected);
		});
	});

	describe("frenchClassic", () => {
		it.each([
			["a ,b ;c", `a${S}, b${S}; c`],
			["3,14", "3,14"],
			["Oui:non", `Oui${NB}: non`],
		])("%j → %j", (input, expected) => {
			expect(formatEuropeanPunctuation(input, "frenchClassic")).toBe(expected);
		});
	});

	describe("german", () => {
		it.each([
			["Er sagte„ Haus “und", "Er sagte „Haus“ und"],
			["‚ ja ‘", "‚ja‘"],
			["彼は„Haus“と", "彼は „Haus“ と"],
			["» Text «", "»Text«"],
			["wie geht’s ?", "wie geht’s?"],
			["Hallo ,Welt", "Hallo, Welt"],
		])("%j → %j", (input, expected) => {
			expect(formatEuropeanPunctuation(input, "german")).toBe(expected);
		});
	});
});

describe("findQuoteIssues", () => {
	it("keep なら何も返さない", () => {
		expect(findQuoteIssues("‘a b’ c’", "keep")).toEqual([]);
	});

	it("判定できない ’ を返す", () => {
		const text = "‘the students’ books’ and more";
		const issues = findQuoteIssues(text, "english");
		expect(issues.map((x) => x.index)).toEqual([text.indexOf("’")]);
	});

	it("前後が空白の ’ を返す", () => {
		expect(findQuoteIssues("a ’ b", "english").map((x) => x.index)).toEqual([
			2,
		]);
	});

	it("誤変換された ‘ を返す", () => {
		expect(findQuoteIssues("the ‘90s", "english").map((x) => x.index)).toEqual([
			4,
		]);
	});

	it("問題がなければ空", () => {
		expect(
			findQuoteIssues("‘the students’ notes.’ don’t ’90s", "english"),
		).toEqual([]);
	});

	it("ドイツ語式では ’ はアポストロフィ", () => {
		expect(findQuoteIssues("‚a b’ c’", "german")).toEqual([]);
	});
});
