/**
 * 欧文約物のスペーシング調整
 *
 * @typedef {"keep" | "english" | "french" | "frenchClassic" | "german"} PunctuationStyle
 * @typedef {"open" | "close" | "apostrophe" | "ambiguous" | "stray"} QuoteRole
 * @typedef {{ index: number, length: number, message: string }} QuoteIssue
 */

const SIXTH = "\u2006";
const NBSP = "\u00A0";

/** 調整対象とする水平空白（タブ・全角スペースは対象外） */
const SPACE_RE = /[ \u00A0\u2000-\u200A\u202F]/;
const PUNCT = ",.:;!?";

/** ’ の誤変換として補正する ‘ の後続パターン */
const ELISION_RE =
	/(^|[\s([{“”"«»‹›„])‘(?=(?:\d\ds|tis|twas|twere|twill|twould|em|n’|cause|til|bout|nuff|gainst)(?![\p{L}\p{N}]))/giu;

/**
 * @param {PunctuationStyle} style
 */
function quoteTable(style) {
	if (style === "german") {
		return {
			open: "„‚»›",
			close: "“‘«‹",
			sixthInside: "",
		};
	}
	return {
		open: "“‘«‹",
		close: "”’»›",
		sixthInside: "«»‹›",
	};
}

/** @param {string | undefined} c */
function isLetter(c) {
	return (
		c != null &&
		/[\p{Script=Latin}\p{Script=Greek}\p{Script=Cyrillic}]/u.test(c) &&
		!/[Ａ-Ｚａ-ｚ]/.test(c)
	);
}

/** @param {string | undefined} c */
function isDigit(c) {
	return c != null && c >= "0" && c <= "9";
}

/** @param {string | undefined} c */
function isAlnum(c) {
	return isLetter(c) || isDigit(c);
}

/** @param {string | undefined} c */
function isUpper(c) {
	return c != null && /\p{Lu}/u.test(c);
}

/** @param {string | undefined} c */
function isSpace(c) {
	return c != null && SPACE_RE.test(c);
}

/**
 * 和文側（CJK、サロゲート、全角形）の文字。隣接する側のスペースは変更しない
 * @param {string | undefined} c
 */
function isCJK(c) {
	return (
		c != null &&
		/[\u2E80-\u9FFF\uAC00-\uD7AF\uD800-\uDFFF\uF900-\uFAFF\uFE30-\uFE4F\uFF00-\uFFEF]/.test(
			c,
		)
	);
}

/**
 * 和文の文字（漢字・かな）。約物（、。「」など）は含まない
 * @param {string} c 1文字（サロゲートペアを含む）
 */
function isJapaneseLetter(c) {
	return /^[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}々〆ー]$/u.test(
		c,
	);
}

/**
 * 空行区切りの段落の範囲を返す
 * @param {string} text
 * @returns {[number, number][]}
 */
function paragraphRanges(text) {
	/** @type {[number, number][]} */
	const ranges = [];
	let start = 0;
	for (const m of text.matchAll(/\n[^\S\n]*\n\s*/g)) {
		ranges.push([start, m.index]);
		start = m.index + m[0].length;
	}
	ranges.push([start, text.length]);
	return ranges;
}

/**
 * 誤変換された ‘ を ’ に補正する（‘90s → ’90s, rock ‘n’ roll → rock ’n’ roll）
 * @param {string} text
 */
function fixElisions(text) {
	return text.replace(ELISION_RE, "$1’");
}

/**
 * 引用符・アポストロフィの役割を判定する
 *
 * @param {string} text
 * @param {PunctuationStyle} style
 * @returns {Map<number, QuoteRole>}
 */
export function classifyQuotes(text, style) {
	const { open, close } = quoteTable(style);
	/** @type {Map<number, QuoteRole>} */
	const roles = new Map();

	for (let i = 0; i < text.length; i++) {
		const c = text[i];
		if (style !== "german" && c === "’") continue; // 後で段落ごとに判定
		if (c === "’") {
			roles.set(i, "apostrophe");
		} else if (open.includes(c)) {
			roles.set(i, "open");
		} else if (close.includes(c)) {
			roles.set(i, "close");
		}
	}
	if (style === "german") return roles;

	for (const [start, end] of paragraphRanges(text)) {
		classifySingleQuotes(text, start, end, roles);
	}
	return roles;
}

/**
 * 英語・フランス語式で ’ が閉じ引用符かアポストロフィかを判定する
 *
 * @param {string} text
 * @param {number} start
 * @param {number} end
 * @param {Map<number, QuoteRole>} roles
 */
function classifySingleQuotes(text, start, end, roles) {
	/** 直前の ‘ が開いたあとの閉じ候補 */
	/** @type {number[]} */
	let candidates = [];
	let opened = false;

	const resolve = () => {
		if (!opened || candidates.length === 0) {
			for (const i of candidates) roles.set(i, "apostrophe");
		} else if (candidates.length === 1) {
			roles.set(candidates[0], "close");
		} else {
			// 句読点に接している候補は閉じ引用符らしい
			const strong = candidates.filter((i) => {
				const prev = text[i - 1];
				const next = text[i + 1];
				return (
					PUNCT.includes(prev) ||
					(next != null && PUNCT.includes(next)) ||
					i + 1 >= end
				);
			});
			if (strong.length === 1) {
				for (const i of candidates) {
					roles.set(i, i === strong[0] ? "close" : "apostrophe");
				}
			} else {
				const last = candidates[candidates.length - 1];
				for (const i of candidates) {
					roles.set(i, i === last ? "close" : "ambiguous");
				}
			}
		}
		candidates = [];
	};

	for (let i = start; i < end; i++) {
		const c = text[i];
		if (c === "‘") {
			resolve();
			opened = true;
		} else if (c === "’") {
			const prev = i > start ? text[i - 1] : undefined;
			const next = i + 1 < end ? text[i + 1] : undefined;
			const prevBlank = prev == null || /\s/.test(prev);
			if (isAlnum(next)) {
				roles.set(i, "apostrophe");
			} else if (prevBlank && !opened) {
				roles.set(i, "stray");
			} else {
				candidates.push(i);
			}
		}
	}
	resolve();
}

/**
 * lint 用: 判定できない引用符を返す
 *
 * @param {string} text
 * @param {PunctuationStyle} style
 * @returns {QuoteIssue[]}
 */
export function findQuoteIssues(text, style) {
	if (style === "keep" || !style) return [];
	/** @type {QuoteIssue[]} */
	const issues = [];
	for (const m of text.matchAll(ELISION_RE)) {
		issues.push({
			index: m.index + m[1].length,
			length: 1,
			message: "アポストロフィには ’ を使います（整形で修正されます）",
		});
	}
	const roles = classifyQuotes(fixElisions(text), style);
	for (const [index, role] of roles) {
		if (role === "ambiguous") {
			issues.push({
				index,
				length: 1,
				message:
					"’ が引用符の閉じかアポストロフィか判定できません。意図どおりか確認してください",
			});
		} else if (role === "stray") {
			issues.push({
				index,
				length: 1,
				message:
					"前後にスペースのある ’ です。引用符かアポストロフィか確認してください",
			});
		}
	}
	return issues.sort((a, b) => a.index - b.index);
}

/**
 * @typedef {{ space: string, priority: number, insert: boolean }} Requirement
 * space: "" なら削除、それ以外はその文字に置き換える
 * priority: 大きいほうを採用（3: 引用符の内側, 2: 約物の前, 1: 約物の後・引用符の外側）
 * insert: スペースがないときに挿入するか
 */

/**
 * 欧文約物のスペーシングを調整する
 *
 * @param {string} input
 * @param {PunctuationStyle} style
 * @returns {string}
 */
export function formatEuropeanPunctuation(input, style) {
	if (style === "keep" || !style) return input;

	const text = fixElisions(input);
	const roles = classifyQuotes(text, style);
	const { sixthInside } = quoteTable(style);
	const french = style === "french" || style === "frenchClassic";

	/** @param {number} i */
	const role = (i) => roles.get(i);
	/** @param {number} i */
	const isPunct = (i) => PUNCT.includes(text[i]) && text[i] != null;
	/** @param {number} i */
	const isOpenQuote = (i) => role(i) === "open";
	/** @param {number} i */
	const isCloseQuote = (i) => role(i) === "close";
	/** @param {number} i */
	const isMark = (i) => isPunct(i) || isOpenQuote(i) || isCloseQuote(i);
	/** 語の一部とみなす文字（約物の前のスペースを削除する対象） */
	/** @param {number} i */
	const isWordLike = (i) =>
		isAlnum(text[i]) ||
		")]}".includes(text[i]) ||
		isCloseQuote(i) ||
		role(i) === "apostrophe" ||
		role(i) === "ambiguous";

	/**
	 * 変更してはいけない約物（桁区切り、URL、文字参照など）
	 * @param {number} i
	 */
	const isExempt = (i) => {
		const c = text[i];
		const prev = text[i - 1];
		const next = text[i + 1];
		if (",.:".includes(c) && isDigit(prev) && isDigit(next)) return true;
		if (c === ":" && next === "/") return true;
		if (c === "." && isSpace(prev) && isAlnum(next)) return true; // .NET, .5
		if (
			c === ";" &&
			/&(?:#\d+|#x[0-9a-f]+|[a-z][a-z0-9]*)$/i.test(text.slice(0, i))
		)
			return true;
		return false;
	};

	/**
	 * L の直後に対する要求
	 * @param {number} l
	 * @param {number} r
	 * @returns {Requirement | null}
	 */
	const rightOf = (l, r) => {
		if (isOpenQuote(l)) {
			const inside = sixthInside.includes(text[l]) ? SIXTH : "";
			return { space: inside, priority: 3, insert: true };
		}
		if (isCloseQuote(l)) {
			if (isWordLike(r) || isOpenQuote(r)) {
				return {
					space: " ",
					priority: 1,
					insert: isAlnum(text[r]) || isOpenQuote(r),
				};
			}
			return null;
		}
		if (isPunct(l)) {
			if (isPunct(r) || ")]}".includes(text[r])) return null;
			const c = text[l];
			let insert = false;
			if (c === ".") {
				let k = l - 1;
				while (text[k] === ".") k--;
				let len = 0;
				while (isLetter(text[k])) {
					len++;
					k--;
				}
				insert = (isUpper(text[r]) || isOpenQuote(r)) && len >= 2;
			} else {
				insert = isLetter(text[r]) || isOpenQuote(r);
			}
			return { space: " ", priority: 1, insert };
		}
		return null;
	};

	/**
	 * R の直前に対する要求
	 * @param {number} l
	 * @param {number} r
	 * @returns {Requirement | null}
	 */
	const leftOf = (l, r) => {
		if (isCloseQuote(r)) {
			const inside = sixthInside.includes(text[r]) ? SIXTH : "";
			return { space: inside, priority: 3, insert: true };
		}
		if (isOpenQuote(r)) {
			if (isWordLike(l)) {
				return { space: " ", priority: 1, insert: isAlnum(text[l]) };
			}
			return null;
		}
		if (isPunct(r)) {
			if (!isWordLike(l)) return null;
			const c = text[r];
			if (french && c === ":")
				return { space: NBSP, priority: 2, insert: true };
			if (french && (c === "!" || c === "?")) {
				return { space: SIXTH, priority: 2, insert: true };
			}
			if (style === "frenchClassic" && (c === "," || c === ";")) {
				return { space: SIXTH, priority: 2, insert: true };
			}
			return { space: "", priority: 2, insert: false };
		}
		return null;
	};

	let out = "";
	let i = 0;
	while (i < text.length) {
		const c = text[i];
		out += c;
		if (isSpace(c) || c === "\n") {
			i++;
			continue;
		}
		let j = i + 1;
		while (isSpace(text[j])) j++;
		if (j >= text.length || /\s/.test(text[j])) {
			// 行末・タブ・全角スペースなどの手前: そのまま
			out += text.slice(i + 1, j);
			i = j;
			continue;
		}
		const spaces = text.slice(i + 1, j);
		out += decide(i, j, spaces);
		i = j;
	}
	return out;

	/**
	 * i の位置から始まる1文字（サロゲートペア対応）
	 * @param {number} i
	 */
	function charAt(i) {
		return String.fromCodePoint(text.codePointAt(i) ?? 0);
	}

	/**
	 * i の位置の直前の1文字（サロゲートペア対応）
	 * @param {number} i
	 */
	function charBefore(i) {
		const low = text.charCodeAt(i - 1);
		if (low >= 0xdc00 && low <= 0xdfff && i >= 2) return text.slice(i - 2, i);
		return text.slice(i - 1, i);
	}

	/**
	 * @param {number} l
	 * @param {number} r
	 * @param {string} spaces
	 */
	function decide(l, r, spaces) {
		if (!isMark(l) && !isMark(r)) return spaces;
		if (/\s/.test(text[l])) return spaces;
		// 引用符の外側が和文で、スペースがなければ入れる
		if (spaces === "") {
			if (isOpenQuote(r) && isJapaneseLetter(charBefore(l + 1))) return " ";
			if (isCloseQuote(l) && isJapaneseLetter(charAt(r))) return " ";
		}
		// 引用符の内側が和文なら、スペースを削除する
		if (isOpenQuote(l) && isCJK(text[r])) return "";
		if (isCloseQuote(r) && isCJK(text[l])) return "";
		if (isCJK(text[l]) || isCJK(text[r])) return spaces;
		if ((isPunct(l) && isExempt(l)) || (isPunct(r) && isExempt(r))) {
			return spaces;
		}
		const a = rightOf(l, r);
		const b = leftOf(l, r);
		const req = !a ? b : !b ? a : a.priority >= b.priority ? a : b;
		if (!req) return spaces;
		if (req.space === "") return "";
		if (spaces === "" && !req.insert) return "";
		return req.space;
	}
}
