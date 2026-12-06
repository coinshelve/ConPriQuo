/**
 * "Write your brief in one sentence." The visitor builds a sentence from three choices, and
 * the button under it opens the enquiry dialog with the matching service selected and the
 * sentence as the requirement. Nothing is sent from the page. Without this script the
 * sentence is plain text and the button is an ordinary email link.
 */
import { brief } from '../data/site';

type Need = (typeof brief.needs)[number]['key'];

export function initBrief() {
  const root = document.querySelector<HTMLElement>('[data-brief]');
  if (!root) return;

  const need = root.querySelector<HTMLSelectElement>('[data-brief-need]')!;
  const what = root.querySelector<HTMLSelectElement>('[data-brief-what]')!;
  const when = root.querySelector<HTMLSelectElement>('[data-brief-when]')!;
  const prep = root.querySelector<HTMLElement>('[data-brief-prep]')!;
  const send = root.querySelector<HTMLAnchorElement>('[data-brief-send]')!;
  const selects = [need, what, when];

  const fill = (select: HTMLSelectElement, labels: readonly string[], keep = 0) => {
    select.replaceChildren(
      ...labels.map((label, index) => {
        const option = document.createElement('option');
        option.value = String(index);
        option.textContent = label;
        option.selected = index === keep;
        return option;
      }),
    );
  };

  // A select is as wide as its chosen words, so the sentence reads as a sentence.
  const fit = (select: HTMLSelectElement) => {
    if (CSS.supports('field-sizing', 'content')) return;
    const style = getComputedStyle(select);
    const probe = document.createElement('span');
    probe.style.cssText = `position:absolute;visibility:hidden;white-space:pre;font:${style.font};font-stretch:${style.fontStretch};letter-spacing:${style.letterSpacing}`;
    probe.textContent = select.selectedOptions[0]?.textContent ?? '';
    select.parentElement!.append(probe);
    select.style.width = `calc(${probe.offsetWidth}px + 1.35em)`;
    probe.remove();
  };

  const update = () => {
    const kind = brief.needs[Number(need.value)]!;
    const choice = brief.what[kind.key as Need][Number(what.value)] ?? brief.what[kind.key as Need][0]!;
    const timing = brief.when[Number(when.value)]!;
    prep.textContent = kind.prep;
    const sentence = `I need ${kind.label} ${kind.prep} ${choice.label}, starting ${timing}.`;
    send.dataset.enquiryService = choice.service;
    send.dataset.enquiryNote = sentence;
    selects.forEach(fit);
  };

  need.addEventListener('change', () => {
    const kind = brief.needs[Number(need.value)]!;
    fill(
      what,
      brief.what[kind.key as Need].map((item) => item.label),
    );
    update();
  });
  what.addEventListener('change', update);
  when.addEventListener('change', update);

  // The script has taken over: the sentence can be changed.
  fill(
    need,
    brief.needs.map((item) => item.label),
  );
  fill(
    what,
    brief.what.project.map((item) => item.label),
  );
  fill(when, brief.when, 1);
  selects.forEach((select) => (select.disabled = false));
  update();
  // The font may still be loading when the first measurement is made.
  document.fonts?.ready.then(() => selects.forEach(fit));
}
