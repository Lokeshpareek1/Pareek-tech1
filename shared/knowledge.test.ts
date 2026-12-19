import { describe, expect, it } from "vitest";
import { chunkPdfText, knowledgeSourceLabel, makePdfSourceTitle, parsePdfChunkTitle, pdfChunkTitle, rankKnowledgeNotes } from "./knowledge";

describe("knowledge library", () => {
  it("ranks relevant English passages over unrelated material", () => {
    const notes = [
      { title: "Chemistry / Acids", content: "Acids have a pH below seven and turn blue litmus red." },
      { title: "Career planning", content: "Choose skills by combining your interests with job demand." },
      { title: "Chemistry / Bases", content: "Bases have a pH above seven and turn red litmus blue." },
    ];
    expect(rankKnowledgeNotes(notes, "How do acids affect blue litmus?", 2).map((note) => note.title)).toEqual([
      "Chemistry / Acids",
      "Chemistry / Bases",
    ]);
  });

	it("matches questions written in Devanagari", () => {
		const notes = [
			{ title: "Career guide", content: "Choose a career by exploring your interests and strengths." },
			{ title: "भारतीय संविधान", content: "अनुच्छेद 21 जीवन और व्यक्तिगत स्वतंत्रता के अधिकार की रक्षा करता है।" },
		];
		expect(rankKnowledgeNotes(notes, "संविधान अनुच्छेद 21 जीवन स्वतंत्रता", 1)[0]?.title).toBe("भारतीय संविधान");
	});

	it("ignores common Hindi-script filler when matching the document topic", () => {
		const notes = [
			{ title: "Career guide", content: "करियर चुनने के लिए रुचियों और क्षमताओं पर विचार करें।" },
			{ title: "भारतीय संविधान", content: "अनुच्छेद 21 जीवन और व्यक्तिगत स्वतंत्रता के अधिकार की रक्षा करता है।" },
		];
		expect(rankKnowledgeNotes(notes, "क्या आप संविधान के अनुच्छेद 21 के बारे में बता सकते हैं?", 1)[0]?.title).toBe("भारतीय संविधान");
	});

	it("weights rare identifying terms above generic terms repeated across notes", () => {
		const generic = Array.from({ length: 20 }, (_, index) => ({
			title: `Energy note ${index}`,
			content: "Energy system planning and maintenance are important for reliable service.",
		}));
		const distinctive = { title: "Microgrid example", content: "A microgrid can provide local electricity." };
		expect(rankKnowledgeNotes([...generic, distinctive], "energy system planning maintenance microgrid", 1)[0]?.title).toBe("Microgrid example");
	});

		it("uses recent visitor questions to retrieve context for a short follow-up", () => {
			const notes = [
				{ title: "Lithium-ion batteries", content: "Service life depends on chemistry and charge cycles." },
				{ title: "Battery recycling", content: "Battery materials can be recovered and reused." },
				{ title: "Career guide", content: "Plan a career by exploring interests and strengths." },
			];
			expect(rankKnowledgeNotes(notes, "What about its lifespan?", 1, ["Compare lithium-ion and lead-acid batteries."])[0]?.title).toBe("Lithium-ion batteries");
		});

		it("uses the selected learning subject to retrieve notes for a generic request", () => {
			const notes = [
				{ title: "Java / Collections", content: "The ArrayList class stores an ordered, resizable list of objects." },
				{ title: "Python / Collections", content: "Lists store ordered, mutable values in Python." },
			];
			expect(rankKnowledgeNotes(notes, "notes please", 1, ["Java"])[0]?.title).toBe("Java / Collections");
		});

	it("can rank matching passages after the former 600-note retrieval window", () => {
		const notes = Array.from({ length: 750 }, (_, index) => ({ title: `Unrelated ${index}`, content: `General note number ${index}.` }));
		notes.push({ title: "Final passage", content: "Photosynthesis converts light energy into chemical energy." });
		expect(rankKnowledgeNotes(notes, "photosynthesis chemical energy", 1)[0]?.title).toBe("Final passage");
	});

	it("returns no passages for a question without matching terms", () => {
    expect(rankKnowledgeNotes([{ title: "Algebra", content: "A linear equation has a variable of degree one." }], "Tell me about volcanoes")).toEqual([]);
  });

	it("distinguishes same-named PDFs in visitor-facing source labels", () => {
		const source = makePdfSourceTitle("lesson-1.pdf", "a1b2c3d4");
		const chunkTitle = pdfChunkTitle(source, 2, 5);
		expect(parsePdfChunkTitle(chunkTitle)).toEqual({ sourceTitle: source, name: "lesson-1.pdf", index: 2, total: 5 });
		expect(knowledgeSourceLabel(chunkTitle)).toBe("lesson-1.pdf · a1b2c3d4");
		const duplicateName = pdfChunkTitle(makePdfSourceTitle("lesson-1.pdf", "11223344"), 1, 1);
		expect(knowledgeSourceLabel(duplicateName)).not.toBe(knowledgeSourceLabel(chunkTitle));
	});

  it("continues context across overlapping PDF passages", () => {
    const text = "0123456789".repeat(45);
    const chunks = chunkPdfText(text, 100, 20);
    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks[1].slice(0, 20)).toBe(chunks[0].slice(-20));
    expect(chunks.join("").length).toBeGreaterThan(text.length);
  });
});
