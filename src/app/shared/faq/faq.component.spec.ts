import { ComponentFixture, TestBed, fakeAsync, flush, flushMicrotasks } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { Router, provideRouter } from '@angular/router';

import { FAQ, FaqComponent, faqFor } from './faq.component';
import { I18nService } from '../../i18n/i18n.service';

describe('FaqComponent', () => {
  let fixture: ComponentFixture<FaqComponent>;
  let el: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [FaqComponent], providers: [provideRouter([]), provideNoopAnimations()] }).compileComponents();
    fixture = TestBed.createComponent(FaqComponent);
    fixture.detectChanges();
    el = fixture.nativeElement;
  });

  it('renders every faq.json entry, question and answer, always visible', () => {
    const cards = el.querySelectorAll('.faq__grid > li');
    expect(cards.length).toBe(FAQ.length);
    FAQ.forEach((item, i) => {
      expect(cards[i].id).toBe(`faq-${item.id}`);
      expect(cards[i].querySelector('h3')?.textContent?.trim()).toBe(item.question);
      expect(cards[i].querySelector('p')?.textContent?.trim()).toBe(item.answer);
    });
  });

  it('builds the section from Ignite UI components', () => {
    expect(el.querySelectorAll('igx-card').length).toBe(FAQ.length);
    expect(el.querySelectorAll('igx-card igx-card-content').length).toBe(FAQ.length);
    expect(el.querySelectorAll('igx-card .faq-card__icon igx-icon').length).toBe(FAQ.length);
    // The „#“ link: an Ignite icon button with an igx-icon and an igxTooltip.
    expect(el.querySelectorAll('igx-card button.faq-card__anchor.igx-icon-button igx-icon').length).toBe(FAQ.length);
    expect(el.querySelectorAll('igx-card .faq-card__head [igxTooltip]').length).toBe(FAQ.length);
  });

  it('gives every question a labelled „#“ link, kept out of the heading text', () => {
    FAQ.forEach((item) => {
      const card = el.querySelector(`#faq-${item.id}`)!;
      const anchor = card.querySelector<HTMLButtonElement>(`[data-testid="faq-link-${item.id}"]`);
      expect(anchor?.getAttribute('aria-label')).withContext(item.id).toBe('Копирай линк към въпроса');
      expect(anchor?.textContent?.trim()).withContext(item.id).toBe('tag');
      expect(card.querySelector('h3')?.contains(anchor!)).withContext(item.id).toBeFalse();
    });
  });

  it('„#“ puts the card’s anchor in the address bar and copies that URL', fakeAsync(() => {
    const navigate = spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);
    const writeText = spyOn(navigator.clipboard, 'writeText').and.resolveTo();

    el.querySelector<HTMLButtonElement>('[data-testid="faq-link-size"]')!.click();
    flushMicrotasks();
    fixture.detectChanges();

    expect(navigate).toHaveBeenCalledWith([], jasmine.objectContaining({ fragment: 'faq-size', replaceUrl: true }));
    const copied = new URL(writeText.calls.mostRecent().args[0]);
    expect(copied.hash).toBe('#faq-size');
    expect(copied.pathname).toBe(location.pathname);

    const anchor = el.querySelector('[data-testid="faq-link-size"]')!;
    expect(anchor.textContent?.trim()).toBe('check');
    expect(anchor.getAttribute('aria-label')).toBe('Копирано!');
    expect(el.querySelector('[data-testid="faq-link-price"]')?.textContent?.trim()).toBe('tag');

    flush(); // the check reverts to „#“ after 2 s
    fixture.detectChanges();
    expect(anchor.textContent?.trim()).toBe('tag');
  }));

  it('still updates the address bar when the clipboard refuses', fakeAsync(() => {
    const navigate = spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);
    spyOn(navigator.clipboard, 'writeText').and.rejectWith(new Error('denied'));

    el.querySelector<HTMLButtonElement>('[data-testid="faq-link-size"]')!.click();
    flushMicrotasks();
    fixture.detectChanges();

    expect(navigate).toHaveBeenCalled();
    expect(el.querySelector('[data-testid="faq-link-size"]')?.textContent?.trim()).toBe('tag');
  }));

  it('is an anchored, labelled section with one heading', () => {
    const section = el.querySelector('section#faq');
    expect(section).not.toBeNull();
    expect(section?.getAttribute('aria-labelledby')).toBe('faq-title');
    expect(el.querySelector('h2#faq-title')?.textContent).toContain('Често задавани въпроси');
  });

  it('shows the English FAQ on English pages, same cards and anchors', async () => {
    const i18n = TestBed.inject(I18nService);
    await i18n.use('en');
    fixture.detectChanges();

    const english = faqFor(i18n);
    const cards = el.querySelectorAll('.faq__grid > li');
    expect(el.querySelector('h2#faq-title')?.textContent).toContain('Frequently asked questions');
    expect(cards.length).toBe(FAQ.length);
    english.forEach((item, i) => {
      expect(cards[i].id).toBe(`faq-${FAQ[i].id}`);
      expect(cards[i].querySelector('h3')?.textContent?.trim()).toBe(item.question);
    });
  });
});
