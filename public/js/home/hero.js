// Hero: headline, the doctor writing the prescription, the live dose call with Care cards,
// and the strip of people Kindring is made for.
import { esc, icon } from '../lib.js';
import { markup as heroCallMarkup, doctorMarkup, flowMarkup, mountHeroCall, stopHeroCall } from '../hero-call.js';

// Pictures: public/img/photos/<photo>.webp (see public/img/README.md).
const PEOPLE = [
  {
    photo: 'keypad-grandmother', who: 'Carmen, 74',
    text: 'Answers on her flip phone at home and presses 1 for yes.',
    alt: 'Drawing of an older woman in an armchair at home, smiling as she holds a flip phone to her ear.',
  },
  {
    photo: 'listening-grandfather', who: 'Hung, 79',
    text: 'Hears each dose read back in Vietnamese, slowly and clearly.',
    alt: 'Drawing of an older man on a sofa, listening to his dose call on a phone held in both hands.',
  },
  {
    photo: 'grandchildren-setup', who: 'Bea and Miguel',
    text: 'Show their lola how the call works, in Tagalog.',
    alt: 'Drawing of two grandchildren on a sofa with their grandmother, showing her how to use a phone.',
  },
  {
    photo: 'family-daughter', who: 'Sofia, in San Diego',
    text: 'Sees every confirmed dose in the Family view while she is at work.',
    alt: 'Drawing of a young woman by an office window, looking at her phone with a relieved smile.',
  },
];

export function peopleMarkup() {
  return `
    <section class="ct-band ct-people" aria-labelledby="people-title">
      <div class="ct-people__inner">
        <div class="ct-people__head" data-reveal="up">
          <span class="ct-eyebrow">Who it is for</span>
          <h2 id="people-title" class="ct-section-title-lg">Made for the people who need it most.</h2>
          <p class="ct-section-lead">Older patients on a basic phone, and the families who look after them from near and far.</p>
        </div>
        <ul class="ct-people__grid" data-reveal-group>
          ${PEOPLE.map((p) => `
          <li>
            <figure class="ct-people__fig has-photo">
              <div class="ct-people__media">
                <img class="ct-people__photo" src="/img/photos/${esc(p.photo)}.webp" alt="${esc(p.alt)}" width="1600" height="1200" loading="lazy" decoding="async">
              </div>
              <figcaption><strong>${esc(p.who)}</strong><span>${esc(p.text)}</span></figcaption>
            </figure>
          </li>`).join('')}
        </ul>
      </div>
    </section>`;
}

export function heroMarkup() {
  return `
    <section class="ct-hero2" aria-labelledby="home-title" data-hero-scene data-phase="idle">
      <div class="ct-hero2__copy">
        <p class="ct-eyebrow">Voice-first after-care for Southern California</p>
        <h1 id="home-title" class="ct-hero2__title">
          <span class="ct-hero__sentence">Just answer the call.</span>
          <span class="ct-hero__sentence"><em class="ct-hero__serif-italic">Every dose, confirmed.</em></span>
        </h1>
        <div class="ct-hero2__rx ct-hero2__rx--wide">${doctorMarkup('wide')}</div>
        <p class="ct-hero2__one">In your language, by voice or keypad, on any phone.</p>
        <p class="ct-hero2__lead">Kindring calls patients at every dose time after they leave the hospital. It reads each dose back, logs it only after a yes, and turns every call into Care cards for the nurse, doctor and family.</p>
        <div class="ct-hero__ctas">
          <a class="ct-btn ct-btn--hero-cta" href="#phone">${icon('phone')}<span>Try a call</span></a>
          <a class="ct-btn ct-btn--secondary" href="#how">${icon('compass')}<span>See how it works</span></a>
        </div>
        <p class="ct-hero2__note">${icon('info')}Sample data. Not medical advice.</p>
      </div>
      <div class="ct-hero2__visual">
        <div class="ct-hero2__rx ct-hero2__rx--narrow">${doctorMarkup('narrow')}</div>
        ${heroCallMarkup()}
        <p class="visually-hidden">Animation: a doctor writes a prescription, the dose times travel to the patient's phone, Kindring calls the patient in their language, and Care cards update for the nurse, doctor and family.</p>
      </div>
      ${flowMarkup()}
    </section>`;
}
export function mountHero(el) { mountHeroCall(el); }
export function unmountHero() { stopHeroCall(); }
