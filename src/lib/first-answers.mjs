// 活動頁首屏先答的幾行（時間、地點、卡司、交通），資料在 overrides/event-first-answers.json。
// 只有主辦機關官網查得到的才有；沒有登記、已結束或已取消的活動回 null。
import data from '../../overrides/event-first-answers.json' with { type: 'json' };

export function firstAnswer(slug, { ended = false, answers = data.answers } = {}) {
  if (ended || !Object.hasOwn(answers, slug)) return null;
  const { rows, sources, checkedAt } = answers[slug];
  const [, m, d] = checkedAt.split('-').map(Number);
  return { rows, sources, checked: `${m}/${d}` };
}
