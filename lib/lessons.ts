import type { Conversation, Grade, SendTurn } from "./contracts";

export const starters = [
  {
    title: "The Four Noble Truths",
    hint: "Explore a core teaching",
    question: "What are the Four Noble Truths?",
    match: /four noble truth|4 noble truth/,
    topic: "The Four Noble Truths",
    answer: "The Four Noble Truths help us understand suffering and how to work with it.\n\n1. Dukkha — life includes suffering and dissatisfaction.\n2. Samudaya — craving gives rise to suffering.\n3. Nirodha — suffering can come to an end.\n4. Magga — the Noble Eightfold Path leads toward that end.",
  },
  {
    title: "The life of the Buddha",
    hint: "Learn about his early life",
    question: "Who was Siddhartha Gautama?",
    match: /siddhartha|life of the buddha|birth of the buddha/,
    topic: "The life of the Buddha",
    answer: "Siddhartha Gautama was the person who became known as the Buddha. In the traditional account, he left his palace life to learn why people suffer and whether suffering can end. After attaining awakening, he taught others what he had learned.",
  },
  {
    title: "The Five Precepts",
    hint: "Connect Dhamma to daily life",
    question: "What are the Five Precepts?",
    match: /five precept|5 precept|pañca sīla/,
    topic: "The Five Precepts",
    answer: "The Five Precepts are training rules that guide everyday choices. They encourage us to avoid harming living beings, taking what is not given, sexual misconduct, false speech, and intoxicants that lead to carelessness.\n\nA simple way to practise the fourth precept is to speak truthfully when you make a mistake.",
  },
  {
    title: "Practising kindness",
    hint: "Understand loving-kindness",
    question: "What is mettā, and how can I practise it?",
    match: /mett[aā]|loving.kindness|practis[ce] kindness/,
    topic: "Loving-kindness",
    answer: "Mettā means loving-kindness or goodwill. It is the wish for ourselves and others to be well and safe.\n\nYou can practise by quietly thinking, 'May I be well. May my friends be well. May all beings be well.' You can also show mettā by including someone who is sitting alone.",
  },
];

export function sampleTurn(input: SendTurn, previous?: Conversation, time = new Date().toISOString()): Conversation {
  const lesson = input.grade === 8
    ? starters.find((starter) => starter.match.test(input.question.toLowerCase()))
    : undefined;
  const text = lesson?.answer ?? (input.grade === 8
    ? "I couldn’t find that topic in the Grade 8 sample lessons. Try a question about the Four Noble Truths, the life of the Buddha, the Five Precepts, or mettā."
    : `The demo has no sample lessons for Grade ${input.grade} yet. Start a Grade 8 chat to explore the English sample lessons.`);

  return {
    id: previous?.id ?? input.requestId,
    title: previous?.title ?? input.question.replace(/\s+/g, " "),
    grade: input.grade,
    language: input.language,
    updatedAt: time,
    messages: [
      ...(previous?.messages ?? []),
      { id: input.requestId, role: "user", text: input.question, createdAt: time },
      {
        id: `${input.requestId}-answer`, role: "assistant", text, createdAt: time,
        citations: lesson ? [{ id: lesson.topic, title: "Grade 8 sample study notes", locator: lesson.topic, sample: true }] : [],
      },
    ],
  };
}

export function sampleHistory(): Conversation[] {
  return [starters[0], starters[2], starters[3]].map((starter, index) => {
    const time = new Date(Date.now() - index * 86_400_000).toISOString();
    return {
      ...sampleTurn({ requestId: `sample-${index}`, question: starter.question, grade: 8, language: "en" }, undefined, time),
      title: starter.title,
    };
  });
}

export function starterQuestions(grade: Grade) {
  return grade === 8 ? starters : [];
}
