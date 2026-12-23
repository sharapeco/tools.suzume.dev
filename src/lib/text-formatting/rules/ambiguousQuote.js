import { findQuoteIssues } from "../europeanPunctuation";

/** @typedef {import('@textlint/types').TextlintRuleContext} RuleContext */
/** @typedef {import('@textlint/ast-node-types').TxtNode} TxtNode */
/** @typedef {import('../europeanPunctuation').PunctuationStyle} PunctuationStyle */

/**
 * 欧文組版で、閉じ引用符かアポストロフィか判定できない ’ などを警告する
 *
 * @param {RuleContext} context
 * @param {{ style?: PunctuationStyle }} [options]
 */
export default function ambiguousQuote(context, options = {}) {
	const { RuleError, Syntax, getSource, report } = context;
	const style = options.style ?? "keep";
	return {
		/** @param {TxtNode} node */
		[Syntax.Document](node) {
			for (const issue of findQuoteIssues(getSource(node), style)) {
				report(node, new RuleError(issue.message, { index: issue.index }));
			}
		},
	};
}
