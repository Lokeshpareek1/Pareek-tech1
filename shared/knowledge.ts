export interface KnowledgeNote {
  title: string;
  content: string;
}

const STOP_WORDS = new Set([
	"a", "an", "and", "are", "as", "at", "be", "been", "but", "by", "can", "could", "did", "do", "does", "for", "from", "how", "i", "in", "is", "it", "me", "my", "of", "on", "or", "please", "say", "tell", "that", "the", "this", "to", "was", "what", "when", "where", "which", "who", "why", "with", "would", "you", "your",
	"aap", "aur", "batao", "bataiye", "hai", "hain", "ho", "ka", "kar", "karein", "karo", "ke", "ki", "ko", "kya", "mai", "mein", "mujhe", "par", "se", "tha", "thi", "the", "unka", "unki",
	"आप", "और", "बताओ", "बताइए", "बताएं", "बारे", "भी", "एक", "कर", "करें", "करो", "का", "की", "के", "को", "कहाँ", "कब", "क्यों", "कैसे", "क्या", "कि", "कीजिए", "मैं", "में", "मेरा", "मेरी", "मुझे", "यह", "इस", "उस", "से", "है", "हैं", "हो", "था", "थी", "थे", "पर", "लिए", "तो", "आपको",
]);

function words(value: string): string[] {
  return value.normalize("NFKC").toLocaleLowerCase().match(/[\p{L}\p{N}]{2,}/gu) || [];
}

function normalizePhrase(value: string): string {
  return words(value).join(" ");
}

export function rankKnowledgeNotes<T extends KnowledgeNote>(
	notes: T[],
	question: string,
	limit = 8,
	contextQuestions: string[] = [],
): T[] {
	const terms = [...new Set(words(question).filter((term) => !STOP_WORDS.has(term)))].slice(0, 40);
	const questionTerms = new Set(terms);
	const contextTerms = [...new Set(words(contextQuestions.join(" ")).filter((term) => !STOP_WORDS.has(term) && !questionTerms.has(term)))].slice(0, 40);
	if (!terms.length && !contextTerms.length) return [];

	const phrase = normalizePhrase(question);
	const documentFrequency = new Map<string, number>();
	for (const note of notes) {
		for (const term of new Set([...words(note.title), ...words(note.content)])) {
			documentFrequency.set(term, (documentFrequency.get(term) || 0) + 1);
		}
	}
	const inverseFrequency = (term: string) => Math.log(1 + (notes.length + 1) / ((documentFrequency.get(term) || 0) + 0.5));
	return notes
		.map((note, index) => {
			const titleWords = new Set(words(note.title));
			const counts = new Map<string, number>();
			for (const token of words(note.content)) counts.set(token, (counts.get(token) || 0) + 1);
			let score = 0;
			let matched = 0;
			for (const term of terms) {
				const titleMatch = titleWords.has(term);
				const count = counts.get(term) || 0;
				if (titleMatch || count > 0) matched += 1;
				const weight = inverseFrequency(term);
				if (titleMatch) score += 5 * weight;
				if (count > 0) score += (2 + Math.min(count - 1, 3)) * weight;
			}
			let contextMatched = 0;
			for (const term of contextTerms) {
				const titleMatch = titleWords.has(term);
				const count = counts.get(term) || 0;
				if (titleMatch || count > 0) contextMatched += 1;
				const weight = inverseFrequency(term) * 0.35;
				if (titleMatch) score += 5 * weight;
				if (count > 0) score += (2 + Math.min(count - 1, 3)) * weight;
			}
			if (phrase.length >= 8 && normalizePhrase(`${note.title} ${note.content}`).includes(phrase)) score += 8;
			if (matched) score += (matched / terms.length) * 4;
			if (contextMatched && contextTerms.length) score += (contextMatched / contextTerms.length) * 0.5;
			return { note, index, score, matched: matched + contextMatched };
		})
    .filter((item) => item.matched > 0)
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .slice(0, Math.max(0, limit))
    .map(({ note }) => note);
}

export function makePdfSourceTitle(filename: string, id: string): string {
  const safeFilename = filename.replace(/[\\/\r\n]/g, "_").slice(0, 120) || "uploaded-document.pdf";
  return `PDF: ${safeFilename} [${id}]`;
}

export function pdfChunkTitle(sourceTitle: string, index: number, total: number): string {
  return `${sourceTitle} · ${index}/${total}`;
}

export function parsePdfChunkTitle(title: string): { sourceTitle: string; name: string; index: number; total: number } | null {
  const current = /^PDF: (.+?) \[([a-f0-9]{8})\] · (\d+)\/(\d+)$/.exec(title);
  if (current) return { sourceTitle: `PDF: ${current[1]} [${current[2]}]`, name: current[1], index: Number(current[3]), total: Number(current[4]) };
  const legacy = /^PDF: (.+?) · (\d+)\/(\d+)$/.exec(title);
  if (legacy) return { sourceTitle: `PDF: ${legacy[1]}`, name: legacy[1], index: Number(legacy[2]), total: Number(legacy[3]) };
  return null;
}

export function knowledgeSourceLabel(title: string): string {
	const pdf = parsePdfChunkTitle(title);
	if (!pdf) return title;
	const current = /^PDF: .+? \[([a-f0-9]{8})\] · \d+\/\d+$/.exec(title);
	return current ? `${pdf.name} · ${current[1]}` : pdf.name;
}

export function chunkPdfText(text: string, chunkSize = 2_200, overlap = 180): string[] {
  const normalized = text.trim();
  if (!normalized) return [];
  const step = Math.max(1, chunkSize - overlap);
  const chunks: string[] = [];
  for (let start = 0; start < normalized.length; start += step) {
    chunks.push(normalized.slice(start, start + chunkSize));
  }
  return chunks;
}
